import type { Fit } from './fits.ts';
import { ORBIT, inAction, type PartKind, type StationKind, type Work } from './works.ts';

// Stations: what a large city lets its holder put in orbit. Each has one level
// and gives one ability. They are built, damaged and mended as everything else
// is (see works.ts), and do nothing while their system is dark. The holder's
// allies can use a shipyard, a relay and a drydock. A shipyard is fixed to a
// city's spaceport, so it takes no room of its own. A capital has one that
// cannot be fired on, for as long as it is the capital. What is added to a
// shipyard can be, there as anywhere: without it the shipyard builds only the
// ships that need nothing more.

/** How long a journey from a relay takes, as a share of what it would. */
export const RELAY_TIME = 0.5;
/** How many times as fast ships mend beside a drydock. */
export const DRYDOCK_MEND = 4;
/** How many times as long raiders need to empty a freighter in reach of a sensor array. */
export const SENSOR_RAID = 2;

/** A fortress: one great battery. Unlike batteries, it mends by itself once nothing fires on it. */
export const FORTRESS = { hull: 800, damage: 24, range: 36 } as const;
/** How many attackers it counts for, when deciding whether a system needs help. */
export const FORTRESS_WORTH = 5;

const FORTRESS_ID = `p${ORBIT}-fortress`;
/** Whether a unit in a field is a fortress, by its id. */
export const isFortress = (id: string): boolean => id === FORTRESS_ID;

/** Whether a system has a station of a kind that is doing what it is for, going by what is built there. */
export const hasStation = (works: readonly Work[], kind: StationKind | PartKind): boolean => works.some((work) => work.kind === kind && inAction(work));

/** When the next ship ordered at a yard is started, given when those before it are done: it works on one at a time. */
export const yardFree = (now: number, done: readonly number[]): number => Math.max(now, ...done);

/** Whether two ships ordered at a system wait for each other. A flagship is built in a great yard, and all others at the shipyard. */
export const sameYard = (a: { fit: Fit }, b: { fit: Fit }): boolean => (a.fit === 'flagship') === (b.fit === 'flagship');
