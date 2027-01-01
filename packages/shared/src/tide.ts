import { paced } from './game.ts';
import type { Hidden } from './lamps.ts';
import { FIERCE_BREAKERS } from './story.ts';
import { findRoute, travelHoursFrom, type RouteGraph } from './route.ts';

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
//
// On its way it also takes a few of the worlds that nobody holds: see
// planOverrun. That costs no pilot anything, and nobody has to stop it.
//
// As a rule it keeps time by play: see PLAY_RHYTHM. Nobody who is new meets a
// whole Tide first: see `from` in Strike.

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
/** How much slower the Tide runs than the quick one above where it goes by the clock: about a day of calm, nine hours' warning and four hours to gather. */
export const SLOW_TIDE_PACE = 360;

/** When the Tide comes, and how long each part of it takes, in ms: see the times above. */
export interface TideRhythm {
  calm: number;
  warning: number;
  spread: number;
  gather: number;
  /** Whether its time passes only while somebody plays. */
  byPlay?: boolean;
  /** The most of one pilot's systems it strikes at once, if there is such a limit besides STRIKE_SHARE. */
  most?: number;
}

/** One that goes by the clock, so many times slower than the quick one. */
export const rhythmOf = (pace: number): TideRhythm => ({ calm: paced(CALM_MS, pace), warning: paced(WARNING_MS, pace), spread: paced(SPREAD_MS, pace), gather: paced(GATHER_MS, pace) });

const MINUTE_MS = 60_000;
/**
 * How it usually comes: after about three hours of somebody playing, however
 * many evenings those take, with time to get ready and few enough places
 * struck that a pilot can fly from one fight to the next.
 */
export const PLAY_RHYTHM: TideRhythm = { calm: 160 * MINUTE_MS, warning: 20 * MINUTE_MS, spread: 8 * MINUTE_MS, gather: 3 * MINUTE_MS, byPlay: true, most: 3 };
/** Where it keeps time by play: how long after anybody last did anything its clock stands still. */
export const TIDE_IDLE_MS = 10 * MINUTE_MS;
/** The least time breakers that had gathered still take to come in once somebody is back. */
export const TIDE_GRACE_MS = MINUTE_MS;
/** A pilot who is not there at the tremor is struck no more often than this. */
export const AWAY_TIDE_MS = 24 * 60 * MINUTE_MS;

// The first ripple: one breaker that comes by itself for somebody who has only
// just begun, so that they learn what the Tide is while it is still small. It
// cannot take a system. It takes one thing that was built there, if it can.
/** How many systems a pilot holds when it comes for them, at the least and at the most. */
export const RIPPLE_SYSTEMS = [2, 4] as const;
/** How long after they hold that many. */
export const RIPPLE_AFTER_MS = 10 * MINUTE_MS;
export const RIPPLE_WARNING_MS = 3 * MINUTE_MS;
export const RIPPLE_GATHER_MS = 75_000;
/** It keeps this far away from the tremor of a whole Tide. */
export const RIPPLE_CLEAR_MS = 15 * MINUTE_MS;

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
/** What an ally whose ships helped hold a system earns, as a share of what its holder does, rounded up. Whoever saves a free world earns as much. */
export const HELPER_RENOWN = 0.5;

// The free worlds in its way. They go dark one after another, before it gets
// to what pilots hold, and are wild from then on, until somebody takes them.
/** The most of them one Tide takes. */
export const MOST_OVERRUN = 4;
/** How much of the map can be wild before it takes no more of them. */
export const WILD_SHARE = 0.05;
/** How long after the tremor it gets to the first of them, at the soonest, as a share of the time until it gets to a pilot's. */
const FIRST_OVERRUN = 0.25;
/** How many breakers it takes: more for a well-known one. */
export const breakersForWorld = (tier: number, fierce = false, strength = 1): number => Math.max(1, Math.min(MAX_BREAKERS, Math.round((tier <= 2 ? 3 : 2) * (fierce ? FIERCE_BREAKERS : 1) * strength)));

