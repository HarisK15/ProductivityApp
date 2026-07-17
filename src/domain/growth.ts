import type { DayRecord } from './types';

/**
 * The 8 constellation evolution stages. A stage unlocks when BOTH the total
 * star count and the best-streak thresholds are met, so progression is always
 * legible — the rules are rendered verbatim in the Sky Atlas screen.
 */
export interface StageDef {
  key: StageKey;
  index: number;
  name: string;
  blurb: string;
  minStars: number;
  minBestStreak: number;
  /** Visual feature flags the renderer reads. */
  features: StageFeatures;
}

export type StageKey =
  | 'spark'
  | 'first-lines'
  | 'constellation'
  | 'nebula'
  | 'shooting-stars'
  | 'aurora'
  | 'moonrise'
  | 'galaxy';

export interface StageFeatures {
  connections: boolean;
  richConnections: boolean;
  nebula: boolean;
  shootingStars: boolean;
  aurora: boolean;
  moon: boolean;
  galaxy: boolean;
}

const F = (over: Partial<StageFeatures>): StageFeatures => ({
  connections: false,
  richConnections: false,
  nebula: false,
  shootingStars: false,
  aurora: false,
  moon: false,
  galaxy: false,
  ...over,
});

export const STAGES: StageDef[] = [
  {
    key: 'spark',
    index: 0,
    name: 'Spark',
    blurb: 'Your first lights scatter across the dark.',
    minStars: 1,
    minBestStreak: 0,
    features: F({}),
  },
  {
    key: 'first-lines',
    index: 1,
    name: 'First Lines',
    blurb: 'Stars begin to reach for one another.',
    minStars: 3,
    minBestStreak: 0,
    features: F({ connections: true }),
  },
  {
    key: 'constellation',
    index: 2,
    name: 'Constellation',
    blurb: 'A figure emerges — unmistakably yours.',
    minStars: 7,
    minBestStreak: 3,
    features: F({ connections: true, richConnections: true }),
  },
  {
    key: 'nebula',
    index: 3,
    name: 'Nebula',
    blurb: 'Colour blooms behind your constellation.',
    minStars: 14,
    minBestStreak: 5,
    features: F({ connections: true, richConnections: true, nebula: true }),
  },
  {
    key: 'shooting-stars',
    index: 4,
    name: 'Shooting Stars',
    blurb: 'The sky stirs — meteors streak on arrival.',
    minStars: 24,
    minBestStreak: 7,
    features: F({ connections: true, richConnections: true, nebula: true, shootingStars: true }),
  },
  {
    key: 'aurora',
    index: 5,
    name: 'Aurora',
    blurb: 'Ribbons of light drift along the horizon.',
    minStars: 36,
    minBestStreak: 10,
    features: F({
      connections: true,
      richConnections: true,
      nebula: true,
      shootingStars: true,
      aurora: true,
    }),
  },
  {
    key: 'moonrise',
    index: 6,
    name: 'Moonrise',
    blurb: 'A moon rises, cycling through its phases.',
    minStars: 55,
    minBestStreak: 14,
    features: F({
      connections: true,
      richConnections: true,
      nebula: true,
      shootingStars: true,
      aurora: true,
      moon: true,
    }),
  },
  {
    key: 'galaxy',
    index: 7,
    name: 'Galaxy',
    blurb: 'Your sky spirals into a galaxy of its own.',
    minStars: 80,
    minBestStreak: 21,
    features: F({
      connections: true,
      richConnections: true,
      nebula: true,
      shootingStars: true,
      aurora: true,
      moon: true,
      galaxy: true,
    }),
  },
];

export interface StageProgress {
  stage: StageDef;
  next: StageDef | null;
  totalStars: number;
  bestStreak: number;
  /** 0..1 progress toward the next stage (min of the two requirement ratios). */
  toNext: number;
}

export function totalStars(history: Record<string, DayRecord>): number {
  let n = 0;
  for (const day in history) if (history[day].lit) n++;
  return n;
}

/** Resolve the current stage from total stars + best streak. */
export function resolveStage(stars: number, bestStreak: number): StageDef {
  let current = STAGES[0];
  for (const s of STAGES) {
    if (stars >= s.minStars && bestStreak >= s.minBestStreak) current = s;
  }
  return current;
}

export function stageProgress(stars: number, bestStreak: number): StageProgress {
  const stage = resolveStage(stars, bestStreak);
  const next = STAGES[stage.index + 1] ?? null;
  let toNext = 1;
  if (next) {
    const starGain = next.minStars - stage.minStars;
    const streakGain = next.minBestStreak - stage.minBestStreak;
    const starRatio = starGain <= 0 ? 1 : (stars - stage.minStars) / starGain;
    const streakRatio = streakGain <= 0 ? 1 : (bestStreak - stage.minBestStreak) / streakGain;
    toNext = Math.max(0, Math.min(1, Math.min(starRatio, streakRatio)));
  }
  return { stage, next, totalStars: stars, bestStreak, toNext };
}
