import { apiRequest } from './client';

/** The patient's emergency QR card (`/api/care-circles/:circleId/emergency-card`). Everybody sees it, only the patient changes it. */

/** What somebody sees after scanning the code. */
export type EmergencyInfo = {
  name: string;
  photo: string | null;
  age: number | null;
  gender: string | null;
  bloodGroup: string | null;
  allergies: string[];
  conditions: string[];
  /** The emergency contact first, then the family. */
  contacts: { name: string | null; relationship: string | null; role: string | null; phone: string }[];
  medicines: { name: string; dosage: string; frequency: string; slots: string[] }[];
  /** Papers marked "Show in Emergency". */
  documents: { id: string; title: string; category: string; issuedDate: string | null }[];
};

export type EmergencyCard = {
  /** Null until the patient makes one. `url` is what the code contains. */
  card: { url: string; createdAt: string; lastOpenedAt: string | null } | null;
  /** Null for everybody but the patient while there is no card. */
  info: EmergencyInfo | null;
};

const base = (circleId: string) => `/api/care-circles/${circleId}/emergency-card`;

export const getEmergencyCard = (circleId: string) => apiRequest<EmergencyCard>(base(circleId));
export const makeEmergencyCard = (circleId: string) => apiRequest<EmergencyCard>(base(circleId), { method: 'POST' });
/** The old code stops working. */
export const renewEmergencyCard = (circleId: string) => apiRequest<EmergencyCard>(`${base(circleId)}/new`, { method: 'POST' });
export const turnOffEmergencyCard = (circleId: string) => apiRequest<EmergencyCard>(base(circleId), { method: 'DELETE' });
