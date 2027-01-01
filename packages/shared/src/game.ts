import type { Tally } from './callings.ts';
import type { BotKind } from './bots.ts';
import type { CharacterId } from './characters.ts';
import type { Pirate } from './pirates.ts';
import type { Patrol } from './patrols.ts';
import type { Raid } from './raids.ts';
import type { Resource, Stock } from './works.ts';
import type { Livery } from './livery.ts';
import type { Force } from './battle.ts';
import { BATTERY } from './defences.ts';
import { defenceShare, type Goods } from './economy.ts';
import type { Fit } from './fits.ts';
import { findRoute, hopHours, type RouteGraph } from './route.ts';

// Game rules shared by the server, which decides, and the client, which
// displays. Nothing that changes steadily is sent tick by tick. A journey
// lists when the ship reaches each stop, a claim says when it completes, and
// credits come with a rate, so both sides work out the present from the clock.
//
// The loop: a ship that docks at a system its owner does not hold starts
// claiming it. Held systems earn credits. Credits buy more ships, which take
// time to build, and defences. Ships sent together fly as a convoy. Enemies that
// meet on the way settle it there and then (see battle.ts); that holds for a
// system a convoy only passes through, so docked ships blockade the lanes
// through their system. Defences are batteries that hold enemy ships off: one
// waiting at a system whose batteries stand does it no harm until its pilot
// flies it in, or leaves it to fight by itself. Allies do none of this to each other.
//
// Supply: each player has a capital. A system they hold is supplied while a
// chain of systems held by them or their allies, each one a lane or a short
// jump from the next, links it to the capital. An enemy ship docked at a
// system stops supply passing through it. A system that is cut off runs on
// its reserves for a while, then goes dark: it earns nothing, its defences
// are down, nothing can be built there and it is taken as fast as a free one.
//
// Sieges: taking a supplied system from another player is a siege. It ends,
// and the system changes hands, at the close of its holder's next watch: a
// window that comes round once a cycle, at an hour the holder chooses. So a
// holder always gets one whole watch in which to break the siege, by sending
// a ship to fight the besieger. Dark systems get no such protection.
//
// Standing orders: each ship has one. 'guard' stays put. 'relieve' flies to
// the nearest siege of a system its owner or an ally holds, or to a freighter of theirs that
// raiders have stopped. 'patrol' shuttles between two systems. 'escort' flies
// with one system's freighter, there and back: see freight.ts. Ships of hostile players that cross on the same hop
// fight, and both are lost, so a patrol sweeps its route.
//
// Breaking an alliance does not take effect everywhere at once. It starts at
// one system, chosen by the player who breaks it, and spreads from there at
// ship speed. Until it reaches a system, the two are still allies there.
//
// Pace: every duration below is for the quick game, pace 1. A server running
// at pace N makes each of them N times longer and income N times slower, so
// the same game plays out over hours or days. Prices do not change.

/** Real milliseconds a ship takes to cover one hour of route time. */
export const MS_PER_TRAVEL_HOUR = 1000;
export const NAME_MAX_LENGTH = 20;

/** Time a docked ship needs to claim a system nobody holds, in milliseconds. */
export const CLAIM_MS = 8000;
/** How often each player's watch comes round. At pace 600 this is a day. */
export const WATCH_CYCLE_MS = 144_000;
/** How long a watch lasts. At pace 600 this is two hours. */
export const WATCH_WINDOW_MS = 12_000;

/**
 * When a siege that starts at `start` ends: at the close of the holder's
 * first watch to begin at or after it. `watch` is any moment one of the
 * holder's watches begins.
 */
export function siegeEndsAt(watch: number, start: number, pace: number): number {
  const cycle = paced(WATCH_CYCLE_MS, pace);
  return watch + Math.ceil((start - watch) / cycle) * cycle + paced(WATCH_WINDOW_MS, pace);
}

