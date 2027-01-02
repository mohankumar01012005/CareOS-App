import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { answerSos, getSos, listOpenSos } from '@/api/sos.api';
import { useCallsAvailable } from '@/features/calls/use-calls';
import { useActiveCircle } from '@/features/circles/use-circles';
import { useCircleMembers } from '@/features/circles/use-members';
import { useSessionStore } from '@/store/session-store';

import { familyToCall, sosContacts } from './contacts';

export const sosKeys = {
  open: (circleId: string) => ['sos', circleId, 'open'] as const,
  one: (circleId: string, id: string) => ['sos', circleId, id] as const,
};

/** Open alerts of the patient on screen. A push message refreshes this at once; the timer is for phones without push. */
export function useOpenSos(circleId: string) {
  return useQuery({
    queryKey: sosKeys.open(circleId),
    queryFn: () => listOpenSos(circleId),
    enabled: !!circleId,
    refetchInterval: 60_000,
    staleTime: 0,
  });
}

/** One alert, kept fresh while it is open so both sides see each other's answer. */
export function useSos(circleId: string, id: string) {
  return useQuery({
    queryKey: sosKeys.one(circleId, id),
    queryFn: () => getSos(circleId, id),
    enabled: !!circleId && !!id,
    refetchInterval: (query) => (query.state.data?.resolvedAt ? false : 5_000),
    staleTime: 0,
  });
}

export function useAnswerSos(circleId: string, id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (answer: 'helping' | 'resolve') => answerSos(circleId, id, answer),
    onSuccess: (sos) => {
      queryClient.setQueryData(sosKeys.one(circleId, id), sos);
      void queryClient.invalidateQueries({ queryKey: sosKeys.open(circleId) });
    },
  });
}

/** Who to call for the patient on screen. Works offline from saved data. */
export function useSosContacts() {
  const { circle } = useActiveCircle();
  const myId = useSessionStore((s) => s.user?.id);
  const members = useCircleMembers(circle?.id ?? '');
  return sosContacts(members.data?.members ?? [], circle?.careRecipient?.emergencyContact, myId);
}

/** For "Call family": also people without a phone number, while calls inside CareOS are possible. */
export function useFamilyToCall() {
  const { circle } = useActiveCircle();
  const myId = useSessionStore((s) => s.user?.id);
  const members = useCircleMembers(circle?.id ?? '').data?.members ?? [];
  const list = familyToCall(members, circle?.careRecipient?.emergencyContact, myId);
  return useCallsAvailable() ? list : list.filter((c) => c.phone);
}
