import { ORBIT, type Work } from './works.ts';

// Unrest: not everyone comes quietly. A people asked to join may refuse, and
// one whose wardens have been destroyed may go on fighting. Then the settled
// worlds of the system rise: ships come up from them as raiders do from a den
// (see DEN_CREW in outskirts.ts), and each world has to be besieged until it
// sues for peace, which wrecks some of what stands on it. The system changes
// hands once all of them have.
//
// Nor is it over then. A system taken by force is restless. While nothing is
// being built there that gets worse, a little at a time, and the worse it is
// the likelier that it rises again and breaks away. Everything finished there
// calms it, so two or three things put an end to it for good. It never gets
// that far with its holder away, nor at a capital, and it is always seen coming.
//
// A pilot with no more than a home has the first system they take without any of this.

/** One settled world of a system that has risen, by its number among them, with what it can still take. */
export interface RisenWorld {
  body: number;
  hull: number;
  max: number;
}

/** How things stand in a system that is restless or has risen. */
export interface Unrest {
  system: string;
  /** From 0, when there is nothing more to it, to MOST_UNREST. */
  level: number;
  /** When it breaks away unless something is done, or null if it is not about to. */
  risesAt: number | null;
  /** The worlds that are fighting, if it has risen. Then nobody holds it. */
  worlds: RisenWorld[] | null;
}

/** How likely a people who are asked to join are to refuse and rise: less so if it was who asks that rid them of their raiders. */
export const REFUSES = 0.25;
export const REFUSES_RESCUER = 0.12;
/** How likely a system is to fight on once its wardens and raiders are gone. */
export const RESISTS = 0.5;
/** Pilots who hold fewer systems than this have the next without any of it. */
export const RESTLESS_FROM = 2;

export const MOST_UNREST = 100;
/** How restless a system is that has just been taken by force, and one that had to be besieged for it. */
export const UNREST_TAKEN = 30;
export const UNREST_BESIEGED = 50;
/** How much worse it gets each time it is looked at with nothing being built there, and how much better with everything finished. */
export const UNREST_GROWS = 6;
export const WORK_CALMS = 30;
export const UNREST_EVERY_MS = 60_000;
/** How likely it is to rise each of those times, for each point of it. */
const RISES = 0.0015;
export const risesNow = (level: number, random: () => number): boolean => random() < level * RISES;
/** How long it is seen coming. */
export const RISING_MS = 60_000;

/** What a world that has risen can take: the main world half as much again as a raider den, and any other less than one. Its guns are those of one. */
export const RISEN_HULL = 600;
export const RISEN_SETTLEMENT = 300;
export const RISEN_GUNS = { damage: 10, range: 28 };

/** The worlds of a system that people live on: its main world, and any with a city. */
export const settledWorlds = (main: number, works: readonly Work[]): number[] => [...new Set([main, ...works.filter((work) => work.kind === 'city' && work.level > 0 && work.body !== ORBIT).map((work) => work.body)])];

/** What a siege leaves of what stands on a world: all of it out of action, and the largest of it a level smaller, if it has one to lose. */
export function besieged(works: readonly Work[], body: number): Work[] {
  const [largest] = works.filter((work) => work.body === body && work.level > 1).sort((a, b) => b.level - a.level);
  return works.filter((work) => work.body !== body || work.level > 0).map((work) => (work.body !== body ? work : { ...work, level: work === largest ? work.level - 1 : work.level, doneAt: null, site: undefined, hurt: true, mendsAt: null }));
}

/** What a world that has risen is called in a field, and which it is. */
export const risenId = (body: number): string => `q${body}`;
export const isRisen = (id: string): boolean => /^q\d+$/.test(id);
export const risenBody = (id: string): number => Number(id.slice(1));
/** Whether a unit in a field is one of the ships such a world has sent up, by its id. */
export const isRebel = (id: string): boolean => /^u\d+$/.test(id);

/** How restless a system is, in a word. */
export const unrestWord = (level: number): string => (level >= 70 ? 'Close to revolt' : level >= 40 ? 'Restless' : 'Uneasy');
