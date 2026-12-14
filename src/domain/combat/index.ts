export {
  computeDamage,
  decideIntent,
  isHostile,
  resolveAttack,
  resolveEncounter,
  type AttackResult,
  type CombatIntent,
  type EncounterResolution,
} from './Combat';
export { CALIBRATED_COMBAT_TUNING, UNCALIBRATED_COMBAT_TUNING, type CombatTuning } from './tuning';
export {
  hostilePairs,
  simulateEncounters,
  type ArchetypeFleeStats,
  type FactionFleeStats,
  type SimulationOptions,
  type SimulationStats,
} from './Simulation';
