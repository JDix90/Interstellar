import type { RaiderCraft } from './raiders.ts';
import type { Journey, Stop } from './game.ts';
import { MS_PER_TRAVEL_HOUR } from './game.ts';
import { createRng, hashString } from './rng.ts';
import { laneOf, type RouteGraph } from './route.ts';
import { RESOURCES, STOCK_CAP, noStock, type Stock } from './works.ts';

// Freighters: what a system makes has to be carried to its holder's capital.
// It waits where it was made, and the system's one freighter takes it along
// the supply line, unloads, and goes back for more. It costs nothing, takes no
// orders and is not part of a fleet. What the capital itself makes goes
// straight into its holder's stores.
//
// Raiders stop a loaded one now and then, in a system of its owner's that has a
// den in it or next door. They need a while to empty it: long enough for its
// owner to come and drive them off by hand, and if nobody does, whatever is
// there fights them when the time is up. What they get goes to their den, where
// it stays until somebody destroys that.
//
// Rival pilots rob freighters they meet head-on between systems, ones that
// reach a system they blockade, and, by hand, ones they find loading or
// unloading. They keep a share. A robbed freighter goes home empty; it is
// never destroyed.
//
// While a great work goes up (see greatworks.ts), others take materials to it
// from the capital of everyone who is helping. All of the above goes for them.
//
// Ships whose standing order is to escort one fly with it and fight as they
// would on any journey.

export interface Freighter {
  id: string;
  owner: string;
  /** The system it carries for. */
  home: string;
  /** Where it is, or last was if it is on its way. */
  at: string;
  journey: Journey | null;
  cargo: Stock;
  /** Whether it is on its way back, with nothing aboard. */
  back: boolean;
  /** While it is somewhere: since when, and when it has finished loading or unloading, or raiders have emptied it. */
  since: number;
  until: number;
  /** The raiders who have stopped it, if any have: how many are left, and the system their den is in. For those `by` a pirate, that is where they stopped it: where they come from is not said. */
  raid: { from: string; left: number; band?: RaiderCraft[]; by?: string } | null;
  /** Set if it belongs to the people of its home, who are its owner's partners: see PARTNER_TRUST. It takes what they send straight to its owner's capital. */
  gift?: true;
  /** The system of the great work it takes materials to, from its owner's stores, if that is what it is for. Its home is then where those are. */
  to?: string;
}

/** What waits in a system to be carried off. Use pileAt() for what is there now. */
export interface Pile {
  system: string;
  stock: Stock;
  /** What is added each second. */
  output: Stock;
  asOf: number;
}

/** The most of each resource that can wait in one system. */
export const PILE_CAP = 200;
/** The most a freighter carries, of everything together, and the least worth setting out with. */
export const HOLD = 160;
export const LEAST_LOAD = 5;
/** How long it loads and unloads for, and how long before it looks again if it could not set out. */
export const LOAD_MS = 40_000;
export const UNLOAD_MS = 8000;
export const RETRY_MS = 3000;
/** How many times as long as a cutter it takes on its way. */
export const FREIGHT_TRAVEL = 4;
/** How long raiders take to empty one they have stopped. */
export const RAID_MS = 45_000;
/** About how long there is between raids on one player's freighters where dens are thick, and before the first. */
export const RAID_GAP_MS = 240_000;
/** With fewer dens than this in reach, raids come less often, up to three times. */
const MANY_DENS = 6;
/** What a pilot who robs one keeps of its cargo. */
export const ROB_SHARE = 0.5;
/** A pirate, who has nobody to answer to, keeps all of it. */
export const PIRATE_SHARE = 1;
/** The most of each resource a den keeps of what its raiders have stolen. */
export const LOOT_CAP = 300;
/** Damage one takes, near a system, before it gives up its cargo. */
export const FREIGHTER_HULL = 140;

export const totalOf = (stock: Partial<Stock>): number => RESOURCES.reduce((sum, resource) => sum + (stock[resource] ?? 0), 0);

/** What waits in a system at a given time. */
export function pileAt({ stock, output, asOf }: Pick<Pile, 'stock' | 'output' | 'asOf'>, now: number): Stock {
  const after = noStock();
  for (const resource of RESOURCES) after[resource] = Math.max(stock[resource], Math.min(PILE_CAP, stock[resource] + (output[resource] * Math.max(0, now - asOf)) / 1000));
  return after;
}