/** How a finished Tide came out. */
export interface TideResult {
  n: number;
  /** The player who earned the most Renown during it, or null if nobody earned any. */
  winner: string | null;
  renown: number;
  /** How many systems held against it, and how many fell. */
  held: number;
  fell: number;
  /** How many worlds that nobody held it took on its way, if any. */
  dark?: number;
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
  /** Where it comes from, if it is a pilot's first ripple and no part of a Tide. */
  from?: string;
}

/** The Tide now coming or under way. All of it is public. */
/** A number that stands at the foot of the Tide's panel, with nothing to say what it is of. It starts at this. */
export const EXPECTED = 3114;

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
  /** The free worlds it takes on its way there, the first first. Nothing of anybody's is at stake, but whoever destroys the breakers before they come in has saved one. */
  overrun?: Strike[];
  /** The worlds that hide from it, and have not lit their lamps again: see lamps.ts. */
  hidden?: Hidden[];
  last: TideResult | null;
  /** How many are still to come: see EXPECTED. It goes down when a Tide is over, by one for each ship it destroyed and each system it took. */
  count?: number;
  /** Since when its clock has stood still, if nobody is playing: see `tideTime`. */
  still?: number;
  /** Whether it keeps time by play: see PLAY_RHYTHM. */
  byPlay?: true;
  // Only the server has what follows.
  /** How many it has this time, until it is over. */
  taken?: number;
  /** Where it is going to come from, once an observatory has seen it, and who has been told. */
  foreseen?: { origin: string; told: string[] };
  /** When it last came for each pilot. */
  met?: Record<string, number>;
  /** Who has been asked to leave each world that hides, and once it has gone by, which of them had. */
  asked?: Record<string, string[]>;
  /** When the first ripple is due for each pilot who waits for one. */
  ripples?: Record<string, number>;
}

/** What time it is for the Tide, whose clock may be standing still. */
export const tideTime = (tide: Pick<Tide, 'still'> | null, now: number): number => Math.min(now, tide?.still ?? now);

/** The most systems the next Tide can strike of a pilot who holds so many. */
export const mostStruck = (held: number, most = Infinity): number => Math.min(most, Math.ceil(held * STRIKE_SHARE));

export type TidePhase = 'calm' | 'tremor' | 'striking';

export const tidePhase = (tide: Pick<Tide, 'tremorAt' | 'startAt'>, now: number): TidePhase => (now < tide.tremorAt ? 'calm' : now < tide.startAt ? 'tremor' : 'striking');

/** The strike on a system that is still to be settled, if there is one. */
export const strikeOn = (tide: Pick<Tide, 'strikes'> | null, system: string): Strike | null => tide?.strikes.find((strike) => strike.system === system && strike.outcome === null) ?? null;

/** The same for a free world in its way. */
export const overrunOn = (tide: Pick<Tide, 'overrun'> | null, system: string): Strike | null => tide?.overrun?.find((strike) => strike.system === system && strike.outcome === null) ?? null;

/** Whatever of the Tide is on its way to a system, or there. */
export const comingTo = (tide: Pick<Tide, 'strikes' | 'overrun'> | null, system: string): Strike | null => strikeOn(tide, system) ?? overrunOn(tide, system);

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
 * `towards` narrows down whose systems it is drawn to, if they hold any.
 */
