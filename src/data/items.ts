/**
 * Item registry — data-driven definitions for inventory items.
 *
 * Domain rule: no Phaser imports (tested in the node environment).
 */

import type { SpawnRule } from './entities';
import type { ArtifactCost } from './story/types';

export type ItemKind = 'consumable' | 'weapon' | 'armor' | 'artifact';

export interface ItemEffect {
  /** Integrity restored when the item is used (consumables). */
  heal?: number;
  /** Attack bonus applied while equipped (weapons). */
  attackBonus?: number;
  /** Defence bonus applied while equipped (armor). */
  defenceBonus?: number;
}

export interface ItemConfig {
  id: string;
  name: string;
  glyph: string;
  color: string;
  kind: ItemKind;
  effect: ItemEffect;
  /** Spawn rule for deterministic random floor placement (T3.7). */
  spawn?: SpawnRule;
  /** Passive cost of ownership for artifacts (integrity_drain / energy_drain / visibility). */
  cost?: ArtifactCost;
  description?: string;
}

export const ITEMS: Record<string, ItemConfig> = {
  memory_fragment: {
    id: 'memory_fragment',
    name: 'Фрагмент памяти',
    glyph: '*',
    color: '#c792ea',
    kind: 'artifact',
    effect: { heal: 5 },
    cost: {},
    description: 'Осколок веры; восстанавливает 5 целостности.',
  },
  echo_shard: {
    id: 'echo_shard',
    name: 'Осколок эха',
    glyph: '~',
    color: '#b39ddb',
    kind: 'artifact',
    effect: {},
    cost: { integrity_drain: 1, energy_drain: 2, visibility: 'low' },
    description: 'Затвердевшая вера: давит на владельца — целостность, энергия, видимость.',
  },
  potion: {
    id: 'potion',
    name: 'Зелье',
    glyph: '!',
    color: '#ff6b6b',
    kind: 'consumable',
    effect: { heal: 5 },
    description: 'Восстанавливает 5 целостности.',
    spawn: { minFloor: 1, weight: 3, count: 1 },
  },
  sword: {
    id: 'sword',
    name: 'Меч',
    glyph: '/',
    color: '#90caf9',
    kind: 'weapon',
    effect: { attackBonus: 2 },
    description: 'Оружие: +2 к атаке.',
    spawn: { minFloor: 2, weight: 1, count: 1 },
  },
  dagger: {
    id: 'dagger',
    name: 'Кинжал',
    glyph: ')',
    color: '#90caf9',
    kind: 'weapon',
    effect: { attackBonus: 1 },
    description: 'Оружие: +1 к атаке.',
    spawn: { minFloor: 1, weight: 2, count: 1 },
  },
  armor: {
    id: 'armor',
    name: 'Броня',
    glyph: '[',
    color: '#80cbc4',
    kind: 'armor',
    effect: { defenceBonus: 1 },
    description: 'Броня: +1 к защите.',
    spawn: { minFloor: 2, weight: 1, count: 1 },
  },
};

export const VALID_ITEM_KINDS: ReadonlySet<ItemKind> = new Set<ItemKind>([
  'consumable',
  'weapon',
  'armor',
  'artifact',
]);

export type Visibility = 'low' | 'normal' | 'high';
export const VALID_VISIBILITY: ReadonlySet<Visibility> = new Set<Visibility>([
  'low',
  'normal',
  'high',
]);

export interface ValidationResult {
  ok: boolean;
  errors: string[];
}

/** Validate an item registry; returns human-readable errors (empty = ok). */
export function validateItems(registry: Record<string, ItemConfig> = ITEMS): ValidationResult {
  const errors: string[] = [];
  for (const [key, cfg] of Object.entries(registry)) {
    if (cfg.id !== key) errors.push(`${key}: id '${cfg.id}' must match its key`);
    if (!cfg.name.trim()) errors.push(`${key}: empty name`);
    if (cfg.glyph.length !== 1) errors.push(`${key}: glyph must be exactly one character`);
    if (!VALID_ITEM_KINDS.has(cfg.kind)) errors.push(`${key}: invalid kind '${cfg.kind}'`);
    if (cfg.kind === 'consumable' && !(cfg.effect.heal && cfg.effect.heal > 0)) {
      errors.push(`${key}: consumable needs a positive heal`);
    }
    if (cfg.kind === 'weapon' && !(cfg.effect.attackBonus && cfg.effect.attackBonus > 0)) {
      errors.push(`${key}: weapon needs a positive attackBonus`);
    }
    if (cfg.kind === 'armor' && !(cfg.effect.defenceBonus && cfg.effect.defenceBonus > 0)) {
      errors.push(`${key}: armor needs a positive defenceBonus`);
    }
    if (cfg.kind === 'artifact' && cfg.cost) {
      if (cfg.cost.integrity_drain !== undefined && cfg.cost.integrity_drain < 0) {
        errors.push(`${key}: integrity_drain must not be negative`);
      }
      if (cfg.cost.energy_drain !== undefined && cfg.cost.energy_drain < 0) {
        errors.push(`${key}: energy_drain must not be negative`);
      }
      if (cfg.cost.visibility !== undefined && !VALID_VISIBILITY.has(cfg.cost.visibility)) {
        errors.push(`${key}: invalid visibility '${cfg.cost.visibility}'`);
      }
    }
  }
  return { ok: errors.length === 0, errors };
}
