import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { removePatientPhoto, savePatientPhoto, type CareRecipient, type CircleSummary } from '@/api/circles.api';
import { Avatar } from '@/components/home/TodayCards';
import { PhotoPickSheet } from '@/components/photo/PhotoPickSheet';
import { AppText, Button } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { circleKeys } from '@/features/circles/use-circles';
import { makeStyles } from '@/hooks/use-theme';

/** People open it on the whole screen: still sharp there, and well under the 300 KB the server takes. */
const PHOTO_PX = 640;

/**
 * Take, choose or remove the patient's photo (main caretaker, or the patient on their own phone).
 * `self` = the patient is changing their own photo, so the words say "my photo".
 */
export function PatientPhotoSheet({
  circle,
  self = false,
  visible,
  onClose,
  onSaved,
}: {
  circle: CircleSummary;
  self?: boolean;
  visible: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const hasPhoto = !!circle.careRecipient?.profilePhoto;

  const close = () => {
    save.reset();
    remove.reset();
    onClose();
  };
  const done = (recipient: CareRecipient) => {
    // Show the new photo at once, then load the fresh list behind it.
    queryClient.setQueryData<CircleSummary[]>(circleKeys.all, (list) =>
      list?.map((c) => (c.id === circle.id && c.careRecipient ? { ...c, careRecipient: { ...c.careRecipient, profilePhoto: recipient.profilePhoto ?? null } } : c)),
    );
    void queryClient.invalidateQueries({ queryKey: circleKeys.all });
    void queryClient.invalidateQueries({ queryKey: circleKeys.detail(circle.id) });
    onSaved(t(recipient.profilePhoto ? 'patientPhoto.saved' : 'patientPhoto.removed'));
    close();
  };
  const save = useMutation({ mutationFn: (uri: string) => savePatientPhoto(circle.id, uri), onSuccess: done });
  const remove = useMutation({ mutationFn: () => removePatientPhoto(circle.id), onSuccess: done });

  return (
    <PhotoPickSheet
      visible={visible}
      title={t(self ? 'patientPhoto.titleSelf' : 'patientPhoto.title')}
      help={t('patientPhoto.who')}
      maxPx={PHOTO_PX}
      square
      saving={save.isPending}
      removing={remove.isPending}
      error={save.error ?? remove.error}
      removeLabel={t('patientPhoto.remove')}
      onPicked={(uri) => save.mutate(uri)}
      onRemove={hasPhoto ? () => remove.mutate() : undefined}
      onClose={close}
    />
  );
}

/** Big photo of the patient with an Add / Change button under it, and the sheet. */
export function PatientPhotoBlock({
  circle,
  self = false,
  size = 112,
  onSaved,
}: {
  circle: CircleSummary;
  self?: boolean;
  size?: number;
  /** Left out: a short line under the button says what happened. */
  onSaved?: (message: string) => void;
}) {
  const styles = useStyles();
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const r = circle.careRecipient;
  const has = !!r?.profilePhoto;
  const label = self ? (has ? 'patientPhoto.changeSelf' : 'patientPhoto.addSelf') : has ? 'patientPhoto.change' : 'patientPhoto.add';

  return (
    <View style={styles.block}>
      <Avatar name={r?.fullName ?? circle.name} photo={r?.profilePhoto} size={size} />
      <Button title={t(label)} icon="camera" variant="secondary" onPress={() => setOpen(true)} />
      {message && !onSaved ? (
        <AppText variant="small" color="onSuccessSoft" align="center">
          {message}
        </AppText>
      ) : null}
      <PatientPhotoSheet
        circle={circle}
        self={self}
        visible={open}
        onClose={() => setOpen(false)}
        onSaved={(m) => (onSaved ? onSaved(m) : setMessage(m))}
      />
    </View>
  );
}

const useStyles = makeStyles(() => ({
  block: { alignItems: 'center', gap: Spacing.md },
}));
