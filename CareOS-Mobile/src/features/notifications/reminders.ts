import * as Notifications from 'expo-notifications';
import type { TFunction } from 'i18next';
import { Platform } from 'react-native';

import type { Medication, MedSlot, TodaySchedule } from '@/api/today.api';
import { getPermissions, type Role } from '@/constants/roles';
import { useCircles } from '@/features/circles/use-circles';
import { routineLabel, type RoutineReminder } from '@/features/routine/routine';
import { useSettingsStore } from '@/store/settings-store';
import { formatClock, localDateString, toLocalDate } from '@/utils/time';

import { CHANNELS, setupMedicineChannel } from './device';
import { CATEGORIES } from './actions';
import type { ReminderData, ReminderDose, RoutineReminderData } from './quick-actions';
import { medicineChannel, soundFile, type ReminderSound } from './sounds';

/**
 * Medicine reminders, scheduled on the phone itself so they ring without internet.
 *
 * Each reminder is for one exact day and time (not "every day"), so a dose that is already given does
 * not ring again: an elder who took it early must not be told to take it a second time. The next
 * 14 days are planned again whenever the app opens or the medicines change.
 */

const DAYS_AHEAD = 14;
/** iOS keeps at most 64 scheduled notifications per app, Android 500. */
const MAX_REMINDERS = Platform.OS === 'ios' ? 60 : 300;
const ID_PREFIX = 'med|';
const ROUTINE_PREFIX = 'routine|';
/** Medicines go first when a phone keeps only a few. */
export const MAX_ROUTINE = Platform.OS === 'ios' ? 4 : 150;

/** Same times the backend uses when a medicine has no exact time. */
const SLOT_TIMES: Partial<Record<MedSlot, string>> = {
  morning: '08:00',
  afternoon: '14:00',
  evening: '18:00',
  night: '20:30',
};

/** People who usually give or take the medicines. Others can turn reminders on themselves. */
const REMIND_BY_DEFAULT: readonly Role[] = ['MAIN_CARETAKER', 'SUB_CARETAKER', 'PAID_CARETAKER', 'CARE_RECEIVER'];

export const remindsByDefault = (role: Role) => REMIND_BY_DEFAULT.includes(role);

/** Are medicine reminders on for this phone? */
export function useRemindersOn() {
  const setting = useSettingsStore((s) => s.medicineReminders);
  const circles = useCircles();
  return setting ?? (circles.data ?? []).some((c) => remindsByDefault(c.role));
}

/** Are the gentle reminders for meals, water… on for this phone? */
export function useRoutineRemindersOn() {
  const setting = useSettingsStore((s) => s.routineReminders);
  const circles = useCircles();
  return setting ?? (circles.data ?? []).some((c) => remindsByDefault(c.role));
}

export type ReminderSource = {
  circleId: string;
  patientName: string;
  medications: Medication[];
  /** Decides which buttons the reminder has. */
  role?: Role;
  /** Today's schedule, to leave out doses already given or skipped. */
  today?: TodaySchedule;
};

export type Reminder = {
  circleId: string;
  patientName: string;
  at: Date;
  time: string;
  medicines: string[];
  /** For the "Given ✓" button. */
  doses: ReminderDose[];
  category: string | null;
};

export function reminderCategory(role?: Role) {
  const can = getPermissions(role ?? null);
  if (!can.recordDose) return null;
  return can.addNote ? CATEGORIES.giveAndNote : CATEGORIES.give;
}

export function planReminders(sources: ReminderSource[], now = new Date()): Reminder[] {
  const byMoment = new Map<string, Reminder>();
  const todayString = localDateString(now);

  for (const { circleId, patientName, medications, role, today } of sources) {
    const doneToday = new Set(
      today?.date === todayString
        ? Object.values(today.timeline).flatMap((s) =>
            s.items.filter((i) => i.isLogged).map((i) => `${i.medicationId}|${s.slot}`),
          )
        : [],
    );

    for (const med of medications) {
      if (med.status !== 'ACTIVE') continue;
      const id = med.id ?? med._id;
      const firstDay = med.startDate ? localDateString(toLocalDate(med.startDate)) : null;
      const lastDay = med.endDate ? localDateString(toLocalDate(med.endDate)) : null;

      for (const { slot, time: exactTime, doseQuantity } of med.schedule ?? []) {
        const time = exactTime ?? SLOT_TIMES[slot];
        const match = /^(\d{1,2}):(\d{2})/.exec(time ?? '');
        if (slot === 'as_needed' || !time || !match) continue;

        for (let day = 0; day < DAYS_AHEAD; day++) {
          const at = new Date(
            now.getFullYear(),
            now.getMonth(),
            now.getDate() + day,
            Number(match[1]),
            Number(match[2]),
          );
          const date = localDateString(at);
          if (at <= now) continue;
          if ((firstDay && date < firstDay) || (lastDay && date > lastDay)) continue;
          if (day === 0 && doneToday.has(`${id}|${slot}`)) continue;

          const key = `${circleId}|${at.getTime()}`;
          const reminder = byMoment.get(key) ?? { circleId, patientName, at, time, medicines: [], doses: [], category: reminderCategory(role) };
          reminder.medicines.push([med.name, med.dosage].filter(Boolean).join(' '));
          if (id) reminder.doses.push({ medicationId: id, name: med.name, slot, quantity: doseQuantity ?? 1 });
          byMoment.set(key, reminder);
        }
      }
    }
  }

  return [...byMoment.values()].sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, MAX_REMINDERS);
}

