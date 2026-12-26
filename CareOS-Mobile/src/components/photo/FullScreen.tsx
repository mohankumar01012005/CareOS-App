import type { ReactNode } from 'react';
import { Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText, Icon } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { Radius, Spacing, TouchTarget } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';

/** A photo or video on the whole screen, with a big Close button. */
export function FullScreen({ visible, closeLabel, onClose, children }: { visible: boolean; closeLabel: string; onClose: () => void; children: ReactNode }) {
  const styles = useStyles();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <SafeAreaView style={styles.full}>
        {children}
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={closeLabel} style={styles.close}>
          <Icon name="close" size={26} />
          <AppText variant="label">{closeLabel}</AppText>
        </Pressable>
      </SafeAreaView>
    </Modal>
  );
}

const useStyles = makeStyles((colors) => ({
  full: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)' },
  close: {
    minHeight: TouchTarget.min,
    margin: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    borderRadius: Radius.md,
    backgroundColor: colors.surface,
  },
}));
