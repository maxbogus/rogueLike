import { describe, expect, it } from 'vitest';
import { ITEMS } from './items';
import { RECIPES, validateRecipes, type MaterializeRecipe } from './recipes';

describe('RECIPES registry', () => {
  it('passes validation', () => {
    const result = validateRecipes();
    expect(result.errors).toEqual([]);
    expect(result.ok).toBe(true);
  });

  it('every recipe consumes a real source (taboo: no creation from nothing)', () => {
    for (const recipe of Object.values(RECIPES)) {
      expect(recipe.consumes.length).toBeGreaterThan(0);
      for (const sourceId of recipe.consumes) {
        expect(ITEMS[sourceId]).toBeDefined();
      }
    }
  });

  it('every recipe spends integrity and produces a real item', () => {
    for (const recipe of Object.values(RECIPES)) {
      expect(recipe.integrityCost).toBeGreaterThan(0);
      expect(ITEMS[recipe.produces]).toBeDefined();
    }
  });
});

describe('validateRecipes', () => {
  const validRecipe = (): MaterializeRecipe => ({
    id: 'sample',
    integrityCost: 2,
    consumes: ['dagger'],
    produces: 'sword',
  });

  it('rejects a recipe that creates from nothing (empty consumes)', () => {
    const bad = { sample: { ...validRecipe(), consumes: [] } };
    const result = validateRecipes(bad, ITEMS);
    expect(result.ok).toBe(false);
    expect(result.errors.join('|')).toContain('cannot create from nothing');
  });

  it('rejects a non-positive integrity cost', () => {
    const bad = { sample: { ...validRecipe(), integrityCost: 0 } };
    expect(validateRecipes(bad, ITEMS).errors.join('|')).toContain(
      'integrityCost must be positive',
    );
  });

  it('rejects unknown source and produced items', () => {
    const badSource = { sample: { ...validRecipe(), consumes: ['ghost'] } };
    expect(validateRecipes(badSource, ITEMS).errors.join('|')).toContain(
      "unknown consumes item 'ghost'",
    );
    const badProduced = { sample: { ...validRecipe(), produces: 'ghost' } };
    expect(validateRecipes(badProduced, ITEMS).errors.join('|')).toContain(
      "unknown produces item 'ghost'",
    );
  });

  it('rejects consuming and producing the same item', () => {
    const bad = { sample: { ...validRecipe(), consumes: ['sword'], produces: 'sword' } };
    expect(validateRecipes(bad, ITEMS).errors.join('|')).toContain('must differ');
  });

  it('rejects autoEquip on a non-equippable item', () => {
    const bad = { sample: { ...validRecipe(), produces: 'potion', autoEquip: true } };
    expect(validateRecipes(bad, ITEMS).errors.join('|')).toContain('autoEquip requires');
  });

  it('rejects a mismatched key', () => {
    const bad = { wrong: { ...validRecipe(), id: 'sample' } };
    expect(validateRecipes(bad, ITEMS).errors.join('|')).toContain('must match its key');
  });
});
