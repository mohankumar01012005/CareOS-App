/** Today's date as YYYY-MM-DD in the phone's own time zone (the backend stores dates this way). */
export function localDateString(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** "13:00" → "1:00 PM". Returns null for empty/invalid input. */
export function formatClock(hhmm?: string | null) {
  if (!hhmm) return null;
  const match = /^(\d{1,2}):(\d{2})/.exec(hhmm);
  if (!match) return null;
  const h = Number(match[1]);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${match[2]} ${suffix}`;
}

/** Time of day of an ISO timestamp, e.g. "7:00 AM". */
export function formatTimeOfDay(iso?: string | null) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return formatClock(`${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`);
}

/** Minutes from midnight for "HH:MM", or null. */
export function clockToMinutes(hhmm?: string | null) {
  if (!hhmm) return null;
  const match = /^(\d{1,2}):(\d{2})/.exec(hhmm);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

export function nowMinutes(d = new Date()) {
  return d.getHours() * 60 + d.getMinutes();
}

/** Whole minutes/hours/days since a timestamp — the caller turns it into words. */
export function timeAgo(from: number | string | Date, now = Date.now()) {
  const t = typeof from === 'number' ? from : new Date(from).getTime();
  const minutes = Math.max(0, Math.round((now - t) / 60000));
  if (minutes < 1) return { unit: 'now' as const, value: 0 };
  if (minutes < 60) return { unit: 'minutes' as const, value: minutes };
  const hours = Math.round(minutes / 60);
  if (hours < 24) return { unit: 'hours' as const, value: hours };
  return { unit: 'days' as const, value: Math.round(hours / 24) };
}

/** "08:00" → "8 AM", "14:30" → "2:30 PM" (short form for lists of times). */
export function formatClockShort(hhmm?: string | null) {
  const full = formatClock(hhmm);
  return full ? full.replace(':00 ', ' ') : null;
}

/** Calendar day of an ISO date or YYYY-MM-DD, as a local Date (no time-zone shift for plain dates). */
export function toLocalDate(value: string) {
  const plain = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  return plain ? new Date(Number(plain[1]), Number(plain[2]) - 1, Number(plain[3])) : new Date(value);
}

/** Whole days from today to a date: 0 = today, 1 = tomorrow, -1 = yesterday. */
export function daysFromToday(value: string | Date, now = new Date()) {
  const d = typeof value === 'string' ? toLocalDate(value) : value;
  const a = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const b = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.round((a - b) / 86_400_000);
}

/** The date `n` days from today as YYYY-MM-DD. */
export function addDays(n: number, from = new Date()) {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + n);
  return localDateString(d);
}
