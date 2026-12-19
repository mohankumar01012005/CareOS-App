import type { NoteFile } from '@/api/notes.api';

/** Same limit as the server (noteFile.controller.js). */
export const MAX_NOTE_FILES = 6;
/** A voice message stops by itself after this long. */
export const MAX_VOICE_SECONDS = 180;

/** 75.4 → "1:15" */
export function clock(seconds?: number | null) {
  const s = Math.max(0, Math.floor(seconds ?? 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** What the card shows without loading any file: how many photos, and how long the voice messages are. */
export function countFiles(files: Pick<NoteFile, 'kind' | 'durationSeconds'>[] = []) {
  const voices = files.filter((f) => f.kind === 'VOICE');
  return {
    photos: files.length - voices.length,
    voices: voices.length,
    voiceSeconds: voices.reduce((sum, f) => sum + (f.durationSeconds ?? 0), 0),
  };
}
