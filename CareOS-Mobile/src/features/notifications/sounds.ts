/** The sounds a medicine reminder can ring with. 'phone' = the phone's own notification sound. */
export const REMINDER_SOUNDS = ['phone', 'bell', 'chime', 'long'] as const;
export type ReminderSound = (typeof REMINDER_SOUNDS)[number];

/** File in assets/sounds, also listed in app.json so the phone can play it while the app is closed. */
export const soundFile = (sound: ReminderSound) => (sound === 'phone' ? null : `reminder_${sound}.wav`);

/** Android ties a sound to a channel for good, so every sound has its own channel. */
export const medicineChannel = (sound: ReminderSound) => (sound === 'phone' ? 'medicine' : `medicine_${sound}`);
