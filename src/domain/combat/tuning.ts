/**
 * Combat tuning — parameters calibrated by the encounter simulation.
 *
 * `weights` are exponents for `threatScore`; `fleeThreshold` is the strength
 * ratio at which a rational actor decides it is outmatched. Uncalibrated is
 * the original behaviour (any weaker rational flees); calibrated compresses
 * the score and requires a clear (~1.8x) advantage before fleeing, so actors
 * stop running away from every slightly stronger foe.
 */

import { DEFAULT_THREAT_WEIGHTS, type ThreatWeights } from '../../data/entities';

export interface CombatTuning {
  weights: ThreatWeights;
  fleeThreshold: number;
}

/** Original behaviour: a rational actor flees whenever it is weaker. */
export const UNCALIBRATED_COMBAT_TUNING: CombatTuning = {
  weights: DEFAULT_THREAT_WEIGHTS,
  fleeThreshold: 1,
};

/**
 * Calibrated via `simulateEncounters` over the ENTITIES roster:
 * rational flee-rate ~0.14, strongest fleeing archetype ~33%
 * (targets: overall < 0.5, every rational archetype <= 0.6).
 */
export const CALIBRATED_COMBAT_TUNING: CombatTuning = {
  weights: { attack: 0.5, hp: 0.25, speed: 0.25, defence: 1 },
  fleeThreshold: 1.8,
};
