import { REACHES } from './reach.ts';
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
// Whoever is ruled by fear (see governors.ts) grows restless too, however they
// came to be held, and building calms them only half as much. In the end they
// form a resistance and ask the free peoples next door for help. Those ships
// are seen coming, as raiders are, and turn back if the governor is gone before
// they get there. If they are beaten the resistance is broken for a time, and
// each time after it asks for more. If they are not, the system rises. Once
// the governor is gone the people calm down by themselves, unless they were
// taken by force to begin with. An enforcer keeps all of it from showing.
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
  /** Set where an enforcer keeps it from showing: `level` is then 0 whatever it really is, and all there is to go by is this, from 0 to 2. */
  hushed?: number;
  /** Set where only a cruel governor was the cause of it, so that it passes by itself without one. */
  eases?: true;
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

/** How much worse it gets each of those times under a cruel governor, on top of that and whatever is being built, and what is left of the good that building does. */
export const CRUEL_GROWS = 4;
export const CRUEL_CALMS = 0.5;
/** How much better it gets by itself each time once they are gone, and at once when they go. */
export const UNREST_EASES = 6;
export const GOVERNOR_GONE = 20;

/** How restless a system has to be for a resistance to form, how long the ships that come to help it are seen coming, and how much it calms things if they are beaten. */
export const RESISTANCE_FROM = 60;
export const RESISTANCE_WARNING_MS = 100_000;
export const RESISTANCE_BROKEN = 25;
export const MOST_HELPERS = 12;
/** How many ships come: more, the more friends its people have, the further from its holder's home it is, and the more often they have been beaten. */
export const helpersFor = (friends: number, reach: number, beaten: number): number => Math.min(MOST_HELPERS, 2 + friends + REACHES[reach]!.help + 2 * beaten);

/** What can be told of a system an enforcer keeps quiet: how close to the end it is, from 0 to 2, and in a few words. */
export const hushOf = (level: number): number => (level >= RESISTANCE_FROM ? 2 : level >= RESISTANCE_FROM / 2 ? 1 : 0);
export const HUSH_WORDS = ['Quiet', 'Too quiet', 'Nobody looks up'] as const;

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
