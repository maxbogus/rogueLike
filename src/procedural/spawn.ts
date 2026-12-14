/**
 * Deterministic floor placement for items and actors (T3.7).
 *
 * Placement is driven by each config's `SpawnRule` (`minFloor`, `weight`,
 * `count`) and seeded from the run seed + floor, so a floor's layout can be
 * reproduced from its seed.
 *
 * Domain rule: no Phaser imports (tested in the node environment).
 */

import { ENTITIES, type EntityConfig } from '../data/entities';
import { ITEMS, type ItemConfig } from '../data/items';
import type { Position } from '../domain/entities/Entity';
import { difficultyForFloor } from './difficulty';
import { Tile, type GeneratedFloor } from './DungeonGenerator';
import { SeededRandom, shuffle } from './random';

export interface FloorActorSpawn {
  /** Entity config id (monster or NPC). */
  id: string;
  position: Position;
}

export interface FloorItemSpawn {
  /** Item config id. */
  itemId: string;
  position: Position;
}

interface WeightedRule {
  id: string;
  weight: number;
  count: number;
}

export interface ActorSpawnOptions {
  map: GeneratedFloor;
  seed: number;
  floor: number;
  entities?: Record<string, EntityConfig>;
  /** Actor budget for the floor; defaults to `difficultyForFloor(floor).monsterCount`. */
  budget?: number;
}

export interface ItemSpawnOptions {
  map: GeneratedFloor;
  seed: number;
  floor: number;
  items?: Record<string, ItemConfig>;
  /** Item budget for the floor; defaults to `difficultyForFloor(floor).roomCount`. */
  budget?: number;
}

/** Placement salts so item and actor sequences do not mirror the map RNG. */
const ACTOR_SALT = 104729;
const ITEM_SALT = 1299709;

/** Walkable floor cells, excluding the hero's start cell. */
function placementCells(map: GeneratedFloor): Position[] {
  const cells: Position[] = [];
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      if (map.tiles[y][x] !== Tile.Floor) {
        continue;
      }
      if (x === map.start.x && y === map.start.y) {
        continue;
      }
      cells.push({ x, y });
    }
  }
  return cells;
}

/** Weighted pick among rules with positive weight (deterministic given `rng`). */
function weightedPick(rules: readonly WeightedRule[], rng: SeededRandom): WeightedRule | null {
  const total = rules.reduce((sum, rule) => sum + Math.max(0, rule.weight), 0);
  if (total <= 0) {
    return null;
  }
  let roll = rng.next() * total;
  for (const rule of rules) {
    roll -= Math.max(0, rule.weight);
    if (roll < 0) {
      return rule;
    }
  }
  return rules[rules.length - 1] ?? null;
}

/** Configs eligible on `floor`, reduced to their weighted spawn rules. */
function eligibleRules<T extends { id: string; spawn?: SpawnRuleLike }>(
  configs: Record<string, T>,
  floor: number,
): WeightedRule[] {
  const rules: WeightedRule[] = [];
  for (const config of Object.values(configs)) {
    const spawn = config.spawn;
    if (!spawn || spawn.minFloor > floor || spawn.weight <= 0 || spawn.count <= 0) {
      continue;
    }
    rules.push({ id: config.id, weight: spawn.weight, count: spawn.count });
  }
  return rules;
}

interface SpawnRuleLike {
  minFloor: number;
  weight: number;
  count: number;
}

/** Fill up to `budget` distinct cells, choosing types by spawn weight. */
function place(
  map: GeneratedFloor,
  seed: number,
  floor: number,
  budget: number,
  rules: WeightedRule[],
  salt: number,
): { id: string; position: Position }[] {
  if (budget <= 0 || rules.length === 0) {
    return [];
  }
  const rng = new SeededRandom((seed + floor * salt) >>> 0);
  const cells = shuffle(placementCells(map), rng);
  const placements: { id: string; position: Position }[] = [];
  let cursor = 0;
  while (placements.length < budget && cursor < cells.length) {
    const rule = weightedPick(rules, rng);
    if (!rule) {
      break;
    }
    const copies = Math.min(rule.count, budget - placements.length, cells.length - cursor);
    for (let i = 0; i < copies; i++) {
      placements.push({ id: rule.id, position: cells[cursor++] });
    }
  }
  return placements;
}

/** Deterministic monster/NPC spawns for `floor`, seeded from the run seed. */
export function spawnFloorActors(options: ActorSpawnOptions): FloorActorSpawn[] {
  const { map, seed, floor } = options;
  const configs = options.entities ?? ENTITIES;
  const budget = options.budget ?? difficultyForFloor(floor).monsterCount;
  return place(map, seed, floor, budget, eligibleRules(configs, floor), ACTOR_SALT);
}

/** Deterministic floor-item placement for `floor`, seeded from the run seed. */
export function spawnFloorItems(options: ItemSpawnOptions): FloorItemSpawn[] {
  const { map, seed, floor } = options;
  const configs = options.items ?? ITEMS;
  const budget = options.budget ?? difficultyForFloor(floor).roomCount;
  return place(map, seed, floor, budget, eligibleRules(configs, floor), ITEM_SALT).map((entry) => ({
    itemId: entry.id,
    position: entry.position,
  }));
}
