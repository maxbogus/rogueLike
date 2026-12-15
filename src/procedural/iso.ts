/**
 * Pseudo-isometric (2:1 diamond) projection (T5.1). Pure maths — no Phaser,
 * fully testable in the node environment.
 */

export interface IsoPoint {
  x: number;
  y: number;
}

/**
 * Project a grid cell (x, y) to a 2:1 isometric screen point. Cell (0, 0) maps
 * to the origin; +x goes down-right and +y goes down-left.
 */
export function projectIso(x: number, y: number, tileSize: number): IsoPoint {
  const halfWidth = tileSize / 2;
  const quarterHeight = tileSize / 4;
  return {
    x: (x - y) * halfWidth,
    y: (x + y) * quarterHeight,
  };
}

/** The four corners of the diamond tile for cell (x, y), clockwise from the top. */
export function isoDiamond(x: number, y: number, tileSize: number): IsoPoint[] {
  const centre = projectIso(x, y, tileSize);
  const halfWidth = tileSize / 2;
  const quarterHeight = tileSize / 4;
  return [
    { x: centre.x, y: centre.y - quarterHeight },
    { x: centre.x + halfWidth, y: centre.y },
    { x: centre.x, y: centre.y + quarterHeight },
    { x: centre.x - halfWidth, y: centre.y },
  ];
}
