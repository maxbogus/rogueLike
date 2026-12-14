import { describe, expect, it } from 'vitest';
import { EMPTY_RUN_STATS, STATS_VERSION, migrateStats, recordRun } from './stats';

describe('recordRun', () => {
  it('folds completed, lost and won runs into counters and bests', () => {
    let stats = { ...EMPTY_RUN_STATS };
    stats = recordRun(stats, { outcome: 'lost', difficulty: 0, floor: 3 });
    stats = recordRun(stats, { outcome: 'completed', difficulty: 0, floor: 7 });
    stats = recordRun(stats, { outcome: 'won', difficulty: 2, floor: 211 });

    expect(stats.version).toBe(STATS_VERSION);
    expect(stats.runs).toBe(3);
    expect(stats.losses).toBe(1);
    expect(stats.completed).toBe(1);
    expect(stats.wins).toBe(1);
    expect(stats.bestFloor).toBe(211);
    expect(stats.bestDifficulty).toBe(2);
  });

  it('does not mutate the input stats', () => {
    const before = { ...EMPTY_RUN_STATS };
    const after = recordRun(before, { outcome: 'lost', difficulty: 0, floor: 2 });
    expect(before.runs).toBe(0);
    expect(after.runs).toBe(1);
  });
});

describe('migrateStats', () => {
  it('rejects non-object payloads', () => {
    expect(() => migrateStats(null)).toThrow();
    expect(() => migrateStats([])).toThrow();
    expect(() => migrateStats('nope')).toThrow();
  });

  it('migrates a legacy v0 payload without losing counters', () => {
    const migrated = migrateStats({ runs: 4, wins: 1, bestFloor: 9 });
    expect(migrated.version).toBe(STATS_VERSION);
    expect(migrated.runs).toBe(4);
    expect(migrated.wins).toBe(1);
    expect(migrated.losses).toBe(0);
    expect(migrated.completed).toBe(0);
    expect(migrated.bestFloor).toBe(9);
    expect(migrated.bestDifficulty).toBe(0);
  });

  it('leaves an already current payload untouched', () => {
    const current = recordRun(EMPTY_RUN_STATS, { outcome: 'won', difficulty: 2, floor: 211 });
    expect(migrateStats(current)).toEqual(current);
  });
});
