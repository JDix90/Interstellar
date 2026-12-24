import { findRoute, hopHours, type RouteGraph } from './route.ts';

// Game rules shared by the server, which decides, and the client, which
// displays. Nothing that changes steadily is sent tick by tick. A journey
// lists when the ship reaches each stop, a claim says when it completes, and
// credits come with a rate, so both sides work out the present from the clock.
//
// The loop: a ship that docks at a system its owner does not hold starts
// claiming it. Held systems earn credits. Credits buy more ships and
// defences. A ship that reaches a system where an enemy ship is docked fights
// it, and both are lost; that holds for systems it only passes through, so a
// docked ship blockades the lanes through its system. Defences destroy enemy
// ships that try to dock. Allies do none of this to each other.
//
// Supply: each player has a capital. A system they hold is supplied while a
// chain of systems held by them or their allies, each one a lane or a short
// jump from the next, links it to the capital. An enemy ship docked at a
// system stops supply passing through it. A system that is cut off runs on
// its reserves for a while, then goes dark: it earns nothing, its defences
// are down, nothing can be built there and it is taken as fast as a free one.
//
// Pace: every duration below is for the quick game, pace 1. A server running
// at pace N makes each of them N times longer and income N times slower, so
// the same game plays out over hours or days. Prices do not change.

/** Real milliseconds a ship takes to cover one hour of route time. */
export const MS_PER_TRAVEL_HOUR = 1000;
export const NAME_MAX_LENGTH = 20;

/** Time a docked ship needs to claim a system nobody holds, in milliseconds. */
export const CLAIM_MS = 8000;
/** Time to take a system from another player. */
export const CAPTURE_MS = 16_000;
/** Credits a held system earns each second, by its tier (index 1 to 4). */
export const INCOME_BY_TIER = [0, 4, 2, 1, 0.5];
/** Credits stop piling up here, so long absences do not buy an armada. */
export const CREDIT_CAP = 1000;
export const MAX_FLEET = 10;
/** Price of a player's next ship, given how many they have. Each one costs more. */
export const shipCost = (fleetSize: number): number => 50 * Math.max(1, fleetSize);
/** Most defence levels a system can have. Each level destroys one enemy ship that tries to dock, and is used up doing it. */
export const MAX_DEFENCE = 3;
/** Price of a player's next defence level, given how many they have across all their systems. Each one costs more. */
export const fortifyCost = (levelsOwned: number): number => 30 * (levelsOwned + 1);

/** How long a cut-off system keeps working on its reserves before it goes dark. */
export const STOCKPILE_MS = 20_000;
/** Price of moving a capital to another supplied system. Planting one after losing it is free. */
export const RELOCATE_COST = 150;

/** A quick-game duration stretched to a server's pace. */
export const paced = (ms: number, pace: number): number => Math.round(ms * pace);

/** Colours handed out to players in turn. */
export const PLAYER_COLORS = [
  '#ff8a65', '#4fc3f7', '#aed581', '#ffd54f', '#ba68c8',
  '#4dd0e1', '#f06292', '#9ccc65', '#ffb74d', '#7986cb',
];

export interface Player {
  id: string;
  name: string;
  color: string;
  online: boolean;
  /** Credits held at the moment `asOf`. Use creditsAt() for the amount now. */
  credits: number;
  /** Credits earned each second from the systems held. */
  income: number;
  /** Server time `credits` was counted, in milliseconds. */
  asOf: number;
  /** The system their supply runs from, or null if they have none: not yet claimed, or lost. */
  capital: string | null;
  /** Ids of the players this one is allied with. Always mutual. */
  allies: string[];
  /** Ids of the players this one has offered an alliance to and is waiting on. */
  offers: string[];
}

/** A player's credits at a given time: what they had, plus income since, up to the cap. */
export function creditsAt(player: Pick<Player, 'credits' | 'income' | 'asOf'>, now: number): number {
  return Math.min(CREDIT_CAP, player.credits + (player.income * Math.max(0, now - player.asOf)) / 1000);
}

export interface Stop {
  /** System id. */
  id: string;
  /** Server time of arrival, in milliseconds. For the first stop, the departure time. */
  at: number;
  /** Lane travelled to reach this stop; null for open space and for the first stop. */
  lane: string | null;
}

export interface Journey {
  /** At least two stops: where it left from, then each system on the way. */
  stops: Stop[];
  /**
   * Server bookkeeping: index of the last stop it has dealt with. Clients work
   * out position from the clock and should not read this; their copy goes stale.
   */
  passed?: number;
}

