import { describe, expect, it } from 'vitest';
import { PLAYER } from '../data/entities';
import { DEFAULT_ENERGY, GameState, START_POSITION } from './GameState';

describe('GameState.createNew', () => {
  it('initialises fields from player config with a given seed', () => {
    const state = GameState.createNew(42);
    const data = state.toJSON();

    expect(data.seed).toBe(42);
    expect(data.integrity).toBe(PLAYER.stats.hp);
    expect(data.energy).toBe(DEFAULT_ENERGY);
    expect(data.awareness).toBe(0);
    expect(data.floor).toBe(1);
    expect(data.position).toEqual(START_POSITION);
    expect(data.inventory).toEqual(PLAYER.startingInventory);
  });
});

describe('GameState serialization', () => {
  it('round-trips through toJSON/fromSave', () => {
    const state = GameState.createNew(7);
    state.move(2, 3);
    state.pickUp('potion');

    const restored = GameState.fromSave(state.toJSON());
    expect(restored.toJSON()).toEqual(state.toJSON());
  });

  it('returns deep copies so callers cannot mutate internals', () => {
    const state = GameState.createNew(1);
    const json = state.toJSON();
    json.position.x = 999;
    json.inventory.push('hack');

    expect(state.toJSON().position.x).not.toBe(999);
    expect(state.inventory).not.toContain('hack');
  });
});

describe('GameState.move', () => {
  it('applies the delta to position', () => {
    const state = GameState.createNew(1);
    state.move(1, 0);
    state.move(0, -1);
    expect(state.position).toEqual({ x: START_POSITION.x + 1, y: START_POSITION.y - 1 });
  });
});

describe('GameState.takeDamage', () => {
  it('reduces integrity and clamps at zero', () => {
    const state = GameState.createNew(1);
    state.takeDamage(3);
    expect(state.integrity).toBe(PLAYER.stats.hp - 3);

    state.takeDamage(999);
    expect(state.integrity).toBe(0);
    expect(state.isAlive()).toBe(false);
  });

  it('ignores non-positive damage', () => {
    const state = GameState.createNew(1);
    state.takeDamage(0);
    state.takeDamage(-5);
    expect(state.integrity).toBe(PLAYER.stats.hp);
    expect(state.isAlive()).toBe(true);
  });
});

describe('GameState.descend', () => {
  it('increments the floor and resets position to start', () => {
    const state = GameState.createNew(1);
    state.move(4, 5);
    state.descend();

    expect(state.floor).toBe(2);
    expect(state.position).toEqual(START_POSITION);
  });
});

describe('GameState.inventory', () => {
  it('appends picked-up items without mutating the player config', () => {
    const state = GameState.createNew(1);
    state.addToInventory('potion');
    state.pickUp('sword');

    expect(state.inventory).toEqual([...PLAYER.startingInventory, 'potion', 'sword']);
    expect(PLAYER.startingInventory).not.toContain('sword');
  });
});
