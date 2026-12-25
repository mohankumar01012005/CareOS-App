import type { TFunction } from 'i18next';

import type { CareRecipient } from '@/api/circles.api';
import type { DoctorsBrief } from '@/api/health.api';
import type { Note } from '@/api/notes.api';
import type { CareTask, Medication, MedSlot } from '@/api/today.api';
import { VITAL_ORDER, patientFacts } from '@/features/health/brief-format';
import { UNITS, formatReading } from '@/features/health/labels';
import { doseAmount, foodLabel } from '@/features/medicines/labels';
import { taskWhen } from '@/features/tasks/labels';
import { dayTime, fullDate, shortDate } from '@/utils/date-labels';
import { formatClock, formatTimeOfDay } from '@/utils/time';

/**
 * Care summary: the user picks the parts, the phone makes one PDF or one message out of them.
 * The parts are first turned into plain sections, so the PDF, the message and the preview always match.
 */

export const SUMMARY_PARTS = ['emergency', 'medicines', 'readings', 'tasks', 'notes'] as const;
export type SummaryPart = (typeof SUMMARY_PARTS)[number];

/** Notes can hold private family remarks, so they are only shared when somebody picks them. */
export const DEFAULT_PARTS: SummaryPart[] = ['emergency', 'medicines'];

export type SummarySource = {
  recipient: CareRecipient;
  medicines?: Medication[];
  brief?: DoctorsBrief;
  tasks?: CareTask[];
  notes?: Note[];
};

export type SummarySection = {
  part: SummaryPart;
  title: string;
  lines: string[];
  /** Medicines only: one row per medicine, one column per time of day. */
  table?: { head: string[]; rows: string[][] };
  empty: string;
};

const DAY_SLOTS: MedSlot[] = ['morning', 'afternoon', 'evening', 'night'];
const MAX_READINGS = 10;
const MAX_NOTES = 10;

function emergencyLines(t: TFunction, r: CareRecipient) {
  const c = r.emergencyContact;
  const name = [c?.name, c?.relationship ? `(${c.relationship})` : null].filter(Boolean).join(' ');
  return [
    r.bloodGroup && r.bloodGroup !== 'unknown' ? t('today.bloodGroup', { group: r.bloodGroup }) : null,
    r.allergies?.length ? t('brief.allergies', { list: r.allergies.join(', ') }) : null,
    r.knownConditions?.length ? t('brief.conditions', { list: r.knownConditions.join(', ') }) : null,
    c?.phone ? t('summary.callFirst', { who: [name, c.phone].filter(Boolean).join(' ') }) : null,
  ].filter((x): x is string => !!x);
}

function medicineRows(t: TFunction, medicines: Medication[]) {
  return medicines
    .filter((m) => m.status === 'ACTIVE')
    .map((m) => {
      const cell = (slot: MedSlot) =>
        (m.schedule ?? [])
          .filter((s) => s.slot === slot)
          .map((s) => [formatClock(s.time), doseAmount(t, m.form, s.doseQuantity)].filter(Boolean).join(' • '))
          .join(', ');
      const whenNeeded = m.schedule?.some((s) => s.slot === 'as_needed') ? t('slots.as_needed') : null;
      const name = [[m.name, m.dosage].filter(Boolean).join(' '), foodLabel(t, m.foodTiming), whenNeeded].filter(Boolean).join(', ');
      return [name, ...DAY_SLOTS.map(cell)];
    });
}

function readingLines(t: TFunction, b: DoctorsBrief) {
  return VITAL_ORDER.flatMap((v) => {
    const s = b.vitalSummary[v];
    if (!s?.count) return [];
    const unit = UNITS[v] ? ` ${UNITS[v]}` : '';
    const name = t(`health.typeName.${v}`, { defaultValue: v });
    // Newest first. Older servers only send the latest one.
    const points = s.points?.length ? [...s.points].reverse().slice(0, MAX_READINGS) : [{ recordedAt: s.latestRecordedAt, measurements: s.latest, isAbnormal: false }];
    return points.map((p) => {
      const line = `${name}: ${formatReading(v, p.measurements)}${unit} (${shortDate(t, new Date(p.recordedAt))}, ${formatTimeOfDay(p.recordedAt)})`;
      return p.isAbnormal ? `${line} ⚠ ${t('summary.notNormal')}` : line;
    });
  });
}

