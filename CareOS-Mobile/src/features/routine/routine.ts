import type { TFunction } from 'i18next';

import { MEALS, type Meal, type PlanTime, type RoutineDay, type RoutineEntry, type RoutineHow, type RoutineInput, type RoutinePlan } from '@/api/routine.api';
import type { IconName } from '@/components/ui/Icon';
import type { OutboxEntry } from '@/features/outbox/store';
import { localDateString } from '@/utils/time';

/** Nobody sleeps longer: then waking up was not marked. */
const LONGEST_SLEEP_MS = 16 * 3600_000;

type Mark = Pick<RoutineEntry, 'kind' | 'what'>;

export function routineIcon({ kind, what }: Mark): IconName {
  if (kind === 'MEAL') return what === 'SNACK' ? 'tea' : 'meals';
  if (kind === 'SLEEP') return what === 'END' ? 'sunny' : 'night';
  return kind === 'WATER' ? 'water' : kind === 'TOILET' ? 'toilet' : 'walk';
}

export function routineLabel(t: TFunction, { kind, what }: Mark) {
  if (kind === 'MEAL') return t(`routine.meals.${(what ?? 'SNACK') as Meal}`);
  if (kind === 'SLEEP') return t(what === 'END' ? 'routine.wokeUp' : 'routine.wentToSleep');
  return t(`routine.kinds.${kind}`);
}

export function howLabel(t: TFunction, how: RoutineHow) {
  return /^M\d/.test(how) ? t('routine.minutes', { n: how.slice(1) }) : t(`routine.how.${how as 'ALL'}`);
}

/** The meal of this time of the day, so one tap is enough. */
export function mealAt(now: Date): Meal {
  const hour = now.getHours();
  return hour < 4 ? 'SNACK' : hour >= 19 ? 'DINNER' : hour < 11 ? 'BREAKFAST' : hour < 16 ? 'LUNCH' : 'SNACK';
}

/** Dinner marked after midnight belongs to the evening before, or the next dinner would count as eaten. */
export function routineDate(what: RoutineEntry['what'], now = new Date()) {
  return localDateString(what === 'DINNER' && now.getHours() < 4 ? new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1) : now);
}

export const mealDone = (day: RoutineDay | undefined, meal: string) => day?.entries.find((e) => e.what === meal);
export const countOf = (day: RoutineDay | undefined, kind: RoutineEntry['kind']) => day?.entries.filter((e) => e.kind === kind).length ?? 0;

/** Minutes slept until a waking up of this day, and since when the patient is asleep now. */
export function sleepOf(day: RoutineDay | undefined, now: number) {
  let start: number | null = null;
  let ms = 0;
  const entries = (day?.entries ?? []).filter((e) => e.kind === 'SLEEP');
  for (const e of day?.sleepBefore ? [day.sleepBefore, ...entries] : entries) {
    const at = new Date(e.at).getTime();
    // Marked twice by two people: the first one counts.
    if (e.what === 'START') start = start !== null && at - start < LONGEST_SLEEP_MS ? start : at;
    else {
      if (start !== null && at - start < LONGEST_SLEEP_MS && e !== day?.sleepBefore) ms += Math.max(0, at - start);
      start = null;
    }
  }
  return { minutes: Math.round(ms / 60_000), since: start !== null && now - start < LONGEST_SLEEP_MS ? new Date(start) : null };
}

/** What the sleep button does now. In the morning it is "woke up", also when nobody marked the evening. */
export function sleepNext(day: RoutineDay | undefined, now: Date): 'START' | 'END' {
  if (sleepOf(day, now.getTime()).since) return 'END';
  const hour = now.getHours();
  return hour >= 4 && hour < 11 && !countOf(day, 'SLEEP') ? 'END' : 'START';
}

/** The day with what is still on this phone. */
export function withRoutine(day: RoutineDay, entries: OutboxEntry[], me: { id: string; name?: string } | null | undefined): RoutineDay {
  const saved = new Set(day.entries.map((e) => e.id));
  const mine = entries.flatMap((e): RoutineEntry[] => {
    if (e.kind !== 'routine' || e.state === 'failed' || e.body.date !== day.date || saved.has(e.id)) return [];
    return [{ ...e.body, id: e.id, how: null, at: e.at, by: me ? { id: me.id, name: me.name } : null, waiting: e.state === 'waiting' }];
  });
  if (!mine.length) return day;
  return { ...day, entries: [...day.entries, ...mine].sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime()) };
}

