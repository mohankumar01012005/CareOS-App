/**
 * Makes the medicine reminder sounds (assets/sounds/*.wav): node scripts/make-sounds.js
 * Made here from plain tones, so there is no licence to worry about. Names must stay lowercase with "_" (Android).
 * After a change the app needs a new build; Android also keeps the old sound until the app is installed again.
 */
const fs = require('fs');
const path = require('path');

const RATE = 16000;
const OUT = path.join(__dirname, '..', 'assets', 'sounds');

/** notes: { at, freq, length, volume, partials: [[times the frequency, loudness]] }, in seconds; they fade out. */
function wav(seconds, notes) {
  const samples = new Float64Array(Math.round(seconds * RATE));
  for (const { at, freq, length, volume = 1, partials = [[1, 1]] } of notes) {
    const start = Math.round(at * RATE);
    for (let i = 0; i < length * RATE && start + i < samples.length; i++) {
      const s = i / RATE;
      const fade = Math.min(1, s / 0.005) * Math.exp((-5 * s) / length);
      for (const [times, loud] of partials) samples[start + i] += volume * loud * fade * Math.sin(2 * Math.PI * freq * times * s);
    }
  }
  const peak = samples.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((v, i) => data.writeInt16LE(Math.round((v / peak) * 0.9 * 32767), i * 2));
  const head = Buffer.alloc(44);
  head.write('RIFF', 0);
  head.writeUInt32LE(36 + data.length, 4);
  head.write('WAVEfmt ', 8);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20); // PCM
  head.writeUInt16LE(1, 22); // mono
  head.writeUInt32LE(RATE, 24);
  head.writeUInt32LE(RATE * 2, 28);
  head.writeUInt16LE(2, 32);
  head.writeUInt16LE(16, 34);
  head.write('data', 36);
  head.writeUInt32LE(data.length, 40);
  return Buffer.concat([head, data]);
}

const METAL = [[1, 1], [2, 0.6], [2.76, 0.4], [5.4, 0.2]];
const SOFT = [[1, 1], [2, 0.15]];

const sounds = {
  // Two strikes of a small bell.
  reminder_bell: wav(3.2, [0, 1].map((at) => ({ at, freq: 830, length: 2.2, partials: METAL }))),
  // Three soft notes going up.
  reminder_chime: wav(2.4, [523, 659, 784].map((freq, i) => ({ at: i * 0.35, freq, length: 1.6, partials: SOFT }))),
  // Rings for 8 seconds, high and low in turn, for people who do not hear well.
  reminder_long: wav(8, Array.from({ length: 16 }, (_, i) => ({ at: i * 0.5, freq: i % 2 ? 740 : 988, length: 0.8, partials: [[1, 1], [2, 0.7], [3, 0.5]] }))),
};

fs.mkdirSync(OUT, { recursive: true });
for (const [name, file] of Object.entries(sounds)) {
  fs.writeFileSync(path.join(OUT, `${name}.wav`), file);
  console.log(`${name}.wav ${Math.round(file.length / 1024)} KB`);
}
