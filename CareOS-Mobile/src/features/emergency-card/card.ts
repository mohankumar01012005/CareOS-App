import makeQr from 'qrcode-generator';

import type { EmergencyInfo } from '@/api/emergency-card.api';

/**
 * The QR code and the words on the printed card and the lock screen picture. Those words are always English:
 * whoever finds the patient may not read their language, and doctors everywhere can.
 */

/** Dark squares of the code as one SVG path, one unit per square. `size` includes the white edge scanners need. */
export function qrPath(text: string, edge = 4) {
  // 'M' still scans when about 15% of the card is dirty or scratched.
  const qr = makeQr(0, 'M');
  qr.addData(text);
  qr.make();
  const count = qr.getModuleCount();
  let path = '';
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      if (!qr.isDark(row, col)) continue;
      const start = col;
      while (col + 1 < count && qr.isDark(row, col + 1)) col++;
      path += `M${start + edge} ${row + edge}h${col - start + 1}v1h-${col - start + 1}z`;
    }
  }
  return { path, size: count + 2 * edge };
}

const SLOTS: Record<string, string> = { morning: 'morning', afternoon: 'afternoon', evening: 'evening', night: 'night', as_needed: 'when needed' };
const FREQUENCY: Record<string, string> = { every_other_day: 'every other day', weekly: 'once a week' };

/** "Metformin 500mg (morning, night)" */
export function medicineLine(m: EmergencyInfo['medicines'][number]) {
  const when = [...m.slots.map((s) => SLOTS[s]), FREQUENCY[m.frequency]].filter(Boolean).join(', ');
  return `${m.name} ${m.dosage ?? ''}`.trim() + (when ? ` (${when})` : '');
}

export const contactLine = (c: EmergencyInfo['contacts'][number]) =>
  [c.name, c.relationship ? `(${c.relationship})` : null].filter(Boolean).join(' ');

/** The first ones, and how many did not fit: a medicine must never be left out without a word. */
export function firstOnes<T>(items: T[], max: number): { shown: T[]; more: number } {
  const shown = items.length > max ? items.slice(0, max - 1) : items;
  return { shown, more: items.length - shown.length };
}

/** Breaks words into lines for a picture, where text does not wrap by itself. The last line ends with "…" when cut. */
export function wrap(text: string, width: number, maxLines: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/).filter(Boolean)) {
    let rest = word;
    if (line && line.length + 1 + rest.length > width) {
      lines.push(line);
      line = '';
    }
    while (rest.length > width) {
      lines.push(rest.slice(0, width));
      rest = rest.slice(width);
    }
    line = line ? `${line} ${rest}` : rest;
  }
  if (line) lines.push(line);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  kept[maxLines - 1] = `${kept[maxLines - 1].slice(0, width - 1).trimEnd()}…`;
  return kept;
}

const esc = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** A4 page with the card in the size of a bank card: front and back side by side, to cut out and fold. */
export function walletHtml(info: EmergencyInfo, url: string, printed: string) {
  const { path, size } = qrPath(url);
  const people = firstOnes(info.contacts, 3);
  const medicines = firstOnes(info.medicines, 9);
  const facts = [info.age !== null ? `${info.age} years` : null, info.gender].filter(Boolean).join(', ');
  return `<!DOCTYPE html><html><head><meta charset="utf-8" />
<style>
  @page { size: A4; margin: 15mm; }
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { margin: 0; font-family: 'Noto Sans', 'Noto Sans Devanagari', 'Noto Sans Telugu', 'Noto Sans Tamil', 'Noto Sans Kannada', sans-serif; color: #000; }
  .card { display: flex; width: 171.2mm; height: 54mm; border: 0.3mm dashed #777; }
  .side { width: 85.6mm; height: 53.4mm; padding: 2.5mm 3mm; overflow: hidden; }
  .side + .side { border-left: 0.3mm dotted #999; }
  .head { background: #B3261E; color: #fff; font-weight: 700; font-size: 8.5pt; padding: 1mm 2mm; border-radius: 1mm; }
  .front { display: flex; gap: 2.5mm; margin-top: 1.5mm; }
  .qr { width: 33mm; flex: none; text-align: center; font-size: 6pt; font-weight: 700; }
  .qr svg { width: 33mm; height: 33mm; display: block; }
  .info { flex: 1; min-width: 0; font-size: 7pt; line-height: 1.25; overflow-wrap: anywhere; }
  .name { font-size: 10pt; font-weight: 700; }
  .blood { font-size: 14pt; font-weight: 700; color: #B3261E; }
  .red { color: #B3261E; font-weight: 700; }
  .phone { font-weight: 700; font-size: 8pt; white-space: nowrap; }
  h2 { font-size: 7.5pt; margin: 0 0 0.8mm; color: #B3261E; }
  ul { margin: 0 0 1.5mm; padding-left: 3.5mm; font-size: 6.8pt; line-height: 1.25; overflow-wrap: anywhere; }
  .foot { font-size: 5.8pt; color: #444; }
  .how { margin-top: 8mm; font-size: 11pt; }
</style></head><body>
<div class="card">
  <div class="side">
    <div class="head">EMERGENCY - PLEASE HELP</div>
    <div class="front">
      <div class="qr"><svg viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="#fff"/><path d="${path}" fill="#000"/></svg>Scan with a phone camera</div>
      <div class="info">
        <div class="name">${esc(info.name)}</div>
        <div>${esc(facts)}</div>
        <div>Blood group <span class="blood">${esc(info.bloodGroup ?? '?')}</span></div>
        <div class="red">${info.allergies.length ? `Allergies: ${esc(info.allergies.join(', '))}` : ''}</div>
        ${people.shown.map((c) => `<div>${esc(contactLine(c))}<br/><span class="phone">${esc(c.phone)}</span></div>`).join('')}
      </div>
    </div>
  </div>
  <div class="side">
    ${info.conditions.length ? `<h2>Illnesses</h2><ul><li>${esc(info.conditions.join(', '))}</li></ul>` : ''}
    <h2>Medicines</h2>
    <ul>${medicines.shown.map((m) => `<li>${esc(medicineLine(m))}</li>`).join('')}${medicines.more ? `<li><b>+ ${medicines.more} more: scan the code</b></li>` : ''}${info.medicines.length ? '' : '<li>None saved</li>'}</ul>
    <div class="foot">Printed ${esc(printed)}. The code shows the newest details and hospital papers. CareOS</div>
  </div>
</div>
</body></html>`;
}
