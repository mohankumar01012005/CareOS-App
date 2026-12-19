import { createInstance } from 'i18next';

import { lastActive } from '@/features/circles/last-active';
import en from '@/i18n/locales/en.json';

const i = createInstance();
void i.init({ lng: 'en', resources: { en: { translation: en } }, interpolation: { escapeValue: false }, initAsync: false });
const now = Date.now();
const ago = (minutes: number) => new Date(now - minutes * 60_000).toISOString();

describe('last active', () => {
  it('says "now" for the last few minutes, because the server only saves it every 5 minutes', () => {
    expect(lastActive(i.t, ago(0), now)).toEqual({ online: true, label: 'Using the app now' });
    expect(lastActive(i.t, ago(9), now)?.online).toBe(true);
  });

  it('then says when', () => {
    const r = lastActive(i.t, ago(60 * 24 * 3), now);
    expect(r?.online).toBe(false);
    expect(r?.label).toMatch(/^Last opened: \d+ \w+, \d+:\d\d [AP]M$/);
  });

  it('never shows a time in the future when the phone clock is behind', () => {
    expect(lastActive(i.t, ago(-30), now)?.online).toBe(true);
  });

  it('shows nothing when not known (older server, or never opened)', () => {
    expect(lastActive(i.t, null)).toBeNull();
    expect(lastActive(i.t, undefined)).toBeNull();
    expect(lastActive(i.t, 'not a date')).toBeNull();
  });
});
