/**
 * Pure trap helpers — detection by awareness and trigger resolution (T3.6).
 * No Phaser, no mutation of the caller's state.
 */

import type { TrapConfig } from '../data/traps';
import type { Position } from '../domain/entities/Entity';

export interface TrapPlacement {
  trapId: string;
  position: Position;
  triggered: boolean;
}

export interface TrapTrigger {
  trapId: string;
  damage: number;
  energyDrain: number;
}

/** True when the hero's `awareness` reaches the trap's detection threshold. */
export function isTrapDetected(trap: TrapConfig, awareness: number): boolean {
  return awareness >= trap.detectThreshold;
}

/** Resolve an untriggered trap placement; null when the trap is already spent. */
export function resolveTrapTrigger(trap: TrapConfig, placement: TrapPlacement): TrapTrigger | null {
  if (placement.triggered) {
    return null;
  }
  return {
    trapId: trap.id,
    damage: Math.max(0, trap.effect.damage ?? 0),
    energyDrain: Math.max(0, trap.effect.energyDrain ?? 0),
  };
}
