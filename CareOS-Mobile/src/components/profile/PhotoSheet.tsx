import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { removeProfilePhoto, saveProfilePhoto, type User } from '@/api/auth.api';
import { getErrorMessageKey } from '@/api/errors';
import { AppText, BottomSheet, Button, Notice } from '@/components/ui';
import { circleKeys } from '@/features/circles/use-circles';
import { pickJpeg } from '@/features/notes/files';
import { useSessionStore } from '@/store/session-store';

/** Shown at most 112 dp wide; 320 px is sharp there and only about 20 KB. */
const PHOTO_PX = 320;

/** Take, choose or remove my profile photo. */
export function PhotoSheet({ visible, onClose, onSaved }: { visible: boolean; onClose: () => void; onSaved: (message: string) => void }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const hasPhoto = useSessionStore((s) => !!s.user?.profilePhoto);
  const setUser = useSessionStore((s) => s.setUser);
  const [problem, setProblem] = useState<'camera' | 'photo' | null>(null);

  const close = () => {
    setProblem(null);
    save.reset();
    remove.reset();
    onClose();
  };
  const done = (user: User) => {
    setUser(user);
    void queryClient.invalidateQueries({ queryKey: circleKeys.all });
    onSaved(t(user.profilePhoto ? 'profile.photo.saved' : 'profile.photo.removed'));
    close();
  };
  const save = useMutation({ mutationFn: saveProfilePhoto, onSuccess: done });
  const remove = useMutation({ mutationFn: removeProfilePhoto, onSuccess: done });
  const busy = save.isPending || remove.isPending;

  const pick = async (from: 'camera' | 'gallery') => {
    setProblem(null);
    try {
      const uri = await pickJpeg(from, PHOTO_PX, true);
      if (uri === 'denied') setProblem('camera');
      else if (uri) save.mutate(uri);
    } catch {
      setProblem('photo');
    }
  };

  const error = save.error ?? remove.error;
  return (
    <BottomSheet visible={visible} title={t('profile.photo.title')} onClose={close}>
      <AppText color="textSecondary">{t('profile.photo.who')}</AppText>
      <Button title={t('notes.files.takePhoto')} icon="camera" loading={save.isPending} disabled={busy} onPress={() => void pick('camera')} />
      <Button title={t('notes.files.choosePhoto')} icon="photo" variant="secondary" disabled={busy} onPress={() => void pick('gallery')} />
      {hasPhoto ? (
        <Button title={t('profile.photo.remove')} icon="delete" variant="dangerSoft" loading={remove.isPending} disabled={busy} onPress={() => remove.mutate()} />
      ) : null}
      {problem ? <Notice tone="warning" message={t(`notes.files.problem.${problem}`)} /> : null}
      {error ? <Notice tone="danger" message={t(getErrorMessageKey(error))} /> : null}
    </BottomSheet>
  );
}
