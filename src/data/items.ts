/**
 * Item registry — data-driven definitions for inventory items.
 *
 * Domain rule: no Phaser imports (tested in the node environment).
 */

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
  description?: string;
}

export const ITEMS: Record<string, ItemConfig> = {
  memory_fragment: {
    id: 'memory_fragment',
    name: 'Фрагмент памяти',
    glyph: '*',
    color: '#c792ea',
    kind: 'artifact',
    effect: {},
    description: 'Осколок веры; сюжетный предмет.',
  },
  potion: {
    id: 'potion',
    name: 'Зелье',
    glyph: '!',
    color: '#ff6b6b',
    kind: 'consumable',
    effect: { heal: 5 },
    description: 'Восстанавливает 5 целостности.',
  },
  sword: {
    id: 'sword',
    name: 'Меч',
    glyph: '/',
    color: '#90caf9',
    kind: 'weapon',
    effect: { attackBonus: 2 },
    description: 'Оружие: +2 к атаке.',
  },
  dagger: {
    id: 'dagger',
    name: 'Кинжал',
    glyph: ')',
    color: '#90caf9',
    kind: 'weapon',
    effect: { attackBonus: 1 },
    description: 'Оружие: +1 к атаке.',
  },
  armor: {
    id: 'armor',
    name: 'Броня',
    glyph: '[',
    color: '#80cbc4',
    kind: 'armor',
    effect: { defenceBonus: 1 },
    description: 'Броня: +1 к защите.',
  },
};

export const VALID_ITEM_KINDS: ReadonlySet<ItemKind> = new Set<ItemKind>([
  'consumable',
  'weapon',
  'armor',
  'artifact',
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
  }
  return { ok: errors.length === 0, errors };
}
