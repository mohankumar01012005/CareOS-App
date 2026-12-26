import { Image, type ImageSource } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';

import { FullScreen } from './FullScreen';

/** One photo on the whole screen. */
export function PhotoViewer({ source, label, visible, onClose }: { source: ImageSource | null; label: string; visible: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <FullScreen visible={visible} closeLabel={t('notes.files.closePhoto')} onClose={onClose}>
      <Image source={source} style={styles.fill} contentFit="contain" accessibilityLabel={label} />
    </FullScreen>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1, width: '100%' } });
