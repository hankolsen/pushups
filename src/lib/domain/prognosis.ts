import type { DateString } from './dates';
import type { Stats } from './stats';

export type Prognosis =
  | { kind: 'upcoming' }
  | { kind: 'complete'; completedOn: DateString | null; total: number }
  | { kind: 'missed'; total: number; shortfall: number }
  | { kind: 'no-data'; dailyTarget: number }
  | {
      kind: 'on-pace';
      finalTotal: number;
      surplus: number;
      completionDate: DateString | null;
      pace: number;
    }
  | {
      kind: 'short';
      finalTotal: number;
      shortfall: number;
      pace: number;
      requiredPace: number;
    };

/** The one-line story of where the year is heading, as data for the UI to word. */
export const prognosisOf = (stats: Stats): Prognosis => {
  if (stats.status === 'upcoming') return { kind: 'upcoming' };
  if (stats.status === 'complete') {
    return { kind: 'complete', completedOn: stats.completedOn, total: stats.total };
  }
  if (stats.status === 'missed') {
    return { kind: 'missed', total: stats.total, shortfall: stats.remaining };
  }

  const { pace, finalTotal, reachesGoal, completionDate } = stats.primaryProjection;
  if (pace == null || finalTotal == null || stats.total === 0) {
    return { kind: 'no-data', dailyTarget: stats.dailyTarget };
  }
  if (reachesGoal) {
    return {
      kind: 'on-pace',
      finalTotal,
      surplus: finalTotal - stats.goal,
      completionDate,
      pace,
    };
  }
  return {
    kind: 'short',
    finalTotal,
    shortfall: stats.goal - finalTotal,
    pace,
    requiredPace: stats.nextDayTarget ?? stats.dailyTarget,
  };
};
