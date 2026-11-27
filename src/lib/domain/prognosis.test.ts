import { describe, expect, it } from 'vitest';
import { prognosisOf } from './prognosis';
import { computeStats, type StatsInput } from './stats';

const daily = (count: number, days: number) =>
  Array.from({ length: days }, (_, i) => ({
    date: `2026-02-${String(i + 1).padStart(2, '0')}`,
    count,
  }));

const stats = (overrides: Partial<StatsInput>) =>
  computeStats({
    sessions: [],
    settings: { year: 2026, goal: 12000, restWeekdays: [] },
    restDates: [],
    today: '2026-02-20',
    ...overrides,
  });

describe('prognosisOf', () => {
  it('asks for data on day one', () => {
    const p = prognosisOf(stats({ today: '2026-01-01' }));
    expect(p.kind).toBe('no-data');
  });

  it('asks for data while nothing has been logged, however late in the year', () => {
    expect(prognosisOf(stats({ today: '2026-11-27' })).kind).toBe('no-data');
  });

  it('says on-pace with a completion date when the pace is enough', () => {
    const p = prognosisOf(stats({ sessions: daily(50, 19) }));
    expect(p.kind).toBe('on-pace');
    if (p.kind === 'on-pace') {
      expect(p.surplus).toBeGreaterThan(0);
      expect(p.completionDate).not.toBeNull();
    }
  });

  it('says short with the pace that is needed otherwise', () => {
    const p = prognosisOf(stats({ sessions: daily(10, 19) }));
    expect(p.kind).toBe('short');
    if (p.kind === 'short') {
      expect(p.shortfall).toBeGreaterThan(0);
      expect(p.requiredPace).toBeGreaterThan(p.pace);
    }
  });

  it('reports completion and a missed year', () => {
    const done = prognosisOf(
      stats({ settings: { year: 2026, goal: 100, restWeekdays: [] }, sessions: daily(30, 5) }),
    );
    expect(done.kind).toBe('complete');
    expect(prognosisOf(stats({ today: '2027-03-01' })).kind).toBe('missed');
    expect(prognosisOf(stats({ today: '2025-06-01' })).kind).toBe('upcoming');
  });
});
