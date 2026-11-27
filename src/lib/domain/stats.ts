import { addDays, clampDate, diffDays, eachDay, periodOf, weekday, type DateString } from './dates';

export const DEFAULT_GOAL = 12_000;
export const RECENT_WINDOW_DAYS = 14;

export interface SessionInput {
  date: DateString;
  count: number;
}

export interface SettingsInput {
  year: number;
  /** First day of a custom year-long period. Without it the period is the calendar `year`. */
  startDate?: DateString | null;
  goal: number;
  /** 0 = Sunday … 6 = Saturday. */
  restWeekdays: readonly number[];
}

export interface StatsInput {
  sessions: readonly SessionInput[];
  settings: SettingsInput;
  /** Individual days off, on top of the weekly rest days. */
  restDates: readonly DateString[];
  today: DateString;
}

export type Phase = 'upcoming' | 'running' | 'ended';
export type Status = 'upcoming' | 'complete' | 'missed' | 'ahead' | 'on-track' | 'behind';

export interface DayPoint {
  date: DateString;
  count: number;
  /** Pushups done up to and including this day. */
  cumulative: number;
  /** Where an even plan over all active days says the total should be. */
  ideal: number;
  rest: boolean;
  future: boolean;
}

export interface Projection {
  /** Pushups per active day this projection assumes, or null without data. */
  pace: number | null;
  /** Year-end total if that pace continues. */
  finalTotal: number | null;
  reachesGoal: boolean;
  /** The day the goal is reached at that pace, within the year. */
  completionDate: DateString | null;
}

export interface Streaks {
  current: number;
  best: number;
}

export interface Stats {
  phase: Phase;
  status: Status;
  today: DateString;
  goal: number;
  total: number;
  remaining: number;
  percent: number;
  doneToday: number;
  todayIsRest: boolean;
  /** Pushups to do today to stay on the plan to the goal. */
  dailyTarget: number;
  leftToday: number;
  /** The daily target from tomorrow on, if today's is done. */
  nextDayTarget: number | null;
  /** Where an even plan says the total should be by the end of today. */
  expectedToday: number;
  /** Positive when ahead of the plan, negative when behind. */
  delta: number;
  /** The even share of the goal for one active day. */
  plannedPerDay: number;
  calendarDaysLeft: number;
  activeDaysLeft: number;
  averagePace: number | null;
  recentPace: number | null;
  projectionAverage: Projection;
  projectionRecent: Projection;
  /** The projection shown in charts: recent pace if there is one, else the average. */
  primaryProjection: Projection;
  completedOn: DateString | null;
  sessionCount: number;
  bestDay: { date: DateString; count: number } | null;
  streaks: Streaks;
  days: DayPoint[];
  /** Cumulative projection for each day from today to year end. */
  projectionSeries: { date: DateString; value: number }[];
}

