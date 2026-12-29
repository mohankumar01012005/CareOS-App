import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import {
  deleteVital,
  getBaseline,
  getDoctorsBrief,
  getTrends,
  getVital,
  listVitals,
  saveBaseline,
  updateVital,
  type Baseline,
  type Measurements,
  type SymptomInput,
  type VitalReading,
} from '@/api/health.api';
import { getAlerts, type VitalType } from '@/api/today.api';
import { saveEntry } from '@/features/outbox/outbox';
import { withReadings } from '@/features/outbox/overlay';
import { useMyEntries } from '@/features/outbox/store';
import { useSessionStore } from '@/store/session-store';

/** Under ['today', circleId] so a new reading also refreshes the Home alert banner. */
export const healthKeys = {
  baseline: (circleId: string) => ['today', circleId, 'baseline'] as const,
  trends: (circleId: string, type: VitalType, days: number) => ['today', circleId, 'trends', type, days] as const,
  reading: (circleId: string, id: string) => ['today', circleId, 'reading', id] as const,
  recent: (circleId: string, type: VitalType) => ['today', circleId, 'vitals', type] as const,
  brief: (circleId: string, days: number) => ['today', circleId, 'brief', days] as const,
  alerts: (circleId: string) => ['today', circleId, 'alerts'] as const,
};

export function useBaseline(circleId: string) {
  return useQuery({
    queryKey: healthKeys.baseline(circleId),
    queryFn: () => getBaseline(circleId),
    enabled: !!circleId,
    staleTime: 60 * 60 * 1000, // rarely changes
  });
}

export function useSaveBaseline(circleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ranges: Partial<Baseline>) => saveBaseline(circleId, ranges),
    onSuccess: (baseline) => {
      queryClient.setQueryData(healthKeys.baseline(circleId), baseline);
      void queryClient.invalidateQueries({ queryKey: ['today', circleId] });
    },
  });
}

export function useTrends(circleId: string, type: VitalType, days: number) {
  return useQuery({
    queryKey: healthKeys.trends(circleId, type, days),
    queryFn: () => getTrends(circleId, type, days),
    enabled: !!circleId,
    placeholderData: (prev) => (prev?.vitalType === type ? prev : undefined),
  });
}

export function useReading(circleId: string, id: string) {
  return useQuery({ queryKey: healthKeys.reading(circleId, id), queryFn: () => getVital(circleId, id), enabled: !!circleId && !!id });
}

export function useRecentVitals(circleId: string, type: VitalType) {
  const entries = useMyEntries(circleId);
  const me = useSessionStore((s) => s.user);
  const baseline = useBaseline(circleId).data;
  return useQuery({
    queryKey: healthKeys.recent(circleId, type),
    queryFn: () => listVitals(circleId, { vitalType: type, limit: 10 }),
    enabled: !!circleId,
    select: useCallback((d: VitalReading[]) => withReadings(d, entries, type, me, baseline), [entries, type, me, baseline]),
  });
}

export function useDoctorsBrief(circleId: string, days = 30) {
  return useQuery({
    queryKey: healthKeys.brief(circleId, days),
    queryFn: () => getDoctorsBrief(circleId, days),
    enabled: !!circleId,
  });
}

export function useUpdateReading(circleId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, measurements }: { id: string; measurements: Measurements }) => updateVital(circleId, id, measurements),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['today', circleId] }),
  });
}

export function useDeleteReading(circleId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteVital(circleId, id),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['today', circleId] }),
  });
}

/** Abnormal readings (last 50), newest first. */
export function useAlerts(circleId: string) {
  return useQuery({
    queryKey: healthKeys.alerts(circleId),
    queryFn: () => getAlerts(circleId),
    enabled: !!circleId,
  });
}

/** Save one reading and/or the symptoms ticked with it. */
export function useRecordHealth(circleId: string) {
  return useMutation({
    mutationFn: async ({
      vital,
      symptoms,
    }: {
      vital?: { vitalType: VitalType; measurements: Measurements };
      symptoms: SymptomInput[];
    }) => {
      const saved = await Promise.all([
        ...(vital ? [saveEntry(circleId, 'vital', vital)] : []),
        ...symptoms.map((s) => saveEntry(circleId, 'symptom', s)),
      ]);
      return { queued: saved.some((r) => r.queued), reading: saved[0]?.reading };
    },
  });
}
