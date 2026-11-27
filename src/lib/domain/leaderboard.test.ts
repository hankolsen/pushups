import { describe, expect, it } from 'vitest';
import {
  diffPublished,
  rankMembers,
  windowStart,
  type DayInput,
  type MemberInput,
} from './leaderboard';

const today = '2026-03-15';

const members: MemberInput[] = [
  { memberId: 'a', name: 'Ann' },
  { memberId: 'b', name: 'Ben' },
  { memberId: 'c', name: 'Cy' },
];

const rank = (
  days: DayInput[],
  window: Parameters<typeof rankMembers>[0]['window'],
  list = members,
) => rankMembers({ members: list, days, window, today });

describe('windowStart', () => {
  it('starts each window on the right day', () => {
    expect(windowStart('today', today)).toBe('2026-03-15');
    expect(windowStart('7d', today)).toBe('2026-03-09');
    expect(windowStart('30d', today)).toBe('2026-02-14');
    expect(windowStart('year', today)).toBe('2026-01-01');
    expect(windowStart('all', today)).toBeNull();
  });
});

describe('rankMembers', () => {
  it('ranks by pushups in the window, most first', () => {
    const days: DayInput[] = [
      { memberId: 'a', date: '2026-03-15', count: 20 },
      { memberId: 'b', date: '2026-03-15', count: 50 },
      { memberId: 'b', date: '2026-03-10', count: 10 },
      { memberId: 'c', date: '2026-03-14', count: 5 },
    ];
    const standings = rank(days, '7d');
    expect(standings.map((s) => [s.name, s.total, s.rank])).toEqual([
      ['Ben', 60, 1],
      ['Ann', 20, 2],
      ['Cy', 5, 3],
    ]);
  });

  it('only counts days inside the window', () => {
    const days: DayInput[] = [
      { memberId: 'a', date: '2026-03-15', count: 10 },
      { memberId: 'a', date: '2026-03-14', count: 30 },
      { memberId: 'a', date: '2025-12-31', count: 100 },
    ];
    const total = (window: Parameters<typeof rank>[1]) => rank(days, window)[0].total;
    expect(total('today')).toBe(10);
    expect(total('7d')).toBe(40);
    expect(total('year')).toBe(40);
    expect(total('all')).toBe(140);
  });

  it('lists members with nothing yet, tied at the bottom', () => {
    const standings = rank([{ memberId: 'a', date: today, count: 5 }], 'today');
    expect(standings.map((s) => [s.name, s.rank])).toEqual([
      ['Ann', 1],
      ['Ben', 2],
      ['Cy', 2],
    ]);
  });

  it('shares a rank between equal totals and skips the next one', () => {
    const days: DayInput[] = [
      { memberId: 'a', date: today, count: 10 },
      { memberId: 'b', date: today, count: 10 },
      { memberId: 'c', date: today, count: 4 },
    ];
    expect(rank(days, 'today').map((s) => s.rank)).toEqual([1, 1, 3]);
  });

  it('breaks ties by streak', () => {
    const days: DayInput[] = [
      { memberId: 'a', date: today, count: 10 },
      { memberId: 'b', date: today, count: 5 },
      { memberId: 'b', date: '2026-03-14', count: 5 },
    ];
    const standings = rank(days, 'all', members.slice(0, 2));
    expect(standings.map((s) => s.name)).toEqual(['Ben', 'Ann']);
    expect(standings.map((s) => s.rank)).toEqual([1, 1]);
  });

  it('names members that have days but no profile row', () => {
    const standings = rank([{ memberId: 'z', date: today, count: 5 }], 'today', []);
    expect(standings).toHaveLength(1);
    expect(standings[0].name).toBe('Someone');
  });

  it('reports today and the streak', () => {
    const days: DayInput[] = [
      { memberId: 'a', date: '2026-03-15', count: 3 },
      { memberId: 'a', date: '2026-03-14', count: 3 },
      { memberId: 'a', date: '2026-03-13', count: 3 },
      { memberId: 'a', date: '2026-03-11', count: 3 },
    ];
    const ann = rank(days, 'all')[0];
    expect(ann.today).toBe(3);
    expect(ann.streak).toBe(3);
  });

  it("keeps yesterday's streak alive while today is empty", () => {
    const days: DayInput[] = [
      { memberId: 'a', date: '2026-03-14', count: 3 },
      { memberId: 'a', date: '2026-03-13', count: 3 },
    ];
    const ann = rank(days, 'all')[0];
    expect(ann.today).toBe(0);
    expect(ann.streak).toBe(2);
  });

  it('has no streak after a missed day', () => {
    const ann = rank([{ memberId: 'a', date: '2026-03-12', count: 3 }], 'all')[0];
    expect(ann.streak).toBe(0);
  });
});

describe('diffPublished', () => {
  it('publishes everything when nothing is published', () => {
    const local = new Map([
      ['2026-03-14', 10],
      ['2026-03-15', 20],
    ]);
    expect(diffPublished(local, new Map())).toEqual({
      upsert: [
        { date: '2026-03-14', count: 10 },
        { date: '2026-03-15', count: 20 },
      ],
      remove: [],
    });
  });

  it('writes nothing when the group is up to date', () => {
    const same = new Map([['2026-03-15', 20]]);
    expect(diffPublished(same, new Map(same))).toEqual({ upsert: [], remove: [] });
  });

  it('updates changed days and removes ones that are gone or zero', () => {
    const local = new Map([
      ['2026-03-13', 0],
      ['2026-03-14', 15],
      ['2026-03-15', 20],
    ]);
    const published = new Map([
      ['2026-03-12', 5],
      ['2026-03-13', 7],
      ['2026-03-14', 10],
      ['2026-03-15', 20],
    ]);
    expect(diffPublished(local, published)).toEqual({
      upsert: [{ date: '2026-03-14', count: 15 }],
      remove: ['2026-03-12', '2026-03-13'],
    });
  });
});
