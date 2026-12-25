import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { listNotifications, markNotificationsRead, type NotificationList } from '@/api/notifications.api';
import { useSessionStore } from '@/store/session-store';

export const notificationKeys = { all: ['notifications'] as const };

const FIVE_MINUTES = 5 * 60 * 1000;

/** The bell list. Also checked every few minutes, for phones where push is off or not working. */
export function useNotifications() {
  const signedIn = useSessionStore((s) => s.status === 'signedIn');
  return useQuery({
    queryKey: notificationKeys.all,
    queryFn: () => listNotifications(),
    enabled: signedIn,
    refetchInterval: FIVE_MINUTES,
  });
}

/**
 * For the notifications page: a longer list, so a filter also finds older entries. Until it is here
 * (or without internet) the page uses the short bell list.
 */
export function useNotificationHistory() {
  const signedIn = useSessionStore((s) => s.status === 'signedIn');
  return useQuery({
    queryKey: [...notificationKeys.all, 'history'],
    queryFn: () => listNotifications(200),
    enabled: signedIn,
  });
}

/** Mark some (or, without ids, all) as read. Updates the screen at once. */
export function useMarkRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ids?: string[]) => markNotificationsRead(ids),
    onMutate: (ids) => {
      const now = new Date().toISOString();
      queryClient.setQueriesData<NotificationList>({ queryKey: notificationKeys.all }, (old) => {
        if (!old) return old;
        const notifications = old.notifications.map((n) =>
          !n.readAt && (!ids || ids.includes(n.id)) ? { ...n, readAt: now } : n,
        );
        const changed = notifications.filter((n, i) => n !== old.notifications[i]).length;
        return { notifications, unreadCount: ids ? Math.max(0, old.unreadCount - changed) : 0 };
      });
    },
    // Not awaited: offline, the refetch pauses. On failure this also restores the real state.
    onSettled: () => void queryClient.invalidateQueries({ queryKey: notificationKeys.all }),
  });
}
