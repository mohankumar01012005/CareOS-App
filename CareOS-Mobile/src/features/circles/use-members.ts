import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  getCircle,
  makeMainCaretaker,
  removeMember,
  updateCircle,
  updateMemberRole,
  type UpdateCircleInput,
} from '@/api/circles.api';
import type { Role } from '@/constants/roles';
import { createInvitation, listInvitations, revokeInvitation, type InviteRole } from '@/api/invitations.api';
import { Env } from '@/config/env';

import { circleKeys } from './use-circles';

const inviteKeys = {
  list: (circleId: string) => ['circles', circleId, 'invites'] as const,
};

/** Circle with its active members (GET /api/care-circles/:id). */
export function useCircleMembers(circleId: string) {
  return useQuery({
    queryKey: circleKeys.detail(circleId),
    queryFn: () => getCircle(circleId),
    enabled: !!circleId,
  });
}

/** Pending invites — only the main caretaker may load them. */
export function useInvitations(circleId: string, enabled: boolean) {
  return useQuery({
    queryKey: inviteKeys.list(circleId),
    queryFn: () => listInvitations(circleId),
    enabled: !!circleId && enabled,
    select: (list) => list.filter((i) => i.status === 'PENDING'),
  });
}

export function useCreateInvitation(circleId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { email: string; role: InviteRole }) => createInvitation(circleId, input),
    onSuccess: () => void qc.invalidateQueries({ queryKey: inviteKeys.list(circleId) }),
  });
}

export function useRevokeInvitation(circleId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (invitationId: string) => revokeInvitation(circleId, invitationId),
    onSuccess: () => void qc.invalidateQueries({ queryKey: inviteKeys.list(circleId) }),
  });
}

/**
 * Save patient details. Refreshes every circle query (patient card, emergency page, brief…)
 * and Home, which shows the patient's name.
 */
export function useUpdateCircle(circleId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateCircleInput) => updateCircle(circleId, input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: circleKeys.all });
      void qc.invalidateQueries({ queryKey: ['today', circleId] });
    },
  });
}

export function useChangeMemberRole(circleId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ memberId, role }: { memberId: string; role: Role }) => updateMemberRole(circleId, memberId, role),
    onSuccess: () => void qc.invalidateQueries({ queryKey: circleKeys.detail(circleId) }),
  });
}

export function useRemoveMember(circleId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (memberId: string) => removeMember(circleId, memberId),
    onSuccess: () => void qc.invalidateQueries({ queryKey: circleKeys.detail(circleId) }),
  });
}

/** Hand over the main caretaker role. My own role changes too, so the circle list is refreshed. */
export function useMakeMainCaretaker(circleId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (memberId: string) => makeMainCaretaker(circleId, memberId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: circleKeys.detail(circleId) });
      void qc.invalidateQueries({ queryKey: circleKeys.all });
      void qc.invalidateQueries({ queryKey: inviteKeys.list(circleId) });
    },
  });
}

/** A web link when the web app address is set (tappable in WhatsApp), otherwise the app link. */
export function inviteLink(token: string) {
  return Env.webUrl ? `${Env.webUrl}/invite/${token}` : `careosmobile://invite/${token}`;
}
