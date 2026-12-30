import type { RaiderCraft } from './raiders.ts';
import type { Craft } from './natives.ts';

// Pleas: raiders do not only go for what players have built. The peoples of
// the free systems have stores too, traders most of all, and dens near them.
// Now and then a band sets out that is more than their wardens can keep off,
// and they ask whoever is near for help. Everyone can see it, and anyone who
// is not their enemy can come: the wardens fight on their side. Whoever has
// ships there when the raiders are beaten has their trust for it. If nobody
// comes the raiders fill their holds, and what they took is in their den.
// A people are never destroyed by it.

export interface Plea {
  /** The system whose people ask for help, and the one the raiders' den is in. */
  system: string;
  from: string;
  /** Who is left of the band. */
  band: RaiderCraft[];
  /** Set once they are there. */
  here?: boolean;
  /** When they get there, and when they have what they came for if nobody has stopped them. */
  comesAt: number;
  until: number;
  /** Ids of the pilots who have destroyed some of them. */
  helpers?: string[];
}

/** How long there is between one plea and the next, how long they are seen coming, and how long they then need. All are stretched by the game's pace. */
export const PLEA_GAP = { soonest: 4 * 60_000, latest: 7 * 60_000 };
export const PLEA_WARNING_MS = 100_000;
export const PLEA_MS = 60_000;
/** Nobody is asked who has fewer systems than this, and only peoples within so many steps of what somebody holds. */
export const PLEA_FROM = 2;
export const PLEA_STEPS = 2;
/** How many there can be at once, by how many pilots are playing. */
export const mostPleas = (pilots: number): number => Math.min(3, 1 + Math.floor(pilots / 3));

/** Trust earned by everyone who helped to drive the raiders off. */
export const PLEA_TRUST = 5;
/** Trust earned from peoples next door to a den by destroying it, as they sleep sounder too. */
export const NEAR_DEN_TRUST = 4;
/** What a people who counted on somebody think less of them for not coming, if they were there to be asked. It never ends an alliance. */
export const LET_DOWN_TRUST = 3;
/** What raiders carry off from a people nobody helped. */
export const PLEA_LOOT = 40;

/** How likely raiders are to choose a people, next to the others: traders have the most to take. */
export const temptation = (craft: Craft): number => (craft === 'traders' ? 4 : 1);

/** How strong a band comes, in plain raiders: always more than the wardens could see to by themselves. */
export const pleaStrength = (wardens: number, reach: number, random: () => number): number => wardens + 1 + reach + Math.floor(random() * 2);
