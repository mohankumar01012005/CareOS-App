import { useTranslation } from 'react-i18next';
import { Linking, View } from 'react-native';

import { AppText, Icon } from '@/components/ui';
import { Appear } from '@/components/ui/Appear';
import { Pressable } from '@/components/ui/Pressable';
import { Radius, Spacing, TouchTarget, cardSurface } from '@/constants/theme';
import { callNow } from '@/features/calls/open-call';
import { useCallsAvailable } from '@/features/calls/use-calls';
import { useActiveCircle } from '@/features/circles/use-circles';
import { useFamilyToCall } from '@/features/sos/use-sos';
import { makeStyles } from '@/hooks/use-theme';

/** Home shows the closest people; everybody is under More → Family. */
const MAX_PEOPLE = 3;

/**
 * One tap calls: with the phone's dialer when there is a number, because that also works without internet, otherwise
 * inside CareOS. The camera on the right starts a video call.
 */
export function useCallFamily() {
  const { circle } = useActiveCircle();
  const inApp = useCallsAvailable();
  const patientName = circle?.careRecipient?.fullName ?? circle?.name ?? '';
  return useFamilyToCall().map((c) => {
    const call = (video: boolean) => circle && c.userId && callNow({ circleId: circle.id, chatWith: c.userId, name: c.name, photo: c.photo, patientName, video });
    return { ...c, call: () => void (c.phone ? Linking.openURL(`tel:${c.phone}`) : call(false)), videoCall: inApp && c.userId ? () => void call(true) : null };
  });
}

export function CallFamilyCard() {
  const contacts = useCallFamily();
  const styles = useStyles();
  const { t } = useTranslation();
  if (!contacts.length) return null;
  return (
    <Appear style={styles.card}>
      <AppText variant="titleMd" accessibilityRole="header" style={styles.title}>
        {t('simple.callFamily')}
      </AppText>
      {contacts.slice(0, MAX_PEOPLE).map((c) => (
        <View key={c.userId ?? c.phone} style={styles.line}>
        <Pressable
          onPress={c.call}
          accessibilityRole="button"
          accessibilityLabel={t('simple.call', { name: c.name })}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
          <View style={styles.icon}>
            <Icon name="call" size={24} color="onPrimary" />
          </View>
          <View style={styles.flex}>
            <AppText variant="label">{c.name}</AppText>
            <AppText variant="small" color="textSecondary">
              {c.relationship || (c.role ? t(`roles.${c.role}`) : t('emergency.contact'))}
            </AppText>
          </View>
        </Pressable>
          {c.videoCall ? <VideoButton name={c.name} onPress={c.videoCall} /> : null}
        </View>
      ))}
    </Appear>
  );
}

/** Round button with its word below: "Video". */
export function VideoButton({ name, large = false, onPress }: { name: string; large?: boolean; onPress: () => void }) {
  const styles = useStyles();
  const { t } = useTranslation();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={t('calls.videoTo', { name })} style={({ pressed }) => [styles.video, pressed && styles.pressed]}>
      <Icon name="video" size={large ? 40 : 28} color="primary" />
      <AppText variant={large ? 'label' : 'labelSm'} color="primary">
        {t('chat.files.video')}
      </AppText>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  card: {
    ...cardSurface(colors),
    overflow: 'hidden',
  },
  title: {
    padding: Spacing.lg,
  },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  row: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: 64,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
  },
  video: {
    minWidth: TouchTarget.min + 16,
    minHeight: TouchTarget.min + 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.md,
    marginRight: Spacing.sm,
  },
  icon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  pressed: {
    backgroundColor: colors.surfaceMuted,
  },
  flex: {
    flex: 1,
  },
}));
