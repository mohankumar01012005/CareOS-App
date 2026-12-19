import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { deleteNoteFile, getNoteFileLink, type NoteFile } from '@/api/notes.api';
import { saveEntry } from '@/features/outbox/outbox';
import { todayKeys } from '@/features/today/use-today';

import { localUri, type LocalNoteFile } from './files';

/** Links work for 15 minutes; ask for a new one before that. */
const LINK_FRESH_MS = 12 * 60 * 1000;

/** Where to load the file from: this phone while it is waiting, else a short-lived link. */
export function useFileSource(circleId: string, noteId: string, file: NoteFile) {
  const link = useQuery({
    queryKey: ['note-file', circleId, noteId, file.id],
    queryFn: () => getNoteFileLink(circleId, noteId, file.id),
    enabled: !file.localName,
    staleTime: LINK_FRESH_MS,
  });
  return { uri: file.localName ? localUri(file.localName) : link.data?.url, failed: link.isError && !link.data, retry: link.refetch };
}

/** Uploads one after the other in the background; without internet they wait on the phone. */
export function sendNoteFiles(circleId: string, noteId: string, files: LocalNoteFile[]) {
  for (const file of files) void saveEntry(circleId, 'noteFile', { noteId, ...file }).catch(() => {});
}

export function useDeleteNoteFiles(circleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ noteId, fileIds }: { noteId: string; fileIds: string[] }) => {
      for (const id of fileIds) await deleteNoteFile(circleId, noteId, id);
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: todayKeys.all(circleId) }),
  });
}
