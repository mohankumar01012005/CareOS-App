import { useQuery } from '@tanstack/react-query';

import { listCircles, type CircleSummary } from '@/api/circles.api';
import { getPermissions } from '@/constants/roles';
import { useSessionStore } from '@/store/session-store';
import { ageFromDob } from '@/utils/age';

export const circleKeys = {
  all: ['circles'] as const,
  detail: (id: string) => ['circles', id] as const,
};

/** Every patient (care circle) the logged-in user belongs to. Cached for offline use. */
export function useCircles() {
  const signedIn = useSessionStore((s) => s.status === 'signedIn');
  return useQuery({
    queryKey: circleKeys.all,
    queryFn: listCircles,
    enabled: signedIn,
  });
}

/**
 * The patient currently on screen, the user's role for that patient, and what they can do.
 * `circle` is null until circles load, or if the saved circle is no longer available.
 */
export function useActiveCircle() {
  const activeCircleId = useSessionStore((s) => s.activeCircleId);
  const circles = useCircles();
  const circle: CircleSummary | null = circles.data?.find((c) => c.id === activeCircleId) ?? null;
  const role = circle?.role ?? null;

  return {
    circle,
    role,
    can: getPermissions(role),
    circles,
  };
}

/** Kept here so older imports keep working; the function lives in utils/age (no app dependencies). */
export { ageFromDob };
