import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { getErrorMessageKey } from '@/api/errors';
import type { ExpenseMonth } from '@/api/expenses.api';
import { ExpenseRow } from '@/components/expenses/ExpenseRow';
import { SettleCard } from '@/components/expenses/SettleCard';
import { AppText, Button, Card, EmptyState, ErrorState, Icon, LoadingState, Notice, ProgressBar, Screen, ShowMore, Toast, TopBar } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { PullRefresh } from '@/components/ui/PullRefresh';
import { Spacing, TouchTarget, cardSurface } from '@/constants/theme';
import { useActiveCircle } from '@/features/circles/use-circles';
import { addMonths, CATEGORY_ICONS, rupees } from '@/features/expenses/money';
import { useExpenseMonth, useNames } from '@/features/expenses/use-expenses';
import { useShowMore } from '@/hooks/use-show-more';
import { makeStyles, useColors } from '@/hooks/use-theme';
import { monthName } from '@/utils/date-labels';
import { localDateString } from '@/utils/time';

/** Expenses of one month: total, who owes whom, what it was for, and every entry. */
export default function ExpensesScreen() {
  const colors = useColors();
  const styles = useStyles();
  const { t } = useTranslation();
  const { circle, can, role } = useActiveCircle();
  const circleId = circle?.id ?? '';
  const thisMonth = localDateString().slice(0, 7);
  const [month, setMonth] = useState(thisMonth);
  const [saved, setSaved] = useState<'visits.saved' | 'outbox.saved' | null>(null);
  const query = useExpenseMonth(circleId, month, can.seeExpenses);
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/more'));
  const header = <TopBar title={t('expenses.title')} onBack={goBack} />;

  if (!can.seeExpenses) {
    return (
      <Screen header={header}>
        <Notice tone="info" icon="lock" message={t('expenses.onlyFamily')} />
      </Screen>
    );
  }
  const data = query.data;
  const caretaker = role === 'MAIN_CARETAKER' || role === 'SUB_CARETAKER';

  return (
    <View style={styles.flex}>
      <Screen
        header={header}
        refreshControl={<PullRefresh refreshing={query.isRefetching} onRefresh={() => void query.refetch()} colors={[colors.primary]} />}
        footer={<Button title={t('expenses.add')} icon="add" onPress={() => router.push('/expense/add')} />}>
        <View style={styles.month}>
          <Arrow icon="back" label={t('dates.prevMonth')} disabled={!!data && month <= data.firstMonth} onPress={() => setMonth(addMonths(month, -1))} />
          <AppText variant="heading" align="center" style={styles.flex}>
            {`${monthName(t, Number(month.slice(5)) - 1)} ${month.slice(0, 4)}`}
          </AppText>
          <Arrow icon="forward" label={t('dates.nextMonth')} disabled={month >= thisMonth} onPress={() => setMonth(addMonths(month, 1))} />
        </View>
        {data ? (
          <Month key={month} data={data} circleId={circleId} caretaker={caretaker} onPaidBack={(queued) => setSaved(queued ? 'outbox.saved' : 'visits.saved')} />
        ) : query.isPending ? (
          <LoadingState />
        ) : (
          <ErrorState message={t(getErrorMessageKey(query.error))} onRetry={() => query.refetch()} retrying={query.isFetching} />
        )}
      </Screen>
      <Toast message={saved ? t(saved) : ''} visible={!!saved} onClose={() => setSaved(null)} okLabel={t('common.ok')} icon="check" />
    </View>
  );
}

function Month({ data, circleId, caretaker, onPaidBack }: { data: ExpenseMonth; circleId: string; caretaker: boolean; onPaidBack: (queued: boolean) => void }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { name } = useNames(data.people);
  const page = useShowMore(data.expenses.length, data.month);
  return (
    <>
      <Card style={styles.card}>
        <AppText color="textSecondary">{t('expenses.total')}</AppText>
        <AppText variant="display">{rupees(data.total)}</AppText>
        {data.paidBy.map(({ user, amount }) => (
          <View key={user} style={styles.line}>
            <AppText style={styles.flex}>{t('expenses.paidByName', { name: name(user) })}</AppText>
            <AppText variant="label">{rupees(amount)}</AppText>
          </View>
        ))}
      </Card>

      <SettleCard circleId={circleId} settle={data.settle} people={data.people} caretaker={caretaker} onSaved={onPaidBack} />

      {data.expenses.length ? (
        <>
          {data.byCategory.length ? (
            <Card style={styles.card}>
              <AppText variant="titleMd">{t('expenses.byCategory')}</AppText>
              {data.byCategory.map(({ category, amount }) => (
                <View key={category} style={styles.category}>
                  <View style={styles.line}>
                    <Icon name={CATEGORY_ICONS[category]} size={20} color="primary" />
                    <AppText style={styles.flex}>{t(`expenses.categories.${category}`)}</AppText>
                    <AppText variant="label">{rupees(amount)}</AppText>
                  </View>
                  <ProgressBar value={amount} max={data.total} />
                </View>
              ))}
            </Card>
          ) : null}
          <AppText variant="titleMd">{t('expenses.all')}</AppText>
          <View style={styles.list}>
            {data.expenses.slice(0, page.count).map((entry, i) => (
              <ExpenseRow key={entry.id} entry={entry} name={name} divider={i > 0} />
            ))}
          </View>
          <ShowMore remaining={page.remaining} onPress={page.more} />
        </>
      ) : (
        <EmptyState icon="rupee" title={t('expenses.emptyTitle')} message={t('expenses.emptyMessage')} />
      )}
    </>
  );
}

function Arrow({ icon, label, disabled, onPress }: { icon: 'back' | 'forward'; label: string; disabled: boolean; onPress: () => void }) {
  const styles = useStyles();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      accessibilityLabel={label}
      style={[styles.arrow, disabled && styles.off]}>
      <Icon name={icon} size={24} color="primary" />
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: { flex: 1 },
  month: { flexDirection: 'row', alignItems: 'center' },
  arrow: { width: TouchTarget.min, height: TouchTarget.min, alignItems: 'center', justifyContent: 'center' },
  off: { opacity: 0.35 },
  card: { gap: Spacing.sm },
  line: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  category: { gap: Spacing.xs },
  list: { ...cardSurface(colors), overflow: 'hidden' },
}));
