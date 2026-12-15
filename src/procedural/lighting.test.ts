import { describe, expect, it } from 'vitest';
import { visibleCells } from '../domain/map/fog';
import { DungeonGenerator } from './DungeonGenerator';
import { computeLighting } from './lighting';

describe('computeLighting', () => {
  const map = DungeonGenerator.generate(7, 1);
  const origin = map.start;
  const radius = 6;

  it('lights the origin at full brightness', () => {
    const light = computeLighting(map, origin, radius);
    expect(light.get(`${origin.x},${origin.y}`)).toBe(1);
  });

  it('lights exactly the fog-visible cells (reuses the raycast)', () => {
    const light = computeLighting(map, origin, radius);
    const visible = visibleCells(map, origin, radius);
    expect(new Set(light.keys())).toEqual(new Set(visible));
  });

  it('falls off with distance and stays within [0, 1]', () => {
    const light = computeLighting(map, origin, radius);
    for (const value of light.values()) {
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThanOrEqual(1);
    }
    const other = [...light.keys()].find((key) => key !== `${origin.x},${origin.y}`);
    if (other) {
      expect(light.get(other)).toBeLessThan(1);
    }
  });

  it('lights only the origin when the radius is non-positive', () => {
    const light = computeLighting(map, origin, 0);
    expect(light.size).toBe(1);
    expect(light.get(`${origin.x},${origin.y}`)).toBe(1);
  });
});
