/**
 * Shared AI brain for monsters and NPCs: assess -> decide -> act.
 *
 * Assess finds the nearest living hostile entity via faction relations and
 * compares tuned threat scores. Decide picks one of five actions —
 * attack / hunt / flee / wander / idle — reusing the combat actor model.
 * Act executes the choice: an attack resolves damage, movement actions take a
 * single walkable step on the provided floor map.
 *
 * Domain rule: no Phaser imports (tested in the node environment).
 */

import { threatScore } from '../../data/entities';
import type { GeneratedFloor } from '../../procedural/DungeonGenerator';
import { shuffle, type SeededRandom } from '../../procedural/random';
import { decideIntent, isHostile, resolveAttack } from '../combat/Combat';
import { CALIBRATED_COMBAT_TUNING, type CombatTuning } from '../combat/tuning';
import { canStep } from '../map/movement';
import type { Entity, Position } from '../entities/Entity';

export type AIAction = 'attack' | 'hunt' | 'flee' | 'wander' | 'idle';

/** Chebyshev distance at which an attack lands. */
export const ATTACK_RANGE = 1;

export interface AIAssessment {
  target: Entity | null;
  targetId: string | null;
  distance: number;
  selfThreat: number;
  targetThreat: number;
}

export interface AIDecision {
  action: AIAction;
  targetId: string | null;
}

export interface AIBrainOptions {
  tuning?: CombatTuning;
}

export interface AIActOptions extends AIBrainOptions {
  map?: GeneratedFloor;
  rng?: SeededRandom;
}

export interface AITurnResult extends AIDecision {
  damage: number;
  moved: boolean;
}

const DIRECTIONS: readonly [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

function chebyshev(a: Position, b: Position): number {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
}

/** Nearest living hostile entity by relations (ties broken by configId). */
export function assess(
  self: Entity,
  others: readonly Entity[],
  tuning: CombatTuning = CALIBRATED_COMBAT_TUNING,
): AIAssessment {
  let target: Entity | null = null;
  let distance = Infinity;
  for (const candidate of others) {
    if (candidate === self || !candidate.isAlive() || !isHostile(self, candidate)) {
      continue;
    }
    const d = chebyshev(self.position, candidate.position);
    if (
      d < distance ||
      (d === distance && target !== null && candidate.configId < target.configId)
    ) {
      target = candidate;
      distance = d;
    }
  }
  const selfThreat = threatScore(self.stats, tuning.weights);
  const targetThreat = target ? threatScore(target.stats, tuning.weights) : 0;
  return {
    target,
    targetId: target ? target.configId : null,
    distance: target ? distance : 0,
    selfThreat,
    targetThreat,
  };
}

/** Choose an action: fight/flee a hostile, or fall back to the configured behavior. */
export function decide(
  self: Entity,
  others: readonly Entity[],
  options: AIBrainOptions = {},
): AIDecision {
  const tuning = options.tuning ?? CALIBRATED_COMBAT_TUNING;
  const assessment = assess(self, others, tuning);
  if (!assessment.target) {
    return { action: self.behavior, targetId: null };
  }
  if (decideIntent(self, assessment.target, tuning) === 'flee') {
    return { action: 'flee', targetId: assessment.target.configId };
  }
  const action: AIAction = assessment.distance <= ATTACK_RANGE ? 'attack' : 'hunt';
  return { action, targetId: assessment.target.configId };
}

/** Execute a decision: attack resolves damage, movement actions take one step. */
export function act(
  self: Entity,
  others: readonly Entity[],
  options: AIActOptions = {},
): AITurnResult {
  const tuning = options.tuning ?? CALIBRATED_COMBAT_TUNING;
  const decision = decide(self, others, { tuning });
  if (decision.action === 'attack') {
    const target = others.find((o) => o.configId === decision.targetId && o.isAlive());
    const damage = target ? resolveAttack(self, target).damage : 0;
    return { ...decision, damage, moved: false };
  }
  if (decision.action === 'idle' || !options.map) {
    return { ...decision, damage: 0, moved: false };
  }
  const target = decision.targetId
    ? (others.find((o) => o.configId === decision.targetId && o.isAlive()) ?? null)
    : null;
  const moved = moveByAction(self, target, decision.action, options.map, options.rng);
  return { ...decision, damage: 0, moved };
}

function moveByAction(
  self: Entity,
  target: Entity | null,
  action: AIAction,
  map: GeneratedFloor,
  rng?: SeededRandom,
): boolean {
  if (action === 'hunt' || action === 'flee') {
    if (!target) {
      return wander(self, map, rng);
    }
    return action === 'hunt'
      ? stepOptimizing(self, map, target.position, 'min')
      : stepOptimizing(self, map, target.position, 'max');
  }
  if (action === 'wander') {
    return wander(self, map, rng);
  }
  return false;
}

function wander(self: Entity, map: GeneratedFloor, rng?: SeededRandom): boolean {
  const candidates: [number, number][] = rng ? shuffle(DIRECTIONS, rng) : [...DIRECTIONS];
  for (const [dx, dy] of candidates) {
    if (canStep(map, self.position, dx, dy)) {
      self.position = { x: self.position.x + dx, y: self.position.y + dy };
      return true;
    }
  }
  return false;
}

function stepOptimizing(
  self: Entity,
  map: GeneratedFloor,
  toward: Position,
  mode: 'min' | 'max',
): boolean {
  const current = chebyshev(self.position, toward);
  let best: [number, number] | null = null;
  let bestDistance = current;
  for (const [dx, dy] of DIRECTIONS) {
    if (!canStep(map, self.position, dx, dy)) {
      continue;
    }
    const next = { x: self.position.x + dx, y: self.position.y + dy };
    const distance = chebyshev(next, toward);
    const better = mode === 'min' ? distance < bestDistance : distance > bestDistance;
    if (better) {
      best = [dx, dy];
      bestDistance = distance;
    }
  }
  if (!best) {
    return false;
  }
  self.position = { x: self.position.x + best[0], y: self.position.y + best[1] };
  return true;
}
