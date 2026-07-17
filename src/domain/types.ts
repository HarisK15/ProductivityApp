// Core typed domain models for Lumen. No `any` anywhere.

/** Calendar date in the user's local timezone, formatted 'YYYY-MM-DD'. */
export type ISODate = string;

/** A single task for a given day. */
export interface Task {
  id: string;
  title: string;
  done: boolean;
  /** The one "hard/important" task of the day, ignites a pulsing star. */
  isFocus: boolean;
  /** ISODate the task belongs to. */
  day: ISODate;
  /** epoch ms when completed, if done. */
  completedAt?: number;
  /** True if carried over from a previous unfinished day. */
  carriedOver?: boolean;
}

/**
 * Why a star is special. Drives its size, brightness and ignite animation.
 * Ordered loosely by intensity.
 */
export type StarKind =
  | 'normal' // a plain lit day
  | 'full' // all 5 task slots completed
  | 'golden' // finished before the golden-hour deadline
  | 'focus' // the weekly/daily focus task was completed
  | 'milestone'; // streak milestone (7,14,30,60,100)

/** A permanent record of one day. The sky remembers every day. */
export interface DayRecord {
  day: ISODate;
  lit: boolean;
  /** epoch ms the star was lit. */
  litAt?: number;
  kind: StarKind;
  tasksTotal: number;
  tasksCompleted: number;
  /** Milestone value (7/14/30...) when kind === 'milestone'. */
  milestone?: number;
  /** The day's focus task was completed — its star pulses regardless of kind. */
  focusDone?: boolean;
  /** Streak-freeze token was spent to protect this otherwise-missed day. */
  frozen?: boolean;
}

/** A rendered star, derived from a DayRecord + deterministic positioning. */
export interface Star {
  id: string;
  day: ISODate;
  /** Global index in the sky (ignite order). Seeds position. */
  index: number;
  kind: StarKind;
  /** 0..1 — dims over time when days are missed. */
  brightness: number;
  /** Normalised sky coordinates 0..1. */
  x: number;
  y: number;
  /** Base radius in px at zoom 1. */
  radius: number;
  hue: number;
  /** Whether this star pulses (focus stars). */
  pulse: boolean;
}

export interface Streak {
  current: number;
  best: number;
  lastLitDay?: ISODate;
  /** "Stardust" tokens: one earned per completed 7-day streak, spent to freeze a missed day. */
  stardust: number;
}

/** A social friend. Their sky/streak evolve deterministically from the seed. */
export interface Friend {
  id: string;
  name: string;
  seed: number;
  /** Base hue for their avatar + sky tint. */
  hue: number;
  /** epoch ms of the last comet the user sent them (rate-limit: 1/day). */
  lastCometSentAt?: number;
}

/** A comet incoming from a friend, shown once on next open. */
export interface Comet {
  fromFriendId: string;
  fromName: string;
  at: number;
}

export interface Settings {
  /** "HH:MM" 24h local time; completing before this earns a golden star. */
  goldenHour: string;
  soundEnabled: boolean;
  reduceMotion: boolean;
}

/** The full persisted application state. */
export interface AppState {
  version: number;
  userId: string;
  createdAt: number;
  settings: Settings;
  /** Today's active task list. */
  tasks: Task[];
  /** Unfinished tasks from the previous day, offered for one-tap carry-over. */
  pendingCarryOver: Task[];
  /** The last local calendar day the app processed (for rollover). */
  activeDay: ISODate;
  /** Permanent per-day history, keyed by ISODate. */
  history: Record<ISODate, DayRecord>;
  streak: Streak;
  /** Pending comets to reveal on next open. */
  incomingComets: Comet[];
  demoMode: boolean;
}

export const CURRENT_VERSION = 1;
export const MAX_TASKS_PER_DAY = 5;
export const MILESTONES = [7, 14, 30, 60, 100] as const;
