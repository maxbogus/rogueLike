import { describe, expect, it } from 'vitest';
import { GameState } from './GameState';
import { buildInventoryView, equippedComparison, itemEffectText } from './inventoryView';

describe('inventoryView', () => {
  it('lists bag items with names and effects', () => {
    const state = GameState.createNew(1);
    const view = buildInventoryView(state);
    expect(view.count).toBe(state.inventory.length);
    expect(view.entries[0]?.itemId).toBe('memory_fragment');
    expect(view.entries[0]?.name).toBe('Фрагмент памяти');
    expect(view.entries[0]?.effect).toContain('+5 целостности');
  });

  it('reports equipped weapon and armor slots', () => {
    const state = GameState.createNew(1);
    state.addToInventory('sword');
    state.addToInventory('armor');
    state.equipItem('sword');
    state.equipItem('armor');
    const view = buildInventoryView(state);
    expect(view.weapon).toBe('sword');
    expect(view.armor).toBe('armor');
    expect(view.entries.some((entry) => entry.itemId === 'sword')).toBe(false);
  });

  it('marks consumables and healing artifacts as usable, gear as equip', () => {
    const state = GameState.createNew(1);
    state.addToInventory('potion');
    state.addToInventory('sword');
    const view = buildInventoryView(state);
    expect(view.entries.find((e) => e.itemId === 'potion')?.usable).toBe(true);
    expect(view.entries.find((e) => e.itemId === 'sword')?.usable).toBe(false);
  });

  it('describes artifact passive costs', () => {
    expect(itemEffectText('echo_shard')).toContain('целостности/ход');
  });

  it('compares a bag weapon with the item equipped in the slot', () => {
    const state = GameState.createNew(1);
    state.addToInventory('sword');
    state.equipItem('sword');
    state.addToInventory('club');

    const comparison = equippedComparison(state, 'club');
    expect(comparison?.text).toContain('сейчас: +2');
    expect(comparison?.text).toContain('лучше на 1');
    const entry = buildInventoryView(state).entries.find((e) => e.itemId === 'club');
    expect(entry?.comparison).toBe(comparison?.text);
  });

  it('reports an empty slot for gear with nothing equipped', () => {
    const state = GameState.createNew(1);
    state.addToInventory('sword');
    expect(equippedComparison(state, 'sword')?.text).toContain('слот пуст');
  });

  it('has no comparison for non-equipment and describes energy restore', () => {
    const state = GameState.createNew(1);
    expect(equippedComparison(state, 'potion')).toBeNull();
    expect(itemEffectText('energy_cell')).toContain('+25 энергии');
  });
});
