import type { AppNotification, NotificationType } from '@/api/notifications.api';

/** What people look for behind the bell. Every notification type belongs to exactly one group. */
export const NOTIFICATION_GROUPS = ['urgent', 'medicines', 'health', 'work', 'visits', 'expenses', 'family'] as const;
export type NotificationGroup = (typeof NOTIFICATION_GROUPS)[number];

export const GROUP_OF: Record<NotificationType, NotificationGroup> = {
  SOS: 'urgent',
  SOS_OVER: 'urgent',
  NOTE_URGENT: 'urgent',
  CHECK_IN_MISSED: 'urgent',
  DOSE_MISSED: 'medicines',
  STOCK_LOW: 'medicines',
  MEDICINE_CHANGED: 'medicines',
  VITAL_ABNORMAL: 'health',
  TASK_ASSIGNED: 'work',
  VISIT_SOON: 'visits',
  VISIT_REQUEST: 'visits',
  VISIT_REPLY: 'visits',
  EXPENSE_ADDED: 'expenses',
  MEMBER_JOINED: 'family',
  WITH_PATIENT_ASK: 'family',
  WITH_PATIENT_ANSWER: 'family',
  CHECK_IN: 'family',
  CALL_MISSED: 'family',
  CHECK_IN_REMINDER: 'family',
};

/** Several groups or patients can be chosen: an entry shows when it fits any of them. Empty = no filter. */
export type NotificationFilter = { unread?: boolean; groups?: NotificationGroup[]; circleIds?: string[] };

export const isFiltered = (f: NotificationFilter) => !!(f.unread || f.groups?.length || f.circleIds?.length);

/** Tick or untick one choice. */
export const toggle = <T,>(list: T[] = [], item: T) => (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);

export function filterNotifications(list: AppNotification[], f: NotificationFilter) {
  return list.filter(
    (n) =>
      (!f.unread || !n.readAt) && (!f.groups?.length || f.groups.includes(GROUP_OF[n.type])) &&
      (!f.circleIds?.length || f.circleIds.includes(n.careCircle)),
  );
}
