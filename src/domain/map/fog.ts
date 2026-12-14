import type { GeneratedFloor } from '../../procedural/DungeonGenerator';
import type { Position } from '../entities/Entity';

/** Minimum sight radius even before the hero gains any awareness. */
export const FOG_BASE_RADIUS = 2;

export type FogState = 'hidden' | 'explored' | 'visible';

/** Effective sight radius = base + the hero's awareness stat. */
export function visionRadius(awareness: number): number {
  return FOG_BASE_RADIUS + Math.max(0, awareness);
}

/** Stable key for a map cell. */
export function cellKey(x: number, y: number): string {
  return `${x},${y}`;
}

/** Cells within a Euclidean radius of `origin`, clamped to the map bounds. */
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
      if (dx * dx + dy * dy <= radius * radius) {
        cells.push(cellKey(x, y));
      }
    }
  }
  return cells;
}

/** Fog state of one cell: visible (in radius) > explored (remembered) > hidden. */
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
  if (dx * dx + dy * dy <= radius * radius) {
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
