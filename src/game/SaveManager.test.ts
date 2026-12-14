import { describe, expect, it, vi } from 'vitest';
import { PLAYER } from '../data/entities';
import { DEFAULT_ENERGY, GameState, SAVE_VERSION, START_POSITION } from './GameState';
import {
  SAVE_KEY,
  SaveManager,
  createBrowserSaveManager,
  migrateSave,
  type StorageLike,
} from './SaveManager';

class MemoryStorage implements StorageLike {
  private map = new Map<string, string>();

  getItem(key: string): string | null {
    const value = this.map.get(key);
    return value === undefined ? null : value;
  }

  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }

  removeItem(key: string): void {
    this.map.delete(key);
  }

  raw(key: string): string | undefined {
    return this.map.get(key);
  }

  setRaw(key: string, value: string): void {
    this.map.set(key, value);
  }
}

const throwingStorage: StorageLike = {
  getItem() {
    throw new Error('boom');
  },
  setItem() {
    throw new Error('boom');
  },
  removeItem() {
    throw new Error('boom');
  },
};

describe('SaveManager', () => {
  it('round-trips game state through save/load', () => {
    const storage = new MemoryStorage();
    const manager = new SaveManager(storage);
    const state = GameState.createNew(123);
    state.move(2, 1);
    state.pickUp('potion');

    manager.save(state);
    expect(manager.load()?.toJSON()).toEqual(state.toJSON());
  });

  it('writes the save with the current version', () => {
    const storage = new MemoryStorage();
    new SaveManager(storage).save(GameState.createNew(1));

    const raw = storage.raw(SAVE_KEY);
    expect(raw).toBeTruthy();
    expect(JSON.parse(raw as string).version).toBe(SAVE_VERSION);
  });

  it('reports hasSave and supports deleteSave', () => {
    const storage = new MemoryStorage();
    const manager = new SaveManager(storage);
    expect(manager.hasSave()).toBe(false);

    manager.save(GameState.createNew(1));
    expect(manager.hasSave()).toBe(true);

    manager.deleteSave();
    expect(manager.hasSave()).toBe(false);
    expect(manager.load()).toBeNull();
  });

  it('migrates a legacy v0 save (no version) to the current version', () => {
    const storage = new MemoryStorage();
    storage.setRaw(
      SAVE_KEY,
      JSON.stringify({ seed: 5, floor: 2, position: { x: 4, y: 3 }, inventory: ['potion'] }),
    );

    const data = new SaveManager(storage).load()?.toJSON();
    expect(data?.version).toBe(SAVE_VERSION);
    expect(data?.seed).toBe(5);
    expect(data?.floor).toBe(2);
    expect(data?.position).toEqual({ x: 4, y: 3 });
    expect(data?.inventory).toEqual(['potion']);
    expect(data?.integrity).toBe(PLAYER.stats.hp);
    expect(data?.energy).toBe(DEFAULT_ENERGY);
  });

  it('fills defaults when legacy fields are missing', () => {
    const storage = new MemoryStorage();
    storage.setRaw(SAVE_KEY, JSON.stringify({}));

    const data = new SaveManager(storage).load()?.toJSON();
    expect(data?.position).toEqual(START_POSITION);
    expect(data?.inventory).toEqual([]);
    expect(data?.floor).toBe(1);
    expect(data?.awareness).toBe(0);
    expect(data?.currentMap.theme.floor).toBe(1);
  });

  it('migrates a v1 save to the current version with empty equipment and floor items', () => {
    const storage = new MemoryStorage();
    storage.setRaw(
      SAVE_KEY,
      JSON.stringify({
        version: 1,
        seed: 3,
        floor: 1,
        integrity: 7,
        energy: 50,
        awareness: 1,
        position: { x: 2, y: 2 },
        inventory: [],
      }),
    );

    const data = new SaveManager(storage).load()?.toJSON();
    expect(data?.version).toBe(SAVE_VERSION);
    expect(data?.equipment).toEqual({ weapon: null, armor: null });
    expect(data?.floorItems).toEqual([]);
    expect(data?.integrity).toBe(7);
    expect(data?.difficulty).toBe(0);
    expect(data?.unlockedDifficulty).toBe(0);
  });

  it('migrates a v3 save to the current version with default difficulty tiers', () => {
    const storage = new MemoryStorage();
    storage.setRaw(
      SAVE_KEY,
      JSON.stringify({
        version: 3,
        seed: 2,
        floor: 5,
        integrity: 6,
        energy: 40,
        awareness: 2,
        position: { x: 3, y: 3 },
        inventory: [],
      }),
    );

    const data = new SaveManager(storage).load()?.toJSON();
    expect(data?.version).toBe(SAVE_VERSION);
    expect(data?.difficulty).toBe(0);
    expect(data?.unlockedDifficulty).toBe(0);
  });

  it('returns null on malformed json', () => {
    const storage = new MemoryStorage();
    storage.setRaw(SAVE_KEY, '{not valid json');
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});

    expect(new SaveManager(storage).load()).toBeNull();
    spy.mockRestore();
  });

  it('does not throw when storage errors, and logs them', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const manager = new SaveManager(throwingStorage);

    expect(() => manager.save(GameState.createNew(1))).not.toThrow();
    expect(manager.load()).toBeNull();
    expect(manager.hasSave()).toBe(false);
    expect(() => manager.deleteSave()).not.toThrow();
    expect(spy).toHaveBeenCalled();

    spy.mockRestore();
  });
});

describe('migrateSave', () => {
  it('rejects non-object payloads', () => {
    expect(() => migrateSave(null)).toThrow();
    expect(() => migrateSave([])).toThrow();
    expect(() => migrateSave('nope')).toThrow();
  });

  it('leaves an already current save untouched', () => {
    const current = GameState.createNew(9).toJSON();
    expect(migrateSave(current)).toEqual(current);
  });
});

describe('createBrowserSaveManager', () => {
  it('returns undefined outside a browser (node test env)', () => {
    expect(createBrowserSaveManager()).toBeUndefined();
  });
});
