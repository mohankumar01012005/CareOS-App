import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { ExpensePerson, Settlement } from '@/api/expenses.api';
import { getErrorMessageKey } from '@/api/errors';
import { AppText, BottomSheet, Button, Card, Icon, Input, Notice } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { rupees, toPaise, typedAmount } from '@/features/expenses/money';
import { useNames, useSavePayment } from '@/features/expenses/use-expenses';
import { makeStyles } from '@/hooks/use-theme';
import { localDateString } from '@/utils/time';

type Props = {
  circleId: string;
  settle: Settlement[];
  people: ExpensePerson[];
  /** Caretakers write it down for everybody; others only for themselves. */
  caretaker: boolean;
  onSaved: (queued: boolean) => void;
};

/** "Ravi should give Asha ₹500", with a button for when the money was given. */
export function SettleCard({ circleId, settle, people, caretaker, onSaved }: Props) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { me, full } = useNames(people);
  const save = useSavePayment(circleId);
  const [open, setOpen] = useState(false);
  const [debt, setDebt] = useState<Settlement | null>(null);
  const [typed, setTyped] = useState('');
  const [tried, setTried] = useState(false);
  const amount = toPaise(typed);

  const sentence = ({ from, to }: Settlement) =>
    from === me
      ? t('expenses.iOwe', { name: full(to) })
      : to === me
        ? t('expenses.owesMe', { name: full(from) })
        : t('expenses.owes', { from: full(from), to: full(to) });

  const start = (s: Settlement) => {
    save.reset();
    setTried(false);
    setTyped(typedAmount(s.amount));
    setDebt(s);
    setOpen(true);
  };
  const submit = () => {
    setTried(true);
    if (!debt || !amount) return;
    save.mutate(
      { from: debt.from, to: debt.to, amount, date: localDateString() },
      {
        onSuccess: ({ queued }) => {
          setOpen(false);
          onSaved(queued);
        },
      },
    );
  };

  return (
    <Card style={styles.card}>
      <AppText variant="titleMd">{t('expenses.owesTitle')}</AppText>
      {settle.length ? (
        <>
          {settle.map((s) => (
            <View key={`${s.from}${s.to}`} style={styles.debt}>
              <View style={styles.line}>
                <AppText style={styles.flex}>{sentence(s)}</AppText>
                <AppText variant="heading" color={s.from === me ? 'danger' : s.to === me ? 'success' : 'text'}>
                  {rupees(s.amount)}
                </AppText>
              </View>
              {caretaker || s.from === me || s.to === me ? (
                <Button title={t('expenses.paidBack')} icon="check" variant="secondary" onPress={() => start(s)} />
              ) : null}
            </View>
          ))}
          <AppText variant="small" color="textSecondary">
            {t('expenses.owesHelp')}
          </AppText>
        </>
      ) : (
        <View style={styles.line}>
          <Icon name="check" size={22} color="success" />
          <AppText style={styles.flex}>{t('expenses.even')}</AppText>
        </View>
      )}
      <BottomSheet
        visible={open}
        title={t('expenses.payment')}
        onClose={() => setOpen(false)}
        footer={<Button title={t('expenses.paymentSave')} icon="check" loading={save.isPending} onPress={submit} />}>
        {debt ? <AppText variant="label">{`${full(debt.from)} → ${full(debt.to)}`}</AppText> : null}
        <Input
          label={t('expenses.amount')}
          value={typed}
          onChangeText={setTyped}
          keyboardType="decimal-pad"
          maxLength={12}
          error={tried && !amount ? t('expenses.amountError') : undefined}
        />
        <AppText variant="small" color="textSecondary">
          {t('expenses.paymentHelp')}
        </AppText>
        {save.isError ? <Notice tone="danger" message={t(getErrorMessageKey(save.error))} /> : null}
      </BottomSheet>
    </Card>
  );
}

const useStyles = makeStyles((colors) => ({
  card: { gap: Spacing.md },
  flex: { flex: 1 },
  debt: { gap: Spacing.sm, paddingBottom: Spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border },
  line: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
}));
