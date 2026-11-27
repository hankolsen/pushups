/**
 * Calendar dates are plain `YYYY-MM-DD` strings in the user's local time zone.
 * All arithmetic goes through UTC so daylight saving never shifts a day.
 */
export type DateString = string;

const MS_PER_DAY = 86_400_000;

const pad = (n: number, width = 2) => String(n).padStart(width, '0');

export const formatYmd = (year: number, month: number, day: number): DateString =>
  `${pad(year, 4)}-${pad(month)}-${pad(day)}`;

/** The local calendar date of a `Date`. */
export const toDateString = (date: Date = new Date()): DateString =>
  formatYmd(date.getFullYear(), date.getMonth() + 1, date.getDate());

export const isDateString = (value: string): boolean => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(value);
};

const toUtcMs = (date: DateString): number => Date.parse(`${date}T00:00:00Z`);

const fromUtcMs = (ms: number): DateString => new Date(ms).toISOString().slice(0, 10);

export const addDays = (date: DateString, days: number): DateString =>
  fromUtcMs(toUtcMs(date) + days * MS_PER_DAY);

/** Whole days from `from` to `to` (negative when `to` is earlier). */
export const diffDays = (from: DateString, to: DateString): number =>
  Math.round((toUtcMs(to) - toUtcMs(from)) / MS_PER_DAY);

/** 0 = Sunday … 6 = Saturday. */
export const weekday = (date: DateString): number => new Date(toUtcMs(date)).getUTCDay();

export const yearOf = (date: DateString): number => Number(date.slice(0, 4));

export const isLeapYear = (year: number): boolean =>
  (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;

export const daysInYear = (year: number): number => (isLeapYear(year) ? 366 : 365);

export const yearStart = (year: number): DateString => formatYmd(year, 1, 1);

export const yearEnd = (year: number): DateString => formatYmd(year, 12, 31);

/** The same month and day one year on. 29 Feb rolls over to 1 Mar when the next year has no leap day. */
export const addYear = (date: DateString, years = 1): DateString =>
  fromUtcMs(
    Date.UTC(
      Number(date.slice(0, 4)) + years,
      Number(date.slice(5, 7)) - 1,
      Number(date.slice(8, 10)),
    ),
  );

/** The last day of the year-long period that starts on `start`. */
export const periodEnd = (start: DateString): DateString => addDays(addYear(start), -1);

export interface Period {
  start: DateString;
  end: DateString;
}

/** The tracked period: one year from `startDate`, or the calendar `year` when there is no start date. */
export const periodOf = ({
  year,
  startDate,
}: {
  year: number;
  startDate?: DateString | null;
}): Period => {
  const start = startDate ?? yearStart(year);
  return { start, end: periodEnd(start) };
};

/** `period` moved forward by whole years until it no longer ended before `today`. */
export const periodContaining = (period: Period, today: DateString): Period => {
  let start = period.start;
  while (periodEnd(start) < today) start = addYear(start);
  return { start, end: periodEnd(start) };
};

/** Every date from `from` to `to`, inclusive. Empty when `to` is before `from`. */
export const eachDay = (from: DateString, to: DateString): DateString[] => {
  const count = diffDays(from, to) + 1;
  return Array.from({ length: Math.max(0, count) }, (_, i) => addDays(from, i));
};

export const clampDate = (date: DateString, min: DateString, max: DateString): DateString =>
  date < min ? min : date > max ? max : date;

/** The Monday on or before `date`. */
export const startOfWeek = (date: DateString): DateString =>
  addDays(date, -((weekday(date) + 6) % 7));
