import { describe, expect, it } from 'vitest';
import { contrastRatio } from './contrast';
import { PALETTE } from './palette';
import { TRAPS, validateTraps, type TrapConfig } from './traps';

const HEX = /^#[0-9a-f]{6}$/;
const MIN_CONTRAST = 4.5;

describe('TRAPS registry', () => {
  it('passes validation', () => {
    const result = validateTraps();
    expect(result.errors).toEqual([]);
    expect(result.ok).toBe(true);
  });

  it('has a damage trap and a debuff trap', () => {
    const traps = Object.values(TRAPS);
    expect(traps.some((trap) => (trap.effect.damage ?? 0) > 0)).toBe(true);
    expect(traps.some((trap) => (trap.effect.energyDrain ?? 0) > 0)).toBe(true);
  });

  it('gives every trap a unique single-character glyph and a readable colour', () => {
    const glyphs = Object.values(TRAPS).map((trap) => trap.glyph);
    expect(glyphs.every((glyph) => glyph.length === 1)).toBe(true);
    expect(new Set(glyphs).size).toBe(glyphs.length);
    for (const trap of Object.values(TRAPS)) {
      expect(trap.color).toMatch(HEX);
      expect(contrastRatio(trap.color, PALETTE.tiles.floor)).toBeGreaterThanOrEqual(MIN_CONTRAST);
    }
  });
});

describe('validateTraps', () => {
  const valid = (): TrapConfig => ({
    id: 'sample',
    name: 'Ловушка',
    glyph: '^',
    color: '#ff6b6b',
    effect: { damage: 2 },
    detectThreshold: 1,
  });

  it('rejects a mismatched key and an empty effect', () => {
    const badKey = { wrong: valid() };
    expect(validateTraps(badKey).errors.join('|')).toContain('must match its key');
    const noEffect = { sample: { ...valid(), effect: {} } };
    expect(validateTraps(noEffect).errors.join('|')).toContain('needs a damage or energyDrain');
  });

  it('rejects a negative threshold, multi-char glyph and bad colour', () => {
    const badThreshold = { sample: { ...valid(), detectThreshold: -1 } };
    expect(validateTraps(badThreshold).errors.join('|')).toContain('detectThreshold');
    const badGlyph = { sample: { ...valid(), glyph: '##' } };
    expect(validateTraps(badGlyph).errors.join('|')).toContain(
      'glyph must be exactly one character',
    );
    const badColor = { sample: { ...valid(), color: 'red' } };
    expect(validateTraps(badColor).errors.join('|')).toContain('invalid colour');
  });

  it('rejects negative effect values', () => {
    const bad = { sample: { ...valid(), effect: { damage: -1 } } };
    expect(validateTraps(bad).errors.join('|')).toContain('must not be negative');
  });
});