/** When a player's next watch begins, at or after `now`. */
export function nextWatch(watch: number, now: number, pace: number): number {
  return siegeEndsAt(watch, now, pace) - paced(WATCH_WINDOW_MS, pace);
}
/** Credits stop piling up here, so long absences do not buy an armada. */
export const CREDIT_CAP = 5000;
/** Ships a player can have where nothing can be built. Where it can, their cities decide: see works.ts. */
export const MAX_FLEET = 10;
/** Price of a player's next ship, given how many they have. Each one costs more. */
export const shipCost = (fleetSize: number): number => 50 * Math.max(1, fleetSize);
/** Most defence levels a system can have. Each is a battery: see defences.ts. */
export const MAX_DEFENCE = 3;
/** Price of a player's next defence level, given how many they have across all their systems. Each one costs more. */
export const fortifyCost = (levelsOwned: number, goods: Goods = {}): number => Math.round(30 * (levelsOwned + 1) * defenceShare(goods));
/** Price of mending a system's batteries, given the hull left to each: as much as a first level for the whole of one. */
export const repairCost = (hulls: readonly number[], goods: Goods = {}): number => Math.ceil((30 * hulls.reduce((sum, hull) => sum + BATTERY.hull - hull, 0) * defenceShare(goods)) / BATTERY.hull);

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
  /** How their ships are painted. */
  livery: Livery;
  online: boolean;
  /** What kind of pilot the computer plays them as, if it does. */
  bot?: BotKind;
  /** Which of the characters they are, if they are one. */
  character?: CharacterId;
  /** Credits held at the moment `asOf`. Use creditsAt() for the amount now. */
  credits: number;
  /** Credits earned each second from the systems held, less what everything costs to keep: see upkeep.ts. */
  income: number;
  /** Resources held at the moment `asOf`, and what comes in each second without having to be carried, less what is used up. Use stockAt() for the amounts now. */
  stock: Stock;
  output: Stock;
  /** Which resources they have run out of, if any. */
  short?: Resource[];
  /** Server time `credits` and `stock` were counted, in milliseconds. */
  asOf: number;
  /** A server time at which one of their watches begins; another begins every cycle after. */
  watch: number;
  /** The system their supply runs from, or null if they have none: not yet claimed, or lost. */
  capital: string | null;
  /** Renown earned by holding systems against the Tide. It is never lost. */
  renown: number;
  /** What they have done, by how often: see callings.ts. */
  tally?: Tally;
  /** Trims they have earned in seasons that are over, if any. */
  trims?: string[];
  /** Renown earned during the Tide now under way, or the one that will come next. */
  tideRenown: number;
  /** Ids of the players this one is allied with. Always mutual. */
  allies: string[];
  /** Ids of the players this one has offered an alliance to and is waiting on. */
  offers: string[];
  /** Set while they build and fly at the quick pace of a new pilot's first hour, to when that is over: see opening.ts. */
  headStart?: number;
  /** Set while a patrol has some of their ships: see patrols.ts. */
  patrol?: Patrol;
  /** Set while raiders are after something they have built: see raids.ts. */
  raid?: Raid;
  /** Set while they live as a pirate: see pirates.ts. */
  pirate?: Pirate;
}

/** A player's credits at a given time: what they had, plus income since, up to the cap. Nobody goes into debt. */
export function creditsAt(player: Pick<Player, 'credits' | 'income' | 'asOf'>, now: number, cap = CREDIT_CAP): number {
  // Whoever has more than an absence can bring keeps it.
  return Math.max(0, Math.min(Math.max(cap, Math.min(CREDIT_CAP, player.credits)), player.credits + (player.income * Math.max(0, now - player.asOf)) / 1000));
}

/** While a player is away their systems earn and make this share of the usual, and nothing is used up. */
export const AWAY_SHARE = 0.25;
/** How full that can make each of their stores, as a share of what it holds. */
export const AWAY_FILL = 0.5;

export interface Stop {
  /** System id. */
  id: string;
  /** Server time of arrival, in milliseconds. For the first stop, the departure time. */
  at: number;
  /** Lane travelled to reach this stop; null for open space and for the first stop. */
  lane: string | null;
  /**
   * Set when the hop to this stop is a way out to a signal (see signals.ts)
   * and back to the same system: where that is on the map, and when they get
   * there and leave. Called back on the way, they turn round where they are.
   */
  signal?: { id: string; gx: number; gy: number; arrives: number; leaves: number };
}

export interface Journey {
  /** The freighter these ships have gone to rob, until they have met it. */
  prey?: string;
  /** At least two stops: where it left from, then each system on the way. */
  stops: Stop[];
  /**
   * Server bookkeeping: index of the last stop it has dealt with. Clients work
   * out position from the clock and should not read this; their copy goes stale.
   */
  passed?: number;
  /**
   * Set when it is flying with others: every ship of a convoy has the same
   * one, and the same stops and times. They go at the pace of the slowest and
   * fight as one.
   */
  convoy?: string;
  /** When it turned back from a battle in the middle of a hop, if it did. Its first stop is then timed as if it had flown the hop from the far end. */
  turnedAt?: number;
}

/** A docked ship taking the system it is at. The system changes hands at `doneAt` if the ship is still there. */
export interface Claim {
  startedAt: number;
  doneAt: number;
}

/** What a ship does when left alone. */
export type Order =
  | { kind: 'guard' }
  /** Flies to the nearest siege of a system its owner or an ally holds. */
  | { kind: 'relieve' }
  /** Shuttles between two systems until it is given another order or starts a claim. */
  | { kind: 'patrol'; between: [string, string] }
  /** Flies with the freighter of a system, and waits for it there. */
  | { kind: 'escort'; of: string };

