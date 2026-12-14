import { describe, expect, it } from 'vitest';
import { Tile, type GeneratedFloor } from '../../procedural/DungeonGenerator';
import { canStep, isExit, isWalkable } from './movement';

const map: GeneratedFloor = {
  width: 3,
  height: 3,
  tiles: [
    [Tile.Wall, Tile.Wall, Tile.Wall],
    [Tile.Wall, Tile.Floor, Tile.Stairs],
    [Tile.Wall, Tile.Wall, Tile.Wall],
  ],
  rooms: [],
  start: { x: 1, y: 1 },
  stairs: { x: 2, y: 1 },
  theme: { floor: 1, worldLevel: 0, name: 'test' },
  kind: 'wild',
};

describe('isWalkable', () => {
  it('allows floor and stairs, blocks walls', () => {
    expect(isWalkable(Tile.Floor)).toBe(true);
    expect(isWalkable(Tile.Stairs)).toBe(true);
    expect(isWalkable(Tile.Wall)).toBe(false);
  });
});

describe('canStep', () => {
  it('blocks walls and out-of-bounds tiles', () => {
    expect(canStep(map, { x: 1, y: 1 }, 0, -1)).toBe(false);
    expect(canStep(map, { x: 1, y: 1 }, 0, 1)).toBe(false);
    expect(canStep(map, { x: 1, y: 1 }, -1, 0)).toBe(false);
    expect(canStep(map, { x: 1, y: 1 }, 10, 0)).toBe(false);
    expect(canStep(map, { x: 1, y: 1 }, -10, 0)).toBe(false);
  });

  it('allows walking onto floor and stairs', () => {
    expect(canStep(map, { x: 1, y: 1 }, 1, 0)).toBe(true);
    expect(canStep(map, { x: 2, y: 1 }, -1, 0)).toBe(true);
  });
});

describe('isExit', () => {
  it('is true only on the stairs tile', () => {
    expect(isExit(map, { x: 2, y: 1 })).toBe(true);
    expect(isExit(map, { x: 1, y: 1 })).toBe(false);
  });
});
