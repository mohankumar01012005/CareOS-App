import {
  AudioQuality,
  IOSOutputFormat,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
  type RecordingOptions,
} from 'expo-audio';
import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { NoteFile } from '@/api/notes.api';
import { AppText, BottomSheet, Button, Icon, Notice } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { Radius, Spacing, TouchTarget } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';
import { MAX_NOTE_FILES, MAX_VOICE_SECONDS, clock } from '@/features/notes/file-labels';
import { dropFile, keepFile, localUri, pickPhoto, type LocalNoteFile } from '@/features/notes/files';

import { VoicePlayer } from './NoteFiles';

/** Speech, not music: about 250 KB a minute. */
const SPEECH: RecordingOptions = {
  extension: '.m4a',
  sampleRate: 16000,
  numberOfChannels: 1,
  bitRate: 32000,
  android: { outputFormat: 'mpeg4', audioEncoder: 'aac' },
  ios: { outputFormat: IOSOutputFormat.MPEG4AAC, audioQuality: AudioQuality.MEDIUM },
  web: { mimeType: 'audio/webm', bitsPerSecond: 32000 },
};

/** Photos and voice messages on the note form: what is there, and buttons to add more. */
export function AddFiles({
  files,
  onChange,
  saved = [],
  onRemoveSaved,
}: {
  files: LocalNoteFile[];
  onChange: (files: LocalNoteFile[]) => void;
  /** Already on the server (when editing a note). */
  saved?: NoteFile[];
  onRemoveSaved?: (file: NoteFile) => void;
}) {
  const styles = useStyles();
  const { t } = useTranslation();
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<'camera' | 'mic' | 'photo' | null>(null);
  const full = files.length + saved.length >= MAX_NOTE_FILES;

  const addPhoto = async (from: 'camera' | 'gallery') => {
    setProblem(null);
    setBusy(true);
    try {
      const photo = await pickPhoto(from);
      if (photo === 'denied') setProblem('camera');
      else if (photo) onChange([...files, photo]);
    } catch {
      setProblem('photo');
    }
    setBusy(false);
  };

  const startVoice = async () => {
    setProblem(null);
    const { granted } = await requestRecordingPermissionsAsync();
    if (granted) setRecording(true);
    else setProblem('mic');
  };

  const remove = (file: LocalNoteFile) => {
    onChange(files.filter((f) => f !== file));
    dropFile(file.fileName);
  };

  return (
    <View style={styles.root}>
      <AppText variant="labelMd">{t('notes.files.title')}</AppText>
      {saved.map((f) => (
        <View key={f.id} style={styles.item}>
          <Icon name={f.kind === 'PHOTO' ? 'photo' : 'mic'} color="primary" />
          <AppText style={styles.flex}>
            {f.kind === 'PHOTO' ? t('notes.files.photo') : t('notes.files.voiceLength', { time: clock(f.durationSeconds) })}
          </AppText>
          <RemoveButton label={t(f.kind === 'PHOTO' ? 'notes.files.removePhoto' : 'notes.files.removeVoice')} onPress={() => onRemoveSaved?.(f)} />
        </View>
      ))}
      {files.map((f) => (
        <View key={f.fileName} style={styles.item}>
          {f.kind === 'PHOTO' ? (
            <Image source={localUri(f.fileName)} style={styles.photo} contentFit="cover" accessibilityLabel={t('notes.files.photo')} />
          ) : null}
          <View style={styles.flex}>
            {f.kind === 'PHOTO' ? <AppText>{t('notes.files.photo')}</AppText> : <VoicePlayer uri={localUri(f.fileName)} seconds={f.durationSeconds} />}
          </View>
          <RemoveButton label={t(f.kind === 'PHOTO' ? 'notes.files.removePhoto' : 'notes.files.removeVoice')} onPress={() => remove(f)} />
        </View>
      ))}
      {full ? (
        <AppText variant="small" color="textSecondary">
          {t('notes.files.full', { count: MAX_NOTE_FILES })}
        </AppText>
      ) : (
        <View style={styles.buttons}>
          <Button title={t('notes.files.speak')} icon="mic" variant="secondary" disabled={busy} onPress={() => void startVoice()} />
          <View style={styles.two}>
            <View style={styles.flex}>
              <Button title={t('notes.files.takePhoto')} icon="camera" variant="secondary" disabled={busy} onPress={() => void addPhoto('camera')} />
            </View>
            <View style={styles.flex}>
              <Button title={t('notes.files.choosePhoto')} icon="photo" variant="secondary" disabled={busy} onPress={() => void addPhoto('gallery')} />
            </View>
          </View>
        </View>
      )}
      {problem ? <Notice tone="warning" message={t(`notes.files.problem.${problem}`)} /> : null}
      <BottomSheet visible={recording} title={t('notes.files.recordTitle')} onClose={() => setRecording(false)}>
        {recording ? (
          <Recorder
            onDone={(voice) => {
              setRecording(false);
              if (voice) onChange([...files, voice]);
            }}
            onFailed={() => {
              setRecording(false);
              setProblem('mic');
            }}
          />
        ) : null}
      </BottomSheet>
    </View>
  );
}

