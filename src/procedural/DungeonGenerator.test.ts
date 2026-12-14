import { describe, expect, it } from 'vitest';
import type { Position } from '../domain/entities/Entity';
import {
  DungeonGenerator,
  THEME_CYCLE_LENGTH,
  Tile,
  floorKindForFloor,
  themeForFloor,
  type GeneratedFloor,
} from './DungeonGenerator';
import { difficultyForFloor } from './difficulty';

function isReachable(floor: GeneratedFloor, from: Position, to: Position): boolean {
  const seen = new Set<string>([`${from.x},${from.y}`]);
  const queue: Position[] = [from];

  while (queue.length > 0) {
    const current = queue.shift() as Position;
    if (current.x === to.x && current.y === to.y) {
      return true;
    }
    const neighbours: Position[] = [
      { x: current.x + 1, y: current.y },
      { x: current.x - 1, y: current.y },
      { x: current.x, y: current.y + 1 },
      { x: current.x, y: current.y - 1 },
    ];
    for (const next of neighbours) {
      if (next.x < 0 || next.y < 0 || next.x >= floor.width || next.y >= floor.height) {
        continue;
      }
      const key = `${next.x},${next.y}`;
      if (seen.has(key) || floor.tiles[next.y][next.x] === Tile.Wall) {
        continue;
      }
      seen.add(key);
      queue.push(next);
    }
  }
  return false;
}

describe('DungeonGenerator determinism', () => {
  it('produces identical floors for the same seed and floor', () => {
    const a = DungeonGenerator.generate(1234, 2);
    const b = DungeonGenerator.generate(1234, 2);
    expect(a).toEqual(b);
  });

  it('produces different layouts for different seeds', () => {
    const a = DungeonGenerator.generate(1, 1);
    const b = DungeonGenerator.generate(2, 1);
    expect(a.tiles).not.toEqual(b.tiles);
  });
});

describe('DungeonGenerator layout', () => {
  it('creates a grid with the requested dimensions', () => {
    const floor = DungeonGenerator.generate(7, 1, { width: 30, height: 18 });
    expect(floor.tiles).toHaveLength(18);
    expect(floor.tiles[0]).toHaveLength(30);
    expect(floor.width).toBe(30);
    expect(floor.height).toBe(18);
  });

  it('places between 2 and target rooms, all within bounds', () => {
    const floor = DungeonGenerator.generate(7, 1);
    expect(floor.rooms.length).toBeGreaterThanOrEqual(2);
    expect(floor.rooms.length).toBeLessThanOrEqual(7);
    for (const room of floor.rooms) {
      expect(room.x).toBeGreaterThanOrEqual(0);
      expect(room.y).toBeGreaterThanOrEqual(0);
      expect(room.x + room.width).toBeLessThanOrEqual(floor.width);
      expect(room.y + room.height).toBeLessThanOrEqual(floor.height);
    }
  });

  it('places start on a floor tile and stairs on the stairs tile', () => {
    const floor = DungeonGenerator.generate(7, 1);
    expect(floor.tiles[floor.start.y][floor.start.x]).toBe(Tile.Floor);
    expect(floor.tiles[floor.stairs.y][floor.stairs.x]).toBe(Tile.Stairs);
  });

  it('keeps stairs reachable from start across seeds and floors', () => {
    for (const seed of [1, 42, 999, 2024]) {
      for (const level of [1, 3, 5, 9]) {
        const floor = DungeonGenerator.generate(seed, level);
        expect(isReachable(floor, floor.start, floor.stairs)).toBe(true);
      }
    }
  });
});

describe('themeForFloor', () => {
  it('maps floors to fiction world-revelation levels on the final tier', () => {
    expect(themeForFloor(1, 2)).toEqual({ floor: 1, worldLevel: 0, name: 'Поток' });
    expect(themeForFloor(9, 2)).toEqual({ floor: 9, worldLevel: 9, name: 'Имя' });
  });

  it('clamps non-positive floors and cycles beyond the cycle length', () => {
    expect(themeForFloor(0, 2).name).toBe('Поток');
    expect(themeForFloor(10, 2).name).toBe('Поток');
    expect(themeForFloor(99, 2).name).toBe('Имя');
  });

  it('reveals world levels progressively by difficulty tier', () => {
    // Tier 0 only reaches worldLevel 2 («Другие») and cycles through those three.
    expect(themeForFloor(3, 0)).toEqual({ floor: 3, worldLevel: 2, name: 'Другие' });
    expect(themeForFloor(4, 0)).toEqual({ floor: 4, worldLevel: 0, name: 'Поток' });
    // Tier 1 reaches worldLevel 5 («Типы людей») and cycles through six.
    expect(themeForFloor(6, 1)).toEqual({ floor: 6, worldLevel: 5, name: 'Типы людей' });
    expect(themeForFloor(7, 1)).toEqual({ floor: 7, worldLevel: 0, name: 'Поток' });
    // Tier 2 opens the full nine-level arc.
    expect(themeForFloor(9, 2).name).toBe('Имя');
  });

  it('defaults to the first tier', () => {
    expect(themeForFloor(3)).toEqual(themeForFloor(3, 0));
  });

  it('attaches the floor theme to the generated floor for its difficulty', () => {
    const floor = DungeonGenerator.generate(5, 4);
    expect(floor.theme).toEqual(themeForFloor(4, 0));
    const deep = DungeonGenerator.generate(5, 4, { difficulty: 2 });
    expect(deep.theme).toEqual(themeForFloor(4, 2));
  });
});

describe('floor progression', () => {
  it('exposes the theme cycle length', () => {
    expect(THEME_CYCLE_LENGTH).toBe(9);
  });

  it('drives the room budget from the floor difficulty', () => {
    const shallow = DungeonGenerator.generate(7, 1);
    const deep = DungeonGenerator.generate(7, 9);
    expect(shallow.rooms.length).toBeGreaterThanOrEqual(2);
    expect(shallow.rooms.length).toBeLessThanOrEqual(difficultyForFloor(1).roomCount);
    expect(deep.rooms.length).toBeGreaterThanOrEqual(2);
    expect(deep.rooms.length).toBeLessThanOrEqual(difficultyForFloor(9).roomCount);
  });
});

describe('floorKindForFloor', () => {
  it('is deterministic for the same seed and floor', () => {
    expect(floorKindForFloor(7, 3)).toBe(floorKindForFloor(7, 3));
  });

  it('produces both residential and wild floors across seeds', () => {
    const kinds = new Set<string>();
    for (let seed = 1; seed <= 60; seed++) {
      kinds.add(floorKindForFloor(seed, 1));
    }
    expect(kinds.has('residential')).toBe(true);
    expect(kinds.has('wild')).toBe(true);
  });

  it('attaches the floor kind to the generated floor', () => {
    const floor = DungeonGenerator.generate(5, 2);
    expect(floor.kind).toBe(floorKindForFloor(5, 2));
  });
});
