import type { CheckIn, CheckIns, Feeling } from '@/api/checkin.api';
import type { ColorName } from '@/constants/theme';
import type { IconName } from '@/components/ui';
import type { OutboxEntry } from '@/features/outbox/store';

export const FEELING_ICON: Record<Feeling, IconName> = {
  OK: 'thumbUp',
  UNWELL: 'sick',
  CALL_ME: 'call',
  COME: 'home',
  NEED_THINGS: 'shoppingBag',
};

const inIndia = (moment: number) => new Date(moment + 330 * 60_000).toISOString();
/** The patient's day and time are Indian ones, also for children abroad. */
export const indiaDate = (moment = Date.now()) => inIndia(moment).slice(0, 10);
const indiaClock = (moment: number) => inIndia(moment).slice(11, 16);

/** The list with what is still on this phone. */
export function withCheckIns(data: CheckIns, entries: OutboxEntry[]): CheckIns {
  const saved = new Set(data.entries.map((e) => e.id));
  const mine = entries.flatMap((e): CheckIn[] =>
    e.kind !== 'checkin' || e.state === 'failed' || saved.has(e.id)
      ? []
      : [{ id: e.id, feeling: e.body.feeling, at: e.at, date: indiaDate(Date.parse(e.at)), waiting: e.state === 'waiting' }],
  );
  if (!mine.length) return data;
  return { ...data, entries: [...mine, ...data.entries].sort((a, b) => Date.parse(b.at) - Date.parse(a.at)) };
}

/** What the patient said last, today. */
export const latestToday = (data: CheckIns | undefined, now = Date.now()) => data?.entries.find((e) => e.date === indiaDate(now));

export type Status = { kind: 'said'; entry: CheckIn } | { kind: 'late' | 'none' };

/** For the family. Null: nothing to show, because the patient does not use it (yet) or the alert is off. */
export function familyStatus(data: CheckIns | undefined, now = Date.now()): Status | null {
  if (!data?.hasPatient) return null;
  const entry = latestToday(data, now);
  if (entry) return { kind: 'said', entry };
  if (!data.plan.on) return null;
  return { kind: indiaClock(now) >= data.plan.time ? 'late' : 'none' };
}

type Tone = { fg: ColorName; bg: ColorName; border: ColorName };
const TONES = {
  good: { fg: 'onSuccessSoft', bg: 'successSoft', border: 'successBorder' },
  ask: { fg: 'onWarningSoft', bg: 'warningSoft', border: 'warningBorder' },
  bad: { fg: 'onDangerSoft', bg: 'dangerSoft', border: 'dangerBorder' },
  quiet: { fg: 'textSecondary', bg: 'surface', border: 'border' },
} as const satisfies Record<string, Tone>;

/** Green = OK, orange = asks for something, red = not well or nothing heard. */
export function statusTone(status: Status): Tone {
  if (status.kind !== 'said') return TONES[status.kind === 'late' ? 'bad' : 'quiet'];
  return TONES[status.entry.feeling === 'OK' ? 'good' : status.entry.feeling === 'UNWELL' ? 'bad' : 'ask'];
}
