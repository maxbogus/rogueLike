/**
 * Unified combat + game-theory actor model.
 *
 * Damage is a single formula for player, monster and NPC alike:
 * `damage = max(1, attack - defence)`.
 *
 * A hostile encounter is decided by each actor's `actorType`:
 * - `rational` weighs strength (`threatScore`) — the weaker side flees;
 * - `irrational` ignores self-preservation and always fights;
 * - `rule_following` follows its fixed role (`behavior`) regardless of payoff.
 *
 * Domain rule: this module must NOT import Phaser (it is tested in the node environment).
 */

import { threatScore } from '../../data/entities';
import type { Entity } from '../entities/Entity';
import { CALIBRATED_COMBAT_TUNING, type CombatTuning } from './tuning';

export type CombatIntent = 'fight' | 'flee';

export interface AttackResult {
  damage: number;
  defenderHp: number;
  killed: boolean;
}

export interface EncounterResolution {
  hostile: boolean;
  /** Intents of `[a, b]`, or null when the pair is not hostile. */
  intents: [CombatIntent, CombatIntent] | null;
  /** Entities that decided to flee (their `behavior` is set to `'flee'`). */
  fleers: Entity[];
}

/** `damage = max(1, attack - defence)`; the single formula for every entity kind. */
export function computeDamage(attack: number, defence: number): number {
  return Math.max(1, attack - defence);
}

/** Apply one attack: reduce the defender's HP (clamped at 0) and report the outcome. */
export function resolveAttack(attacker: Entity, defender: Entity): AttackResult {
  const damage = computeDamage(attacker.stats.attack, defender.stats.defence);
  defender.stats.hp = Math.max(0, defender.stats.hp - damage);
  return {
    damage,
    defenderHp: defender.stats.hp,
    killed: !defender.isAlive(),
  };
}

/** Two entities are hostile if either side declares the other's faction hostile. */
export function isHostile(a: Entity, b: Entity): boolean {
  return a.relations[b.faction] === 'hostile' || b.relations[a.faction] === 'hostile';
}

/**
 * Decide whether `self` fights or flees against `foe`, based on its actor model:
 * - rational: flees only when the foe clearly outmatches (tuning.fleeThreshold);
 * - irrational: ignores threat and always fights;
 * - rule_following: follows its role — `hunt` fights, otherwise flees.
 */
export function decideIntent(
  self: Entity,
  foe: Entity,
  tuning: CombatTuning = CALIBRATED_COMBAT_TUNING,
): CombatIntent {
  if (self.actorType === 'irrational') {
    return 'fight';
  }
  if (self.actorType === 'rule_following') {
    return self.behavior === 'hunt' ? 'fight' : 'flee';
  }
  // rational: weigh strength with tuned weights and flee only past the threshold.
  const selfThreat = threatScore(self.stats, tuning.weights);
  const foeThreat = threatScore(foe.stats, tuning.weights);
  return foeThreat > selfThreat * tuning.fleeThreshold ? 'flee' : 'fight';
}

/**
 * Resolve a hostile encounter between `a` and `b`: compute both intents and
 * mark every fled entity with `behavior = 'flee'`. Non-hostile pairs do nothing.
 */
export function resolveEncounter(
  a: Entity,
  b: Entity,
  tuning: CombatTuning = CALIBRATED_COMBAT_TUNING,
): EncounterResolution {
  if (!isHostile(a, b)) {
    return { hostile: false, intents: null, fleers: [] };
  }
  const intentA = decideIntent(a, b, tuning);
  const intentB = decideIntent(b, a, tuning);
  const fleers: Entity[] = [];
  if (intentA === 'flee') {
    a.behavior = 'flee';
    fleers.push(a);
  }
  if (intentB === 'flee') {
    b.behavior = 'flee';
    fleers.push(b);
  }
  return { hostile: true, intents: [intentA, intentB], fleers };
}
