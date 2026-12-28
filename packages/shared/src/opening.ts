import { guardedBy, isStronghold } from './strongholds.ts';
import { outskirtsOf } from './outskirts.ts';
import { reachFrom } from './reach.ts';
import { resourcesAt } from './works.ts';
import type { StarSystem } from './schema.ts';

// How a new pilot's game begins: a home with little to fear in it, a system
// near it that two ships can take, and in a slow game a quick first hour.

/** How many raiders are left round a home when a pilot starts there: one ship can beat one. Their den is gone. */
export const HOME_RAIDERS = 1;

/**
 * In a game that is slower than the quick one, a new pilot builds and flies at
 * the quick pace at first: for this long after they first arrive, by the clock
 * on the wall, and only while they hold fewer systems than this.
 */
export const HEAD_START_MS = 60 * 60_000;
export const HEAD_START_SYSTEMS = 3;
export const QUICK_PACE = 1;

/** Whether a pilot who arrived at `since` has a head start in a game of some pace. */
export const hasHeadStart = (pace: number, since: number, now: number, systems: number): boolean => pace > QUICK_PACE && now - since < HEAD_START_MS && systems < HEAD_START_SYSTEMS;

/** Whether a system is one to take first, as it is made: one warden, no den, not a warlord's, and with something to be had from its worlds. */
export const isBeginners = (seed: number, system: StarSystem): boolean =>
  guardedBy(seed, system).wardens === 1 && !isStronghold(seed, system) && !outskirtsOf(seed, system.id).sites.some(({ kind }) => kind === 'den') && resourcesAt(seed, system).length > 0;

/** Those of some systems that are for a pilot with a home to take first. */
export const firstTargets = (seed: number, home: StarSystem, systems: readonly StarSystem[]): StarSystem[] =>
  systems.filter((system) => system.id !== home.id && reachFrom(home, system) === 0 && isBeginners(seed, system));
