import type { Role } from '@/constants/roles';

import type { User } from './auth.api';
import { apiRequest } from './client';
import type { Changes } from '@/features/live/changes';

export type Gender = 'male' | 'female' | 'other' | 'prefer_not_to_say';
export type BloodGroup = 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-' | 'unknown';

export type CareRecipient = {
  id?: string;
  _id?: string;
  fullName: string;
  dateOfBirth?: string | null;
  gender?: Gender | null;
  bloodGroup?: BloodGroup | null;
  knownConditions?: string[];
  allergies?: string[];
  profilePhoto?: string | null;
  emergencyContact?: { name?: string; relationship?: string; phone?: string } | null;
};

export const WITH_MODES = ['TODAY', 'ALWAYS', 'OFF'] as const;
export type WithMode = (typeof WITH_MODES)[number];
/** Is this person with the patient? Then they mark the daily routine. `until`: end of "today only". */
export type WithPatient = { can: boolean; mode: WithMode; until: string | null; asked: boolean };

/** One entry of GET /api/care-circles — a circle plus *my* role in it. */
export type CircleSummary = {
  id: string;
  name: string;
  status: 'ACTIVE' | 'ARCHIVED';
  role: Role;
  /** My own membership. */
  memberId?: string;
  withPatient?: WithPatient;
  membershipStatus: 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';
  joinedAt?: string;
  createdAt?: string;
  careRecipient: CareRecipient | null;
};

export type CircleMember = {
  id: string;
  role: Role;
  withPatient?: WithPatient;
  membershipStatus: string;
  joinedAt?: string;
  user: User | null;
};

export type CircleDetail = {
  careCircle: { id: string; name: string; status: string; careRecipient: CareRecipient | null; editVersion?: number };
  currentUserRole: Role;
  members: CircleMember[];
};

export type CreateCircleInput = {
  name: string;
  recipient: {
    fullName: string;
    dateOfBirth?: string;
    gender?: Gender;
    bloodGroup?: BloodGroup;
    knownConditions?: string[];
    emergencyContact?: { name?: string; relationship?: string; phone?: string };
  };
};

export type CreateCircleResult = {
  careCircle: { id: string; name: string };
  careRecipient: CareRecipient;
  membership: { role: Role };
};

/** GET /api/care-circles — every circle I'm an active member of. */
export function listCircles() {
  return apiRequest<CircleSummary[]>('/api/care-circles');
}

/** GET /api/care-circles/:id — circle with members. */
export function getCircle(circleId: string) {
  return apiRequest<CircleDetail>(`/api/care-circles/${circleId}`);
}

/** POST /api/care-circles — creator becomes MAIN_CARETAKER automatically. */
export function createCircle(input: CreateCircleInput) {
  return apiRequest<CreateCircleResult>('/api/care-circles', { method: 'POST', body: input });
}

/** Body of PATCH /api/care-circles/:id — only the fields sent change; null clears an optional field. */
export type UpdateCircleInput = {
  editVersion?: number;
  name?: string;
  recipient?: {
    fullName?: string;
    dateOfBirth?: string | null;
    gender?: Gender | null;
    bloodGroup?: BloodGroup | null;
    knownConditions?: string[];
    allergies?: string[];
    emergencyContact?: { name?: string | null; relationship?: string | null; phone?: string | null } | null;
  };
};

/** PATCH /api/care-circles/:id — edit patient details / emergency contact / group name (caretakers). */
export function updateCircle(circleId: string, input: UpdateCircleInput) {
  return apiRequest<{ careCircle: { id: string; name: string }; careRecipient: CareRecipient }>(
    `/api/care-circles/${circleId}`,
    { method: 'PATCH', body: input },
  );
}

/** GET /api/care-circles/:id/changes — how many times each section changed. */
export async function getChanges(circleId: string) {
  return (await apiRequest<{ changes: Changes }>(`/api/care-circles/${circleId}/changes`)).changes;
}

/** Roles the main caretaker can give an existing member (never MAIN_CARETAKER). */
export const ASSIGNABLE_ROLES: readonly Role[] = [
  'FAMILY_MEMBER',
  'PAID_CARETAKER',
  'PAID_DOCTOR',
  'SUB_CARETAKER',
  'CARE_RECEIVER',
];

/** PATCH /api/care-circles/:id/members/:memberId — change a member's role (main caretaker). */
export function updateMemberRole(circleId: string, memberId: string, role: Role) {
  return apiRequest<{ member: CircleMember }>(`/api/care-circles/${circleId}/members/${memberId}`, {
    method: 'PATCH',
    body: { role },
  });
}

/** POST …/members/:memberId/make-main — hand over: they become main caretaker, I become second caretaker. */
export function makeMainCaretaker(circleId: string, memberId: string) {
  return apiRequest<{ member: CircleMember; yourRole: Role }>(`/api/care-circles/${circleId}/members/${memberId}/make-main`, {
    method: 'POST',
  });
}

/** DELETE /api/care-circles/:id/members/:memberId — remove a member (main caretaker). */
export function removeMember(circleId: string, memberId: string) {
  return apiRequest<{ memberId: string }>(`/api/care-circles/${circleId}/members/${memberId}`, { method: 'DELETE' });
}

/** POST /api/care-circles/:id/patient-photo — the patient's photo (main caretaker or the patient). */
export async function savePatientPhoto(circleId: string, uri: string) {
  const form = new FormData();
  // React Native's FormData takes { uri, name, type } for files (sent via XHR in client.ts).
  form.append('file', { uri, name: 'photo.jpg', type: 'image/jpeg' } as unknown as Blob);
  const data = await apiRequest<{ careRecipient: CareRecipient }>(`/api/care-circles/${circleId}/patient-photo`, {
    method: 'POST',
    body: form,
    timeoutMs: 60_000,
  });
  return data.careRecipient;
}

/** DELETE /api/care-circles/:id/patient-photo */
export async function removePatientPhoto(circleId: string) {
  const data = await apiRequest<{ careRecipient: CareRecipient }>(`/api/care-circles/${circleId}/patient-photo`, { method: 'DELETE' });
  return data.careRecipient;
}
