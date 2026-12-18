import { adherencePercent } from '@/features/health/brief-format';
import { classify } from '@/features/health/labels';

describe('reading check (normal / high / critical)', () => {
  it('blood pressure', () => {
    expect(classify('BLOOD_PRESSURE', { systolic: 120, diastolic: 80 })).toEqual({ level: 'normal', direction: null });
    expect(classify('BLOOD_PRESSURE', { systolic: 150, diastolic: 85 })).toEqual({ level: 'warning', direction: 'high' });
    expect(classify('BLOOD_PRESSURE', { systolic: 185, diastolic: 112 })).toEqual({ level: 'critical', direction: 'high' });
    expect(classify('BLOOD_PRESSURE', { systolic: 78, diastolic: 50 })).toEqual({ level: 'critical', direction: 'low' });
    expect(classify('BLOOD_PRESSURE', { systolic: 120 })).toEqual({ level: 'none', direction: null });
  });

  it('sugar depends on before / after food', () => {
    expect(classify('BLOOD_SUGAR', { sugarLevel: 150, mealContext: 'FASTING' }).level).toBe('warning');
    expect(classify('BLOOD_SUGAR', { sugarLevel: 150, mealContext: 'POST_PRANDIAL' }).level).toBe('normal');
    expect(classify('BLOOD_SUGAR', { sugarLevel: 320 })).toEqual({ level: 'critical', direction: 'high' });
    expect(classify('BLOOD_SUGAR', { sugarLevel: 50 })).toEqual({ level: 'critical', direction: 'low' });
  });

  it('oxygen and temperature', () => {
    expect(classify('OXYGEN_SATURATION', { spO2: 97 }).level).toBe('normal');
    expect(classify('OXYGEN_SATURATION', { spO2: 92 }).level).toBe('warning');
    expect(classify('OXYGEN_SATURATION', { spO2: 88 }).level).toBe('critical');
    expect(classify('TEMPERATURE', { temperature: 98.6 }).level).toBe('normal');
    expect(classify('TEMPERATURE', { temperature: 103 })).toEqual({ level: 'critical', direction: 'high' });
  });

  it("uses the patient's own normal range when the doctor set one", () => {
    const baseline = {
      bpSystolicMin: 90, bpSystolicMax: 160, bpDiastolicMin: 60, bpDiastolicMax: 95,
      heartRateMin: 50, heartRateMax: 100, bloodSugarFastingMin: 70, bloodSugarFastingMax: 130,
      bloodSugarPostPrandialMin: 80, bloodSugarPostPrandialMax: 180, spO2Min: 94,
      temperatureMin: 97, temperatureMax: 99.5,
    };
    expect(classify('BLOOD_PRESSURE', { systolic: 150, diastolic: 85 }, baseline as never).level).toBe('normal');
  });
});

describe('medicines taken %', () => {
  it('reads the server number', () => {
    expect(adherencePercent({ adherenceRate: '85.7%', doseMetrics: { totalScheduled: 7, taken: 6, skipped: 1, missed: 0 } })).toBe(86);
    expect(adherencePercent({ adherenceRate: 50 })).toBe(50);
  });

  it('says nothing (not a false 100%) when no dose was marked', () => {
    expect(adherencePercent({ adherenceRate: '100%', doseMetrics: { totalScheduled: 0, taken: 0, skipped: 0, missed: 0 } })).toBeNull();
    expect(adherencePercent({ adherenceRate: null })).toBeNull();
  });
});
