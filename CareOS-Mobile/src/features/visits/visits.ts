import type { TFunction } from 'i18next';

import type { CarryKey, DoctorVisit, VisitPlan, VisitRequestStatus } from '@/api/visits.api';
import type { PillTone } from '@/components/ui/Extras';
import type { IconName } from '@/components/ui/Icon';
import { dayLabel, fullDate } from '@/utils/date-labels';
import { addDays, daysFromToday, formatClock } from '@/utils/time';

/** Doctor visits: sorting, what Home shows, and the words for sharing. */

export const CARRY_ICONS: Record<CarryKey, IconName> = {
  PRESCRIPTIONS: 'prescription',
  REPORTS: 'labReport',
  MEDICINES: 'medicine',
  READINGS: 'trend',
  ID_CARD: 'idCard',
  INSURANCE: 'insurance',
  MONEY: 'shoppingBag',
};
/** What doctors nearly always ask for. */
export const USUAL_CARRY: CarryKey[] = ['PRESCRIPTIONS', 'REPORTS', 'MEDICINES'];
/** Home shows a visit this many days before, and asks how it went for as long after. */
const HOME_DAYS = 3;

export const personId = (p?: { id?: string; _id?: string } | null) => p?.id ?? p?._id ?? null;

const order = (v: DoctorVisit) => `${v.date} ${v.time ?? '24:00'}`;

/** Still to come (nearest first; a visit not marked as done stays here), then the others, newest first. */
export function splitVisits(visits: DoctorVisit[]) {
  const coming = visits.filter((v) => v.status === 'PLANNED').sort((a, b) => order(a).localeCompare(order(b)));
  const past = visits.filter((v) => v.status !== 'PLANNED').sort((a, b) => order(b).localeCompare(order(a)));
  return { coming, past };
}

/** The visit to show on Home: the next one when it is close, else one that just was and has no result yet. */
export function homeVisit(visits?: DoctorVisit[], now = new Date()): DoctorVisit | null {
  const near = splitVisits(visits ?? [])
    .coming.map((visit) => ({ visit, days: daysFromToday(visit.date, now) }))
    .filter((x) => Math.abs(x.days) <= HOME_DAYS);
  return (near.find((x) => x.days >= 0) ?? near.at(-1))?.visit ?? null;
}

/** Visit requests waiting for this doctor, nearest first. */
export function requestsFor(visits: DoctorVisit[] | undefined, me: string | null | undefined) {
  if (!me) return [];
  return (visits ?? [])
    .filter((v) => v.status === 'PLANNED' && v.request?.status === 'PENDING' && personId(v.doctor) === me)
    .sort((a, b) => order(a).localeCompare(order(b)));
}

/** This person is the visit's doctor and it can still be answered. */
export const canAnswer = (v: DoctorVisit, me: string | null | undefined) => !!me && v.status === 'PLANNED' && personId(v.doctor) === me;

export const REQUEST_LOOK: Record<VisitRequestStatus, { tone: PillTone; icon: IconName }> = {
  PENDING: { tone: 'warning', icon: 'time' },
  ACCEPTED: { tone: 'success', icon: 'check' },
  RESCHEDULED: { tone: 'primary', icon: 'appointment' },
  CANCELLED: { tone: 'danger', icon: 'cancel' },
};

/** The doctor's answer to show, or null when no doctor in CareOS is linked. */
export function requestState(v: DoctorVisit): VisitRequestStatus | null {
  return v.doctor && v.request?.status ? v.request.status : null;
}

/** "Tomorrow, 11:00 AM" / "Wed, 17 Dec" */
export function visitWhen(t: TFunction, { date, time }: Pick<DoctorVisit, 'date' | 'time'>) {
  return [dayLabel(t, date), formatClock(time)].filter(Boolean).join(', ');
}

export function carryLabel(t: TFunction, item: { key?: CarryKey | null; text?: string | null }) {
  return item.key ? t(`visits.carry.${item.key}`) : (item.text ?? '');
}

/** For whoever goes along and does not use CareOS. */
export function visitText(t: TFunction, visit: DoctorVisit, patientName: string) {
  const line = (label: string, value?: string | null) => (value ? `${label}: ${value}` : null);
  const list = (title: string, items: string[]) => (items.length ? ['', `${title}:`, ...items.map((x) => `• ${x}`)] : []);
  return [
    t('visits.shareTitle', { name: patientName }),
    line(t('visits.doctor'), visit.doctorName),
    line(t('visits.when'), [fullDate(t, visit.date), formatClock(visit.time)].filter(Boolean).join(', ')),
    line(t('visits.place'), visit.place),
    line(t('visits.phone'), visit.phone),
    line(t('visits.reason'), visit.reason),
    ...list(t('visits.carryTitle'), visit.carry.map((c) => carryLabel(t, c))),
    ...list(t('visits.questionsTitle'), visit.questions.map((q) => q.text)),
    ...(visit.doctorSaid ? ['', `${t('visits.doctorSaid')}:`, visit.doctorSaid] : []),
  ]
    .filter((x) => x !== null)
    .join('\n');
}

export const emptyPlan = (): VisitPlan => ({
  doctor: null,
  doctorName: '',
  place: null,
  phone: null,
  date: addDays(1),
  time: null,
  reason: null,
  companion: null,
  carry: USUAL_CARRY.map((key) => ({ key })),
  questions: [],
});

/** For changing a visit. */
export const planOf = (v: DoctorVisit): VisitPlan => ({
  doctor: personId(v.doctor),
  doctorName: v.doctorName,
  place: v.place ?? null,
  phone: v.phone ?? null,
  date: v.date,
  time: v.time ?? null,
  reason: v.reason ?? null,
  companion: personId(v.companion),
  carry: v.carry.map(({ _id, key, text, done }) => ({ _id, key, text, done })),
  questions: v.questions.map(({ _id, text, done }) => ({ _id, text, done })),
});

/** The next visit to the same doctor: same things to carry, and the questions nobody asked last time. */
export const nextPlanOf = (v: DoctorVisit): VisitPlan => ({
  ...emptyPlan(),
  doctor: personId(v.doctor),
  doctorName: v.doctorName,
  place: v.place ?? null,
  phone: v.phone ?? null,
  date: addDays(30),
  carry: v.carry.map(({ key, text }) => ({ key, text })),
  questions: v.questions.filter((q) => !q.done).map(({ text }) => ({ text })),
});
