import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { Note } from '@/api/notes.api';
import { EditedLine } from '@/components/notes/NoteCard';
import { NoteFiles } from '@/components/notes/NoteFiles';
import { AppText, BottomSheet, Button, Pill } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { CATEGORY_ICONS, URGENCY_STYLE, dietMoodLabels, isAutoText, vitalsLine } from '@/features/notes/labels';
import { makeStyles } from '@/hooks/use-theme';
import { dayTime } from '@/utils/date-labels';

/** Full note with Edit / Pin / Delete (only for people allowed to; read-only without them). */
export function NoteSheet({
  circleId,
  note,
  onClose,
  canPin = false,
  canChange = false,
  pinBusy = false,
  onEdit,
  onPin,
  onDelete,
  onShare,
  confirmDialog,
}: {
  circleId: string;
  note: Note | null;
  onClose: () => void;
  canPin?: boolean;
  canChange?: boolean;
  pinBusy?: boolean;
  onEdit?: (n: Note) => void;
  onPin?: (n: Note) => void;
  onDelete?: (n: Note) => void;
  onShare?: (n: Note) => void;
  /** The "Delete?" question, drawn on top of this sheet. */
  confirmDialog?: ReactNode;
}) {
  const styles = useStyles();
  const { t } = useTranslation();
  if (!note) return <BottomSheet visible={false} title="" onClose={onClose}>{null}</BottomSheet>;
  return (
    <BottomSheet visible title={t(`notes.categories.${note.category}`)} onClose={onClose}>
      <View style={styles.sheet}>
        <NoteBody circleId={circleId} note={note} />
        {onShare && !note.waiting ? <Button title={t('chat.share.button')} icon="forwardMessage" variant="secondary" onPress={() => onShare(note)} /> : null}
        {canChange ? <Button title={t('notes.edit')} icon="edit" variant="secondary" onPress={() => onEdit?.(note)} /> : null}
        {canPin ? (
          <Button
            title={t(note.isPinned ? 'notes.unpin' : 'notes.pin')}
            icon="pin"
            variant="secondary"
            loading={pinBusy}
            onPress={() => onPin?.(note)}
          />
        ) : null}
        {canChange ? <Button title={t('notes.delete')} icon="delete" variant="dangerSoft" onPress={() => onDelete?.(note)} /> : null}
        {confirmDialog}
      </View>
    </BottomSheet>
  );
}

/** What the note says, for the sheet and for its own page. */
export function NoteBody({ circleId, note }: { circleId: string; note: Note }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const urgency = URGENCY_STYLE[note.urgency] ?? URGENCY_STYLE.NORMAL;
  const chips = dietMoodLabels(t, note);
  const vitals = vitalsLine(t, note.vitalsSnapshot);
  return (
    <>
      <View style={styles.pills}>
        <Pill tone={urgency.tone} icon={urgency.icon} label={t(`notes.urgency.${note.urgency}`)} />
        <Pill tone="primary" icon={CATEGORY_ICONS[note.category]} label={t(`notes.categories.${note.category}`)} />
        {note.shift && note.shift !== 'none' ? <Pill tone="muted" label={t(`slots.${note.shift}`)} /> : null}
      </View>
      {isAutoText(note.content, chips) ? null : <AppText>{note.content}</AppText>}
      {chips.length ? (
        <View style={styles.pills}>
          {chips.map((c) => (
            <Pill key={c} tone="muted" label={c} />
          ))}
        </View>
      ) : null}
      {vitals ? (
        <AppText variant="small" color="textSecondary">
          {vitals}
        </AppText>
      ) : null}
      <NoteFiles circleId={circleId} note={note} />
      <AppText variant="small" color="textSecondary">
        {t('notes.byWhen', { name: note.author?.name ?? '', when: dayTime(t, note.createdAt) })}
      </AppText>
      <EditedLine note={note} />
    </>
  );
}

const useStyles = makeStyles(() => ({
  sheet: {
    gap: Spacing.md,
  },
  pills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
}));
