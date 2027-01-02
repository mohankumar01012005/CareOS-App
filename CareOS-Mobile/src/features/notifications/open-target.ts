import { router } from 'expo-router';

import type { NotificationType } from '@/api/notifications.api';
import { useSessionStore } from '@/store/session-store';

export type NotificationTarget = { type?: NotificationType | 'MEDICINE' | 'MEDICINE_NOTE' | 'ROUTINE' | 'CHAT_MESSAGE' | 'CALL'; circleId?: string; taskId?: string | null; sosId?: string | null; visitId?: string | null; medicineId?: string | null; expenseId?: string | null; personId?: string | null; chatId?: string | null; screen?: string };

/** Open the screen a notification is about, switching to that patient first. */
export function openTarget({ type, circleId, taskId, sosId, visitId, medicineId, expenseId, personId, chatId, screen }: NotificationTarget, myCircleIds: string[]) {
  if (!circleId || !myCircleIds.includes(circleId)) {
    router.navigate('/notifications');
    return;
  }
  const session = useSessionStore.getState();
  if (session.activeCircleId !== circleId) session.setActiveCircle(circleId);

  switch (type) {
    case 'VISIT_SOON':
    case 'VISIT_REQUEST':
    case 'VISIT_REPLY':
      if (visitId) router.push({ pathname: '/visit/[id]', params: { id: visitId } });
      else router.push('/visits');
      break;
    case 'STOCK_LOW':
      router.push('/medicine/shopping');
      break;
    case 'MEDICINE_CHANGED':
    case 'MEDICINE':
    case 'DOSE_MISSED':
      // Pushes about finishing or changed medicines come as MEDICINE, so that older app versions understand it too.
      if (medicineId) router.push({ pathname: '/medicine/[id]', params: { id: medicineId } });
      else if (screen === 'shopping') router.push('/medicine/shopping');
      else router.navigate('/medicines');
      break;
    case 'MEDICINE_NOTE':
      router.push({ pathname: '/note/add', params: { category: 'MEDICATION_OBSERVATION' } });
      break;
    case 'WITH_PATIENT_ASK':
      router.push({ pathname: '/circle/members', params: { manage: personId ?? '' } });
      break;
    case 'CHECK_IN':
    case 'CHECK_IN_MISSED':
      router.navigate('/checkin');
      break;
    // The buttons are on the patient's Home and in Simple Mode, whichever is on.
    case 'CHECK_IN_REMINDER':
      router.navigate('/home');
      break;
    case 'WITH_PATIENT_ANSWER':
    case 'ROUTINE':
      router.navigate('/routine');
      break;
    case 'EXPENSE_ADDED':
      if (expenseId) router.push({ pathname: '/expense/[id]', params: { id: expenseId } });
      else router.push('/expenses');
      break;
    case 'TASK_ASSIGNED':
      if (taskId) router.push({ pathname: '/task/[id]', params: { id: taskId } });
      else router.navigate('/tasks');
      break;
    case 'NOTE_URGENT':
      router.navigate('/notes');
      break;
    case 'VITAL_ABNORMAL':
      router.push('/health/alerts');
      break;
    case 'SOS':
    case 'SOS_OVER':
      if (sosId) router.push({ pathname: '/sos/[id]', params: { id: sosId } });
      else router.navigate('/home');
      break;
    case 'CHAT_MESSAGE':
      // navigate: when this chat is already open, it does not open a second time.
      if (chatId) router.navigate({ pathname: '/chat/[id]', params: { id: chatId } });
      else router.navigate('/chats');
      break;
    case 'CALL':
    case 'CALL_MISSED':
      router.navigate('/calls');
      break;
    case 'MEMBER_JOINED':
      router.push('/circle/members');
      break;
    default:
      router.navigate('/notifications');
  }
}
