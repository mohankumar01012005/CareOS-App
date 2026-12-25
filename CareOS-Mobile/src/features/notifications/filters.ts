import type { AppNotification, NotificationType } from '@/api/notifications.api';

/** What people look for behind the bell. Every notification type belongs to exactly one group. */
export const NOTIFICATION_GROUPS = ['urgent', 'medicines', 'health', 'work', 'visits', 'family'] as const;
export type NotificationGroup = (typeof NOTIFICATION_GROUPS)[number];

export const GROUP_OF: Record<NotificationType, NotificationGroup> = {
  SOS: 'urgent',
  SOS_OVER: 'urgent',
  NOTE_URGENT: 'urgent',
  DOSE_MISSED: 'medicines',
  STOCK_LOW: 'medicines',
  VITAL_ABNORMAL: 'health',
  TASK_ASSIGNED: 'work',
  VISIT_SOON: 'visits',
  VISIT_REQUEST: 'visits',
  VISIT_REPLY: 'visits',
  MEMBER_JOINED: 'family',
};

export type NotificationFilter = { unread?: boolean; group?: NotificationGroup; circleId?: string };

export const isFiltered = (f: NotificationFilter) => !!(f.unread || f.group || f.circleId);

export function filterNotifications(list: AppNotification[], f: NotificationFilter) {
  return list.filter(
    (n) => (!f.unread || !n.readAt) && (!f.group || GROUP_OF[n.type] === f.group) && (!f.circleId || n.careCircle === f.circleId),
  );
}
