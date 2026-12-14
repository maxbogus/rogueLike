import { describe, expect, it } from 'vitest';
import { PLAYER } from '../data/entities';
import {
  LEVEL_INTEGRITY_GAIN,
  baseAttackFor,
  baseDefenceFor,
  maxIntegrityFor,
  traitBonus,
  xpForNextLevel,
} from './progression';

const base = { difficulty: 0, level: 0, traitRanks: {} };

describe('xpForNextLevel', () => {
  it('rises with the level', () => {
    expect(xpForNextLevel(0)).toBeGreaterThan(0);
    expect(xpForNextLevel(1)).toBeGreaterThan(xpForNextLevel(0));
    expect(xpForNextLevel(2)).toBeGreaterThan(xpForNextLevel(1));
  });
});

describe('traitBonus', () => {
  it('sums an effect per rank across traits', () => {
    const state = { difficulty: 0, level: 0, traitRanks: { escalator: 2, skeptic: 1 } };
    expect(traitBonus(state, 'attack')).toBe(2);
    expect(traitBonus(state, 'maxIntegrity')).toBe(2);
    expect(traitBonus(state, 'defence')).toBe(0);
  });

  it('ignores unknown trait ids', () => {
    expect(traitBonus({ difficulty: 0, level: 0, traitRanks: { ghost: 3 } }, 'attack')).toBe(0);
  });
});

describe('maxIntegrityFor', () => {
  it('starts at the base HP and grows with tier, level and traits', () => {
    expect(maxIntegrityFor(base)).toBe(PLAYER.stats.hp);
    const grown = maxIntegrityFor({
      difficulty: 1,
      level: 2,
      traitRanks: { skeptic: 2 },
    });
    expect(grown).toBe(
      PLAYER.stats.hp + (PLAYER.statGrowth.hp ?? 0) + 2 * LEVEL_INTEGRITY_GAIN + 2 * 2,
    );
  });
});

describe('baseAttackFor / baseDefenceFor', () => {
  it('applies tier stat growth and trait bonuses', () => {
    expect(baseAttackFor(base)).toBe(PLAYER.stats.attack);
    expect(baseDefenceFor(base)).toBe(PLAYER.stats.defence);
    expect(baseAttackFor({ difficulty: 1, level: 0, traitRanks: { escalator: 1 } })).toBe(
      PLAYER.stats.attack + (PLAYER.statGrowth.attack ?? 0) + 1,
    );
    expect(baseDefenceFor({ difficulty: 0, level: 0, traitRanks: { appropriator: 2 } })).toBe(
      PLAYER.stats.defence + 2,
    );
  });
});
