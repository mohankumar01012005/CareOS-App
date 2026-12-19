import i18n from '@/i18n';
import type { Note } from '@/api/notes.api';
import { dietMoodLabels, typedText } from '@/features/notes/labels';

const en = i18n.getFixedT('en');
const hi = i18n.getFixedT('hi');
const both = [en, hi];
const dietMood: Note['dietMood'] = { appetite: 'good', mood: 'calm', bowelMovement: null };

describe('text shown when a note is edited', () => {
  it('keeps what the person typed', () => {
    expect(typedText({ content: 'Slept well', dietMood }, both)).toBe('Slept well');
    expect(typedText({ content: 'Slept well', dietMood: null }, both)).toBe('Slept well');
  });

  it('leaves out text made from the quick taps, in either language', () => {
    for (const t of both) {
      const content = dietMoodLabels(t, { dietMood }).join(' • ');
      expect(content).toContain(' • ');
      expect(typedText({ content, dietMood }, both)).toBe('');
    }
  });

  it('leaves out the "readings only" text', () => {
    expect(typedText({ content: hi('notes.readingsOnly'), dietMood: null }, both)).toBe('');
  });
});
