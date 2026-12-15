import { describe, expect, it } from 'vitest';
import {
  REALITY_BELIEF_DECAY,
  REALITY_MATERIALIZE_SURCHARGE,
  beliefPotency,
  effectiveMaterializeCost,
  realityForFloor,
} from './reality';

describe('realityForFloor', () => {
  it('is 0 at the bottom of a tier and 1 at its surface', () => {
    expect(realityForFloor(1, 0)).toBe(0);
    expect(realityForFloor(7, 0)).toBe(1);
    expect(realityForFloor(53, 1)).toBe(1);
    expect(realityForFloor(211, 2)).toBe(1);
  });

  it('grows monotonically with depth on a tier', () => {
    expect(realityForFloor(4, 0)).toBeCloseTo(0.5);
    expect(realityForFloor(2, 0)).toBeLessThan(realityForFloor(4, 0));
    expect(realityForFloor(4, 0)).toBeLessThan(realityForFloor(6, 0));
  });

  it('clamps out-of-range floors to [0, 1]', () => {
    expect(realityForFloor(0, 0)).toBe(0);
    expect(realityForFloor(999, 0)).toBe(1);
  });
});

describe('beliefPotency', () => {
  it('is full at the epicentre and fades to zero at the surface', () => {
    expect(beliefPotency(0)).toBe(1);
    expect(beliefPotency(1)).toBe(Math.max(0, 1 - REALITY_BELIEF_DECAY));
  });

  it('halves belief midway', () => {
    expect(beliefPotency(0.5)).toBeCloseTo(0.5);
  });
});

describe('effectiveMaterializeCost', () => {
  it('equals the base cost at reality 0', () => {
    expect(effectiveMaterializeCost(4, 0)).toBe(4);
  });

  it('scales up toward the surface', () => {
    expect(effectiveMaterializeCost(4, 1)).toBe(Math.ceil(4 * (1 + REALITY_MATERIALIZE_SURCHARGE)));
    expect(effectiveMaterializeCost(4, 0.5)).toBeGreaterThan(4);
  });

  it('never drops below 1', () => {
    expect(effectiveMaterializeCost(1, 0)).toBeGreaterThanOrEqual(1);
  });
});
