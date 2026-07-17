import type { StarKind } from '../../domain/types';

/** Display hue per star kind (matches the renderer's palette). */
export function hueForKind(kind: StarKind): number {
  switch (kind) {
    case 'golden':
    case 'full':
    case 'milestone':
      return 46;
    case 'focus':
      return 280;
    default:
      return 210;
  }
}

export const KIND_LABEL: Record<StarKind, string> = {
  normal: 'Star',
  full: 'Full-day star',
  golden: 'Golden-hour star',
  focus: 'Focus star',
  milestone: 'Milestone star',
};
