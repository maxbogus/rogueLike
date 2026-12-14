import type { Position } from '../domain/entities/Entity';
import { difficultyForFloor } from './difficulty';
import { SeededRandom } from './random';

export enum Tile {
  Wall = '#',
  Floor = '.',
  Stairs = '<',
}

export interface Room {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface DungeonTheme {
  floor: number;
  worldLevel: number;
  name: string;
}

/** Two floor archetypes: inhabited (NPCs, monsters arrive late) vs monster-only. */
export type FloorKind = 'residential' | 'wild';

const RESIDENTIAL_CHANCE = 1 / 3;
const KIND_SALT = 15485863;

/** Deterministic floor kind from seed + floor (independent of the map RNG). */
export function floorKindForFloor(seed: number, floor: number): FloorKind {
  const rng = new SeededRandom((seed + floor * KIND_SALT) >>> 0);
  return rng.next() < RESIDENTIAL_CHANCE ? 'residential' : 'wild';
}

export interface GeneratedFloor {
  width: number;
  height: number;
  tiles: Tile[][];
  rooms: Room[];
  start: Position;
  stairs: Position;
  theme: DungeonTheme;
  kind: FloorKind;
}

export interface DungeonOptions {
  width?: number;
  height?: number;
  rooms?: number;
  /** Difficulty tier (0-based) — gates which world levels the theme cycle reveals. */
  difficulty?: number;
}

const DEFAULT_WIDTH = 48;
const DEFAULT_HEIGHT = 28;
const MIN_ROOM = 4;
const MAX_ROOM = 8;
const ROOM_ATTEMPTS = 80;

/** Floors map to world-revelation levels from `books/fiction-book` (world.md). */
const THEMES: { worldLevel: number; name: string }[] = [
  { worldLevel: 0, name: 'Поток' },
  { worldLevel: 1, name: 'Первая точка опоры' },
  { worldLevel: 2, name: 'Другие' },
  { worldLevel: 3, name: 'Дао = согласованность' },
  { worldLevel: 4, name: 'Дзен = недеяние' },
  { worldLevel: 5, name: 'Типы людей' },
  { worldLevel: 6, name: 'Стоимость и риск' },
  { worldLevel: 7, name: 'Что нельзя' },
  { worldLevel: 9, name: 'Имя' },
];

/**
 * Highest world-revelation level reachable on each difficulty tier: the full
 * nine-level arc only opens on the final tier; earlier climbs see "chunks"
 * (tier 0 up to worldLevel 2, tier 1 up to worldLevel 5, tier 2 all nine).
 */
const TIER_MAX_WORLD_LEVEL: number[] = [2, 5, 9];

/** Themes revealed on `difficulty` — every theme within the tier's world-level cap. */
function revealedThemes(difficulty: number): { worldLevel: number; name: string }[] {
  const tier = Math.max(0, Math.min(TIER_MAX_WORLD_LEVEL.length - 1, Math.floor(difficulty)));
  const cap = TIER_MAX_WORLD_LEVEL[tier];
  return THEMES.filter((theme) => theme.worldLevel <= cap);
}

/**
 * Theme for a floor on a difficulty tier. Each tier cycles only through the
 * world levels it has revealed, so early climbs never see deep world levels.
 */
export function themeForFloor(floor: number, difficulty = 0): DungeonTheme {
  const revealed = revealedThemes(difficulty);
  const raw = Math.floor(floor) - 1;
  const index = raw < 0 ? 0 : raw % revealed.length;
  const def = revealed[index];
  return { floor, worldLevel: def.worldLevel, name: def.name };
}

/** Length of the full theme cycle (all nine themes, reached on the final tier). */
export const THEME_CYCLE_LENGTH = THEMES.length;

function createGrid(width: number, height: number): Tile[][] {
  return Array.from({ length: height }, () => Array.from({ length: width }, () => Tile.Wall));
}

function roomOverlaps(a: Room, b: Room, margin = 1): boolean {
  return (
    a.x - margin < b.x + b.width &&
    a.x + a.width + margin > b.x &&
    a.y - margin < b.y + b.height &&
    a.y + a.height + margin > b.y
  );
}

function center(room: Room): Position {
  return { x: room.x + Math.floor(room.width / 2), y: room.y + Math.floor(room.height / 2) };
}

function placeRooms(rng: SeededRandom, width: number, height: number, target: number): Room[] {
  const rooms: Room[] = [];
  for (let attempt = 0; attempt < ROOM_ATTEMPTS && rooms.length < target; attempt++) {
    const roomWidth = rng.nextInt(MIN_ROOM, MAX_ROOM);
    const roomHeight = rng.nextInt(MIN_ROOM, MAX_ROOM);
    const x = rng.nextInt(1, Math.max(1, width - roomWidth - 1));
    const y = rng.nextInt(1, Math.max(1, height - roomHeight - 1));
    if (x + roomWidth >= width || y + roomHeight >= height) {
      continue;
    }
    const candidate: Room = { x, y, width: roomWidth, height: roomHeight };
    if (rooms.every((room) => !roomOverlaps(candidate, room))) {
      rooms.push(candidate);
    }
  }
  return rooms;
}

function carveRoom(tiles: Tile[][], room: Room): void {
  for (let y = room.y; y < room.y + room.height; y++) {
    for (let x = room.x; x < room.x + room.width; x++) {
      tiles[y][x] = Tile.Floor;
    }
  }
}

function carveHorizontal(tiles: Tile[][], x1: number, y1: number, x2: number): void {
  const start = Math.min(x1, x2);
  const end = Math.max(x1, x2);
  for (let x = start; x <= end; x++) {
    tiles[y1][x] = Tile.Floor;
  }
}

function carveVertical(tiles: Tile[][], y1: number, x1: number, y2: number): void {
  const start = Math.min(y1, y2);
  const end = Math.max(y1, y2);
  for (let y = start; y <= end; y++) {
    tiles[y][x1] = Tile.Floor;
  }
}

function carveCorridor(rng: SeededRandom, tiles: Tile[][], from: Position, to: Position): void {
  if (rng.next() < 0.5) {
    carveHorizontal(tiles, from.x, from.y, to.x);
    carveVertical(tiles, from.y, to.x, to.y);
  } else {
    carveVertical(tiles, from.y, from.x, to.y);
    carveHorizontal(tiles, to.x, to.y, from.x);
  }
}

/**
 * Deterministic room-and-corridor generator. Consecutive rooms are connected by
 * L-shaped corridors, so `stairs` is always reachable from `start`.
 */
export class DungeonGenerator {
  static generate(seed: number, floor: number, options: DungeonOptions = {}): GeneratedFloor {
    const width = options.width ?? DEFAULT_WIDTH;
    const height = options.height ?? DEFAULT_HEIGHT;
    const targetRooms = options.rooms ?? difficultyForFloor(floor).roomCount;
    const rng = new SeededRandom(seed + floor * 7919);
    const tiles = createGrid(width, height);
    const rooms = placeRooms(rng, width, height, targetRooms);

    if (rooms.length < 2) {
      rooms.push(
        { x: 1, y: 1, width: MIN_ROOM, height: MIN_ROOM },
        { x: width - MIN_ROOM - 1, y: height - MIN_ROOM - 1, width: MIN_ROOM, height: MIN_ROOM },
      );
    }

    for (const room of rooms) {
      carveRoom(tiles, room);
    }
    for (let i = 1; i < rooms.length; i++) {
      carveCorridor(rng, tiles, center(rooms[i - 1]), center(rooms[i]));
    }

    const start = center(rooms[0]);
    const stairs = center(rooms[rooms.length - 1]);
    tiles[start.y][start.x] = Tile.Floor;
    tiles[stairs.y][stairs.x] = Tile.Stairs;

    return {
      width,
      height,
      tiles,
      rooms,
      start,
      stairs,
      theme: themeForFloor(floor, options.difficulty),
      kind: floorKindForFloor(seed, floor),
    };
  }
}
