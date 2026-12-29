import { useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { getErrorMessageKey } from '@/api/errors';
import { SharedCard } from '@/components/chat/SharedCard';
import { useShareInChat } from '@/components/chat/ShareInChat';
import { AppText, BottomSheet, type IconName, Toast, useConfirm } from '@/components/ui';
import { ActionRow } from '@/components/ui/ActionRow';
import { useActiveCircle } from '@/features/circles/use-circles';
import { useDeleteDocument } from '@/features/documents/use-documents';
import { entryRights, type Entry } from '@/features/entries/entries';
import { useDeleteReading } from '@/features/health/use-health';
import { useStopMedication } from '@/features/medicines/use-medicines';
import { useDeleteNote } from '@/features/notes/use-notes';
import { deleteTaskQuestion } from '@/features/tasks/delete-question';
import { useDeleteTask } from '@/features/tasks/use-tasks';
import { useDeleteVisit } from '@/features/visits/use-visits';
import { useSessionStore } from '@/store/session-store';

type Action = { icon: IconName; label: string; danger?: boolean; onPress: () => void };

/**
 * Share in chat, edit, delete: what this person may do with an entry, for its menu and for its page.
 * Draw `overlays`, and show `message`. `onRemoved`: after it was deleted or stopped, e.g. to leave its page.
 */
export function useEntryActions(entry: Entry | null, onRemoved?: () => void) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { circle, can, role } = useActiveCircle();
  const circleId = circle?.id ?? '';
  const me = useSessionStore((s) => s.user?.id);
  const [message, setMessage] = useState<string | null>(null);
  const clearMessage = useCallback(() => setMessage(null), []);
  const { share, shareSheet } = useShareInChat();
  const { ask, confirmDialog } = useConfirm();

  const rights = entry && entryRights(entry, can, me);
  const id = rights?.shared.id ?? '';
  const stopMedicine = useStopMedication(circleId, id);
  const deleteTask = useDeleteTask(circleId);
  const deleteNote = useDeleteNote(circleId);
  const deleteVisit = useDeleteVisit(circleId);
  const deleteDocument = useDeleteDocument(circleId);
  const deleteReading = useDeleteReading(circleId);

  const result = {
    onSuccess: () => {
      setMessage(t(entry?.kind === 'MEDICINE' ? 'entry.stopped' : 'entry.deleted'));
      // What was found, and its cards in the chats.
      void queryClient.invalidateQueries({ queryKey: ['search', circleId] });
      void queryClient.invalidateQueries({ queryKey: ['chat', circleId] });
      onRemoved?.();
    },
    onError: (error: unknown) => setMessage(t(getErrorMessageKey(error))),
  };

  /** The same questions as on the pages of these entries. */
  const question = (e: Entry) => {
    const icon = 'delete' as const;
    switch (e.kind) {
      case 'MEDICINE':
        return {
          icon: 'cancel' as const,
          title: t('medDetail.stopTitle'),
          message: [t('medDetail.stopConfirm', { name: e.record.name }), role === 'CARE_RECEIVER' ? t('own.familyTold') : null].filter(Boolean).join('\n\n'),
          confirmLabel: t('medDetail.stop'),
          onConfirm: () => stopMedicine.mutate(undefined, result),
        };
      case 'TASK':
        return { ...deleteTaskQuestion(t, e.record, (following) => deleteTask.mutate({ id, following }, result)), button: t('taskForm.delete') };
      case 'NOTE':
        return { icon, title: t('notes.deleteTitle'), message: t('notes.deleteConfirm'), confirmLabel: t('notes.delete'), onConfirm: () => deleteNote.mutate(id, result) };
      case 'VISIT':
        return { icon, title: t('visits.deleteTitle'), message: t('visits.deleteConfirm'), confirmLabel: t('visits.delete'), onConfirm: () => deleteVisit.mutate(id, result) };
      case 'DOCUMENT':
        return {
          icon,
          title: t('docs.deleteTitle'),
          message: t('docs.deleteConfirm', { title: e.record.title }),
          confirmLabel: t('docs.delete'),
          onConfirm: () => deleteDocument.mutate(id, result),
        };
      case 'READING':
        return { icon, title: t('health.deleteTitle'), message: t('health.deleteConfirm'), confirmLabel: t('health.delete'), onConfirm: () => deleteReading.mutate(id, result) };
    }
  };

  const editLabels = {
    MEDICINE: t('medDetail.edit'),
    TASK: t('entry.editTask'),
    NOTE: t('notes.edit'),
    VISIT: t('visits.change'),
    DOCUMENT: t('docs.editDetails'),
    READING: t('health.change'),
  };

  const actions: Action[] = [];
  if (entry && rights) {
    const { shared, canShare, edit, canDelete } = rights;
    if (canShare) actions.push({ icon: 'forwardMessage', label: t('chat.share.button'), onPress: () => share(shared) });
    if (edit) actions.push({ icon: 'edit', label: editLabels[entry.kind], onPress: () => router.push(edit) });
    if (canDelete) {
      const asked = question(entry);
      const label = 'button' in asked ? asked.button : asked.confirmLabel;
      actions.push({ icon: entry.kind === 'MEDICINE' ? 'cancel' : 'delete', label, danger: true, onPress: () => ask(question(entry)) });
    }
  }

  const overlays = (
    <>
      {shareSheet}
      {confirmDialog}
    </>
  );
  return { actions, shared: rights?.shared, canShare: rights?.canShare ?? false, message, clearMessage, overlays };
}

/**
 * Holding an entry in a list opens its menu. `hold(entry)` opens it; draw `entryMenu` outside the scrolling page.
 * `bottom`: where its messages show.
 */
export function useEntryMenu(bottom?: number) {
  const { t } = useTranslation();
  // Stays while the menu closes and while the question is open.
  const [entry, setEntry] = useState<Entry | null>(null);
  const [open, setOpen] = useState(false);
  const { actions, shared, canShare, message, clearMessage, overlays } = useEntryActions(entry);
  const close = () => setOpen(false);
  const hold = (next: Entry) => {
    setEntry(next);
    setOpen(true);
  };

  const entryMenu = (
    <>
      <BottomSheet visible={open} title={entry ? t(`chat.share.kinds.${entry.kind}`) : ''} onClose={close}>
        {shared ? (
          <>
            <SharedCard shared={shared} still />
            <View>
              {actions.map(({ icon, label, danger, onPress }) => (
                <ActionRow
                  key={label}
                  icon={icon}
                  label={label}
                  color={danger ? 'danger' : 'primary'}
                  onPress={() => {
                    close();
                    onPress();
                  }}
                />
              ))}
            </View>
            {canShare ? null : <AppText color="textSecondary">{t('entry.docPrivate')}</AppText>}
          </>
        ) : null}
      </BottomSheet>
      {overlays}
      <Toast visible={!!message} message={message ?? ''} okLabel={t('common.ok')} onClose={clearMessage} bottom={bottom} />
    </>
  );
  return { hold, entryMenu };
}
