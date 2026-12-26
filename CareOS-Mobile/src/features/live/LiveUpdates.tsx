import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';

import { getChanges } from '@/api/circles.api';
import { ApiError } from '@/api/errors';
import { notificationKeys } from '@/features/notifications/use-notifications';
import { useOpenChat } from '@/features/chat/open-chat';
import { useSessionStore } from '@/store/session-store';

import { changedSections, isAffected, type Changes } from './changes';

const CHECK_EVERY_MS = 15_000;
/** With a chat on the screen, people wait for the answer. */
const CHAT_EVERY_MS = 4_000;

/**
 * Shows what others did without pulling to refresh. While the app is open it asks for one tiny record every
 * 15 seconds and loads only the parts that changed, which is light enough for slow networks.
 */
export function LiveUpdates() {
  const queryClient = useQueryClient();
  const circleId = useSessionStore((s) => (s.status === 'signedIn' ? s.activeCircleId : null));
  const every = useOpenChat((s) => s.circleId) ? CHAT_EVERY_MS : CHECK_EVERY_MS;
  const seen = useRef<{ circleId: string; changes: Changes } | null>(null);
  const { data } = useQuery({
    queryKey: ['changes', circleId],
    queryFn: () => getChanges(circleId!),
    enabled: !!circleId,
    staleTime: 0,
    retry: false,
    // Older servers do not have this address: stop asking.
    refetchInterval: (q) => (q.state.error instanceof ApiError && q.state.error.status === 404 ? false : every),
  });

  useEffect(() => {
    if (!circleId || !data) return;
    const before = seen.current?.circleId === circleId ? seen.current.changes : null;
    seen.current = { circleId, changes: data };
    if (!before) return;
    const sections = changedSections(before, data);
    if (!sections.length) return;
    void queryClient.invalidateQueries({ predicate: (q) => isAffected(q.queryKey, circleId, sections) });
    // Chat messages are not in the bell list.
    if (sections.some((s) => s !== 'chat')) void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
  }, [circleId, data, queryClient]);

  return null;
}
