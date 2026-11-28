import { describe, expect, it } from 'vitest';
import { newSessions, parseImport, toCsv, toJson } from './exchange';

describe('exchange', () => {
  it('round-trips JSON', () => {
    const json = toJson({
      settings: { year: 2026, startDate: null, goal: 12000, restWeekdays: [0] },
      sessions: [
        { date: '2026-01-02', count: 20 },
        { date: '2026-01-02', count: 15 },
      ],
      restDays: ['2026-01-05'],
    });
    const parsed = parseImport(json);
    expect(parsed.problems).toEqual([]);
    expect(parsed.sessions).toHaveLength(2);
    expect(parsed.restDays).toEqual(['2026-01-05']);
    expect(parsed.settings).toEqual({
      year: 2026,
      startDate: null,
      goal: 12000,
      restWeekdays: [0],
    });
  });

  it('round-trips a custom start date', () => {
    const json = toJson({
      settings: { year: 2026, startDate: '2026-03-15', goal: 12000, restWeekdays: [] },
      sessions: [],
      restDays: [],
    });
    expect(parseImport(json).settings?.startDate).toBe('2026-03-15');
  });

  it('imports settings from files without a start date', () => {
    const legacy = JSON.stringify({
      settings: { year: 2025, goal: 100, restWeekdays: [] },
      sessions: [],
    });
    expect(parseImport(legacy).settings).toEqual({
      year: 2025,
      startDate: null,
      goal: 100,
      restWeekdays: [],
    });
    const bad = JSON.stringify({
      settings: { year: 2025, startDate: 'soon', goal: 100, restWeekdays: [] },
      sessions: [],
    });
    expect(parseImport(bad).settings?.startDate).toBeNull();
  });

  it('skips settings the database would reject', () => {
    for (const bad of [
      { year: 1999, goal: 100 },
      { year: 2025, goal: 0 },
    ]) {
      const json = JSON.stringify({ settings: { ...bad, restWeekdays: [] }, sessions: [] });
      const parsed = parseImport(json);
      expect(parsed.settings).toBeNull();
      expect(parsed.problems).toHaveLength(1);
    }
  });

  it('round-trips CSV', () => {
    const csv = toCsv([
      { date: '2026-01-02', count: 20 },
      { date: '2026-01-03', count: 25 },
    ]);
    expect(csv).toBe('date,count\n2026-01-02,20\n2026-01-03,25\n');
    expect(parseImport(csv).sessions).toEqual([
      { date: '2026-01-02', count: 20 },
      { date: '2026-01-03', count: 25 },
    ]);
  });

  it('reports bad CSV rows and keeps the good ones', () => {
    const parsed = parseImport(
      'date,count\n2026-01-02,20\nfoo,10\n2026-01-03,-4\n2026-01-04,abc\r\n',
    );
    expect(parsed.sessions).toEqual([{ date: '2026-01-02', count: 20 }]);
    expect(parsed.problems).toHaveLength(3);
  });

  it('rejects broken JSON and wrong shapes', () => {
    expect(parseImport('{ nope').problems).toHaveLength(1);
    expect(parseImport('[1,2]').problems).toHaveLength(1);
    expect(parseImport('{"hello":1}').problems).toHaveLength(1);
  });

  it('skips invalid sessions in JSON', () => {
    const parsed = parseImport(
      JSON.stringify({
        sessions: [
          { date: '2026-02-30', count: 5 },
          { date: '2026-02-03', count: 5.5 },
          { date: '2026-02-03', count: 5 },
        ],
      }),
    );
    expect(parsed.sessions).toEqual([{ date: '2026-02-03', count: 5 }]);
    expect(parsed.problems).toHaveLength(2);
  });

  it('finds only sessions that are not already stored', () => {
    const existing = [
      { date: '2026-01-02', count: 20 },
      { date: '2026-01-02', count: 20 },
    ];
    const incoming = [
      { date: '2026-01-02', count: 20 },
      { date: '2026-01-02', count: 20 },
      { date: '2026-01-02', count: 20 },
      { date: '2026-01-03', count: 10 },
    ];
    expect(newSessions(existing, incoming)).toEqual([
      { date: '2026-01-02', count: 20 },
      { date: '2026-01-03', count: 10 },
    ]);
    expect(newSessions(incoming, incoming)).toEqual([]);
  });
});
