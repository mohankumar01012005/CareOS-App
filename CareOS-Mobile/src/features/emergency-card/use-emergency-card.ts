import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { getEmergencyCard, makeEmergencyCard, renewEmergencyCard, turnOffEmergencyCard } from '@/api/emergency-card.api';

const key = (circleId: string) => ['emergency-card', circleId] as const;

/** Saved on the phone, so the patient can show the code without internet too. */
export function useEmergencyCard(circleId: string) {
  return useQuery({ queryKey: key(circleId), queryFn: () => getEmergencyCard(circleId), enabled: !!circleId, refetchOnMount: 'always' });
}

const ACTIONS = { make: makeEmergencyCard, renew: renewEmergencyCard, off: turnOffEmergencyCard };

export function useChangeEmergencyCard(circleId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (action: keyof typeof ACTIONS) => {
      // An answer that is still on its way has the old code.
      await qc.cancelQueries({ queryKey: key(circleId) });
      return ACTIONS[action](circleId);
    },
    onSuccess: (data) => qc.setQueryData(key(circleId), data),
  });
}
