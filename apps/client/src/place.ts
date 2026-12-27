/** A few words on the map: where they start, the height of their middle, and how wide they are. */
export interface Placed {
  x: number;
  y: number;
  width: number;
}

const LINE = 14;
const GAP = 6;

/**
 * How far down some words have to go to be clear of those already placed.
 * Whether they are clear is asked in just the way they are moved: the distance
 * between two heights can come out a hair under what was added, and asking for
 * that instead moved them to the same place for ever, which froze the page.
 */
export function clearBelow(placed: readonly Placed[], { x, y, width }: Placed): number {
  // From the top down, so that once clear of one they stay so.
  for (const other of [...placed].sort((a, b) => a.y - b.y)) {
    if (x > other.x + other.width + GAP || other.x > x + width + GAP) continue;
    if (y < other.y + LINE && other.y < y + LINE) y = other.y + LINE;
  }
  return y;
}
