import { describe, expect, it } from 'vitest';
import { DEFAULT_FX, resolveFx } from './fxSettings';

describe('DEFAULT_FX', () => {
  it('keeps every effect subtle and glyph-safe by default', () => {
    expect(DEFAULT_FX.grainAlpha).toBeGreaterThan(0);
    expect(DEFAULT_FX.grainAlpha).toBeLessThanOrEqual(0.1);
    expect(DEFAULT_FX.bloomBlur).toBeGreaterThan(0);
    expect(DEFAULT_FX.lightingDarkness).toBeGreaterThan(0);
    expect(DEFAULT_FX.lightingDarkness).toBeLessThan(1);
    expect(DEFAULT_FX.parallaxAlpha).toBeGreaterThan(0);
    expect(DEFAULT_FX.parallaxAlpha).toBeLessThanOrEqual(0.3);
  });

  it('keeps pseudo-isometry opt-in by default', () => {
    expect(DEFAULT_FX.isometric).toBe(false);
  });
});

describe('resolveFx', () => {
  it('returns a copy of the defaults with no overrides', () => {
    expect(resolveFx()).toEqual(DEFAULT_FX);
    expect(resolveFx()).not.toBe(DEFAULT_FX);
  });

  it('merges overrides and can turn each effect off', () => {
    const off = resolveFx({ grain: false, bloom: false, lighting: false, parallax: false });
    expect(off.grain).toBe(false);
    expect(off.bloom).toBe(false);
    expect(off.lighting).toBe(false);
    expect(off.parallax).toBe(false);
    expect(off.grainAlpha).toBe(DEFAULT_FX.grainAlpha);
  });
});
