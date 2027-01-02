import { apiRequest } from './client';

/** LEFT: was in the call. BUSY: was in another one. */
export type CallPersonState = 'RINGING' | 'JOINED' | 'DECLINED' | 'MISSED' | 'BUSY' | 'LEFT';
export type CallPerson = {
  id: string | null;
  name: string | null;
  profilePhoto: string | null;
  state: CallPersonState;
  /** Their phone said that it rings. */
  ringing: boolean;
};
export type Call = {
  id: string;
  circleId: string;
  video: boolean;
  /** A call with the whole care group. */
  everyone: boolean;
  startedBy: { id: string | null; name: string | null };
  people: CallPerson[];
  createdAt: string;
  answeredAt: string | null;
  endedAt: string | null;
  ringSeconds: number;
};
/** `slip`: lets this phone ring and decline without a login. */
export type OpenCall = Call & { slip: string };
/** Ticket for the place where sound and picture go through (LiveKit). */
export type CallRoom = { url: string; token: string };
type Joined = { call: Call; room: CallRoom };

const base = (circleId: string) => `/api/care-circles/${circleId}/calls`;
/** Nobody waits longer than this for a call to start. */
const timeoutMs = 15_000;

/** POST .../calls: `chatWith` is "all" or a user id. When the same call is already going on, this comes into it. */
export const startCall = (circleId: string, chatWith: string, video: boolean) =>
  apiRequest<Joined>(base(circleId), { method: 'POST', body: { with: chatWith, video }, timeoutMs });

/** Also to come back, or to join a group call later. */
export const answerCall = (circleId: string, callId: string) => apiRequest<Joined>(`${base(circleId)}/${callId}/answer`, { method: 'POST', body: {}, timeoutMs });
export const leaveCall = (circleId: string, callId: string) => apiRequest<{ call: Call }>(`${base(circleId)}/${callId}/leave`, { method: 'POST', body: {}, timeoutMs });
/** I do not take this call. */
export const declineCall = (circleId: string, callId: string) => apiRequest<{ call: Call }>(`${base(circleId)}/${callId}/decline`, { method: 'POST', body: {}, timeoutMs });
/** Every 20 seconds while in the call, or the server thinks this phone is gone. */
export const stillInCall = (circleId: string, callId: string) => apiRequest<{ call: Call }>(`${base(circleId)}/${callId}/alive`, { method: 'POST', body: {}, timeoutMs });
export const getCall = (circleId: string, callId: string) => apiRequest<{ call: Call }>(`${base(circleId)}/${callId}`, { timeoutMs });

/** Calls that are over, newest first, 30 at a time. */
export const listCalls = (circleId: string, before?: string) => apiRequest<{ calls: Call[]; hasMore: boolean }>(base(circleId), { query: { before } });
/** Going on now: those that ring for me, and the group call I can join. */
export const listOpenCalls = (circleId: string) => apiRequest<{ calls: OpenCall[] }>(`${base(circleId)}/open`);
