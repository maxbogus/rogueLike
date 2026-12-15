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

  it('makes memory fragments heal and exposes a costed artifact', () => {
    expect(ITEMS.memory_fragment.kind).toBe('artifact');
    expect(ITEMS.memory_fragment.effect.heal).toBeGreaterThan(0);
    expect(ITEMS.echo_shard.kind).toBe('artifact');
    expect(ITEMS.echo_shard.cost?.integrity_drain).toBeGreaterThan(0);
    expect(ITEMS.echo_shard.cost?.energy_drain).toBeGreaterThan(0);
    expect(ITEMS.echo_shard.cost?.visibility).toBe('low');
  });

  it('adds tiered gear and an energy consumable', () => {
    expect(ITEMS.energy_cell.kind).toBe('consumable');
    expect(ITEMS.energy_cell.effect.energyRestore).toBeGreaterThan(0);
    expect(ITEMS.great_potion.effect.heal).toBeGreaterThan(ITEMS.potion.effect.heal ?? 0);
    expect(ITEMS.club.effect.attackBonus).toBeGreaterThan(ITEMS.sword.effect.attackBonus ?? 0);
    expect(ITEMS.plate.effect.defenceBonus).toBeGreaterThan(ITEMS.armor.effect.defenceBonus ?? 0);
  });

  it('ties the combat items to the four world archetypes via lore', () => {
    const expected: Record<string, string> = {
      potion: 'zen_master',
      sword: 'escalator',
      dagger: 'skeptic',
      armor: 'appropriator',
    };
    for (const [itemId, archetypeId] of Object.entries(expected)) {
      expect(ITEMS[itemId].lore?.archetypeId).toBe(archetypeId);
    }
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

  it('rejects an invalid visibility and a negative artifact drain', () => {
    const badVisibility = {
      ...ITEMS.echo_shard,
      cost: { ...ITEMS.echo_shard.cost, visibility: 'blink' },
    } as unknown as ItemConfig;
    expect(validateItems({ echo_shard: badVisibility }).errors.join('|')).toContain(
      'invalid visibility',
    );

    const badDrain = {
      ...ITEMS.echo_shard,
      cost: { ...ITEMS.echo_shard.cost, integrity_drain: -1 },
    } as unknown as ItemConfig;
    expect(validateItems({ echo_shard: badDrain }).errors.join('|')).toContain(
      'integrity_drain must not be negative',
    );
  });

  it('rejects an invalid lore archetype id', () => {
    const badLore = {
      ...ITEMS.sword,
      lore: { archetypeId: 'wizard' },
    } as unknown as ItemConfig;
    expect(validateItems({ sword: badLore }).errors.join('|')).toContain('invalid lore archetype');
  });

  it('accepts an energy-only consumable and rejects negative energyRestore', () => {
    expect(validateItems({ energy_cell: { ...ITEMS.energy_cell } }).ok).toBe(true);
    const bad = { ...ITEMS.energy_cell, effect: { energyRestore: -1 } };
    expect(validateItems({ energy_cell: bad }).errors.join('|')).toContain(
      'energyRestore must not be negative',
    );
  });
});
