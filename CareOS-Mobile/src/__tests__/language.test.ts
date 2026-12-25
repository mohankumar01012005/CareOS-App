import i18n, { LANGUAGES } from '@/i18n';
import { useSettingsStore } from '@/store/settings-store';

afterEach(async () => {
  await i18n.changeLanguage('en');
  useSettingsStore.setState({ language: null });
});

describe('Choosing the language', () => {
  it('offers five languages, English first, each written in its own script', () => {
    expect(LANGUAGES.map((l) => [l.code, l.nativeName])).toEqual([
      ['en', 'English'],
      ['hi', 'हिन्दी'],
      ['te', 'తెలుగు'],
      ['ta', 'தமிழ்'],
      ['kn', 'ಕನ್ನಡ'],
    ]);
  });

  it('starts in English on a fresh install', () => {
    expect(useSettingsStore.getInitialState().language).toBeNull();
    expect(i18n.language).toBe('en');
  });

  it('switches every text at once and back again', () => {
    useSettingsStore.getState().setLanguage('hi');
    expect(i18n.language).toBe('hi');
    expect(i18n.t('tabs.today')).toBe('आज');
    expect(i18n.t('auth.login')).toBe('लॉगिन करें');
    const today = { te: 'ఈరోజు', ta: 'இன்று', kn: 'ಇಂದು', en: 'Today' };
    for (const [code, text] of Object.entries(today)) {
      useSettingsStore.getState().setLanguage(code as keyof typeof today);
      expect(i18n.t('tabs.today')).toBe(text);
    }
  });

  it('is remembered on the phone', () => {
    useSettingsStore.getState().setLanguage('hi');
    const saved = useSettingsStore.persist.getOptions().partialize?.(useSettingsStore.getState()) as { language?: string };
    expect(saved.language).toBe('hi');
  });

  it('a saved Hindi choice is used again when the app opens', async () => {
    await i18n.changeLanguage('en');
    const opened = useSettingsStore.persist.getOptions().onRehydrateStorage?.(useSettingsStore.getState());
    opened?.({ ...useSettingsStore.getState(), language: 'hi' }, undefined);
    expect(i18n.language).toBe('hi');
  });
});
