import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View, type TextInputInstance } from 'react-native';

import { getErrorMessageKey } from '@/api/errors';
import { EXPENSE_CATEGORIES, type Expense, type ExpenseCategory, type ExpensePerson, type Share } from '@/api/expenses.api';
import { DateField } from '@/components/form/DateField';
import { PhotoPickSheet } from '@/components/photo/PhotoPickSheet';
import { AppText, Button, Chip, ErrorState, FieldError, Input, LoadingState, Notice, SaveError, Screen, TopBar, useFormReload } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { useActiveCircle } from '@/features/circles/use-circles';
import { BILL_PX, CATEGORY_ICONS, notShared, percentShares, percentsOf, rupees, toPaise, typedAmount, usualShare } from '@/features/expenses/money';
import { useAddExpense, useChangeExpense, useExpense, useExpenseMonth, useNames, useSavedMonth } from '@/features/expenses/use-expenses';
import { makeStyles } from '@/hooks/use-theme';
import { localDateString } from '@/utils/time';

/** Add an expense; with `id` it changes a saved one. */
export default function AddExpenseScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { circle, can } = useActiveCircle();
  const circleId = circle?.id ?? '';
  // Has the people of the family and who shared the last expense.
  const month = useExpenseMonth(circleId, localDateString().slice(0, 7), can.seeExpenses);
  const saved = useSavedMonth(circleId);
  const base = month.data ?? (month.isError || month.fetchStatus === 'paused' ? saved : undefined);
  const one = useExpense(circleId, can.seeExpenses ? (id ?? '') : '');
  const { formKey, reload } = useFormReload(one.refetch);
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/expenses'));
  const header = <TopBar title={t(id ? 'expenses.changeTitle' : 'expenses.add')} onBack={goBack} />;

  if (can.seeExpenses && base && (!id || one.data)) {
    const known = new Set(base.people.map((p) => p.id));
    return (
      <ExpenseForm
        key={formKey}
        header={header}
        circleId={circleId}
        // Also somebody who left but is in this expense.
        people={[...base.people, ...(one.data?.people.filter((p) => !known.has(p.id)) ?? [])]}
        last={base.expenses.find((e) => e.kind === 'EXPENSE' && !notShared(e))?.shares.map((s) => s.user)}
        expense={one.data?.expense}
        onReload={reload}
      />
    );
  }
  const failed = base ? one : month;
  return (
    <Screen header={header}>
      {!can.seeExpenses ? (
        <Notice tone="info" icon="lock" message={t('expenses.onlyFamily')} />
      ) : failed.isError ? (
        <ErrorState message={t(getErrorMessageKey(failed.error))} onRetry={() => failed.refetch()} retrying={failed.isFetching} />
      ) : (
        <LoadingState />
      )}
    </Screen>
  );
}

const MODES = { none: 'expenses.modeNone', equal: 'expenses.modeEqual', percent: 'expenses.modePercent', amount: 'expenses.modeAmount' } as const;
type Mode = keyof typeof MODES;

/** How a saved expense was shared, and what stands in the boxes for own parts. */
function savedParts(e?: Expense): { mode: Mode; parts: Record<string, string> } {
  if (!e || notShared(e)) return { mode: 'none', parts: {} };
  if (e.equalParts !== false) return { mode: 'equal', parts: {} };
  const percents = percentsOf(e.amount, e.shares);
  const texts = percents ? percents.map((p) => [p.user, String(p.amount)]) : e.shares.map((s) => [s.user, typedAmount(s.amount)]);
  return { mode: percents ? 'percent' : 'amount', parts: Object.fromEntries(texts) };
}

