import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { Expense } from '@/api/expenses.api';
import { AppText, Icon } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { Spacing, TouchTarget } from '@/constants/theme';
import { CATEGORY_ICONS, rupees } from '@/features/expenses/money';
import { makeStyles } from '@/hooks/use-theme';
import { dayLabel } from '@/utils/date-labels';

/** One line of the list: what it was, who paid, how much. Money given back shows "Ravi → Asha". */
export function ExpenseRow({ entry, name, divider }: { entry: Expense; name: (id: string) => string; divider?: boolean }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const payment = entry.kind === 'PAYMENT';
  const category = entry.category ?? 'OTHER';
  const title = payment ? t('expenses.payment') : entry.note || t(`expenses.categories.${category}`);
  const who = payment ? `${name(entry.paidBy)} → ${name(entry.shares[0]?.user ?? '')}` : t('expenses.paidByName', { name: name(entry.paidBy) });
  const line = `${dayLabel(t, entry.date)} • ${who}`;
  return (
    <Pressable
      onPress={() => (entry.waiting ? router.push('/waiting') : router.push({ pathname: '/expense/[id]', params: { id: entry.id } }))}
      accessibilityRole="button"
      accessibilityLabel={[title, rupees(entry.amount), line, entry.bill && t('expenses.bill'), entry.waiting && t('outbox.waiting')].filter(Boolean).join(', ')}
      style={[styles.row, divider && styles.divider]}>
      <View style={[styles.icon, payment && styles.paid]}>
        <Icon name={payment ? 'swap' : CATEGORY_ICONS[category]} size={22} color={payment ? 'onSuccessSoft' : 'onPrimarySoft'} />
      </View>
      <View style={styles.flex}>
        <AppText variant="label" numberOfLines={2}>
          {title}
        </AppText>
        <AppText variant="small" color="textSecondary">
          {line}
        </AppText>
      </View>
      {entry.waiting ? <Icon name="time" size={18} color="warning" /> : null}
      {entry.bill ? <Icon name="photo" size={18} color="textSecondary" /> : null}
      <AppText variant="label">{rupees(entry.amount)}</AppText>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: { flex: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minHeight: TouchTarget.min + Spacing.lg,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  divider: { borderTopWidth: 1, borderTopColor: colors.border },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  paid: { backgroundColor: colors.successSoft },
}));
