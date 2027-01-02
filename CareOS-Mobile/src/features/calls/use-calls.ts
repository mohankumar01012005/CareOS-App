import { useInfiniteQuery, useQuery } from '@tanstack/react-query';

import { listCalls, listOpenCalls } from '@/api/calls.api';
import { useAuthOptions } from '@/features/auth/use-phone-login';
import { useSessionStore } from '@/store/session-store';

/** False while the server has no settings for calls: then no call button shows anywhere. */
export const useCallsAvailable = () => !!useAuthOptions()?.calls;

/** Saved answers from an earlier start must never make the phone ring. */
const STARTED = Date.now();

/** Calls going on now in this care group. Loaded again when the server says that something changed (LiveUpdates). */
export function useOpenCalls(circleId: string) {
  const available = useCallsAvailable();
  const { data, dataUpdatedAt } = useQuery({
    queryKey: ['calls', circleId, 'open'],
    queryFn: () => listOpenCalls(circleId),
    enabled: available && !!circleId,
    staleTime: 0,
    // A call that ends without anybody telling (phone off) must not stay on the page.
    refetchInterval: (q) => (q.state.data?.calls.length ? 20_000 : false),
  });
  return dataUpdatedAt > STARTED ? (data?.calls ?? []) : [];
}

/** The group call I could join: somebody is in it, and I am not. */
export function useCallToJoin(circleId: string) {
  const myId = useSessionStore((s) => s.user?.id);
  return useOpenCalls(circleId).find((c) => c.everyone && c.people.some((p) => p.state === 'JOINED' && p.id !== myId));
}

export function useCallHistory(circleId: string) {
  return useInfiniteQuery({
    queryKey: ['calls', circleId, 'history'],
    queryFn: ({ pageParam }) => listCalls(circleId, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => (last.hasMore ? last.calls.at(-1)?.id : undefined),
    enabled: !!circleId,
  });
}
