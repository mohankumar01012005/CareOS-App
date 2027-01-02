import { router, usePathname } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EVERYONE } from '@/api/chat.api';
import { AppText, Icon } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { Spacing, TouchTarget } from '@/constants/theme';
import { useCall } from '@/features/calls/call';
import { statusKey } from '@/features/calls/state';
import { makeStyles } from '@/hooks/use-theme';

import { CallTime } from './CallTime';

/** A call is going on and another page is open. Not in the first moment, while its page is still opening. */
export function useCallBar() {
  const pathname = usePathname();
  return useCall((s) => !!s.active?.call) && pathname !== '/call';
}

/** On top of every page during a call: a tap leads back to it. */
export function CallBar() {
  const styles = useStyles();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const shown = useCallBar();
  const active = useCall((s) => s.active);
  if (!shown || !active) return null;
  const name = active.chatWith === EVERYONE ? t('chat.everyone') : active.name;
  return (
    <Pressable
      onPress={() => router.navigate('/call')}
      pressScale={1}
      accessibilityRole="button"
      accessibilityLabel={t('calls.backTo', { name })}
      style={[styles.bar, { paddingTop: insets.top + Spacing.sm }]}>
      <Icon name={active.cameraOn ? 'video' : 'call'} size={22} color="onCall" />
      <AppText variant="labelMd" color="onCall" numberOfLines={1} style={styles.flex}>
        {t('calls.backTo', { name })}
      </AppText>
      <AppText variant="labelMd" color="onCall">
        {active.phase === 'talking' && active.since ? <CallTime since={active.since} /> : t(statusKey(active.phase, active.call, active.reason, active.reconnecting), { name })}
      </AppText>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  bar: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, minHeight: TouchTarget.min, paddingHorizontal: Spacing.lg, paddingBottom: Spacing.sm, backgroundColor: colors.callAnswer },
  flex: { flex: 1 },
}));