/** Takes away the reminders that are not wanted any more; returns the ones that are already there. */
async function keepOnly(prefix: string, wanted: Map<string, unknown>) {
  const existing = (await Notifications.getAllScheduledNotificationsAsync()).map((n) => n.identifier).filter((id) => id.startsWith(prefix));
  for (const id of existing) if (!wanted.has(id)) await Notifications.cancelScheduledNotificationAsync(id);
  return new Set(existing);
}

async function applyPlan(plan: Reminder[], t: TFunction, onTime: boolean, sound: ReminderSound) {
  if (plan.length) await setupMedicineChannel(t, sound);
  const wanted = new Map<string, { r: Reminder; title: string; body: string }>(
    plan.map((r) => {
      const title = t('notif.medicineTitle', { time: formatClock(r.time) });
      const body = t('notif.medicineBody', { name: r.patientName, medicines: r.medicines.join(', ') });
      // Everything that matters is in the id, so a renamed medicine, a new language, another sound or a
      // newly allowed exact alarm replaces the old reminder.
      const about = [onTime ? 'exact' : 'about', sound, r.category, r.circleId, r.at.getTime(), r.doses.map((d) => d.medicationId), title, body];
      return [ID_PREFIX + about.join('|'), { r, title, body }] as const;
    }),
  );

  const kept = await keepOnly(ID_PREFIX, wanted);
  for (const [identifier, { r, title, body }] of wanted) {
    if (kept.has(identifier)) continue;
    await Notifications.scheduleNotificationAsync({
      identifier,
      content: {
        title,
        body,
        sound: soundFile(sound) ?? true,
        data: { type: 'MEDICINE', circleId: r.circleId, at: r.at.getTime(), doses: r.doses } satisfies ReminderData,
        ...(r.category && r.doses.length ? { categoryIdentifier: r.category } : null),
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: r.at,
        channelId: medicineChannel(sound),
        // Rings at the exact minute, also on phones that delay other apps to save battery.
        // Without the "Alarms & reminders" permission Android only rings around that time.
        delivery: 'alarmClock',
      },
    });
  }
}

async function applyRoutine(plan: RoutineReminder[], t: TFunction) {
  const wanted = new Map(
    plan.map((r) => {
      const title = t('routine.notifTitle');
      const body = t('routine.notifBody', { name: r.patientName, what: r.marks.map((m) => routineLabel(t, m)).join(', ') });
      return [`${ROUTINE_PREFIX}${[r.circleId, r.at.getTime(), title, body].join('|')}`, { r, title, body }] as const;
    }),
  );
  const kept = await keepOnly(ROUTINE_PREFIX, wanted);
  for (const [identifier, { r, title, body }] of wanted) {
    if (kept.has(identifier)) continue;
    await Notifications.scheduleNotificationAsync({
      identifier,
      content: {
        title,
        body,
        sound: soundFile('chime') ?? true,
        data: { type: 'ROUTINE', circleId: r.circleId, at: r.at.getTime(), marks: r.marks } satisfies RoutineReminderData,
        categoryIdentifier: CATEGORIES.routine,
      },
      // Around that time is good enough; only medicines ring at the exact minute.
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at, channelId: CHANNELS.routine },
    });
  }
}

let queue: Promise<void> = Promise.resolve();

/** Make the phone's scheduled reminders match the plan. Runs one at a time, in order. */
export function syncReminders(plan: Reminder[], t: TFunction, onTime = false, sound: ReminderSound = 'phone') {
  queue = queue
    .then(() => applyPlan(plan, t, onTime, sound))
    .catch((error) => {
      if (__DEV__) console.warn('[reminders] could not schedule:', error);
    });
  return queue;
}

/** The same for the gentle reminders of the daily routine. */
export function syncRoutineReminders(plan: RoutineReminder[], t: TFunction) {
  queue = queue
    .then(() => applyRoutine(plan, t))
    .catch((error) => {
      if (__DEV__) console.warn('[reminders] routine not scheduled:', error);
    });
  return queue;
}
