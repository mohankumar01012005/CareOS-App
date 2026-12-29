import type { Expense, ExpenseMonth } from '@/api/expenses.api';
import type { OutboxEntry } from '@/features/outbox/store';

import { equalShares, settleWith } from './money';

/** An entry still on this phone, as the server will save it. Null for everything that is not money. */
export function asExpense(e: OutboxEntry): Expense | null {
  const same = { id: e.id, createdBy: e.userId, bill: null, editVersion: 0, waiting: e.state !== 'sent' };
  if (e.kind === 'expense') {
    const { splitBetween, shares, ...rest } = e.body;
    return { ...rest, ...same, kind: 'EXPENSE', shares: shares ?? equalShares(e.id, rest.amount, splitBetween), equalParts: !shares };
  }
  if (e.kind === 'expensePayment') {
    const { from, to, amount, date } = e.body;
    return { ...same, kind: 'PAYMENT', amount, category: null, paidBy: from, shares: [{ user: to, amount }], date, note: null };
  }
  return null;
}

function addTo<T extends { amount: number }>(list: T[], fits: (x: T) => boolean, empty: T, amount: number) {
  const found = list.find(fits) ?? empty;
  return [...list.filter((x) => x !== found), { ...found, amount: found.amount + amount }].sort((a, b) => b.amount - a.amount);
}

/** The month with what is still on this phone, so nobody writes the same bill or the same payment twice. */
export function withWaiting(data: ExpenseMonth, entries: OutboxEntry[]): ExpenseMonth {
  const saved = new Set(data.expenses.map((e) => e.id));
  const mine = entries
    .filter((e) => e.state !== 'failed' && !saved.has(e.id))
    .map(asExpense)
    // Another month cannot tell whether a sent entry is already in its debts: then it is.
    .filter((e) => e !== null && (e.waiting || e.date.startsWith(data.month))) as Expense[];
  if (!mine.length) return data;
  const result = { ...data, settle: settleWith(data.settle, mine) };
  for (const e of mine) {
    if (e.date.slice(0, 7) < result.firstMonth) result.firstMonth = e.date.slice(0, 7);
    if (!e.date.startsWith(data.month)) continue;
    result.expenses = [e, ...result.expenses];
    if (e.kind === 'PAYMENT') continue;
    const category = e.category ?? 'OTHER';
    result.total += e.amount;
    result.byCategory = addTo(result.byCategory, (x) => x.category === category, { category, amount: 0 }, e.amount);
    result.paidBy = addTo(result.paidBy, (x) => x.user === e.paidBy, { user: e.paidBy, amount: 0 }, e.amount);
  }
  result.expenses.sort((a, b) => (a.date === b.date ? 0 : a.date < b.date ? 1 : -1));
  return result;
}