/** What a freighter takes from a pile: all of it in whole numbers, or an even share if that is more than it holds. */
export function loadFrom(pile: Stock): Stock {
  const share = Math.min(1, HOLD / Math.max(1, totalOf(pile)));
  const cargo = noStock();
  for (const resource of RESOURCES) cargo[resource] = Math.floor(pile[resource] * share);
  return cargo;
}

/** A share of some resources, in whole numbers. */
export const shareOf = (stock: Stock, share: number): Stock => ({ ore: Math.floor(stock.ore * share), fuel: Math.floor(stock.fuel * share), food: Math.floor(stock.food * share) });
/** Two lots of resources together, up to a limit of each. */
export function addStock(a: Stock, b: Partial<Stock>, cap = STOCK_CAP): Stock {
  const sum = noStock();
  for (const resource of RESOURCES) sum[resource] = Math.max(a[resource], Math.min(cap, a[resource] + (b[resource] ?? 0)));
  return sum;
}

/** Some resources in words: "40 ore and 12 fuel", or "nothing". */
export function stockWords(stock: Partial<Stock>): string {
  const parts = RESOURCES.filter((resource) => Math.floor(stock[resource] ?? 0) > 0).map((resource) => `${Math.floor(stock[resource]!)} ${resource}`);
  return parts.length < 2 ? (parts[0] ?? 'nothing') : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`;
}

/** How many raiders come for a cargo. */
export const raidersFor = (cargo: Stock): number => Math.min(4, 1 + Math.floor(totalOf(cargo) / 45));

/** How many more of them there are for a pilot with so many systems. */
export const boldness = (systems: number): number => Math.min(4, Math.floor(Math.max(0, systems - 2) / 4));

/** How long until raiders try a player's freighters again, given how many dens are in reach of where they last did. */
export const raidGap = (dens: number, random: () => number): number => RAID_GAP_MS * Math.min(3, Math.max(1, MANY_DENS / Math.max(1, dens))) * (0.75 + random() * 0.5);

/** Whether a freighter is on its way somewhere with something aboard, and so worth meeting. */
export const isLaden = (freighter: Pick<Freighter, 'cargo'>): boolean => totalOf(freighter.cargo) > 0;

/** The systems on the way from one that is supplied to where its supply comes from, given each one's next step there. Null if there is none. */
export function supplyPath(tree: ReadonlyMap<string, string | null>, from: string): string[] | null {
  const path = [from];
  for (let at = tree.get(from); ; at = tree.get(at)) {
    if (at === undefined) return null;
    if (at === null) return path;
    path.push(at);
  }
}

/** A journey through the systems listed, one hop to the next, whatever else would be quicker. Null if two of them are not joined. */
export function journeyAlong(graph: RouteGraph, path: readonly string[], departAt: number, pace: number): Journey | null {
  if (path.length < 2) return null;
  const stops: Stop[] = [{ id: path[0]!, at: Math.round(departAt), lane: null }];
  let at = departAt;
  for (let i = 1; i < path.length; i++) {
    const to = graph.index.get(path[i]!);
    const edges = (graph.edges[graph.index.get(path[i - 1]!) ?? -1] ?? []).filter((edge) => edge.to === to);
    if (edges.length === 0) return null;
    const edge = edges.reduce((best, other) => (other.hours < best.hours ? other : best));
    at += edge.hours * MS_PER_TRAVEL_HOUR * pace;
    stops.push({ id: path[i]!, at: Math.round(at), lane: laneOf(graph, edge.lane) });
  }
  return { stops };
}

/** Where a freighter lies while it is at a system: some way out from the main world, always at the same place for the same one. */
export function berthOf(seed: number, freighterId: string): { x: number; y: number } {
  const rng = createRng((hashString(`berth|${freighterId}`) ^ seed) >>> 0);
  const angle = rng.range(0, Math.PI * 2);
  const radius = rng.range(32, 48);
  return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
}

/** How long one takes to come in to its berth, in real time. */
const COMING_IN_MS = 6000;
/** Where one is, `ms` after it reached a system: it comes in from the edge of the haven to its berth. */
export function comingIn(berth: { x: number; y: number }, ms: number): { x: number; y: number } {
  const left = 1 - Math.min(1, Math.max(0, ms / COMING_IN_MS));
  const k = 1 + left * left * (78 / Math.hypot(berth.x, berth.y) - 1);
  return { x: berth.x * k, y: berth.y * k };
}

/** Whether something in a field is a freighter, or a raider who has come for one, by its id. */
export const isFreighter = (id: string): boolean => id.startsWith('f_');
export const isRobber = (id: string): boolean => /^h\d+$/.test(id);
