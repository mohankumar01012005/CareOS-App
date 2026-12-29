import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { ApiError, getErrorMessageKey } from '@/api/errors';
import type { OneExpense } from '@/api/expenses.api';
import { PhotoPickSheet } from '@/components/photo/PhotoPickSheet';
import { PhotoViewer } from '@/components/photo/PhotoViewer';
import { AppText, Button, Card, ErrorState, LoadingState, Notice, Screen, TopBar } from '@/components/ui';
import { useConfirm } from '@/components/ui/ConfirmDialog';
import { Pressable } from '@/components/ui/Pressable';
import { Radius, Spacing } from '@/constants/theme';
import { useActiveCircle } from '@/features/circles/use-circles';
import { BILL_PX, notShared, rupees } from '@/features/expenses/money';
import { useBillLink, useDeleteExpense, useExpense, useNames, useSaveBill, useWaitingBill } from '@/features/expenses/use-expenses';
import { makeStyles } from '@/hooks/use-theme';
import { fullDate } from '@/utils/date-labels';

/** One expense: how much, who paid, each person's share, and the photo of the bill. */
export default function ExpenseScreen() {
  const { t } = useTranslation();
  const { id, billFailed } = useLocalSearchParams<{ id: string; billFailed?: string }>();
  const { circle, can } = useActiveCircle();
  const circleId = circle?.id ?? '';
  const one = useExpense(circleId, can.seeExpenses ? id : '');
  const gone = one.error instanceof ApiError && one.error.code === 'EXPENSE_NOT_FOUND';
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/expenses'));
  const header = <TopBar title={t(one.data?.expense.kind === 'PAYMENT' ? 'expenses.payment' : 'expenses.one')} onBack={goBack} />;

  if (can.seeExpenses && one.data && !gone) return <Details header={header} circleId={circleId} data={one.data} billFailed={!!billFailed} onDeleted={goBack} />;
  return (
    <Screen header={header}>
      {!can.seeExpenses ? (
        <Notice tone="info" icon="lock" message={t('expenses.onlyFamily')} />
      ) : one.isError ? (
        <ErrorState message={t(getErrorMessageKey(one.error))} onRetry={() => one.refetch()} retrying={one.isFetching} />
      ) : (
        <LoadingState />
      )}
    </Screen>
  );
}

function Details({
  header,
  circleId,
  data: { expense, people },
  billFailed,
  onDeleted,
}: {
  header: React.ReactNode;
  circleId: string;
  data: OneExpense;
  billFailed: boolean;
  onDeleted: () => void;
}) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { role } = useActiveCircle();
  const { me, name } = useNames(people);
  const remove = useDeleteExpense(circleId);
  const { ask, confirmDialog } = useConfirm();
  const payment = expense.kind === 'PAYMENT';
  const mayChange = role === 'MAIN_CARETAKER' || role === 'SUB_CARETAKER' || expense.paidBy === me || expense.createdBy === me;
  const alone = notShared(expense);

  const facts: [string, string][] = payment
    ? [[t('visits.day'), fullDate(t, expense.date)]]
    : [
        [t('expenses.category'), t(`expenses.categories.${expense.category ?? 'OTHER'}`)],
        [t('expenses.paidBy'), name(expense.paidBy)],
        [t('visits.day'), fullDate(t, expense.date)],
      ];
  if (expense.note) facts.push([t('expenses.noteLabel'), expense.note]);
  facts.push([t('expenses.addedBy'), name(expense.createdBy)]);

  return (
    <Screen
      header={header}
      footer={mayChange && !payment ? <Button title={t('expenses.changeTitle')} icon="edit" onPress={() => router.push({ pathname: '/expense/add', params: { id: expense.id } })} /> : undefined}>
      {billFailed && !expense.bill ? <Notice tone="warning" message={t('expenses.billNotSaved')} /> : null}
      <Card style={styles.card}>
        <AppText variant="display">{rupees(expense.amount)}</AppText>
        {payment ? <AppText variant="titleMd">{`${name(expense.paidBy)} → ${name(expense.shares[0]?.user ?? '')}`}</AppText> : null}
        {facts.map(([label, value]) => (
          <View key={label}>
            <AppText variant="small" color="textSecondary">
              {label}
            </AppText>
            <AppText variant="label">{value}</AppText>
          </View>
        ))}
      </Card>
      {payment ? null : (
        <Card style={styles.card}>
          <AppText variant="titleMd">{t('expenses.shares')}</AppText>
          {alone ? (
            <AppText color="textSecondary">{t('expenses.splitNone')}</AppText>
          ) : (
            expense.shares.map((s) => (
              <View key={s.user} style={styles.line}>
                <AppText style={styles.flex}>{name(s.user)}</AppText>
                <AppText variant="label">{`${rupees(s.amount)} (${Math.round((s.amount * 100) / expense.amount)}%)`}</AppText>
              </View>
            ))
          )}
        </Card>
      )}
      {payment ? null : <Bill circleId={circleId} id={expense.id} billId={expense.bill?.id} mayChange={mayChange} />}
      {remove.isError ? <Notice tone="danger" message={t(getErrorMessageKey(remove.error))} /> : null}
      {mayChange ? (
        <Button
          title={t(payment ? 'expenses.deletePayment' : 'expenses.delete')}
          icon="delete"
          variant="dangerSoft"
          loading={remove.isPending}
          onPress={() =>
            ask({
              icon: 'delete',
              title: t('expenses.deleteTitle'),
              message: t('expenses.deleteConfirm'),
              confirmLabel: t(payment ? 'expenses.deletePayment' : 'expenses.delete'),
              onConfirm: () => remove.mutate(expense.id, { onSuccess: onDeleted }),
            })
          }
        />
      ) : null}
      {confirmDialog}
    </Screen>
  );
}

