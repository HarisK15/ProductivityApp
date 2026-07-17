import type { AppState, Settings } from '../domain/types';
import { CURRENT_VERSION } from '../domain/types';
import { todayISO } from '../domain/dates';
import { seededRandom } from '../domain/random';

export const DEFAULT_SETTINGS: Settings = {
  goldenHour: '21:00',
  soundEnabled: true,
  reduceMotion: false,
};

/** Generate a stable per-install user id (seeds the unique sky). */
function makeUserId(): string {
  const rng = seededRandom(String(Date.now()), String(Math.random()));
  return 'sky_' + Math.floor(rng() * 0xffffffff).toString(36);
}

/** A blank first-run state anchored to today. */
export function createInitialState(now: Date = new Date()): AppState {
  const today = todayISO(now);
  return {
    version: CURRENT_VERSION,
    userId: makeUserId(),
    createdAt: now.getTime(),
    settings: { ...DEFAULT_SETTINGS },
    tasks: [],
    pendingCarryOver: [],
    activeDay: today,
    history: {},
    streak: { current: 0, best: 0, stardust: 0 },
    incomingComets: [],
    demoMode: false,
  };
}

/**
 * Migrate an older persisted document forward. Currently a no-op guard that
 * fills any missing fields so a partially-shaped import can't crash the app.
 */
export function migrate(raw: Partial<AppState>): AppState {
  const base = createInitialState();
  return {
    ...base,
    ...raw,
    version: CURRENT_VERSION,
    settings: { ...base.settings, ...(raw.settings ?? {}) },
    tasks: raw.tasks ?? [],
    pendingCarryOver: raw.pendingCarryOver ?? [],
    history: raw.history ?? {},
    streak: raw.streak ?? base.streak,
    incomingComets: raw.incomingComets ?? [],
  };
}
