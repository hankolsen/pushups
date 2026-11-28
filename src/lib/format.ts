import { addDays, type DateString, type Period } from './domain/dates';

const number = new Intl.NumberFormat();
const oneDecimal = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });

export const formatNumber = (value: number): string => number.format(Math.round(value));

export const formatDecimal = (value: number): string => oneDecimal.format(value);

export const formatSigned = (value: number): string =>
  value > 0 ? `+${formatNumber(value)}` : formatNumber(value);

const ordinalRules = new Intl.PluralRules('en', { type: 'ordinal' });
const ordinalSuffix: Partial<Record<Intl.LDMLPluralRule, string>> = {
  one: 'st',
  two: 'nd',
  few: 'rd',
};

/** "1st", "2nd", "13th". The app's copy is English, so the suffixes are too. */
export const formatOrdinal = (value: number): string =>
  `${value}${ordinalSuffix[ordinalRules.select(value)] ?? 'th'}`;

const toLocalDate = (date: DateString) => new Date(`${date}T12:00:00`);

export const formatDate = (
  date: DateString,
  options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' },
): string => new Intl.DateTimeFormat(undefined, options).format(toLocalDate(date));

export const formatDateLong = (date: DateString): string =>
  formatDate(date, { weekday: 'long', month: 'long', day: 'numeric' });

export const formatMonth = (date: DateString): string => formatDate(date, { month: 'short' });

const fullDate: Intl.DateTimeFormatOptions = { year: 'numeric', month: 'short', day: 'numeric' };

/** "Mar 15, 2026 – Mar 14, 2027". */
export const formatRange = ({ start, end }: Period): string =>
  `${formatDate(start, fullDate)} – ${formatDate(end, fullDate)}`;

/** "2026" for a calendar year, otherwise the full range. */
export const formatPeriod = (period: Period): string =>
  period.start.endsWith('-01-01') ? period.start.slice(0, 4) : formatRange(period);

/** "Today", "Yesterday", or the weekday and date. */
export const formatDayLabel = (date: DateString, today: DateString): string => {
  if (date === today) return 'Today';
  if (date === addDays(today, -1)) return 'Yesterday';
  return formatDate(date, { weekday: 'short', month: 'short', day: 'numeric' });
};

export const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

/** Weekday indices (0 = Sunday) in display order, Monday first. */
export const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;
