// What a pilot is known for. Everything here is counted from what really
// happened, for as long as they are in the galaxy. There is nothing to choose:
// a pilot can be known for all of it, and it changes nothing but what they are
// called.

export const DEEDS = {
  /** Something brought back from a signal. */
  signal: 'explorer',
  /** Something found in the outskirts of a system. */
  find: 'explorer',
  /** A work or a level of one finished. */
  work: 'industrialist',
  /** A load that got home while they were there. */
  load: 'industrialist',
  /** A raider destroyed. */
  raider: 'commander',
  /** A system taken by force of arms. */
  system: 'commander',
  /** A people who became allies. */
  friend: 'diplomat',
  /** A people who joined of their own will. */
  joined: 'diplomat',
  /** A system that held against the Tide. */
  held: 'protector',
  /** A freighter saved, or raiders driven off from what is built. */
  saved: 'protector',
} as const;
export type Deed = keyof typeof DEEDS;
export type Calling = (typeof DEEDS)[Deed];
export type Tally = Partial<Record<Deed, number>>;

/** What each deed counts for towards what it makes a pilot known for. */
export const DEED_WORTH: Record<Deed, number> = { signal: 4, find: 1, work: 2, load: 1, raider: 1, system: 5, friend: 5, joined: 5, held: 5, saved: 3 };
export const CALLINGS: readonly Calling[] = ['explorer', 'industrialist', 'commander', 'diplomat', 'protector'];

/** What it takes to be called one at all, a known one, and a famed one. */
export const RANKS = [10, 50, 200] as const;
const RANK_NAMES = ['', '', 'known ', 'famed '];

export interface Known {
  calling: Calling;
  points: number;
  /** From 0, for nothing yet, to 3. */
  rank: number;
  /** What the next rank takes, or null at the highest. */
  next: number | null;
}

export const isDeed = (value: string): value is Deed => Object.hasOwn(DEEDS, value);

/** How a pilot stands in each of the things there are to be known for. */
export function callingsOf(tally: Tally): Known[] {
  return CALLINGS.map((calling) => {
    const points = (Object.keys(DEEDS) as Deed[]).reduce((sum, deed) => sum + (DEEDS[deed] === calling ? (tally[deed] ?? 0) * DEED_WORTH[deed] : 0), 0);
    const rank = RANKS.filter((least) => points >= least).length;
    return { calling, points, rank, next: RANKS[rank] ?? null };
  });
}

/** What somebody of a rank is called: "known explorer". */
export const callingName = ({ calling, rank }: Pick<Known, 'calling' | 'rank'>): string => `${RANK_NAMES[rank]}${calling}`;

/** What a pilot is known for above all, or null while it is nothing. */
export function knownFor(tally: Tally): Known | null {
  const best = callingsOf(tally).reduce((a, b) => (b.points > a.points ? b : a));
  return best.rank > 0 ? best : null;
}

const DEED_WORDS: Record<Deed, [one: string, more: string]> = {
  signal: ['a signal looked into', 'signals looked into'],
  find: ['a find in the outskirts', 'finds in the outskirts'],
  work: ['something built', 'things built'],
  load: ['a load brought home', 'loads brought home'],
  raider: ['a raider destroyed', 'raiders destroyed'],
  system: ['a system taken', 'systems taken'],
  friend: ['a people befriended', 'peoples befriended'],
  joined: ['a people who joined you', 'peoples who joined you'],
  held: ['a system held against the Tide', 'systems held against the Tide'],
  saved: ['a raid beaten off', 'raids beaten off'],
};
/** What was done between two counts, in words, the rarest things first. */
export function deedsSince(before: Tally, after: Tally): string[] {
  return (Object.keys(DEEDS) as Deed[])
    .map((deed) => ({ deed, n: (after[deed] ?? 0) - (before[deed] ?? 0) }))
    .filter(({ n }) => n > 0)
    .sort((a, b) => DEED_WORTH[b.deed] - DEED_WORTH[a.deed])
    .map(({ deed, n }) => (n === 1 ? DEED_WORDS[deed][0] : `${n} ${DEED_WORDS[deed][1]}`));
}
