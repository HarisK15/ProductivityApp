import { describe, it, expect } from 'vitest';
import type { AppState, DayRecord, Task } from './types';
import { CURRENT_VERSION } from './types';
import { computeStreak, lightToday, openApp, freezeDay, addTask } from './lifecycle';

const litRec = (day: string, over: Partial<DayRecord> = {}): DayRecord => ({
  day,
  lit: true,
  kind: 'normal',
  tasksTotal: 1,
  tasksCompleted: 1,
  ...over,
});

const historyFrom = (recs: DayRecord[]): Record<string, DayRecord> =>
  Object.fromEntries(recs.map((r) => [r.day, r]));

const task = (over: Partial<Task> = {}): Task => ({
  id: Math.random().toString(36),
  title: 't',
  done: false,
  isFocus: false,
  day: '2026-07-13',
  ...over,
});

const baseState = (over: Partial<AppState> = {}): AppState => ({
  version: CURRENT_VERSION,
  userId: 'user-a',
  createdAt: 0,
  settings: { goldenHour: '21:00', soundEnabled: true, reduceMotion: false },
  tasks: [],
  pendingCarryOver: [],
  activeDay: '2026-07-13',
  history: {},
  streak: { current: 0, best: 0, stardust: 0 },
  incomingComets: [],
  demoMode: false,
  ...over,
});

describe('computeStreak', () => {
  it('counts a consecutive run ending today', () => {
    const h = historyFrom([litRec('2026-07-11'), litRec('2026-07-12'), litRec('2026-07-13')]);
    const s = computeStreak(h, '2026-07-13');
    expect(s.current).toBe(3);
    expect(s.best).toBe(3);
    expect(s.lastLitDay).toBe('2026-07-13');
  });

  it('keeps current alive when today is not yet lit but yesterday was', () => {
    const h = historyFrom([litRec('2026-07-11'), litRec('2026-07-12')]);
    expect(computeStreak(h, '2026-07-13').current).toBe(2);
  });

  it('lapses to 0 when the last lit day is older than yesterday', () => {
    const h = historyFrom([litRec('2026-07-10'), litRec('2026-07-11')]);
    const s = computeStreak(h, '2026-07-13');
    expect(s.current).toBe(0);
    expect(s.best).toBe(2);
  });

  it('a frozen day bridges a gap and preserves the run', () => {
    const h = historyFrom([
      litRec('2026-07-11'),
      { day: '2026-07-12', lit: false, frozen: true, kind: 'normal', tasksTotal: 0, tasksCompleted: 0 },
      litRec('2026-07-13'),
    ]);
    expect(computeStreak(h, '2026-07-13').current).toBe(3);
  });

  it('earns one stardust per 7 consecutive, minus freezes spent', () => {
    const days = Array.from({ length: 7 }, (_, i) => litRec(`2026-07-${String(7 + i).padStart(2, '0')}`));
    expect(computeStreak(historyFrom(days), '2026-07-13').stardust).toBe(1);
  });
});

describe('lightToday', () => {
  it('writes a lit record and advances the streak', () => {
    const s = baseState({ tasks: [task({ done: true })] });
    const next = lightToday(s, new Date(2026, 6, 13, 22, 0));
    expect(next.history['2026-07-13'].lit).toBe(true);
    expect(next.streak.current).toBe(1);
  });

  it('is a no-op when tasks are incomplete', () => {
    const s = baseState({ tasks: [task({ done: false })] });
    expect(lightToday(s)).toBe(s);
  });

  it('lights a milestone star at a 7-day streak (11:58pm still counts today)', () => {
    const prior = Array.from({ length: 6 }, (_, i) => litRec(`2026-07-${String(7 + i).padStart(2, '0')}`));
    const s = baseState({ tasks: [task({ done: true })], history: historyFrom(prior) });
    const next = lightToday(s, new Date(2026, 6, 13, 23, 58));
    expect(next.history['2026-07-13'].kind).toBe('milestone');
    expect(next.history['2026-07-13'].milestone).toBe(7);
    expect(next.streak.current).toBe(7);
  });
});

describe('openApp rollover', () => {
  it('rolls to a new day, records the missed day, and stages carry-over', () => {
    const s = baseState({
      activeDay: '2026-07-13',
      tasks: [task({ done: true }), task({ done: false, title: 'leftover' })],
    });
    const next = openApp(s, new Date(2026, 6, 14, 9, 0));
    expect(next.activeDay).toBe('2026-07-14');
    expect(next.history['2026-07-13'].lit).toBe(false);
    expect(next.tasks).toHaveLength(0);
    expect(next.pendingCarryOver).toHaveLength(1);
    expect(next.pendingCarryOver[0].title).toBe('leftover');
    expect(next.pendingCarryOver[0].day).toBe('2026-07-14');
  });

  it('does not carry over when the previous day was lit', () => {
    const s = baseState({
      activeDay: '2026-07-13',
      tasks: [task({ done: true })],
      history: historyFrom([litRec('2026-07-13')]),
    });
    const next = openApp(s, new Date(2026, 6, 14, 9, 0));
    expect(next.pendingCarryOver).toHaveLength(0);
  });

  it('does nothing across the 11:58pm→same-day boundary', () => {
    const s = baseState({ activeDay: '2026-07-13' });
    const next = openApp(s, new Date(2026, 6, 13, 23, 58));
    expect(next.activeDay).toBe('2026-07-13');
  });
});

describe('freezeDay', () => {
  it('spends a stardust token to mend a gap', () => {
    const prior = Array.from({ length: 7 }, (_, i) => litRec(`2026-07-${String(6 + i).padStart(2, '0')}`));
    // 7-day run (06..12) → 1 stardust, then a miss on the 13th.
    const s = baseState({ activeDay: '2026-07-14', history: historyFrom(prior) });
    const frozen = freezeDay(s, '2026-07-13', '2026-07-14');
    expect(frozen.history['2026-07-13'].frozen).toBe(true);
    expect(frozen.streak.stardust).toBe(0); // spent
  });

  it('is a no-op without stardust', () => {
    const s = baseState({ activeDay: '2026-07-14', history: historyFrom([litRec('2026-07-12')]) });
    expect(freezeDay(s, '2026-07-13', '2026-07-14')).toBe(s);
  });
});

describe('addTask', () => {
  it('adds a trimmed task and enforces a single focus task', () => {
    let tasks = addTask([], '  write  ', '2026-07-13', true);
    tasks = addTask(tasks, 'read', '2026-07-13', true);
    expect(tasks).toHaveLength(2);
    expect(tasks[0].title).toBe('write');
    expect(tasks.filter((t) => t.isFocus)).toHaveLength(1);
    expect(tasks[1].isFocus).toBe(true);
  });

  it('ignores empty titles', () => {
    expect(addTask([], '   ', '2026-07-13')).toHaveLength(0);
  });
});
