import { getLocales } from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import en from './locales/en.json';
import hi from './locales/hi.json';

/**
 * Supported languages. To add one: create `locales/<code>.json` with the same keys as `en.json`,
 * import it below, and add an entry here.
 */
export const LANGUAGES = [
  { code: 'en', nativeName: 'English', englishName: 'English' },
  { code: 'hi', nativeName: 'हिन्दी', englishName: 'Hindi' },
] as const;

export type LanguageCode = (typeof LANGUAGES)[number]['code'];

const resources = {
  en: { translation: en },
  hi: { translation: hi },
} as const;

export function isSupportedLanguage(code: string | null | undefined): code is LanguageCode {
  return LANGUAGES.some((l) => l.code === code);
}

/** Best guess from the phone's settings, used to pre-select on the language screen. */
export function getDeviceLanguage(): LanguageCode {
  const deviceCode = getLocales()[0]?.languageCode;
  return isSupportedLanguage(deviceCode) ? deviceCode : 'en';
}

// eslint-disable-next-line import/no-named-as-default-member
i18n.use(initReactI18next).init({
  resources,
  lng: 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
  returnNull: false,
});

export default i18n;
