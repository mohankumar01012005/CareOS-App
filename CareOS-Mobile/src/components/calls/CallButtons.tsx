import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { EVERYONE } from '@/api/chat.api';
import { Icon, useConfirm } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { Radius, TouchTarget } from '@/constants/theme';
import { callNow } from '@/features/calls/open-call';
import { useCallsAvailable } from '@/features/calls/use-calls';
import { useActiveCircle } from '@/features/circles/use-circles';
import { makeStyles } from '@/hooks/use-theme';

/** What to do for "Call" and "Video call" with one person or everyone. A call to everyone asks first: many phones ring. */
export function useCallPerson(chatWith: string, name: string, photo?: string | null) {
  const { t } = useTranslation();
  const { circle, can } = useActiveCircle();
  const available = useCallsAvailable() && (chatWith !== EVERYONE || can.callEveryone);
  const { ask, confirmDialog } = useConfirm();
  const patientName = circle?.careRecipient?.fullName ?? circle?.name ?? '';
  const call = (video: boolean) => {
    if (!circle) return;
    const go = () => callNow({ circleId: circle.id, chatWith, name, photo, patientName, video });
    if (chatWith !== EVERYONE) return go();
    ask({
      icon: video ? 'video' : 'call',
      title: t('calls.everyoneTitle'),
      message: t('calls.everyoneMessage', { patient: patientName }),
      confirmLabel: t(video ? 'calls.video' : 'calls.voice'),
      friendly: true,
      onConfirm: go,
    });
  };
  return { available, call, confirmDialog };
}

/** Voice and video, on top of a chat. */
export function CallButtons({ chatWith, name, photo }: { chatWith: string; name: string; photo?: string | null }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { available, call, confirmDialog } = useCallPerson(chatWith, name, photo);
  if (!available) return null;
  return (
    <View style={styles.row}>
      <Pressable onPress={() => call(false)} accessibilityRole="button" accessibilityLabel={t('calls.voiceTo', { name })} style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
        <Icon name="call" size={24} color="primary" />
      </Pressable>
      <Pressable onPress={() => call(true)} accessibilityRole="button" accessibilityLabel={t('calls.videoTo', { name })} style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
        <Icon name="video" size={26} color="primary" />
      </Pressable>
      {confirmDialog}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  row: { flexDirection: 'row' },
  button: { width: TouchTarget.min, height: TouchTarget.min, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center' },
  pressed: { backgroundColor: colors.surfaceMuted },
}));
