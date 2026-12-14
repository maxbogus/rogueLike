import { PLAYER } from '../data/entities';
import type { Position } from '../domain/entities/Entity';
import {
  DEFAULT_ENERGY,
  GameState,
  SAVE_VERSION,
  START_POSITION,
  type GameStateData,
} from './GameState';
import {
  EMPTY_RUN_STATS,
  STATS_KEY,
  migrateStats,
  recordRun as applyRunToStats,
  type RecordableRun,
  type RunStats,
} from './stats';

export const SAVE_KEY = 'roguelike_save';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

type Migration = (data: Record<string, unknown>) => Record<string, unknown>;

function isPosition(value: unknown): value is Position {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const record = value as Record<string, unknown>;
  return typeof record.x === 'number' && typeof record.y === 'number';
}

/** 0 -> 1: legacy payloads (no `version`) are filled in with current defaults. */
const MIGRATIONS: Record<number, Migration> = {
  0: (data) => {
    const raw = data.position;
    const position: Position = isPosition(raw) ? { x: raw.x, y: raw.y } : { ...START_POSITION };
    return {
      ...data,
      version: 1,
      seed: typeof data.seed === 'number' ? data.seed : 0,
      integrity: typeof data.integrity === 'number' ? data.integrity : PLAYER.stats.hp,
      energy: typeof data.energy === 'number' ? data.energy : DEFAULT_ENERGY,
      awareness: typeof data.awareness === 'number' ? data.awareness : 0,
      floor: typeof data.floor === 'number' ? data.floor : 1,
      position,
      inventory: Array.isArray(data.inventory) ? data.inventory : [],
    };
  },
  1: (data) => {
    const equipment = data.equipment;
    const hasEquipment =
      equipment !== null && typeof equipment === 'object' && Array.isArray(equipment) === false;
    return {
      ...data,
      version: 2,
      equipment: hasEquipment ? equipment : { weapon: null, armor: null },
      floorItems: Array.isArray(data.floorItems) ? data.floorItems : [],
    };
  },
  2: (data) => ({
    ...data,
    version: 3,
  }),
  3: (data) => ({
    ...data,
    version: 4,
    difficulty: typeof data.difficulty === 'number' ? data.difficulty : 0,
    unlockedDifficulty: typeof data.unlockedDifficulty === 'number' ? data.unlockedDifficulty : 0,
  }),
  4: (data) => ({
    ...data,
    version: 5,
    traps: Array.isArray(data.traps) ? data.traps : [],
  }),
  5: (data) => ({
    ...data,
    version: 6,
    turnsOnFloor: typeof data.turnsOnFloor === 'number' ? data.turnsOnFloor : 0,
    arrivals: typeof data.arrivals === 'number' ? data.arrivals : 0,
  }),
  6: (data) => ({
    ...data,
    version: 7,
    xp: typeof data.xp === 'number' ? data.xp : 0,
    level: typeof data.level === 'number' ? data.level : 0,
    traitPoints: typeof data.traitPoints === 'number' ? data.traitPoints : 0,
    traitRanks:
      data.traitRanks && typeof data.traitRanks === 'object' && !Array.isArray(data.traitRanks)
        ? data.traitRanks
        : {},
  }),
};

/** Bring an arbitrary persisted payload up to the current save version. */
export function migrateSave(raw: unknown): GameStateData {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Save data must be an object');
  }
  let data: Record<string, unknown> = { ...(raw as Record<string, unknown>) };
  let version = typeof data.version === 'number' ? data.version : 0;

  while (version < SAVE_VERSION) {
    const migration = MIGRATIONS[version];
    if (!migration) {
      throw new Error(`No save migration from version ${version}`);
    }
    data = migration(data);
    version = typeof data.version === 'number' ? data.version : version + 1;
  }

  return data as unknown as GameStateData;
}

/**
 * Persists a run through an injected `StorageLike` (browser: `window.localStorage`).
 * Storage failures are logged and never crash the game.
 */
export class SaveManager {
  constructor(private readonly storage: StorageLike) {}

  save(state: GameState): void {
    try {
      this.storage.setItem(SAVE_KEY, JSON.stringify(state.toJSON()));
    } catch (error) {
      console.error('Failed to save game state:', error);
    }
  }

  load(): GameState | null {
    try {
      const raw = this.storage.getItem(SAVE_KEY);
      if (raw === null) {
        return null;
      }
      return GameState.fromSave(migrateSave(JSON.parse(raw)));
    } catch (error) {
      console.error('Failed to load game state:', error);
      return null;
    }
  }

  hasSave(): boolean {
    try {
      return this.storage.getItem(SAVE_KEY) !== null;
    } catch (error) {
      console.error('Failed to check save:', error);
      return false;
    }
  }

  deleteSave(): void {
    try {
      this.storage.removeItem(SAVE_KEY);
    } catch (error) {
      console.error('Failed to delete save:', error);
    }
  }

  /** Load aggregated cross-run statistics (empty stats when none are saved). */
  loadStats(): RunStats {
    try {
      const raw = this.storage.getItem(STATS_KEY);
      if (raw === null) {
        return { ...EMPTY_RUN_STATS };
      }
      return migrateStats(JSON.parse(raw));
    } catch (error) {
      console.error('Failed to load stats:', error);
      return { ...EMPTY_RUN_STATS };
    }
  }

  saveStats(stats: RunStats): void {
    try {
      this.storage.setItem(STATS_KEY, JSON.stringify(stats));
    } catch (error) {
      console.error('Failed to save stats:', error);
    }
  }

  /** Fold a finished run into persisted stats and return the updated stats. */
  recordRun(run: RecordableRun): RunStats {
    const updated = applyRunToStats(this.loadStats(), run);
    this.saveStats(updated);
    return updated;
  }
}

/**
 * Build a SaveManager backed by the browser's localStorage.
 * Returns undefined outside a browser (e.g. node tests).
 */
export function createBrowserSaveManager(): SaveManager | undefined {
  try {
    if (typeof window === 'undefined') {
      return undefined;
    }
    return new SaveManager(window.localStorage);
  } catch {
    return undefined;
  }
}
