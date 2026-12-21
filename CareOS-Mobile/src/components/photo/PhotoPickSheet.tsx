import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { getErrorMessageKey } from '@/api/errors';
import { AppText, BottomSheet, Button, Notice } from '@/components/ui';
import { pickJpeg } from '@/features/notes/files';

/** Camera / Gallery / Remove for one photo. The screen decides what saving and removing mean. */
export function PhotoPickSheet({
  visible,
  title,
  help,
  maxPx,
  square,
  saving = false,
  removing = false,
  error,
  removeLabel,
  onPicked,
  onRemove,
  onClose,
}: {
  visible: boolean;
  title: string;
  help: string;
  /** Longest side of the saved photo. */
  maxPx: number;
  /** Let the person choose a square part first. */
  square?: boolean;
  saving?: boolean;
  removing?: boolean;
  error?: unknown;
  removeLabel?: string;
  onPicked: (uri: string) => void;
  /** Left out when there is no photo to remove. */
  onRemove?: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [problem, setProblem] = useState<'camera' | 'photo' | null>(null);
  const busy = saving || removing;

  const pick = async (from: 'camera' | 'gallery') => {
    setProblem(null);
    try {
      const uri = await pickJpeg(from, maxPx, square);
      if (uri === 'denied') setProblem('camera');
      else if (uri) onPicked(uri);
    } catch {
      setProblem('photo');
    }
  };

  return (
    <BottomSheet
      visible={visible}
      title={title}
      onClose={() => {
        setProblem(null);
        onClose();
      }}>
      <AppText color="textSecondary">{help}</AppText>
      <Button title={t('notes.files.takePhoto')} icon="camera" loading={saving} disabled={busy} onPress={() => void pick('camera')} />
      <Button title={t('notes.files.choosePhoto')} icon="photo" variant="secondary" disabled={busy} onPress={() => void pick('gallery')} />
      {onRemove && removeLabel ? (
        <Button title={removeLabel} icon="delete" variant="dangerSoft" loading={removing} disabled={busy} onPress={onRemove} />
      ) : null}
      {problem ? <Notice tone="warning" message={t(`notes.files.problem.${problem}`)} /> : null}
      {error ? <Notice tone="danger" message={t(getErrorMessageKey(error))} /> : null}
    </BottomSheet>
  );
}
