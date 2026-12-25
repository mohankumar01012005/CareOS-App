import type { TFunction } from 'i18next';

import type { DoctorsBrief } from '@/api/health.api';
import type { VitalType } from '@/api/today.api';
import { ageFromDob } from '@/utils/age';
import { sparkline, type Band, type SparkPoint } from '@/features/health/chart';
import { UNITS, formatReading, isVitalTab, mainValue, normalBand } from '@/features/health/labels';
import { dayTime, fullDate, shortDate } from '@/utils/date-labels';
import { formatTimeOfDay } from '@/utils/time';

/** Doctor's Brief text helpers, shared by the screen, the WhatsApp text and the PDF. */

export const VITAL_ORDER: VitalType[] = ['BLOOD_PRESSURE', 'BLOOD_SUGAR', 'OXYGEN_SATURATION', 'TEMPERATURE', 'WEIGHT', 'HEART_RATE'];

const percentText = (n: number | null) => (n === null ? '--' : `${n}%`);

/**
 * % of doses taken, or null when nothing can be said. The server reports "100%" when no dose was
 * marked at all, which would wrongly look perfect, so that case is null ("--") too.
 */
export function adherencePercent(meds: Pick<DoctorsBrief['medications'], 'adherenceRate' | 'doseMetrics'>) {
  const rate = meds.adherenceRate;
  if (rate === null || rate === undefined) return null;
  if (meds.doseMetrics && meds.doseMetrics.totalScheduled === 0) return null;
  const n = typeof rate === 'number' ? rate : Number.parseFloat(String(rate));
  return Number.isFinite(n) ? Math.round(n) : null;
}

export function readingLine(t: TFunction, v: VitalType, s: NonNullable<DoctorsBrief['vitalSummary'][VitalType]>) {
  const unit = UNITS[v] ? ` ${UNITS[v]}` : '';
  return t('brief.readingLine', {
    name: t(`health.typeName.${v}`, { defaultValue: v }),
    value: `${formatReading(v, s.latest)}${unit}`,
    count: s.count,
    abnormal: s.abnormalCount,
  });
}

/** What the mini chart of one kind of reading needs, or null with fewer than two readings. */
export function briefChart(b: DoctorsBrief, v: VitalType): { points: SparkPoint[]; band: Band } | null {
  const points = (b.vitalSummary[v]?.points ?? []).flatMap((p) => {
    const value = isVitalTab(v) ? mainValue(v, p.measurements) : (p.measurements.bpm ?? null);
    return value === null ? [] : [{ at: new Date(p.recordedAt).getTime(), value, abnormal: p.isAbnormal }];
  });
  return points.length > 1 ? { points, band: isVitalTab(v) ? normalBand(v, b.baseline) : null } : null;
}

/** "20 taken, 2 skipped, 1 missed", or null when no dose was marked. */
export function dosesLine(t: TFunction, meds: Pick<DoctorsBrief['medications'], 'doseMetrics'>) {
  const d = meds.doseMetrics;
  return d?.totalScheduled ? t('brief.doses', { taken: d.taken, skipped: d.skipped, missed: d.missed }) : null;
}

export function medLine(t: TFunction, m: DoctorsBrief['medications']['list'][number]) {
  const parts = [m.dosage, m.foodTiming ? t(`food.${m.foodTiming}`, { defaultValue: '' }) : ''].filter(Boolean);
  return parts.length ? `${m.name} — ${parts.join(', ')}` : m.name;
}

export function patientFacts(t: TFunction, r: DoctorsBrief['careRecipient']) {
  const age = ageFromDob(r.dateOfBirth);
  return [
    age !== null ? t('today.years', { count: age }) : null,
    r.gender && r.gender !== 'prefer_not_to_say' ? t(`gender.${r.gender}`, { defaultValue: r.gender }) : null,
    r.bloodGroup && r.bloodGroup !== 'unknown' ? t('today.bloodGroup', { group: r.bloodGroup }) : null,
  ].filter((x): x is string => !!x);
}

function symptomAndNoteLines(t: TFunction, b: DoctorsBrief) {
  return [
    ...b.symptoms.active.map((s) =>
      t('brief.symptomLine', {
        name: t(`health.symptoms.${s.symptomCategory}`, { defaultValue: s.symptomName }),
        severity: t(`health.severities.${s.severity}`),
        when: dayTime(t, s.onsetTime),
      }),
    ),
    ...b.recentHandoverObservations.map((n) => `${n.content} — ${n.authorName ?? ''}, ${shortDate(t, n.noteDate)}`),
  ];
}

/** Plain text for WhatsApp / SMS sharing, in the user's language. */
export function briefText(t: TFunction, b: DoctorsBrief) {
  const r = b.careRecipient;
  const lines = [
    `${t('brief.title')} — ${r.fullName}`,
    t('brief.window', { days: b.timeframeDays }),
    '',
    `${t('brief.medsTaken')}: ${percentText(adherencePercent(b.medications))}`,
    `${t('brief.abnormalReadings')}: ${b.abnormalAlerts.length}`,
    '',
    `${t('brief.readings', { days: b.timeframeDays })}:`,
    ...VITAL_ORDER.filter((v) => b.vitalSummary[v]?.count).map((v) => `- ${readingLine(t, v, b.vitalSummary[v]!)}`),
    '',
    `${t('brief.medicines')}:`,
    ...b.medications.list.map((m) => `- ${medLine(t, m)}`),
  ];
  const notes = symptomAndNoteLines(t, b);
  if (notes.length) lines.push('', `${t('brief.symptomsNotes')}:`, ...notes.map((n) => `- ${n}`));
  lines.push('', t('brief.sharedFrom'));
  return lines.join('\n');
}

