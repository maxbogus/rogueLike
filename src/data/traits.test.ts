import { describe, expect, it } from 'vitest';
import { TRAITS, validateTraits, type TraitConfig } from './traits';

describe('TRAITS registry', () => {
  it('is valid (ids match keys, positive ranks and effects)', () => {
    const result = validateTraits();
    expect(result.errors).toEqual([]);
    expect(result.ok).toBe(true);
  });

  it('offers 1-3 rank archetype traits', () => {
    const ids = Object.keys(TRAITS);
    expect(ids).toEqual(expect.arrayContaining(['skeptic', 'escalator', 'appropriator', 'zen']));
    for (const trait of Object.values(TRAITS)) {
      expect(trait.maxRank).toBeGreaterThanOrEqual(1);
      expect(trait.maxRank).toBeLessThanOrEqual(3);
      expect(trait.name.trim().length).toBeGreaterThan(0);
    }
  });
});

describe('validateTraits', () => {
  it('rejects a trait whose id does not match its key', () => {
    const bad = { alpha: { ...TRAITS.skeptic, id: 'beta' } } as Record<string, TraitConfig>;
    expect(validateTraits(bad).errors.join('|')).toContain('must match its key');
  });

  it('rejects a trait with no positive effect', () => {
    const bad = {
      alpha: { ...TRAITS.skeptic, id: 'alpha', effect: {} },
    } as Record<string, TraitConfig>;
    expect(validateTraits(bad).errors.join('|')).toContain('positive effect');
  });

  it('rejects a non-positive maxRank', () => {
    const bad = {
      alpha: { ...TRAITS.skeptic, id: 'alpha', maxRank: 0 },
    } as Record<string, TraitConfig>;
    expect(validateTraits(bad).errors.join('|')).toContain('maxRank must be positive');
  });
});
