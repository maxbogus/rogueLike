/**
 * Inventory presentation model — turns the hero's bag and equipment into the
 * entries an inventory screen renders (name, glyph, kind, effect, action).
 *
 * Pure domain: no Phaser imports, so it is testable in the node environment
 * (same pattern as `menu.ts` / `results.ts`).
 */

import { ITEMS, type ItemKind } from '../data/items';
import type { GameState } from './GameState';

export interface InventoryEntry {
  itemId: string;
  name: string;
  glyph: string;
  color: string;
  kind: ItemKind;
  description: string;
  /** Human-readable numeric summary (bonuses and passive costs). */
  effect: string;
  /** True when selecting the entry uses it (consumable / healing artifact). */
  usable: boolean;
  /** Comparison against the equipped item in the same slot (weapons/armor only). */
  comparison?: string;
}

export interface InventoryView {
  entries: InventoryEntry[];
  weapon: string | null;
  armor: string | null;
  count: number;
}

/** Comparison of a weapon/armor candidate against the currently equipped slot item. */
export interface EquipComparison {
  slot: 'weapon' | 'armor';
  currentItemId: string | null;
  currentBonus: number;
  newBonus: number;
  /** Human-readable summary, e.g. "+3 атаки (сейчас: +2, лучше на 1)". */
  text: string;
}

/** Render an item's numeric effect as a short human-readable string. */
export function itemEffectText(itemId: string): string {
  const config = ITEMS[itemId];
  if (!config) {
    return '';
  }
  const parts: string[] = [];
  if ((config.effect.heal ?? 0) > 0) parts.push(`+${config.effect.heal} целостности`);
  if ((config.effect.energyRestore ?? 0) > 0) parts.push(`+${config.effect.energyRestore} энергии`);
  if ((config.effect.attackBonus ?? 0) > 0) parts.push(`+${config.effect.attackBonus} атаки`);
  if ((config.effect.defenceBonus ?? 0) > 0) parts.push(`+${config.effect.defenceBonus} защиты`);
  if (config.cost?.integrity_drain) parts.push(`-${config.cost.integrity_drain} целостности/ход`);
  if (config.cost?.energy_drain) parts.push(`-${config.cost.energy_drain} энергии/ход`);
  return parts.join(', ');
}

/**
 * Compare a weapon/armor candidate with what the hero has equipped in that
 * slot. Returns null for non-equipment items. This powers the inventory's
 * "hover a piece of gear that has an analogue in the slot" comparison line.
 */
export function equippedComparison(state: GameState, itemId: string): EquipComparison | null {
  const config = ITEMS[itemId];
  if (!config || (config.kind !== 'weapon' && config.kind !== 'armor')) {
    return null;
  }
  const slot = config.kind;
  const currentItemId = state.equipment[slot];
  const bonusOf = (id: string | null): number => {
    if (!id) {
      return 0;
    }
    const candidate = ITEMS[id];
    if (!candidate) {
      return 0;
    }
    return slot === 'weapon'
      ? (candidate.effect.attackBonus ?? 0)
      : (candidate.effect.defenceBonus ?? 0);
  };
  const newBonus = bonusOf(itemId);
  const currentBonus = bonusOf(currentItemId);
  const stat = slot === 'weapon' ? 'атаки' : 'защиты';
  let text: string;
  if (!currentItemId) {
    text = `+${newBonus} ${stat} (слот пуст)`;
  } else {
    const delta = newBonus - currentBonus;
    const verdict =
      delta === 0 ? 'без изменений' : delta > 0 ? `лучше на ${delta}` : `хуже на ${-delta}`;
    text = `+${newBonus} ${stat} (сейчас: +${currentBonus}, ${verdict})`;
  }
  return { slot, currentItemId, currentBonus, newBonus, text };
}

/** Build the inventory screen's view model from the hero's current state. */
export function buildInventoryView(state: GameState): InventoryView {
  const entries = state.inventory.map((itemId) => {
    const config = ITEMS[itemId];
    const kind = config?.kind ?? 'artifact';
    const isHealingArtifact = kind === 'artifact' && (config?.effect.heal ?? 0) > 0;
    return {
      itemId,
      name: config?.name ?? itemId,
      glyph: config?.glyph ?? '?',
      color: config?.color ?? '#ffffff',
      kind,
      description: config?.description ?? '',
      effect: itemEffectText(itemId),
      usable: kind === 'consumable' || isHealingArtifact,
      comparison: equippedComparison(state, itemId)?.text,
    };
  });
  return {
    entries,
    weapon: state.equipment.weapon,
    armor: state.equipment.armor,
    count: entries.length,
  };
}
