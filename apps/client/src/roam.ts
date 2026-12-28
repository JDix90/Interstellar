// Looking round a system without moving the ships in it: with the arrow keys,
// with the mouse against an edge of the screen, or with a finger. The view
// then stays where it was put until ships are flown by hand or asked for.

/** How near an edge the mouse has to be, in pixels, over open space and over what is laid out along the edges. */
export const EDGE_PX = 26;
export const EDGE_PX_COVERED = 5;
/** How long it has to stay there first, so that a mouse on its way out of the page moves nothing. */
export const EDGE_WAIT_MS = 180;

/** Which way a mouse at a point pushes the view, to the right and up the screen, from nothing at the inner side of the strip to 1 at the very edge. */
export function edgePush(x: number, y: number, width: number, height: number, strip = EDGE_PX): [right: number, up: number] {
  if (strip <= 0) return [0, 0];
  const into = (left: number) => Math.min(1, Math.max(0, (strip - left) / (strip * 0.6)));
  return [into(width - 1 - x) - into(x), into(y) - into(height - 1 - y)];
}

/** The arrow keys, and which way each moves the view. */
export const LOOK_KEYS: Record<string, [right: number, up: number]> = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
