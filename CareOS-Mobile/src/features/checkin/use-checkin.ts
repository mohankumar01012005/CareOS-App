import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useRef, useState } from 'react';
import type { ParseKeys } from 'i18next';

import { getCheckIns, saveCheckInPlan, type CheckInPlan, type CheckIns, type Feeling } from '@/api/checkin.api';
import { getErrorMessageKey } from '@/api/errors';
import { saveEntry } from '@/features/outbox/outbox';
import { useMyEntries } from '@/features/outbox/store';

import { withCheckIns } from './checkin';

const key = (circleId: string) => ['checkin', circleId] as const;

export function useCheckIns(circleId: string) {
  const entries = useMyEntries(circleId);
  return useQuery({
    queryKey: key(circleId),
    queryFn: () => getCheckIns(circleId),
    enabled: !!circleId,
    select: useCallback((data: CheckIns) => withCheckIns(data, entries), [entries]),
  });
}

/** A second tap this soon was an accident. */
const DOUBLE_TAP_MS = 2000;

/** One tap tells the family. Without internet it waits on the phone. */
export function useTell(circleId: string) {
  const [error, setError] = useState<ParseKeys | null>(null);
  const tapped = useRef({ feeling: '', at: 0 });

  const tell = async (feeling: Feeling) => {
    if (tapped.current.feeling === feeling && Date.now() - tapped.current.at < DOUBLE_TAP_MS) return;
    tapped.current = { feeling, at: Date.now() };
    setError(null);
    try {
      await saveEntry(circleId, 'checkin', { feeling });
    } catch (e) {
      tapped.current.at = 0;
      setError(getErrorMessageKey(e));
    }
  };
  return { tell, error };
}

export function useSaveCheckInPlan(circleId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (plan: CheckInPlan) => saveCheckInPlan(circleId, plan),
    onSuccess: ({ plan }) => qc.setQueryData<CheckIns>(key(circleId), (data) => data && { ...data, plan }),
  });
}
