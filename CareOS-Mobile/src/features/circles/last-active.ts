import type { TFunction } from 'i18next';

import { dayTime } from '@/utils/date-labels';

/** The server saves the time every 5 minutes, so anything fresher than this is "now". */
const NOW_MINUTES = 10;

/** "Using the app now" / "Last opened: Today, 8:05 AM", or null when not known. */
export function lastActive(t: TFunction, iso?: string | null, now = Date.now()) {
  const at = iso ? new Date(iso).getTime() : NaN;
  if (Number.isNaN(at)) return null;
  // A phone clock that is behind must not show a time in the future.
  if (now - at < NOW_MINUTES * 60_000) return { online: true, label: t('members.activeNow') };
  return { online: false, label: t('members.lastActive', { when: dayTime(t, iso) }) };
}
