/**
 * Deterministic monster loot rolls (T4.6).
 *
 * A loot table is rolled once when an actor dies; the pick is seeded from the
 * run seed, floor and turn plus the dead actor's id and position, so the same
 * kill always yields the same drop.
 *
 * Domain rule: no Phaser imports (tested in the node environment).
 */

import type { LootTable } from '../data/entities';
import type { Position } from '../domain/entities/Entity';
import { SeededRandom } from './random';

export interface LootRollOptions {
  seed: number;
  floor: number;
  turn: number;
  position: Position;
  id: string;
}

const FLOOR_SALT = 2305843009;
const TURN_SALT = 1315423911;
const X_SALT = 73856093;
const Y_SALT = 19349663;

function idHash(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (Math.imul(hash, 31) + id.charCodeAt(i)) >>> 0;
  }
  return hash;
}

/** Pick one weighted drop for the given kill, or null when the table is empty. */
export function rollLoot(loot: LootTable | undefined, options: LootRollOptions): string | null {
  const drops = (loot?.drops ?? []).filter((drop) => drop.weight > 0);
  if (drops.length === 0) {
    return null;
  }
  const seed =
    (options.seed +
      options.floor * FLOOR_SALT +
      options.turn * TURN_SALT +
      options.position.x * X_SALT +
      options.position.y * Y_SALT +
      idHash(options.id)) >>>
    0;
  const rng = new SeededRandom(seed);
  const total = drops.reduce((sum, drop) => sum + drop.weight, 0);
  let roll = rng.next() * total;
  for (const drop of drops) {
    roll -= drop.weight;
    if (roll < 0) {
      return drop.itemId;
    }
  }
  return drops[drops.length - 1].itemId;
}
