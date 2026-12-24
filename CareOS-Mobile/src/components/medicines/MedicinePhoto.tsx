import { useMutation } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Pressable } from '@/components/ui/Pressable';
import { removeMedicinePhoto, saveMedicinePhoto } from '@/api/medicines.api';
import { PhotoPickSheet } from '@/components/photo/PhotoPickSheet';
import { PhotoViewer } from '@/components/photo/PhotoViewer';
import { Radius } from '@/constants/theme';
import { useInvalidateToday } from '@/features/medicines/use-medicines';
import { makeStyles } from '@/hooks/use-theme';
import { photoUri } from '@/utils/photo';

/** Clear enough to read the name on a strip when opened big; well under the server's 300 KB. */
export const MEDICINE_PHOTO_PX = 800;

/** The photo of the strip or bottle, or nothing when there is none. With `zoom`, a tap shows it big. */
export function MedicineThumb({ name, photo, size, zoom }: { name: string; photo?: string | null; size: number; zoom?: boolean }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const uri = photoUri(photo);
  if (!uri) return null;
  const box = [styles.thumb, { width: size, height: size }];
  if (!zoom) return <Image source={{ uri }} style={box} contentFit="cover" transition={150} accessibilityLabel={t('medPhoto.label', { name })} />;
  return (
    <>
      <Pressable onPress={() => setOpen(true)} accessibilityRole="imagebutton" accessibilityLabel={t('medPhoto.open', { name })}>
        <Image source={{ uri }} style={box} contentFit="cover" transition={150} />
      </Pressable>
      <PhotoViewer source={{ uri }} label={t('medPhoto.label', { name })} visible={open} onClose={() => setOpen(false)} />
    </>
  );
}

/** Take, choose or remove the photo of a saved medicine. */
export function MedicinePhotoSheet({
  circleId,
  medicationId,
  hasPhoto,
  visible,
  onClose,
  onSaved,
}: {
  circleId: string;
  medicationId: string;
  hasPhoto: boolean;
  visible: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const { t } = useTranslation();
  const invalidate = useInvalidateToday(circleId);
  const done = (message: string) => () => {
    invalidate();
    onSaved(message);
    close();
  };
  const save = useMutation({ mutationFn: (uri: string) => saveMedicinePhoto(circleId, medicationId, uri), onSuccess: done(t('medPhoto.saved')) });
  const remove = useMutation({ mutationFn: () => removeMedicinePhoto(circleId, medicationId), onSuccess: done(t('medPhoto.removed')) });
  const close = () => {
    save.reset();
    remove.reset();
    onClose();
  };

  return (
    <PhotoPickSheet
      visible={visible}
      title={t('medPhoto.title')}
      help={t('medPhoto.help')}
      maxPx={MEDICINE_PHOTO_PX}
      saving={save.isPending}
      removing={remove.isPending}
      error={save.error ?? remove.error}
      removeLabel={t('medPhoto.remove')}
      onPicked={(uri) => save.mutate(uri)}
      onRemove={hasPhoto ? () => remove.mutate() : undefined}
      onClose={close}
    />
  );
}

const useStyles = makeStyles((colors) => ({
  thumb: {
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceMuted,
  },
}));
