import { FITS, type Fit } from './fits.ts';

// Formations: the shape some ships of one pilot's keep when they are sent
// somewhere or told to form up. Which there are to choose from depends on how
// many ships there are. The places in one are handed out by what a ship is
// for: a Bulwark at the front, a Tender at the back. Sent at an enemy, ships
// fan out round it instead (see field.ts).

export type Formation = 'line' | 'column' | 'wedge' | 'shield' | 'circle';

export interface FormationInfo {
  name: string;
  text: string;
  /** The fewest ships it can be flown with. */
  least: number;
}

export const FORMATIONS: Record<Formation, FormationInfo> = {
  line: { name: 'Line', text: 'Side by side, so that every gun comes into range at once.', least: 2 },
  column: { name: 'Column', text: 'One behind another, toughest first, to slip between what guards a system.', least: 2 },
  wedge: { name: 'Wedge', text: 'An arrowhead, with the toughest ship at its point.', least: 3 },
  shield: { name: 'Shield', text: 'Two rows: the tough in front to take the fire, the fragile behind them.', least: 4 },
  circle: { name: 'Circle', text: 'A ring, guarded from every side, with any Tenders inside it.', least: 5 },
};

export const FORMATION_IDS = Object.keys(FORMATIONS) as Formation[];
export const isFormation = (value: unknown): value is Formation => typeof value === 'string' && Object.hasOwn(FORMATIONS, value);

/** The formations that this many ships can fly. */
export const formationsFor = (count: number): Formation[] => FORMATION_IDS.filter((id) => FORMATIONS[id].least <= count);

/** The formation some ships fly when asked for one: that, or if they are too few for it, the nearest thing to it. */
export const formationOf = (wanted: Formation, count: number): Formation => (FORMATIONS[wanted].least <= count ? wanted : count >= FORMATIONS.wedge.least ? 'wedge' : 'line');

/** How far apart ships in formation are, at least: room enough that a heavy shot aimed at one misses the next. */
export const SPACING = 7;

/** A place in a formation: how far ahead of its middle, and how far to the right of it. */
export interface Place {
  ahead: number;
  side: number;
}

/** A row of places side by side, middle ones first. */
const row = (count: number, ahead: number): Place[] =>
  Array.from({ length: count }, (_, i) => ({ ahead, side: (i - (count - 1) / 2) * SPACING })).sort((a, b) => Math.abs(a.side) - Math.abs(b.side) || a.side - b.side);

/** The places in a formation of so many ships, those most exposed first, round a middle at 0, 0. */
export function placesIn(wanted: Formation, count: number, inside = 0): Place[] {
  const formation = formationOf(wanted, count);
  let places: Place[];
  if (count <= 1) return Array.from({ length: count }, () => ({ ahead: 0, side: 0 }));
  if (formation === 'line') places = row(count, 0);
  else if (formation === 'column') places = Array.from({ length: count }, (_, i) => ({ ahead: -i * SPACING, side: 0 }));
  else if (formation === 'wedge') {
    places = Array.from({ length: count }, (_, i) => {
      const back = Math.ceil(i / 2);
      return { ahead: -back * SPACING * 0.75, side: (i % 2 === 1 ? -1 : 1) * back * SPACING * 0.75 };
    });
  } else if (formation === 'shield') {
    const front = Math.ceil(count / 2);
    places = [...row(front, SPACING / 2), ...row(count - front, -SPACING / 2)];
  } else {
    // Up to two go inside, if there are ships to put there, and leave a ring of at least four round them.
    const within = Math.min(inside, 2, count - 4);
    const round = count - within;
    const radius = Math.max(SPACING / (2 * Math.sin(Math.PI / round)), within > 1 ? SPACING * 1.5 : within > 0 ? SPACING : 0);
    const ring = Array.from({ length: round }, (_, i) => ({ ahead: Math.cos((i / round) * Math.PI * 2) * radius, side: Math.sin((i / round) * Math.PI * 2) * radius }));
    return [...ring.sort((a, b) => b.ahead - a.ahead), ...row(within, 0)];
  }
  const middle = places.reduce((sum, { ahead }) => sum + ahead, 0) / count;
  return places.map(({ ahead, side }) => ({ ahead: ahead - middle, side }));
}

/** Where a ship belongs, from 0 at the front: by the hull it can put between the enemy and the rest, and a Tender last. */
const rank = (fit: Fit): number => (fit === 'tender' ? 1000 : 500 - FITS[fit].hull);

/**
 * Gives each of some ships its place in a formation that faces `facing`, in
 * radians, as an offset from its middle, by ship. The toughest go in front,
 * and of those alike each place goes to whichever is nearest to it, so that
 * they cross each other's paths as little as can be.
 */
export function formUp<T extends { x: number; y: number; fit: Fit }>(ships: readonly T[], wanted: Formation, facing: number): Map<T, { x: number; y: number }> {
  const [cos, sin] = [Math.cos(facing), Math.sin(facing)];
  const places = placesIn(wanted, ships.length, ships.filter((ship) => ship.fit === 'tender').length).map(({ ahead, side }) => ({ x: ahead * cos - side * sin, y: ahead * sin + side * cos }));
  // How far a ship is from a place, once the whole group has been moved over the middle.
  const mean = { x: ships.reduce((sum, ship) => sum + ship.x, 0) / (ships.length || 1), y: ships.reduce((sum, ship) => sum + ship.y, 0) / (ships.length || 1) };
  const off = (ship: T, place: { x: number; y: number }) => Math.hypot(ship.x - mean.x - place.x, ship.y - mean.y - place.y);
  const left = [...ships].sort((a, b) => rank(a.fit) - rank(b.fit));
  const taken = new Map<T, { x: number; y: number }>();
  for (const place of places) {
    const next = left.filter((ship) => rank(ship.fit) === rank(left[0]!.fit)).reduce((best, ship) => (off(ship, place) < off(best, place) ? ship : best));
    left.splice(left.indexOf(next), 1);
    taken.set(next, place);
  }
  return taken;
}
