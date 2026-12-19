import type { DoctorsBrief } from '@/api/health.api';
import { briefChart, briefHtml, dosesLine } from '@/features/health/brief-format';
import { lineLength, nearestIndex, niceTicks, sparkline, timePositions, valueRange } from '@/features/health/chart';

const t = ((key: string, o?: object) => (o ? `${key} ${JSON.stringify(o)}` : key)) as never;

describe('chart geometry', () => {
  it('uses round numbers at the side', () => {
    expect(niceTicks(78, 182)).toEqual([100, 150]);
    expect(niceTicks(96.5, 101)).toEqual([98, 100]);
    expect(niceTicks(5, 5)).toEqual([]);
  });

  it('always fits every reading and the normal range', () => {
    const { lo, hi } = valueRange([172, 128], [90, 130]);
    expect(lo).toBeLessThan(90);
    expect(hi).toBeGreaterThan(172);
    const same = valueRange([98], null);
    expect(same.hi).toBeGreaterThan(same.lo);
  });

  it('places readings by time, not evenly', () => {
    expect(timePositions([0, 10, 100], 0, 200)).toEqual([0, 20, 200]);
    expect(timePositions([5], 10, 200)).toEqual([110]);
  });

  it('finds the reading under the finger', () => {
    expect(nearestIndex([0, 20, 200], 90)).toBe(1);
    expect(nearestIndex([0, 20, 200], 400)).toBe(2);
  });

  it('measures the line that is drawn', () => {
    expect(lineLength([{ x: 0, y: 0 }, { x: 3, y: 4 }, { x: 3, y: 10 }])).toBe(11);
    expect(lineLength([{ x: 1, y: 1 }])).toBe(0);
  });

  it('marks only abnormal readings and the last one on mini charts', () => {
    const s = sparkline([{ at: 0, value: 120, abnormal: false }, { at: 1, value: 180, abnormal: true }, { at: 2, value: 125, abnormal: false }], [90, 130], 96, 36);
    expect(s.dots.map((d) => d.abnormal)).toEqual([true, false]);
    expect(s.line.split(' ')).toHaveLength(3);
    expect(s.line).not.toContain('NaN');
  });
});

describe("charts in the Doctor's Brief", () => {
  const bp = (systolic: number, day: number, isAbnormal = false) => ({ recordedAt: `2026-12-0${day}T08:00:00Z`, measurements: { systolic, diastolic: 80 }, isAbnormal });
  const brief = (points?: ReturnType<typeof bp>[]): DoctorsBrief => ({
    generatedAt: '2026-12-09T08:00:00Z',
    timeframeDays: 30,
    careRecipient: { fullName: 'Ramesh <b>' },
    vitalSummary: { BLOOD_PRESSURE: { count: 2, latest: { systolic: 172, diastolic: 80 }, latestRecordedAt: '2026-12-02T08:00:00Z', abnormalCount: 1, points } },
    abnormalAlerts: [],
    symptoms: { activeCount: 0, active: [], recentTotalInWindow: 0 },
    medications: { activeCount: 0, adherenceRate: '90%', doseMetrics: { totalScheduled: 10, taken: 9, skipped: 1, missed: 0 }, list: [] },
    recentHandoverObservations: [],
  });

  it('are drawn from two readings on, also on paper', () => {
    const b = brief([bp(128, 1), bp(172, 2, true)]);
    expect(briefChart(b, 'BLOOD_PRESSURE')?.points.map((p) => p.value)).toEqual([128, 172]);
    expect(briefHtml(t, b)).toContain('<polyline');
    expect(briefHtml(t, b)).toContain('Ramesh &lt;b&gt;');
  });

  it('are left out with one reading or an older server', () => {
    expect(briefChart(brief([bp(128, 1)]), 'BLOOD_PRESSURE')).toBeNull();
    expect(briefChart(brief(), 'BLOOD_PRESSURE')).toBeNull();
    expect(briefHtml(t, brief())).not.toContain('<svg');
  });

  it('do not print a gender that was not given', () => {
    const b = brief();
    expect(briefHtml(t, { ...b, careRecipient: { ...b.careRecipient, gender: 'prefer_not_to_say' } })).not.toContain('prefer_not');
  });

  it('say how many doses were taken, only when some were marked', () => {
    expect(dosesLine(t, brief().medications)).toContain('"taken":9');
    expect(dosesLine(t, { doseMetrics: { totalScheduled: 0, taken: 0, skipped: 0, missed: 0 } })).toBeNull();
  });
});
