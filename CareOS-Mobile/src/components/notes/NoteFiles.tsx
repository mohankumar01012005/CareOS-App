import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { Note, NoteFile } from '@/api/notes.api';
import { PhotoViewer } from '@/components/photo/PhotoViewer';
import { AppText, Icon, Pill, ProgressBar, type IconName } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { Radius, Spacing, TouchTarget, cardSurface } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';
import { clock, countFiles } from '@/features/notes/file-labels';
import { useFileSource } from '@/features/notes/use-note-files';

/** "2 photos", "Voice 0:12" on a note card. Loads nothing, so the list stays light on slow internet. */
export function FilePills({ files }: { files?: NoteFile[] }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { photos, voices, voiceSeconds } = countFiles(files);
  if (!photos && !voices) return null;
  return (
    <View style={styles.pills}>
      {photos ? <Pill tone="primary" icon="photo" iconSize={14} label={t('notes.files.photos', { count: photos })} /> : null}
      {voices ? <Pill tone="primary" icon="mic" iconSize={14} label={t('notes.files.voiceLength', { time: clock(voiceSeconds) })} /> : null}
    </View>
  );
}

/** The photos and voice messages of an opened note. */
export function NoteFiles({ circleId, note }: { circleId: string; note: Note }) {
  const styles = useStyles();
  const files = note.files ?? [];
  const photos = files.filter((f) => f.kind === 'PHOTO');
  const voices = files.filter((f) => f.kind === 'VOICE');
  if (!files.length) return null;
  return (
    <View style={styles.list}>
      {photos.length ? (
        <View style={styles.photos}>
          {photos.map((f, i) => (
            <Photo key={f.id} circleId={circleId} noteId={note.id} file={f} number={i + 1} />
          ))}
        </View>
      ) : null}
      {voices.map((f) => (
        <Voice key={f.id} circleId={circleId} noteId={note.id} file={f} />
      ))}
    </View>
  );
}

type FileProps = { circleId: string; noteId: string; file: NoteFile };

function Photo({ circleId, noteId, file, number }: FileProps & { number: number }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { uri, failed, retry } = useFileSource(circleId, noteId, file);
  const [open, setOpen] = useState(false);
  const [broken, setBroken] = useState(false);
  // The link changes every time; the cache key does not, so a photo is downloaded once and also opens offline.
  const source = uri ? { uri, cacheKey: file.id } : null;
  const unavailable = failed || broken;

  return (
    <>
      <Pressable
        onPress={() => {
          if (!unavailable) return setOpen(true);
          setBroken(false);
          void retry();
        }}
        accessibilityRole="imagebutton"
        accessibilityLabel={unavailable ? t('notes.files.tapToRetry') : t('notes.files.openPhoto', { number })}
        style={styles.thumb}>
        {unavailable ? (
          <View style={styles.center}>
            <Icon name="refresh" color="textSecondary" />
            <AppText variant="labelSm" color="textSecondary" align="center">
              {t('notes.files.tapToRetry')}
            </AppText>
          </View>
        ) : (
          <Image source={source} style={styles.fill} contentFit="cover" onError={() => setBroken(true)} />
        )}
      </Pressable>
      <PhotoViewer source={source} label={t('notes.files.openPhoto', { number })} visible={open} onClose={() => setOpen(false)} />
    </>
  );
}

function Voice({ circleId, noteId, file }: FileProps) {
  const { uri, failed, retry } = useFileSource(circleId, noteId, file);
  return <VoicePlayer uri={uri} seconds={file.durationSeconds} failed={failed} onRetry={() => void retry()} />;
}

/** Big play button, how far it is, and the length. */
export function VoicePlayer({
  uri,
  seconds,
  failed = false,
  onRetry,
  autoPlay = false,
  onLongPress,
}: {
  uri?: string;
  seconds?: number | null;
  failed?: boolean;
  onRetry?: () => void;
  /** Starts by itself: the person already tapped play. */
  autoPlay?: boolean;
  /** In the chat: opens the menu of the message. */
  onLongPress?: () => void;
}) {
  const { t } = useTranslation();
  const player = useAudioPlayer(uri ?? null, { updateInterval: 250 });
  const status = useAudioPlayerStatus(player);
  const length = status.duration || seconds || 0;
  const { playing } = status;
  const started = useRef(false);
  useEffect(() => {
    if (!autoPlay || started.current || !status.isLoaded) return;
    started.current = true;
    player.play();
  }, [autoPlay, status.isLoaded, player]);

  const toggle = async () => {
    if (failed) return onRetry?.();
    if (playing) return player.pause();
    if (status.didJustFinish || (length > 0 && status.currentTime >= length - 0.1)) await player.seekTo(0);
    player.play();
  };
  const label = t(failed ? 'notes.files.tapToRetry' : playing ? 'notes.files.pause' : 'notes.files.play');

  return (
    <VoiceRow
      icon={failed ? 'refresh' : playing ? 'pause' : 'play'}
      label={label}
      position={status.currentTime}
      length={length}
      playing={playing}
      disabled={!uri && !failed}
      onPress={() => void toggle()}
      onLongPress={onLongPress}
    />
  );
}

/** How a voice message looks. */
export function VoiceRow({
  icon,
  label,
  position,
  length,
  playing = false,
  disabled,
  onPress,
  onLongPress,
}: {
  icon: IconName;
  label: string;
  position: number;
  length: number;
  playing?: boolean;
  disabled: boolean;
  onPress: () => void;
  onLongPress?: () => void;
}) {
  const styles = useStyles();
  const { t } = useTranslation();
  return (
    <Pressable
      quiet
      onPress={onPress}
      onLongPress={onLongPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${t('notes.files.voiceLength', { time: clock(length) })}`}
      style={styles.voice}>
      <View style={styles.playButton}>
        <Icon name={icon} size={26} color="onPrimary" />
      </View>
      <View style={styles.voiceBody}>
        <AppText variant="labelMd">{label}</AppText>
        <ProgressBar value={position} max={length} />
      </View>
      <AppText variant="small" color="textSecondary" style={styles.time}>
        {clock(playing || position ? position : length)}
      </AppText>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs },
  list: { gap: Spacing.md },
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  thumb: {
    width: 100,
    height: 100,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
    overflow: 'hidden',
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.xs },
  fill: { flex: 1, width: '100%' },
  voice: {
    ...cardSurface(colors),
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.sm,
  },
  playButton: {
    width: TouchTarget.min,
    height: TouchTarget.min,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  voiceBody: { flex: 1, gap: Spacing.xs },
  time: { fontVariant: ['tabular-nums'] },
}));
