/**
 * Pseudo ray-traced lighting (T5.1): brightness per visible cell, derived from
 * the same line-of-sight raycast the fog uses (walls cast shadows). Pure maths —
 * no Phaser, fully testable in the node environment.
 */

import { visibleCells } from '../domain/map/fog';
import type { Position } from '../domain/entities/Entity';
import type { GeneratedFloor } from './DungeonGenerator';

/** Parse a "x,y" cell key back to coordinates. */
function parseKey(key: string): Position {
  const [x, y] = key.split(',').map(Number);
  return { x, y };
}

/**
 * Brightness (0..1) of every cell visible from `origin` within `radius`:
 * 1 at the origin, falling off linearly with distance, 0 at the sight edge.
 * Cells hidden by walls are absent from the map (reusing the fog raycast).
 */
export function computeLighting(
  map: GeneratedFloor,
  origin: Position,
  radius: number,
): Map<string, number> {
  const light = new Map<string, number>();
  const originKey = `${origin.x},${origin.y}`;
  if (radius <= 0) {
    light.set(originKey, 1);
    return light;
  }
  for (const key of visibleCells(map, origin, radius)) {
    const cell = parseKey(key);
    const dx = cell.x - origin.x;
    const dy = cell.y - origin.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    light.set(key, Math.max(0, Math.min(1, 1 - distance / radius)));
  }
  return light;
}
