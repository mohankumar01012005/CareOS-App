import type { Role } from '@/constants/roles';
import type { LanguageCode } from '@/i18n';

import type { WithMode } from './circles.api';
import { apiRequest } from './client';
import type { Feeling } from './checkin.api';
import type { ExpenseCategory } from './expenses.api';
import type { VitalType } from './today.api';

const TYPES = ['TASK_ASSIGNED', 'NOTE_URGENT', 'VITAL_ABNORMAL', 'MEMBER_JOINED', 'DOSE_MISSED', 'STOCK_LOW', 'VISIT_SOON', 'SOS', 'SOS_OVER', 'VISIT_REQUEST', 'VISIT_REPLY', 'MEDICINE_CHANGED', 'EXPENSE_ADDED', 'WITH_PATIENT_ASK', 'WITH_PATIENT_ANSWER', 'CHECK_IN', 'CHECK_IN_MISSED', 'CHECK_IN_REMINDER', 'CALL_MISSED'] as const;
export type NotificationType = (typeof TYPES)[number];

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
    sosId?: string | null;
    vitalType?: VitalType | null;
    severity?: 'WARNING' | 'CRITICAL' | null;
    role?: Role | null;
    medicines?: string | null;
    medicineId?: string | null;
    /** MEDICINE_CHANGED: what the patient did. */
    change?: 'ADDED' | 'CHANGED' | 'STOPPED' | null;
    /** EXPENSE_ADDED; with `receiverName` it is money given back. */
    expenseId?: string | null;
    /** WITH_PATIENT_ASK: who asks. */
    personId?: string | null;
    /** CHECK_IN: what the patient tapped. */
    feeling?: Feeling | null;
    /** WITH_PATIENT_ANSWER */
    mode?: WithMode | null;
    /** CALL_MISSED */
    video?: boolean | null;
    everyone?: boolean | null;
    /** Paise. */
    amount?: number | null;
    category?: ExpenseCategory | null;
    payerName?: string | null;
    receiverName?: string | null;
    visitId?: string | null;
    when?: 'TODAY' | 'TOMORROW' | null;
    /** Day of the visit, "YYYY-MM-DD". */
    date?: string | null;
    /** VISIT_REQUEST: CANCELLED = the family cancelled. VISIT_REPLY: the doctor's answer. */
    answer?: 'ACCEPTED' | 'RESCHEDULED' | 'CANCELLED' | null;
    /** Time of the medicine or the visit, "HH:MM". */
    time?: string | null;
  };
  readAt: string | null;
  createdAt: string;
};

export type NotificationList = { notifications: AppNotification[]; unreadCount: number };

/** GET /api/notifications — newest first (up to 200), for every patient I belong to. */
export async function listNotifications(limit = 50) {
  const list = await apiRequest<NotificationList>(`/api/notifications?all=1&limit=${limit}`);
  // A newer backend may send types this version cannot show.
  return { ...list, notifications: list.notifications.filter((n) => TYPES.includes(n.type)) };
}

/** PATCH /api/notifications/read — without ids, marks everything as read. */
export async function markNotificationsRead(ids?: string[]) {
  const send = (body: { ids?: string[] }) => apiRequest<{ updated: number }>('/api/notifications/read', { method: 'PATCH', body });
  if (!ids) return void (await send({}));
  // The server takes at most 100 at a time.
  for (let i = 0; i < ids.length; i += 100) await send({ ids: ids.slice(i, i + 100) });
}

/** POST /api/notifications/devices — this phone gets push messages for the logged-in user. */
export function registerDevice(token: string, language: LanguageCode) {
  return apiRequest<{ replyKey?: string } | undefined>('/api/notifications/devices', { method: 'POST', body: { token, language } });
}

/** DELETE /api/notifications/devices — short timeout, because log out waits for it. */
export function removeDevice(token: string) {
  return apiRequest<unknown>('/api/notifications/devices', { method: 'DELETE', body: { token }, timeoutMs: 5000 });
}
