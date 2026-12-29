import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { ApiError } from '@/api/errors';
import {
  deleteExpense,
  getBillLink,
  getExpense,
  getExpenseMonth,
  removeBill,
  saveBill,
  updateExpense,
  type ExpenseInput,
  type ExpenseMonth,
  type ExpensePerson,
  type OneExpense,
  type Settlement,
} from '@/api/expenses.api';
import { keepFile, localUri } from '@/features/notes/files';
import { saveEntry } from '@/features/outbox/outbox';
import { useMyEntries } from '@/features/outbox/store';
import { useSessionStore } from '@/store/session-store';

import { withWaiting } from './waiting';

const keys = {
  all: (circleId: string) => ['expenses', circleId] as const,
  month: (circleId: string, month: string) => ['expenses', circleId, 'month', month] as const,
  one: (circleId: string, id: string) => ['expenses', circleId, 'one', id] as const,
};

/** Links work for 15 minutes; ask for a new one before that. */
const LINK_FRESH_MS = 12 * 60 * 1000;

export function useExpenseMonth(circleId: string, month: string, enabled = true) {
  const entries = useMyEntries(circleId);
  return useQuery({
    queryKey: keys.month(circleId, month),
    queryFn: () => getExpenseMonth(circleId, month),
    enabled: enabled && !!circleId,
    select: useCallback((d: ExpenseMonth) => withWaiting(d, entries), [entries]),
  });
}

/** The newest month on this phone: on the 1st without internet, the form still knows the family. */
export function useSavedMonth(circleId: string) {
  const qc = useQueryClient();
  return useMemo(
    () =>
      qc
        .getQueriesData<ExpenseMonth>({ queryKey: [...keys.all(circleId), 'month'] })
        .flatMap(([, d]) => d ?? [])
        .sort((a, b) => (a.month < b.month ? 1 : -1))
        .at(0),
    [qc, circleId],
  );
}

/** The photo of this expense's bill while it is still on this phone. */
export function useWaitingBill(circleId: string, id: string) {
  const entry = useMyEntries(circleId).findLast((e) => e.kind === 'expenseBill' && e.body.expenseId === id && e.state !== 'failed');
  return entry?.kind === 'expenseBill' ? localUri(entry.body.fileName) : null;
}

export function useExpense(circleId: string, id: string) {
  return useQuery({ queryKey: keys.one(circleId, id), queryFn: () => getExpense(circleId, id), enabled: !!circleId && !!id });
}

/** Shows the server's answer at once, and loads the totals again in the background. */
function usePut(circleId: string) {
  const qc = useQueryClient();
  return (saved: OneExpense) => {
    qc.setQueryData(keys.one(circleId, saved.expense.id), saved);
    void qc.invalidateQueries({ queryKey: keys.all(circleId) });
  };
}

/** A new expense with the photo of its bill. Without internet both wait on this phone. */
export function useAddExpense(circleId: string) {
  return useMutation({
    mutationFn: async ({ input, bill }: { input: ExpenseInput; bill: string | null }) => {
      const saved = await saveEntry(circleId, 'expense', input);
      let billFailed = false;
      if (bill) {
        try {
          const fileName = await keepFile(bill, '.jpg');
          // Not awaited: the photo may take a while. If the server refuses it, it stays in "Waiting to be sent".
          void saveEntry(circleId, 'expenseBill', { expenseId: saved.id, fileName }).catch(() => {});
        } catch {
          billFailed = true;
        }
      }
      return { ...saved, billFailed };
    },
  });
}

/** Changes a saved expense (needs internet). */
export function useChangeExpense(circleId: string) {
  return useMutation({
    mutationFn: ({ id, ...body }: ExpenseInput & { id: string; editVersion: number }) => updateExpense(circleId, id, body),
    onSuccess: usePut(circleId),
  });
}

/** Without internet it waits on this phone. */
export function useSavePayment(circleId: string) {
  return useMutation({ mutationFn: (body: Settlement & { date: string }) => saveEntry(circleId, 'expensePayment', body) });
}

/** `uri: null` takes the photo away. */
export function useSaveBill(circleId: string) {
  return useMutation({
    mutationFn: ({ id, uri }: { id: string; uri: string | null }) => (uri ? saveBill(circleId, id, uri) : removeBill(circleId, id)),
    onSuccess: usePut(circleId),
  });
}

export function useDeleteExpense(circleId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      deleteExpense(circleId, id).catch((error) => {
        if (!(error instanceof ApiError && error.code === 'EXPENSE_NOT_FOUND')) throw error; // already gone is fine
      }),
    // Only the months: the page of the deleted expense is still open for a moment.
    onSuccess: () => void qc.invalidateQueries({ queryKey: [...keys.all(circleId), 'month'] }),
  });
}

/** The link changes every time; `billId` is new for each photo, so a changed photo is loaded again. */
export function useBillLink(circleId: string, id: string, billId?: string) {
  return useQuery({
    queryKey: [...keys.one(circleId, id), 'bill', billId],
    queryFn: () => getBillLink(circleId, id),
    enabled: !!circleId && !!billId,
    staleTime: LINK_FRESH_MS,
  });
}

/** Names for user ids: "Me" for myself. */
export function useNames(people: ExpensePerson[] | undefined) {
  const { t } = useTranslation();
  const me = useSessionStore((s) => s.user?.id);
  const full = (id: string) => people?.find((p) => p.id === id)?.name ?? '';
  return { me, full, name: (id: string) => (id === me ? t('tasks.me') : full(id)) };
}
