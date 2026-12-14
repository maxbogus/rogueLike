import { describe, expect, it } from 'vitest';
import { simulateEncounters } from './Simulation';
import { CALIBRATED_COMBAT_TUNING, UNCALIBRATED_COMBAT_TUNING } from './tuning';

describe('simulateEncounters', () => {
  it('aggregates flee stats by archetype and faction', () => {
    const stats = simulateEncounters(42, { rounds: 1000 });
    expect(stats.rounds).toBe(1000);
    expect(stats.encounters).toBe(1000);
    expect(Object.keys(stats.byArchetype)).toContain('protagonist');
    expect(Object.keys(stats.byFaction)).toContain('monster');
    expect(stats.byArchetype.protagonist.encounters).toBeGreaterThan(0);
  });

  it('is deterministic for a fixed seed', () => {
    const a = simulateEncounters(7, { rounds: 400 });
    const b = simulateEncounters(7, { rounds: 400 });
    expect(a).toEqual(b);
  });

  it('calibrated tuning keeps rational flee-rate < 0.5 and each archetype <= 0.6', () => {
    const stats = simulateEncounters(42, { rounds: 2000, tuning: CALIBRATED_COMBAT_TUNING });
    expect(stats.rationalFleeRate).toBeLessThan(0.5);
    for (const id of ['protagonist', 'appropriator', 'commoner', 'strong_fonter']) {
      expect(stats.byArchetype[id].fleeRate).toBeLessThanOrEqual(0.6);
    }
  });

  it('calibration lowers the flee-rate versus the uncalibrated tuning', () => {
    const calibrated = simulateEncounters(42, { rounds: 2000, tuning: CALIBRATED_COMBAT_TUNING });
    const uncalibrated = simulateEncounters(42, {
      rounds: 2000,
      tuning: UNCALIBRATED_COMBAT_TUNING,
    });
    expect(calibrated.rationalFleeRate).toBeLessThan(uncalibrated.rationalFleeRate);
  });
});
