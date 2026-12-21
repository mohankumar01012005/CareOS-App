import type { TFunction } from 'i18next';

import { daysFromToday, formatTimeOfDay, localDateString, toLocalDate } from './time';

type Month = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | '11';
type Weekday = '0' | '1' | '2' | '3' | '4' | '5' | '6';

/** "12 Dec" — month names come from the translation files (Hermes on Android has patchy Intl). */
export function shortDate(t: TFunction, value: string | Date) {
  const d = typeof value === 'string' ? toLocalDate(value) : value;
  return `${d.getDate()} ${t(`dates.months.${String(d.getMonth()) as Month}`)}`;
}

export function monthName(t: TFunction, month: number) {
  return t(`dates.months.${String(month) as Month}`);
}

/** The days of one month as squares of a calendar, Sunday first: null before the 1st. */
export function monthDays(year: number, month: number): (string | null)[] {
  const days = new Date(year, month + 1, 0).getDate();
  return [
    ...Array.from({ length: new Date(year, month, 1).getDay() }, () => null),
    ...Array.from({ length: days }, (_, i) => localDateString(new Date(year, month, i + 1))),
  ];
}

/** Single-letter weekday for charts: "M", "T"… */
export function weekdayLetter(t: TFunction, value: string | Date) {
  const d = typeof value === 'string' ? toLocalDate(value) : value;
  return t(`dates.weekdayLetter.${String(d.getDay()) as Weekday}`);
}

/** "Today", "Tomorrow", "Yesterday" or "Wed, 17 Dec". */
export function dayLabel(t: TFunction, value: string | Date) {
  const diff = daysFromToday(value);
  if (diff === 0) return t('dates.today');
  if (diff === 1) return t('dates.tomorrow');
  if (diff === -1) return t('dates.yesterday');
  const d = typeof value === 'string' ? toLocalDate(value) : value;
  return `${t(`dates.weekday.${String(d.getDay()) as Weekday}`)}, ${shortDate(t, d)}`;
}

/** "Today, 8:05 AM" / "12 Dec, 9:10 PM" */
export function dayTime(t: TFunction, iso?: string | null) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const diff = daysFromToday(d);
  const day = diff === 0 ? t('dates.today') : diff === -1 ? t('dates.yesterday') : shortDate(t, d);
  return `${day}, ${formatTimeOfDay(iso)}`;
}

/** "27 Dec 2026" — for documents, where the year matters. */
export function fullDate(t: TFunction, value: string | Date) {
  const d = typeof value === 'string' ? toLocalDate(value) : value;
  return `${shortDate(t, d)} ${d.getFullYear()}`;
}
