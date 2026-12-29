import { requestRecordingPermissionsAsync } from 'expo-audio';
import { Image } from 'expo-image';
import { useImperativeHandle, useState, type Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Recorder } from '@/components/notes/AddFiles';
import { VoicePlayer } from '@/components/notes/NoteFiles';
import { VideoViewer } from '@/components/photo/VideoViewer';
import { AppText, BottomSheet, Button, Icon, Notice } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { dropChatFile, fileSize, pickFile, type LocalChatFile, type Source } from '@/features/chat/files';
import { localUri, sizeOf } from '@/features/notes/files';
import { makeStyles } from '@/hooks/use-theme';

import { VideoTile } from './VideoTile';

type Problem = 'camera' | 'mic' | 'failed' | 'tooBig' | 'unsupported';
type Step = { name: 'record' } | { name: 'problem'; problem: Problem } | { name: 'preview'; file: LocalChatFile } | null;
export type FileSheetsRef = { choose: (from: Source) => void; speak: () => void };

/** What was chosen or recorded is shown first. Nothing is sent before "Send". `onBack`: choose something else. */
export function FileSheets({ ref, to, onSend, onBack }: { ref: Ref<FileSheetsRef>; to: string; onSend: (file: LocalChatFile) => void; onBack: () => void }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const [step, setStep] = useState<Step>(null);

  const speak = async () => {
    const { granted } = await requestRecordingPermissionsAsync();
    setStep(granted ? { name: 'record' } : { name: 'problem', problem: 'mic' });
  };
  const choose = async (from: Source) => {
    setStep(null);
    try {
      const picked = await pickFile(from);
      if (typeof picked === 'string') setStep({ name: 'problem', problem: picked });
      else if (picked) setStep({ name: 'preview', file: picked });
    } catch {
      setStep({ name: 'problem', problem: 'failed' });
    }
  };

  useImperativeHandle(ref, () => ({ choose: (from) => void choose(from), speak: () => void speak() }));

  const cancel = () => {
    if (step?.name === 'preview') dropChatFile(step.file);
    setStep(null);
  };

  const title =
    step?.name === 'record' ? t('notes.files.recordTitle') : step?.name === 'preview' ? t('chat.files.previewTitle') : t('chat.files.attach');

  return (
    <BottomSheet visible={!!step} title={title} onClose={cancel}>
      {step?.name === 'record' ? (
        <Recorder
          onDone={(voice) =>
            setStep(
              voice
                ? { name: 'preview', file: { ...voice, name: 'voice.m4a', size: sizeOf(localUri(voice.fileName)) } }
                : null,
            )
          }
          onFailed={() => setStep({ name: 'problem', problem: 'mic' })}
        />
      ) : null}
      {step?.name === 'problem' ? (
        <View style={styles.list}>
          <Notice
            tone="warning"
            message={step.problem === 'camera' || step.problem === 'mic' ? t(`notes.files.problem.${step.problem}`) : t(`chat.files.${step.problem}`)}
          />
          <Button
            title={t('common.back')}
            variant="secondary"
            onPress={() => {
              setStep(null);
              onBack();
            }}
          />
        </View>
      ) : null}
      {step?.name === 'preview' ? (
        <View style={styles.list}>
          <Preview file={step.file} />
          <Button
            title={t('chat.files.sendTo', { name: to })}
            icon="send"
            onPress={() => {
              onSend(step.file);
              setStep(null);
            }}
          />
          <Button title={t('common.cancel')} variant="secondary" onPress={cancel} />
        </View>
      ) : null}
    </BottomSheet>
  );
}

function Preview({ file }: { file: LocalChatFile }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const [watching, setWatching] = useState(false);
  const uri = localUri(file.fileName);
  if (file.kind === 'PHOTO') return <Image source={uri} style={styles.photo} contentFit="contain" accessibilityLabel={t('notes.files.photo')} />;
  if (file.kind === 'VOICE') return <VoicePlayer uri={uri} seconds={file.durationSeconds} />;
  if (file.kind === 'VIDEO')
    return (
      <>
        <VideoTile
          picture={file.previewName ? { uri: localUri(file.previewName) } : null}
          size={file.size}
          durationSeconds={file.durationSeconds}
          onPress={() => setWatching(true)}
          style={styles.photo}
        />
        {watching ? <VideoViewer uri={uri} failed={false} onRetry={() => {}} onClose={() => setWatching(false)} /> : null}
      </>
    );
  return (
    <View style={styles.row}>
      <Icon name="documents" size={36} color="primary" />
      <View style={styles.flex}>
        <AppText variant="label" numberOfLines={2}>
          {file.name}
        </AppText>
        <AppText color="textSecondary">{fileSize(file.size)}</AppText>
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  list: { gap: Spacing.md },
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingVertical: Spacing.md },
  photo: { width: '100%', height: 260, borderRadius: Radius.md, backgroundColor: colors.surfaceMuted },
}));
