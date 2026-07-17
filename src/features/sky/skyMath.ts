import type { Star } from '../../domain/types';
import { seededRandom, range } from '../../domain/random';

/** An ambient background star — depth drives parallax + size. */
export interface AmbientStar {
  x: number;
  y: number;
  depth: number; // 0.3 (far) .. 1 (near)
  size: number;
  baseAlpha: number;
  phase: number;
  twinkle: number;
}

export function makeAmbient(seed: string, count: number): AmbientStar[] {
  const rng = seededRandom(seed, 'ambient');
  return Array.from({ length: count }, () => {
    const depth = range(rng, 0.3, 1);
    return {
      x: rng(),
      y: rng(),
      depth,
      size: range(rng, 0.4, 1.6) * depth,
      baseAlpha: range(rng, 0.15, 0.7) * depth,
      phase: range(rng, 0, Math.PI * 2),
      twinkle: range(rng, 0.4, 1),
    };
  });
}

export interface NebulaBlob {
  x: number;
  y: number;
  r: number;
  hue: number;
  alpha: number;
}

export function makeNebula(seed: string, hue: number, count = 4): NebulaBlob[] {
  const rng = seededRandom(seed, 'nebula');
  return Array.from({ length: count }, (_, i) => ({
    x: range(rng, 0.2, 0.8),
    y: range(rng, 0.25, 0.7),
    r: range(rng, 0.28, 0.5),
    hue: (hue + range(rng, -40, 40) + i * 18) % 360,
    alpha: range(rng, 0.05, 0.12),
  }));
}

export interface GalaxyPoint {
  x: number;
  y: number;
  alpha: number;
  size: number;
}

/** A logarithmic spiral of faint motes for the galaxy stage. */
export function makeGalaxy(seed: string, count = 260): GalaxyPoint[] {
  const rng = seededRandom(seed, 'galaxy');
  const arms = 2;
  const pts: GalaxyPoint[] = [];
  for (let i = 0; i < count; i++) {
    const arm = i % arms;
    const t = (i / count) * Math.PI * 3.5;
    const rad = 0.04 + t * 0.052;
    const spread = range(rng, -0.05, 0.05) * (1 + t * 0.3);
    const angle = t + (arm * Math.PI * 2) / arms + range(rng, -0.12, 0.12);
    pts.push({
      x: 0.5 + Math.cos(angle) * rad + spread,
      y: 0.5 + Math.sin(angle) * rad * 0.62 + spread * 0.62,
      alpha: range(rng, 0.1, 0.5) * (1 - t / (Math.PI * 4)),
      size: range(rng, 0.5, 1.6),
    });
  }
  return pts;
}

/** Nearest-neighbour extra links for the "rich" constellation look. */
export function neighbourLinks(stars: Star[], maxLinks = 1, maxDist = 0.16): [number, number][] {
  const links: [number, number][] = [];
  for (let i = 0; i < stars.length; i++) {
    const dists: { j: number; d: number }[] = [];
    for (let j = 0; j < stars.length; j++) {
      if (j === i || j === i - 1 || j === i + 1) continue;
      const dx = stars[i].x - stars[j].x;
      const dy = stars[i].y - stars[j].y;
      const d = Math.hypot(dx, dy);
      if (d < maxDist) dists.push({ j, d });
    }
    dists.sort((a, b) => a.d - b.d);
    for (let k = 0; k < Math.min(maxLinks, dists.length); k++) {
      const j = dists[k].j;
      if (i < j) links.push([i, j]);
    }
  }
  return links;
}

/** Moon illuminated fraction (0 new .. 1 full) for a given day index. */
export function moonPhase(dayIndex: number): number {
  const cycle = 29.53;
  const p = ((dayIndex % cycle) + cycle) % cycle;
  return 0.5 * (1 - Math.cos((p / cycle) * Math.PI * 2));
}

export function hsla(hue: number, s: number, l: number, a: number): string {
  return `hsla(${hue.toFixed(0)}, ${s}%, ${l}%, ${a})`;
}
