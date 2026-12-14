import { describe, expect, it } from 'vitest';
import type { TrapConfig } from '../data/traps';
import { isTrapDetected, resolveTrapTrigger, type TrapPlacement } from './traps';

const trap: TrapConfig = {
  id: 'sample',
  name: 'Ловушка',
  glyph: '^',
  color: '#ff6b6b',
  effect: { damage: 3, energyDrain: 10 },
  detectThreshold: 2,
};

const placement = (overrides: Partial<TrapPlacement> = {}): TrapPlacement => ({
  trapId: 'sample',
  position: { x: 1, y: 1 },
  triggered: false,
  ...overrides,
});

describe('isTrapDetected', () => {
  it('needs awareness at least the trap threshold', () => {
    expect(isTrapDetected(trap, 0)).toBe(false);
    expect(isTrapDetected(trap, 1)).toBe(false);
    expect(isTrapDetected(trap, 2)).toBe(true);
    expect(isTrapDetected(trap, 5)).toBe(true);
  });
});

describe('resolveTrapTrigger', () => {
  it('reports damage and energy drain for an untriggered trap', () => {
    expect(resolveTrapTrigger(trap, placement())).toEqual({
      trapId: 'sample',
      damage: 3,
      energyDrain: 10,
    });
  });

  it('returns null for an already triggered trap', () => {
    expect(resolveTrapTrigger(trap, placement({ triggered: true }))).toBeNull();
  });

  it('clamps missing or negative effects to zero', () => {
    const harmless: TrapConfig = { ...trap, effect: {} };
    expect(resolveTrapTrigger(harmless, placement())).toEqual({
      trapId: 'sample',
      damage: 0,
      energyDrain: 0,
    });
    const negative: TrapConfig = { ...trap, effect: { damage: -5 } };
    expect(resolveTrapTrigger(negative, placement())?.damage).toBe(0);
  });
});
