import { useMemo } from 'react';
import { useStore } from '../../state/store';
import { deriveStars } from '../../domain/engine';
import { stageProgress } from '../../domain/growth';
import type { Star } from '../../domain/types';
import type { StageProgress } from '../../domain/growth';

export interface SkyData {
  stars: Star[];
  progress: StageProgress;
  dayIndex: number;
}

/** Derive the current user's rendered sky + stage from store state. */
export function useSky(): SkyData {
  const { state } = useStore();
  return useMemo(() => {
    const stars = deriveStars(state, state.activeDay);
    const progress = stageProgress(stars.length, state.streak.best);
    return { stars, progress, dayIndex: stars.length };
  }, [state]);
}
