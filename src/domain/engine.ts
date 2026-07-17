import type { AppState, DayRecord, Star, StarKind, Streak, Task } from './types';
import { MAX_TASKS_PER_DAY, MILESTONES } from './types';
import { addDays, daysBetween, isBeforeGoldenHour, todayISO } from './dates';
import { range, seededRandom } from './random';

// ---------------------------------------------------------------------------
// Task-state helpers
// ---------------------------------------------------------------------------

export function allTasksComplete(tasks: Task[]): boolean {
  return tasks.length > 0 && tasks.every((t) => t.done);
}

export function completedCount(tasks: Task[]): number {
  return tasks.filter((t) => t.done).length;
}

/** The subset of tasks scheduled for a specific calendar day. */
export function tasksForDay(tasks: Task[], day: string): Task[] {
  return tasks.filter((t) => t.day === day);
}

/** Can the ritual be performed right now? Only *today's* tasks gate the ritual. */
export function canLight(state: AppState): boolean {
  const today = state.activeDay;
  const alreadyLit = state.history[today]?.lit ?? false;
  return !alreadyLit && allTasksComplete(tasksForDay(state.tasks, today));
}

// ---------------------------------------------------------------------------
// Star kind — what flavour of star does today earn?
// Priority (single visual kind): milestone > golden > full > focus > normal.
// Focus completion also flips DayRecord.focusDone so the star pulses.
// ---------------------------------------------------------------------------

export interface LightContext {
  tasks: Task[];
  goldenHour: string;
  now?: Date;
  /** The streak value this ignite will produce (for milestone detection). */
  resultingStreak: number;
}

export function determineStarKind(ctx: LightContext): { kind: StarKind; milestone?: number } {
  const milestone = MILESTONES.find((m) => m === ctx.resultingStreak);
  if (milestone) return { kind: 'milestone', milestone };

  const total = ctx.tasks.length;
  const done = completedCount(ctx.tasks);
  const full = total === MAX_TASKS_PER_DAY && done === total;
  const golden = isBeforeGoldenHour(ctx.goldenHour, ctx.now ?? new Date());
  const focusDone = ctx.tasks.some((t) => t.isFocus && t.done);

  if (golden) return { kind: 'golden' };
  if (full) return { kind: 'full' };
  if (focusDone) return { kind: 'focus' };
  return { kind: 'normal' };
}

// ---------------------------------------------------------------------------
// Streak maths
// ---------------------------------------------------------------------------

/**
 * Compute the streak that results from lighting `day`, given the prior streak.
 * Consecutive day → +1. Same day → unchanged. A gap resets to 1 (freezes are
 * applied separately when advancing the active day, so by the time we light,
 * lastLitDay is already the prior calendar day if the gap was protected).
 */
export function nextStreakOnLight(prev: Streak, day: string): Streak {
  const last = prev.lastLitDay;
  let current: number;
  if (!last) current = 1;
  else {
    const gap = daysBetween(last, day);
    if (gap <= 0) current = prev.current; // already counted / same day
    else if (gap === 1) current = prev.current + 1;
    else current = 1; // unprotected gap
  }
  const best = Math.max(prev.best, current);
  // Earn a stardust token each time a fresh 7-day multiple is reached.
  const earnedDust = current > 0 && current % 7 === 0 && current > prev.current ? 1 : 0;
  return { current, best, lastLitDay: day, stardust: prev.stardust + earnedDust };
}

// ---------------------------------------------------------------------------
// Deterministic star geometry — a seeded constellation walk.
// Positions depend only on userId + ignite index, so the sky is stable and
// unique per person. Sequential stars are placed near each other so the
// connection lines trace a coherent figure.
// ---------------------------------------------------------------------------

const KIND_STYLE: Record<StarKind, { radius: number; hue: number; brightBoost: number }> = {
  normal: { radius: 2.1, hue: 210, brightBoost: 0.82 },
  full: { radius: 3.0, hue: 46, brightBoost: 0.95 },
  golden: { radius: 3.4, hue: 42, brightBoost: 1.0 },
  focus: { radius: 2.9, hue: 280, brightBoost: 0.95 },
  milestone: { radius: 4.4, hue: 50, brightBoost: 1.0 },
};

export interface SkyPoint {
  x: number;
  y: number;
}

/** Generate positions for `count` stars from a user seed (pure). */
export function starPositions(userId: string, count: number): SkyPoint[] {
  const rng = seededRandom(userId, 'sky');
  const points: SkyPoint[] = [];
  let x = 0.5 + range(rng, -0.08, 0.08);
  let y = 0.42 + range(rng, -0.06, 0.06);
  let angle = range(rng, 0, Math.PI * 2);
  for (let i = 0; i < count; i++) {
    points.push({ x, y });
    // Wander with gentle direction persistence for an organic figure.
    angle += range(rng, -1.1, 1.1);
    const step = range(rng, 0.07, 0.17);
    let nx = x + Math.cos(angle) * step;
    let ny = y + Math.sin(angle) * step * 0.8;
    // Reflect off the padded bounds so stars stay on-canvas.
    if (nx < 0.08 || nx > 0.92) {
      angle = Math.PI - angle;
      nx = Math.min(0.92, Math.max(0.08, nx));
    }
    if (ny < 0.08 || ny > 0.9) {
      angle = -angle;
      ny = Math.min(0.9, Math.max(0.08, ny));
    }
    x = nx;
    y = ny;
  }
  return points;
}

/**
 * How dim is a star, given how many days were missed after it was lit?
 * The sky never deletes a star — brightness floors at 0.3.
 */
export function starBrightness(base: number, missedDaysAfter: number): number {
  return Math.max(0.3, base - missedDaysAfter * 0.045);
}

/**
 * Derive the full array of rendered stars from history. Sorted by ignite order
 * (lit day ascending). Includes dimming from subsequent missed days.
 */
export function deriveStars(state: AppState, asOf: string = todayISO()): Star[] {
  const litDays = Object.values(state.history)
    .filter((d) => d.lit)
    .sort((a, b) => (a.day < b.day ? -1 : 1));

  const positions = starPositions(state.userId, litDays.length);

  return litDays.map((rec, i) => {
    const style = KIND_STYLE[rec.kind];
    const missedAfter = countMissedBetween(state.history, rec.day, asOf);
    const brightness = starBrightness(style.brightBoost, missedAfter);
    const p = positions[i];
    return {
      id: rec.day,
      day: rec.day,
      index: i,
      kind: rec.kind,
      brightness,
      x: p.x,
      y: p.y,
      radius: style.radius,
      hue: style.hue,
      pulse: rec.focusDone === true || rec.kind === 'focus',
    };
  });
}

/** Count missed (unlit, unfrozen) calendar days strictly after `day`, up to `asOf`. */
export function countMissedBetween(
  history: Record<string, DayRecord>,
  day: string,
  asOf: string,
): number {
  let missed = 0;
  let cursor = addDays(day, 1);
  let guard = 0;
  while (cursor <= asOf && guard < 4000) {
    const rec = history[cursor];
    if (!rec || (!rec.lit && !rec.frozen)) missed++;
    cursor = addDays(cursor, 1);
    guard++;
  }
  return missed;
}
