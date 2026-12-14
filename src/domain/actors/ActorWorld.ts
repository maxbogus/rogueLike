/**
 * Actor world: runs the shared AI brain for a group of actors (monsters + NPCs).
 *
 * Outcomes are not scripted: every actor independently assesses the nearest
 * hostile (by faction relations), weighs tuned threat scores and then attacks
 * / hunts / flees / wanders / idles. Monster-vs-NPC warfare and
 * "strong pursues, weak flees, zen_master never attacks" are emergent from
 * those local rules.
 *
 * Domain rule: no Phaser imports (tested in the node environment).
 */

import type { GeneratedFloor } from '../../procedural/DungeonGenerator';
import type { SeededRandom } from '../../procedural/random';
import { act, type AITurnResult } from '../ai/AIBrain';
import { CALIBRATED_COMBAT_TUNING, type CombatTuning } from '../combat/tuning';
import { EntityFactory } from '../entities/EntityFactory';
import type { Entity, Position } from '../entities/Entity';

export interface ActorSpawn {
  id: string;
  position: Position;
}

export interface ActorTurnEntry extends AITurnResult {
  configId: string;
  turn: number;
}

export interface ActorWorldOptions {
  map: GeneratedFloor;
  turns: number;
  tuning?: CombatTuning;
  rng?: SeededRandom;
}

/** Instantiate actors from config ids and map positions. */
export function spawnActors(spawns: readonly ActorSpawn[]): Entity[] {
  return spawns.map(({ id, position }) => EntityFactory.create(id, position));
}

/**
 * Run `turns` AI turns for every actor in order (dead actors are skipped).
 * Returns the turn log (one entry per actor turn) for assertions/inspection.
 */
export function runActorTurns(
  actors: readonly Entity[],
  options: ActorWorldOptions,
): ActorTurnEntry[] {
  const tuning = options.tuning ?? CALIBRATED_COMBAT_TUNING;
  const log: ActorTurnEntry[] = [];
  for (let turn = 0; turn < options.turns; turn++) {
    for (const actor of actors) {
      if (!actor.isAlive()) {
        continue;
      }
      const result = act(actor, actors, { map: options.map, rng: options.rng, tuning });
      log.push({ ...result, configId: actor.configId, turn });
    }
  }
  return log;
}
