import type { ISODate } from './types';

/**
 * All date logic is pure and operates on the user's *local* calendar day.
 * A "day" is the local YYYY-MM-DD. This is what makes the 11:58pm edge case
 * correct: a star lit at 23:58 belongs to that calendar day; one lit at 00:01
 * belongs to the next. Rollover is simply "the local date changed".
 */

const pad = (n: number): string => String(n).padStart(2, '0');

/** Convert a Date to its local-calendar ISODate (not UTC). */
export function toISODate(date: Date): ISODate {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** The local ISODate for a given moment (defaults to now). */
export function todayISO(now: Date = new Date()): ISODate {
  return toISODate(now);
}

/** Parse an ISODate into a Date at local midnight. */
export function fromISODate(iso: ISODate): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Add (or subtract) whole days to an ISODate, staying in local time. */
export function addDays(iso: ISODate, days: number): ISODate {
  const d = fromISODate(iso);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

/** Whole-day difference `b - a` (calendar days, DST-safe). */
export function daysBetween(a: ISODate, b: ISODate): number {
  const ms = fromISODate(b).getTime() - fromISODate(a).getTime();
  return Math.round(ms / 86_400_000);
}

/** True when `b` is exactly the calendar day after `a`. */
export function isNextDay(a: ISODate, b: ISODate): boolean {
  return daysBetween(a, b) === 1;
}

/** True when two ISODates are the same calendar day. */
export function isSameDay(a: ISODate, b: ISODate): boolean {
  return a === b;
}

/**
 * Parse a "HH:MM" 24h local time into minutes-since-midnight.
 * Returns null if malformed.
 */
export function parseTimeToMinutes(hhmm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  return h * 60 + min;
}

/** Minutes-since-local-midnight for a moment. */
export function minutesOfDay(now: Date = new Date()): number {
  return now.getHours() * 60 + now.getMinutes();
}

/**
 * Is `now` before the golden-hour deadline today?
 * Malformed deadlines never qualify (returns false).
 */
export function isBeforeGoldenHour(goldenHour: string, now: Date = new Date()): boolean {
  const deadline = parseTimeToMinutes(goldenHour);
  if (deadline === null) return false;
  return minutesOfDay(now) < deadline;
}

/** Short human label like "Mon 13" for a day. */
export function shortLabel(iso: ISODate): string {
  const d = fromISODate(iso);
  return d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' });
}

/** The ISODate of the Monday that starts the week containing `iso`. */
export function startOfWeek(iso: ISODate): ISODate {
  const d = fromISODate(iso);
  const dow = (d.getDay() + 6) % 7; // 0 = Monday
  return addDays(iso, -dow);
}

/** The 7 ISODates (Mon..Sun) of the week containing `iso`. */
export function weekDays(iso: ISODate): ISODate[] {
  const start = startOfWeek(iso);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}
