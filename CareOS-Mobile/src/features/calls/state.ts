import type { ParseKeys } from 'i18next';

import type { Call, CallPerson } from '@/api/calls.api';

/** The rules of a call, without the phone or the internet (calls.test.ts). */

/**
 * starting: nothing sent yet. calling: it rings at the other side. connecting: answered, sound is on its way.
 * talking: somebody else is there. ended: over; the page shows why for a moment.
 */
export type Phase = 'starting' | 'calling' | 'connecting' | 'talking' | 'ended';
export type EndReason = 'over' | 'declined' | 'noAnswer' | 'busy' | 'elsewhere' | 'lost' | 'noMicrophone' | 'needsApp' | 'error';

export const others = (call: Call, myId: string | undefined) => call.people.filter((p) => p.id !== myId);

/** Why a call that the server has closed is over, for this person. */
export function whyEnded(call: Call, myId: string | undefined): EndReason {
  if (call.answeredAt) return 'over';
  const states = others(call, myId).map((p) => p.state);
  if (call.startedBy.id !== myId) return 'over';
  if (states.includes('DECLINED') && !states.includes('MISSED')) return 'declined';
  if (states.length && states.every((s) => s === 'BUSY')) return 'busy';
  return 'noAnswer';
}

/** The words below the name. */
export function statusKey(phase: Phase, call: Call | null, reason: EndReason | null, reconnecting: boolean): ParseKeys {
  if (phase === 'ended') return `calls.ended.${reason ?? 'over'}`;
  if (reconnecting) return 'calls.reconnecting';
  if (phase === 'calling') return call?.people.some((p) => p.ringing) ? 'calls.ringing' : 'calls.calling';
  return phase === 'talking' ? 'calls.talking' : 'calls.connecting';
}

/** "4:07", "1:02:30" */
export function clock(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const [h, m, s] = [Math.floor(total / 3600), Math.floor((total % 3600) / 60), total % 60];
  const two = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${two(m)}:${two(s)}` : `${m}:${two(s)}`;
}

/** Seconds of a finished call; null when nobody answered. */
export const lengthOf = (call: Call) => (call.answeredAt && call.endedAt ? new Date(call.endedAt).getTime() - new Date(call.answeredAt).getTime() : null);

export type HistoryKind = 'missed' | 'incoming' | 'outgoing';
export function historyKind(call: Call, myId: string | undefined): HistoryKind {
  if (call.startedBy.id === myId) return 'outgoing';
  const mine = call.people.find((p) => p.id === myId)?.state;
  return mine === 'MISSED' || mine === 'BUSY' ? 'missed' : 'incoming';
}

/** Whom "call again" calls: everyone, or the other person. Null when they deleted their account. */
export const callAgainWith = (call: Call, myId: string | undefined) => (call.everyone ? 'all' : (others(call, myId)[0]?.id ?? null));

/** Those who are not in the call, with what they did. Only shown in a group call. */
export const notHere = (call: Call | null, hereIds: string[]): CallPerson[] => call?.people.filter((p) => p.id && !hereIds.includes(p.id) && p.state !== 'JOINED') ?? [];

/** Speaker for video; at the ear for voice. What is plugged in or connected comes first. */
export function defaultOutput(outputs: string[], video: boolean) {
  const order = ['bluetooth', 'headset', video ? 'speaker' : 'earpiece', 'speaker'];
  return order.find((o) => outputs.includes(o)) ?? null;
}

/** Tiles side by side: 1 fills the page, 2 stand on top of each other, then two in a row. */
export const columns = (tiles: number) => (tiles <= 2 ? 1 : 2);

/** The others stay on the page with a button, e.g. "Call again". */
export const closesByItself = (reason: EndReason) => reason === 'over' || reason === 'elsewhere' || reason === 'declined';
export const canCallAgain = (reason: EndReason) => reason === 'noAnswer' || reason === 'busy' || reason === 'lost' || reason === 'error';
