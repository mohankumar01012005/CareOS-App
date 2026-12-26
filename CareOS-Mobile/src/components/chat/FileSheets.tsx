import { requestRecordingPermissionsAsync } from 'expo-audio';
import { Image } from 'expo-image';
import { useImperativeHandle, useState, type Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Recorder } from '@/components/notes/AddFiles';
import { VoicePlayer } from '@/components/notes/NoteFiles';
import { AppText, BottomSheet, Button, Icon, Notice } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { fileSize, pickFile, type LocalChatFile, type Source } from '@/features/chat/files';
import { clock } from '@/features/notes/file-labels';
import { dropFile, localUri, sizeOf } from '@/features/notes/files';
import { makeStyles } from '@/hooks/use-theme';

type Problem = 'camera' | 'mic' | 'failed' | 'tooBig' | 'unsupported';
type Step = { name: 'menu' | 'record' } | { name: 'problem'; problem: Problem } | { name: 'preview'; file: LocalChatFile } | null;
export type FileSheetsRef = { attach: () => void; speak: () => void };

/** Choose or record something, look at it, then send it. Nothing is sent before "Send". */
export function FileSheets({ ref, to, onSend }: { ref: Ref<FileSheetsRef>; to: string; onSend: (file: LocalChatFile) => void }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const [step, setStep] = useState<Step>(null);

  const speak = async () => {
    const { granted } = await requestRecordingPermissionsAsync();
    setStep(granted ? { name: 'record' } : { name: 'problem', problem: 'mic' });
  };
  useImperativeHandle(ref, () => ({ attach: () => setStep({ name: 'menu' }), speak: () => void speak() }));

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

  const cancel = () => {
    if (step?.name === 'preview') dropFile(step.file.fileName);
    setStep(null);
  };

  const title =
    step?.name === 'record' ? t('notes.files.recordTitle') : step?.name === 'preview' ? t('chat.files.previewTitle') : t('chat.files.attach');

  return (
    <BottomSheet visible={!!step} title={title} onClose={cancel}>
      {step?.name === 'menu' ? (
        <View style={styles.list}>
          <Button title={t('notes.files.takePhoto')} icon="camera" variant="secondary" onPress={() => void choose('photo')} />
          <Button title={t('chat.files.recordVideo')} icon="video" variant="secondary" onPress={() => void choose('video')} />
          <Button title={t('chat.files.gallery')} icon="photo" variant="secondary" onPress={() => void choose('gallery')} />
          <Button title={t('chat.files.document')} icon="documents" variant="secondary" onPress={() => void choose('document')} />
          <Button title={t('notes.files.speak')} icon="mic" variant="secondary" onPress={() => void speak()} />
          <AppText variant="small" color="textSecondary">
            {t('chat.files.limits')}
          </AppText>
        </View>
      ) : null}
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
          <Button title={t('common.back')} variant="secondary" onPress={() => setStep({ name: 'menu' })} />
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
  const uri = localUri(file.fileName);
  if (file.kind === 'PHOTO') return <Image source={uri} style={styles.photo} contentFit="contain" accessibilityLabel={t('notes.files.photo')} />;
  if (file.kind === 'VOICE') return <VoicePlayer uri={uri} seconds={file.durationSeconds} />;
  return (
    <View style={styles.row}>
      <Icon name={file.kind === 'VIDEO' ? 'video' : 'documents'} size={36} color="primary" />
      <View style={styles.flex}>
        <AppText variant="label" numberOfLines={2}>
          {file.kind === 'VIDEO' ? t('chat.files.video') : file.name}
        </AppText>
        <AppText color="textSecondary">{[file.durationSeconds ? clock(file.durationSeconds) : null, fileSize(file.size)].filter(Boolean).join(' • ')}</AppText>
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
