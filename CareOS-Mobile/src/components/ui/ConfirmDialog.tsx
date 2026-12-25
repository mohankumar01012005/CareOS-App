import { useTranslation } from 'react-i18next';
import { Modal, Pressable as PlainPressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { Radius, Spacing } from '@/constants/theme';
import { usePresence } from '@/hooks/use-presence';
import { makeStyles } from '@/hooks/use-theme';

import { AppText } from './AppText';
import { Button } from './Button';
import { Frozen } from './Frozen';
import { Icon, type IconName } from './Icon';

type ConfirmDialogProps = {
  visible: boolean;
  icon: IconName;
  title: string;
  message: string;
  /** What the red button does, e.g. "Log out". */
  confirmLabel: string;
  /** The red button turns and nothing can be tapped. */
  working?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

/** "Are you sure?" in the middle of the screen, in the app's own look (light and dark). */
export function ConfirmDialog({ visible, icon, title, message, confirmLabel, working = false, onConfirm, onCancel }: ConfirmDialogProps) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { mounted, progress, start } = usePresence(visible, true);
  const backdrop = useAnimatedStyle(() => ({ opacity: progress.get() }));
  const pop = useAnimatedStyle(() => ({ opacity: progress.get(), transform: [{ scale: 0.94 + 0.06 * progress.get() }] }));
  const cancel = () => {
    if (!working) onCancel();
  };

  if (!mounted) return null;
  return (
    <Modal visible transparent statusBarTranslucent navigationBarTranslucent animationType="none" onShow={start} onRequestClose={cancel}>
      <View style={styles.window} pointerEvents={visible ? 'auto' : 'none'}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, backdrop]} />
        <PlainPressable style={StyleSheet.absoluteFill} onPress={cancel} accessible={false} />
        <Animated.View style={[styles.card, pop]} accessibilityViewIsModal accessibilityRole="alert">
          <Frozen frozen={!visible}>
            <View style={styles.body}>
              <View style={styles.badge}>
                <Icon name={icon} size={30} color="danger" />
              </View>
              <AppText variant="heading" align="center">
                {title}
              </AppText>
              <AppText align="center">{message}</AppText>
              <View style={styles.buttons}>
                <Button testID="confirm-yes" title={confirmLabel} icon={icon} variant="danger" loading={working} onPress={onConfirm} />
                <Button title={t('common.cancel')} variant="secondary" disabled={working} onPress={cancel} />
              </View>
            </View>
          </Frozen>
        </Animated.View>
      </View>
    </Modal>
  );
}

const useStyles = makeStyles((colors) => ({
  window: {
    flex: 1,
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  backdrop: {
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  card: {
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
    backgroundColor: colors.surface,
    borderRadius: Radius.lg,
  },
  body: {
    gap: Spacing.md,
    padding: Spacing.lg,
  },
  badge: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.dangerSoft,
  },
  buttons: {
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
}));
