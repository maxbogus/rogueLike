import { describe, expect, it } from 'vitest';
import { Tile, type GeneratedFloor } from '../../procedural/DungeonGenerator';
import { computeFog, FOG_BASE_RADIUS, fogStateAt, visionRadius, visibleCells } from './fog';

function grid(width: number, height: number): GeneratedFloor {
  return {
    width,
    height,
    tiles: Array.from({ length: height }, () => Array.from({ length: width }, () => Tile.Floor)),
    rooms: [],
    start: { x: 0, y: 0 },
    stairs: { x: width - 1, y: height - 1 },
    theme: { floor: 1, worldLevel: 0, name: 'test' },
    kind: 'wild',
  };
}

describe('visionRadius', () => {
  it('is the base radius plus awareness', () => {
    expect(visionRadius(0)).toBe(FOG_BASE_RADIUS);
    expect(visionRadius(3)).toBe(FOG_BASE_RADIUS + 3);
  });

  it('never drops below the base for negative awareness', () => {
    expect(visionRadius(-5)).toBe(FOG_BASE_RADIUS);
  });
});

describe('visibleCells', () => {
  it('returns cells within the Euclidean radius of the origin', () => {
    const map = grid(9, 9);
    const cells = visibleCells(map, { x: 4, y: 4 }, 1);
    expect(new Set(cells)).toEqual(new Set(['4,4', '3,4', '5,4', '4,3', '4,5']));
  });

  it('clamps to map boundaries', () => {
    const map = grid(5, 5);
    const cells = visibleCells(map, { x: 0, y: 0 }, 1);
    expect(new Set(cells)).toEqual(new Set(['0,0', '1,0', '0,1']));
  });
});

describe('computeFog / fogStateAt', () => {
  it('marks visible, explored and hidden cells', () => {
    const map = grid(9, 9);
    const explored = new Set(['8,8', '0,0']);
    expect(fogStateAt(map, { x: 4, y: 4 }, 1, explored, 4, 4)).toBe('visible');
    expect(fogStateAt(map, { x: 4, y: 4 }, 1, explored, 8, 8)).toBe('explored');
    expect(fogStateAt(map, { x: 4, y: 4 }, 1, explored, 7, 7)).toBe('hidden');
  });

  it('builds a grid matching the map dimensions', () => {
    const map = grid(6, 4);
    const fog = computeFog(map, { x: 2, y: 2 }, 1, new Set());
    expect(fog).toHaveLength(4);
    expect(fog[0]).toHaveLength(6);
    expect(fog[2][2]).toBe('visible');
    expect(fog[0][0]).toBe('hidden');
  });
});

describe('line-of-sight', () => {
  it('sees the wall face but not the floor behind it', () => {
    const map = grid(9, 3);
    map.tiles[1][4] = Tile.Wall;
    const cells = new Set(visibleCells(map, { x: 1, y: 1 }, 6));
    expect(cells.has('4,1')).toBe(true);
    expect(cells.has('5,1')).toBe(false);
    expect(cells.has('6,1')).toBe(false);
  });

  it('keeps clear cells at the same distance visible', () => {
    const map = grid(9, 9);
    map.tiles[1][4] = Tile.Wall;
    const cells = new Set(visibleCells(map, { x: 4, y: 4 }, 6));
    expect(cells.has('4,1')).toBe(true);
    expect(cells.has('4,2')).toBe(true);
  });

  it('marks a cell behind a wall hidden even within the radius', () => {
    const map = grid(9, 3);
    map.tiles[1][4] = Tile.Wall;
    expect(fogStateAt(map, { x: 1, y: 1 }, 6, new Set(), 4, 1)).toBe('visible');
    expect(fogStateAt(map, { x: 1, y: 1 }, 6, new Set(), 6, 1)).toBe('hidden');
  });
});
