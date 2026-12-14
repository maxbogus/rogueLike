/**
 * Deterministic encounter simulation used to calibrate combat tuning.
 *
 * Samples hostile pairs from the ENTITIES roster with a seeded PRNG and
 * aggregates flee statistics (rational flee-rate, per archetype and faction).
 * Same seed + rounds + tuning always yields the same result.
 */

import { ENTITIES } from '../../data/entities';
import { SeededRandom } from '../../procedural/random';
import { EntityFactory } from '../entities/EntityFactory';
import { isHostile, resolveEncounter } from './Combat';
import { CALIBRATED_COMBAT_TUNING, type CombatTuning } from './tuning';

export interface ArchetypeFleeStats {
  encounters: number;
  flees: number;
  fleeRate: number;
}

export interface FactionFleeStats {
  encounters: number;
  flees: number;
  fleeRate: number;
}

export interface SimulationStats {
  rounds: number;
  encounters: number;
  fleeEvents: number;
  overallFleeRate: number;
  rationalDecisions: number;
  rationalFleeDecisions: number;
  rationalFleeRate: number;
  byArchetype: Record<string, ArchetypeFleeStats>;
  byFaction: Record<string, FactionFleeStats>;
}

export interface SimulationOptions {
  rounds?: number;
  tuning?: CombatTuning;
}

const DEFAULT_ROUNDS = 1000;

/** Unordered hostile pairs of entity config ids across the whole ENTITIES roster. */
export function hostilePairs(): [string, string][] {
  const ids = Object.keys(ENTITIES);
  const probes = ids.map((id) => EntityFactory.create(id));
  const pairs: [string, string][] = [];
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      if (isHostile(probes[i], probes[j])) {
        pairs.push([ids[i], ids[j]]);
      }
    }
  }
  return pairs;
}

function rate(part: number, whole: number): number {
  return whole === 0 ? 0 : part / whole;
}

/** Run a seeded Monte-Carlo simulation of hostile encounters. */
export function simulateEncounters(seed: number, options: SimulationOptions = {}): SimulationStats {
  const tuning = options.tuning ?? CALIBRATED_COMBAT_TUNING;
  const rounds = options.rounds ?? DEFAULT_ROUNDS;
  const pairs = hostilePairs();
  const rng = new SeededRandom(seed);

  const byArchetype: Record<string, ArchetypeFleeStats> = {};
  for (const id of Object.keys(ENTITIES)) {
    byArchetype[id] = { encounters: 0, flees: 0, fleeRate: 0 };
  }
  const byFaction: Record<string, FactionFleeStats> = {};

  let encounters = 0;
  let fleeEvents = 0;
  let rationalDecisions = 0;
  let rationalFleeDecisions = 0;

  for (let round = 0; round < rounds; round++) {
    const [idA, idB] = pairs[rng.nextInt(0, pairs.length - 1)];
    const a = EntityFactory.create(idA);
    const b = EntityFactory.create(idB);
    const resolution = resolveEncounter(a, b, tuning);
    encounters += 1;
    if (resolution.fleers.length > 0) {
      fleeEvents += 1;
    }

    const intents = resolution.intents;
    if (!intents) {
      continue;
    }

    for (const [entity, intent] of [
      [a, intents[0]],
      [b, intents[1]],
    ] as const) {
      const archetype = byArchetype[entity.configId];
      archetype.encounters += 1;
      const faction = (byFaction[entity.faction] ??= { encounters: 0, flees: 0, fleeRate: 0 });
      faction.encounters += 1;
      if (intent === 'flee') {
        archetype.flees += 1;
        faction.flees += 1;
      }
      if (entity.actorType === 'rational') {
        rationalDecisions += 1;
        if (intent === 'flee') {
          rationalFleeDecisions += 1;
        }
      }
    }
  }

  for (const stats of Object.values(byArchetype)) {
    stats.fleeRate = rate(stats.flees, stats.encounters);
  }
  for (const stats of Object.values(byFaction)) {
    stats.fleeRate = rate(stats.flees, stats.encounters);
  }

  return {
    rounds,
    encounters,
    fleeEvents,
    overallFleeRate: rate(fleeEvents, encounters),
    rationalDecisions,
    rationalFleeDecisions,
    rationalFleeRate: rate(rationalFleeDecisions, rationalDecisions),
    byArchetype,
    byFaction,
  };
}
