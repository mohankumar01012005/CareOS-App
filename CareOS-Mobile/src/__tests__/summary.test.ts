import { createInstance } from 'i18next';

import type { DoctorsBrief } from '@/api/health.api';
import type { Note } from '@/api/notes.api';
import type { CareTask, Medication } from '@/api/today.api';
import { DEFAULT_PARTS, summaryHtml, summarySections, summaryText, type SummarySource } from '@/features/summary/format';
import en from '@/i18n/locales/en.json';
import hi from '@/i18n/locales/hi.json';
import { pdfName } from '@/utils/share-pdf';

const texts = (lng: 'en' | 'hi') => {
  const i = createInstance();
  void i.init({ lng, resources: { en: { translation: en }, hi: { translation: hi } }, interpolation: { escapeValue: false }, initAsync: false });
  return i.t;
};
const t = texts('en');
const now = new Date(2026, 11, 19, 10, 0);

const src = {
  recipient: {
    fullName: 'Ramesh <b>',
    bloodGroup: 'B+',
    allergies: ['Penicillin'],
    emergencyContact: { name: 'Asha', phone: '+919800000001' },
  },
  medicines: [
    {
      name: 'Metformin',
      dosage: '500mg',
      form: 'tablet',
      status: 'ACTIVE',
      foodTiming: 'after_meal',
      schedule: [
        { slot: 'morning', time: '08:00', doseQuantity: 1 },
        { slot: 'night', time: '20:00', doseQuantity: 2 },
      ],
    },
    { name: 'Old tablet', status: 'DISCONTINUED', schedule: [] },
  ] as unknown as Medication[],
  brief: {
    vitalSummary: {
      BLOOD_PRESSURE: {
        count: 2,
        latest: { systolic: 172, diastolic: 95 },
        latestRecordedAt: '2026-12-18T08:00:00Z',
        abnormalCount: 1,
        points: [
          { recordedAt: '2026-12-17T08:00:00Z', measurements: { systolic: 128, diastolic: 80 }, isAbnormal: false },
          { recordedAt: '2026-12-18T08:00:00Z', measurements: { systolic: 172, diastolic: 95 }, isAbnormal: true },
        ],
      },
    },
  } as unknown as DoctorsBrief,
  tasks: [
    { id: '1', title: 'Buy fruit', status: 'PENDING', dueDate: '2026-12-19', timeSlot: 'evening', assignedTo: { name: 'Ravi' } },
    { id: '2', title: 'Old work', status: 'COMPLETED', dueDate: '2026-12-18' },
    { id: '1', title: 'Buy fruit', status: 'PENDING', dueDate: '2026-12-19', timeSlot: 'evening', assignedTo: { name: 'Ravi' } },
  ] as unknown as CareTask[],
  notes: [{ content: 'Slept well', createdAt: '2026-12-18T08:00:00Z', author: { name: 'Sita' } }] as unknown as Note[],
} as SummarySource;

describe('care summary', () => {
  it('never shares private notes unless somebody picks them', () => {
    expect(DEFAULT_PARTS).not.toContain('notes');
    const text = summaryText(t, src.recipient, summarySections(t, DEFAULT_PARTS, src), now);
    expect(text).not.toContain('Slept well');
    expect(text).toContain('Penicillin');
    expect(text).toContain('+919800000001');
  });

  it('always starts with the emergency details, however the parts were picked', () => {
    expect(summarySections(t, ['notes', 'tasks', 'emergency'], src).map((s) => s.part)).toEqual(['emergency', 'tasks', 'notes']);
  });

  it('puts each dose under its own time of day and leaves out stopped medicines', () => {
    const [s] = summarySections(t, ['medicines'], src);
    expect(s.table?.rows).toHaveLength(1);
    const [name, morning, afternoon, evening, night] = s.table!.rows[0];
    expect(name).toContain('Metformin 500mg');
    expect(morning).toContain('8:00');
    expect([afternoon, evening]).toEqual(['', '']);
    expect(night).toMatch(/8:00.*2/);
    expect(s.lines.join()).not.toContain('Old tablet');
  });

  it('lists readings newest first and says in words when one is not normal', () => {
    const [s] = summarySections(t, ['readings'], src);
    expect(s.lines[0]).toContain('172/95');
    expect(s.lines[0]).toContain('not normal');
    expect(s.lines[1]).toContain('128/80');
    expect(s.lines[1]).not.toContain('not normal');
  });

  it('only lists work that is still to do, each once', () => {
    const [s] = summarySections(t, ['tasks'], src);
    expect(s.lines).toHaveLength(1);
    expect(s.lines[0]).toMatch(/Buy fruit.*Ravi/);
  });

  it('says so when a part has nothing in it', () => {
    const empty = { recipient: { fullName: 'A' } } as SummarySource;
    const text = summaryText(t, empty.recipient, summarySections(t, ['emergency', 'medicines', 'readings', 'tasks', 'notes'], empty), now);
    for (const words of Object.values(en.summary.empty)) expect(text).toContain(words);
  });

  it('prints names as text, never as code', () => {
    const html = summaryHtml(t, src.recipient, summarySections(t, ['emergency', 'medicines'], src), now);
    expect(html).toContain('Ramesh &lt;b&gt;');
    expect(html).not.toContain('Ramesh <b>');
    expect(html).toContain('<table>');
  });

  it('is fully in Hindi for a Hindi user', () => {
    const h = texts('hi');
    const html = summaryHtml(h, src.recipient, summarySections(h, ['emergency', 'medicines', 'readings', 'tasks', 'notes'], src), now);
    expect(html).toContain('दवा का समय');
    expect(html).not.toMatch(/summary\.|slots\.|brief\./);
  });

  it('gives the file a name every phone can save', () => {
    expect(pdfName('Care-Summary', 'Ramesh Kumar', '2026-12-19')).toBe('Care-Summary-Ramesh-Kumar-2026-12-19.pdf');
    expect(pdfName('Care-Summary', 'रमेश', '2026-12-19')).toBe('Care-Summary-2026-12-19.pdf');
  });
});
