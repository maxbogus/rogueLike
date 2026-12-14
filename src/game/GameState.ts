import { PLAYER } from '../data/entities';
import type { Position } from '../domain/entities/Entity';
import { DungeonGenerator, type GeneratedFloor } from '../procedural/DungeonGenerator';

export const SAVE_VERSION = 1;
export const DEFAULT_ENERGY = 100;
export const START_POSITION: Position = { x: 1, y: 1 };

/** Deep copy of a generated floor so callers cannot mutate internal state. */
function cloneFloor(map: GeneratedFloor): GeneratedFloor {
  return {
    width: map.width,
    height: map.height,
    tiles: map.tiles.map((row) => [...row]),
    rooms: map.rooms.map((room) => ({ ...room })),
    start: { ...map.start },
    stairs: { ...map.stairs },
    theme: { ...map.theme },
  };
}

/** Serializable snapshot of a run. `version` drives save migrations (T1.4). */
export interface GameStateData {
  version: number;
  seed: number;
  /** HP analogue from `books/fiction-book` (spent on materialization). */
  integrity: number;
  energy: number;
  awareness: number;
  floor: number;
  position: Position;
  currentMap: GeneratedFloor;
  inventory: string[];
}

/**
 * Aggregate holding the whole run state. Pure domain (no Phaser, no localStorage),
 * so it is fully testable in the node environment.
 */
export class GameState {
  data: GameStateData;

  private constructor(data: GameStateData) {
    this.data = data;
  }

  static createNew(seed: number = Math.floor(Math.random() * 2147483647)): GameState {
    const currentMap = DungeonGenerator.generate(seed, 1);
    return new GameState({
      version: SAVE_VERSION,
      seed,
      integrity: PLAYER.stats.hp,
      energy: DEFAULT_ENERGY,
      awareness: 0,
      floor: 1,
      position: { ...currentMap.start },
      currentMap,
      inventory: [...PLAYER.startingInventory],
    });
  }

  static fromSave(data: GameStateData): GameState {
    const currentMap = data.currentMap
      ? cloneFloor(data.currentMap)
      : DungeonGenerator.generate(data.seed, data.floor);
    return new GameState({
      version: data.version ?? SAVE_VERSION,
      seed: data.seed,
      integrity: data.integrity,
      energy: data.energy,
      awareness: data.awareness,
      floor: data.floor,
      position: { ...data.position },
      currentMap,
      inventory: [...data.inventory],
    });
  }

  toJSON(): GameStateData {
    return {
      ...this.data,
      position: { ...this.data.position },
      currentMap: cloneFloor(this.data.currentMap),
      inventory: [...this.data.inventory],
    };
  }

  get integrity(): number {
    return this.data.integrity;
  }

  get floor(): number {
    return this.data.floor;
  }

  get position(): Position {
    return { ...this.data.position };
  }

  get currentMap(): GeneratedFloor {
    return cloneFloor(this.data.currentMap);
  }

  get inventory(): string[] {
    return [...this.data.inventory];
  }

  isAlive(): boolean {
    return this.data.integrity > 0;
  }

  /** Move by a delta; bounds/collision are checked by the caller (map layer). */
  move(dx: number, dy: number): void {
    this.data.position = {
      x: this.data.position.x + dx,
      y: this.data.position.y + dy,
    };
  }

  /** Reduce integrity (HP); clamped at 0, non-positive amounts are ignored. */
  takeDamage(amount: number): void {
    if (amount <= 0) {
      return;
    }
    this.data.integrity = Math.max(0, this.data.integrity - amount);
  }

  addToInventory(itemId: string): void {
    this.data.inventory.push(itemId);
  }

  /** Gameplay alias for picking an item up off the floor. */
  pickUp(itemId: string): void {
    this.addToInventory(itemId);
  }

  /** Go down one floor and respawn at the start position. */
  descend(): void {
    this.data.floor += 1;
    this.data.currentMap = DungeonGenerator.generate(this.data.seed, this.data.floor);
    this.data.position = { ...this.data.currentMap.start };
  }
}
