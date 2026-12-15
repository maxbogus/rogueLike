import { describe, expect, it } from 'vitest';
import { isoDiamond, projectIso } from './iso';

describe('projectIso', () => {
  it('maps the origin cell to the origin point', () => {
    expect(projectIso(0, 0, 16)).toEqual({ x: 0, y: 0 });
  });

  it('projects +x down-right and +y down-left on a 2:1 grid', () => {
    expect(projectIso(1, 0, 16)).toEqual({ x: 8, y: 4 });
    expect(projectIso(0, 1, 16)).toEqual({ x: -8, y: 4 });
  });

  it('maps distinct grid cells to distinct screen points', () => {
    const seen = new Set<string>();
    for (let x = 0; x < 6; x++) {
      for (let y = 0; y < 6; y++) {
        const point = projectIso(x, y, 16);
        seen.add(`${point.x},${point.y}`);
      }
    }
    expect(seen.size).toBe(36);
  });
});

describe('isoDiamond', () => {
  it('returns four corners centred on the projected cell', () => {
    const corners = isoDiamond(2, 3, 16);
    expect(corners).toHaveLength(4);
    const centre = projectIso(2, 3, 16);
    const avgX = corners.reduce((sum, corner) => sum + corner.x, 0) / 4;
    const avgY = corners.reduce((sum, corner) => sum + corner.y, 0) / 4;
    expect(avgX).toBeCloseTo(centre.x);
    expect(avgY).toBeCloseTo(centre.y);
  });

  it('is twice as wide as it is tall (2:1 diamond)', () => {
    const corners = isoDiamond(0, 0, 16);
    const xs = corners.map((corner) => corner.x);
    const ys = corners.map((corner) => corner.y);
    expect(Math.max(...xs) - Math.min(...xs)).toBe(16);
    expect(Math.max(...ys) - Math.min(...ys)).toBe(8);
  });
});
