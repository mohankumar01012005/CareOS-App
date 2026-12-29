import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable as PlainPressable, StyleSheet, View, type ViewInstance } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { useLogout } from '@/components/auth/LogoutDialog';
import { Avatar } from '@/components/home/TodayCards';
import { AppText, Icon, type IconName } from '@/components/ui';
import { Frozen } from '@/components/ui/Frozen';
import { Pressable } from '@/components/ui/Pressable';
import { Motion } from '@/constants/motion';
import { Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useActiveCircle } from '@/features/circles/use-circles';
import { usePresence } from '@/hooks/use-presence';
import { makeStyles, useColors } from '@/hooks/use-theme';
import { useSessionStore } from '@/store/session-store';

/** My photo on the top bar. A tap opens a small menu right below it: my profile, and log out (asks first). */
export function ProfileMenu() {
  const styles = useStyles();
  const { t } = useTranslation();
  const user = useSessionStore((s) => s.user);
  const { role } = useActiveCircle();
  const { askLogout, logoutDialog } = useLogout();

  const photo = useRef<ViewInstance>(null);
  const [top, setTop] = useState(0);
  const [open, setOpen] = useState(false);
  const { mounted, progress, start } = usePresence(open, true);
  const backdrop = useAnimatedStyle(() => ({ opacity: progress.get() }));
  const drop = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ translateY: (progress.get() - 1) * 8 }, { scale: 0.96 + 0.04 * progress.get() }],
  }));

  const show = () =>
    photo.current?.measureInWindow((_x, y, _width, height) => {
      setTop(y + height + Spacing.sm);
      setOpen(true);
    });
  const close = () => setOpen(false);
  /** The menu is gone before the next thing opens: iPhones cannot open one window over a closing one. */
  const then = (next: () => void) => () => {
    close();
    setTimeout(next, Motion.exit + 20);
  };

  return (
    <>
      <View ref={photo} collapsable={false}>
        <Pressable
          testID="profile-menu"
          onPress={show}
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          accessibilityLabel={t('today.profile', { name: user?.name ?? '' })}>
          <Avatar name={user?.name} photo={user?.profilePhoto} size={TouchTarget.min} />
        </Pressable>
      </View>

      {mounted ? (
        <Modal visible transparent statusBarTranslucent navigationBarTranslucent animationType="none" onShow={start} onRequestClose={close}>
          <View style={styles.window} pointerEvents={open ? 'auto' : 'none'}>
            <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, backdrop]} />
            <PlainPressable style={StyleSheet.absoluteFill} onPress={close} accessibilityRole="button" accessibilityLabel={t('common.close')} />
            <Animated.View style={[styles.menu, { top }, drop]} accessibilityViewIsModal>
              <Frozen frozen={!open}>
                <View style={styles.me}>
                  <Avatar name={user?.name} photo={user?.profilePhoto} size={TouchTarget.min} />
                  <View style={styles.flex}>
                    <AppText variant="label" numberOfLines={2}>
                      {user?.name ?? ''}
                    </AppText>
                    {role ? (
                      <AppText variant="small" color="textSecondary">
                        {t(`roles.${role}`)}
                      </AppText>
                    ) : null}
                  </View>
                </View>
                <Item icon="person" label={t('more.profile')} onPress={then(() => router.push('/profile'))} />
                <Item icon="logout" label={t('auth.logout')} danger onPress={then(askLogout)} />
              </Frozen>
            </Animated.View>
          </View>
        </Modal>
      ) : null}
      {logoutDialog}
    </>
  );
}

function Item({ icon, label, danger, onPress }: { icon: IconName; label: string; danger?: boolean; onPress: () => void }) {
  const styles = useStyles();
  const colors = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.item, pressed && styles.pressed]}>
      <View style={[styles.icon, { backgroundColor: danger ? colors.dangerSoft : colors.primarySoft }]}>
        <Icon name={icon} size={22} color={danger ? 'onDangerSoft' : 'onPrimarySoft'} />
      </View>
      <AppText variant="label" color={danger ? 'danger' : 'text'} style={styles.flex}>
        {label}
      </AppText>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  window: {
    flex: 1,
  },
  backdrop: {
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  // Below the photo, in line with its right side.
  menu: {
    position: 'absolute',
    right: Spacing.lg,
    width: 264,
    maxWidth: '90%',
    borderRadius: Radius.lg,
    overflow: 'hidden',
    backgroundColor: colors.surface,
    transformOrigin: 'top right',
  },
  me: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.lg,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: TouchTarget.min + Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    backgroundColor: colors.surfaceMuted,
  },
  flex: {
    flex: 1,
  },
}));
