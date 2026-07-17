import { describe, it, expect } from 'vitest';
import {
  nextStreakOnLight,
  determineStarKind,
  allTasksComplete,
  starBrightness,
  starPositions,
  countMissedBetween,
} from './engine';
import type { DayRecord, Streak, Task } from './types';

const task = (over: Partial<Task>): Task => ({
  id: Math.random().toString(36),
  title: 't',
  done: false,
  isFocus: false,
  day: '2026-07-13',
  ...over,
});

describe('allTasksComplete', () => {
  it('false for empty list', () => {
    expect(allTasksComplete([])).toBe(false);
  });
  it('true only when every task done', () => {
    expect(allTasksComplete([task({ done: true }), task({ done: true })])).toBe(true);
    expect(allTasksComplete([task({ done: true }), task({ done: false })])).toBe(false);
  });
});

describe('nextStreakOnLight', () => {
  const base: Streak = { current: 0, best: 0, stardust: 0 };

  it('starts a streak at 1', () => {
    const s = nextStreakOnLight(base, '2026-07-13');
    expect(s.current).toBe(1);
    expect(s.best).toBe(1);
  });

  it('increments on the next consecutive day', () => {
    const s1 = nextStreakOnLight(base, '2026-07-13');
    const s2 = nextStreakOnLight(s1, '2026-07-14');
    expect(s2.current).toBe(2);
    expect(s2.best).toBe(2);
  });

  it('resets to 1 after an unprotected gap but keeps best', () => {
    let s = nextStreakOnLight(base, '2026-07-13');
    s = nextStreakOnLight(s, '2026-07-14');
    s = nextStreakOnLight(s, '2026-07-15'); // current 3, best 3
    const gapped = nextStreakOnLight(s, '2026-07-20');
    expect(gapped.current).toBe(1);
    expect(gapped.best).toBe(3);
  });

  it('awards a stardust token when reaching a 7-day multiple', () => {
    let s: Streak = { current: 6, best: 6, stardust: 0, lastLitDay: '2026-07-12' };
    s = nextStreakOnLight(s, '2026-07-13');
    expect(s.current).toBe(7);
    expect(s.stardust).toBe(1);
  });

  it('does not double-count the same day', () => {
    const s1 = nextStreakOnLight(base, '2026-07-13');
    const again = nextStreakOnLight(s1, '2026-07-13');
    expect(again.current).toBe(1);
  });
});

describe('determineStarKind', () => {
  it('milestone wins at a milestone streak', () => {
    const r = determineStarKind({
      tasks: [task({ done: true })],
      goldenHour: '21:00',
      resultingStreak: 7,
      now: new Date(2026, 6, 13, 8, 0),
    });
    expect(r.kind).toBe('milestone');
    expect(r.milestone).toBe(7);
  });

  it('golden when finished before the deadline', () => {
    const r = determineStarKind({
      tasks: [task({ done: true })],
      goldenHour: '21:00',
      resultingStreak: 3,
      now: new Date(2026, 6, 13, 8, 0),
    });
    expect(r.kind).toBe('golden');
  });

  it('full when 5/5 completed after the deadline', () => {
    const tasks = Array.from({ length: 5 }, () => task({ done: true }));
    const r = determineStarKind({
      tasks,
      goldenHour: '06:00',
      resultingStreak: 3,
      now: new Date(2026, 6, 13, 22, 0),
    });
    expect(r.kind).toBe('full');
  });

  it('focus when the focus task is done (and not full/golden)', () => {
    const r = determineStarKind({
      tasks: [task({ done: true, isFocus: true }), task({ done: true })],
      goldenHour: '06:00',
      resultingStreak: 3,
      now: new Date(2026, 6, 13, 22, 0),
    });
    expect(r.kind).toBe('focus');
  });
});

describe('starBrightness', () => {
  it('dims with missed days but floors at 0.3', () => {
    expect(starBrightness(1, 0)).toBeCloseTo(1);
    expect(starBrightness(1, 4)).toBeCloseTo(0.82);
    expect(starBrightness(1, 100)).toBe(0.3);
  });
});

describe('starPositions', () => {
  it('is deterministic per user and stays in bounds', () => {
    const a1 = starPositions('user-a', 30);
    const a2 = starPositions('user-a', 30);
    const b = starPositions('user-b', 30);
    expect(a1).toEqual(a2);
    expect(a1).not.toEqual(b);
    for (const p of a1) {
      expect(p.x).toBeGreaterThanOrEqual(0.08);
      expect(p.x).toBeLessThanOrEqual(0.92);
      expect(p.y).toBeGreaterThanOrEqual(0.08);
      expect(p.y).toBeLessThanOrEqual(0.9);
    }
  });
});

describe('countMissedBetween', () => {
  it('counts unlit, unfrozen days between two dates', () => {
    const history: Record<string, DayRecord> = {
      '2026-07-13': { day: '2026-07-13', lit: true, kind: 'normal', tasksTotal: 1, tasksCompleted: 1 },
      '2026-07-15': { day: '2026-07-15', lit: true, kind: 'normal', tasksTotal: 1, tasksCompleted: 1 },
    };
    // 07-14 is missed between 13 and 16.
    expect(countMissedBetween(history, '2026-07-13', '2026-07-16')).toBe(2); // 14 and 16
    expect(countMissedBetween(history, '2026-07-13', '2026-07-15')).toBe(1); // just 14
  });

  it('does not count frozen days as missed', () => {
    const history: Record<string, DayRecord> = {
      '2026-07-14': { day: '2026-07-14', lit: false, frozen: true, kind: 'normal', tasksTotal: 0, tasksCompleted: 0 },
    };
    expect(countMissedBetween(history, '2026-07-13', '2026-07-14')).toBe(0);
  });
});
