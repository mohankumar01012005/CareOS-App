import type { TFunction } from 'i18next';

import type { Appetite, Mood, Note, NoteCategory, NoteUrgency, VitalsSnapshot } from '@/api/notes.api';
import type { IconName, PillTone } from '@/components/ui';

export const CATEGORY_ICONS: Record<NoteCategory, IconName> = {
  HANDOVER: 'swap',
  GENERAL: 'notes',
  INCIDENT: 'health',
  DOCTOR_VISIT: 'doctor',
  MEDICATION_OBSERVATION: 'medicine',
  VITALS_DIET: 'meals',
  NIGHT_ROUTINE: 'time',
};

/** Faces beside the quick answers, understood without reading. */
export const APPETITE_FACES: Record<Appetite, string> = { poor: '😞', fair: '😐', good: '🙂', excellent: '😋' };
export const MOOD_FACES: Record<Mood, string> = { calm: '😌', happy: '😊', anxious: '😟', tired: '😴', irritable: '😠', confused: '😕' };

/** Types offered when adding a note (kit order first). */
export const ADD_CATEGORIES: NoteCategory[] = ['HANDOVER', 'GENERAL', 'INCIDENT', 'DOCTOR_VISIT', 'MEDICATION_OBSERVATION'];

export const URGENCY_STYLE: Record<NoteUrgency, { tone: PillTone; icon: IconName }> = {
  NORMAL: { tone: 'success', icon: 'check' },
  IMPORTANT: { tone: 'warning', icon: 'warning' },
  URGENT: { tone: 'danger', icon: 'error' },
};

/** "BP 128/82 • Sugar 118 • SpO₂ 98%" — or '' when the note has no readings. */
export function vitalsLine(t: TFunction, v?: VitalsSnapshot | null) {
  if (!v) return '';
  const parts: string[] = [];
  if (v.bpSystolic && v.bpDiastolic) parts.push(`${t('notes.readings.bp')} ${v.bpSystolic}/${v.bpDiastolic}`);
  if (v.bloodSugar) parts.push(`${t('notes.readings.sugar')} ${v.bloodSugar}`);
  if (v.spO2) parts.push(`${t('notes.readings.spo2')} ${v.spO2}%`);
  if (v.heartRate) parts.push(`${t('notes.readings.pulse')} ${v.heartRate}`);
  if (v.temperature) parts.push(`${t('notes.readings.temp')} ${v.temperature}°F`);
  return parts.join(' • ');
}

/** Quick-chip answers as short labels: ["Food: Good", "Mood: Calm", …]. */
export function dietMoodLabels(t: TFunction, note: Pick<Note, 'dietMood'>) {
  const d = note.dietMood;
  if (!d) return [];
  const out: string[] = [];
  if (d.appetite) out.push(`${t('notes.quick.food')}: ${t(`notes.appetite.${d.appetite}`)}`);
  if (d.mood) out.push(`${t('notes.quick.mood')}: ${t(`notes.mood.${d.mood}`)}`);
  if (d.bowelMovement) out.push(`${t('notes.quick.toilet')}: ${t(`notes.bowel.${d.bowelMovement}`)}`);
  return out;
}

/** Notes saved with only quick chips get their text built from the chips — don't show it twice. */
export const isAutoText = (content: string, chips: string[]) => chips.length > 0 && content.trim() === chips.join(' • ');

/**
 * What the person really typed, to fill the edit form. Text the app made from the chips or readings
 * is left out (it is made again on save), also when it was made in another language.
 */
export function typedText(note: Pick<Note, 'content' | 'dietMood'>, languages: TFunction[]) {
  const made = languages.some(
    (t) =>
      isAutoText(note.content, dietMoodLabels(t, note)) ||
      [t('notes.readingsOnly'), t('notes.files.voice'), t('notes.files.photo')].includes(note.content),
  );
  return made ? '' : note.content;
}

/** Part of the day right now, for the default shift. */
export function currentShift(d = new Date()) {
  const h = d.getHours();
  if (h >= 5 && h < 12) return 'morning' as const;
  if (h >= 12 && h < 17) return 'afternoon' as const;
  if (h >= 17 && h < 21) return 'evening' as const;
  return 'night' as const;
}
