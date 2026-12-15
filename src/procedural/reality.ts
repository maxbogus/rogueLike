/**
 * Reality coefficient — the cosmology «Логос ↔ система» (Вариант A+D).
 *
 * Materialisation is a symptom of un-reality: it is strongest in the system /
 * laboratory (the bottom of a climb, `reality = 0`) and fades toward the surface
 * (`reality = 1`, the Logos — ordinary materialism). Pure domain: no Phaser, no
 * randomness, fully testable in the node environment.
 */

import { floorsForDifficulty } from '../data/story/tiers';

/** Materialisation surcharge at full reality: reality 1 doubles the base cost. */
export const REALITY_MATERIALIZE_SURCHARGE = 1;

/** Share of belief potency lost at full reality (reality 1 leaves artifacts inert). */
export const REALITY_BELIEF_DECAY = 1;

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

/**
 * Reality of a floor on a difficulty tier: 0 at the start (deep system) and 1
 * at the surface (the Logos). Linear in depth, clamped to [0, 1].
 */
export function realityForFloor(floor: number, difficulty = 0): number {
  const total = floorsForDifficulty(difficulty);
  if (total <= 1) {
    return 1;
  }
  const f = Math.max(1, Math.floor(floor));
  return clamp01((f - 1) / (total - 1));
}

/** Belief potency of a belief-based artifact at `reality` (1 = full, 0 = inert). */
export function beliefPotency(reality: number): number {
  return clamp01(1 - clamp01(reality) * REALITY_BELIEF_DECAY);
}

/** Effective integrity cost to materialise at `reality`: base × (1 + reality·k), min 1. */
export function effectiveMaterializeCost(baseCost: number, reality: number): number {
  const scaled = baseCost * (1 + clamp01(reality) * REALITY_MATERIALIZE_SURCHARGE);
  return Math.max(1, Math.ceil(scaled));
}
