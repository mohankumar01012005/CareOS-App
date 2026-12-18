import en from '@/i18n/locales/en.json';
import hi from '@/i18n/locales/hi.json';

/** Every text key, flattened: { "today.meds.give": "Give ✓", … } */
function flatten(obj: object, prefix = ''): Record<string, string> {
  return Object.entries(obj).reduce<Record<string, string>>((all, [key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object') Object.assign(all, flatten(value, path));
    else all[path] = String(value);
    return all;
  }, {});
}

const placeholders = (text: string) => (text.match(/{{\s*\w+\s*}}/g) ?? []).map((p) => p.replace(/\s/g, '')).sort();

const enKeys = flatten(en);
const hiKeys = flatten(hi);

describe('translations', () => {
  it('Hindi has every English text', () => {
    expect(Object.keys(enKeys).filter((k) => !(k in hiKeys))).toEqual([]);
  });

  it('Hindi has no texts that English is missing', () => {
    expect(Object.keys(hiKeys).filter((k) => !(k in enKeys))).toEqual([]);
  });

  it('no text is empty', () => {
    // "…Secondary" is the small Hindi line under an English heading: empty on purpose in Hindi.
    const intentionallyEmpty = (lang: string, key: string) => lang === 'hi' && key.endsWith('Secondary');
    const empty = [
      ...Object.entries(enKeys).map(([k, v]) => ['en', k, v]),
      ...Object.entries(hiKeys).map(([k, v]) => ['hi', k, v]),
    ]
      .filter(([lang, k, v]) => !v.trim() && !intentionallyEmpty(lang, k))
      .map(([lang, k]) => `${lang}:${k}`);
    expect(empty).toEqual([]);
  });

  it('Hindi keeps the same {{placeholders}} as English', () => {
    const broken = Object.keys(enKeys).filter(
      (k) => k in hiKeys && placeholders(enKeys[k]).join() !== placeholders(hiKeys[k]).join(),
    );
    expect(broken).toEqual([]);
  });
});