export function summarySections(t: TFunction, parts: SummaryPart[], src: SummarySource): SummarySection[] {
  const make: Record<SummaryPart, () => Pick<SummarySection, 'lines' | 'table'>> = {
    emergency: () => ({ lines: emergencyLines(t, src.recipient) }),
    medicines: () => {
      const rows = medicineRows(t, src.medicines ?? []);
      return {
        lines: rows.map(([name, ...cells]) => {
          const times = cells.flatMap((c, i) => (c ? [`${t(`slots.${DAY_SLOTS[i]}`)} ${c}`] : []));
          return times.length ? `${name}: ${times.join('; ')}` : name;
        }),
        table: { head: [t('summary.medicine'), ...DAY_SLOTS.map((s) => t(`slots.${s}`))], rows },
      };
    },
    readings: () => ({ lines: src.brief ? readingLines(t, src.brief) : [] }),
    tasks: () => ({
      // Today's work can be in both lists it was loaded from.
      lines: [...new Map((src.tasks ?? []).map((x) => [x.id, x])).values()]
        .filter((x) => x.status === 'PENDING' || x.status === 'IN_PROGRESS')
        .map((x) => [x.title, taskWhen(t, x, true), x.assignedTo?.name].filter(Boolean).join(' — ')),
    }),
    notes: () => ({
      lines: (src.notes ?? []).slice(0, MAX_NOTES).map((n) => `${dayTime(t, n.createdAt)}${n.author?.name ? `, ${n.author.name}` : ''}: ${n.content}`),
    }),
  };
  // Always in the same order, however they were picked.
  return SUMMARY_PARTS.filter((p) => parts.includes(p)).map((part) => ({
    part,
    title: t(`summary.part.${part}`),
    empty: t(`summary.empty.${part}`),
    ...make[part](),
  }));
}

export function summaryText(t: TFunction, r: CareRecipient, sections: SummarySection[], now = new Date()) {
  return [
    `${t('summary.title')} — ${r.fullName}`,
    patientFacts(t, r).join(' • '),
    fullDate(t, now),
    ...sections.flatMap((s) => ['', `${s.title}:`, ...(s.lines.length ? s.lines.map((l) => `- ${l}`) : [s.empty])]),
    '',
    t('brief.sharedFrom'),
  ]
    .filter((line, i) => line !== '' || i > 2)
    .join('\n');
}

const esc = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function sectionHtml(s: SummarySection) {
  let body: string;
  if (!s.lines.length) body = `<p class="muted">${esc(s.empty)}</p>`;
  else if (s.table) {
    const row = (cells: string[], tag: 'th' | 'td') => `<tr>${cells.map((c) => `<${tag}>${esc(c) || '—'}</${tag}>`).join('')}</tr>`;
    body = `<table><thead>${row(s.table.head, 'th')}</thead><tbody>${s.table.rows.map((r) => row(r, 'td')).join('')}</tbody></table>`;
  } else body = `<ul>${s.lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>`;
  return `<section class="${s.part}"><h2>${esc(s.title)}</h2>${body}</section>`;
}

/** Printable A4 page, in the user's language. */
export function summaryHtml(t: TFunction, r: CareRecipient, sections: SummarySection[], now = new Date()) {
  return `<!DOCTYPE html><html><head><meta charset="utf-8" />
<style>
  @page { size: A4; margin: 16mm; }
  body { font-family: 'Noto Sans', 'Noto Sans Devanagari', 'Noto Sans Telugu', 'Noto Sans Tamil', 'Noto Sans Kannada', sans-serif; color: #1F2A2E; font-size: 14px; line-height: 1.5; }
  .top { border-bottom: 3px solid #0F6B5C; padding-bottom: 10px; }
  .brand { color: #0F6B5C; font-weight: 700; font-size: 12px; }
  h1 { margin: 4px 0 2px; font-size: 26px; }
  h2 { font-size: 16px; color: #0F6B5C; margin: 20px 0 6px; }
  .muted { color: #5B6B70; }
  .emergency { border: 2px solid #C0392B; border-radius: 10px; padding: 0 14px 10px; margin-top: 16px; page-break-inside: avoid; }
  .emergency h2 { color: #C0392B; margin-top: 10px; }
  .emergency li { font-weight: 600; }
  table { width: 100%; border-collapse: collapse; }
  th, td { border: 1px solid #C9C0B2; padding: 8px; text-align: left; vertical-align: top; }
  th { background: #E4F2EF; }
  tr { page-break-inside: avoid; }
  ul { margin: 0; padding-left: 18px; }
  li { margin: 4px 0; }
  .foot { margin-top: 24px; font-size: 11px; color: #5B6B70; border-top: 1px solid #E6DED2; padding-top: 8px; }
</style></head><body>
<div class="top">
  <div class="brand">CareOS · ${esc(t('summary.title'))}</div>
  <h1>${esc(r.fullName)}</h1>
  <div class="muted">${esc(patientFacts(t, r).join(' • '))}</div>
</div>
${sections.map(sectionHtml).join('\n')}
<div class="foot">${esc(t('brief.generated', { when: `${fullDate(t, now)}, ${formatTimeOfDay(now.toISOString())}` }))} · ${esc(t('brief.sharedFrom'))}</div>
</body></html>`;
}
