import type { Region } from './schema.ts';

/** Even-odd test for a point against a closed polygon of [x, y] pairs. */
export function pointInPolygon(x: number, y: number, polygon: readonly (readonly [number, number])[]): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [xi, yi] = polygon[i]!;
    const [xj, yj] = polygon[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/**
 * Region containing a grid point. Regions are nested and listed innermost
 * first, so the first outline that contains the point wins. Null outside all.
 */
export function regionAt(regions: readonly Region[], gx: number, gy: number): Region | null {
  for (const region of regions) {
    if (pointInPolygon(gx, gy, region.outline)) return region;
  }
  return null;
}
