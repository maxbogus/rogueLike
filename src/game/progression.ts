/**
 * Progression maths — XP curve, level gains, trait bonuses and tier stat growth (T4.7).
 *
 * Pure functions shared by `GameState`, `results` and tests so the numbers live
 * in one place. Domain rule: no Phaser imports.
 */

import { PLAYER } from '../data/entities';
import { TRAITS, type TraitEffect } from '../data/traits';

/** Extra max integrity gained per level. */
export const LEVEL_INTEGRITY_GAIN = 1;

/** XP needed to advance from `level` to `level + 1` (rising curve). */
export function xpForNextLevel(level: number): number {
  return 10 + Math.max(0, level) * 10;
}

export interface ProgressionState {
  difficulty: number;
  level: number;
  traitRanks: Record<string, number>;
}

/** Sum of a trait effect across every owned rank. */
export function traitBonus(state: ProgressionState, field: keyof TraitEffect): number {
  let bonus = 0;
  for (const [traitId, ranks] of Object.entries(state.traitRanks)) {
    bonus += (TRAITS[traitId]?.effect[field] ?? 0) * ranks;
  }
  return bonus;
}

/** Max integrity from base + tier growth + level gains + traits. */
export function maxIntegrityFor(state: ProgressionState): number {
  return (
    PLAYER.stats.hp +
    state.difficulty * (PLAYER.statGrowth.hp ?? 0) +
    state.level * LEVEL_INTEGRITY_GAIN +
    traitBonus(state, 'maxIntegrity')
  );
}

/** Attack from base + tier growth + traits (equipment is added by GameState). */
export function baseAttackFor(state: ProgressionState): number {
  return (
    PLAYER.stats.attack +
    state.difficulty * (PLAYER.statGrowth.attack ?? 0) +
    traitBonus(state, 'attack')
  );
}

/** Defence from base + traits (equipment is added by GameState). */
export function baseDefenceFor(state: ProgressionState): number {
  return PLAYER.stats.defence + traitBonus(state, 'defence');
}

/** Awareness from the stored field + traits. */
export function awarenessFor(state: ProgressionState & { awareness: number }): number {
  return state.awareness + traitBonus(state, 'awareness');
}
