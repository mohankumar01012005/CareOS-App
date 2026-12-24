import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Linking, View } from 'react-native';

import { AppText, Button, Icon } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { Radius, Spacing } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';
import { EMERGENCY_NUMBER } from '@/features/sos/contacts';
import { useOpenSos, useSosContacts } from '@/features/sos/use-sos';
import { useSessionStore } from '@/store/session-store';
import { formatTimeOfDay } from '@/utils/time';

/** Big red button. Opens a countdown first, so a wrong tap can be stopped. */
export function SosButton() {
  const styles = useStyles();
  const { t } = useTranslation();
  return (
    <Pressable
      onPress={() => router.push('/sos')}
      accessibilityRole="button"
      accessibilityLabel={t('sos.button')}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
      <Icon name="emergency" size={36} color="onPrimary" />
      <View style={styles.flex}>
        <AppText variant="title" color="onPrimary">
          {t('sos.button')}
        </AppText>
        <AppText color="onPrimary">{t('sos.buttonHint')}</AppText>
      </View>
    </Pressable>
  );
}

/** Shown on Home while somebody in this family needs help. */
export function SosBanner({ circleId }: { circleId: string }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const myId = useSessionStore((s) => s.user?.id);
  const { data } = useOpenSos(circleId);

  return (data ?? []).map((sos) => {
    const mine = (sos.sentBy?.id ?? sos.sentBy?._id) === myId;
    return (
      <Pressable
        key={sos.id}
        appear
        onPress={() => router.push({ pathname: '/sos/[id]', params: { id: sos.id } })}
        accessibilityRole="button"
        accessibilityLiveRegion="assertive"
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
        <Icon name="emergency" size={32} color="onPrimary" />
        <View style={styles.flex}>
          <AppText variant="heading" color="onPrimary">
            {mine ? t('sos.bannerMine') : t('sos.needsHelp', { name: sos.sentBy?.name ?? '' })}
          </AppText>
          <AppText color="onPrimary">{t('sos.bannerHint', { time: formatTimeOfDay(sos.createdAt) ?? '' })}</AppText>
        </View>
        <Icon name="chevronRight" size={24} color="onPrimary" />
      </Pressable>
    );
  });
}

/** 112 first, then the family. Phone calls work without internet. */
export function SosCalls() {
  const styles = useStyles();
  const { t } = useTranslation();
  const contacts = useSosContacts();
  const call = (phone: string) => void Linking.openURL(`tel:${phone}`);
  return (
    <View style={styles.calls}>
      <Button title={t('sos.call112')} icon="call" variant="danger" onPress={() => call(EMERGENCY_NUMBER)} />
      {contacts.map((c) => (
        <Button
          key={c.phone}
          title={t('sos.callPerson', { name: c.name, who: c.relationship || (c.role ? t(`roles.${c.role}`) : t('emergency.contact')) })}
          icon="call"
          variant="secondary"
          onPress={() => call(c.phone)}
        />
      ))}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: {
    flex: 1,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.lg,
    borderRadius: Radius.lg,
    backgroundColor: colors.danger,
  },
  pressed: {
    backgroundColor: colors.onDangerSoft,
  },
  calls: {
    gap: Spacing.sm,
  },
}));
