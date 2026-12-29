import AsyncStorage from '@react-native-async-storage/async-storage';
import { Appearance } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { ReminderSound } from '@/features/notifications/sounds';
import i18n, { type LanguageCode } from '@/i18n';

export type TextSize = 'normal' | 'large';

/** How much bigger 'Large text' makes everything (on top of the phone's own font size). */
export const TEXT_SCALE: Record<TextSize, number> = { normal: 1, large: 1.15 };

/** 'auto' follows the phone. */
export type ThemeChoice = 'auto' | 'light' | 'dark';

/** Also turns the phone's own dialogs (confirm, time picker) light or dark while the app is open. */
const applyTheme = (theme: ThemeChoice) => Appearance.setColorScheme(theme === 'auto' ? 'unspecified' : theme);

type SettingsState = {
  /** null = never chosen: English. Chosen on the landing page. */
  language: LanguageCode | null;
  setLanguage: (language: LanguageCode) => void;
  textSize: TextSize;
  setTextSize: (size: TextSize) => void;
  theme: ThemeChoice;
  setTheme: (theme: ThemeChoice) => void;
  /** The 3 welcome slides were shown (or skipped). */
  seenIntro: boolean;
  setSeenIntro: () => void;
  /** Show 🔊 "Listen" buttons on key screens. */
  readAloud: boolean;
  setReadAloud: (on: boolean) => void;
  /** One big, simple screen instead of tabs (for an elder using this phone). */
  simpleMode: boolean;
  setSimpleMode: (on: boolean) => void;
  /** Medicine reminders on this phone. null = not chosen, so it depends on the person's role. */
  medicineReminders: boolean | null;
  setMedicineReminders: (on: boolean) => void;
  /** Gentle reminders for meals, water… on this phone. null = depends on the role. */
  routineReminders: boolean | null;
  setRoutineReminders: (on: boolean) => void;
  reminderSound: ReminderSound;
  setReminderSound: (sound: ReminderSound) => void;
  /** "Not now" was tapped on Home's notification cards. */
  hideTurnOnCard: boolean;
  setHideTurnOnCard: () => void;
  hideOnTimeCard: boolean;
  setHideOnTimeCard: () => void;
  hideSosAlarmCard: boolean;
  setHideSosAlarmCard: () => void;
};

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      language: null,
      textSize: 'normal',
      theme: 'auto',
      seenIntro: false,
      readAloud: true,
      simpleMode: false,
      medicineReminders: null,
      routineReminders: null,
      reminderSound: 'phone',
      hideTurnOnCard: false,
      hideOnTimeCard: false,
      hideSosAlarmCard: false,
      setTextSize: (textSize) => set({ textSize }),
      setTheme: (theme) => {
        applyTheme(theme);
        set({ theme });
      },
      setLanguage: (language) => {
        i18n.changeLanguage(language);
        set({ language });
      },
      setSeenIntro: () => set({ seenIntro: true }),
      setReadAloud: (readAloud) => set({ readAloud }),
      setSimpleMode: (simpleMode) => set({ simpleMode }),
      setMedicineReminders: (medicineReminders) => set({ medicineReminders }),
      setRoutineReminders: (routineReminders) => set({ routineReminders }),
      setReminderSound: (reminderSound) => set({ reminderSound }),
      setHideTurnOnCard: () => set({ hideTurnOnCard: true }),
      setHideOnTimeCard: () => set({ hideOnTimeCard: true }),
      setHideSosAlarmCard: () => set({ hideSosAlarmCard: true }),
    }),
    {
      name: 'careos-settings',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        language: state.language,
        textSize: state.textSize,
        theme: state.theme,
        seenIntro: state.seenIntro,
        readAloud: state.readAloud,
        simpleMode: state.simpleMode,
        medicineReminders: state.medicineReminders,
        routineReminders: state.routineReminders,
        reminderSound: state.reminderSound,
        hideTurnOnCard: state.hideTurnOnCard,
        hideOnTimeCard: state.hideOnTimeCard,
      }),
      onRehydrateStorage: () => (state) => {
        if (state?.language) i18n.changeLanguage(state.language);
        if (state && state.theme !== 'auto') applyTheme(state.theme);
      },
    },
  ),
);
