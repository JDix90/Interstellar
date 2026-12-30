import { paced } from './game.ts';
import { FIERCE_BREAKERS } from './story.ts';
import { travelHoursFrom, type RouteGraph } from './route.ts';

// The Tide: something that comes, again and again, for what pilots have built.
// It gathers somewhere near a system one of them holds. A tremor gives its
// origin away well ahead, and names every system it will strike: never more
// than a third of what any one pilot holds, so there is always time to choose
// what to defend and always something left. As it reaches each of them its
// breakers (see breakers.ts) gather in the outskirts, and then they come in.
//
// A system that is held stays as it was, and earns its holder Renown. One that
// falls is free again, and wild (see wild.ts). Then comes a calm, and another
// Tide.

/** From the end of one Tide to the tremor before the next. */
export const CALM_MS = 240_000;
/** From the tremor to the first strike. */
export const WARNING_MS = 90_000;
/** From when breakers gather at the first system to when they do at the last. */
export const SPREAD_MS = 120_000;
/** How long breakers gather at a system before they come in. */
export const GATHER_MS = 40_000;
/** With someone there to fly, how long a fight may go on once they have come in before it is settled without them. In real time, whatever the pace. */
export const LANDFALL_LIMIT_MS = 60_000;
/** How much slower the Tide runs than the quick one above, unless it is asked to be fast: about a day of calm, nine hours' warning and four hours to gather. */
export const SLOW_TIDE_PACE = 360;

/** What share of the map lies within reach of a Tide. */
const REGION_SHARE = 0.05;
/** The most of a pilot's systems one Tide strikes, as a share of them, rounded up. */
export const STRIKE_SHARE = 1 / 3;
/** The most breakers that come for one system. */
export const MAX_BREAKERS = 6;
/** How many breakers come for a system, by how many its holder has: one fewer, but never none, if they wield the Anchor. `fierce` is for the season after one that left the Heart be, and `strength` what an admin has set. */
export const breakersFor = (systemsHeld: number, anchored = false, fierce = false, strength = 1): number =>
  Math.max(1, Math.ceil(Math.min(MAX_BREAKERS, 1 + Math.floor(systemsHeld / 3)) * (fierce ? FIERCE_BREAKERS : 1) * strength) - Number(anchored));

/** Renown for holding a system of each tier against the Tide. */
export const RENOWN_BY_TIER = [0, 8, 4, 2, 1];
/** What an ally whose ships helped hold a system earns, as a share of what its holder does, rounded up. */
export const HELPER_RENOWN = 0.5;

/** How a finished Tide came out. */
export interface TideResult {
  n: number;
  /** The player who earned the most Renown during it, or null if nobody earned any. */
  winner: string | null;
  renown: number;
  /** How many systems held against it, and how many fell. */
  held: number;
  fell: number;
}

/** One system the Tide strikes. */
export interface Strike {
  system: string;
  /** Server time breakers gather in its outskirts, and when they come in. */
  gathersAt: number;
  landsAt: number;
  /** How many breakers are left. Null until they gather. */
  breakers: number | null;
  /** How it came out: 'passed' if there was nobody there to strike. Null until it is over. */
  outcome: 'held' | 'fell' | 'passed' | null;
}

/** The Tide now coming or under way. All of it is public. */
export interface Tide {
  /** How many breakers come, as a share of the usual, if an admin has changed that. */
  strength?: number;
  /** Counts from 1. */
  n: number;
  /** Where it comes from. Null until the tremor. */
  origin: string | null;
  /** Server time the origin and the strikes are made known. */
  tremorAt: number;
  /** Server time of the first strike. */
  startAt: number;
  /** The systems it strikes, the first first. Empty until the tremor. */
  strikes: Strike[];
  last: TideResult | null;
  /** Where it is going to come from, once an observatory has seen it, and who has been told. Only the server has this. */
  foreseen?: { origin: string; told: string[] };
}

export type TidePhase = 'calm' | 'tremor' | 'striking';

export const tidePhase = (tide: Pick<Tide, 'tremorAt' | 'startAt'>, now: number): TidePhase => (now < tide.tremorAt ? 'calm' : now < tide.startAt ? 'tremor' : 'striking');

/** The strike on a system that is still to be settled, if there is one. */
export const strikeOn = (tide: Pick<Tide, 'strikes'> | null, system: string): Strike | null => tide?.strikes.find((strike) => strike.system === system && strike.outcome === null) ?? null;

/** The systems within reach of a Tide that comes from `origin`, the nearest first: itself, then by travel time. */
export function tideRegion(graph: RouteGraph, origin: string): { system: string; hours: number }[] {
  const hours = travelHoursFrom(graph, origin);
  if (!hours) return [];
  return graph.ids
    .map((system, i) => ({ system, hours: hours[i]! }))
    .filter((place) => Number.isFinite(place.hours))
    .sort((a, b) => a.hours - b.hours || a.system.localeCompare(b.system))
    .slice(0, Math.max(3, Math.ceil(graph.ids.length * REGION_SHARE)));
}

/**
 * Where a Tide comes from and what it strikes, given who holds what. It is
 * drawn to a held system picked at random, so the more a pilot holds the
 * likelier it comes for them, and starts somewhere near it. Null if nobody
 * holds anything. If it is `called` to a system it comes from there, and strikes it first.
 */
export function planTide(graph: RouteGraph, holdings: ReadonlyMap<string, string>, startAt: number, pace: number, random: () => number, called?: string): { origin: string; strikes: Strike[] } | null {
  const pick = <T>(items: readonly T[]): T => items[Math.min(items.length - 1, Math.floor(random() * items.length))]!;
  const held = [...holdings.keys()].filter((system) => graph.index.has(system)).sort();
  if (held.length === 0) return null;
  const drawn = called !== undefined && held.includes(called) ? called : pick(held);
  const origin = called ?? pick(tideRegion(graph, drawn)).system;
  const region = tideRegion(graph, origin);
  // The nearest few to the origin may leave out the one that drew it here.
  if (!region.some((place) => place.system === drawn)) region.push({ system: drawn, hours: travelHoursFrom(graph, origin)![graph.index.get(drawn)!]! });

  const count = new Map<string, number>();
  for (const owner of holdings.values()) count.set(owner, (count.get(owner) ?? 0) + 1);
  const struck = new Map<string, number>();
  const targets = region.filter(({ system }) => {
    const owner = holdings.get(system);
    if (owner === undefined || (struck.get(owner) ?? 0) >= Math.ceil(count.get(owner)! * STRIKE_SHARE)) return false;
    struck.set(owner, (struck.get(owner) ?? 0) + 1);
    return true;
  });
  const [first, last] = [targets[0]!.hours, targets.at(-1)!.hours];
  return {
    origin,
    strikes: targets.map(({ system, hours }) => {
      const gathersAt = startAt + (last > first ? Math.round(((hours - first) / (last - first)) * paced(SPREAD_MS, pace)) : 0);
      return { system, gathersAt, landsAt: gathersAt + paced(GATHER_MS, pace), breakers: null, outcome: null };
    }),
  };
}
