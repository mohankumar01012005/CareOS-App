import { LANGUAGES } from '@/i18n';
import en from '@/i18n/locales/en.json';
import hi from '@/i18n/locales/hi.json';
import kn from '@/i18n/locales/kn.json';
import ta from '@/i18n/locales/ta.json';
import te from '@/i18n/locales/te.json';

/** Every text key, flattened: { "today.meds.give": "Give ✓", … } */
function flatten(obj: object, prefix = ''): Record<string, string> {
  return Object.entries(obj).reduce<Record<string, string>>((all, [key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object') Object.assign(all, flatten(value, path));
    else all[path] = String(value);
    return all;
  }, {});
}

const placeholders = (text: string) => (text.match(/{{\s*\w+\s*}}/g) ?? []).map((p) => p.replace(/\s/g, '')).sort().join();
/** Letters of Hindi, Telugu, Tamil and Kannada. */
const SCRIPTS = { hi: /[\u0900-\u097F]/, te: /[\u0C00-\u0C7F]/, ta: /[\u0B80-\u0BFF]/, kn: /[\u0C80-\u0CFF]/ };

const english = flatten(en);
const others = Object.entries({ hi, te, ta, kn }).map(([code, texts]) => [code as keyof typeof SCRIPTS, flatten(texts)] as const);

describe('translations', () => {
  it('checks every language the app offers', () => {
    expect(['en', ...others.map(([code]) => code)]).toEqual(LANGUAGES.map((l) => l.code));
  });

  it('English is only English', () => {
    expect(Object.keys(english).filter((k) => Object.values(SCRIPTS).some((s) => s.test(english[k])))).toEqual([]);
  });

  it.each(others)('%s has exactly the texts English has, and none is empty', (_, texts) => {
    expect(Object.keys(texts)).toEqual(Object.keys(english));
    expect(Object.keys(texts).filter((k) => !texts[k].trim())).toEqual([]);
  });

  it.each(others)('%s keeps the same {{placeholders}} as English', (_, texts) => {
    expect(Object.keys(english).filter((k) => placeholders(english[k]) !== placeholders(texts[k]))).toEqual([]);
  });

  it.each(others)('%s has no letters of another Indian language', (code, texts) => {
    const wrong = Object.entries(SCRIPTS).filter(([c]) => c !== code);
    // "।" and "॥" are shared by all of them.
    expect(Object.keys(texts).filter((k) => wrong.some(([, s]) => s.test(texts[k].replace(/[\u0964\u0965]/g, ''))))).toEqual([]);
  });

  it.each(others)('%s keeps the English word on important headings', (_, texts) => {
    for (const k of ['auth.loginTitle', 'emergency.title', 'emergency.blood', 'emergency.contact', 'brief.title', 'meds.title', 'docs.title'])
      expect(texts[k]).toMatch(new RegExp(` / ${english[k]}$`));
    expect(texts['sos.button']).toMatch(/^SOS/);
  });
});
