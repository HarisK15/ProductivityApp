/**
 * Deterministic, seedable PRNG so a user's sky is stable across sessions and
 * unique per person. Uses mulberry32 (fast, good enough for visuals).
 */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function next(): number {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Hash an arbitrary string to a 32-bit seed (xfnv1a). */
export function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h += (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24);
  }
  return h >>> 0;
}

/** A seeded RNG bound to a user id + a channel string (e.g. a day or feature). */
export function seededRandom(...parts: (string | number)[]): () => number {
  return mulberry32(hashSeed(parts.join('|')));
}

/** Uniform float in [min, max) from a generator. */
export function range(rng: () => number, min: number, max: number): number {
  return min + rng() * (max - min);
}
