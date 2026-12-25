import { LEGAL_UPDATED, LEGAL_VERSION, legalSections, legalSpeech } from '@/features/legal/sections';
import i18n, { LANGUAGES } from '@/i18n';
import en from '@/i18n/locales/en.json';
import hi from '@/i18n/locales/hi.json';
import { localDateString } from '@/utils/time';

describe('terms and privacy', () => {
  it('has a real date as version, the form the server accepts', () => {
    expect(LEGAL_VERSION).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(localDateString(LEGAL_UPDATED)).toBe(LEGAL_VERSION);
  });

  it('Hindi has no words damaged by find-and-replace', () => {
    expect(JSON.stringify(hi)).not.toMatch(/[\u0900-\u0963]अकाउंट|अकाउंट[\u0900-\u0963]/);
  });

  it.each(['terms', 'privacy'] as const)('%s shows every section that has a text', (tab) => {
    const written = Object.keys(en.legal[tab]).filter((k) => k !== 'intro');
    expect(legalSections(i18n.t, tab).map((s) => s.key).sort()).toEqual(written.sort());
  });

  it.each(LANGUAGES.map((l) => l.code))('Listen text in %s is short enough for the Android voice (4000 letters)', (lng) => {
    const t = i18n.getFixedT(lng);
    for (const tab of ['terms', 'privacy'] as const) expect(legalSpeech(t, tab).length).toBeLessThan(4000);
  });
});
