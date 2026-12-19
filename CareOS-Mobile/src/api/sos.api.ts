import { apiRequest } from './client';

export type SosLocation = { latitude: number; longitude: number; accuracy?: number | null };

type Person = { id?: string; _id?: string; name?: string; phone?: string | null } | null;

export type SosAlert = {
  id: string;
  careCircle: string;
  /** Null when that account was deleted. */
  sentBy: Person;
  location: (SosLocation & { at: string }) | null;
  /** People who said "I am coming". */
  helpers: { user: Person; at: string }[];
  resolvedAt: string | null;
  resolvedBy: Person;
  createdAt: string;
};

const base = (circleId: string) => `/api/care-circles/${circleId}/sos`;

/** POST — ask for help. Sending again while it is open keeps the same alert (and rings again after a minute). */
export async function sendSos(circleId: string, location: SosLocation | null) {
  const data = await apiRequest<{ sos: SosAlert }>(base(circleId), { method: 'POST', body: { location }, timeoutMs: 10_000 });
  return data.sos;
}

/** PATCH — the location is often found a moment after the alert was sent. */
export async function sendSosLocation(circleId: string, id: string, location: SosLocation) {
  return (await apiRequest<{ sos: SosAlert }>(`${base(circleId)}/${id}/location`, { method: 'PATCH', body: { location } })).sos;
}

/** GET — open alerts of this family, newest first. Older servers do not know this address. */
export async function listOpenSos(circleId: string) {
  return (await apiRequest<{ alerts: SosAlert[] }>(base(circleId))).alerts;
}

export async function getSos(circleId: string, id: string) {
  return (await apiRequest<{ sos: SosAlert }>(`${base(circleId)}/${id}`)).sos;
}

/** POST — "I am coming" or "It is over". */
export async function answerSos(circleId: string, id: string, answer: 'helping' | 'resolve') {
  return (await apiRequest<{ sos: SosAlert }>(`${base(circleId)}/${id}/${answer}`, { method: 'POST' })).sos;
}
