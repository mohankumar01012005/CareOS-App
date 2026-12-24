import { Image, type ImageSource } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText, Icon } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { Radius, Spacing, TouchTarget } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';

/** One photo on the whole screen, with a big Close button. */
export function PhotoViewer({ source, label, visible, onClose }: { source: ImageSource | null; label: string; visible: boolean; onClose: () => void }) {
  const styles = useStyles();
  const { t } = useTranslation();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <SafeAreaView style={styles.full}>
        <Image source={source} style={styles.fill} contentFit="contain" accessibilityLabel={label} />
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={t('notes.files.closePhoto')} style={styles.close}>
          <Icon name="close" size={26} />
          <AppText variant="label">{t('notes.files.closePhoto')}</AppText>
        </Pressable>
      </SafeAreaView>
    </Modal>
  );
}

const useStyles = makeStyles((colors) => ({
  full: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)' },
  fill: { flex: 1, width: '100%' },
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
