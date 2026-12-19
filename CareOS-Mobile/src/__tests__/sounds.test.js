/* global describe, it, expect */
import fs from 'fs';

import { REMINDER_SOUNDS, medicineChannel, soundFile } from '@/features/notifications/sounds';

describe('reminder sounds', () => {
  const listed = JSON.stringify(JSON.parse(fs.readFileSync('app.json', 'utf8')).expo.plugins);
  it.each(REMINDER_SOUNDS.filter((s) => s !== 'phone'))('%s is in the app and can ring while it is closed', (sound) => {
    const file = soundFile(sound);
    expect(file).toMatch(/^[a-z_]+\.wav$/);
    expect(listed).toContain(`./assets/sounds/${file}`);
    expect(fs.readFileSync(`assets/sounds/${file}`).toString('latin1', 0, 4)).toBe('RIFF');
  });

  it('each have their own Android channel, and the old one stays for the phone sound', () => {
    expect(new Set(REMINDER_SOUNDS.map(medicineChannel)).size).toBe(REMINDER_SOUNDS.length);
    expect(medicineChannel('phone')).toBe('medicine');
    expect(soundFile('phone')).toBeNull();
  });
});
