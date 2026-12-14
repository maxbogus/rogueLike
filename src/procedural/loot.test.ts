import { describe, expect, it } from 'vitest';
import { ITEMS } from '../data/items';
import { rollLoot } from './loot';

const options = {
  seed: 1,
  floor: 1,
  turn: 0,
  position: { x: 3, y: 2 },
  id: 'escalator',
};

describe('rollLoot', () => {
  it('returns null when the loot table is missing, empty or all zero-weight', () => {
    expect(rollLoot(undefined, options)).toBeNull();
    expect(rollLoot({ drops: [] }, options)).toBeNull();
    expect(rollLoot({ drops: [{ itemId: 'potion', weight: 0 }] }, options)).toBeNull();
  });

  it('is deterministic for the same kill', () => {
    const loot = {
      drops: [
        { itemId: 'dagger', weight: 1 },
        { itemId: 'sword', weight: 1 },
      ],
    };
    expect(rollLoot(loot, options)).toBe(rollLoot(loot, options));
  });

  it('only returns valid items from the table', () => {
    const loot = {
      drops: [
        { itemId: 'potion', weight: 1 },
        { itemId: 'armor', weight: 1 },
      ],
    };
    const ids = new Set(loot.drops.map((drop) => drop.itemId));
    for (let seed = 1; seed <= 30; seed++) {
      const itemId = rollLoot(loot, { ...options, seed });
      expect(itemId).not.toBeNull();
      expect(ids.has(itemId as string)).toBe(true);
      expect(ITEMS[itemId as string]).toBeDefined();
    }
  });

  it('favours heavier drops across many rolls', () => {
    const loot = {
      drops: [
        { itemId: 'potion', weight: 5 },
        { itemId: 'armor', weight: 1 },
      ],
    };
    let potions = 0;
    let armors = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const itemId = rollLoot(loot, { ...options, seed });
      if (itemId === 'potion') potions++;
      if (itemId === 'armor') armors++;
    }
    expect(potions).toBeGreaterThan(armors);
  });

  it('depends on the kill context (turn changes the roll)', () => {
    const loot = {
      drops: [
        { itemId: 'potion', weight: 1 },
        { itemId: 'armor', weight: 1 },
      ],
    };
    const results = new Set<string | null>();
    for (let turn = 0; turn < 40; turn++) {
      results.add(rollLoot(loot, { ...options, turn }));
    }
    expect(results.size).toBeGreaterThan(1);
  });
});
