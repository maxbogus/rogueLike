/**
 * Entity configurator — the single data-driven base for the player, monsters and NPCs.
 *
 * Every concrete entity (character or monster) is a plain record in `ENTITIES`.
 * Adding a new monster is a new record, not new code. Archetypes follow
 * `books/fiction-book` `character_types`: escalator, appropriator, skeptic, zen_master.
 *
 * Domain rule: this module must NOT import Phaser (it is tested in the node environment).
 */

export interface EntityStats {
  hp: number;
  attack: number;
  defence: number;
  speed: number;
}

export type EntityKind = 'player' | 'monster' | 'npc';
export type Faction = 'player' | 'monster' | 'npc' | 'zen_master' | 'neutral';
export type Relation = 'hostile' | 'neutral' | 'friendly';
export type EntityBehavior = 'idle' | 'wander' | 'hunt' | 'flee';
/**
 * Game-theory actor model — how an entity decides in a hostile encounter.
 * - rational: weighs strength (threatScore), flees when weaker ("weak flees");
 * - irrational: ignores self-preservation, always fights (escalation);
 * - rule_following: follows its fixed role/script (behavior) regardless of payoff.
 */
export type ActorType = 'rational' | 'irrational' | 'rule_following';

export interface LootTable {
  drops: { itemId: string; weight: number }[];
}

export interface SpawnRule {
  minFloor: number;
  weight: number;
  count: number;
}

export type NpcInteractionKind = 'item' | 'dialogue';

/**
 * What the hero pays an NPC for a gift (T4.4): integrity (HP), energy, or a
 * traded item. Nothing is handed over for free — every item interaction must
 * carry a cost (the "cost and risk" world rule).
 */
export interface NpcInteractionCost {
  /** Integrity (HP) deducted; must stay above zero. */
  integrity?: number;
  /** Energy deducted. */
  energy?: number;
  /** Item id the hero must hand over in exchange (barter). */
  trade?: string;
}

/**
 * What an NPC offers when the hero interacts (T4.4): a one-off item or a
 * message. An item always has a cost (integrity, energy or a trade) — the
 * "cost and risk" world rule; a dialogue marks the NPC spent too.
 */
export interface NpcInteraction {
  kind: NpcInteractionKind;
  /** Item handed over when `kind === 'item'`. */
  itemId?: string;
  /** Price for the item; required for `kind === 'item'` (no free items). */
  cost?: NpcInteractionCost;
  /** Lines shown when the hero interacts. */
  lines: string[];
}

export const VALID_INTERACTION_KINDS: ReadonlySet<NpcInteractionKind> = new Set<NpcInteractionKind>(
  ['item', 'dialogue'],
);

export interface EntityConfig {
  id: string;
  name: string;
  glyph: string;
  color: string;
  kind: EntityKind;
  stats: EntityStats;
  /** Default behavior when no hostile target is in sight. */
  behavior: EntityBehavior;
  /** Game-theory decision style for hostile encounters. */
  actorType: ActorType;
  faction: Faction;
  /** How this entity treats other factions (who it fights / trusts). */
  relations: Partial<Record<Faction, Relation>>;
  loot?: LootTable;
  /** Experience awarded when this entity dies (T4.7). */
  xp?: number;
  spawn?: SpawnRule;
  /** NPC interaction outcome when the hero interacts (T4.4). */
  interaction?: NpcInteraction;
  tags?: string[];
}

export interface PlayerConfig extends EntityConfig {
  startingInventory: string[];
  statGrowth: Partial<EntityStats>;
}

export const VALID_FACTIONS: ReadonlySet<Faction> = new Set<Faction>([
  'player',
  'monster',
  'npc',
  'zen_master',
  'neutral',
]);
export const VALID_RELATIONS: ReadonlySet<Relation> = new Set<Relation>([
  'hostile',
  'neutral',
  'friendly',
]);
export const VALID_BEHAVIORS: ReadonlySet<EntityBehavior> = new Set<EntityBehavior>([
  'idle',
  'wander',
  'hunt',
  'flee',
]);

