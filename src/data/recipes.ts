/**
 * Materialization recipes — data-driven "belief makes reality" crafting.
 *
 * World rules from `books/fiction-book`:
 * - R-6: materialization spends integrity ("за всё платят");
 * - R-7: taboos — no creating information from nothing, no returning the dead.
 *
 * Every recipe therefore consumes real source item(s): the "from nothing"
 * taboo is encoded here (`consumes` is non-empty) and re-checked at runtime.
 *
 * Domain rule: this module must NOT import Phaser (tested in the node environment).
 */

import { ITEMS, type ItemConfig } from './items';

export interface MaterializeRecipe {
  id: string;
  /** Integrity (belief) spent to materialize. Must be positive. */
  integrityCost: number;
  /** Source item ids consumed — never empty ("cannot create from nothing"). */
  consumes: string[];
  /** Item id materialized into the inventory. */
  produces: string;
  /** Auto-equip the produced weapon/armor into its slot (upgrade recipes). */
  autoEquip?: boolean;
}

export const RECIPES: Record<string, MaterializeRecipe> = {
  // Upgrade: a dull dagger is honed (materialized) into a sword.
  sharpen_dagger: {
    id: 'sharpen_dagger',
    integrityCost: 3,
    consumes: ['dagger'],
    produces: 'sword',
    autoEquip: true,
  },
  // Create: solidified belief (echo_shard) is materialized into protective armor.
  forge_armor: {
    id: 'forge_armor',
    integrityCost: 4,
    consumes: ['echo_shard'],
    produces: 'armor',
    autoEquip: true,
  },
};

export interface ValidationResult {
  ok: boolean;
  errors: string[];
}

const EQUIP_SLOTS: ReadonlySet<string> = new Set(['weapon', 'armor']);

/** Validate a recipe registry; returns human-readable errors (empty = ok). */
export function validateRecipes(
  recipes: Record<string, MaterializeRecipe> = RECIPES,
  items: Record<string, ItemConfig> = ITEMS,
): ValidationResult {
  const errors: string[] = [];
  for (const [key, recipe] of Object.entries(recipes)) {
    if (recipe.id !== key) errors.push(`${key}: id '${recipe.id}' must match its key`);
    if (!(recipe.integrityCost > 0)) {
      errors.push(`${key}: integrityCost must be positive`);
    }
    if (recipe.consumes.length === 0) {
      errors.push(`${key}: cannot create from nothing (consumes must not be empty)`);
    }
    for (const sourceId of recipe.consumes) {
      if (!items[sourceId]) errors.push(`${key}: unknown consumes item '${sourceId}'`);
    }
    if (!items[recipe.produces]) {
      errors.push(`${key}: unknown produces item '${recipe.produces}'`);
    }
    if (recipe.consumes.includes(recipe.produces)) {
      errors.push(`${key}: produces '${recipe.produces}' must differ from its sources`);
    }
    if (
      recipe.autoEquip &&
      items[recipe.produces] &&
      !EQUIP_SLOTS.has(items[recipe.produces].kind)
    ) {
      errors.push(
        `${key}: autoEquip requires a weapon or armor, got '${items[recipe.produces].kind}'`,
      );
    }
  }
  return { ok: errors.length === 0, errors };
}
