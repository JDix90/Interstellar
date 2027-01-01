import { createRng, hashString } from './rng.ts';
import { findRoute, travelHoursFrom, type RouteGraph } from './route.ts';
import { tideRegion, type Strike } from './tide.ts';

// The peoples who know what to do when the Tide is about. They put out every
// lamp they have, sit still, and it goes by. It only ever takes those who leave
// theirs lit, or who have a visitor: a ship is a light too.
//
// Nothing in the game says any of this. Pilots can work it out from who is
// still there afterwards, and from what somebody says to them in the dark.

/** How many peoples know it. The same ones always do. */
export const HIDES_SHARE = 0.4;
const rngFor = (what: string, seed: number, system: string) => createRng((hashString(`${what}|${system}`) ^ seed) >>> 0);
export const hides = (seed: number, system: string): boolean => rngFor('lamps', seed, system).next() < HIDES_SHARE;

/** What those who were asked to go, and did, have earned with whoever asked them. */
export const LEFT_TRUST = 3;

/** A world that hides from the Tide now out. All of it is public, and by the Tide's own clock. */
export interface Hidden {
  system: string;
  /** When its lamps go out, when the Tide goes by, and when they are lit again. */
  outAt: number;
  passesAt: number;
  litAt: number;
  /** Null while its lamps are still lit, then 'out', then 'past' once it has gone by, or 'seen' if it saw a light there and turned. */
  state: 'out' | 'past' | 'seen' | null;
}

/** By when the last of the lamps are out, as a share of the time until it gets to a pilot's. */
const OUT_BY = 0.5;
/** How long they have been out at the least before it comes by, as the same. */
const WAIT = 0.25;

/**
 * Which worlds hide from a Tide that comes from `origin`, the nearest first:
 * those around there, and along the lanes it comes by. `may` says which of them
 * there are. It goes by each as it would get to it, and none of them before it
 * has had time to put its lamps out.
 */
export function planHidden(graph: RouteGraph, { origin, strikes }: { origin: string; strikes: readonly Strike[] }, from: number, gather: number, may: (system: string) => boolean): Hidden[] {
  const hours = travelHoursFrom(graph, origin);
  if (!hours || strikes.length === 0) return [];
  const away = (system: string) => hours[graph.index.get(system)!]!;
  const struck = new Set(strikes.map(({ system }) => system));
  const first = Math.min(...strikes.map(({ gathersAt }) => gathersAt));
  const reached = new Map<string, number>();
  const reach = (system: string, at: number) => {
    if (!struck.has(system) && may(system)) reached.set(system, Math.min(at, reached.get(system) ?? Infinity));
  };
  for (const { system, gathersAt } of strikes) {
    for (const { path } of findRoute(graph, origin, system)?.legs ?? []) for (const on of path) reach(on, from + (away(on) / Math.max(1e-9, away(system))) * (gathersAt - from));
  }
  const last = strikes.reduce((a, b) => (away(b.system) > away(a.system) ? b : a));
  const far = away(last.system);
  for (const { system, hours: off } of tideRegion(graph, origin)) reach(system, from + (far > 0 ? Math.min(1, off / far) : 0) * (last.gathersAt - from));
  const order = [...reached.keys()].sort((a, b) => away(a) - away(b) || a.localeCompare(b));
  return order.map((system, i) => {
    const outAt = Math.round(from + ((first - from) * OUT_BY * (i + 1)) / order.length);
    const passesAt = Math.round(Math.max(reached.get(system)!, outAt + (first - from) * WAIT));
    return { system, outAt, passesAt, litAt: passesAt + gather, state: null };
  });
}

/** The world that hides at a system, once its lamps are out. */
export const hiddenAt = (tide: { hidden?: readonly Hidden[] } | null, system: string): Hidden | null => tide?.hidden?.find((world) => world.system === system && world.state !== null) ?? null;

/** What somebody says from the ground to whoever is over a dark world. They have to go: that much is always plain. */
const PLEAS: readonly string[] = [
  '“We can see you from down here. So can it. Please go.”',
  '“We are sitting in the dark with the children. You are the only light in the sky. Please.”',
  '“Put your lights out. If you cannot, take them somewhere else.”',
  '“There is nobody here. Say so, if it asks. Then go, and take your lights with you.”',
  '“Whoever you are, we are not angry. But you are shining. Go.”',
];
/** The same, from those who would sooner shoot. */
const GRUDGES: readonly string[] = [
  '“We have nothing to say to you but this. It can see you. Go away.”',
  '“You, of all people, with your lights on. Hate us from somewhere else tonight.”',
];
export const darkPlea = (seed: number, system: string, n: number, enemy = false): string => rngFor(`plea ${n}`, seed, system).pick(enemy ? GRUDGES : PLEAS);

/** What a Cutter sees of a city that has put its lamps out. */
const TABLES: readonly string[] = [
  'The streets are empty. Every lamp was put out by hand, and breakfast is on the tables.',
  'There is washing on the lines and nobody in the streets. All the doors are shut. None of them is locked.',
  'A city, and nothing in it moves. Somewhere under the square a child is being told to be quiet.',
  'One window had a light in it. As the Cutter came over, a hand put it out.',
  'Everything has been left where it was: a ladder, a cup, a game half played. They went down the stairs in no hurry. They have done this before.',
];
export const darkCity = (seed: number, system: string): string => rngFor('tables', seed, system).pick(TABLES);
