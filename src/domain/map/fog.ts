import { Tile, type GeneratedFloor } from '../../procedural/DungeonGenerator';
import type { Position } from '../entities/Entity';

/** Minimum sight radius even before the hero gains any awareness. */
export const FOG_BASE_RADIUS = 6;

export type FogState = 'hidden' | 'explored' | 'visible';

/** Effective sight radius = base + the hero's awareness stat. */
export function visionRadius(awareness: number): number {
  return FOG_BASE_RADIUS + Math.max(0, awareness);
}

/** Stable key for a map cell. */
export function cellKey(x: number, y: number): string {
  return `${x},${y}`;
}

/** Walls block sight; floor and stairs are transparent. */
function blocksSight(tile: Tile): boolean {
  return tile === Tile.Wall;
}

/** Bresenham line from (x0, y0) to (x1, y1), endpoints inclusive. */
function lineCells(x0: number, y0: number, x1: number, y1: number): Position[] {
  const cells: Position[] = [];
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  let x = x0;
  let y = y0;
  for (;;) {
    cells.push({ x, y });
    if (x === x1 && y === y1) {
      break;
    }
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      x += sx;
    }
    if (e2 < dx) {
      err += dx;
      y += sy;
    }
  }
  return cells;
}

/**
 * True when no wall sits strictly between `from` and `to`.
 * The target cell itself is always visible (a wall is seen by its face).
 */
export function hasLineOfSight(map: GeneratedFloor, from: Position, to: Position): boolean {
  const line = lineCells(from.x, from.y, to.x, to.y);
  for (let i = 1; i < line.length - 1; i++) {
    if (blocksSight(map.tiles[line[i].y][line[i].x])) {
      return false;
    }
  }
  return true;
}

/** Cells within a Euclidean radius of `origin` and in line of sight. */
export function visibleCells(map: GeneratedFloor, origin: Position, radius: number): string[] {
  const cells: string[] = [];
  const minX = Math.max(0, origin.x - radius);
  const maxX = Math.min(map.width - 1, origin.x + radius);
  const minY = Math.max(0, origin.y - radius);
  const maxY = Math.min(map.height - 1, origin.y + radius);
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const dx = x - origin.x;
      const dy = y - origin.y;
      if (dx * dx + dy * dy <= radius * radius && hasLineOfSight(map, origin, { x, y })) {
        cells.push(cellKey(x, y));
      }
    }
  }
  return cells;
}

/** Fog state of one cell: visible (in radius + line of sight) > explored > hidden. */
export function fogStateAt(
  map: GeneratedFloor,
  origin: Position,
  radius: number,
  explored: ReadonlySet<string>,
  x: number,
  y: number,
): FogState {
  if (x < 0 || y < 0 || x >= map.width || y >= map.height) {
    return 'hidden';
  }
  const dx = x - origin.x;
  const dy = y - origin.y;
  if (dx * dx + dy * dy <= radius * radius && hasLineOfSight(map, origin, { x, y })) {
    return 'visible';
  }
  return explored.has(cellKey(x, y)) ? 'explored' : 'hidden';
}

/** Fog grid for rendering: visible / explored / hidden per cell. */
export function computeFog(
  map: GeneratedFloor,
  origin: Position,
  radius: number,
  explored: ReadonlySet<string>,
): FogState[][] {
  return Array.from({ length: map.height }, (_, y) =>
    Array.from({ length: map.width }, (_, x) => fogStateAt(map, origin, radius, explored, x, y)),
  );
}
