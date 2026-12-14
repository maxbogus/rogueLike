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
});
