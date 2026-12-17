/**
 * Floor difficulty model — the per-floor "cost and risk" curve from
 * `books/fiction-book`: the deeper the floor, the more rooms to explore, the
 * more actors to meet and the tougher their stats.
 *
 * Pure domain (no Phaser, no randomness), so it is fully testable in the node
 * environment. Spawn placement (T3.7) consumes `monsterCount` as the actor
 * budget, filtered further by each config's `SpawnRule.minFloor`.
 */

import type { EntityStats } from '../data/entities';

export interface FloorDifficulty {
  floor: number;
  /** Multiplier applied to monster stats (>= 1, grows with depth). */
  statScale: number;
  /** Actor budget for this floor (spawn placement, T3.7). */
  monsterCount: number;
  /** Room budget for the generated map. */
  roomCount: number;
}

const BASE_FLOOR = 1;
const BASE_ROOMS = 7;
const MAX_ROOMS = 14;
const STAT_SCALE_PER_FLOOR = 0.2;
const MAX_MONSTERS = 12;     // лимит Budget: на глубоких этажах cap
const MIN_MONSTERS = 3;      // минимум: этажи 1-2 не должны быть пустыми

/** Deterministic difficulty for a floor; non-positive floors clamp to floor 1. */
export function difficultyForFloor(floor: number): FloorDifficulty {
  const f = Math.max(BASE_FLOOR, Math.floor(floor));
  return {
    floor: f,
    statScale: 1 + (f - 1) * STAT_SCALE_PER_FLOOR,
    monsterCount: Math.max(MIN_MONSTERS, Math.min(MAX_MONSTERS, 2 * f + 2)),
    roomCount: Math.min(MAX_ROOMS, BASE_ROOMS + (f - 1)),
  };
}

/**
 * Scale monster stats by floor difficulty. `hp`, `attack` and `defence` grow
 * with depth; `speed` is left untouched (it governs movement parity, not
 * lethality). Does not mutate the input stats.
 */
export function scaleStats(stats: EntityStats, floor: number): EntityStats {
  const scale = difficultyForFloor(floor).statScale;
  return {
    hp: Math.round(stats.hp * scale),
    attack: Math.round(stats.attack * scale),
    defence: Math.round(stats.defence * scale),
    speed: stats.speed,
  };
}
