import type { RoutineDay, RoutineEntry, RoutineKind, RoutineWhat } from '@/api/routine.api';
import type { OutboxEntry } from '@/features/outbox/store';
import { mealAt, NO_PLAN, planIsOff, planRoutine, routineDate, sleepNext, sleepOf, USUAL_PLAN, withRoutine } from '@/features/routine/routine';

const at = (hour: number, minute = 0, day = 29) => new Date(2026, 11, day, hour, minute);
const entry = (kind: RoutineKind, time: Date, what: RoutineWhat = null): RoutineEntry => ({ id: `${kind}${time.getTime()}`, kind, what, how: null, at: time.toISOString(), date: '2026-12-29', by: null });
const day = (entries: RoutineEntry[] = [], more: Partial<RoutineDay> = {}): RoutineDay => ({ date: '2026-12-29', entries, sleepBefore: null, plan: NO_PLAN, ...more });

it('one tap means the meal of this time of the day', () => {
  expect([2, 8, 13, 17, 21].map((h) => mealAt(at(h)))).toEqual(['SNACK', 'BREAKFAST', 'LUNCH', 'SNACK', 'DINNER']);
});

it('dinner marked after midnight is the one of the evening before', () => {
  expect(routineDate('DINNER', at(0, 30))).toBe('2026-12-28');
  expect(routineDate('DINNER', at(20))).toBe('2026-12-29');
  expect(routineDate(null, at(0, 30))).toBe('2026-12-29');
});

describe('sleep', () => {
  const evening = entry('SLEEP', at(22, 0, 28), 'START');
  it('counts over midnight, and adds a nap', () => {
    const entries = [entry('SLEEP', at(6, 30), 'END'), entry('SLEEP', at(14), 'START'), entry('SLEEP', at(15), 'END')];
    expect(sleepOf(day(entries, { sleepBefore: evening }), at(16).getTime())).toEqual({ minutes: 9 * 60 + 30, since: null });
  });
  it('knows who is asleep; after 16 hours waking up was forgotten', () => {
    const d = day([], { sleepBefore: evening });
    expect(sleepOf(d, at(5).getTime()).since).toEqual(at(22, 0, 28));
    expect(sleepOf(d, at(18).getTime()).since).toBeNull();
  });
  it('two people marking the evening is one sleep', () => {
    const d = day([entry('SLEEP', at(0, 5), 'START'), entry('SLEEP', at(6), 'END')], { sleepBefore: evening });
    expect(sleepOf(d, at(7).getTime()).minutes).toBe(8 * 60);
  });
  it('the button is "woke up" when asleep, and in the morning', () => {
    expect(sleepNext(day([], { sleepBefore: evening }), at(5))).toBe('END');
    expect(sleepNext(day(), at(7))).toBe('END');
    expect(sleepNext(day([entry('SLEEP', at(6), 'END')]), at(7))).toBe('START');
    expect(sleepNext(day(), at(14))).toBe('START');
  });
});

describe('gentle reminders', () => {
  const plan = (d: RoutineDay, now: Date) => planRoutine([{ circleId: 'c', patientName: 'Papa', day: d }], now);
  const today = (d: RoutineDay, now: Date) => plan(d, now).filter((r) => r.at.getDate() === 29).map((r) => `${r.at.getHours()}:${r.marks.map((m) => m.what ?? m.kind).join('+')}`);
  const usual = { ...NO_PLAN, ...USUAL_PLAN };

  it('are off until somebody turns them on', () => {
    expect(planIsOff(NO_PLAN)).toBe(true);
    expect(planIsOff(usual)).toBe(false);
    expect(plan(day(), at(6))).toEqual([]);
  });

  it('ring for what is still to come, and water only in the daytime', () => {
    expect(today(day([], { plan: usual }), at(12, 30))).toEqual(['13:LUNCH', '14:WATER', '16:WATER', '17:WALK', '18:WATER', '20:DINNER+WATER', '21:START']);
  });

  it('do not ring for what is marked, but do tomorrow', () => {
    const d = day([entry('MEAL', at(12, 40), 'LUNCH'), entry('WATER', at(13, 30)), entry('WALK', at(9))], { plan: usual });
    expect(today(d, at(12, 50))).toEqual(['16:WATER', '18:WATER', '20:DINNER+WATER', '21:START']);
    expect(plan(d, at(12, 50)).some((r) => r.at.getDate() === 30 && r.marks[0].what === 'LUNCH')).toBe(true);
  });

  it('stop when "today only" is over', () => {
    const source = { circleId: 'c', patientName: 'Papa', day: day([], { plan: usual }), until: at(4, 0, 30).toISOString() };
    expect(planRoutine([source], at(19)).map((r) => r.at.getDate())).toEqual([29, 29]);
  });

  it('stop when the glasses of the day are full', () => {
    const d = day([entry('WATER', at(8)), entry('WATER', at(9))], { plan: { ...NO_PLAN, waterEvery: 4, waterGoal: 2 } });
    expect(today(d, at(10))).toEqual([]);
  });
});

it('shows what is still on this phone, once', () => {
  const waiting = { id: 'x1', userId: 'me', circleId: 'c', at: at(9).toISOString(), kind: 'routine', state: 'waiting', body: { kind: 'WATER', what: null, date: '2026-12-29' } } as OutboxEntry;
  const shown = withRoutine(day([entry('WATER', at(10))]), [waiting], { id: 'me', name: 'Asha' });
  expect(shown.entries.map((e) => [e.id === 'x1', !!e.waiting])).toEqual([[true, true], [false, false]]);
  expect(withRoutine(shown, [waiting], null)).toBe(shown);
  expect(withRoutine(day([], { date: '2026-12-28' }), [waiting], null).entries).toEqual([]);
});