const esc = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** The same mini chart as on the screen, for paper. */
function sparkSvg(chart: ReturnType<typeof briefChart>) {
  if (!chart) return '';
  const [w, h] = [120, 34];
  const s = sparkline(chart.points, chart.band, w, h);
  const band = s.band ? `<rect x="0" y="${s.band.y}" width="${w}" height="${s.band.height}" rx="3" fill="#DDF0E3" />` : '';
  const dots = s.dots.map((d) => `<circle cx="${d.x}" cy="${d.y}" r="3" fill="${d.abnormal ? '#C0392B' : '#0F6B5C'}" />`).join('');
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${band}<polyline points="${s.line}" fill="none" stroke="#0F6B5C" stroke-width="2" />${dots}</svg>`;
}

function htmlList(items: string[], empty: string) {
  if (!items.length) return `<p class="muted">${esc(empty)}</p>`;
  return `<ul>${items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>`;
}

/** Printable A4 brief (made on the phone with expo-print), in the user's language. */
export function briefHtml(t: TFunction, b: DoctorsBrief) {
  const r = b.careRecipient;
  const alerts = b.abnormalAlerts.length;
  const adherence = adherencePercent(b.medications);
  const vitals = VITAL_ORDER.filter((v) => b.vitalSummary[v]?.count)
    .map((v) => `<div class="reading"><span>${esc(readingLine(t, v, b.vitalSummary[v]!))}</span>${sparkSvg(briefChart(b, v))}</div>`)
    .join('');
  const doses = dosesLine(t, b.medications);
  const conditions = r.knownConditions?.length ? `<div>${esc(t('brief.conditions', { list: r.knownConditions.join(', ') }))}</div>` : '';
  const allergies = r.allergies?.length ? `<div class="danger">${esc(t('brief.allergies', { list: r.allergies.join(', ') }))}</div>` : '';

  return `<!DOCTYPE html><html><head><meta charset="utf-8" />
<style>
  @page { size: A4; margin: 18mm; }
  body { font-family: 'Noto Sans', 'Noto Sans Devanagari', 'Noto Sans Telugu', 'Noto Sans Tamil', 'Noto Sans Kannada', sans-serif; color: #1E2A2A; font-size: 13px; line-height: 1.45; }
  .top { border-bottom: 3px solid #0F6B5C; padding-bottom: 10px; margin-bottom: 14px; }
  .brand { color: #0F6B5C; font-weight: 700; letter-spacing: .5px; font-size: 12px; }
  h1 { margin: 4px 0 2px; font-size: 24px; }
  h2 { font-size: 15px; color: #0F6B5C; margin: 18px 0 6px; border-bottom: 1px solid #E7DFD2; padding-bottom: 4px; }
  .muted { color: #5F6B6B; }
  .danger { color: #C0392B; font-weight: 600; }
  .metrics { display: flex; gap: 12px; margin-top: 12px; }
  .metric { flex: 1; border-radius: 10px; padding: 10px 14px; background: #E6F4EA; }
  .metric.bad { background: #FBE9E7; }
  .metric b { font-size: 22px; display: block; }
  .reading { display: flex; justify-content: space-between; align-items: center; gap: 12px; min-height: 34px; border-bottom: 1px solid #F1EBE0; page-break-inside: avoid; }
  ul { margin: 0; padding-left: 18px; }
  li { margin: 3px 0; }
  .foot { margin-top: 24px; font-size: 11px; color: #5F6B6B; border-top: 1px solid #E7DFD2; padding-top: 8px; }
</style></head><body>
<div class="top">
  <div class="brand">CareOS · ${esc(t('brief.title'))}</div>
  <h1>${esc(r.fullName)}</h1>
  <div class="muted">${esc(patientFacts(t, r).join(' • '))}</div>
  ${conditions}
  ${allergies}
  <div class="muted">${esc(t('brief.window', { days: b.timeframeDays }))}</div>
</div>
<div class="metrics">
  <div class="metric"><b>${adherence !== null ? `${adherence}%` : '--'}</b>${esc(t('brief.medsTaken'))}${doses ? `<div>${esc(doses)}</div>` : ''}</div>
  <div class="metric ${alerts ? 'bad' : ''}"><b>${alerts}</b>${esc(alerts ? t('brief.abnormalReadings') : t('brief.noAlerts'))}</div>
</div>
<h2>${esc(t('brief.readings', { days: b.timeframeDays }))}</h2>
${vitals || htmlList([], t('brief.noReadings'))}
<h2>${esc(t('brief.medicines'))}</h2>
${htmlList(b.medications.list.map((m) => medLine(t, m)), t('brief.noMedicines'))}
<h2>${esc(t('brief.symptomsNotes'))}</h2>
${htmlList(symptomAndNoteLines(t, b), t('brief.nothingNew'))}
<div class="foot">${esc(t('brief.generated', { when: `${fullDate(t, b.generatedAt)}, ${formatTimeOfDay(b.generatedAt)}` }))} · ${esc(t('brief.sharedFrom'))}</div>
</body></html>`;
}