function ExpenseForm({
  header,
  circleId,
  people,
  last,
  expense,
  onReload,
}: {
  header: ReactNode;
  circleId: string;
  people: ExpensePerson[];
  last?: string[];
  expense?: Expense;
  onReload: () => Promise<unknown>;
}) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { me = '', name } = useNames(people);
  const add = useAddExpense(circleId);
  const change = useChangeExpense(circleId);
  const amountBox = useRef<TextInputInstance>(null);
  // Kept from when the form opened: a live update must not change what is being typed.
  const [start] = useState(() => ({ editVersion: expense?.editVersion ?? 0, ...savedParts(expense) }));
  const [typed, setTyped] = useState(expense ? typedAmount(expense.amount) : '');
  const [category, setCategory] = useState<ExpenseCategory | null>(expense?.category ?? null);
  const [paidBy, setPaidBy] = useState(expense?.paidBy ?? me);
  // Sharing is optional: a new expense is not shared until somebody chooses it.
  const [mode, setMode] = useState<Mode>(start.mode);
  // null: nobody ticked anybody yet.
  const [chosen, setChosen] = useState<string[] | null>(start.mode === 'equal' && expense ? expense.shares.map((s) => s.user) : null);
  // What is typed for each person: percent or rupees, by `mode`.
  const [parts, setParts] = useState(start.parts);
  const [date, setDate] = useState(expense?.date ?? localDateString());
  const [note, setNote] = useState(expense?.note ?? '');
  const [bill, setBill] = useState<string | null>(null);
  const [billOpen, setBillOpen] = useState(false);
  const [tried, setTried] = useState(false);

  const amount = toPaise(typed);
  const equal = chosen ?? usualShare(people, paidBy, last);
  const choices = [...people]
    .filter((p) => p.active || p.id === expense?.paidBy || expense?.shares.some((s) => s.user === p.id))
    .sort((a, b) => Number(b.id === me) - Number(a.id === me));

  // Own parts. A box with something that is not a number counts as empty, so the rest shows as "still to share".
  const own = mode === 'percent' || mode === 'amount';
  const typedParts: Share[] = choices
    .map((p) => {
      const text = parts[p.id] ?? '';
      return { user: p.id, amount: (mode === 'percent' ? (/^\d{1,3}$/.test(text.trim()) ? Number(text) : 0) : toPaise(text)) ?? 0 };
    })
    .filter((p) => p.amount > 0);
  const shares = mode === 'percent' ? percentShares(amount ?? 0, typedParts).filter((s) => s.amount > 0) : typedParts;
  const left = (mode === 'percent' ? 100 : (amount ?? 0)) - typedParts.reduce((sum, p) => sum + p.amount, 0);
  const show = (value: number) => (mode === 'percent' ? `${value}%` : rupees(value));
  const partsProblem = !own || !left ? null : left > 0 ? t('expenses.partsLeft', { left: show(left) }) : t('expenses.partsOver', { over: show(-left) });

  const problem = !amount
    ? t('expenses.amountError')
    : !category
      ? t('expenses.categoryError')
      : mode === 'equal' && !equal.length
        ? t('expenses.splitError')
        : partsProblem;

  const submit = () => {
    setTried(true);
    if (!amount) return void amountBox.current?.focus(); // also brings it back into view
    if (!category || problem) return;
    const input = {
      amount,
      category,
      paidBy,
      splitBetween: mode === 'none' ? [paidBy] : own ? shares.map((s) => s.user) : equal,
      shares: own ? shares : null,
      date,
      note: note.trim() || null,
    };
    if (expense) return change.mutate({ ...input, id: expense.id, editVersion: start.editVersion }, { onSuccess: () => router.back() });
    add.mutate(
      { input, bill },
      {
        // Without internet there is no page for it yet; the list shows it with a clock.
        onSuccess: ({ id, queued, billFailed }) =>
          queued ? router.dismissTo('/expenses') : router.replace({ pathname: '/expense/[id]', params: { id, billFailed: billFailed ? '1' : undefined } }),
      },
    );
  };

  return (
    <Screen
      header={header}
      footer={
        <>
          {tried && problem ? <FieldError message={problem} /> : null}
          <SaveError error={change.error ?? add.error} onReload={onReload} />
          <Button title={t(expense ? 'taskForm.saveChanges' : 'expenses.save')} icon="check" loading={add.isPending || change.isPending} onPress={submit} />
        </>
      }>
      <Input
        ref={amountBox}
        label={t('expenses.amount')}
        value={typed}
        onChangeText={setTyped}
        placeholder="₹"
        keyboardType="decimal-pad"
        maxLength={12}
        style={styles.amount}
        error={tried && !amount ? t('expenses.amountError') : undefined}
      />
      <Field label={t('expenses.category')}>
        {EXPENSE_CATEGORIES.map((c) => (
          <Chip key={c} label={t(`expenses.categories.${c}`)} icon={CATEGORY_ICONS[c]} selected={category === c} onPress={() => setCategory(c)} />
        ))}
      </Field>
      <Field label={t('expenses.paidBy')}>
        {choices.map((p) => (
          <Chip key={p.id} label={name(p.id)} icon="person" selected={paidBy === p.id} onPress={() => setPaidBy(p.id)} />
        ))}
      </Field>
      <View style={styles.field}>
        <Field label={t('expenses.splitMode')}>
          {(Object.keys(MODES) as Mode[]).map((m) => (
            <Chip
              key={m}
              label={t(MODES[m])}
              selected={mode === m}
              onPress={() => {
                // 70 percent is not 70 rupees.
                if (m !== mode) setParts({});
                setMode(m);
              }}
            />
          ))}
        </Field>
        {mode === 'none' ? (
          <AppText variant="small" color="textSecondary">
            {t('expenses.splitNone')}
          </AppText>
        ) : null}
        {mode === 'equal' ? (
          <Field label={t('expenses.split')}>
            {choices.map((p) => {
              const selected = equal.includes(p.id);
              return (
                <Chip
                  key={p.id}
                  label={name(p.id)}
                  icon="person"
                  selected={selected}
                  onPress={() => setChosen(selected ? equal.filter((x) => x !== p.id) : [...equal, p.id])}
                />
              );
            })}
          </Field>
        ) : null}
        {mode === 'equal' && amount && equal.length ? (
          <AppText variant="small" color="textSecondary">
            {t('expenses.splitHelp', { amount: rupees(Math.round(amount / equal.length / 100) * 100 || Math.round(amount / equal.length)) })}
          </AppText>
        ) : null}
        {own
          ? choices.map((p) => {
              const share = shares.find((s) => s.user === p.id);
              return (
                <Input
                  key={p.id}
                  label={mode === 'percent' && amount && share ? `${name(p.id)} • ${rupees(share.amount)}` : name(p.id)}
                  accessibilityLabel={`${name(p.id)}, ${t(MODES[mode])}`}
                  value={parts[p.id] ?? ''}
                  onChangeText={(text) => setParts((all) => ({ ...all, [p.id]: text }))}
                  placeholder={mode === 'percent' ? '%' : '₹'}
                  keyboardType={mode === 'percent' ? 'number-pad' : 'decimal-pad'}
                  maxLength={mode === 'percent' ? 3 : 12}
                />
              );
            })
          : null}
        {partsProblem && (mode === 'percent' || amount) ? (
          <AppText variant="label" color={left < 0 ? 'danger' : 'textSecondary'} accessibilityLiveRegion="polite">
            {partsProblem}
          </AppText>
        ) : null}
      </View>
      <DateField label={t('visits.day')} value={date} onChange={setDate} past />
      <Input label={t('expenses.note')} value={note} onChangeText={setNote} placeholder={t('expenses.notePlaceholder')} maxLength={200} />
      {expense ? null : (
        <View style={styles.field}>
          <AppText variant="labelMd">{t('expenses.billOptional')}</AppText>
          {bill ? <Image source={{ uri: bill }} style={styles.bill} contentFit="cover" accessibilityLabel={t('expenses.bill')} /> : null}
          <Button title={t(bill ? 'medPhoto.change' : 'medPhoto.add')} icon="camera" variant="secondary" onPress={() => setBillOpen(true)} />
        </View>
      )}
      <PhotoPickSheet
        visible={billOpen}
        title={t('expenses.bill')}
        help={t('expenses.billHelp')}
        maxPx={BILL_PX}
        removeLabel={t('medPhoto.remove')}
        onPicked={(uri) => {
          setBill(uri);
          setBillOpen(false);
        }}
        onRemove={
          bill
            ? () => {
                setBill(null);
                setBillOpen(false);
              }
            : undefined
        }
        onClose={() => setBillOpen(false)}
      />
    </Screen>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  const styles = useStyles();
  return (
    <View style={styles.field}>
      <AppText variant="labelMd">{label}</AppText>
      <View style={styles.wrap}>{children}</View>
    </View>
  );
}

const useStyles = makeStyles(() => ({
  field: { gap: Spacing.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  amount: { fontSize: 24, lineHeight: undefined },
  bill: { width: '100%', height: 200, borderRadius: Radius.md },
}));
