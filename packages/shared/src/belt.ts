import type { Fit } from './fits.ts';
import type { SystemDetail } from './system.ts';

// A system's worlds stand on evenly spaced orbits round its suns, and the
// space ships fly in is centred on its main world, which keeps its place. So
// an asteroid belt, which goes round the suns, runs through that space as a
// band in the same place for everyone. Its rocks wear down ships that fly
// through it: the further they fly in it the more, whatever their speed. A
// ship at rest drifts along with the rocks and comes to no harm, and rocks
// alone never finish a ship off. Raiders and wardens know their way through.

/** How far from the suns the first world's orbit is, and how far apart orbits are, as they are drawn. */
export const ORBIT_START = 22;
export const ORBIT_STEP = 16;
/** How large one unit of a field is drawn. */
export const FIELD_SCALE = 0.5;
/** Half the width of a belt, in field units. */
export const BELT_HALF = 6;

/** Where a belt runs through a system's field: round a place, the suns, so far out. */
export interface Belt {
  x: number;
  y: number;
  radius: number;
}

/** Damage each kind of ship takes for every unit it flies through a belt. The plating of a bulwark or a flagship shrugs it off. */
export const ROCK_DAMAGE: Record<Fit, number> = { cutter: 0.4, runner: 0.75, lance: 0.75, bulwark: 0, tender: 0.5, flagship: 0 };
/** Slower than this a ship only drifts with the rocks. */
export const ROCK_SPEED = 1;

export function beltOf(detail: SystemDetail): Belt | null {
  if (detail.beltAfter === null) return null;
  const main = Math.max(0, detail.bodies.findIndex((body) => body.main));
  const angle = detail.bodies[main]!.phase * Math.PI * 2;
  const out = (ORBIT_START + main * ORBIT_STEP) / FIELD_SCALE;
  return { x: -Math.cos(angle) * out, y: -Math.sin(angle) * out, radius: (ORBIT_START + (detail.beltAfter + 0.5) * ORBIT_STEP) / FIELD_SCALE };
}

export const inBelt = (belt: Belt, at: { x: number; y: number }): boolean => Math.abs(Math.hypot(at.x - belt.x, at.y - belt.y) - belt.radius) <= BELT_HALF;