/** A docked ship taking the system it is at. The system changes hands at `doneAt` if the ship is still there. */
export interface Claim {
  startedAt: number;
  doneAt: number;
}

export interface Ship {
  id: string;
  owner: string;
  /** The system it is docked at, or the one it last docked at while travelling. */
  at: string;
  journey: Journey | null;
  claim: Claim | null;
}

/** A system and the player who holds it. Systems nobody holds are not listed. */
export interface Holding {
  system: string;
  owner: string;
  /** Defence levels left, from 0 to MAX_DEFENCE. */
  defence: number;
  /**
   * Null while the system is supplied. Once it is cut off from its holder's
   * capital, the server time its reserves run out; from then on it is dark.
   */
  darkAt: number | null;
}

/** Whether a held system's reserves have run out. */
export const isDark = (holding: Pick<Holding, 'darkAt'>, now: number): boolean => holding.darkAt !== null && now >= holding.darkAt;

/** A ship reached a system and was fought there. */
export interface Battle {
  at: string;
  /** Player whose ship arrived. It was lost. */
  attacker: string;
  /** Player whose docked ship or defences met it. */
  defender: string;
  /** 'ship': a docked ship fought it and was lost too. 'defences': the system's defences shot it down, and lost a level. */
  by: 'ship' | 'defences';
  /** True if the attacker was only passing through, so ran into a blockade. */
  passing: boolean;
}

/**
 * Tidies a name a player typed: allowed characters only, single spaces, a
 * length limit. Returns null if nothing usable is left.
 */
export function cleanName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const name = raw
    .normalize('NFKC')
    .replace(/[^\p{L}\p{N} _.'-]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, NAME_MAX_LENGTH)
    .trim();
  return name.length > 0 ? name : null;
}

/**
 * Plans the fastest trip between two systems, leaving at `departAt`, that
 * does not pass through any system in `avoid`. Null if there is no such trip.
 */
export function planJourney(graph: RouteGraph, fromId: string, toId: string, departAt: number, avoid?: ReadonlySet<string>, pace = 1): Journey | null {
  const route = findRoute(graph, fromId, toId, avoid);
  if (!route) return null;
  const stops: Stop[] = [{ id: fromId, at: departAt, lane: null }];
  let at = departAt;
  for (const leg of route.legs) {
    for (let i = 1; i < leg.path.length; i++) {
      const a = graph.index.get(leg.path[i - 1]!)!;
      const b = graph.index.get(leg.path[i]!)!;
      const distance = Math.hypot(graph.x[a]! - graph.x[b]!, graph.y[a]! - graph.y[b]!);
      at += hopHours(leg.kind, distance) * MS_PER_TRAVEL_HOUR * pace;
      stops.push({ id: leg.path[i]!, at: Math.round(at), lane: leg.laneId });
    }
  }
  return { stops };
}

export interface JourneyProgress {
  /** Index of the stop the ship last passed; it is between `hop` and `hop + 1`. */
  hop: number;
  /** How far along that hop it is, from 0 to 1. */
  t: number;
  /** True once the last stop is reached. */
  arrived: boolean;
}

/** Where along its journey a ship is at a given time. */
export function journeyProgress(journey: Journey, now: number): JourneyProgress {
  const { stops } = journey;
  const last = stops.length - 1;
  if (now >= stops[last]!.at) return { hop: last - 1, t: 1, arrived: true };
  let hop = 0;
  while (hop < last - 1 && now >= stops[hop + 1]!.at) hop++;
  const from = stops[hop]!.at;
  const span = stops[hop + 1]!.at - from;
  return { hop, t: span > 0 ? Math.min(Math.max((now - from) / span, 0), 1) : 1, arrived: false };
}

/**
 * Changes the destination of a ship that is already under way. It finishes
 * the hop it is on, then heads for the new destination from there.
 */
export function redirectJourney(graph: RouteGraph, journey: Journey, toId: string, now: number, avoid?: ReadonlySet<string>, pace = 1): Journey | null {
  if (!graph.index.has(toId)) return null;
  const { hop } = journeyProgress(journey, now);
  const from = journey.stops[hop]!;
  const next = journey.stops[hop + 1]!;
  if (next.id === toId) return { stops: [from, next] };
  const onward = planJourney(graph, next.id, toId, next.at, avoid, pace);
  return onward ? { stops: [from, next, ...onward.stops.slice(1)] } : null;
}
