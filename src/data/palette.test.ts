import { describe, expect, it } from 'vitest';
import { Tile } from '../procedural/DungeonGenerator';
import { contrastRatio } from './contrast';
import { ENTITIES } from './entities';
import { ITEMS } from './items';
import { PALETTE, TILE_COLORS, TILE_GLYPHS } from './palette';

const HEX = /^#[0-9a-f]{6}$/;
const MIN_CONTRAST = 4.5;

describe('PALETTE', () => {
  it('uses valid #rrggbb colours everywhere', () => {
    const colors = [
      PALETTE.background,
      PALETTE.fog,
      ...Object.values(PALETTE.tiles),
      ...Object.values(PALETTE.ui),
      ...Object.values(PALETTE.tileGlyph),
    ];
    for (const color of colors) {
      expect(color).toMatch(HEX);
    }
  });

  it('defines distinct colours for every tile and the background', () => {
    const tileColors = Object.values(TILE_COLORS);
    expect(tileColors).toHaveLength(3);
    expect(new Set(tileColors).size).toBe(3);
    expect(tileColors).not.toContain(PALETTE.background);
  });

  it('keeps UI text readable on the background (WCAG AA)', () => {
    const keys = ['title', 'text', 'muted', 'disabled', 'accent', 'danger', 'success'] as const;
    for (const key of keys) {
      expect(contrastRatio(PALETTE.ui[key], PALETTE.background)).toBeGreaterThanOrEqual(
        MIN_CONTRAST,
      );
    }
  });

  it('keeps the stairs glyph readable on the stairs tile', () => {
    expect(contrastRatio(PALETTE.tileGlyph.stairs, PALETTE.tiles.stairs)).toBeGreaterThanOrEqual(
      MIN_CONTRAST,
    );
  });
});

describe('TILE_GLYPHS', () => {
  it('defines a single-character glyph for every tile', () => {
    for (const tile of [Tile.Wall, Tile.Floor, Tile.Stairs]) {
      const glyph = TILE_GLYPHS[tile];
      expect(typeof glyph).toBe('string');
      expect(glyph).toHaveLength(1);
    }
    expect(new Set(Object.values(TILE_GLYPHS)).size).toBe(3);
  });
});

describe('entity/item glyph readability', () => {
  it('keeps every entity glyph colour readable on the floor tile', () => {
    for (const entity of Object.values(ENTITIES)) {
      expect(contrastRatio(entity.color, PALETTE.tiles.floor)).toBeGreaterThanOrEqual(MIN_CONTRAST);
    }
  });

  it('keeps every item glyph colour readable on the floor tile', () => {
    for (const item of Object.values(ITEMS)) {
      expect(contrastRatio(item.color, PALETTE.tiles.floor)).toBeGreaterThanOrEqual(MIN_CONTRAST);
    }
  });

  it('gives every entity a unique single-character glyph', () => {
    const glyphs = Object.values(ENTITIES).map((entity) => entity.glyph);
    expect(glyphs.every((glyph) => glyph.length === 1)).toBe(true);
    expect(new Set(glyphs).size).toBe(glyphs.length);
  });

  it('gives every item a unique single-character glyph', () => {
    const glyphs = Object.values(ITEMS).map((item) => item.glyph);
    expect(glyphs.every((glyph) => glyph.length === 1)).toBe(true);
    expect(new Set(glyphs).size).toBe(glyphs.length);
  });
});
