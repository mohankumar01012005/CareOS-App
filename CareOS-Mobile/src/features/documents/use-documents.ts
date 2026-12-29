import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  deleteDocument,
  getDocument,
  getDownloadLink,
  getExpiringDocuments,
  listDocuments,
  listEmergencyDocuments,
  updateDocument,
  uploadDocument,
  type DocCategory,
  type DocMeta,
  type PickedFile,
} from '@/api/documents.api';

export const docKeys = {
  all: (circleId: string) => ['docs', circleId] as const,
  list: (circleId: string, category?: DocCategory) => ['docs', circleId, 'list', category ?? ''] as const,
  one: (circleId: string, id: string) => ['docs', circleId, 'one', id] as const,
  emergency: (circleId: string) => ['docs', circleId, 'emergency'] as const,
  expiring: (circleId: string) => ['docs', circleId, 'expiring'] as const,
};

export function useDocuments(circleId: string, category?: DocCategory) {
  return useQuery({
    queryKey: docKeys.list(circleId, category),
    queryFn: () => listDocuments(circleId, category),
    enabled: !!circleId,
    placeholderData: (prev) => prev,
  });
}

export function useDocument(circleId: string, id: string) {
  return useQuery({ queryKey: docKeys.one(circleId, id), queryFn: () => getDocument(circleId, id), enabled: !!circleId && !!id });
}

/** Kept in the offline cache so the emergency list opens at a hospital with no signal. */
export function useEmergencyDocuments(circleId: string) {
  return useQuery({
    queryKey: docKeys.emergency(circleId),
    queryFn: () => listEmergencyDocuments(circleId),
    enabled: !!circleId,
  });
}

export function useExpiringDocuments(circleId: string) {
  return useQuery({
    queryKey: docKeys.expiring(circleId),
    queryFn: () => getExpiringDocuments(circleId),
    enabled: !!circleId,
  });
}

function useInvalidateDocs(circleId: string) {
  const qc = useQueryClient();
  return () => void qc.invalidateQueries({ queryKey: docKeys.all(circleId) });
}

export function useUploadDocument(circleId: string) {
  const invalidate = useInvalidateDocs(circleId);
  return useMutation({
    mutationFn: ({ file, meta }: { file: PickedFile; meta: DocMeta }) => uploadDocument(circleId, file, meta),
    onSuccess: invalidate,
  });
}

export function useUpdateDocument(circleId: string) {
  const invalidate = useInvalidateDocs(circleId);
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<DocMeta> & { editVersion?: number } }) => updateDocument(circleId, id, patch),
    onSuccess: invalidate,
  });
}

export function useDeleteDocument(circleId: string) {
  const invalidate = useInvalidateDocs(circleId);
  return useMutation({
    mutationFn: (id: string) => deleteDocument(circleId, id),
    onSuccess: invalidate,
  });
}

/** Asks for a short-lived link each time (links expire, so they are never cached). */
export function useOpenDocument(circleId: string) {
  return useMutation({ mutationFn: (id: string) => getDownloadLink(circleId, id) });
}
