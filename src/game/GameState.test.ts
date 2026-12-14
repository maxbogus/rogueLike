import { describe, expect, it } from 'vitest';
import { PLAYER } from '../data/entities';
import { FLOORS_PER_DIFFICULTY } from '../data/story/tiers';
import { Tile } from '../procedural/DungeonGenerator';
import { DEFAULT_ENERGY, GameState } from './GameState';

describe('GameState.createNew', () => {
  it('initialises fields from player config with a given seed', () => {
    const state = GameState.createNew(42);
    const data = state.toJSON();

    expect(data.seed).toBe(42);
    expect(data.integrity).toBe(PLAYER.stats.hp);
    expect(data.energy).toBe(DEFAULT_ENERGY);
    expect(data.awareness).toBe(0);
    expect(data.floor).toBe(1);
    expect(data.position).toEqual(data.currentMap.start);
    expect(data.currentMap.theme.floor).toBe(1);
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
    const start = state.position;
    state.move(1, 0);
    state.move(0, -1);
    expect(state.position).toEqual({ x: start.x + 1, y: start.y - 1 });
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

describe('GameState.ascend', () => {
  it('increments the floor and resets position to start', () => {
    const state = GameState.createNew(1);
    state.move(4, 5);
    state.ascend();

    expect(state.floor).toBe(2);
    expect(state.currentMap.theme.floor).toBe(2);
    expect(state.position).toEqual(state.currentMap.start);
  });

  it('applies the next floor theme and persists floor in the save', () => {
    const state = GameState.createNew(1);
    expect(state.currentMap.theme.name).toBe('Поток');

    state.ascend();

    expect(state.floor).toBe(2);
    expect(state.currentMap.theme.name).toBe('Первая точка опоры');
    const restored = GameState.fromSave(state.toJSON());
    expect(restored.floor).toBe(2);
    expect(restored.currentMap.theme.floor).toBe(2);
  });
});

describe('GameState difficulty tiers', () => {
  it('starts on tier 0 with the first prime floor count', () => {
    const state = GameState.createNew(1);
    expect(state.difficulty).toBe(0);
    expect(state.unlockedDifficulty).toBe(0);
    expect(state.finalFloor).toBe(FLOORS_PER_DIFFICULTY[0]);
  });

  it('reaches the surface on the final floor of the tier', () => {
    const state = GameState.createNew(1);
    expect(state.isFinalFloor()).toBe(false);

    for (let floor = 1; floor < state.finalFloor; floor++) {
      state.ascend();
    }

    expect(state.floor).toBe(state.finalFloor);
    expect(state.isFinalFloor()).toBe(true);
  });

  it('unlocks the next tier and starts a fresh climb on it', () => {
    const state = GameState.createNew(1);
    state.move(2, 2);
    state.takeDamage(4);

    expect(state.beginNextDifficulty()).toBe(true);
    expect(state.difficulty).toBe(1);
    expect(state.unlockedDifficulty).toBe(1);
    expect(state.floor).toBe(1);
    expect(state.finalFloor).toBe(FLOORS_PER_DIFFICULTY[1]);
    expect(state.integrity).toBe(PLAYER.stats.hp);
  });

  it('stops unlocking on the final tier', () => {
    const state = GameState.createNew(1);
    const finalTier = FLOORS_PER_DIFFICULTY.length - 1;
    while (!state.isFinalDifficulty()) {
      expect(state.beginNextDifficulty()).toBe(true);
    }
    expect(state.difficulty).toBe(finalTier);
    expect(state.beginNextDifficulty()).toBe(false);
    expect(state.difficulty).toBe(finalTier);
  });

  it('reveals deeper world levels on higher difficulty tiers', () => {
    const firstTier = GameState.createNew(1, 0);
    for (let floor = 1; floor < 9; floor++) {
      firstTier.ascend();
    }
    expect(firstTier.floor).toBe(9);
    expect(firstTier.currentMap.theme.worldLevel).toBeLessThanOrEqual(2);

    const finalTier = GameState.createNew(1, 2);
    for (let floor = 1; floor < 9; floor++) {
      finalTier.ascend();
    }
    expect(finalTier.currentMap.theme.name).toBe('Имя');
  });

  it('persists difficulty and unlocked tiers in the save', () => {
    const state = GameState.createNew(4);
    state.beginNextDifficulty();
    const restored = GameState.fromSave(state.toJSON());
    expect(restored.difficulty).toBe(1);
    expect(restored.unlockedDifficulty).toBe(1);
    expect(restored.finalFloor).toBe(FLOORS_PER_DIFFICULTY[1]);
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

describe('GameState.currentMap', () => {
  it('generates the floor map from the seed and spawns at its start', () => {
    const state = GameState.createNew(42);
    expect(state.currentMap.width).toBeGreaterThan(0);
    expect(state.position).toEqual(state.currentMap.start);
  });

  it('returns a deep copy of the map', () => {
    const state = GameState.createNew(1);
    const map = state.currentMap;
    const before = map.tiles[0][0];
    map.tiles[0][0] = before === Tile.Wall ? Tile.Floor : Tile.Wall;
    expect(state.currentMap.tiles[0][0]).toBe(before);
  });
});

describe('GameState floor items and inventory', () => {
  it('picks up an item from the floor into the inventory', () => {
    const state = GameState.createNew(1);
    const spawned = state.floorItems.length;
    state.placeItem('potion', state.position);
    expect(state.floorItems).toHaveLength(spawned + 1);

    const picked = state.pickUpFromFloor();
    expect(picked).toBe('potion');
    expect(state.inventory).toContain('potion');
    expect(state.floorItems).toHaveLength(spawned);
  });

  it('returns null when there is nothing to pick up', () => {
    const state = GameState.createNew(1);
    expect(state.pickUpFromFloor()).toBeNull();
  });

  it('uses a consumable to heal integrity', () => {
    const state = GameState.createNew(1);
    state.addToInventory('potion');
    state.takeDamage(6);
    expect(state.useItem('potion')).toBe(true);
    expect(state.integrity).toBe(9);
    expect(state.inventory).not.toContain('potion');
  });

  it('does not use non-consumable or missing items', () => {
    const state = GameState.createNew(1);
    state.addToInventory('sword');
    expect(state.useItem('sword')).toBe(false);
    expect(state.useItem('potion')).toBe(false);
  });

  it('equips a weapon and raises attack', () => {
    const state = GameState.createNew(1);
    state.addToInventory('sword');
    expect(state.attack).toBe(PLAYER.stats.attack);
    expect(state.equipItem('sword')).toBe(true);
    expect(state.equipment.weapon).toBe('sword');
    expect(state.attack).toBe(PLAYER.stats.attack + 2);
    expect(state.inventory).not.toContain('sword');
  });

  it('equipping another weapon swaps the previous one back to inventory', () => {
    const state = GameState.createNew(1);
    state.addToInventory('sword');
    state.addToInventory('dagger');
    state.equipItem('sword');
    expect(state.attack).toBe(PLAYER.stats.attack + 2);

    expect(state.equipItem('dagger')).toBe(true);
    expect(state.equipment.weapon).toBe('dagger');
    expect(state.inventory).toContain('sword');
    expect(state.attack).toBe(PLAYER.stats.attack + 1);
  });

  it('equips armor and raises defence', () => {
    const state = GameState.createNew(1);
    state.addToInventory('armor');
    expect(state.equipItem('armor')).toBe(true);
    expect(state.equipment.armor).toBe('armor');
    expect(state.defence).toBe(PLAYER.stats.defence + 1);
  });

  it('cannot equip artifacts or missing items', () => {
    const state = GameState.createNew(1);
    expect(state.equipItem('memory_fragment')).toBe(false);
    expect(state.equipItem('sword')).toBe(false);
  });

  it('serialises equipment and floor items through toJSON/fromSave', () => {
    const state = GameState.createNew(3);
    state.placeItem('armor', { x: 5, y: 6 });
    state.addToInventory('sword');
    state.equipItem('sword');

    const restored = GameState.fromSave(state.toJSON());
    expect(restored.toJSON()).toEqual(state.toJSON());
    expect(restored.attack).toBe(PLAYER.stats.attack + 2);
    expect(restored.floorItems).toContainEqual({ itemId: 'armor', position: { x: 5, y: 6 } });
  });
});

describe('GameState fog of war', () => {
  it('starts with cells around the hero explored', () => {
    const state = GameState.createNew(5);
    const pos = state.position;
    expect(state.explored).toContain(`${pos.x},${pos.y}`);
  });

  it('revealAround adds cells and keeps previously explored ones', () => {
    const state = GameState.createNew(5);
    const start = state.position;
    const before = state.explored.length;
    state.revealAround({ x: 0, y: 0 }, 0);
    expect(state.explored).toContain('0,0');
    expect(state.explored).toContain(`${start.x},${start.y}`);
    expect(state.explored.length).toBeGreaterThanOrEqual(before);
  });

  it('resets explored when climbing to a new floor', () => {
    const state = GameState.createNew(5);
    state.revealAround({ x: 0, y: 0 }, 0);
    expect(state.explored).toContain('0,0');
    state.ascend();
    const start = state.position;
    expect(state.explored).toContain(`${start.x},${start.y}`);
    expect(state.explored).not.toContain('0,0');
  });

  it('serialises explored through toJSON/fromSave', () => {
    const state = GameState.createNew(5);
    state.revealAround({ x: 1, y: 1 }, 0);
    const restored = GameState.fromSave(state.toJSON());
    expect(restored.explored).toEqual(state.explored);
  });
});

describe('GameState item effects', () => {
  it('uses a memory fragment (heal artifact) to restore integrity', () => {
    const state = GameState.createNew(1);
    state.takeDamage(6);
    expect(state.inventory).toContain('memory_fragment');
    expect(state.useItem('memory_fragment')).toBe(true);
    expect(state.integrity).toBe(PLAYER.stats.hp - 1);
    expect(state.inventory).not.toContain('memory_fragment');
  });

  it('applies integrity_drain, energy_drain and visibility from an owned artifact', () => {
    const state = GameState.createNew(1);
    expect(state.visibility).toBe('normal');

    state.addToInventory('echo_shard');
    expect(state.visibility).toBe('low');

    const integrityBefore = state.integrity;
    const energyBefore = state.energy;
    state.applyArtifactCosts();
    expect(state.integrity).toBe(integrityBefore - 1);
    expect(state.energy).toBe(energyBefore - 2);
  });

  it('does not apply costs for items that are not artifacts', () => {
    const state = GameState.createNew(1);
    state.addToInventory('sword');
    state.addToInventory('potion');
    const integrityBefore = state.integrity;
    const energyBefore = state.energy;
    state.applyArtifactCosts();
    expect(state.integrity).toBe(integrityBefore);
    expect(state.energy).toBe(energyBefore);
  });

  it('clamps artifact drains at zero', () => {
    const state = GameState.createNew(1);
    state.addToInventory('echo_shard');
    state.takeDamage(999);
    for (let i = 0; i < 100; i++) {
      state.applyArtifactCosts();
    }
    expect(state.integrity).toBe(0);
    expect(state.energy).toBe(0);
  });
});

describe('GameState.materialize', () => {
  it('creates an item by spending integrity and consuming a source', () => {
    const state = GameState.createNew(1);
    state.addToInventory('echo_shard');
    const integrityBefore = state.integrity;

    expect(state.materialize('forge_armor')).toBe(true);
    expect(state.integrity).toBe(integrityBefore - 4);
    expect(state.inventory).not.toContain('echo_shard');
    expect(state.equipment.armor).toBe('armor');
    expect(state.defence).toBe(PLAYER.stats.defence + 1);
  });

  it('upgrades an item in place (dagger -> sword) and auto-equips it', () => {
    const state = GameState.createNew(1);
    state.addToInventory('dagger');
    expect(state.attack).toBe(PLAYER.stats.attack);

    expect(state.materialize('sharpen_dagger')).toBe(true);
    expect(state.equipment.weapon).toBe('sword');
    expect(state.attack).toBe(PLAYER.stats.attack + 2);
    expect(state.inventory).not.toContain('dagger');
    expect(state.inventory).not.toContain('sword');
  });

  it("enforces the 'no returning the dead' taboo: a dead hero cannot materialize", () => {
    const state = GameState.createNew(1);
    state.addToInventory('dagger');
    state.takeDamage(999);
    expect(state.isAlive()).toBe(false);
    expect(state.materialize('sharpen_dagger')).toBe(false);
    expect(state.attack).toBe(PLAYER.stats.attack);
  });

  it('returns false for unknown recipes and missing sources', () => {
    const state = GameState.createNew(1);
    expect(state.materialize('nope')).toBe(false);
    expect(state.materialize('sharpen_dagger')).toBe(false);
  });

  it('never raises integrity and does not resurrect through crafting', () => {
    const state = GameState.createNew(1);
    state.addToInventory('dagger');
    state.takeDamage(5);
    const before = state.integrity;

    expect(state.materialize('sharpen_dagger')).toBe(true);
    expect(state.integrity).toBeLessThan(before);
  });
});

describe('GameState.unlockNextDifficulty', () => {
  it('unlocks the next tier without starting a new run', () => {
    const state = GameState.createNew(1);
    expect(state.unlockedDifficulty).toBe(0);

    expect(state.unlockNextDifficulty()).toBe(true);
    expect(state.unlockedDifficulty).toBe(1);
    expect(state.difficulty).toBe(0);
    expect(state.floor).toBe(1);
  });

  it('returns false on the final tier', () => {
    const state = GameState.createNew(1);
    while (!state.isFinalDifficulty()) {
      state.beginNextDifficulty();
    }
    expect(state.unlockNextDifficulty()).toBe(false);
  });
});

describe('GameState traps', () => {
  it('triggers a damage trap when stepping on it, once', () => {
    const state = GameState.createNew(1);
    const origin = state.position;
    state.placeTrap('spike_trap', { x: origin.x + 1, y: origin.y });

    const hit = state.move(1, 0);
    expect(hit).toEqual({ trapId: 'spike_trap', damage: 3, energyDrain: 0 });
    expect(state.integrity).toBe(PLAYER.stats.hp - 3);
    expect(state.traps[0].triggered).toBe(true);

    // leaving and returning does not trigger the spent trap again
    state.move(-1, 0);
    state.move(1, 0);
    expect(state.integrity).toBe(PLAYER.stats.hp - 3);
  });

  it('applies an energy-drain debuff', () => {
    const state = GameState.createNew(1);
    const origin = state.position;
    state.placeTrap('snare', { x: origin.x + 1, y: origin.y });

    const hit = state.move(1, 0);
    expect(hit?.energyDrain).toBe(20);
    expect(state.energy).toBe(DEFAULT_ENERGY - 20);
    expect(state.integrity).toBe(PLAYER.stats.hp);
  });

  it('clamps energy drain at zero', () => {
    const base = GameState.createNew(1);
    const origin = base.position;
    base.placeTrap('snare', { x: origin.x + 1, y: origin.y });
    const state = GameState.fromSave({ ...base.toJSON(), energy: 10 });

    state.move(1, 0);
    expect(state.energy).toBe(0);
  });

  it('detects traps based on the hero awareness', () => {
    const base = GameState.createNew(1);
    base.placeTrap('spike_trap', base.position); // detectThreshold 1
    base.placeTrap('snare', base.position); // detectThreshold 2

    const unaware = GameState.fromSave(base.toJSON());
    expect(unaware.detectedTraps).toHaveLength(0);

    const aware1 = GameState.fromSave({ ...base.toJSON(), awareness: 1 });
    expect(aware1.detectedTraps.map((trap) => trap.trapId)).toEqual(['spike_trap']);

    const aware2 = GameState.fromSave({ ...base.toJSON(), awareness: 2 });
    expect(aware2.detectedTraps).toHaveLength(2);
  });

  it('serialises traps through toJSON/fromSave', () => {
    const state = GameState.createNew(3);
    state.placeTrap('spike_trap', { x: 4, y: 5 });

    const restored = GameState.fromSave(state.toJSON());
    expect(restored.traps).toEqual(state.traps);
    expect(restored.traps[0].triggered).toBe(false);
  });

  it('clears traps when climbing to a new floor', () => {
    const state = GameState.createNew(1);
    state.placeTrap('spike_trap', state.position);
    expect(state.traps).toHaveLength(1);

    state.ascend();
    expect(state.traps).toHaveLength(0);
  });

  it('can kill the hero with a lethal trap', () => {
    const state = GameState.createNew(1);
    state.takeDamage(PLAYER.stats.hp - 1);
    const origin = state.position;
    state.placeTrap('spike_trap', { x: origin.x + 1, y: origin.y });

    state.move(1, 0);
    expect(state.integrity).toBe(0);
    expect(state.isAlive()).toBe(false);
  });
});
