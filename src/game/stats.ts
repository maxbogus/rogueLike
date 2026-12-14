/**
 * Cross-run statistics — aggregated run results persisted with their own schema
 * version, so older payloads migrate without loss (same pattern as the run save
 * in `SaveManager`).
 *
 * Domain rule: no Phaser imports; storage lives in `SaveManager`.
 */

import type { RunOutcome } from './results';

export const STATS_VERSION = 1;
export const STATS_KEY = 'roguelike_stats';

export interface RunStats {
  version: number;
  runs: number;
  wins: number;
  losses: number;
  completed: number;
  bestFloor: number;
  bestDifficulty: number;
}

export const EMPTY_RUN_STATS: RunStats = {
  version: STATS_VERSION,
  runs: 0,
  wins: 0,
  losses: 0,
  completed: 0,
  bestFloor: 0,
  bestDifficulty: 0,
};

/** Minimal shape of a finished run needed to fold it into stats. */
export interface RecordableRun {
  outcome: RunOutcome;
  difficulty: number;
  floor: number;
}

/** Fold one finished run into aggregated stats (pure, does not mutate input). */
export function recordRun(stats: RunStats, run: RecordableRun): RunStats {
  return {
    version: STATS_VERSION,
    runs: stats.runs + 1,
    wins: stats.wins + (run.outcome === 'won' ? 1 : 0),
    losses: stats.losses + (run.outcome === 'lost' ? 1 : 0),
    completed: stats.completed + (run.outcome === 'completed' ? 1 : 0),
    bestFloor: Math.max(stats.bestFloor, run.floor),
    bestDifficulty: Math.max(stats.bestDifficulty, run.difficulty),
  };
}

function num(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

type StatsMigration = (data: Record<string, unknown>) => Record<string, unknown>;

/** 0 -> 1: legacy payloads (no `version`) gain the missing counters with defaults. */
const STATS_MIGRATIONS: Record<number, StatsMigration> = {
  0: (data) => ({
    ...data,
    version: 1,
    runs: num(data.runs),
    wins: num(data.wins),
    losses: num(data.losses),
    completed: num(data.completed ?? data.tiersCompleted),
    bestFloor: num(data.bestFloor),
    bestDifficulty: num(data.bestDifficulty),
  }),
};

/** Bring an arbitrary persisted stats payload up to the current version. */
export function migrateStats(raw: unknown): RunStats {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Stats data must be an object');
  }
  let data: Record<string, unknown> = { ...(raw as Record<string, unknown>) };
  let version = typeof data.version === 'number' ? data.version : 0;
  while (version < STATS_VERSION) {
    const migration = STATS_MIGRATIONS[version];
    if (!migration) {
      throw new Error(`No stats migration from version ${version}`);
    }
    data = migration(data);
    version = typeof data.version === 'number' ? data.version : version + 1;
  }
  return data as unknown as RunStats;
}
