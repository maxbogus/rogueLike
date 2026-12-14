import { describe, expect, it } from 'vitest';
import { PLAYER } from './entities';
import { ITEMS, validateItems, type ItemConfig } from './items';

describe('ITEMS registry', () => {
  it('passes validation', () => {
    const result = validateItems();
    expect(result.errors).toEqual([]);
    expect(result.ok).toBe(true);
  });

  it('contains the player starting inventory items', () => {
    for (const id of PLAYER.startingInventory) {
      expect(ITEMS[id]).toBeDefined();
    }
  });

  it('has potion, sword and armor with the expected effects', () => {
    expect(ITEMS.potion.kind).toBe('consumable');
    expect(ITEMS.potion.effect.heal).toBeGreaterThan(0);
    expect(ITEMS.sword.kind).toBe('weapon');
    expect(ITEMS.sword.effect.attackBonus).toBeGreaterThan(0);
    expect(ITEMS.armor.kind).toBe('armor');
    expect(ITEMS.armor.effect.defenceBonus).toBeGreaterThan(0);
  });
});

describe('validateItems', () => {
  it('rejects a mismatched key and an invalid kind', () => {
    const bad = { wrong: { ...ITEMS.potion, kind: 'magic' } as unknown as ItemConfig };
    const result = validateItems(bad);
    const text = result.errors.join('|');
    expect(result.ok).toBe(false);
    expect(text).toContain('must match its key');
    expect(text).toContain('invalid kind');
  });
});
