import { addDays, yearOf, yearStart, type DateString } from './dates';

export const WINDOWS = [
  { id: 'today', label: 'Today' },
  { id: '7d', label: '7 days' },
  { id: '30d', label: '30 days' },
  { id: 'year', label: 'This year' },
  { id: 'all', label: 'All time' },
] as const;

export type Window = (typeof WINDOWS)[number]['id'];

export interface MemberInput {
  memberId: string;
  name: string;
}

export interface DayInput {
  memberId: string;
  date: DateString;
  count: number;
}

export interface Standing {
  /** Members with the same total share a rank. */
  rank: number;
  memberId: string;
  name: string;
  total: number;
  today: number;
  /** Days in a row with pushups, ending today or, while today is still empty, yesterday. */
  streak: number;
}

export const UNKNOWN_MEMBER_NAME = 'Someone';

/**
 * The first date a window counts, or null for all time. Windows have no end date:
 * a member in a later time zone may already be on tomorrow, and that still counts.
 */
export const windowStart = (window: Window, today: DateString): DateString | null => {
  switch (window) {
    case 'today':
      return today;
    case '7d':
      return addDays(today, -6);
    case '30d':
      return addDays(today, -29);
    case 'year':
      return yearStart(yearOf(today));
    case 'all':
      return null;
  }
};

const streakOf = (counts: ReadonlyMap<DateString, number>, today: DateString): number => {
  let day = (counts.get(today) ?? 0) > 0 ? today : addDays(today, -1);
  let streak = 0;
  while ((counts.get(day) ?? 0) > 0) {
    streak++;
    day = addDays(day, -1);
  }
  return streak;
};

/** Everyone in the group ranked by pushups inside the window. Most pushups first. */
export const rankMembers = ({
  members,
  days,
  window,
  today,
}: {
  members: readonly MemberInput[];
  days: readonly DayInput[];
  window: Window;
  today: DateString;
}): Standing[] => {
  const names = new Map<string, string>();
  for (const member of members) names.set(member.memberId, member.name);

  const countsByMember = new Map<string, Map<DateString, number>>();
  for (const day of days) {
    const counts = countsByMember.get(day.memberId) ?? new Map<DateString, number>();
    counts.set(day.date, (counts.get(day.date) ?? 0) + day.count);
    countsByMember.set(day.memberId, counts);
    if (!names.has(day.memberId)) names.set(day.memberId, UNKNOWN_MEMBER_NAME);
  }

  const start = windowStart(window, today);
  const standings = [...names].map(([memberId, name]) => {
    const counts = countsByMember.get(memberId) ?? new Map<DateString, number>();
    let total = 0;
    for (const [date, count] of counts) {
      if (start === null || date >= start) total += count;
    }
    return {
      memberId,
      name,
      total,
      today: counts.get(today) ?? 0,
      streak: streakOf(counts, today),
    };
  });

  standings.sort(
    (a, b) =>
      b.total - a.total ||
      b.streak - a.streak ||
      a.name.localeCompare(b.name) ||
      (a.memberId < b.memberId ? -1 : 1),
  );

  let rank = 0;
  return standings.map((standing, index) => {
    if (index === 0 || standing.total !== standings[index - 1].total) rank = index + 1;
    return { ...standing, rank };
  });
};

/**
 * What to write to keep the published daily totals equal to the local ones.
 * Dates the group already has with the right count are left alone, because every
 * write adds to the group's append-only history.
 */
export const diffPublished = (
  local: ReadonlyMap<DateString, number>,
  published: ReadonlyMap<DateString, number>,
): { upsert: { date: DateString; count: number }[]; remove: DateString[] } => {
  const upsert: { date: DateString; count: number }[] = [];
  for (const [date, count] of local) {
    if (count > 0 && published.get(date) !== count) upsert.push({ date, count });
  }
  const remove = [...published.keys()].filter((date) => (local.get(date) ?? 0) <= 0);
  return { upsert, remove };
};
