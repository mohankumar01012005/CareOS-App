import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';

import { getChatFileLink, type ChatFile as FileInfo } from '@/api/chat.api';
import { VoicePlayer, VoiceRow } from '@/components/notes/NoteFiles';
import { PhotoViewer } from '@/components/photo/PhotoViewer';
import { VideoViewer } from '@/components/photo/VideoViewer';
import { AppText, Icon } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { Radius, Spacing, TouchTarget } from '@/constants/theme';
import { fileSize } from '@/features/chat/files';
import { localUri } from '@/features/notes/files';
import { makeStyles, useColors } from '@/hooks/use-theme';

import { VideoTile } from './VideoTile';

/** Links work for 15 minutes; ask for a new one before that. */
const LINK_FRESH_MS = 12 * 60 * 1000;

type Props = {
  circleId: string;
  chatWith: string;
  id: string;
  file: FileInfo & { localName?: string; previewName?: string };
  /** A square in a grid of three. */
  small?: boolean;
  /** Holding the file is holding the message. */
  onLongPress?: () => void;
};

/** The file in a message. Only photos and the small picture of a video load by themselves; the rest waits for a tap, to save data. */
export function ChatFile(props: Props) {
  if (props.file.kind === 'PHOTO') return <Photo {...props} />;
  if (props.file.kind === 'VOICE') return <Voice {...props} />;
  if (props.file.kind === 'VIDEO') return <Video {...props} />;
  return <Document {...props} />;
}

/** This phone's own copy while it is waiting, else a short-lived link. */
function useLink({ circleId, chatWith, id, file }: Props, enabled: boolean, preview = false) {
  const localName = preview ? file.previewName : file.localName;
  const link = useQuery({
    queryKey: ['chat-file', circleId, id, preview],
    queryFn: () => getChatFileLink(circleId, chatWith, id, preview),
    enabled: enabled && !file.localName,
    staleTime: LINK_FRESH_MS,
  });
  return { ...link, uri: localName ? localUri(localName) : link.data?.url, failed: link.isError && !link.data };
}

function Photo(props: Props) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { uri, failed, refetch } = useLink(props, true);
  const [open, setOpen] = useState(false);
  const [broken, setBroken] = useState(false);
  // The link changes every time, the cache key does not: a photo is downloaded once and also opens offline.
  const source = uri ? { uri, cacheKey: props.id } : null;
  const unavailable = failed || broken;
  return (
    <>
      <Pressable
        quiet
        onLongPress={props.onLongPress}
        onPress={() => {
          if (!unavailable) return setOpen(true);
          setBroken(false);
          void refetch();
        }}
        accessibilityRole="imagebutton"
        accessibilityLabel={unavailable ? t('notes.files.tapToRetry') : t('chat.files.openPhoto')}
        style={[styles.photo, props.small && styles.small]}>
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
      <PhotoViewer source={source} label={t('notes.files.photo')} visible={open} onClose={() => setOpen(false)} />
    </>
  );
}

function Voice(props: Props) {
  const styles = useStyles();
  const { t } = useTranslation();
  const [on, setOn] = useState(false);
  const { uri, failed, refetch } = useLink(props, on);
  const seconds = props.file.durationSeconds;
  return (
    <View style={styles.row}>
      {on && (uri || failed) ? (
        <VoicePlayer uri={uri} seconds={seconds} failed={failed} onRetry={() => void refetch()} autoPlay onLongPress={props.onLongPress} />
      ) : (
        <VoiceRow icon="play" label={t('notes.files.play')} position={0} length={seconds ?? 0} disabled={on} onPress={() => setOn(true)} onLongPress={props.onLongPress} />
      )}
    </View>
  );
}

/** Shows a picture from the video; a tap plays it on the whole screen. */
function Video(props: Props) {
  const styles = useStyles();
  const { file, id } = props;
  const [watching, setWatching] = useState(false);
  const { uri, failed, refetch } = useLink(props, watching);
  const { uri: picture } = useLink(props, !!file.hasPreview, true);
  return (
    <>
      <VideoTile
        picture={picture ? { uri: picture, cacheKey: `${id}-preview` } : null}
        size={file.size}
        durationSeconds={file.durationSeconds}
        small={props.small}
        style={props.small && styles.small}
        onPress={() => setWatching(true)}
        onLongPress={props.onLongPress}
      />
      {watching ? <VideoViewer uri={uri} failed={failed} onRetry={() => void refetch()} onClose={() => setWatching(false)} /> : null}
    </>
  );
}

/** Opens in the phone's own viewer. */
function Document(props: Props) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const { refetch } = useLink(props, false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const { name, size, localName } = props.file;

  const open = async () => {
    setFailed(false);
    setBusy(true);
    try {
      const { data } = await refetch({ throwOnError: true });
      if (data) await WebBrowser.openBrowserAsync(data.url);
    } catch {
      setFailed(true);
    }
    setBusy(false);
  };

  return (
    <Pressable
      quiet
      onLongPress={props.onLongPress}
      onPress={() => void open()}
      disabled={busy || !!localName}
      accessibilityRole="button"
      accessibilityLabel={[name, fileSize(size), localName ? null : t('chat.files.open')].filter(Boolean).join(', ')}
      style={[styles.row, styles.open]}>
      <View style={styles.icon}>{busy ? <ActivityIndicator color={colors.primary} /> : <Icon name="documents" size={28} color="primary" />}</View>
      <View style={styles.flex}>
        <AppText variant="labelMd" numberOfLines={2}>
          {name}
        </AppText>
        <AppText variant="small" color={failed ? 'danger' : 'textSecondary'}>
          {failed ? t('chat.files.openFailed') : fileSize(size)}
        </AppText>
      </View>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: { flex: 1 },
  photo: { width: 220, height: 220, borderRadius: Radius.md, backgroundColor: colors.surfaceMuted, overflow: 'hidden' },
  small: { width: '31%', height: undefined, aspectRatio: 1 },
  fill: { flex: 1, width: '100%' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.sm },
  row: { width: 250, maxWidth: '100%' },
  open: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: 64 },
  icon: {
    width: TouchTarget.min + 4,
    height: TouchTarget.min + 4,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
}));