export interface Ship {
  id: string;
  owner: string;
  /** The system it is docked at, or the one it last docked at while travelling. */
  at: string;
  journey: Journey | null;
  claim: Claim | null;
  order: Order;
  /** What it is equipped for: see fits.ts. */
  fit: Fit;
}

/**
 * A ship under construction, or waiting its turn. It is paid for, and counts
 * towards its owner's fleet, but does nothing until it is done. Those a player
 * orders at one system are built one after another. A finished one waits, and
 * those behind it with it, while enemy ships are docked there or the system is
 * dark. All are lost if their owner can no longer build there. Until it is
 * delivered, its owner can cancel it for part of what it cost, though while
 * enemy ships are there only one of those ordered at a system.
 */
export interface Build {
  /** The id the ship will have. */
  id: string;
  owner: string;
  at: string;
  fit: Fit;
  /** What its owner paid for it. */
  paid: number;
  /** Its owner has cancelled another here since enemies came, so this one cannot be cancelled until they have gone. */
  locked: boolean;
  startedAt: number;
  doneAt: number;
}

/** The share of a ship's price that comes back when it is cancelled. The rest is the cost of a change of mind. */
export const CANCEL_SHARE = 0.75;
export const cancelRefund = (build: Pick<Build, 'paid'>): number => Math.round(build.paid * CANCEL_SHARE);

/**
 * An alliance that is breaking. Where the break has arrived the two players
 * are enemies; elsewhere they are still allies. It reaches a system at `at`
 * plus the travel time there from `origin`, and is dropped once it has
 * reached them all.
 */
export interface Rift {
  id: string;
  /** The player who broke the alliance. */
  by: string;
  with: string;
  /** The system where it started. */
  origin: string;
  at: number;
}

/** When a rift reaches a system, given the travel hours there from its origin. */
export const riftReachesAt = (rift: Pick<Rift, 'at'>, hours: number, pace: number): number => rift.at + hours * MS_PER_TRAVEL_HOUR * pace;

/** A system and the player who holds it. Systems nobody holds are not listed. */
export interface Holding {
  system: string;
  owner: string;
  /** Defence levels left, from 0 to MAX_DEFENCE. */
  defence: number;
  /** The hull left to each battery, one for each level. Only there while any is damaged. */
  hulls?: number[];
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
  /** Player whose ship or convoy arrived; empty for the Tide. Unless `forces` says otherwise, one ship of theirs was lost. */
  attacker: string;
  /** Player whose docked ships or batteries met it. Empty for wardens, and for the Tide when it destroyed a ship being flown. */
  defender: string;
  /**
   * 'ship': two sides settled it between them, as told in `forces`; the defender's may include batteries. 'defences': a battery destroyed it.
   * 'wardens': the wardens guarding a free system destroyed it, or settled it as told in `forces`. 'raiders': the same, by raiders in a system's outskirts.
   * 'tide': the Tide's breakers destroyed it, or came in on the defender's system and settled it as told in `forces`.
   * 'patrol': a region's patrol destroyed it, or settled it as told in `forces`. 'rebels': the same, by worlds that have risen and their ships.
   * 'guns': the defender's ships destroyed it in the space round a system, and only it was lost.
   */
  by: 'ship' | 'defences' | 'wardens' | 'guns' | 'raiders' | 'tide' | 'patrol' | 'rebels';
  /** True if the attacker was only passing through, so ran into a blockade. */
  passing: boolean;
  /**
   * Set when the two ships met in flight rather than at a system: the two
   * systems they were flying between. `at` is then where the attacker was heading.
   */
  between?: [string, string];
  /** For a battle settled without anyone flying it: what each side had and lost. */
  forces?: { attacker: Force; defender: Force };
}

/** The fewest characters in the name a pilot is saved under, and in its password, and the most in a password. */
export const SIGN_IN_NAME_MIN = 3;
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 100;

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

/**
 * Turns a ship round part-way along the hop it is on, or at the end of it: it
 * goes back to where that hop began, at the speed it came. `hop` is the index
 * of the stop the hop began at.
 */
