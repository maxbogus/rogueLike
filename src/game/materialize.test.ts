import { describe, expect, it } from 'vitest';
import type { MaterializeRecipe } from '../data/recipes';
import { materializeRecipe } from './materialize';

const recipe = (overrides: Partial<MaterializeRecipe> = {}): MaterializeRecipe => ({
  id: 'test',
  integrityCost: 3,
  consumes: ['dagger'],
  produces: 'sword',
  ...overrides,
});

describe('materializeRecipe', () => {
  it('spends integrity, consumes sources and produces the output', () => {
    const result = materializeRecipe(recipe(), { integrity: 10, inventory: ['dagger', 'potion'] });
    expect(result.ok).toBe(true);
    expect(result.integritySpent).toBe(3);
    expect(result.consumed).toEqual(['dagger']);
    expect(result.produced).toBe('sword');
  });

  it("respects the 'no returning the dead' taboo: a dead hero cannot materialize", () => {
    const result = materializeRecipe(recipe(), { integrity: 0, inventory: ['dagger'] });
    expect(result.ok).toBe(false);
    expect(result.reason).toBe('dead');
  });

  it("respects the 'no creation from nothing' taboo: empty consumes is rejected", () => {
    const result = materializeRecipe(recipe({ consumes: [] }), {
      integrity: 10,
      inventory: ['dagger'],
    });
    expect(result.ok).toBe(false);
    expect(result.reason).toBe('from_nothing');
  });

  it('requires the source item to be present', () => {
    const result = materializeRecipe(recipe(), { integrity: 10, inventory: ['potion'] });
    expect(result.ok).toBe(false);
    expect(result.reason).toBe('missing_source');
  });

  it('requires enough integrity to survive the cost (never materializes to death)', () => {
    const atCost = materializeRecipe(recipe({ integrityCost: 10 }), {
      integrity: 10,
      inventory: ['dagger'],
    });
    expect(atCost.ok).toBe(false);
    expect(atCost.reason).toBe('not_enough_integrity');

    const aboveCost = materializeRecipe(recipe({ integrityCost: 10 }), {
      integrity: 11,
      inventory: ['dagger'],
    });
    expect(aboveCost.ok).toBe(true);
    expect(aboveCost.integritySpent).toBe(10);
  });

  it('never adds integrity (materialization cannot resurrect)', () => {
    const result = materializeRecipe(recipe(), { integrity: 10, inventory: ['dagger'] });
    expect(result.ok).toBe(true);
    expect(result.integritySpent).toBeGreaterThan(0);
  });

  it('requires one source per duplicate entry', () => {
    const twice = recipe({ consumes: ['dagger', 'dagger'] });
    const one = materializeRecipe(twice, { integrity: 10, inventory: ['dagger'] });
    expect(one.ok).toBe(false);
    expect(one.reason).toBe('missing_source');
    const two = materializeRecipe(twice, { integrity: 10, inventory: ['dagger', 'dagger'] });
    expect(two.ok).toBe(true);
  });

  it('scales the cost with reality and checks the taboo against the scaled cost', () => {
    const atSurface = materializeRecipe(recipe(), {
      integrity: 10,
      inventory: ['dagger'],
      reality: 1,
    });
    expect(atSurface.ok).toBe(true);
    expect(atSurface.integritySpent).toBe(6);

    const tooPoor = materializeRecipe(recipe(), {
      integrity: 6,
      inventory: ['dagger'],
      reality: 1,
    });
    expect(tooPoor.ok).toBe(false);
    expect(tooPoor.reason).toBe('not_enough_integrity');
  });
});
