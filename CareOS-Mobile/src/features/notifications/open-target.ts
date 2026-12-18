import { router } from 'expo-router';

import type { NotificationType } from '@/api/notifications.api';
import { useSessionStore } from '@/store/session-store';

export type NotificationTarget = { type?: NotificationType | 'MEDICINE'; circleId?: string; taskId?: string | null };

/** Open the screen a notification is about, switching to that patient first. */
export function openTarget({ type, circleId, taskId }: NotificationTarget, myCircleIds: string[]) {
  if (!circleId || !myCircleIds.includes(circleId)) {
    router.navigate('/notifications');
    return;
  }
  const session = useSessionStore.getState();
  if (session.activeCircleId !== circleId) session.setActiveCircle(circleId);

  switch (type) {
    case 'MEDICINE':
    case 'DOSE_MISSED':
      router.navigate('/medicines');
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
    case 'MEMBER_JOINED':
      router.push('/circle/members');
      break;
    default:
      router.navigate('/notifications');
  }
}
