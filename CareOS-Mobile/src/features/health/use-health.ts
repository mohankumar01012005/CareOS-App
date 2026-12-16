import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  getBaseline,
  getDoctorsBrief,
  getTrends,
  listVitals,
  recordSymptom,
  recordVital,
  type Measurements,
  type SymptomInput,
} from '@/api/health.api';
import { getAlerts, type VitalType } from '@/api/today.api';
import { todayKeys } from '@/features/today/use-today';

/** Under ['today', circleId] so a new reading also refreshes the Home alert banner. */
export const healthKeys = {
  baseline: (circleId: string) => ['today', circleId, 'baseline'] as const,
  trends: (circleId: string, type: VitalType, days: number) => ['today', circleId, 'trends', type, days] as const,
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

export function useTrends(circleId: string, type: VitalType, days: number) {
  return useQuery({
    queryKey: healthKeys.trends(circleId, type, days),
    queryFn: () => getTrends(circleId, type, days),
    enabled: !!circleId,
    placeholderData: (prev) => (prev?.vitalType === type ? prev : undefined),
  });
}

export function useRecentVitals(circleId: string, type: VitalType) {
  return useQuery({
    queryKey: healthKeys.recent(circleId, type),
    queryFn: () => listVitals(circleId, { vitalType: type, limit: 10 }),
    enabled: !!circleId,
  });
}

export function useDoctorsBrief(circleId: string, days = 30) {
  return useQuery({
    queryKey: healthKeys.brief(circleId, days),
    queryFn: () => getDoctorsBrief(circleId, days),
    enabled: !!circleId,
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
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      vital,
      symptoms,
    }: {
      vital?: { vitalType: VitalType; measurements: Measurements };
      symptoms: SymptomInput[];
    }) => {
      const reading = vital ? await recordVital(circleId, vital) : null;
      await Promise.all(symptoms.map((s) => recordSymptom(circleId, s)));
      return reading;
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: todayKeys.all(circleId) }),
  });
}
