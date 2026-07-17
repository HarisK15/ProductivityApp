import type { AppState, DayRecord, Streak, Task } from './types';
import { addDays, daysBetween, todayISO } from './dates';
import { allTasksComplete, completedCount, determineStarKind, tasksForDay } from './engine';

/**
 * State transitions that mutate the persisted AppState. All pure: given a state
 * and the current moment, they return a new state. The store is a thin wrapper
 * that persists whatever these return.
 *
 * Streak is *derived* from history rather than mutated incrementally — this is
 * the single source of truth and makes freezes, demo seeding and time-travel
 * all trivially correct.
 */

/** A day counts toward a streak if it was lit or protected by a freeze token. */
const isProtected = (rec: DayRecord | undefined): boolean =>
  rec !== undefined && (rec.lit || rec.frozen === true);

/**
 * Derive the streak object from history as of `asOf`.
 * - current: consecutive protected days ending at the most recent lit day, but
 *   only if that lit day is today or yesterday (else the streak has lapsed).
 * - best: the longest protected run anywhere in history.
 * - stardust: earned (one per 7 consecutive) minus spent (one per frozen day).
 */
export function computeStreak(history: Record<string, DayRecord>, asOf: string = todayISO()): Streak {
  const litDays = Object.values(history)
    .filter((d) => d.lit)
    .map((d) => d.day)
    .sort();

  const lastLitDay = litDays.length ? litDays[litDays.length - 1] : undefined;

  // --- current ---
  let current = 0;
  if (lastLitDay) {
    const gapFromNow = daysBetween(lastLitDay, asOf);
    if (gapFromNow <= 1) {
      let cursor = lastLitDay;
      while (isProtected(history[cursor])) {
        current++;
        cursor = addDays(cursor, -1);
      }
    }
  }

  // --- best + earned stardust (scan every run once) ---
  let best = 0;
  let earnedDust = 0;
  const protectedDays = Object.values(history)
    .filter((d) => d.lit || d.frozen)
    .map((d) => d.day)
    .sort();
  let run = 0;
  let prev: string | undefined;
  for (const day of protectedDays) {
    if (prev && daysBetween(prev, day) === 1) run++;
    else {
      earnedDust += Math.floor(run / 7);
      run = 1;
    }
    best = Math.max(best, run);
    prev = day;
  }
  earnedDust += Math.floor(run / 7);

  const spentDust = Object.values(history).filter((d) => d.frozen).length;
  const stardust = Math.max(0, earnedDust - spentDust);

  return { current, best, lastLitDay, stardust };
}

/** Recompute the streak on a state and return a new state with it attached. */
export function withStreak(state: AppState, asOf: string = todayISO()): AppState {
  return { ...state, streak: computeStreak(state.history, asOf) };
}

/**
 * Perform the daily ritual for `state.activeDay`. Assumes canLight() is true.
 * Writes the DayRecord (with the right star kind), then recomputes the streak.
 */
export function lightToday(state: AppState, now: Date = new Date()): AppState {
  const day = state.activeDay;
  if (state.history[day]?.lit) return state;
  const todays = tasksForDay(state.tasks, day);
  if (!allTasksComplete(todays)) return state;

  // The streak this ignite will produce (today provisionally lit).
  const provisional: Record<string, DayRecord> = {
    ...state.history,
    [day]: { day, lit: true, kind: 'normal', tasksTotal: 0, tasksCompleted: 0 },
  };
  const resultingStreak = computeStreak(provisional, day).current;

  const { kind, milestone } = determineStarKind({
    tasks: todays,
    goldenHour: state.settings.goldenHour,
    now,
    resultingStreak,
  });

  const focusDone = todays.some((t) => t.isFocus && t.done);
  const record: DayRecord = {
    day,
    lit: true,
    litAt: now.getTime(),
    kind,
    milestone,
    focusDone,
    tasksTotal: todays.length,
    tasksCompleted: completedCount(todays),
  };

  const history = { ...state.history, [day]: record };
  return withStreak({ ...state, history }, day);
}

/**
 * Advance the app to `now`'s calendar day, handling rollover.
 * For each elapsed day that was not lit, records an explicit missed DayRecord
 * (so the calendar and freeze feature have something to point at). Unfinished
 * tasks from the just-ended day are moved into pendingCarryOver.
 */
export function openApp(state: AppState, now: Date = new Date()): AppState {
  const today = todayISO(now);
  if (today === state.activeDay) return withStreak(state, today);
  if (today < state.activeDay) return withStreak(state, today); // clock moved back; don't rewrite history

  const history = { ...state.history };

  // Record every elapsed day (activeDay .. today-1) that wasn't lit as missed,
  // using that day's own scheduled task slice for the counts.
  let cursor = state.activeDay;
  while (cursor < today) {
    if (!history[cursor]?.lit) {
      const slice = tasksForDay(state.tasks, cursor);
      history[cursor] = {
        day: cursor,
        lit: false,
        kind: 'normal',
        tasksTotal: slice.length,
        tasksCompleted: completedCount(slice),
        frozen: history[cursor]?.frozen,
      };
    }
    cursor = addDays(cursor, 1);
  }

  // Any unfinished task from an elapsed day (a missed today, or a planned-ahead
  // day that slipped past) is offered for one-tap carry-over into the new today.
  const pendingCarryOver = state.tasks
    .filter((t) => t.day < today && !t.done)
    .map((t) => ({ ...t, done: false, completedAt: undefined, carriedOver: true, day: today }));

  // Keep every task scheduled for today or a future day — advance planning survives rollover.
  const tasks = state.tasks.filter((t) => t.day >= today);

  return withStreak(
    {
      ...state,
      activeDay: today,
      tasks,
      pendingCarryOver,
      history,
    },
    today,
  );
}

/**
 * Spend one stardust token to freeze (protect) a specific missed day, mending
 * the streak. No-op if the day isn't a missed day or there's no stardust.
 */
export function freezeDay(state: AppState, day: string, asOf: string = todayISO()): AppState {
  const rec = state.history[day];
  const streak = computeStreak(state.history, asOf);
  if (streak.stardust < 1) return state;
  if (rec?.lit) return state; // can't freeze a lit day
  const history: Record<string, DayRecord> = {
    ...state.history,
    [day]: {
      day,
      lit: false,
      kind: 'normal',
      tasksTotal: rec?.tasksTotal ?? 0,
      tasksCompleted: rec?.tasksCompleted ?? 0,
      frozen: true,
    },
  };
  return withStreak({ ...state, history }, asOf);
}

// ---------------------------------------------------------------------------
// Task list mutations (pure)
// ---------------------------------------------------------------------------

let idSeq = 0;
export function makeTaskId(): string {
  idSeq += 1;
  return `t_${Date.now().toString(36)}_${idSeq}`;
}

export function addTask(tasks: Task[], title: string, day: string, isFocus = false): Task[] {
  const clean = title.trim();
  if (!clean) return tasks;
  const task: Task = { id: makeTaskId(), title: clean, done: false, isFocus, day };
  // Only one focus task per day — clear the flag on other tasks of the same day only.
  const next = isFocus ? tasks.map((t) => (t.day === day ? { ...t, isFocus: false } : t)) : tasks;
  return [...next, task];
}