// ---------------------------------------------------------------------------
// Gentle reminders
// ---------------------------------------------------------------------------

export const NO_PLAN: RoutinePlan = {
  times: { BREAKFAST: null, LUNCH: null, SNACK: null, DINNER: null, WALK: null, SLEEP: null },
  waterEvery: 0,
  toiletEvery: 0,
  waterGoal: 0,
  editVersion: 0,
};
/** "Use usual times". No number of glasses: that is for the doctor and the family to say. */
export const USUAL_PLAN = {
  times: { BREAKFAST: '08:30', LUNCH: '13:00', SNACK: null, DINNER: '20:00', WALK: '17:30', SLEEP: '21:30' },
  waterEvery: 2,
  toiletEvery: 0,
};
export const planIsOff = (plan: RoutinePlan) => !plan.waterEvery && !plan.toiletEvery && Object.values(plan.times).every((time) => !time);

const DAYS_AHEAD = 7;
/** Water and toilet: only between these hours, never at night. */
const FROM_HOUR = 8;
const TO_HOUR = 20;

export type RoutineReminder = { circleId: string; patientName: string; at: Date; marks: Omit<RoutineInput, 'date'>[] };
/** `until`: with the patient "today only", so nothing rings after that. */
export type RoutineSource = { circleId: string; patientName: string; day: RoutineDay; until?: string | null };

const markOf = (key: PlanTime): Omit<RoutineInput, 'date'> =>
  key === 'WALK' ? { kind: 'WALK', what: null } : key === 'SLEEP' ? { kind: 'SLEEP', what: 'START' } : { kind: 'MEAL', what: key };

/** The next days, one reminder per moment. What is already marked today does not ring. */
export function planRoutine(sources: RoutineSource[], now = new Date(), max = 150): RoutineReminder[] {
  const byMoment = new Map<string, RoutineReminder>();
  for (const { circleId, patientName, day, until } of sources) {
    const { plan } = day;
    const today = day.date === localDateString(now) ? day : undefined;
    const add = (at: Date, mark: RoutineReminder['marks'][number]) => {
      if (at <= now || (until && at >= new Date(until))) return;
      const key = `${circleId}|${at.getTime()}`;
      const reminder = byMoment.get(key) ?? { circleId, patientName, at, marks: [] };
      reminder.marks.push(mark);
      byMoment.set(key, reminder);
    };
    const lastOf = (kind: 'WATER' | 'TOILET') => {
      const last = today?.entries.findLast((e) => e.kind === kind);
      return last ? new Date(last.at).getTime() : 0;
    };
    for (let d = 0; d < DAYS_AHEAD; d++) {
      const moment = (hour: number, minute = 0) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + d, hour, minute);
      for (const [key, time] of Object.entries(plan.times) as [PlanTime, string | null][]) {
        if (!time) continue;
        const done =
          d === 0 &&
          (key === 'WALK' ? countOf(today, 'WALK') > 0 : key === 'SLEEP' ? !!sleepOf(today, now.getTime()).since : !!mealDone(today, key));
        const [hour, minute] = time.split(':').map(Number);
        if (!done) add(moment(hour, minute), markOf(key));
      }
      for (const [kind, every] of [['WATER', plan.waterEvery], ['TOILET', plan.toiletEvery]] as const) {
        if (!every) continue;
        const enough = d === 0 && kind === 'WATER' && plan.waterGoal > 0 && countOf(today, 'WATER') >= plan.waterGoal;
        if (enough) continue;
        for (let hour = FROM_HOUR; hour <= TO_HOUR; hour += every) {
          const at = moment(hour);
          // Just had some: the next one is soon enough.
          if (d === 0 && at.getTime() - lastOf(kind) < (every * 3600_000) / 2) continue;
          add(at, { kind, what: null });
        }
      }
    }
  }
  return [...byMoment.values()].sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, max);
}

/** Every meal in the order of the day, with its entry. */
export const mealsOf = (day: RoutineDay | undefined) => MEALS.map((meal) => ({ meal, entry: mealDone(day, meal) }));
