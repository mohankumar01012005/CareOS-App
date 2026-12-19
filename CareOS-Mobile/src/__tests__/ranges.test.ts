import { classify, DEFAULT_BASELINE } from '@/features/health/labels';
import { RANGE_GROUPS, rangeTexts, readRanges, type RangeKey } from '@/features/health/ranges';

const standard = rangeTexts();
const wrong = (change: Partial<Record<RangeKey, string>>) => readRanges({ ...standard, ...change }).errors;

describe("the patient's own normal ranges", () => {
  it('can save the standard numbers as they are', () => {
    const { ok, ranges } = readRanges(standard);
    expect(ok).toBe(true);
    expect(DEFAULT_BASELINE).toMatchObject(ranges);
  });

  it('shows the saved numbers, not the standard ones', () => {
    expect(rangeTexts({ ...DEFAULT_BASELINE, bpSystolicMax: 160 }).bpSystolicMax).toBe('160');
  });

  it('reads decimals only for temperature', () => {
    expect(readRanges({ ...standard, temperatureMax: '99,9' }).ranges.temperatureMax).toBe(99.9);
    expect(wrong({ bpSystolicMax: '150.5' })).toHaveProperty('bpSystolicMax');
  });

  it('refuses empty, impossible and swapped numbers', () => {
    expect(wrong({ bpSystolicMax: '' })).toEqual({ bpSystolicMax: { kind: 'limits', from: 81, to: 179 } });
    expect(wrong({ spO2Min: '88' })).toHaveProperty('spO2Min');
    expect(wrong({ bpDiastolicMin: '95' })).toEqual({ bpDiastolicMax: { kind: 'order' } });
  });

  it('never allows a normal number inside the danger zone', () => {
    const own = { ...DEFAULT_BASELINE };
    for (const g of RANGE_GROUPS) {
      own[g.min[0]] = g.min[1];
      if (g.max) own[g.max[0]] = g.max[2];
    }
    expect(classify('BLOOD_PRESSURE', { systolic: 179, diastolic: 109 }, own).level).toBe('normal');
    expect(classify('BLOOD_PRESSURE', { systolic: 81, diastolic: 51 }, own).level).toBe('normal');
    expect(classify('BLOOD_SUGAR', { sugarLevel: 299, mealContext: 'FASTING' }, own).level).toBe('normal');
    expect(classify('BLOOD_SUGAR', { sugarLevel: 56 }, own).level).toBe('normal');
    expect(classify('OXYGEN_SATURATION', { spO2: 91 }, own).level).toBe('normal');
    expect(classify('TEMPERATURE', { temperature: 102.4 }, own).level).toBe('normal');
  });
});
