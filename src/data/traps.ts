/**
 * Trap registry — data-driven hazard definitions (T3.6).
 *
 * A trap triggers when the hero steps on its cell, dealing integrity damage
 * and/or an energy-drain debuff. `detectThreshold` is the minimum hero
 * `awareness` needed to spot the trap before stepping on it.
 *
 * Domain rule: this module must NOT import Phaser (tested in the node environment).
 */

export interface TrapEffect {
  /** Integrity damage applied when the trap fires. */
  damage?: number;
  /** Energy drained when the trap fires (a debuff). */
  energyDrain?: number;
}

export interface TrapConfig {
  id: string;
  name: string;
  glyph: string;
  color: string;
  effect: TrapEffect;
  /** Minimum hero awareness needed to detect the trap. */
  detectThreshold: number;
}

export const TRAPS: Record<string, TrapConfig> = {
  spike_trap: {
    id: 'spike_trap',
    name: 'Шипы',
    glyph: '^',
    color: '#ff6b6b',
    effect: { damage: 3 },
    detectThreshold: 1,
  },
  snare: {
    id: 'snare',
    name: 'Сеть',
    glyph: 'x',
    color: '#ffd54f',
    effect: { energyDrain: 20 },
    detectThreshold: 2,
  },
  hex_trap: {
    id: 'hex_trap',
    name: 'Порча',
    glyph: 'v',
    color: '#80cbc4',
    effect: { damage: 2, energyDrain: 10 },
    detectThreshold: 3,
  },
};

export interface ValidationResult {
  ok: boolean;
  errors: string[];
}

const HEX_PATTERN = /^#[0-9a-fA-F]{6}$/;

/** Validate a trap registry; returns human-readable errors (empty = ok). */
export function validateTraps(registry: Record<string, TrapConfig> = TRAPS): ValidationResult {
  const errors: string[] = [];
  for (const [key, cfg] of Object.entries(registry)) {
    if (cfg.id !== key) errors.push(`${key}: id '${cfg.id}' must match its key`);
    if (!cfg.name.trim()) errors.push(`${key}: empty name`);
    if (cfg.glyph.length !== 1) errors.push(`${key}: glyph must be exactly one character`);
    if (!HEX_PATTERN.test(cfg.color)) errors.push(`${key}: invalid colour '${cfg.color}'`);
    if (cfg.detectThreshold < 0) errors.push(`${key}: detectThreshold must not be negative`);
    if ((cfg.effect.damage ?? 0) < 0) errors.push(`${key}: damage must not be negative`);
    if ((cfg.effect.energyDrain ?? 0) < 0) {
      errors.push(`${key}: energyDrain must not be negative`);
    }
    if (!((cfg.effect.damage ?? 0) > 0 || (cfg.effect.energyDrain ?? 0) > 0)) {
      errors.push(`${key}: needs a damage or energyDrain effect`);
    }
  }
  return { ok: errors.length === 0, errors };
}
