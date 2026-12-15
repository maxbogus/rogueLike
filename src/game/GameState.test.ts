import { describe, expect, it } from 'vitest';
import { ENTITIES, PLAYER } from '../data/entities';
import { FLOORS_PER_DIFFICULTY } from '../data/story/tiers';
import type { Position } from '../domain/entities/Entity';
import { Tile, type GeneratedFloor } from '../procedural/DungeonGenerator';
import { monsterArrivalTurn } from '../procedural/spawn';
import {
  DEFAULT_ENERGY,
  GameState,
  REST_ENERGY_GAIN,
  SPELL_ENERGY_COST,
  type FloorActor,
} from './GameState';
import { xpForNextLevel } from './progression';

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
    expect(state.integrity).toBe(PLAYER.stats.hp + (PLAYER.statGrowth.hp ?? 0));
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

describe('GameState reality (T5.2)', () => {
  it('is 0 at the bottom of a tier and 1 at its surface', () => {
    const state = GameState.createNew(1);
    expect(state.reality).toBe(0);
    while (state.floor < state.finalFloor) {
      state.ascend();
    }
    expect(state.reality).toBe(1);
  });

  it('scales materialization cost up with reality', () => {
    const base = GameState.createNew(1);
    const deep = GameState.fromSave({ ...base.toJSON(), floor: 7, integrity: 20 });
    deep.addToInventory('echo_shard');
    expect(deep.reality).toBe(1);
    expect(deep.materialize('forge_armor')).toBe(true);
    expect(deep.integrity).toBe(20 - 8);
  });

  it('decays belief artifacts to inert at the surface', () => {
    const base = GameState.createNew(1);
    const deep = GameState.fromSave({ ...base.toJSON(), floor: 7, integrity: 20, energy: 100 });
    deep.addToInventory('echo_shard');
    deep.applyArtifactCosts();
    expect(deep.integrity).toBe(20);
    expect(deep.energy).toBe(100);
  });

  it('halves artifact potency midway up a tier', () => {
    const base = GameState.createNew(1);
    const mid = GameState.fromSave({ ...base.toJSON(), floor: 4, integrity: 4, energy: 100 });
    mid.addToInventory('echo_shard');
    mid.applyArtifactCosts();
    expect(mid.integrity).toBe(3);
    expect(mid.energy).toBe(99);
  });

  it('makes a belief-heal artifact inert at the surface', () => {
    const base = GameState.createNew(1);
    const deep = GameState.fromSave({ ...base.toJSON(), floor: 7, integrity: 3 });
    expect(deep.inventory).toContain('memory_fragment');
    expect(deep.useItem('memory_fragment')).toBe(false);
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

describe('GameState actors', () => {
  it('seeds the floor with actors according to its kind', () => {
    const state = GameState.createNew(1);
    const data = state.toJSON();
    expect(Array.isArray(data.actors)).toBe(true);
    expect(data.turnsOnFloor).toBe(0);
    expect(data.arrivals).toBe(0);
    const expectedKind = data.currentMap.kind === 'residential' ? 'npc' : 'monster';
    for (const actor of state.actors) {
      expect(ENTITIES[actor.id].kind).toBe(expectedKind);
    }
  });

  it('round-trips actors and counters through toJSON/fromSave', () => {
    const state = GameState.createNew(1);
    state.move(1, 0);
    const restored = GameState.fromSave(state.toJSON());
    expect(restored.toJSON()).toEqual(state.toJSON());
    expect(restored.turnsOnFloor).toBe(state.turnsOnFloor);
  });

  it('regenerates actors when a legacy save lacks them', () => {
    const state = GameState.createNew(1);
    const legacy = { ...state.toJSON(), actors: undefined } as unknown as ReturnType<
      GameState['toJSON']
    >;
    const restored = GameState.fromSave(legacy);
    expect(restored.actors).toEqual(state.actors);
  });

  it('counts moves on the floor and resets when climbing', () => {
    const state = GameState.createNew(1);
    expect(state.turnsOnFloor).toBe(0);
    state.move(1, 0);
    state.move(-1, 0);
    expect(state.turnsOnFloor).toBe(2);
    state.ascend();
    expect(state.turnsOnFloor).toBe(0);
  });
});

describe('GameState monster arrival', () => {
  function atFloor3(kind: 'residential' | 'wild') {
    const base = GameState.createNew(1);
    base.ascend();
    base.ascend();
    const data = base.toJSON();
    const threshold = monsterArrivalTurn(data.seed, data.floor);
    return GameState.fromSave({
      ...data,
      currentMap: { ...data.currentMap, kind },
      actors: [],
      arrivals: 0,
      turnsOnFloor: threshold - 1,
    });
  }

  it('calls a monster onto a residential floor when the hero lingers', () => {
    const state = atFloor3('residential');
    expect(state.actors).toHaveLength(0);
    state.move(1, 0);
    expect(state.arrivals).toBe(1);
    expect(state.actors).toHaveLength(1);
    expect(ENTITIES[state.actors[0].id].kind).toBe('monster');
  });

  it('fires the arrival only once per floor', () => {
    const state = atFloor3('residential');
    state.move(1, 0);
    state.move(-1, 0);
    state.move(1, 0);
    expect(state.arrivals).toBe(1);
    expect(state.actors).toHaveLength(1);
  });

  it('does not bring monsters onto a wild floor (it already has them)', () => {
    const state = atFloor3('wild');
    state.move(1, 0);
    expect(state.arrivals).toBe(0);
    expect(state.actors).toHaveLength(0);
  });
});

describe('GameState.interactWithNpc', () => {
  function placeActor(actor: Omit<FloorActor, 'position' | 'interacted'>): GameState {
    const base = GameState.createNew(1);
    const cell: Position = { x: base.position.x + 1, y: base.position.y };
    return GameState.fromSave({
      ...base.toJSON(),
      actors: [{ ...actor, position: cell, interacted: false }],
    });
  }

  it('charges energy for an item and marks the NPC spent (one-shot)', () => {
    const state = placeActor({ id: 'elder', hp: 4 });
    const integrityBefore = state.integrity;
    const energyBefore = state.energy;

    const result = state.interactWithAdjacentNpc();
    expect(result?.kind).toBe('item');
    expect(result?.itemId).toBe('potion');
    expect(result?.costPaid).toBe(0);
    expect(result?.energyPaid).toBe(15);
    expect(state.inventory).toContain('potion');
    expect(state.integrity).toBe(integrityBefore);
    expect(state.energy).toBe(energyBefore - 15);
    expect(state.actors[0].interacted).toBe(true);
    expect(state.interactWithAdjacentNpc()).toBeNull();
  });

  it('refuses an energy-priced item when the hero is short on energy', () => {
    const state = placeActor({ id: 'elder', hp: 4 });
    const tired = GameState.fromSave({ ...state.toJSON(), energy: 10 });

    expect(tired.interactWithAdjacentNpc()).toBeNull();
    expect(tired.energy).toBe(10);
    expect(tired.inventory).not.toContain('potion');
    expect(tired.actors[0].interacted).toBe(false);
  });

  it('charges integrity for a paid item', () => {
    const state = placeActor({ id: 'strong_fonter', hp: 10 });
    const integrityBefore = state.integrity;

    const result = state.interactWithAdjacentNpc();
    expect(result?.kind).toBe('item');
    expect(result?.itemId).toBe('sword');
    expect(result?.costPaid).toBe(2);
    expect(state.integrity).toBe(integrityBefore - 2);
    expect(state.inventory).toContain('sword');
  });

  it('refuses a paid item when the hero cannot afford it', () => {
    const state = placeActor({ id: 'strong_fonter', hp: 10 });
    const poor = GameState.fromSave({ ...state.toJSON(), integrity: 2 });

    expect(poor.interactWithAdjacentNpc()).toBeNull();
    expect(poor.integrity).toBe(2);
    expect(poor.inventory).not.toContain('sword');
    expect(poor.actors[0].interacted).toBe(false);
  });

  it('returns dialogue lines for a talking NPC', () => {
    const state = placeActor({ id: 'commoner', hp: 5 });

    const result = state.interactWithAdjacentNpc();
    expect(result?.kind).toBe('dialogue');
    expect(result?.lines.length).toBeGreaterThan(0);
    expect(state.actors[0].interacted).toBe(true);
  });

  it('returns null when no interactable NPC is adjacent', () => {
    const state = GameState.createNew(1);
    expect(state.interactWithAdjacentNpc()).toBeNull();
  });
});

/** Flat all-floor map so AI movement is predictable regardless of the seed. */
function flatFloor(state: GameState): GeneratedFloor {
  const map = state.currentMap;
  return {
    ...map,
    tiles: Array.from({ length: map.height }, () =>
      Array.from({ length: map.width }, () => Tile.Floor),
    ),
  };
}

/** Build a flat-map state with the hero at `hero` and the given actors. */
function combatState(
  hero: Position,
  actors: { id: string; hp?: number; position: Position }[],
): GameState {
  const base = GameState.createNew(1);
  return GameState.fromSave({
    ...base.toJSON(),
    currentMap: flatFloor(base),
    position: hero,
    floorItems: [],
    actors: actors.map((actor) => ({
      id: actor.id,
      hp: actor.hp ?? ENTITIES[actor.id].stats.hp,
      position: actor.position,
      interacted: false,
    })),
    turnsOnFloor: 0,
    arrivals: 0,
  });
}

describe('GameState.tryAttack (bump-to-attack)', () => {
  it('damages and kills an adjacent monster, returning the outcome', () => {
    const state = combatState({ x: 2, y: 2 }, [
      { id: 'escalator', hp: 1, position: { x: 3, y: 2 } },
    ]);

    const result = state.tryAttack(1, 0);

    // player.attack 2 - escalator.defence 1 = 1
    expect(result).toEqual({
      actorId: 'escalator',
      damage: 1,
      killed: true,
      position: { x: 3, y: 2 },
    });
    expect(state.actors).toHaveLength(0);
    expect(state.position).toEqual({ x: 2, y: 2 });
    expect(state.integrity).toBe(PLAYER.stats.hp);
  });

  it('returns null for an empty cell and does not move the hero', () => {
    const state = combatState({ x: 2, y: 2 }, []);

    expect(state.tryAttack(1, 0)).toBeNull();
    expect(state.position).toEqual({ x: 2, y: 2 });
  });

  it('does not attack a non-hostile NPC', () => {
    const state = combatState({ x: 2, y: 2 }, [{ id: 'commoner', position: { x: 3, y: 2 } }]);

    expect(state.tryAttack(1, 0)).toBeNull();
    expect(state.actors[0].hp).toBe(ENTITIES.commoner.stats.hp);
  });

  it('a surviving monster strikes back during the turn tick', () => {
    const state = combatState({ x: 2, y: 2 }, [
      { id: 'escalator', hp: 8, position: { x: 3, y: 2 } },
    ]);

    const result = state.tryAttack(1, 0);

    expect(result?.damage).toBe(1);
    expect(result?.killed).toBe(false);
    // escalator is irrational and adjacent -> hits: max(1, 4 - 2) = 2
    expect(state.integrity).toBe(PLAYER.stats.hp - 2);
    expect(state.actors[0].hp).toBe(7);
  });
});

describe('GameState actor tick', () => {
  it('monsters move toward the hero after a move', () => {
    const state = combatState({ x: 2, y: 2 }, [
      { id: 'escalator', hp: 8, position: { x: 5, y: 2 } },
    ]);

    state.move(0, 1); // hero -> (2,3); escalator hunts left to (4,2)

    expect(state.actors[0].position).toEqual({ x: 4, y: 2 });
  });

  it('a monster adjacent to the hero attacks it (integrity drops by attack - defence)', () => {
    const state = combatState({ x: 2, y: 2 }, [
      { id: 'escalator', hp: 8, position: { x: 3, y: 2 } },
    ]);

    state.move(0, 1); // hero -> (2,3); escalator stays adjacent and attacks

    expect(state.integrity).toBe(PLAYER.stats.hp - 2);
    expect(state.actors[0].position).toEqual({ x: 3, y: 2 });
  });

  it('the actor tick can kill the hero', () => {
    const base = combatState({ x: 2, y: 2 }, [
      { id: 'escalator', hp: 8, position: { x: 3, y: 2 } },
    ]);
    const state = GameState.fromSave({ ...base.toJSON(), integrity: 2 });

    state.move(0, 1);

    expect(state.integrity).toBe(0);
    expect(state.isAlive()).toBe(false);
  });

  it('monsters and NPCs trade blows during the tick (war is emergent)', () => {
    const state = combatState({ x: 0, y: 0 }, [
      { id: 'escalator', hp: 8, position: { x: 5, y: 5 } },
      { id: 'strong_fonter', hp: 10, position: { x: 6, y: 5 } },
    ]);

    state.move(0, 1); // hero -> (0,1); escalator <-> strong_fonter are adjacent

    const escalator = state.actors.find((actor) => actor.id === 'escalator');
    const fonter = state.actors.find((actor) => actor.id === 'strong_fonter');
    expect(escalator?.hp).toBe(6); // 8 - (3 - 1)
    expect(fonter?.hp).toBe(8); // 10 - (4 - 2)
  });

  it('does not let an actor step onto an occupied cell', () => {
    const state = combatState({ x: 5, y: 2 }, [
      { id: 'escalator', hp: 8, position: { x: 3, y: 2 } },
      { id: 'escalator', hp: 8, position: { x: 4, y: 2 } },
    ]);

    state.move(0, 1); // hero -> (5,3)

    const keys = state.actors.map((actor) => `${actor.position.x},${actor.position.y}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(state.actors[0].position).toEqual({ x: 3, y: 2 });
    expect(state.actors[1].position).toEqual({ x: 4, y: 2 });
  });

  it('is deterministic for the same seed, floor and turn', () => {
    const build = (): Position => {
      const state = combatState({ x: 2, y: 2 }, [
        { id: 'appropriator', hp: 6, position: { x: 6, y: 2 } },
      ]);
      state.move(0, 1);
      return state.actors[0].position;
    };

    expect(build()).toEqual(build());
  });
});

describe('GameState loot drops', () => {
  const escalatorLoot = ENTITIES.escalator.loot?.drops.map((drop) => drop.itemId) ?? [];

  it('drops an item from the loot table on the cell of a killed monster', () => {
    const state = combatState({ x: 2, y: 2 }, [
      { id: 'escalator', hp: 1, position: { x: 3, y: 2 } },
    ]);

    const result = state.tryAttack(1, 0);

    expect(result?.killed).toBe(true);
    const drop = state.floorItems.find((item) => item.position.x === 3 && item.position.y === 2);
    expect(drop).toBeDefined();
    expect(escalatorLoot).toContain(drop?.itemId);
  });

  it('rolls the same drop for the same kill', () => {
    const build = (): string | undefined => {
      const state = combatState({ x: 2, y: 2 }, [
        { id: 'escalator', hp: 1, position: { x: 3, y: 2 } },
      ]);
      state.tryAttack(1, 0);
      return state.floorItems.find((item) => item.position.x === 3 && item.position.y === 2)
        ?.itemId;
    };

    expect(build()).toBe(build());
  });

  it('drops loot when a monster dies during the actor tick (killed by an NPC)', () => {
    const state = combatState({ x: 0, y: 0 }, [
      { id: 'escalator', hp: 1, position: { x: 5, y: 5 } },
      { id: 'strong_fonter', hp: 10, position: { x: 6, y: 5 } },
    ]);

    state.move(0, 1);

    expect(state.actors.some((actor) => actor.id === 'escalator')).toBe(false);
    const drop = state.floorItems.find((item) => item.position.x === 5 && item.position.y === 5);
    expect(drop).toBeDefined();
    expect(escalatorLoot).toContain(drop?.itemId);
  });
});

describe('GameState progression (XP, levels, traits, tier growth)', () => {
  it('levels up on the XP threshold, granting a trait point and max integrity', () => {
    const state = GameState.createNew(1);
    const threshold = xpForNextLevel(0);

    state.gainXp(threshold);

    expect(state.level).toBe(1);
    expect(state.xp).toBe(0);
    expect(state.traitPoints).toBe(1);
    expect(state.maxIntegrity).toBe(PLAYER.stats.hp + 1);
    expect(state.integrity).toBe(PLAYER.stats.hp + 1);
  });

  it('keeps the leftover XP after levelling', () => {
    const state = GameState.createNew(1);
    state.gainXp(xpForNextLevel(0) + 3);
    expect(state.level).toBe(1);
    expect(state.xp).toBe(3);
  });

  it('awards XP when a monster dies, not on a surviving hit', () => {
    const kill = combatState({ x: 2, y: 2 }, [
      { id: 'escalator', hp: 1, position: { x: 3, y: 2 } },
    ]);
    kill.tryAttack(1, 0);
    expect(ENTITIES.escalator.xp).toBeGreaterThan(0);
    expect(kill.xp).toBe(ENTITIES.escalator.xp);

    const hit = combatState({ x: 2, y: 2 }, [{ id: 'escalator', hp: 8, position: { x: 3, y: 2 } }]);
    hit.tryAttack(1, 0);
    expect(hit.xp).toBe(0);
  });

  it('chooseTrait spends a point and applies the trait effect', () => {
    const state = GameState.fromSave({ ...GameState.createNew(1).toJSON(), traitPoints: 1 });

    expect(state.chooseTrait('escalator')).toBe(true);
    expect(state.attack).toBe(PLAYER.stats.attack + 1);
    expect(state.traitRanks).toEqual({ escalator: 1 });
    expect(state.traitPoints).toBe(0);
  });

  it('refuses to choose without points, past max rank, or for unknown traits', () => {
    const noPoints = GameState.createNew(1);
    expect(noPoints.chooseTrait('escalator')).toBe(false);

    const maxed = GameState.fromSave({
      ...GameState.createNew(1).toJSON(),
      traitPoints: 10,
      traitRanks: { escalator: 3 },
    });
    expect(maxed.chooseTrait('escalator')).toBe(false);
    expect(maxed.traitPoints).toBe(10);

    const unknown = GameState.fromSave({ ...GameState.createNew(1).toJSON(), traitPoints: 1 });
    expect(unknown.chooseTrait('ghost')).toBe(false);
  });

  it('skeptic grows max integrity and heals the gain', () => {
    const state = GameState.fromSave({ ...GameState.createNew(1).toJSON(), traitPoints: 1 });
    const before = state.maxIntegrity;

    expect(state.chooseTrait('skeptic')).toBe(true);
    expect(state.maxIntegrity).toBe(before + 2);
    expect(state.integrity).toBe(before + 2);
  });

  it('zen raises awareness used for trap detection', () => {
    const base = GameState.createNew(1);
    const state = GameState.fromSave({
      ...base.toJSON(),
      traitPoints: 1,
      traps: [{ trapId: 'spike_trap', position: { x: 4, y: 4 }, triggered: false }],
    });
    expect(state.detectedTraps).toHaveLength(0);

    expect(state.chooseTrait('zen')).toBe(true);
    expect(state.awareness).toBe(1);
    expect(state.detectedTraps).toHaveLength(1);
  });

  it('scales starting stats by difficulty tier (statGrowth)', () => {
    const tier1 = GameState.createNew(1, 1);
    expect(tier1.maxIntegrity).toBe(PLAYER.stats.hp + (PLAYER.statGrowth.hp ?? 0));
    expect(tier1.integrity).toBe(tier1.maxIntegrity);
    expect(tier1.attack).toBe(PLAYER.stats.attack + (PLAYER.statGrowth.attack ?? 0));
  });

  it('round-trips progression fields through the save', () => {
    const state = GameState.createNew(1);
    state.gainXp(xpForNextLevel(0));
    state.chooseTrait('skeptic');

    const restored = GameState.fromSave(state.toJSON());
    expect(restored.level).toBe(1);
    expect(restored.xp).toBe(0);
    expect(restored.traitPoints).toBe(0);
    expect(restored.traitRanks).toEqual({ skeptic: 1 });
    expect(restored.maxIntegrity).toBe(state.maxIntegrity);
  });
});

describe('dropItem', () => {
  it('moves an item from the bag onto the floor at the hero cell', () => {
    const state = GameState.createNew(1);
    state.addToInventory('potion');
    const floorBefore = state.floorItems.length;

    expect(state.dropItem('potion')).toBe(true);
    expect(state.inventory).not.toContain('potion');
    expect(state.floorItems).toHaveLength(floorBefore + 1);
    expect(state.floorItems).toContainEqual({
      itemId: 'potion',
      position: { ...state.position },
    });
  });

  it('returns false when the item is not in the bag', () => {
    const state = GameState.createNew(1);
    expect(state.dropItem('sword')).toBe(false);
  });

  it('drops at a requested cell', () => {
    const state = GameState.createNew(1);
    state.addToInventory('potion');
    expect(state.dropItem('potion', { x: 3, y: 4 })).toBe(true);
    expect(state.floorItems).toContainEqual({ itemId: 'potion', position: { x: 3, y: 4 } });
  });
});

describe('GameState.useItem (energy consumables)', () => {
  it('an energy cell restores energy and is consumed', () => {
    const state = GameState.fromSave({ ...GameState.createNew(1).toJSON(), energy: 30 });
    state.addToInventory('energy_cell');

    expect(state.useItem('energy_cell')).toBe(true);
    expect(state.inventory).not.toContain('energy_cell');
    expect(state.energy).toBe(55);
  });

  it('restoring energy clamps at the cap', () => {
    const state = GameState.fromSave({ ...GameState.createNew(1).toJSON(), energy: 95 });
    state.addToInventory('energy_cell');

    expect(state.useItem('energy_cell')).toBe(true);
    expect(state.energy).toBe(state.maxEnergy);
  });
});

describe('GameState.rest', () => {
  it('recovers energy and advances the floor turn counter', () => {
    const state = GameState.fromSave({ ...GameState.createNew(1).toJSON(), energy: 40 });
    const turnsBefore = state.turnsOnFloor;

    const result = state.rest();

    expect(result?.energyGained).toBe(REST_ENERGY_GAIN);
    expect(state.energy).toBe(40 + REST_ENERGY_GAIN);
    expect(state.turnsOnFloor).toBe(turnsBefore + 1);
  });

  it('returns null when energy is already full', () => {
    const state = GameState.createNew(1);
    expect(state.rest()).toBeNull();
    expect(state.energy).toBe(DEFAULT_ENERGY);
  });
});

describe('GameState.castSpell («Воля»)', () => {
  it('spends energy and damages the nearest hostile in vision range', () => {
    const state = combatState({ x: 2, y: 2 }, [
      { id: 'escalator', hp: 8, position: { x: 4, y: 2 } },
    ]);
    const energyBefore = state.energy;

    const spell = state.castSpell();

    expect(spell?.actorId).toBe('escalator');
    expect(spell?.energySpent).toBe(SPELL_ENERGY_COST);
    expect(spell?.damage).toBeGreaterThan(0);
    expect(state.energy).toBe(energyBefore - SPELL_ENERGY_COST);
  });

  it('returns null when there is no hostile in range or energy is short', () => {
    const empty = combatState({ x: 2, y: 2 }, []);
    expect(empty.castSpell()).toBeNull();

    const withFoe = combatState({ x: 2, y: 2 }, [
      { id: 'escalator', hp: 8, position: { x: 3, y: 2 } },
    ]);
    const tired = GameState.fromSave({ ...withFoe.toJSON(), energy: SPELL_ENERGY_COST - 1 });
    expect(tired.castSpell()).toBeNull();
    expect(tired.energy).toBe(SPELL_ENERGY_COST - 1);
  });

  it('awards loot and XP when the spell kills', () => {
    const state = combatState({ x: 2, y: 2 }, [
      { id: 'escalator', hp: 1, position: { x: 3, y: 2 } },
    ]);

    const spell = state.castSpell();

    expect(spell?.killed).toBe(true);
    expect(state.xp).toBe(ENTITIES.escalator.xp);
    expect(state.actors.some((actor) => actor.id === 'escalator')).toBe(false);
  });
});

describe('GameState.swapWithActor', () => {
  it('swaps positions with a non-hostile NPC', () => {
    const state = combatState({ x: 2, y: 2 }, [{ id: 'elder', hp: 4, position: { x: 3, y: 2 } }]);

    expect(state.swapWithActor({ x: 3, y: 2 })).toBe(true);
    expect(state.position).toEqual({ x: 3, y: 2 });
    expect(state.actors[0].position).toEqual({ x: 2, y: 2 });
  });

  it('refuses to swap with a hostile monster or an empty cell', () => {
    const state = combatState({ x: 2, y: 2 }, [
      { id: 'escalator', hp: 8, position: { x: 3, y: 2 } },
    ]);

    expect(state.swapWithActor({ x: 3, y: 2 })).toBe(false);
    expect(state.position).toEqual({ x: 2, y: 2 });
    expect(state.swapWithActor({ x: 4, y: 4 })).toBe(false);
  });
});
