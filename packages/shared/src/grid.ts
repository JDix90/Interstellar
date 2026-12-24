/**
 * The map grid. Systems are stored in fractional grid coordinates (gx, gy):
 * gx runs west to east across lettered columns, gy runs north to south across
 * numbered rows. The 3D scene places them on the x/z plane.
 */
export const GRID = {
  cols: 24,
  rows: 24,
  /** World units per grid square. */
  cell: 10,
} as const;

/** Map scale: light-years across one grid square. */
export const LY_PER_SQUARE = 4000;

/** Radius of the galactic disc, in grid squares. */
export const GALAXY_RADIUS = 11;

const A = 'A'.charCodeAt(0);

export function columnLetter(col: number): string {
  return String.fromCharCode(A + col);
}

/** Label of the square containing a point, for example "K-12". */
export function gridLabel(gx: number, gy: number): string {
  const col = Math.min(GRID.cols - 1, Math.max(0, Math.floor(gx)));
  const row = Math.min(GRID.rows - 1, Math.max(0, Math.floor(gy)));
  return `${columnLetter(col)}-${row + 1}`;
}

/** Parses "K-12", "k12" or "K 12" into zero-based column and row. */
export function parseGridLabel(text: string): { col: number; row: number } | null {
  const m = /^\s*([a-z])\s*[-\s]?\s*(\d{1,2})\s*$/i.exec(text);
  if (!m) return null;
  const col = m[1]!.toUpperCase().charCodeAt(0) - A;
  const row = Number(m[2]) - 1;
  if (col < 0 || col >= GRID.cols || row < 0 || row >= GRID.rows) return null;
  return { col, row };
}

export function gridToWorld(gx: number, gy: number): { x: number; z: number } {
  return {
    x: (gx - GRID.cols / 2) * GRID.cell,
    z: (gy - GRID.rows / 2) * GRID.cell,
  };
}

export function worldToGrid(x: number, z: number): { gx: number; gy: number } {
  return {
    gx: x / GRID.cell + GRID.cols / 2,
    gy: z / GRID.cell + GRID.rows / 2,
  };
}

/** Spiral arm shape, shared so generated systems and the dust cloud line up. */
export const ARMS = { count: 4, twist: 4.2 } as const;

/** Angle of an arm's centre line at a normalised radius (0 centre, 1 rim). */
export function armAngle(arm: number, rNorm: number): number {
  return (arm / ARMS.count) * Math.PI * 2 + rNorm * ARMS.twist;
}
