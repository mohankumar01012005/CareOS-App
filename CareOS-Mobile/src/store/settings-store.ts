import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import i18n, { type LanguageCode } from '@/i18n';

export type TextSize = 'normal' | 'large';

/** How much bigger 'Large text' makes everything (on top of the phone's own font size). */
export const TEXT_SCALE: Record<TextSize, number> = { normal: 1, large: 1.15 };

type SettingsState = {
  /** null until the user picks a language on first launch. */
  language: LanguageCode | null;
  setLanguage: (language: LanguageCode) => void;
  textSize: TextSize;
  setTextSize: (size: TextSize) => void;
  /** The 3 welcome slides were shown (or skipped). */
  seenIntro: boolean;
  setSeenIntro: () => void;
  /** Show 🔊 "Listen" buttons on key screens. */
  readAloud: boolean;
  setReadAloud: (on: boolean) => void;
  /** One big, simple screen instead of tabs (for an elder using this phone). */
  simpleMode: boolean;
  setSimpleMode: (on: boolean) => void;
};

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      language: null,
      textSize: 'normal',
      seenIntro: false,
      readAloud: true,
      simpleMode: false,
      setTextSize: (textSize) => set({ textSize }),
      setLanguage: (language) => {
        i18n.changeLanguage(language);
        set({ language });
      },
      setSeenIntro: () => set({ seenIntro: true }),
      setReadAloud: (readAloud) => set({ readAloud }),
      setSimpleMode: (simpleMode) => set({ simpleMode }),
    }),
    {
      name: 'careos-settings',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        language: state.language,
        textSize: state.textSize,
        seenIntro: state.seenIntro,
        readAloud: state.readAloud,
        simpleMode: state.simpleMode,
      }),
      onRehydrateStorage: () => (state) => {
        if (state?.language) i18n.changeLanguage(state.language);
      },
    },
  ),
);
