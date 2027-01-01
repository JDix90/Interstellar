import type { RaiderCraft } from './raiders.ts';
import { REACHES } from './reach.ts';
import { WORK_YIELDS, depotId, inAction, isPart, isStation, noStock, type Stock, type Work } from './works.ts';

// Raids: raiders do not only stop freighters. Every so often some leave a den
// for a system near it where somebody has built, to break into the depot of
// what is there and carry off what they can. They are seen coming, and they
// look for easy pickings: what is well guarded they leave alone. Ships,
// batteries and the wardens of cities all count, and all fight them. What they
// break into is out of action until it mends, and what they take is in their
// den, for whoever destroys that.

export interface Raid {
  /** The system they are making for, or are at, and the one their den is in. */
  system: string;
  from: string;
  /** The depot they are after, by its id. */
  target: string;
  /** How many of them are left, and what they fly: see bandOf(). */
  left: number;
  band?: RaiderCraft[];
  /** Set once they are there. */
  here?: boolean;
  /** When they get there, and when they have what they came for if nobody has stopped them. */
  comesAt: number;
  until: number;
  /** Set if they are no raiders, but ships of a free people come to help a resistance: see unrest.ts. `from` is then the system they are from. */
  rebels?: true;
  /** Set once those have the city they came for. */
  won?: true;
  /** Who paid them to come, which only the server knows: see deals.ts. */
  paid?: string;
}

/** How long they are seen coming, and how long they then need. Warned by sensors or a watch post, a system's holder has twice as long. */
export const RAID_WARNING_MS = 45_000;
export const SACK_MS = 45_000;
/** About how long there is between raids on one player's systems, and the least there is however many they have. Raids on whoever is away are rarer. */
export const SACK_GAP_MS = 6 * 60_000;
export const SACK_GAP_LEAST_MS = 150_000;
export const AWAY_GAP = 3;
/** They leave a player alone who holds fewer systems than this. */
export const RAIDED_FROM = 2;

/** How long until raiders next look for something of a player's to raid. */
export const sackGap = (systems: number, here: boolean, random: () => number): number =>
  Math.max(SACK_GAP_LEAST_MS, SACK_GAP_MS / (1 + Math.max(0, systems - RAIDED_FROM) / 6)) * (here ? 1 : AWAY_GAP) * (0.75 + random() * 0.5);

/** What in a system raiders would go for: whatever makes or holds something, and what has been added to a shipyard. */
export const raidable = (works: readonly Work[]): Work[] => works.filter((work) => inAction(work) && (isPart(work.kind) || !isStation(work.kind)));

/** How many raiders come for a system: more, the more there is, and further out. */
export const sackersFor = (works: readonly Work[], reach: number): number =>
  Math.min(8, 2 + Math.floor(raidable(works).reduce((sum, { level }) => sum + level, 0) / 4) + REACHES[reach]!.help);

/**
 * How strong a band they send, in plain raiders. An empire is worth more to
 * them the larger it is, and the more dens there are about, but a place with
 * little in it never draws more than twice as many as it would have by itself.
 */
export const MOST_SACKERS = 15;
export function sackStrength(works: readonly Work[], reach: number, systems: number, dens: number): number {
  const base = sackersFor(works, reach);
  return Math.min(MOST_SACKERS, base + Math.min(base, Math.floor(Math.max(0, systems - 2) / 3) + Math.max(0, dens - 1)));
}
/** How much of that comes: no two raids are alike. */
export const sackShare = (random: () => number): number => 0.7 + random() * 0.6;

/** How much a system's guards count for, each battery, warden and ship as one and a fortress as five, before raiders turn round at the sight of them. */
export const putsOff = (guards: number, raiders: number): boolean => guards >= raiders;

/** What raiders carry off from the depot of something, for each level it has. */
export const SACK_STOCK = 20;
export function haulFrom({ kind, level }: Pick<Work, 'kind' | 'level'>): Stock {
  return { ...noStock(), [WORK_YIELDS[kind] ?? (isPart(kind) ? 'fuel' : 'food')]: SACK_STOCK * level };
}

/** Of a system's works, the one raiders choose: the largest, or the first of those. */
export const prizeOf = (works: readonly Work[]): string | null => {
  const [best] = raidable(works).sort((a, b) => b.level - a.level || a.body - b.body || a.kind.localeCompare(b.kind));
  return best ? depotId(best) : null;
};