export const VALID_ACTOR_TYPES: ReadonlySet<ActorType> = new Set<ActorType>([
  'rational',
  'irrational',
  'rule_following',
]);

export interface ThreatWeights {
  attack: number;
  hp: number;
  speed: number;
  defence: number;
}

/** Default weights reproduce the original formula exactly (all exponents are 1). */
export const DEFAULT_THREAT_WEIGHTS: ThreatWeights = { attack: 1, hp: 1, speed: 1, defence: 1 };

/**
 * Deterministic "who is stronger" score used by combat/AI to decide who flees.
 * Higher = stronger. Pure function (`books/fiction-book` "cost and risk").
 * `weights` are exponents: the default (1) reproduces the base formula; the
 * calibrated weights (< 1) compress the score so small gaps don't force a retreat.
 */
export const threatScore = (
  stats: EntityStats,
  weights: ThreatWeights = DEFAULT_THREAT_WEIGHTS,
): number =>
  (Math.pow(stats.attack, weights.attack) *
    Math.pow(stats.hp, weights.hp) *
    Math.pow(1 + stats.speed, weights.speed)) /
  Math.pow(stats.defence + 1, weights.defence);

export const PLAYER_CONFIG_ID = 'protagonist';

export const PLAYER: PlayerConfig = {
  id: PLAYER_CONFIG_ID,
  name: 'Протагонист',
  glyph: '@',
  color: '#e6e6e6',
  kind: 'player',
  stats: { hp: 10, attack: 2, defence: 2, speed: 1 },
  behavior: 'idle',
  actorType: 'rational',
  faction: 'player',
  relations: { monster: 'hostile' },
  startingInventory: ['memory_fragment'],
  statGrowth: { hp: 2, attack: 1 },
  tags: ['skeptic'],
};

