/**
 * Cyberpunk screen-FX settings (T5.1). Pure data — no Phaser, tested in node.
 *
 * Every effect is optional and subtle by default; the glyph layer stays the
 * source of truth for readability (base glyph colours never change).
 */

export interface FxSettings {
  /** Animated film-grain overlay. */
  grain: boolean;
  /** Neon bloom/glow around glyphs (does not change glyph fill colour). */
  bloom: boolean;
  /** Pseudo ray-traced lighting: player light + wall shadows (via the fog raycast). */
  lighting: boolean;
  /** Distant city-silhouette parallax behind the glyphs. */
  parallax: boolean;
  /** Pseudo-isometric diamond projection (opt-in view mode; off by default). */
  isometric: boolean;
  /** Grain overlay opacity (0..1), kept subtle. */
  grainAlpha: number;
  /** Glow blur radius in px. */
  bloomBlur: number;
  /** Max darkening of cells beyond the player's light (0..1). */
  lightingDarkness: number;
  /** Parallax skyline opacity (0..1). */
  parallaxAlpha: number;
}

export const DEFAULT_FX: FxSettings = {
  grain: true,
  bloom: true,
  lighting: true,
  parallax: true,
  isometric: false,
  grainAlpha: 0.04,
  bloomBlur: 6,
  lightingDarkness: 0.55,
  parallaxAlpha: 0.12,
};

/** Merge partial overrides onto the subtle defaults (returns a fresh object). */
export function resolveFx(overrides: Partial<FxSettings> = {}): FxSettings {
  return { ...DEFAULT_FX, ...overrides };
}
