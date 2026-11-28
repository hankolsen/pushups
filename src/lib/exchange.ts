import { isDateString, type DateString } from './domain/dates';

export interface ExportSession {
  date: DateString;
  count: number;
}

export interface ExportData {
  app: 'pushups';
  version: 1;
  exportedAt: string;
  settings: {
    year: number;
    startDate: DateString | null;
    goal: number;
    restWeekdays: number[];
  } | null;
  sessions: ExportSession[];
  restDays: DateString[];
}

export interface ParsedImport {
  sessions: ExportSession[];
  restDays: DateString[];
  settings: ExportData['settings'];
  /** Human-readable problems; the rows that caused them were skipped. */
  problems: string[];
}

export const MAX_COUNT = 5000;

const isValidCount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= MAX_COUNT;

export const toJson = (
  data: Omit<ExportData, 'app' | 'version' | 'exportedAt'>,
  now = new Date(),
): string => {
  const payload: ExportData = {
    app: 'pushups',
    version: 1,
    exportedAt: now.toISOString(),
    ...data,
  };
  return JSON.stringify(payload, null, 2);
};

export const toCsv = (sessions: readonly ExportSession[]): string =>
  ['date,count', ...sessions.map((s) => `${s.date},${s.count}`)].join('\n') + '\n';

const parseCsv = (text: string): ParsedImport => {
  const result: ParsedImport = { sessions: [], restDays: [], settings: null, problems: [] };
  const lines = text.split(/\r?\n/);
  lines.forEach((raw, index) => {
    const line = raw.trim();
    if (line === '') return;
    const [dateCell = '', countCell = ''] = line
      .split(/[,;\t]/)
      .map((cell) => cell.trim().replace(/^"|"$/g, ''));
    if (index === 0 && /^date$/i.test(dateCell)) return;
    const count = Number(countCell);
    if (!isDateString(dateCell)) {
      result.problems.push(`Line ${index + 1}: "${dateCell}" is not a date (use YYYY-MM-DD).`);
    } else if (!isValidCount(count)) {
      result.problems.push(
        `Line ${index + 1}: count must be a whole number from 1 to ${MAX_COUNT}.`,
      );
    } else {
      result.sessions.push({ date: dateCell, count });
    }
  });
  return result;
};

const parseJson = (text: string): ParsedImport => {
  const result: ParsedImport = { sessions: [], restDays: [], settings: null, problems: [] };
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    result.problems.push('The file is not valid JSON.');
    return result;
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    result.problems.push('Expected a JSON object exported from this app.');
    return result;
  }
  const record = data as Record<string, unknown>;

  const sessions = Array.isArray(record.sessions) ? record.sessions : [];
  sessions.forEach((item, index) => {
    const entry = item as Partial<ExportSession> | null;
    if (typeof entry?.date === 'string' && isDateString(entry.date) && isValidCount(entry.count)) {
      result.sessions.push({ date: entry.date, count: entry.count });
    } else {
      result.problems.push(`Session ${index + 1} is invalid and was skipped.`);
    }
  });

  const restDays = Array.isArray(record.restDays) ? record.restDays : [];
  for (const item of restDays) {
    if (typeof item === 'string' && isDateString(item)) result.restDays.push(item);
    else result.problems.push(`Rest day ${JSON.stringify(item)} is invalid and was skipped.`);
  }

  const settings = record.settings as
    Partial<NonNullable<ExportData['settings']>> | null | undefined;
  // Ranges match the database schema; saving anything outside them throws.
  const inRange = (value: unknown, min: number, max: number): value is number =>
    typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
  if (
    settings &&
    inRange(settings.year, 2000, 2100) &&
    inRange(settings.goal, 1, 1_000_000) &&
    Array.isArray(settings.restWeekdays)
  ) {
    result.settings = {
      year: settings.year,
      startDate:
        typeof settings.startDate === 'string' && isDateString(settings.startDate)
          ? settings.startDate
          : null,
      goal: settings.goal,
      restWeekdays: settings.restWeekdays.filter(
        (day) => Number.isInteger(day) && day >= 0 && day <= 6,
      ),
    };
  } else if (settings) {
    result.problems.push('The settings are invalid and were skipped.');
  }

  if (!('sessions' in record) && !('restDays' in record)) {
    result.problems.push('No sessions found in this file.');
  }
  return result;
};

export const parseImport = (text: string): ParsedImport => {
  const trimmed = text.trim();
  return trimmed.startsWith('{') || trimmed.startsWith('[') ? parseJson(trimmed) : parseCsv(text);
};

const signature = (session: ExportSession) => `${session.date}|${session.count}`;

/**
 * The sessions in `incoming` that aren't already in `existing`. Identical
 * sessions are matched one-to-one, so importing the same file twice adds
 * nothing, while two real sessions of 20 on one day still import as two.
 */
export const newSessions = (
  existing: readonly ExportSession[],
  incoming: readonly ExportSession[],
): ExportSession[] => {
  const available = new Map<string, number>();
  for (const session of existing) {
    available.set(signature(session), (available.get(signature(session)) ?? 0) + 1);
  }
  return incoming.filter((session) => {
    const key = signature(session);
    const left = available.get(key) ?? 0;
    if (left > 0) {
      available.set(key, left - 1);
      return false;
    }
    return true;
  });
};
