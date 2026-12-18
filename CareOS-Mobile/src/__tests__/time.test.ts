import { cleanPhone } from '@/features/auth/schemas';
import { clockToMinutes, formatClock } from '@/utils/time';

describe('clock times', () => {
  it('shows 24-hour times as AM / PM', () => {
    expect(formatClock('08:00')).toBe('8:00 AM');
    expect(formatClock('12:30')).toBe('12:30 PM');
    expect(formatClock('00:15')).toBe('12:15 AM');
    expect(formatClock('22:30')).toBe('10:30 PM');
    expect(formatClock(null)).toBeNull();
    expect(formatClock('soon')).toBeNull();
  });

  it('turns a time into minutes of the day', () => {
    expect(clockToMinutes('08:30')).toBe(510);
    expect(clockToMinutes('00:00')).toBe(0);
    expect(clockToMinutes(undefined)).toBeNull();
  });
});

describe('phone numbers', () => {
  it('removes spaces and dashes', () => {
    expect(cleanPhone('98765 43210')).toBe('9876543210');
    expect(cleanPhone('+91-98765-43210')).toBe('+919876543210');
  });
});
