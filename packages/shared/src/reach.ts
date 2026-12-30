import type { Fighter } from './battle.ts';
import { isRaider, raised, toughOf } from './raiders.ts';
import type { RouteGraph } from './route.ts';

// How far from home. The space round a player's capital is known to them, and
// what they meet there is as it is described everywhere else. The further out
// they go, the worse it gets: more peoples are hostile to them, wardens and
// raiders are tougher and hit harder, more of a people's friends come when one
// is attacked, and patrols stop ships on their way (see patrols.ts). All of it
// is a player's own affair: what is far for one is home to another. Moving a
// capital moves all of it with it.

export interface Reach {
  /** What it is called, as in "in Home space". */
  name: string;
  /** How far it goes from the capital, in grid units. */
  radius: number;
  /** How much more it takes to destroy a warden or den there, and how much harder they hit. Raiders have their levels instead: see levelsUp(). */
  hull: number;
  damage: number;
  /** The share of peoples who are warm to this player to begin with, and of those who are at least wary. */
  warm: number;
  wary: number;
  /** How many more ships come to the help of a people attacked. */
  help: number;
  /** How likely a patrol is to stop ships at a system they come through, and how many it has for each of theirs. */
  stopped: number;
  patrol: number;
}

export const REACHES: readonly Reach[] = [
  { name: 'Home space', radius: 3, hull: 1, damage: 1, warm: 0.25, wary: 0.65, help: 0, stopped: 0, patrol: 0 },
  { name: 'The frontier', radius: 6, hull: 1.1, damage: 1.05, warm: 0.15, wary: 0.5, help: 0, stopped: 0.06, patrol: 0.5 },
  { name: 'Deep space', radius: 10, hull: 1.25, damage: 1.15, warm: 0.08, wary: 0.3, help: 1, stopped: 0.12, patrol: 0.8 },
  { name: 'The far reaches', radius: Infinity, hull: 1.5, damage: 1.3, warm: 0.04, wary: 0.15, help: 2, stopped: 0.2, patrol: 1 },
];

/** How far out a place is from a player's home, as an index of REACHES. Someone with no home is at home everywhere. */
export function reachFrom(home: { gx: number; gy: number } | null | undefined, to: { gx: number; gy: number }): number {
  if (!home) return 0;
  const distance = Math.hypot(to.gx - home.gx, to.gy - home.gy);
  return REACHES.findIndex((reach) => distance <= reach.radius);
}

/** How many systems a player holds before raiders take them for more than a beginner. */
export const RAIDERS_EASE = 3;
/** How many levels up raiders are for a player so far from home, who holds so many systems. Those met by a beginner are one down. */
export const levelsUp = (reach: number, systems: number): number => reach - Number(systems < RAIDERS_EASE);

/** Some of those who fight for nobody, as a player far from home finds them. Raiders are so many levels `up`. */
export const hardened = <T extends Fighter>(side: readonly T[], reach: number, up = reach): T[] =>
  side.map((fighter) => ({ ...fighter, ...(isRaider(fighter.fit) ? { tough: toughOf(fighter.fit, up), as: raised(fighter.fit, up) } : { tough: REACHES[reach]! }) }));

/** The most friends a people have. */
const MOST_FRIENDS = 3;
/** The systems whose peoples stand by those of another: the nearest of its neighbours. The same for everyone, whoever holds them now. */
export function friendsOf(graph: RouteGraph, system: string): string[] {
  const from = graph.index.get(system);
  if (from === undefined) return [];
  const near = new Map<number, number>();
  for (const { to, hours } of graph.edges[from]!) if (to !== from) near.set(to, Math.min(hours, near.get(to) ?? Infinity));
  return [...near].sort(([a, x], [b, y]) => x - y || a - b).slice(0, MOST_FRIENDS).map(([to]) => graph.ids[to]!);
}

/** The most ships one friend sends, and the most that come in all. */
const EACH_SENDS = 2;
export const MOST_HELP = 6;
/** How many ships come to the help of a people attacked by so many, from so many friends. Three ships or fewer near home bring nobody. */
export const helpFor = (attackers: number, friends: number, reach: number): number =>
  Math.min(MOST_HELP, friends * EACH_SENDS, Math.max(0, Math.floor((attackers - 2) / 2)) + (attackers > 1 ? REACHES[reach]!.help : Math.min(1, REACHES[reach]!.help)));
/** How long before the first of them are there, and between one and the next. In real time, like all flying by hand. */
export const HELP_FIRST_MS = 12_000;
export const HELP_NEXT_MS = 6000;
/** What sending help costs a player in the trust of those who sent it. */
export const HELP_TRUST = -3;
/** They go home once nobody has been there to fight for this long. */
export const HELP_STAYS_MS = 30_000;
