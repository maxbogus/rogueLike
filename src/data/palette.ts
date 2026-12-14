/**
 * Visual palette + tile glyphs — the single source of truth for the game's
 * colours (T4.2). Scenes read from here instead of hard-coding hex values.
 *
 * Readability is enforced by `palette.test.ts` using WCAG contrast ratios:
 * UI text, tile glyphs, entity and item glyphs all stay >= 4.5:1 against the
 * surfaces they are drawn on.
 *
 * Domain rule: this module must NOT import Phaser (tested in the node environment).
 */

import { Tile } from '../procedural/DungeonGenerator';

export interface UiColors {
  /** Screen titles. */
  title: string;
  /** Primary interactive text / glyphs. */
  text: string;
  /** Secondary body copy. */
  muted: string;
  /** Disabled buttons (dimmed but still readable). */
  disabled: string;
  /** Accent / hover highlight. */
  accent: string;
  /** Negative outcome (defeat, danger). */
  danger: string;
  /** Positive outcome (success, heal). */
  success: string;
}

export const PALETTE = {
  /** Canvas background behind the map and HUD. */
  background: '#1a1a2e',
  /** Fog-of-war overlay colour. */
  fog: '#000000',
  ui: {
    title: '#ffffff',
    text: '#ffffff',
    muted: '#cccccc',
    disabled: '#8a8a9a',
    accent: '#ffd54f',
    danger: '#ff6b6b',
    success: '#80cbc4',
  },
  tiles: {
    wall: '#1b1b2f',
    floor: '#2e2e4a',
    stairs: '#ffd54f',
  },
  /** Glyph colour drawn on top of each tile (kept readable on that tile). */
  tileGlyph: {
    stairs: '#1a1a2e',
  },
} as const satisfies {
  background: string;
  fog: string;
  ui: UiColors;
  tiles: Record<'wall' | 'floor' | 'stairs', string>;
  tileGlyph: Record<'stairs', string>;
};

/** Fill colour per tile, keyed by the `Tile` enum. */
export const TILE_COLORS: Record<Tile, string> = {
  [Tile.Wall]: PALETTE.tiles.wall,
  [Tile.Floor]: PALETTE.tiles.floor,
  [Tile.Stairs]: PALETTE.tiles.stairs,
};

/** Single-character glyph per tile (the `Tile` enum already carries them). */
export const TILE_GLYPHS: Record<Tile, string> = {
  [Tile.Wall]: Tile.Wall,
  [Tile.Floor]: Tile.Floor,
  [Tile.Stairs]: Tile.Stairs,
};
