import { describe, expect, it } from 'vitest';
import { computeStats, type StatsInput } from './stats';

const base = (overrides: Partial<StatsInput> = {}): StatsInput => ({
  sessions: [],
  settings: { year: 2026, goal: 12000, restWeekdays: [] },
  restDates: [],
  today: '2026-01-10',
  ...overrides,
});

describe('computeStats', () => {
  it('has no pace before the first day has happened', () => {
    const stats = computeStats(base({ today: '2026-01-01' }));
    expect(stats.averagePace).toBeNull();
    expect(stats.recentPace).toBeNull();
    expect(stats.primaryProjection.finalTotal).toBeNull();
  });

  it('handles an empty year', () => {
    const stats = computeStats(base());
    expect(stats.total).toBe(0);
    expect(stats.percent).toBe(0);
    expect(stats.averagePace).toBe(0);
    expect(stats.primaryProjection.finalTotal).toBe(0);
    expect(stats.primaryProjection.reachesGoal).toBe(false);
    expect(stats.streaks).toEqual({ current: 0, best: 0 });
    expect(stats.bestDay).toBeNull();
    expect(stats.days).toHaveLength(365);
  });

  it('sums sessions per day and ignores other years', () => {
    const stats = computeStats(
      base({
        sessions: [
          { date: '2026-01-10', count: 20 },
          { date: '2026-01-10', count: 15 },
          { date: '2025-12-31', count: 999 },
          { date: '2027-01-01', count: 999 },
        ],
      }),
    );
    expect(stats.total).toBe(35);
    expect(stats.doneToday).toBe(35);
    expect(stats.sessionCount).toBe(2);
    expect(stats.bestDay).toEqual({ date: '2026-01-10', count: 35 });
  });

  it('computes the daily target and what is left today', () => {
    // 355 days remain including today, nothing done before today.
    const stats = computeStats(base());
    expect(stats.activeDaysLeft).toBe(356);
    expect(stats.dailyTarget).toBe(Math.ceil(12000 / 356));
    expect(stats.leftToday).toBe(stats.dailyTarget);

    const done = computeStats(base({ sessions: [{ date: '2026-01-10', count: 100 }] }));
    expect(done.leftToday).toBe(0);
    expect(done.nextDayTarget).toBe(Math.ceil(11900 / 355));
  });

  it('raises the target when rest weekdays are excluded', () => {
    const normal = computeStats(base());
    const withRest = computeStats(
      base({ settings: { year: 2026, goal: 12000, restWeekdays: [0] } }),
    );
    expect(withRest.dailyTarget).toBeGreaterThan(normal.dailyTarget);
    expect(withRest.activeDaysLeft).toBeLessThan(normal.activeDaysLeft);
  });

  it('shows no target left on a rest day, but still counts pushups done on it', () => {
    // 2026-01-11 is a Sunday.
    const settings = { year: 2026, goal: 12000, restWeekdays: [0] };
    const rest = computeStats(base({ settings, today: '2026-01-11' }));
    expect(rest.todayIsRest).toBe(true);
    expect(rest.leftToday).toBe(0);

    const worked = computeStats(
      base({ settings, today: '2026-01-11', sessions: [{ date: '2026-01-11', count: 10 }] }),
    );
    expect(worked.todayIsRest).toBe(false);
    expect(worked.total).toBe(10);
  });

  it('reports ahead, on track and behind relative to the plan', () => {
    const perDay = 12000 / 365;
    const make = (total: number) =>
      computeStats(base({ today: '2026-01-31', sessions: [{ date: '2026-01-31', count: total }] }));
    expect(make(Math.round(perDay * 31 + perDay * 2)).status).toBe('ahead');
    expect(make(Math.round(perDay * 31)).status).toBe('on-track');
    expect(make(0).status).toBe('behind');
  });

  it('is complete once the goal is reached', () => {
    const stats = computeStats(
      base({
        settings: { year: 2026, goal: 100, restWeekdays: [] },
        sessions: [{ date: '2026-01-03', count: 120 }],
      }),
    );
    expect(stats.status).toBe('complete');
    expect(stats.completedOn).toBe('2026-01-03');
    expect(stats.remaining).toBe(0);
    expect(stats.percent).toBe(100);
    expect(stats.dailyTarget).toBe(0);
  });

  it('projects the year end from the pace', () => {
    const sessions = Array.from({ length: 10 }, (_, i) => ({
      date: `2026-01-${String(i + 1).padStart(2, '0')}`,
      count: 40,
    }));
    const stats = computeStats(base({ sessions, today: '2026-01-10' }));
    expect(stats.averagePace).toBe(40);
    expect(stats.recentPace).toBe(40);
    // 400 done, 355 future days at 40/day.
    expect(stats.primaryProjection.finalTotal).toBe(400 + 355 * 40);
    expect(stats.primaryProjection.reachesGoal).toBe(true);
    expect(stats.primaryProjection.completionDate).not.toBeNull();
  });

  it('flags a pace that misses the goal', () => {
    const sessions = Array.from({ length: 10 }, (_, i) => ({
      date: `2026-01-${String(i + 1).padStart(2, '0')}`,
      count: 10,
    }));
    const stats = computeStats(base({ sessions, today: '2026-01-10' }));
    expect(stats.primaryProjection.reachesGoal).toBe(false);
    expect(stats.primaryProjection.completionDate).toBeNull();
  });

  it('does not let an empty today drag the pace down', () => {
    const sessions = [
      { date: '2026-01-08', count: 30 },
      { date: '2026-01-09', count: 30 },
    ];
    const stats = computeStats(base({ sessions, today: '2026-01-10' }));
    // Jan 1–9 are the happened days: 60 over 9 days.
    expect(stats.averagePace).toBeCloseTo(60 / 9);
    const recent = computeStats(base({ sessions, today: '2026-01-10' })).recentPace;
    expect(recent).toBeCloseTo(60 / 9);
  });

  it('uses only the last 14 days for the recent pace', () => {
    const stats = computeStats(
      base({
        today: '2026-03-31',
        sessions: [
          { date: '2026-01-05', count: 1000 },
          { date: '2026-03-30', count: 14 },
        ],
      }),
    );
    // Today is empty, so the window holds the 13 days before it.
    expect(stats.recentPace).toBeCloseTo(14 / 13);
    expect(stats.averagePace!).toBeGreaterThan(stats.recentPace!);
  });

  it('builds a projection series ending at the projected total', () => {
    const stats = computeStats(base({ sessions: [{ date: '2026-01-10', count: 50 }] }));
    const last = stats.projectionSeries.at(-1)!;
    expect(last.date).toBe('2026-12-31');
    expect(Math.round(last.value)).toBe(stats.primaryProjection.finalTotal);
    expect(stats.projectionSeries[0].date).toBe('2026-01-10');
  });

  it('handles a leap year', () => {
    const stats = computeStats(
      base({ settings: { year: 2028, goal: 12000, restWeekdays: [] }, today: '2028-01-01' }),
    );
    expect(stats.days).toHaveLength(366);
    expect(stats.plannedPerDay).toBeCloseTo(12000 / 366);
  });

  it('tracks a custom period that crosses the calendar year', () => {
    const settings = { year: 2026, startDate: '2026-11-15', goal: 12000, restWeekdays: [] };
    const stats = computeStats(
      base({
        settings,
        today: '2026-12-01',
        sessions: [
          { date: '2026-11-14', count: 999 },
          { date: '2026-11-15', count: 40 },
          { date: '2027-01-02', count: 30 },
          { date: '2027-11-15', count: 999 },
        ],
      }),
    );
    expect(stats.phase).toBe('running');
    expect(stats.days[0].date).toBe('2026-11-15');
    expect(stats.days.at(-1)!.date).toBe('2027-11-14');
    expect(stats.days).toHaveLength(365);
    expect(stats.total).toBe(70);
    expect(stats.sessionCount).toBe(2);
    expect(stats.calendarDaysLeft).toBe(349);
  });

  it('knows the phase of a custom period', () => {
    const settings = { year: 2026, startDate: '2026-03-15', goal: 12000, restWeekdays: [] };
    expect(computeStats(base({ settings, today: '2026-03-14' })).phase).toBe('upcoming');
    expect(computeStats(base({ settings, today: '2026-03-15' })).phase).toBe('running');
    expect(computeStats(base({ settings, today: '2027-03-14' })).phase).toBe('running');
    expect(computeStats(base({ settings, today: '2027-03-15' })).phase).toBe('ended');
  });

  it('handles a year that has not started or has ended', () => {
    const upcoming = computeStats(base({ today: '2025-12-20' }));
    expect(upcoming.phase).toBe('upcoming');
    expect(upcoming.status).toBe('upcoming');

    const missed = computeStats(
      base({ today: '2027-02-01', sessions: [{ date: '2026-05-01', count: 50 }] }),
    );
    expect(missed.phase).toBe('ended');
    expect(missed.status).toBe('missed');
    expect(missed.calendarDaysLeft).toBe(0);
    expect(missed.projectionSeries).toEqual([]);
  });

  it('falls back to every day when all weekdays are rest days', () => {
    const stats = computeStats(
      base({ settings: { year: 2026, goal: 12000, restWeekdays: [0, 1, 2, 3, 4, 5, 6] } }),
    );
    expect(stats.plannedPerDay).toBeCloseTo(12000 / 365);
    expect(Number.isFinite(stats.dailyTarget)).toBe(true);
  });

  describe('streaks', () => {
    const day = (d: number) => ({ date: `2026-01-${String(d).padStart(2, '0')}`, count: 10 });

    it('counts consecutive days with pushups', () => {
      const stats = computeStats(base({ sessions: [day(7), day(8), day(9), day(10)] }));
      expect(stats.streaks).toEqual({ current: 4, best: 4 });
    });

    it('keeps the streak alive while today is still empty', () => {
      const stats = computeStats(base({ sessions: [day(7), day(8), day(9)] }));
      expect(stats.streaks.current).toBe(3);
    });

    it('breaks on a missed active day', () => {
      const stats = computeStats(
        base({ sessions: [day(2), day(3), day(4), day(5), day(8), day(9)] }),
      );
      expect(stats.streaks.current).toBe(2);
      expect(stats.streaks.best).toBe(4);
    });

    it('does not break on rest days', () => {
      // Jan 3 is a Saturday, Jan 4 a Sunday.
      const settings = { year: 2026, goal: 12000, restWeekdays: [6, 0] };
      const stats = computeStats(
        base({ settings, sessions: [day(1), day(2), day(5), day(6)], today: '2026-01-06' }),
      );
      expect(stats.streaks).toEqual({ current: 4, best: 4 });
    });

    it('does not break on one-off rest dates', () => {
      const stats = computeStats(
        base({ restDates: ['2026-01-08'], sessions: [day(7), day(9), day(10)] }),
      );
      expect(stats.streaks.current).toBe(3);
    });
  });
});
