import type { Role } from '@/constants/roles';

import type { AuthResult } from './auth.api';
import { apiRequest } from './client';

export type InvitationPreview = {
  valid: boolean;
  circleName: string;
  /** Empty when the invite is for a phone number. */
  email: string;
  phone?: string | null;
  role: Role;
  inviterName: string;
  expiresAt: string;
};

export type AcceptResult = {
  role: Role;
  careCircleId: string;
};

/** Invitation tokens are 64 hex characters. */
const TOKEN_PATTERN = /[a-f0-9]{64}/i;

/**
 * Pulls the invite token out of whatever the user pasted:
 * the bare code, a web link (https://…/invite/<token>) or an app link (careosmobile://invite/<token>).
 */
export function extractInviteToken(text: string): string | null {
  const match = text.trim().match(TOKEN_PATTERN);
  return match ? match[0].toLowerCase() : null;
}

/** GET /api/invitations/:token — public preview (who invited me, to which circle). */
export function getInvitation(token: string) {
  return apiRequest<InvitationPreview>(`/api/invitations/${token}`, { auth: false });
}

/** POST /api/invitations/:token/accept — logged-in user joins (email must match the invite). */
export function acceptInvitation(token: string) {
  return apiRequest<AcceptResult>(`/api/invitations/${token}/accept`, { method: 'POST' });
}

/** POST /api/invitations/:token/accept-and-register — new user creates account and joins in one go. */
export function acceptAndRegister(token: string, input: { name: string; password: string; phone?: string; termsVersion: string }) {
  return apiRequest<AuthResult & AcceptResult>(`/api/invitations/${token}/accept-and-register`, {
    method: 'POST',
    auth: false,
    body: { ...input, phone: input.phone || undefined },
  });
}

// ---------------------------------------------------------------------------
// Managing invites (main caretaker only)
// ---------------------------------------------------------------------------

export type InviteRole = 'SUB_CARETAKER' | 'FAMILY_MEMBER' | 'PAID_DOCTOR' | 'PAID_CARETAKER';
/** Roles you can invite someone as, most common first. */
export const INVITE_ROLES: readonly InviteRole[] = ['FAMILY_MEMBER', 'PAID_CARETAKER', 'PAID_DOCTOR', 'SUB_CARETAKER'];

export type CircleInvitation = {
  id: string;
  email: string;
  phone?: string | null;
  role: InviteRole;
  status: 'PENDING' | 'ACCEPTED' | 'EXPIRED' | 'REVOKED';
  expiresAt: string;
  createdAt?: string;
};

export type CreatedInvitation = {
  invitation: CircleInvitation;
  token: string;
  expiresAt: string;
  /** True when the server also emailed the invite link (older servers leave it out). */
  emailSent?: boolean;
};

/** POST /api/care-circles/:id/invitations — the raw token is returned only here, so share it right away. */
export function createInvitation(circleId: string, input: ({ email: string } | { phone: string }) & { role: InviteRole }) {
  return apiRequest<CreatedInvitation>(`/api/care-circles/${circleId}/invitations`, { method: 'POST', body: input });
}

/** GET /api/care-circles/:id/invitations */
export function listInvitations(circleId: string) {
  return apiRequest<CircleInvitation[]>(`/api/care-circles/${circleId}/invitations`);
}

/** DELETE /api/care-circles/:id/invitations/:invitationId — cancel a pending invite. */
export function revokeInvitation(circleId: string, invitationId: string) {
  return apiRequest<unknown>(`/api/care-circles/${circleId}/invitations/${invitationId}`, { method: 'DELETE' });
}
