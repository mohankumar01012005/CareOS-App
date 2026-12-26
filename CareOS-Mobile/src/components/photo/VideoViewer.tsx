import { useEvent } from 'expo';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Button, Notice } from '@/components/ui';
import { Spacing } from '@/constants/theme';

import { FullScreen } from './FullScreen';

type Props = { uri?: string; failed: boolean; onRetry: () => void; onClose: () => void };

/** One video on the whole screen; it starts by itself. Mount it only while it is open, so no player waits in the background. */
export function VideoViewer({ uri, failed, onRetry, onClose }: Props) {
  const { t } = useTranslation();
  return (
    <FullScreen visible closeLabel={t('chat.files.closeVideo')} onClose={onClose}>
      {failed ? <Failed onRetry={onRetry} /> : uri ? <Player key={uri} uri={uri} onRetry={onRetry} /> : <Loading />}
    </FullScreen>
  );
}

function Player({ uri, onRetry }: { uri: string; onRetry: () => void }) {
  const { t } = useTranslation();
  const player = useVideoPlayer(uri, (p) => p.play());
  const { status } = useEvent(player, 'statusChange', { status: player.status });
  if (status === 'error')
    return (
      <Failed
        onRetry={() => {
          // A link that is still good stays the same, so the player has to load it again itself.
          void player.replaceAsync(uri).then(() => player.play(), () => {});
          onRetry();
        }}
      />
    );
  return (
    <View style={styles.fill}>
      <VideoView player={player} style={styles.fill} contentFit="contain" buttonOptions={BUTTONS} accessibilityLabel={t('chat.files.video')} />
      {status === 'loading' ? (
        <View style={[StyleSheet.absoluteFill, styles.center]} pointerEvents="none">
          <ActivityIndicator size="large" color="#FFFFFF" />
        </View>
      ) : null}
    </View>
  );
}

/** Only what people need: play, a little back or forward, bigger. */
const BUTTONS = { showPrevious: false, showNext: false, showSettings: false };

const Loading = () => (
  <View style={[styles.fill, styles.center]}>
    <ActivityIndicator size="large" color="#FFFFFF" />
  </View>
);

function Failed({ onRetry }: { onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <View style={[styles.fill, styles.center]}>
      <Notice tone="warning" message={t('chat.files.openFailed')} />
      <Button title={t('common.tryAgain')} icon="refresh" onPress={onRetry} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, width: '100%' },
  center: { justifyContent: 'center', padding: Spacing.lg, gap: Spacing.md },
});