export function turnBack(journey: Journey, hop: number, now: number): Journey {
  const from = journey.stops[hop]!;
  const to = journey.stops[hop + 1]!;
  return {
    stops: [
      { id: to.id, at: Math.round(now - (to.at - now)), lane: null },
      { id: from.id, at: Math.max(Math.round(now) + 1, Math.round(now + (now - from.at))), lane: to.lane },
    ],
    turnedAt: Math.round(now),
  };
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

/** Adds a way out to a signal and back to the end of a journey, given how long it takes to get there from its last stop. */
export function detour(journey: Journey, signal: { id: string; gx: number; gy: number; until: number }, legMs: number): Journey {
  const last = journey.stops.at(-1)!;
  const arrives = Math.round(last.at + legMs);
  const leaves = Math.max(arrives, signal.until);
  return { ...journey, stops: [...journey.stops, { id: last.id, at: leaves + (arrives - last.at), lane: null, signal: { id: signal.id, gx: signal.gx, gy: signal.gy, arrives, leaves } }] };
}

/** The signal a ship is at, or null if it is not at one. */
export function signalAt(journey: Journey | null, now: number): string | null {
  return journey?.stops.find(({ signal }) => signal && now >= signal.arrives && now < signal.leaves)?.signal?.id ?? null;
}

/** The signal a ship is on its way to or at, with when it gets there. */
export const signalAhead = (journey: Journey | null, now: number): NonNullable<Stop['signal']> | null => journey?.stops.find(({ signal }) => signal && now < signal.leaves)?.signal ?? null;

/**
 * How far out towards its signal a ship is at a given time, from 0 at the
 * system it goes from to 1 at the place itself, on the hop to stop `i`.
 */
export function detourShare(journey: Journey, i: number, now: number): number {
  const { at, signal } = journey.stops[i]!;
  const from = journey.stops[i - 1]!.at;
  if (!signal || signal.arrives <= from) return 0;
  if (now < signal.arrives) return Math.max(0, now - from) / (signal.arrives - from);
  return now < signal.leaves ? 1 : Math.max(0, Math.min(1, (at - now) / Math.max(1, at - signal.leaves)));
}

/** Has a signal fade at a new, earlier time for a ship that is at it or on its way: it leaves then, and is everywhere after that as much sooner. */
export function fadeSooner(journey: Journey, signalId: string, until: number): Journey {
  // The last visit: a ship can have been called away from it, and sent back.
  const i = journey.stops.map(({ signal }) => signal?.id).lastIndexOf(signalId);
  const signal = journey.stops[i]?.signal;
  if (!signal) return journey;
  const leaves = Math.max(signal.arrives, until);
  const sooner = signal.leaves - leaves;
  if (sooner <= 0) return journey;
  return { ...journey, stops: journey.stops.map((stop, j) => (j < i ? stop : { ...stop, at: stop.at - sooner, ...(j === i && { signal: { ...signal, leaves } }) })) };
}

/** Has a signal that was to fade at `was` last until later, for a ship that was to stay until then. */
export function fadeLater(journey: Journey, signalId: string, was: number, until: number): Journey {
  const i = journey.stops.map(({ signal }) => signal?.id).lastIndexOf(signalId);
  const signal = journey.stops[i]?.signal;
  if (!signal || signal.leaves !== was || until <= was) return journey;
  return { ...journey, stops: journey.stops.map((stop, j) => (j < i ? stop : { ...stop, at: stop.at + until - was, ...(j === i && { signal: { ...signal, leaves: until } }) })) };
}

/** The hop out to a signal, for a ship called back at a given time: it sets off from where it is, and takes as long as it took to get there. */
function calledBack(from: Stop, next: Stop, at: { gx: number; gy: number }, now: number): Stop {
  const { signal } = next;
  if (!signal || now >= signal.leaves) return next;
  if (now >= signal.arrives) return { ...next, at: Math.round(now) + (signal.arrives - from.at), signal: { ...signal, leaves: Math.round(now) } };
  const share = Math.max(0, now - from.at) / Math.max(1, signal.arrives - from.at);
  const turned = Math.max(from.at + 1, Math.round(now));
  return { ...next, at: turned + (turned - from.at), signal: { ...signal, gx: at.gx + (signal.gx - at.gx) * share, gy: at.gy + (signal.gy - at.gy) * share, arrives: turned, leaves: turned } };
}

/**
 * Changes the destination of a ship that is already under way. It finishes
 * the hop it is on, then heads for the new destination from there.
 */
export function redirectJourney(graph: RouteGraph, journey: Journey, toId: string, now: number, avoid?: ReadonlySet<string>, pace = 1): Journey | null {
  if (!graph.index.has(toId)) return null;
  const { hop } = journeyProgress(journey, now);
  const from = journey.stops[hop]!;
  const base = graph.index.get(from.id)!;
  const next = calledBack(from, journey.stops[hop + 1]!, { gx: graph.x[base]!, gy: graph.y[base]! }, now);
  // One that has turned back part-way is still the way round it was.
  const turned = hop === 0 && journey.turnedAt !== undefined ? { turnedAt: journey.turnedAt } : {};
  if (next.id === toId) return { stops: [from, next], ...turned };
  const onward = planJourney(graph, next.id, toId, next.at, avoid, pace);
  return onward ? { stops: [from, next, ...onward.stops.slice(1)], ...turned } : null;
}
