/**
 * Run results — pure summary of a finished/completed run for `ResultsScene`.
 *
 * A "run" is one difficulty tier: reaching its surface completes the tier
 * (`completed`), and clearing the final (true) tier is a `won`; losing all
 * integrity is a `lost`. Domain rule: no Phaser imports (tested in node).
 */

import { ITEMS } from '../data/items';
import {
  FLOORS_PER_DIFFICULTY,
  floorsForDifficulty,
  revelationsForTier,
} from '../data/story/tiers';
import type { Revelation } from '../data/story/types';
import type { Equipment, GameStateData } from './GameState';
import { maxIntegrityFor } from './progression';

export type RunOutcome = 'won' | 'completed' | 'lost';

export interface RunResult {
  outcome: RunOutcome;
  seed: number;
  difficulty: number;
  floor: number;
  finalFloor: number;
  integrity: number;
  maxIntegrity: number;
  inventory: string[];
  equipment: Equipment;
  /** Revelations granted by clearing this run's tier (empty on a loss). */
  revelations: Revelation[];
}

/**
 * Outcome of stepping on the exit tile: `null` means "just climb to the next
 * floor"; otherwise the run is over and the results screen must be shown.
 */
export function surfaceOutcome(difficulty: number, floor: number): 'won' | 'completed' | null {
  if (floor < floorsForDifficulty(difficulty)) {
    return null;
  }
  return difficulty >= FLOORS_PER_DIFFICULTY.length - 1 ? 'won' : 'completed';
}

/** Snapshot the run state into a plain result object. */
export function buildRunResult(state: GameStateData, outcome: RunOutcome): RunResult {
  return {
    outcome,
    seed: state.seed,
    difficulty: state.difficulty,
    floor: state.floor,
    finalFloor: floorsForDifficulty(state.difficulty),
    integrity: state.integrity,
    maxIntegrity: maxIntegrityFor(state),
    inventory: [...state.inventory],
    equipment: { weapon: state.equipment.weapon, armor: state.equipment.armor },
    revelations: outcome === 'lost' ? [] : revelationsForTier(state.difficulty),
  };
}

/** Human-readable list of results shown by `ResultsScene`. */
export function formatRunResult(result: RunResult): string[] {
  let outcomeLine: string;
  if (result.outcome === 'won') {
    outcomeLine = 'Победа — ты и есть система.';
  } else if (result.outcome === 'completed') {
    outcomeLine = 'Забег пройден — открыт следующий уровень сложности.';
  } else {
    outcomeLine = 'Поражение — целостность иссякла.';
  }

  const items = result.inventory.map((id) => ITEMS[id]?.name ?? id);
  const weapon = result.equipment.weapon
    ? (ITEMS[result.equipment.weapon]?.name ?? result.equipment.weapon)
    : '—';
  const armor = result.equipment.armor
    ? (ITEMS[result.equipment.armor]?.name ?? result.equipment.armor)
    : '—';

  const lines = [
    outcomeLine,
    `Сложность: ${result.difficulty + 1} / ${FLOORS_PER_DIFFICULTY.length}`,
    `Этаж: ${result.floor} / ${result.finalFloor}`,
    `Целостность: ${result.integrity} / ${result.maxIntegrity}`,
    `Инвентарь: ${items.length > 0 ? items.join(', ') : '—'}`,
    `Снаряжение: оружие — ${weapon}, броня — ${armor}`,
  ];
  for (const revelation of result.revelations) {
    lines.push(`Откровение: ${revelation.title} — ${revelation.text}`);
  }
  return lines;
}
