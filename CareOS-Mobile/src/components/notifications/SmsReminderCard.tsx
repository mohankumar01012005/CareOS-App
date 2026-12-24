import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { updateProfile } from '@/api/auth.api';
import { getErrorMessageKey } from '@/api/errors';
import { LinkPhoneSheet } from '@/components/auth/LinkPhoneSheet';
import { AppText, Chip, Icon, Notice } from '@/components/ui';
import { Appear } from '@/components/ui/Appear';
import { Spacing, cardSurface } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';
import { showMobile } from '@/features/auth/schemas';
import { useSmsRemindersAvailable } from '@/features/auth/use-phone-login';
import { useActiveCircle } from '@/features/circles/use-circles';
import { useSessionStore } from '@/store/session-store';

/** "Text me if a medicine is missed": on / off. Needs a checked phone number first. */
export function SmsReminderCard() {
  const styles = useStyles();
  const { t } = useTranslation();
  const available = useSmsRemindersAvailable();
  const { role } = useActiveCircle();
  const user = useSessionStore((s) => s.user);
  const setUser = useSessionStore((s) => s.setUser);
  const [asking, setAsking] = useState(false);
  const save = useMutation({ mutationFn: (smsReminders: boolean) => updateProfile({ smsReminders }), onSuccess: setUser });
  // Patients and doctors are never told about missed medicines.
  if (!available || !user || !role || role === 'CARE_RECEIVER' || role === 'PAID_DOCTOR') return null;

  const on = save.isPending ? save.variables : !!user.smsReminders;
  return (
    <Appear style={styles.card}>
      <View style={styles.head}>
        <Icon name="email" size={24} color="primary" />
        <AppText variant="label" style={styles.flex}>
          {t('notif.sms')}
        </AppText>
      </View>
      <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel={t('notif.sms')}>
        <Chip label={t('notif.smsOn')} selected={on} onPress={() => (user.loginPhone ? save.mutate(true) : setAsking(true))} />
        <Chip label={t('notif.smsOff')} selected={!on} onPress={() => save.mutate(false)} />
      </View>
      <AppText variant="small" color="textSecondary">
        {on && user.loginPhone ? t('notif.smsTo', { phone: showMobile(user.loginPhone) }) : t('notif.smsHelp')}
      </AppText>
      {save.isError ? <Notice tone="danger" message={t(getErrorMessageKey(save.error))} /> : null}
      <LinkPhoneSheet
        visible={asking}
        phone={user.phone ?? undefined}
        onClose={() => setAsking(false)}
        onLinked={() => {
          setAsking(false);
          save.mutate(true);
        }}
      />
    </Appear>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: {
    flex: 1,
  },
  card: {
    ...cardSurface(colors),
    gap: Spacing.sm,
    padding: Spacing.md,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  chips: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
}));
