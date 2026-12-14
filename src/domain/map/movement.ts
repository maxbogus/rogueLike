import { Tile, type GeneratedFloor } from '../../procedural/DungeonGenerator';
import type { Position } from '../entities/Entity';

/** A tile is walkable when it is open floor or the exit stairs; walls/traps block. */
export function isWalkable(tile: Tile): boolean {
  return tile === Tile.Floor || tile === Tile.Stairs;
}

/** True when `from` can step by (dx, dy) onto a walkable, in-bounds tile. */
export function canStep(map: GeneratedFloor, from: Position, dx: number, dy: number): boolean {
  const x = from.x + dx;
  const y = from.y + dy;
  if (y < 0 || y >= map.height || x < 0 || x >= map.width) {
    return false;
  }
  return isWalkable(map.tiles[y][x]);
}

/** True when the position sits on the exit (stairs) tile. */
export function isExit(map: GeneratedFloor, position: Position): boolean {
  return map.tiles[position.y]?.[position.x] === Tile.Stairs;
}