export const computeStats = ({
  sessions,
  settings,
  restDates,
  today: rawToday,
}: StatsInput): Stats => {
  const { goal } = settings;
  const { start, end } = periodOf(settings);
  const today = clampDate(rawToday, start, end);
  const phase: Phase = rawToday < start ? 'upcoming' : rawToday > end ? 'ended' : 'running';

  const counts = new Map<DateString, number>();
  let sessionCount = 0;
  for (const session of sessions) {
    if (session.date < start || session.date > end) continue;
    counts.set(session.date, (counts.get(session.date) ?? 0) + session.count);
    sessionCount++;
  }

  const restWeekdays = new Set(settings.restWeekdays);
  const restDateSet = new Set(restDates);
  const dates = eachDay(start, end);

  let isRest = (date: DateString) => restWeekdays.has(weekday(date)) || restDateSet.has(date);
  if (dates.every(isRest)) isRest = () => false;

  const plannedActiveDays = dates.filter((date) => !isRest(date)).length;
  const plannedPerDay = goal / plannedActiveDays;
  const doneToday = counts.get(today) ?? 0;

  // A day counts for pace once it has happened, but today only once it has pushups.
  const hasHappened = (date: DateString) => date < today || (date === today && doneToday > 0);
  const isActive = (date: DateString) => !isRest(date) || (counts.get(date) ?? 0) > 0;

  let cumulative = 0;
  let plannedActive = 0;
  const days: DayPoint[] = dates.map((date) => {
    const count = counts.get(date) ?? 0;
    cumulative += count;
    const rest = isRest(date);
    if (!rest) plannedActive++;
    return {
      date,
      count,
      cumulative,
      ideal: plannedPerDay * plannedActive,
      rest,
      future: date > today,
    };
  });

  const total = cumulative;
  const todayPoint = days[diffDays(start, today)];
  const expectedToday = todayPoint.ideal;
  const delta = total - expectedToday;
  const remaining = Math.max(0, goal - total);

  const todayIsActive = isActive(today);
  const futureDays = days.filter((day) => day.future);
  const futureActiveDays = futureDays.filter((day) => !day.rest);
  const activeDaysLeft = futureActiveDays.length + (todayIsActive && phase !== 'ended' ? 1 : 0);

  const totalBeforeToday = total - doneToday;
  const neededFromToday = Math.max(0, goal - totalBeforeToday);
  const dailyTarget =
    activeDaysLeft > 0 ? Math.ceil(neededFromToday / activeDaysLeft) : neededFromToday;
  const leftToday = todayIsActive ? Math.max(0, dailyTarget - doneToday) : 0;
  const nextDayTarget =
    futureActiveDays.length > 0 ? Math.ceil(remaining / futureActiveDays.length) : null;

  const paceOver = (window: DayPoint[]): number | null => {
    const happened = window.filter((day) => hasHappened(day.date) && isActive(day.date));
    if (happened.length === 0) return null;
    return happened.reduce((sum, day) => sum + day.count, 0) / happened.length;
  };
  const averagePace = paceOver(days);
  const recentStart = addDays(today, -(RECENT_WINDOW_DAYS - 1));
  const recentPace = paceOver(days.filter((day) => day.date >= recentStart && day.date <= today));

  const completedOn = days.find((day) => day.cumulative >= goal)?.date ?? null;
  const todayRemainder = (pace: number) => (todayIsActive ? Math.max(0, pace - doneToday) : 0);

  const project = (pace: number | null): Projection => {
    if (pace == null) {
      return { pace, finalTotal: null, reachesGoal: false, completionDate: null };
    }
    const finalTotal = Math.round(
      total + (phase === 'ended' ? 0 : todayRemainder(pace) + pace * futureActiveDays.length),
    );
    if (completedOn) {
      return {
        pace,
        finalTotal: Math.max(finalTotal, goal),
        reachesGoal: true,
        completionDate: completedOn,
      };
    }
    let completionDate: DateString | null = null;
    if (phase !== 'ended' && pace > 0) {
      let running = total + todayRemainder(pace);
      if (running >= goal) completionDate = today;
      for (const day of futureDays) {
        if (completionDate) break;
        if (day.rest) continue;
        running += pace;
        if (running >= goal) completionDate = day.date;
      }
    }
    return { pace, finalTotal, reachesGoal: finalTotal >= goal, completionDate };
  };

  const projectionAverage = project(averagePace);
  const projectionRecent = project(recentPace);
  const primaryProjection = recentPace != null ? projectionRecent : projectionAverage;

  const projectionSeries: Stats['projectionSeries'] = [];
  if (phase !== 'ended') {
    const pace = primaryProjection.pace;
    let running = total + (pace == null ? 0 : todayRemainder(pace));
    projectionSeries.push({ date: today, value: running });
    for (const day of futureDays) {
      if (pace != null && !day.rest) running += pace;
      projectionSeries.push({ date: day.date, value: running });
    }
  }

  let status: Status;
  if (phase === 'upcoming') status = 'upcoming';
  else if (total >= goal) status = 'complete';
  else if (phase === 'ended') status = 'missed';
  else if (delta > plannedPerDay) status = 'ahead';
  else if (delta >= -plannedPerDay) status = 'on-track';
  else status = 'behind';

  let bestDay: Stats['bestDay'] = null;
  for (const [date, count] of counts) {
    if (!bestDay || count > bestDay.count) bestDay = { date, count };
  }

  return {
    phase,
    status,
    today,
    goal,
    total,
    remaining,
    percent: goal > 0 ? Math.min(100, (total / goal) * 100) : 0,
    doneToday,
    todayIsRest: isRest(today) && doneToday === 0,
    dailyTarget,
    leftToday,
    nextDayTarget,
    expectedToday,
    delta,
    plannedPerDay,
    calendarDaysLeft: phase === 'ended' ? 0 : diffDays(today, end) + 1,
    activeDaysLeft,
    averagePace,
    recentPace,
    projectionAverage,
    projectionRecent,
    primaryProjection,
    completedOn,
    sessionCount,
    bestDay,
    streaks: computeStreaks(days, today, doneToday),
    days,
    projectionSeries,
  };
};

/**
 * A streak is a run of days with pushups. Rest days neither add to nor break
 * it, and today's empty slot never breaks it while the day is still open.
 */
const computeStreaks = (
  days: readonly DayPoint[],
  today: DateString,
  doneToday: number,
): Streaks => {
  let best = 0;
  let run = 0;
  for (const day of days) {
    if (day.date > today) break;
    if (day.count > 0) {
      run++;
      best = Math.max(best, run);
    } else if (!day.rest && !(day.date === today && doneToday === 0)) {
      run = 0;
    }
  }

  let current = 0;
  for (let i = days.findIndex((day) => day.date === today); i >= 0; i--) {
    const day = days[i];
    if (day.count > 0) current++;
    else if (day.rest || day.date === today) continue;
    else break;
  }

  return { current, best };
};