export const ENTITIES: Record<string, EntityConfig> = {
  [PLAYER_CONFIG_ID]: PLAYER,

  // --- Monsters: archetypes from books/fiction-book character_types ---
  escalator: {
    id: 'escalator',
    name: 'Эскалатор',
    glyph: 'E',
    color: '#ff6b6b',
    kind: 'monster',
    stats: { hp: 8, attack: 4, defence: 1, speed: 1 },
    behavior: 'hunt',
    actorType: 'irrational',
    faction: 'monster',
    relations: { player: 'hostile', npc: 'hostile' },
    spawn: { minFloor: 3, weight: 3, count: 1 },
    xp: 5,
    loot: {
      drops: [
        { itemId: 'dagger', weight: 2 },
        { itemId: 'sword', weight: 1 },
        { itemId: 'club', weight: 1 },
        { itemId: 'energy_cell', weight: 1 },
      ],
    },
    tags: ['archetype', 'destabilizing'],
  },
  appropriator: {
    id: 'appropriator',
    name: 'Цеплятель',
    glyph: 'A',
    color: '#c792ea',
    kind: 'monster',
    stats: { hp: 6, attack: 2, defence: 1, speed: 2 },
    behavior: 'wander',
    actorType: 'rational',
    faction: 'monster',
    relations: { player: 'hostile', npc: 'hostile' },
    spawn: { minFloor: 3, weight: 2, count: 1 },
    xp: 4,
    loot: {
      drops: [
        { itemId: 'echo_shard', weight: 2 },
        { itemId: 'potion', weight: 1 },
        { itemId: 'great_potion', weight: 1 },
      ],
    },
    tags: ['archetype', 'thief'],
  },
  skeptic: {
    id: 'skeptic',
    name: 'Скептик',
    glyph: 'S',
    color: '#80cbc4',
    kind: 'monster',
    stats: { hp: 7, attack: 2, defence: 3, speed: 1 },
    behavior: 'wander',
    actorType: 'rule_following',
    faction: 'monster',
    relations: { player: 'hostile' },
    spawn: { minFloor: 4, weight: 1, count: 1 },
    xp: 6,
    loot: {
      drops: [
        { itemId: 'potion', weight: 3 },
        { itemId: 'armor', weight: 1 },
        { itemId: 'plate', weight: 1 },
      ],
    },
    tags: ['archetype', 'isolated_fon'],
  },
  zen_master: {
    id: 'zen_master',
    name: 'Дзен-мастер',
    glyph: 'Z',
    color: '#ffd54f',
    kind: 'npc',
    stats: { hp: 12, attack: 0, defence: 4, speed: 1 },
    behavior: 'idle',
    actorType: 'rule_following',
    faction: 'zen_master',
    relations: { player: 'friendly' },
    interaction: {
      kind: 'dialogue',
      lines: ['Не тянись — течение само вынесет.'],
    },
    tags: ['archetype', 'teacher'],
  },

  // Weak monster that spawns on early floors (T3.7 budget fix for floors 1-2)
  weak_monster: {
    id: "weak_monster",
    name: "Услабленный монстр",
    glyph: "W",
    color: "#ffd54f",
    kind: "monster",
    stats: { hp: 3, attack: 1, defence: 0, speed: 1 },
    behavior: "flee",
    actorType: "rational",
    faction: "monster",
    relations: { player: "hostile", npc: "hostile" },
    spawn: { minFloor: 1, weight: 2, count: 1 },
    xp: 1,
    loot: {
      drops: [
        { itemId: "dagger", weight: 1 },
        { itemId: "energy_cell", weight: 1 },
      ],
    },
    tags: ["archetype", "weak_fon", "easy"],
  },

  // --- Ordinary people / weak & strong fon ---
  commoner: {
    id: 'commoner',
    name: 'Обычный человек',
    glyph: 'c',
    color: '#b0bec5',
    kind: 'npc',
    stats: { hp: 5, attack: 1, defence: 1, speed: 1 },
    behavior: 'wander',
    actorType: 'rational',
    faction: 'npc',
    relations: { monster: 'hostile' },
    spawn: { minFloor: 2, weight: 3, count: 1 },
    interaction: {
      kind: 'dialogue',
      lines: ['Здесь тихо, пока не задержишься слишком долго.'],
    },
    tags: ['weak_fon'],
  },
  strong_fonter: {
    id: 'strong_fonter',
    name: 'Сильный фонщик',
    glyph: 'F',
    color: '#90caf9',
    kind: 'npc',
    stats: { hp: 10, attack: 3, defence: 2, speed: 1 },
    behavior: 'wander',
    actorType: 'rational',
    faction: 'npc',
    relations: { monster: 'hostile' },
    spawn: { minFloor: 3, weight: 1, count: 1 },
    interaction: {
      kind: 'item',
      itemId: 'sword',
      cost: { integrity: 2 },
      lines: ['Держи клинок эскалации. За всё платят — отдай часть себя.'],
    },
    tags: ['strong_fon'],
  },
  child: {
    id: 'child',
    name: 'Ребёнок',
    glyph: 'i',
    color: '#f48fb1',
    kind: 'npc',
    stats: { hp: 3, attack: 0, defence: 0, speed: 2 },
    behavior: 'flee',
    actorType: 'rule_following',
    faction: 'npc',
    relations: { monster: 'hostile' },
    spawn: { minFloor: 2, weight: 1, count: 1 },
    interaction: {
      kind: 'dialogue',
      lines: ['А ты до поверхности дойдёшь?'],
    },
    tags: ['weak_fon', 'unstable'],
  },
  elder: {
    id: 'elder',
    name: 'Старик',
    glyph: 'e',
    color: '#c9b7ad',
    kind: 'npc',
    stats: { hp: 4, attack: 1, defence: 2, speed: 0 },
    behavior: 'idle',
    actorType: 'rule_following',
    faction: 'npc',
    relations: { monster: 'hostile' },
    spawn: { minFloor: 2, weight: 1, count: 1 },
    interaction: {
      kind: 'item',
      itemId: 'potion',
      cost: { energy: 15 },
      lines: ['Возьми, сынок. Волю твою заберу — здесь даром не бывает.'],
    },
    tags: ['weak_fon', 'agreed'],
  },
};

