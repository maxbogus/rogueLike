import { describe, expect, it } from 'vitest';
import { ENTITIES } from '../data/entities';
import { ITEMS } from '../data/items';
import { difficultyForFloor } from './difficulty';
import { DungeonGenerator, Tile } from './DungeonGenerator';
import {
  MAX_ARRIVAL_TURN,
  MIN_ARRIVAL_TURN,
  monsterArrivalTurn,
  spawnArrivingMonster,
  spawnFloorActors,
  spawnFloorItems,
  spawnFloorMonsters,
  spawnFloorResidents,
} from './spawn';

function mapFor(seed: number, floor: number) {
  return DungeonGenerator.generate(seed, floor);
}

function positionKey(position: { x: number; y: number }): string {
  return `${position.x},${position.y}`;
}

describe('spawnFloorActors', () => {
  it('is deterministic for the same seed and floor', () => {
    const map = mapFor(7, 5);
    const a = spawnFloorActors({ map, seed: 7, floor: 5 });
    const b = spawnFloorActors({ map, seed: 7, floor: 5 });
    expect(a).toEqual(b);
    expect(a.length).toBeGreaterThan(0);
  });

  it('changes placement for a different seed', () => {
    const map = mapFor(7, 5);
    const a = spawnFloorActors({ map, seed: 7, floor: 5 });
    const b = spawnFloorActors({ map, seed: 8, floor: 5 });
    expect(a).not.toEqual(b);
  });

  it('respects minFloor: no actors on floor 1, deeper configs only later', () => {
    expect(spawnFloorActors({ map: mapFor(1, 1), seed: 1, floor: 1 })).toEqual([]);
    const floor3 = spawnFloorActors({ map: mapFor(1, 3), seed: 1, floor: 3 });
    const ids = new Set(floor3.map((spawn) => spawn.id));
    for (const id of ids) {
      expect(ENTITIES[id].spawn?.minFloor).toBeLessThanOrEqual(3);
    }
    expect(ids.has('skeptic')).toBe(false);
  });

  it('fills up to the difficulty budget with distinct walkable cells', () => {
    const map = mapFor(3, 4);
    const spawns = spawnFloorActors({ map, seed: 3, floor: 4 });
    expect(spawns.length).toBeLessThanOrEqual(difficultyForFloor(4).monsterCount);
    const keys = spawns.map((spawn) => positionKey(spawn.position));
    expect(new Set(keys).size).toBe(keys.length);
    for (const spawn of spawns) {
      expect(map.tiles[spawn.position.y][spawn.position.x]).toBe(Tile.Floor);
      expect(spawn.position).not.toEqual(map.start);
    }
  });
});

describe('spawnFloorItems', () => {
  it('is deterministic for the same seed and floor', () => {
    const map = mapFor(11, 3);
    const a = spawnFloorItems({ map, seed: 11, floor: 3 });
    const b = spawnFloorItems({ map, seed: 11, floor: 3 });
    expect(a).toEqual(b);
    expect(a.length).toBeGreaterThan(0);
  });

  it('respects the item spawn rules (minFloor)', () => {
    const floor1 = spawnFloorItems({ map: mapFor(4, 1), seed: 4, floor: 1 });
    expect(floor1.length).toBeGreaterThan(0);
    for (const entry of floor1) {
      expect(ITEMS[entry.itemId].spawn?.minFloor).toBeLessThanOrEqual(1);
    }
    expect(floor1.some((entry) => entry.itemId === 'sword')).toBe(false);
    expect(floor1.some((entry) => entry.itemId === 'armor')).toBe(false);
  });

  it('places items on distinct floor cells away from the start', () => {
    const map = mapFor(6, 4);
    const items = spawnFloorItems({ map, seed: 6, floor: 4 });
    expect(items.length).toBeLessThanOrEqual(difficultyForFloor(4).roomCount);
    const keys = items.map((entry) => positionKey(entry.position));
    expect(new Set(keys).size).toBe(keys.length);
    for (const entry of items) {
      expect(map.tiles[entry.position.y][entry.position.x]).toBe(Tile.Floor);
      expect(entry.position).not.toEqual(map.start);
    }
  });
});

describe('floor-kind actor spawns', () => {
  it('spawnFloorMonsters only yields monsters', () => {
    const map = mapFor(3, 5);
    const spawns = spawnFloorMonsters({ map, seed: 3, floor: 5 });
    expect(spawns.length).toBeGreaterThan(0);
    for (const spawn of spawns) {
      expect(ENTITIES[spawn.id].kind).toBe('monster');
    }
  });

  it('spawnFloorResidents only yields NPCs', () => {
    const map = mapFor(3, 5);
    const spawns = spawnFloorResidents({ map, seed: 3, floor: 5 });
    expect(spawns.length).toBeGreaterThan(0);
    for (const spawn of spawns) {
      expect(ENTITIES[spawn.id].kind).toBe('npc');
    }
  });
});

describe('monster arrival on inhabited floors', () => {
  it('is deterministic and within the 20..39 turn window', () => {
    const turn = monsterArrivalTurn(7, 2);
    expect(monsterArrivalTurn(7, 2)).toBe(turn);
    expect(turn).toBeGreaterThanOrEqual(MIN_ARRIVAL_TURN);
    expect(turn).toBeLessThanOrEqual(MAX_ARRIVAL_TURN);
  });

  it('spawns a monster on a free walkable cell', () => {
    const map = mapFor(9, 5);
    const arrival = spawnArrivingMonster({
      map,
      seed: 9,
      floor: 5,
      turn: 30,
      occupied: [map.start],
    });
    expect(arrival).not.toBeNull();
    expect(ENTITIES[arrival!.id].kind).toBe('monster');
    expect(map.tiles[arrival!.position.y][arrival!.position.x]).toBe(Tile.Floor);
    expect(arrival!.position).not.toEqual(map.start);
  });

  it('is deterministic for the same seed, floor and turn', () => {
    const map = mapFor(9, 5);
    const a = spawnArrivingMonster({ map, seed: 9, floor: 5, turn: 33 });
    const b = spawnArrivingMonster({ map, seed: 9, floor: 5, turn: 33 });
    expect(a).toEqual(b);
  });

  it('avoids occupied cells', () => {
    const map = mapFor(9, 5);
    const floorCells: { x: number; y: number }[] = [];
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        if (map.tiles[y][x] === Tile.Floor) {
          floorCells.push({ x, y });
        }
      }
    }
    const freeCell = floorCells.find(
      (cell) => !(cell.x === map.start.x && cell.y === map.start.y),
    )!;
    const occupied = floorCells.filter((cell) => cell !== freeCell);
    occupied.push(map.start);
    const arrival = spawnArrivingMonster({
      map,
      seed: 9,
      floor: 5,
      turn: 30,
      occupied,
    });
    expect(arrival?.position).toEqual(freeCell);
  });
});
