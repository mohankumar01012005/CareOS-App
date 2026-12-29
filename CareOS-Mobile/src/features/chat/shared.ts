import type { TFunction } from 'i18next';
import type { Href } from 'expo-router';

import type { SharedItem, SharedKind } from '@/api/chat.api';
import type { CareDocument } from '@/api/documents.api';
import type { VitalReading } from '@/api/health.api';
import type { Note } from '@/api/notes.api';
import type { CareTask, Medication } from '@/api/today.api';
import type { DoctorVisit } from '@/api/visits.api';
import type { PillTone } from '@/components/ui/Extras';
import type { IconName } from '@/components/ui/Icon';
import { directionFromReasons, formatReading, severityStyle, UNITS } from '@/features/health/labels';
import { doseAmount, foodLabel } from '@/features/medicines/labels';
import { medicineLabel } from '@/features/medicines/shopping';
import { URGENCY_STYLE, vitalsLine } from '@/features/notes/labels';
import { taskWhen } from '@/features/tasks/labels';
import { visitWhen } from '@/features/visits/visits';
import { dayTime } from '@/utils/date-labels';
import { formatClock } from '@/utils/time';

/** Medicines, tasks, notes, doctor visits, documents and readings in the chat: what their card says, and which page it opens. */

export const SHARED_ICONS: Record<SharedKind, IconName> = { MEDICINE: 'medicine', TASK: 'tasks', NOTE: 'notes', VISIT: 'appointment', DOCUMENT: 'documents', READING: 'health' };

/** What the + in a chat offers. */
export const PICK_KINDS = ['MEDICINE', 'TASK', 'NOTE', 'VISIT'] as const satisfies readonly SharedKind[];
export type PickKind = (typeof PICK_KINDS)[number];

export const shareMedicine = (med: Medication): SharedItem => ({ kind: 'MEDICINE', id: med.id ?? med._id ?? null, item: med });
export const shareTask = (task: CareTask): SharedItem => ({ kind: 'TASK', id: task.id, item: task });
export const shareNote = (note: Note): SharedItem => ({ kind: 'NOTE', id: note.id, item: note });
export const shareVisit = (visit: DoctorVisit): SharedItem => ({ kind: 'VISIT', id: visit.id, item: visit });

export const shareDocument = (doc: CareDocument): SharedItem => ({ kind: 'DOCUMENT', id: doc.id, item: doc });
export const shareReading = (reading: VitalReading): SharedItem => ({ kind: 'READING', id: reading.id, item: reading });

export type CardText = { title: string; lines: string[]; state?: { label: string; tone: PillTone; icon?: IconName } };

/** What the card shows, in the language of whoever reads it. Null when it was deleted. */
export function cardText(t: TFunction, shared: SharedItem): CardText | null {
  if (!shared.item) return null;
  const lines = (...all: (string | null | undefined)[]) => all.filter((x): x is string => !!x);
  switch (shared.kind) {
    case 'MEDICINE': {
      const { form, foodTiming, status, schedule } = shared.item;
      const times = (schedule ?? []).map((s) => {
        const when = s.slot === 'as_needed' ? t('slots.as_needed') : (formatClock(s.time) ?? t(`slots.${s.slot}`));
        return `${when}: ${doseAmount(t, form, s.doseQuantity)}`;
      });
      return {
        title: medicineLabel(shared.item),
        lines: lines(...times, foodLabel(t, foodTiming)),
        state: status === 'ACTIVE' ? undefined : { label: t(`medDetail.status.${status === 'PAUSED' ? 'PAUSED' : 'DISCONTINUED'}`), tone: 'muted' },
      };
    }
    case 'TASK':
      return {
        title: shared.item.title,
        lines: lines(taskWhen(t, shared.item, true)),
        state: shared.item.status === 'COMPLETED' ? { label: t('tasks.doneLabel'), tone: 'success' } : undefined,
      };
    case 'NOTE': {
      const { category, content, vitalsSnapshot, urgency } = shared.item;
      return {
        title: t(`notes.categories.${category}`),
        lines: lines(content, vitalsLine(t, vitalsSnapshot)),
        state: urgency === 'URGENT' ? { ...URGENCY_STYLE.URGENT, label: t('notes.urgency.URGENT') } : undefined,
      };
    }
    case 'VISIT': {
      const { doctorName, place, status } = shared.item;
      return {
        title: doctorName,
        lines: lines(visitWhen(t, shared.item), place),
        state: status === 'PLANNED' ? undefined : { label: t(`visits.status.${status}`), tone: status === 'DONE' ? 'success' : 'muted' },
      };
    }
    case 'DOCUMENT':
      return { title: shared.item.title, lines: [t(`docs.category.${shared.item.category}`)] };
    case 'READING': {
      const { vitalType, measurements, recordedAt, alertSeverity, abnormalReasons } = shared.item;
      const { key, tone, icon } = severityStyle(alertSeverity, directionFromReasons(abnormalReasons));
      return {
        title: t(`vitals.${vitalType}`),
        lines: lines([formatReading(vitalType, measurements), UNITS[vitalType]].filter(Boolean).join(' '), dayTime(t, recordedAt)),
        state: { label: t(`health.status.${key}`), tone, icon },
      };
    }
  }
}

/**
 * "Medicine: Metformin 500mg". Also sent as the text of the message, so without anything that can change later: no
 * dose, time or number, and of a document only its type, because it can be made private.
 */
export function sharedLabel(t: TFunction, shared: SharedItem) {
  const text = cardText(t, shared);
  const what = shared.kind === 'DOCUMENT' ? text?.lines[0] : text?.title;
  return `${t(`chat.share.kinds.${shared.kind}`)}: ${what ?? t('chat.share.gone')}`;
}

export function sharedPage({ kind, id, item }: SharedItem): Href | null {
  if (!id || !item) return null;
  if (kind === 'DOCUMENT') return { pathname: '/documents/[id]', params: { id } };
  if (kind === 'READING') return { pathname: '/health/reading/[id]', params: { id } };
  if (kind === 'MEDICINE') return { pathname: '/medicine/[id]', params: { id } };
  if (kind === 'TASK') return { pathname: '/task/[id]', params: { id } };
  if (kind === 'NOTE') return { pathname: '/note/[id]', params: { id } };
  return { pathname: '/visit/[id]', params: { id } };
}
