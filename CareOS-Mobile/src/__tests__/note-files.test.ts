import { clock, countFiles } from '@/features/notes/file-labels';
import { typedText } from '@/features/notes/labels';

describe('photos and voice messages', () => {
  it('shows lengths like a clock', () => {
    expect([0, 9.9, 60, 75.4, 180].map(clock)).toEqual(['0:00', '0:09', '1:00', '1:15', '3:00']);
    expect(clock(null)).toBe('0:00');
  });

  it('counts photos and adds up the voice messages', () => {
    expect(countFiles([{ kind: 'PHOTO' }, { kind: 'VOICE', durationSeconds: 10 }, { kind: 'VOICE', durationSeconds: 5.5 }])).toEqual({
      photos: 1,
      voices: 2,
      voiceSeconds: 15.5,
    });
    expect(countFiles(undefined)).toEqual({ photos: 0, voices: 0, voiceSeconds: 0 });
  });

  it('does not put text the app made into the edit form', () => {
    const t = ((key: string) => key) as never;
    expect(typedText({ content: 'notes.files.voice' }, [t])).toBe('');
    expect(typedText({ content: 'Foot is swollen' }, [t])).toBe('Foot is swollen');
  });
});