export interface ValidationResult {
  ok: boolean;
  errors: string[];
}

/** Validate a registry of entity configs; returns human-readable errors (empty = ok). */
export function validateEntities(
  registry: Record<string, EntityConfig> = ENTITIES,
): ValidationResult {
  const errors: string[] = [];
  const seenIds = new Set<string>();

  for (const [key, cfg] of Object.entries(registry)) {
    if (seenIds.has(cfg.id)) errors.push(`duplicate id: '${cfg.id}'`);
    seenIds.add(cfg.id);

    if (cfg.id !== key) errors.push(`${key}: id '${cfg.id}' must match its key`);
    if (!cfg.name.trim()) errors.push(`${key}: empty name`);
    if (cfg.glyph.length !== 1) errors.push(`${key}: glyph must be exactly one character`);
    if (cfg.stats.hp <= 0) errors.push(`${key}: hp must be positive`);
    if (cfg.stats.attack < 0 || cfg.stats.defence < 0 || cfg.stats.speed < 0) {
      errors.push(`${key}: stats must not be negative`);
    }
    if (cfg.xp !== undefined && cfg.xp < 0) {
      errors.push(`${key}: xp must not be negative`);
    }
    if (!VALID_FACTIONS.has(cfg.faction)) errors.push(`${key}: invalid faction '${cfg.faction}'`);
    if (!VALID_BEHAVIORS.has(cfg.behavior)) {
      errors.push(`${key}: invalid behavior '${cfg.behavior}'`);
    }
    if (!VALID_ACTOR_TYPES.has(cfg.actorType)) {
      errors.push(`${key}: invalid actorType '${cfg.actorType}'`);
    }

    for (const [faction, relation] of Object.entries(cfg.relations)) {
      if (!VALID_FACTIONS.has(faction as Faction)) {
        errors.push(`${key}: invalid relation faction '${faction}'`);
      }
      if (!VALID_RELATIONS.has(relation as Relation)) {
        errors.push(`${key}: invalid relation '${relation}'`);
      }
    }

    if (cfg.interaction) {
      const inter = cfg.interaction;
      if (cfg.kind !== 'npc') {
        errors.push(`${key}: interaction is only valid for NPCs`);
      }
      if (!VALID_INTERACTION_KINDS.has(inter.kind)) {
        errors.push(`${key}: invalid interaction kind '${inter.kind}'`);
      }
      if (inter.kind === 'item') {
        if (!inter.itemId) {
          errors.push(`${key}: item interaction needs an itemId`);
        }
        const cost = inter.cost;
        const priced = !!(
          cost &&
          ((cost.integrity ?? 0) > 0 || (cost.energy ?? 0) > 0 || cost.trade)
        );
        if (!priced) {
          errors.push(`${key}: item interaction needs a cost (no free items)`);
        }
        if (cost?.integrity !== undefined && !(cost.integrity > 0)) {
          errors.push(`${key}: interaction cost integrity must be positive`);
        }
        if (cost?.energy !== undefined && !(cost.energy > 0)) {
          errors.push(`${key}: interaction cost energy must be positive`);
        }
        if (cost?.trade !== undefined && !cost.trade.trim()) {
          errors.push(`${key}: interaction cost trade must be a non-empty item id`);
        }
      }
      if (!Array.isArray(inter.lines) || inter.lines.length === 0) {
        errors.push(`${key}: interaction needs at least one line`);
      }
    }
  }

  return { ok: errors.length === 0, errors };
}
