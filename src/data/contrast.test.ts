import { describe, expect, it } from 'vitest';
import { contrastRatio, hexToNumber, hexToRgb, relativeLuminance } from './contrast';

describe('hexToRgb', () => {
  it('parses #rrggbb channels', () => {
    expect(hexToRgb('#ff8000')).toEqual({ r: 255, g: 128, b: 0 });
    expect(hexToRgb('#000000')).toEqual({ r: 0, g: 0, b: 0 });
  });

  it('rejects malformed colours', () => {
    expect(() => hexToRgb('#fff')).toThrow();
    expect(() => hexToRgb('nope')).toThrow();
  });
});

describe('hexToNumber', () => {
  it('converts a hex string into the numeric Phaser colour', () => {
    expect(hexToNumber('#ffd54f')).toBe(0xffd54f);
    expect(hexToNumber('#1a1a2e')).toBe(0x1a1a2e);
  });
});

describe('relativeLuminance', () => {
  it('is 0 for black and 1 for white', () => {
    expect(relativeLuminance('#000000')).toBeCloseTo(0, 5);
    expect(relativeLuminance('#ffffff')).toBeCloseTo(1, 5);
  });
});

describe('contrastRatio', () => {
  it('is ~21 for black on white and 1 for identical colours', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 1);
    expect(contrastRatio('#2e2e4a', '#2e2e4a')).toBeCloseTo(1, 5);
  });

  it('is symmetric', () => {
    expect(contrastRatio('#1a1a2e', '#ffffff')).toBeCloseTo(contrastRatio('#ffffff', '#1a1a2e'), 5);
  });
});
