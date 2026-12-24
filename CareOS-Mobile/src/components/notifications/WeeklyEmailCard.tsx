import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { updateProfile } from '@/api/auth.api';
import { getErrorMessageKey } from '@/api/errors';
import { AppText, Chip, Icon, Notice } from '@/components/ui';
import { Appear } from '@/components/ui/Appear';
import { Spacing, cardSurface } from '@/constants/theme';
import { useWeeklyEmailAvailable } from '@/features/auth/use-phone-login';
import { useActiveCircle } from '@/features/circles/use-circles';
import { makeStyles } from '@/hooks/use-theme';
import { useSessionStore } from '@/store/session-store';

/** Sunday's email with the numbers of the week: on / off. Hidden for accounts without an email. */
export function WeeklyEmailCard() {
  const styles = useStyles();
  const { t } = useTranslation();
  const available = useWeeklyEmailAvailable();
  const { circles } = useActiveCircle();
  const user = useSessionStore((s) => s.user);
  const setUser = useSessionStore((s) => s.setUser);
  const save = useMutation({ mutationFn: (weeklyEmail: boolean) => updateProfile({ weeklyEmail }), onSuccess: setUser });
  // The server does not send it to patients and doctors.
  const forMe = (circles.data ?? []).some((c) => c.role !== 'CARE_RECEIVER' && c.role !== 'PAID_DOCTOR');
  if (!available || !user?.email || !forMe) return null;

  const on = save.isPending ? save.variables : !!user.weeklyEmail;
  return (
    <Appear style={styles.card}>
      <View style={styles.row}>
        <Icon name="email" size={24} color="primary" />
        <AppText variant="label" style={styles.flex}>
          {t('notif.weekly')}
        </AppText>
      </View>
      <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel={t('notif.weekly')}>
        <Chip label={t('notif.weeklyOn')} selected={on} onPress={() => save.mutate(true)} />
        <Chip label={t('notif.weeklyOff')} selected={!on} onPress={() => save.mutate(false)} />
      </View>
      <AppText variant="small" color="textSecondary">
        {t('notif.weeklyHelp', { email: user.email })}
      </AppText>
      {save.isError ? <Notice tone="danger" message={t(getErrorMessageKey(save.error))} /> : null}
    </Appear>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: { flex: 1 },
  card: { ...cardSurface(colors), gap: Spacing.sm, padding: Spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: Spacing.sm },
}));
