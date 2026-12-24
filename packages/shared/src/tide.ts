import { paced } from './game.ts';
import { travelHoursFrom, type RouteGraph } from './route.ts';

// The Tide: a wave that sweeps the whole galaxy, again and again. It rises at
// a system nobody can predict and spreads outwards along the routes ships fly.
// Each system it reaches is swallowed: whoever holds it banks Renown for it,
// for good, and the system is reborn free, with no holder and no defences.
// Then comes a calm, a tremor that gives the next origin away, and the next Tide.
// Nothing is ever wiped: empires move, and what the Tide takes is kept as Renown.

/** How long a Tide takes to cross the galaxy, from its origin to the system furthest from it. */
export const TIDE_MS = 288_000;
/** From the end of one Tide to the start of the next. */
export const CALM_MS = 72_000;
/** How long before a Tide starts its origin is made known. The tremor is the last part of the calm. */
export const TREMOR_MS = 24_000;
/** Renown banked when a supplied system of each tier is swallowed. A dark system banks nothing. */
export const RENOWN_BY_TIER = [0, 8, 4, 2, 1];

/** How a finished Tide came out. */
export interface TideResult {
  n: number;
  /** The player who banked the most Renown during it, or null if nobody banked any. */
  winner: string | null;
  renown: number;
}

/** The Tide now rising or under way. All of it is public. */
export interface Tide {
  /** Counts from 1. */
  n: number;
  /** Where it starts. Null until the tremor. */
  origin: string | null;
  /** Server time the origin is made known. */
  tremorAt: number;
  /** Server time it starts to spread. */
  startAt: number;
  last: TideResult | null;
}

export type TidePhase = 'calm' | 'tremor' | 'sweeping';

export function tidePhase(tide: Pick<Tide, 'tremorAt' | 'startAt'>, now: number): TidePhase {
  return now < tide.tremorAt ? 'calm' : now < tide.startAt ? 'tremor' : 'sweeping';
}

/**
 * When a Tide reaches each system, in the route graph's order. It spreads in
 * proportion to travel time from its origin, at whatever speed makes the
 * furthest system the last, TIDE_MS after it starts.
 */
export function tideSweep(graph: RouteGraph, origin: string, startAt: number, pace: number): Float64Array {
  const hours = travelHoursFrom(graph, origin) ?? new Float64Array(graph.ids.length);
  const furthest = hours.reduce((max, h) => (Number.isFinite(h) && h > max ? h : max), 0);
  const whole = paced(TIDE_MS, pace);
  return hours.map((h) => startAt + (furthest > 0 && Number.isFinite(h) ? (h / furthest) * whole : furthest > 0 ? whole : 0));
}
