import type { Journey, Order, Ship } from './game.ts';

// Pirates: a pilot whose last system falls can start again somewhere else, or
// take over a raider den near their old empire. The den is their home. It
// mends and builds their ships and its raiders answer to them, but it earns
// nothing: they live by what they rob, find and strip.
//
// Raiders leave a pirate alone until fired on. Nobody else deals with one:
// no people are their allies, nor any pilot. They hold no systems, until they
// choose one to settle at and take it as anyone would. Then they are a pirate
// no more.
//
// Where a den is stays secret until a ship of somebody else's docks at its
// system. Until then nobody is told of ships there, or of the last hop on the
// way to it. Each robbery adds to a bounty, for whoever destroys the den.

/** What everyone knows of a pirate. */
export interface Pirate {
  /** Everything they have robbed since they turned, in units. */
  plunder: number;
  /** Credits for whoever destroys their den. */
  bounty: number;
}

/** What a pirate alone knows of their own affairs. */
export interface Hideout {
  /** The system their den is in, or null if it has been destroyed. */
  den: string | null;
  /** The system they mean to settle at, if they have chosen one. */
  settling: string | null;
  /** The freighter their raiders are lying in wait for, if any. */
  prey: string | null;
  /** When their raiders can be sent out again. */
  readyAt: number;
}

/** What a player is told that others are not. */
export interface Piracy {
  /** Set while they have lost everything and have not yet chosen how to go on: dens they can take over, the nearest first, and the system they can start again from. */
  offer: { dens: string[]; start: string | null } | null;
  mine: Hideout | null;
  /** The dens of pirates that this player's ships have found. */
  known: { system: string; owner: string }[];
}

export const NO_PIRACY: Piracy = { offer: null, mine: null, known: [] };

/** The most ships a pirate can have. */
export const PIRATE_FLEET = 8;
/** How many dens someone who has lost everything can choose between. */
export const DENS_OFFERED = 3;
/** How long a den takes to build a ship. */
export const DEN_BUILD_MS = 20_000;
/** How long a den's raiders need after a raid before they can be sent out again. */
export const SORTIE_MS = 120_000;
/** How many hops from its den a pirate's raiders go. */
export const SORTIE_HOPS = 2;
/** What each unit robbed adds to the bounty on a pirate, and the most that comes to. */
export const BOUNTY_SHARE = 0.5;
export const BOUNTY_CAP = 600;

export const bountyAfter = (bounty: number, units: number): number => Math.min(BOUNTY_CAP, bounty + Math.round(units * BOUNTY_SHARE));

/**
 * What someone who has not found a pirate's den sees of one of their ships at
 * a given time, or null while it is out of sight: at the den, or between it
 * and the next system on its way.
 */
export function shipSeenFromAfar(ship: Ship, den: string, now: number): Ship | null {
  const { journey } = ship;
  // Nor does a patrol give it away.
  const order: Order = ship.order.kind === 'patrol' && ship.order.between.includes(den) ? { kind: 'guard' } : ship.order;
  if (!journey) return ship.at === den ? null : order === ship.order ? ship : { ...ship, order };
  const { stops } = journey;
  // One that turned round on its way still has where it last docked with it.
  if (stops.every(({ id }) => id !== den)) return order === ship.order && ship.at !== den ? ship : { ...ship, order, at: ship.at === den ? stops[0]!.id : ship.at };
  // The stretch it is on now that does not touch the den.
  const passed = stops.filter((stop) => stop.at <= now).length - 1;
  const before = stops.slice(0, passed + 1).map(({ id }) => id).lastIndexOf(den);
  const after = stops.findIndex(({ id }, i) => i > passed && id === den);
  const seen = stops.slice(before + 1, after < 0 ? undefined : after);
  if (seen.length < 2 || now < seen[0]!.at || now >= seen.at(-1)!.at) return null;
  const { passed: _, ...rest }: Journey = journey;
  return { ...ship, at: seen[0]!.id, journey: { ...rest, stops: seen }, order, claim: null };
}

/** The systems within some hops of one, itself included. `next` gives those one hop away. */
export function hopsWithin(from: string, hops: number, next: (system: string) => readonly string[]): Set<string> {
  const found = new Set([from]);
  // Whatever is added while this runs is one hop further out, so each round takes only what was there before it.
  for (let hop = 0; hop < hops; hop++) for (const id of [...found]) for (const other of next(id)) found.add(other);
  return found;
}