function Bill({ circleId, id, billId, mayChange }: { circleId: string; id: string; billId?: string; mayChange: boolean }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const link = useBillLink(circleId, id, billId);
  const save = useSaveBill(circleId);
  const [viewing, setViewing] = useState(false);
  const [picking, setPicking] = useState(false);
  const waiting = useWaitingBill(circleId, id);
  if (!billId && !mayChange && !waiting) return null;
  // The link changes every time; the cache key does not, so a photo is downloaded once and also opens offline.
  const source = waiting ? { uri: waiting } : link.data && billId ? { uri: link.data.url, cacheKey: billId } : null;
  const close = () => {
    save.reset();
    setPicking(false);
  };
  return (
    <Card style={styles.card}>
      <AppText variant="titleMd">{t('expenses.bill')}</AppText>
      {source ? (
        <Pressable onPress={() => setViewing(true)} accessibilityRole="imagebutton" accessibilityLabel={t('expenses.billOpen')}>
          <Image source={source} style={styles.bill} contentFit="cover" />
        </Pressable>
      ) : billId ? (
        link.isError ? <Button title={t('notes.files.tapToRetry')} icon="refresh" variant="secondary" onPress={() => void link.refetch()} /> : <LoadingState />
      ) : null}
      {waiting ? (
        <AppText variant="small" color="textSecondary">
          {t('outbox.waiting')}
        </AppText>
      ) : null}
      {mayChange && !waiting ? <Button title={t(billId ? 'medPhoto.change' : 'medPhoto.add')} icon="camera" variant="secondary" onPress={() => setPicking(true)} /> : null}
      <PhotoViewer source={source} label={t('expenses.bill')} visible={viewing} onClose={() => setViewing(false)} />
      <PhotoPickSheet
        visible={picking}
        title={t('expenses.bill')}
        help={t('expenses.billHelp')}
        maxPx={BILL_PX}
        saving={save.isPending && !!save.variables?.uri}
        removing={save.isPending && !save.variables?.uri}
        error={save.error}
        removeLabel={t('medPhoto.remove')}
        onPicked={(uri) => save.mutate({ id, uri }, { onSuccess: close })}
        onRemove={billId ? () => save.mutate({ id, uri: null }, { onSuccess: close }) : undefined}
        onClose={close}
      />
    </Card>
  );
}

const useStyles = makeStyles(() => ({
  flex: { flex: 1 },
  card: { gap: Spacing.md },
  line: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  bill: { width: '100%', height: 260, borderRadius: Radius.md },
}));
