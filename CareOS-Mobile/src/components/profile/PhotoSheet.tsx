import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { removeProfilePhoto, saveProfilePhoto, type User } from '@/api/auth.api';
import { PhotoPickSheet } from '@/components/photo/PhotoPickSheet';
import { circleKeys } from '@/features/circles/use-circles';
import { useSessionStore } from '@/store/session-store';

/** Shown at most 112 dp wide; 320 px is sharp there and only about 20 KB. */
const PHOTO_PX = 320;

/** Take, choose or remove my profile photo. */
export function PhotoSheet({ visible, onClose, onSaved }: { visible: boolean; onClose: () => void; onSaved: (message: string) => void }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const hasPhoto = useSessionStore((s) => !!s.user?.profilePhoto);
  const setUser = useSessionStore((s) => s.setUser);

  const close = () => {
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

  return (
    <PhotoPickSheet
      visible={visible}
      title={t('profile.photo.title')}
      help={t('profile.photo.who')}
      maxPx={PHOTO_PX}
      square
      saving={save.isPending}
      removing={remove.isPending}
      error={save.error ?? remove.error}
      removeLabel={t('profile.photo.remove')}
      onPicked={(uri) => save.mutate(uri)}
      onRemove={hasPhoto ? () => remove.mutate() : undefined}
      onClose={close}
    />
  );
}
