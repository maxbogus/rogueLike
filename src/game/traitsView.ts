/**
 * Traits presentation model — turns the hero's trait ranks, points and the
 * `TRAITS` registry into the entries the character screen renders: what each
 * trait gives per rank, what the hero currently has and what the next rank will
 * grant. Pure domain: no Phaser imports (testable in the node environment).
 */

import { TRAITS, type TraitConfig, type TraitEffect } from '../data/traits';
import type { GameState } from './GameState';

export interface TraitViewEntry {
  id: string;
  name: string;
  description: string;
  /** Current rank the hero owns (0 = not taken yet). */
  rank: number;
  maxRank: number;
  /** Human-readable effect of one rank, e.g. "+2 макс. целостности". */
  perRank: string;
  /** Human-readable effect of the ranks the hero already has (empty at rank 0). */
  current: string;
  /** What the next rank would grant, or null when maxed. */
  nextRank: string | null;
  /** True when the hero can spend a point on this trait right now. */
  available: boolean;
  /** True when the hero has at least one rank in this trait. */
  owned: boolean;
}

export interface TraitsView {
  points: number;
  entries: TraitViewEntry[];
}

const EFFECT_LABELS: readonly { field: keyof TraitEffect; label: string }[] = [
  { field: 'maxIntegrity', label: 'макс. целостности' },
  { field: 'attack', label: 'атаки' },
  { field: 'defence', label: 'защиты' },
  { field: 'awareness', label: 'осознанности' },
];

/** Format a trait's flat effect multiplied by `ranks` (e.g. "+2 атаки, +1 защиты"). */
export function traitEffectText(config: TraitConfig, ranks = 1): string {
  const parts: string[] = [];
  for (const { field, label } of EFFECT_LABELS) {
    const value = (config.effect[field] ?? 0) * ranks;
    if (value > 0) {
      parts.push(`+${value} ${label}`);
    }
  }
  return parts.join(', ');
}

/** Build the character screen's traits menu from the hero's current state. */
export function buildTraitsView(state: GameState): TraitsView {
  const ranks = state.traitRanks;
  const points = state.traitPoints;
  const entries = Object.values(TRAITS).map((trait) => {
    const rank = ranks[trait.id] ?? 0;
    const maxed = rank >= trait.maxRank;
    return {
      id: trait.id,
      name: trait.name,
      description: trait.description,
      rank,
      maxRank: trait.maxRank,
      perRank: traitEffectText(trait, 1),
      current: traitEffectText(trait, rank),
      nextRank: maxed ? null : traitEffectText(trait, 1),
      available: points > 0 && !maxed,
      owned: rank > 0,
    };
  });
  return { points, entries };
}
