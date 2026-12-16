import { useTranslation } from 'react-i18next';

import { useSessionStore } from '@/store/session-store';

import { useMembers } from './use-tasks';

/** People a task can be given to: everyone in the circle except the patient. "Me" first. */
export function useAssignableMembers(circleId: string) {
  const { t } = useTranslation();
  const me = useSessionStore((s) => s.user);
  const members = useMembers(circleId);
  return (members.data ?? [])
    .filter((m) => m.role !== 'CARE_RECEIVER' && m.user)
    .map((m) => ({
      id: m.user!.id,
      name: m.user!.id === me?.id ? t('tasks.me') : (m.user!.name ?? '').split(' ')[0],
      fullName: m.user!.name ?? '',
      photo: m.user!.profilePhoto,
    }))
    .sort((a, b) => (a.id === me?.id ? -1 : b.id === me?.id ? 1 : 0));
}
