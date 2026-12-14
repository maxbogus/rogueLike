/**
 * Deterministic PRNG (mulberry32) + Fisher-Yates shuffle.
 * Seeded randomness lets a run be reproduced from its seed (like the `puzzle` donor).
 */
export class SeededRandom {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0;
  }

  /** Uniform float in [0, 1). */
  next(): number {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Uniform integer in [min, max] inclusive. */
  nextInt(min: number, max: number): number {
    if (min > max) {
      throw new Error(`nextInt: min (${min}) must be <= max (${max})`);
    }
    return Math.floor(this.next() * (max - min + 1)) + min;
  }

  /** Uniform float in [min, max). */
  nextFloat(min: number, max: number): number {
    if (min > max) {
      throw new Error(`nextFloat: min (${min}) must be <= max (${max})`);
    }
    return this.next() * (max - min) + min;
  }
}

/** Return a new array shuffled with Fisher-Yates; the input array is not mutated. */
export function shuffle<T>(items: readonly T[], rng: SeededRandom): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = rng.nextInt(0, i);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
