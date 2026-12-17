import type { Role } from '@/constants/roles';
import type { LanguageCode } from '@/i18n';

import { apiRequest } from './client';
import type { VitalType } from './today.api';

export type NotificationType = 'TASK_ASSIGNED' | 'NOTE_URGENT' | 'VITAL_ABNORMAL' | 'MEMBER_JOINED';

export type AppNotification = {
  id: string;
  type: NotificationType;
  /** Care circle id. */
  careCircle: string;
  data: {
    actorName?: string | null;
    patientName?: string | null;
    taskId?: string | null;
    taskTitle?: string | null;
    vitalType?: VitalType | null;
    severity?: 'WARNING' | 'CRITICAL' | null;
    role?: Role | null;
  };
  readAt: string | null;
  createdAt: string;
};

export type NotificationList = { notifications: AppNotification[]; unreadCount: number };

/** GET /api/notifications — newest 50, for every patient I belong to. */
export function listNotifications() {
  return apiRequest<NotificationList>('/api/notifications');
}

/** PATCH /api/notifications/read — without ids, marks everything as read. */
export function markNotificationsRead(ids?: string[]) {
  return apiRequest<{ updated: number }>('/api/notifications/read', { method: 'PATCH', body: ids ? { ids } : {} });
}

/** POST /api/notifications/devices — this phone gets push messages for the logged-in user. */
export function registerDevice(token: string, language: LanguageCode) {
  return apiRequest<unknown>('/api/notifications/devices', { method: 'POST', body: { token, language } });
}

/** DELETE /api/notifications/devices — short timeout, because log out waits for it. */
export function removeDevice(token: string) {
  return apiRequest<unknown>('/api/notifications/devices', { method: 'DELETE', body: { token }, timeoutMs: 5000 });
}
