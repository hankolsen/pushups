import { describe, expect, it } from 'vitest';
import {
  addDays,
  clampDate,
  daysInYear,
  diffDays,
  eachDay,
  isDateString,
  periodContaining,
  periodEnd,
  periodOf,
  startOfWeek,
  toDateString,
  weekday,
} from './dates';

describe('dates', () => {
  it('formats local dates', () => {
    expect(toDateString(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });

  it('validates date strings', () => {
    expect(isDateString('2026-02-28')).toBe(true);
    expect(isDateString('2026-02-30')).toBe(false);
    expect(isDateString('2026-2-3')).toBe(false);
    expect(isDateString('nope')).toBe(false);
  });

  it('adds days across month, year and leap boundaries', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('diffs days independent of daylight saving', () => {
    expect(diffDays('2026-03-28', '2026-03-30')).toBe(2);
    expect(diffDays('2026-10-24', '2026-10-26')).toBe(2);
    expect(diffDays('2026-05-02', '2026-05-01')).toBe(-1);
  });

  it('knows the length of a year', () => {
    expect(daysInYear(2026)).toBe(365);
    expect(daysInYear(2028)).toBe(366);
    expect(daysInYear(1900)).toBe(365);
    expect(daysInYear(2000)).toBe(366);
  });

  it('ends a period the day before its anniversary', () => {
    expect(periodEnd('2026-01-01')).toBe('2026-12-31');
    expect(periodEnd('2026-03-15')).toBe('2027-03-14');
    expect(periodEnd('2027-03-01')).toBe('2028-02-29');
    expect(periodEnd('2028-02-29')).toBe('2029-02-28');
  });

  it('defaults the period to the calendar year', () => {
    expect(periodOf({ year: 2026 })).toEqual({ start: '2026-01-01', end: '2026-12-31' });
    expect(periodOf({ year: 2026, startDate: null })).toEqual({
      start: '2026-01-01',
      end: '2026-12-31',
    });
    expect(periodOf({ year: 2026, startDate: '2026-03-15' })).toEqual({
      start: '2026-03-15',
      end: '2027-03-14',
    });
  });

  it('moves a period forward until it has not ended', () => {
    const period = { start: '2024-03-15', end: '2025-03-14' };
    expect(periodContaining(period, '2025-03-14')).toEqual(period);
    expect(periodContaining(period, '2026-06-01')).toEqual({
      start: '2026-03-15',
      end: '2027-03-14',
    });
    expect(periodContaining(period, '2024-01-01')).toEqual(period);
  });

  it('lists days inclusively', () => {
    expect(eachDay('2026-01-30', '2026-02-02')).toEqual([
      '2026-01-30',
      '2026-01-31',
      '2026-02-01',
      '2026-02-02',
    ]);
    expect(eachDay('2026-01-02', '2026-01-01')).toEqual([]);
  });

  it('finds weekdays and week starts', () => {
    expect(weekday('2026-11-27')).toBe(5);
    expect(startOfWeek('2026-11-27')).toBe('2026-11-23');
    expect(startOfWeek('2026-11-29')).toBe('2026-11-23');
  });

  it('clamps', () => {
    expect(clampDate('2025-01-01', '2026-01-01', '2026-12-31')).toBe('2026-01-01');
    expect(clampDate('2027-01-01', '2026-01-01', '2026-12-31')).toBe('2026-12-31');
    expect(clampDate('2026-06-01', '2026-01-01', '2026-12-31')).toBe('2026-06-01');
  });
});
