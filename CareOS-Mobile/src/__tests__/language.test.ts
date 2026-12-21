import i18n, { LANGUAGES } from '@/i18n';
import { useSettingsStore } from '@/store/settings-store';

afterEach(async () => {
  await i18n.changeLanguage('en');
  useSettingsStore.setState({ language: null });
});

describe('Choosing the language', () => {
  it('offers English and Hindi, each written in its own script', () => {
    expect(LANGUAGES.map((l) => [l.code, l.nativeName])).toEqual([
      ['en', 'English'],
      ['hi', 'हिन्दी'],
    ]);
  });

  it('is not chosen on a fresh install, so the language screen shows first', () => {
    expect(useSettingsStore.getInitialState().language).toBeNull();
  });

  it('switches every text at once and back again', () => {
    useSettingsStore.getState().setLanguage('hi');
    expect(i18n.language).toBe('hi');
    expect(i18n.t('tabs.today')).toBe('आज');
    expect(i18n.t('auth.login')).toBe('लॉगिन करें');
    useSettingsStore.getState().setLanguage('en');
    expect(i18n.t('tabs.today')).toBe('Today');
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