export function planTide(graph: RouteGraph, holdings: ReadonlyMap<string, string>, startAt: number, { spread, gather, most }: TideRhythm, random: () => number, called?: string, towards?: string): { origin: string; strikes: Strike[] } | null {
  const pick = <T>(items: readonly T[]): T => items[Math.min(items.length - 1, Math.floor(random() * items.length))]!;
  const held = [...holdings.keys()].filter((system) => graph.index.has(system)).sort();
  if (held.length === 0) return null;
  const theirs = towards === undefined ? [] : held.filter((system) => holdings.get(system) === towards);
  const drawn = called !== undefined && held.includes(called) ? called : pick(theirs.length > 0 ? theirs : held);
  const origin = called ?? pick(tideRegion(graph, drawn)).system;
  const region = tideRegion(graph, origin);
  // The nearest few to the origin may leave out the one that drew it here.
  if (!region.some((place) => place.system === drawn)) region.push({ system: drawn, hours: travelHoursFrom(graph, origin)![graph.index.get(drawn)!]! });

  const count = new Map<string, number>();
  for (const owner of holdings.values()) count.set(owner, (count.get(owner) ?? 0) + 1);
  const struck = new Map<string, number>();
  const targets = region.filter(({ system }) => {
    const owner = holdings.get(system);
    if (owner === undefined || (struck.get(owner) ?? 0) >= mostStruck(count.get(owner)!, most)) return false;
    struck.set(owner, (struck.get(owner) ?? 0) + 1);
    return true;
  });
  const [first, last] = [targets[0]!.hours, targets.at(-1)!.hours];
  return {
    origin,
    strikes: targets.map(({ system, hours }) => {
      const gathersAt = startAt + (last > first ? Math.round(((hours - first) / (last - first)) * spread) : 0);
      return { system, gathersAt, landsAt: gathersAt + gather, breakers: null, outcome: null };
    }),
  };
}

/**
 * Which free worlds a Tide takes on its way to what it strikes, and when: some
 * of those along the lanes it comes by, as it gets to each of them, and if
 * there are too few the nearest to where it gathers. `may` says which it can
 * have, and `room` how many at the most.
 */
export function planOverrun(graph: RouteGraph, { origin, strikes }: { origin: string; strikes: readonly Strike[] }, from: number, gather: number, room: number, may: (system: string) => boolean): Strike[] {
  const hours = travelHoursFrom(graph, origin);
  const count = Math.min(room, MOST_OVERRUN, strikes.length + 1);
  if (!hours || strikes.length === 0 || count <= 0) return [];
  const away = (system: string) => hours[graph.index.get(system)!]!;
  const struck = new Set(strikes.map(({ system }) => system));
  const reached = new Map<string, number>();
  for (const { system, gathersAt } of strikes) {
    for (const { path } of findRoute(graph, origin, system)?.legs ?? []) {
      for (const on of path) {
        if (struck.has(on) || !may(on)) continue;
        const at = from + (away(on) / away(system)) * (gathersAt - from);
        reached.set(on, Math.min(at, reached.get(on) ?? Infinity));
      }
    }
  }
  const along = [...reached].sort(([a, x], [b, y]) => x - y || a.localeCompare(b));
  // Of more than enough, some from all along the way.
  const taken = along.filter((_, i) => along.length <= count || Math.floor(((i + 1) * count) / along.length) > Math.floor((i * count) / along.length));
  const first = Math.min(...strikes.map(({ gathersAt }) => gathersAt));
  const last = strikes.reduce((a, b) => (away(b.system) > away(a.system) ? b : a));
  const far = away(last.system);
  for (const { system, hours: off } of tideRegion(graph, origin)) {
    if (taken.length >= count) break;
    if (reached.has(system) || struck.has(system) || !may(system)) continue;
    taken.push([system, from + (far > 0 ? Math.min(1, off / far) : 0) * (last.gathersAt - from)]);
  }
  taken.sort(([a, x], [b, y]) => x - y || a.localeCompare(b));
  // The last of them has fallen by the time it gets to the first of what pilots hold, and if there is time for it each has before it gets to the next.
  const soonest = from + (first - from) * FIRST_OVERRUN;
  const latest = Math.max(soonest, first - gather);
  const apart = Math.min(gather, (latest - soonest) / Math.max(1, taken.length - 1));
  let due = soonest;
  return taken.map(([system, at], i) => {
    const gathersAt = Math.round(Math.min(Math.max(at, due), latest - (taken.length - 1 - i) * apart));
    due = gathersAt + apart;
    return { system, gathersAt, landsAt: Math.min(gathersAt + gather, first), breakers: null, outcome: null };
  });
}
