/**
 * Traits — DoomRL-style passive perks (T4.7).
 *
 * One trait point is spent per level-up; each trait has 1-3 ranks and grants a
 * flat per-rank effect. Names follow the `character_types` archetypes so the
 * climb's progression reads as the hero's own dispositions.
 *
 * Domain rule: no Phaser imports (tested in the node environment).
 */

export interface TraitEffect {
  /** Max integrity added per rank. */
  maxIntegrity?: number;
  /** Attack added per rank. */
  attack?: number;
  /** Defence added per rank. */
  defence?: number;
  /** Awareness added per rank (vision radius / trap detection). */
  awareness?: number;
}

export interface TraitConfig {
  id: string;
  name: string;
  description: string;
  maxRank: number;
  effect: TraitEffect;
}

export const TRAITS: Record<string, TraitConfig> = {
  skeptic: {
    id: 'skeptic',
    name: 'Скептик',
    description: 'Не верит на слово: +2 к макс. целостности за ранг.',
    maxRank: 3,
    effect: { maxIntegrity: 2 },
  },
  escalator: {
    id: 'escalator',
    name: 'Эскалатор',
    description: 'Берёт своё: +1 к атаке за ранг.',
    maxRank: 3,
    effect: { attack: 1 },
  },
  appropriator: {
    id: 'appropriator',
    name: 'Цеплятель',
    description: 'Держит удар: +1 к защите за ранг.',
    maxRank: 3,
    effect: { defence: 1 },
  },
  zen: {
    id: 'zen',
    name: 'Дзен',
    description: 'Слышит течение: +1 к осознанности за ранг.',
    maxRank: 3,
    effect: { awareness: 1 },
  },
};

export interface TraitValidationResult {
  ok: boolean;
  errors: string[];
}

const EFFECT_FIELDS: readonly (keyof TraitEffect)[] = [
  'maxIntegrity',
  'attack',
  'defence',
  'awareness',
];

/** Validate a trait registry; returns human-readable errors (empty = ok). */
export function validateTraits(
  registry: Record<string, TraitConfig> = TRAITS,
): TraitValidationResult {
  const errors: string[] = [];
  for (const [key, cfg] of Object.entries(registry)) {
    if (cfg.id !== key) errors.push(`${key}: id '${cfg.id}' must match its key`);
    if (!cfg.name.trim()) errors.push(`${key}: empty name`);
    if (!(cfg.maxRank >= 1)) errors.push(`${key}: maxRank must be positive`);
    const hasEffect = EFFECT_FIELDS.some((field) => (cfg.effect[field] ?? 0) > 0);
    if (!hasEffect) errors.push(`${key}: needs a positive effect`);
    for (const field of EFFECT_FIELDS) {
      if ((cfg.effect[field] ?? 0) < 0) errors.push(`${key}: effect ${field} must not be negative`);
    }
  }
  return { ok: errors.length === 0, errors };
}