/** Records as soon as it opens. Closing the sheet throws the recording away. */
function Recorder({ onDone, onFailed }: { onDone: (voice: LocalNoteFile | null) => void; onFailed: () => void }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const recorder = useAudioRecorder(SPEECH);
  const state = useAudioRecorderState(recorder, 250);
  const seconds = state.durationMillis / 1000;
  const finishing = useRef(false);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
        await recorder.prepareToRecordAsync();
        if (active) recorder.record();
      } catch {
        if (active) onFailed();
      }
    })();
    return () => {
      active = false;
      // Back to normal loud playback (iPhones use the quiet ear speaker while recording is allowed).
      void setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }).catch(() => {});
    };
    // Once, when the sheet opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const finish = async () => {
    if (finishing.current) return;
    finishing.current = true;
    try {
      const length = seconds;
      await recorder.stop();
      // A tap by mistake, or nothing recorded.
      if (!recorder.uri || length < 1) return onDone(null);
      const fileName = await keepFile(recorder.uri, '.m4a');
      onDone({ kind: 'VOICE', fileName, mimeType: 'audio/mp4', durationSeconds: Math.round(length * 10) / 10 });
    } catch {
      onFailed();
    }
  };

  const tooLong = seconds >= MAX_VOICE_SECONDS;
  useEffect(() => {
    if (tooLong) void finish();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tooLong]);

  return (
    <View style={styles.recorder}>
      <View style={styles.micCircle}>
        <Icon name="mic" size={40} color="onDangerSoft" />
      </View>
      <AppText variant="display" align="center" style={styles.num}>
        {clock(seconds)}
      </AppText>
      <AppText color="textSecondary" align="center">
        {t('notes.files.recordHint', { minutes: MAX_VOICE_SECONDS / 60 })}
      </AppText>
      <Button title={t('notes.files.stop')} icon="check" onPress={() => void finish()} />
    </View>
  );
}

function RemoveButton({ label, onPress }: { label: string; onPress: () => void }) {
  const styles = useStyles();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={styles.remove}>
      <Icon name="delete" color="danger" />
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  root: { gap: Spacing.sm },
  flex: { flex: 1 },
  buttons: { gap: Spacing.sm },
  two: { flexDirection: 'row', gap: Spacing.sm },
  item: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  photo: { width: 64, height: 64, borderRadius: Radius.sm, backgroundColor: colors.surfaceMuted },
  remove: { width: TouchTarget.min, height: TouchTarget.min, alignItems: 'center', justifyContent: 'center' },
  recorder: { gap: Spacing.lg, alignItems: 'stretch' },
  micCircle: {
    alignSelf: 'center',
    width: 88,
    height: 88,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.dangerSoft,
  },
  num: { fontVariant: ['tabular-nums'] },
}));
