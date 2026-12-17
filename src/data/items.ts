/**
 * Item registry — data-driven definitions for inventory items.
 *
 * Domain rule: no Phaser imports (tested in the node environment).
 */

import type { SpawnRule } from './entities';
import { VALID_ARCHETYPE_IDS, type ArchetypeId, type ArtifactCost } from './story/types';

export type ItemKind = 'consumable' | 'weapon' | 'armor' | 'artifact';

export interface ItemEffect {
  /** Integrity restored when the item is used (consumables). */
  heal?: number;
  /** Energy restored when the item is used (consumables). */
  energyRestore?: number;
  /** Attack bonus applied while equipped (weapons). */
  attackBonus?: number;
  /** Defence bonus applied while equipped (armor). */
  defenceBonus?: number;
}

/** Ties an item to the world-bible: the archetype whose materialised belief it is. */
export interface ItemLore {
  /** Archetype whose materialised belief this item is (see `story/archetypes`). */
  archetypeId?: ArchetypeId;
  /** Optional fragment id this item is tied to (see `story/fragments`). */
  fragmentId?: string;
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
  /** World-bible tie: which archetype's materialised belief this item is. */
  lore?: ItemLore;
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
    name: 'Ноотроп',
    glyph: '!',
    color: '#80deea',
    kind: 'consumable',
    effect: { heal: 5 },
    description: 'Концентрированная вера в собственную собранность: +5 целостности.',
    lore: { archetypeId: 'zen_master' },
    spawn: { minFloor: 1, weight: 3, count: 1 },
  },
  energy_cell: {
    id: 'energy_cell',
    name: 'Заряд воли',
    glyph: '=',
    color: '#ffd54f',
    kind: 'consumable',
    effect: { energyRestore: 25 },
    description: 'Сгусток собранной воли: восстанавливает 25 энергии.',
    lore: { archetypeId: 'zen_master' },
    spawn: { minFloor: 1, weight: 2, count: 1 },
  },
  great_potion: {
    id: 'great_potion',
    name: 'Глубокий ноотроп',
    glyph: '+',
    color: '#80deea',
    kind: 'consumable',
    effect: { heal: 10 },
    description: 'Удвоенная вера в собственную собранность: +10 целостности.',
    lore: { archetypeId: 'zen_master' },
    spawn: { minFloor: 3, weight: 1, count: 1 },
  },
  sword: {
    id: 'sword',
    name: 'Клинок эскалации',
    glyph: '/',
    color: '#ff80ab',
    kind: 'weapon',
    effect: { attackBonus: 2 },
    description: 'Материализованное «я продавлю»: +2 к атаке.',
    lore: { archetypeId: 'escalator' },
    spawn: { minFloor: 2, weight: 1, count: 1 },
  },
  dagger: {
    id: 'dagger',
    name: 'Стилет сомнения',
    glyph: ')',
    color: '#90caf9',
    kind: 'weapon',
    effect: { attackBonus: 1 },
    description: 'Заострённое сомнение, прожигающее чужую веру: +1 к атаке.',
    lore: { archetypeId: 'skeptic' },
    spawn: { minFloor: 1, weight: 2, count: 1 },
  },
  club: {
    id: 'club',
    name: 'Дубина напора',
    glyph: 'T',
    color: '#ff8a65',
    kind: 'weapon',
    effect: { attackBonus: 3 },
    description: 'Грубая материализация «я продавлю»: +3 к атаке.',
    lore: { archetypeId: 'escalator' },
    spawn: { minFloor: 3, weight: 1, count: 1 },
  },
  armor: {
    id: 'armor',
    name: 'Слой чужой веры',
    glyph: '[',
    color: '#80cbc4',
    kind: 'armor',
    effect: { defenceBonus: 1 },
    description: 'Чужая вера, натянутая щитом: +1 к защите.',
    lore: { archetypeId: 'appropriator' },
    spawn: { minFloor: 2, weight: 1, count: 1 },
  },
  plate: {
    id: 'plate',
    name: 'Панцирь согласия',
    glyph: ']',
    color: '#90caf9',
    kind: 'armor',
    effect: { defenceBonus: 2 },
    description: 'Плотный слой чужого согласия: +2 к защите.',
    lore: { archetypeId: 'appropriator' },
    spawn: { minFloor: 3, weight: 1, count: 1 },
  },
  knut: {
    id: "knut",
    name: "Кнут искушения",
    glyph: ">",
    color: "#e8a84c",
    kind: "weapon",
    effect: { attackBonus: 1 },
    description: "Жгучий кожаный штопор: +1 к атаке.",
    lore: { archetypeId: "escalator" },
    spawn: { minFloor: 1, weight: 2, count: 1 },
  },
  // --- New armor (T3.8 diversity) ---
  shield: {
    id: "shield",
    name: "Щит брезгливости",
    glyph: "[",
    color: "#80cbc4",
    kind: "armor",
    effect: { defenceBonus: 1 },
    description: "Г defending shield: +1 к защите, блокирует 30% урона.",
    lore: { archetypeId: "escalator" },
    spawn: { minFloor: 1, weight: 2, count: 1 },
  },
  hood: {
    id: "hood",
    name: "Капюшон молчания",
    glyph: "H",
    color: "#ff8a65",
    kind: "armor",
    effect: { defenceBonus: 1 },
    description: "Укрытие головы: +1 к защите, но снижает регенерацию энергии на 2.",
    lore: { archetypeId: "skeptic" },
    spawn: { minFloor: 2, weight: 1, count: 1 },
  },
  mantle: {
    id: "mantle",
    name: "Плащ смирения",
    glyph: "M",
    color: "#90caf9",
    kind: "armor",
    effect: { defenceBonus: 2 },
    description: "Длинный плащ: +2 к защите, дает +1 к максимальной энергии.",
    lore: { archetypeId: "zen_master" },
    spawn: { minFloor: 4, weight: 1, count: 1 },
  },
  axe: {
    id: "axe",
    name: "Топор расправы",
    glyph: "X",
    color: "#ff5252",
    kind: "weapon",
    effect: { attackBonus: 3 },
    description: "Тяжелый топор: +3 к атаке, но тратит +5 энергии при ударе.",
    lore: { archetypeId: "appropriator" },
    spawn: { minFloor: 2, weight: 1, count: 1 },
  },
  scythe: {
    id: "scythe",
    name: "Кось забвения",
    glyph: "S",
    color: "#7e57c2",
    kind: "weapon",
    effect: { attackBonus: 2 },
    description: "Лезвие судьбы: +2 к атаке, критический урон против ослабленных.",
    lore: { archetypeId: "skeptic" },
    spawn: { minFloor: 3, weight: 1, count: 1 },
  }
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
    if (
      cfg.kind === 'consumable' &&
      !(cfg.effect.heal && cfg.effect.heal > 0) &&
      !(cfg.effect.energyRestore && cfg.effect.energyRestore > 0)
    ) {
      errors.push(`${key}: consumable needs a positive heal or energyRestore`);
    }
    if (cfg.effect.energyRestore !== undefined && cfg.effect.energyRestore < 0) {
      errors.push(`${key}: energyRestore must not be negative`);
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
    if (cfg.lore?.archetypeId !== undefined && !VALID_ARCHETYPE_IDS.has(cfg.lore.archetypeId)) {
      errors.push(`${key}: invalid lore archetype '${cfg.lore.archetypeId}'`);
    }
  }
  return { ok: errors.length === 0, errors };
}
