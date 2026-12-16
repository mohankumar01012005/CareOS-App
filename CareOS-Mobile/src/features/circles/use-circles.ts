import { useQuery } from '@tanstack/react-query';

import { listCircles, type CircleSummary } from '@/api/circles.api';
import { getPermissions } from '@/constants/roles';
import { useSessionStore } from '@/store/session-store';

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

/** Age in whole years from an ISO date, or null. */
export function ageFromDob(dateOfBirth?: string | null): number | null {
  if (!dateOfBirth) return null;
  const dob = new Date(dateOfBirth);
  if (Number.isNaN(dob.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - dob.getFullYear();
  const m = now.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < dob.getDate())) age--;
  return age >= 0 ? age : null;
}
