import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';

import { getChatFileLink, type ChatFile as FileInfo } from '@/api/chat.api';
import { VoicePlayer, VoiceRow } from '@/components/notes/NoteFiles';
import { PhotoViewer } from '@/components/photo/PhotoViewer';
import { AppText, Icon } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { Radius, Spacing, TouchTarget } from '@/constants/theme';
import { fileSize } from '@/features/chat/files';
import { clock } from '@/features/notes/file-labels';
import { localUri } from '@/features/notes/files';
import { makeStyles, useColors } from '@/hooks/use-theme';

/** Links work for 15 minutes; ask for a new one before that. */
const LINK_FRESH_MS = 12 * 60 * 1000;

type Props = { circleId: string; chatWith: string; id: string; file: FileInfo & { localName?: string } };

/** The file in a message. Only photos load by themselves; the rest waits for a tap, to save data. */
export function ChatFile(props: Props) {
  if (props.file.kind === 'PHOTO') return <Photo {...props} />;
  if (props.file.kind === 'VOICE') return <Voice {...props} />;
  return <OpenRow {...props} />;
}

/** This phone's own copy while it is waiting, else a short-lived link. */
function useLink({ circleId, chatWith, id, file }: Props, enabled: boolean) {
  const link = useQuery({
    queryKey: ['chat-file', circleId, id],
    queryFn: () => getChatFileLink(circleId, chatWith, id),
    enabled: enabled && !file.localName,
    staleTime: LINK_FRESH_MS,
  });
  return { ...link, uri: file.localName ? localUri(file.localName) : link.data?.url, failed: link.isError && !link.data };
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
        onPress={() => {
          if (!unavailable) return setOpen(true);
          setBroken(false);
          void refetch();
        }}
        accessibilityRole="imagebutton"
        accessibilityLabel={unavailable ? t('notes.files.tapToRetry') : t('chat.files.openPhoto')}
        style={styles.photo}>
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
        <VoicePlayer uri={uri} seconds={seconds} failed={failed} onRetry={() => void refetch()} autoPlay />
      ) : (
        <VoiceRow icon="play" label={t('notes.files.play')} position={0} length={seconds ?? 0} disabled={on} onPress={() => setOn(true)} />
      )}
    </View>
  );
}

/** Videos and documents open in the phone's own viewer. */
function OpenRow(props: Props) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const { refetch } = useLink(props, false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const { kind, name, size, durationSeconds, localName } = props.file;
  const video = kind === 'VIDEO';
  const title = video ? t('chat.files.video') : name;
  const details = [durationSeconds ? clock(durationSeconds) : null, fileSize(size)].filter(Boolean).join(' • ');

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
      onPress={() => void open()}
      disabled={busy || !!localName}
      accessibilityRole="button"
      accessibilityLabel={[title, details, localName ? null : t('chat.files.open')].filter(Boolean).join(', ')}
      style={[styles.row, styles.open]}>
      <View style={[styles.icon, video && styles.play]}>
        {busy ? <ActivityIndicator color={video ? colors.onPrimary : colors.primary} /> : <Icon name={video ? 'play' : 'documents'} size={28} color={video ? 'onPrimary' : 'primary'} />}
      </View>
      <View style={styles.flex}>
        <AppText variant="labelMd" numberOfLines={2}>
          {title}
        </AppText>
        <AppText variant="small" color={failed ? 'danger' : 'textSecondary'}>
          {failed ? t('chat.files.openFailed') : details}
        </AppText>
      </View>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: { flex: 1 },
  photo: { width: 220, height: 220, borderRadius: Radius.md, backgroundColor: colors.surfaceMuted, overflow: 'hidden' },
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
  play: { borderRadius: Radius.pill, borderWidth: 0, backgroundColor: colors.primary },
}));
