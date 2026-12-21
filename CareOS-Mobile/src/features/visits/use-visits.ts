import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { listDocuments, uploadDocument } from '@/api/documents.api';
import { ApiError } from '@/api/errors';
import {
  addVisitQuestion,
  answerVisit,
  createVisit,
  deleteVisit,
  listVisits,
  tickVisitItem,
  updateVisit,
  type DoctorVisit,
  type VisitAnswer,
  type VisitPatch,
  type VisitPlan,
} from '@/api/visits.api';
import { docKeys } from '@/features/documents/use-documents';

export const visitKeys = { list: (circleId: string) => ['visits', circleId] as const };

/** Every visit with all its details, so a visit also opens at a hospital without internet. */
export function useVisits(circleId: string) {
  return useQuery({ queryKey: visitKeys.list(circleId), queryFn: () => listVisits(circleId), enabled: !!circleId });
}

/** One visit out of that list, plus the state of loading it. */
export function useVisit(circleId: string, id: string) {
  const list = useVisits(circleId);
  return { visit: list.data?.find((v) => v.id === id), list };
}

/** Puts the server's answer into the list straight away. */
function usePut(circleId: string) {
  const qc = useQueryClient();
  return (visit: DoctorVisit) =>
    qc.setQueryData<DoctorVisit[]>(visitKeys.list(circleId), (all) => [visit, ...(all ?? []).filter((v) => v.id !== visit.id)]);
}

export function useCreateVisit(circleId: string) {
  return useMutation({ mutationFn: (body: VisitPlan & { id: string }) => createVisit(circleId, body), onSuccess: usePut(circleId) });
}

export function useUpdateVisit(circleId: string, id: string) {
  return useMutation({ mutationFn: (body: VisitPatch) => updateVisit(circleId, id, body), onSuccess: usePut(circleId) });
}

export function useAnswerVisit(circleId: string, id: string) {
  return useMutation({ mutationFn: (body: VisitAnswer) => answerVisit(circleId, id, body), onSuccess: usePut(circleId) });
}

export function useAddQuestion(circleId: string, id: string) {
  return useMutation({
    mutationFn: (body: { id: string; text: string }) => addVisitQuestion(circleId, id, body),
    onSuccess: usePut(circleId),
  });
}

export function useDeleteVisit(circleId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      deleteVisit(circleId, id).catch((error) => {
        if (!(error instanceof ApiError && error.code === 'VISIT_NOT_FOUND')) throw error; // already gone is fine
      }),
    onSuccess: (_, id) => qc.setQueryData<DoctorVisit[]>(visitKeys.list(circleId), (all) => all?.filter((v) => v.id !== id)),
  });
}

/** The tick shows at once and goes back if it could not be saved. */
export function useTick(circleId: string, id: string) {
  const qc = useQueryClient();
  const set = (itemId: string, done: boolean) => {
    const mark = <T extends { _id: string; done: boolean }>(items: T[]) => items.map((i) => (i._id === itemId ? { ...i, done } : i));
    qc.setQueryData<DoctorVisit[]>(visitKeys.list(circleId), (all) =>
      all?.map((v) => (v.id === id ? { ...v, carry: mark(v.carry), questions: mark(v.questions) } : v)),
    );
  };
  return useMutation({
    mutationFn: ({ itemId, done }: { itemId: string; done: boolean }) => tickVisitItem(circleId, id, itemId, done),
    onMutate: ({ itemId, done }) => set(itemId, done),
    onError: (_, { itemId, done }) => set(itemId, !done),
  });
}

/** Photos of prescriptions and reports from this visit. They are normal documents too. */
export function useVisitPapers(circleId: string, visitId: string) {
  return useQuery({
    queryKey: [...docKeys.all(circleId), 'visit', visitId],
    queryFn: () => listDocuments(circleId, undefined, visitId),
    enabled: !!circleId && !!visitId,
  });
}

export function useAddPaper(circleId: string, visitId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ uri, title, date }: { uri: string; title: string; date: string }) =>
      uploadDocument(
        circleId,
        { uri, name: 'prescription.jpg', mimeType: 'image/jpeg' },
        { title, category: 'PRESCRIPTION', privacyLevel: 'CIRCLE_WIDE', isEmergencyAccessible: false, issuedDate: date, visitId },
      ),
    onSuccess: () => void qc.invalidateQueries({ queryKey: docKeys.all(circleId) }),
  });
}
