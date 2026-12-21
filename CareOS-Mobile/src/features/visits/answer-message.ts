import { create } from 'zustand';

/** The message for the visit page after the doctor answered on the Reschedule / Cancel screen and came back. */
export const useAnswerMessage = create<{ message: string | null; set: (message: string | null) => void }>((set) => ({
  message: null,
  set: (message) => set({ message }),
}));
