import { describe, it, expect } from 'vitest';
import {
  toISODate,
  todayISO,
  fromISODate,
  addDays,
  daysBetween,
  isNextDay,
  parseTimeToMinutes,
  isBeforeGoldenHour,
  startOfWeek,
  weekDays,
} from './dates';

describe('toISODate / fromISODate', () => {
  it('formats local calendar date, not UTC', () => {
    const d = new Date(2026, 6, 13, 23, 58); // Jul 13 2026, 23:58 local
    expect(toISODate(d)).toBe('2026-07-13');
  });

  it('round-trips through fromISODate at local midnight', () => {
    const iso = '2026-07-13';
    const d = fromISODate(iso);
    expect(d.getFullYear()).toBe(2026);
    expect(d.getMonth()).toBe(6);
    expect(d.getDate()).toBe(13);
    expect(d.getHours()).toBe(0);
    expect(toISODate(d)).toBe(iso);
  });
});

describe('11:58pm rollover edge case', () => {
  it('a task finished at 23:58 belongs to that calendar day', () => {
    const late = new Date(2026, 6, 13, 23, 58);
    expect(todayISO(late)).toBe('2026-07-13');
  });

  it('two minutes later (00:01) is the next calendar day', () => {
    const justAfter = new Date(2026, 6, 14, 0, 1);
    expect(todayISO(justAfter)).toBe('2026-07-14');
    expect(isNextDay(todayISO(new Date(2026, 6, 13, 23, 58)), todayISO(justAfter))).toBe(true);
  });
});

describe('addDays / daysBetween', () => {
  it('adds and subtracts days', () => {
    expect(addDays('2026-07-13', 1)).toBe('2026-07-14');
    expect(addDays('2026-07-13', -1)).toBe('2026-07-12');
    expect(addDays('2026-07-31', 1)).toBe('2026-08-01');
  });

  it('computes signed calendar day differences', () => {
    expect(daysBetween('2026-07-13', '2026-07-14')).toBe(1);
    expect(daysBetween('2026-07-13', '2026-07-13')).toBe(0);
    expect(daysBetween('2026-07-14', '2026-07-13')).toBe(-1);
    expect(daysBetween('2026-07-13', '2026-07-20')).toBe(7);
  });

  it('is DST-safe across a spring-forward boundary (US)', () => {
    // 2026-03-08 is US spring-forward. Difference must still be whole days.
    expect(daysBetween('2026-03-07', '2026-03-09')).toBe(2);
    expect(addDays('2026-03-07', 1)).toBe('2026-03-08');
  });

  it('crosses a year boundary', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1);
  });
});

describe('isNextDay', () => {
  it('detects consecutive days', () => {
    expect(isNextDay('2026-07-13', '2026-07-14')).toBe(true);
    expect(isNextDay('2026-07-13', '2026-07-15')).toBe(false);
    expect(isNextDay('2026-07-13', '2026-07-13')).toBe(false);
  });
});

describe('parseTimeToMinutes', () => {
  it('parses valid times', () => {
    expect(parseTimeToMinutes('09:30')).toBe(570);
    expect(parseTimeToMinutes('0:00')).toBe(0);
    expect(parseTimeToMinutes('23:59')).toBe(1439);
  });

  it('rejects malformed times', () => {
    expect(parseTimeToMinutes('24:00')).toBeNull();
    expect(parseTimeToMinutes('9:60')).toBeNull();
    expect(parseTimeToMinutes('abc')).toBeNull();
    expect(parseTimeToMinutes('')).toBeNull();
  });
});

describe('isBeforeGoldenHour', () => {
  it('true before the deadline, false after', () => {
    const morning = new Date(2026, 6, 13, 8, 0);
    const evening = new Date(2026, 6, 13, 22, 0);
    expect(isBeforeGoldenHour('21:00', morning)).toBe(true);
    expect(isBeforeGoldenHour('21:00', evening)).toBe(false);
  });

  it('malformed deadline never qualifies', () => {
    expect(isBeforeGoldenHour('nope', new Date(2026, 6, 13, 8, 0))).toBe(false);
  });
});

describe('weeks', () => {
  it('startOfWeek returns Monday', () => {
    // 2026-07-13 is a Monday.
    expect(startOfWeek('2026-07-13')).toBe('2026-07-13');
    // 2026-07-19 is a Sunday.
    expect(startOfWeek('2026-07-19')).toBe('2026-07-13');
  });

  it('weekDays returns Mon..Sun', () => {
    const days = weekDays('2026-07-15');
    expect(days).toHaveLength(7);
    expect(days[0]).toBe('2026-07-13');
    expect(days[6]).toBe('2026-07-19');
  });
});
