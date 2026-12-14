/**
 * Pure materialization decision — no Phaser, no mutation of the caller's state.
 *
 * Encodes the two taboos of world rule R-7:
 * - "нельзя вернуть мёртвого": a dead hero (integrity <= 0) cannot materialize,
 *   and materialization never restores integrity (so it cannot resurrect);
 * - "нельзя из ничего": a recipe with no source (`consumes` empty) is rejected.
 */

import type { MaterializeRecipe } from '../data/recipes';

export type MaterializeFailure =
  'dead' | 'from_nothing' | 'missing_source' | 'not_enough_integrity';

export interface MaterializeResult {
  ok: boolean;
  reason?: MaterializeFailure;
  integritySpent: number;
  consumed: string[];
  produced: string | null;
}

export interface MaterializeContext {
  integrity: number;
  inventory: readonly string[];
}

function failure(reason: MaterializeFailure): MaterializeResult {
  return { ok: false, reason, integritySpent: 0, consumed: [], produced: null };
}

/**
 * Decide whether `recipe` can be materialized given the hero's integrity and
 * inventory. Returns the precise failure reason so callers/tests can assert on
 * the taboo that blocked it.
 */
export function materializeRecipe(
  recipe: MaterializeRecipe,
  context: MaterializeContext,
): MaterializeResult {
  // Taboo "нельзя вернуть мёртвого": the dead cannot act.
  if (context.integrity <= 0) {
    return failure('dead');
  }
  // Taboo "нельзя из ничего": every materialization needs real source matter.
  if (recipe.consumes.length === 0) {
    return failure('from_nothing');
  }
  // Every listed source must be present (one per entry).
  const remaining = [...context.inventory];
  for (const sourceId of recipe.consumes) {
    const index = remaining.indexOf(sourceId);
    if (index === -1) {
      return failure('missing_source');
    }
    remaining.splice(index, 1);
  }
  // Must survive the cost: spending your last integrity would be death, which
  // the "no returning the dead" taboo forbids.
  if (context.integrity <= recipe.integrityCost) {
    return failure('not_enough_integrity');
  }
  return {
    ok: true,
    integritySpent: recipe.integrityCost,
    consumed: [...recipe.consumes],
    produced: recipe.produces,
  };
}
