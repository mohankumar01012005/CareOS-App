import type { Baseline, VitalReading } from '@/api/health.api';
import type { Note, NoteCategory, NoteFile, NoteUrgency } from '@/api/notes.api';
import type { CareTask, PersonRef, ScheduleItem, TodaySchedule, TodayTasks, VitalType } from '@/api/today.api';
import { classify, isVitalTab } from '@/features/health/labels';

import type { OutboxEntry } from './store';

/**
 * Show entries that are still on this phone as if they were already saved, so nobody gives a
 * medicine twice or writes the same note again. Entries the server refused are not shown.
 */

type Me = { id: string; name?: string } | null | undefined;
type Entry<K extends OutboxEntry['kind']> = Extract<OutboxEntry, { kind: K }>;

const only = <K extends OutboxEntry['kind']>(entries: OutboxEntry[], kind: K) =>
  entries.filter((e): e is Entry<K> => e.kind === kind && e.state !== 'failed');
const person = (me: Me): PersonRef => (me ? { id: me.id, name: me.name } : null);

export function withDoses(schedule: TodaySchedule, entries: OutboxEntry[], me: Me): TodaySchedule {
  const doses = only(entries, 'dose').filter((e) => e.body.scheduledDate === schedule.date);
  if (!doses.length) return schedule;
  const summary = { ...schedule.summary };

  const apply = (item: ScheduleItem, e: Entry<'dose'>): ScheduleItem => {
    const { status, skipReason, doseLogId } = e.body;
    // Already on the server; only "Give now" may change it.
    if (item.logStatus === 'TAKEN' || (item.isLogged && !doseLogId)) return item;
    if (item.logStatus === 'SKIPPED') summary.totalSkippedCount--;
    else if (!item.isLogged) summary.pendingCount--;
    if (status === 'TAKEN') summary.totalCompletedCount++;
    else summary.totalSkippedCount++;
    return {
      ...item,
      isLogged: true,
      logStatus: status,
      doseLog: {
        id: doseLogId ?? e.id,
        slot: e.body.slot,
        scheduledDate: e.body.scheduledDate,
        status,
        administeredBy: person(me),
        administeredAt: e.at,
        skipReason,
      },
    };
  };

  const timeline = { ...schedule.timeline };
  for (const e of doses) {
    const slot = timeline[e.body.slot];
    if (!slot) continue;
    timeline[e.body.slot] = {
      ...slot,
      items: slot.items.map((i) => (i.medicationId === e.body.medicationId ? apply(i, e) : i)),
    };
  }
  return { ...schedule, timeline, summary };
}

/** The newest waiting "done / not done" for this task, if any. */
export function withTaskStatus<T extends CareTask>(task: T, entries: OutboxEntry[], me: Me): T {
  const last = only(entries, 'taskStatus').findLast((e) => e.body.taskId === task.id);
  if (!last || last.body.status === task.status) return task;
  const done = last.body.status === 'COMPLETED';
  return { ...task, status: last.body.status, completedBy: done ? person(me) : null, completedAt: done ? last.at : null };
}

export function withTodayTasks(today: TodayTasks, entries: OutboxEntry[], me: Me): TodayTasks {
  if (!only(entries, 'taskStatus').length) return today;
  const summary = { ...today.summary };
  const timeline = { ...today.timeline };
  for (const slot of Object.keys(timeline) as (keyof typeof timeline)[]) {
    const items = timeline[slot].items.map((task) => {
      const shown = withTaskStatus(task, entries, me);
      const change = Number(shown.status === 'COMPLETED') - Number(task.status === 'COMPLETED');
      summary.completedCount += change;
      summary.pendingCount -= change;
      return shown;
    });
    timeline[slot] = { ...timeline[slot], items };
  }
  return { ...today, timeline, summary };
}

export function withNotes(
  feed: { notes: Note[]; total: number },
  entries: OutboxEntry[],
  filters: { category?: NoteCategory; urgency?: NoteUrgency },
  me: Me,
) {
  const saved = new Set(feed.notes.map((n) => n.id));
  const mine = only(entries, 'note')
    .filter(
      ({ id, body }) =>
        !saved.has(id) &&
        (!filters.category || body.category === filters.category) &&
        (!filters.urgency || body.urgency === filters.urgency),
    )
    .map(({ id, at, body, state }): Note => ({ ...body, id, createdAt: at, author: person(me), waiting: state !== 'sent' }))
    .reverse();
  const files = only(entries, 'noteFile');
  if (!mine.length && !files.length) return feed;
  return { notes: [...mine, ...feed.notes].map((n) => withFiles(n, files)), total: feed.total + mine.length };
}

/** Photos and voice messages of this note that are still being sent. */
function withFiles(note: Note, entries: Entry<'noteFile'>[]): Note {
  const saved = new Set((note.files ?? []).map((f) => f.id));
  const mine = entries
    .filter((e) => e.body.noteId === note.id && !saved.has(e.id))
    .map(({ id, body }): NoteFile => ({ id, kind: body.kind, mimeType: body.mimeType, durationSeconds: body.durationSeconds, localName: body.fileName }));
  return mine.length ? { ...note, files: [...(note.files ?? []), ...mine] } : note;
}

export function withReadings(
  readings: VitalReading[],
  entries: OutboxEntry[],
  type: VitalType,
  me: Me,
  baseline?: Baseline,
): VitalReading[] {
  const saved = new Set(readings.map((r) => r.id));
  const mine = only(entries, 'vital')
    .filter((e) => e.body.vitalType === type && !saved.has(e.id))
    .map(({ id, at, body }): VitalReading => {
      const { level, direction } = isVitalTab(type) ? classify(type, body.measurements, baseline) : { level: 'none', direction: null };
      return {
        id,
        vitalType: type,
        recordedAt: at,
        measurements: body.measurements,
        isAbnormal: level === 'warning' || level === 'critical',
        alertSeverity: level === 'critical' ? 'CRITICAL' : level === 'warning' ? 'WARNING' : 'NORMAL',
        abnormalReasons: direction ? [direction.toUpperCase()] : [],
        recordedBy: person(me),
      };
    })
    .reverse();
  return mine.length ? [...mine, ...readings] : readings;
}
