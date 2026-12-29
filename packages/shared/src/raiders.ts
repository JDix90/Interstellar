import type { Handling } from './fits.ts';
import { RAIDER, RAIDER_BOUNTY } from './outskirts.ts';

// What raiders fly. Those who rove a system's outskirts, come out of a den to
// defend it or join the fight for one, all fly the same plain ship. A band that comes for something,
// be it a freighter, a depot or ships at a signal, brings others too: more
// kinds, and more of them, the more its prey has to its name.

/**
 * raider: the plain one.
 * darter: quick, and breaks easily. Bands that go for freighters are mostly these.
 * sniper: outranges everything but a Flagship, and has hardly any hull.
 * brute: slow, with three times the hull. It has to get close.
 * captain: leads the largest bands, and has a price on their head.
 */
export type RaiderKind = 'raider' | 'darter' | 'sniper' | 'brute' | 'captain';

export const RAIDER_HANDLING: Handling = { speed: 11, engine: 6, thrusters: 4, turn: 2.2 };

export interface RaiderInfo {
  name: string;
  hull: number;
  damage: number;
  range: number;
  handling: Handling;
  /** Credits for destroying one. */
  bounty: number;
  /** How many plain raiders it is worth in a fight. */
  worth: number;
}

export const RAIDERS: Record<RaiderKind, RaiderInfo> = {
  raider: { name: 'Raider', ...RAIDER, handling: RAIDER_HANDLING, bounty: RAIDER_BOUNTY, worth: 1 },
  darter: { name: 'Darter', hull: 32, damage: 6, range: 17, handling: { speed: 18, engine: 10, thrusters: 6, turn: 3 }, bounty: 14, worth: 1 },
  sniper: { name: 'Sniper', hull: 32, damage: 8, range: 32, handling: { speed: 9, engine: 5, thrusters: 3.5, turn: 1.8 }, bounty: 20, worth: 1.5 },
  brute: { name: 'Brute', hull: 135, damage: 10, range: 18, handling: { speed: 8, engine: 4.5, thrusters: 3.5, turn: 1.6 }, bounty: 35, worth: 2.5 },
  captain: { name: 'Captain', hull: 210, damage: 12, range: 24, handling: { speed: 11, engine: 6, thrusters: 4, turn: 2.2 }, bounty: 130, worth: 4 },
};
export const RAIDER_KINDS: readonly RaiderKind[] = ['raider', 'darter', 'sniper', 'brute', 'captain'];
export const isRaiderKind = (kind: string): kind is RaiderKind => Object.hasOwn(RAIDERS, kind);

/** What a band of raiders is worth in a fight, in plain raiders, and what destroying them brings. */
export const bandWorth = (band: readonly RaiderKind[]): number => band.reduce((sum, kind) => sum + RAIDERS[kind].worth, 0);
export const bandBounty = (band: readonly RaiderKind[]): number => band.reduce((sum, kind) => sum + RAIDERS[kind].bounty, 0);

/** Which raiders are in a band. Those in a save from before there were kinds are all plain ones. */
export const bandOf = ({ left, band }: { left: number; band?: RaiderKind[] }): RaiderKind[] => (band?.length === left ? band : Array<RaiderKind>(left).fill('raider'));

/** How many systems someone has to hold before each kind comes for them. */
export const KIND_FROM: Record<RaiderKind, number> = { raider: 0, darter: 3, sniper: 5, brute: 7, captain: 9 };
/** A captain only leads a band worth at least this much. */
export const CAPTAIN_FROM = 8;

/** Puts together a band worth about `worth` plain raiders to go for someone with so many systems. `quick` ones are mostly darters. */
export function gatherBand(worth: number, systems: number, random: () => number, quick = false): RaiderKind[] {
  const band: RaiderKind[] = [];
  let left = worth;
  if (systems >= KIND_FROM.captain && worth >= CAPTAIN_FROM) {
    band.push('captain');
    left -= RAIDERS.captain.worth;
  }
  while (left > 0) {
    const could = RAIDER_KINDS.filter((kind) => kind !== 'captain' && systems >= KIND_FROM[kind] && RAIDERS[kind].worth <= left + 0.5);
    const kind = quick && could.includes('darter') && random() < 0.6 ? 'darter' : random() < 0.4 ? 'raider' : could[Math.floor(random() * could.length)] ?? 'raider';
    band.push(kind);
    left -= RAIDERS[kind].worth;
  }
  return band;
}

/** Raiders who lie in wait at a signal, or follow ships there, are numbered from here on, clear of those who are drawn to a fight. */
export const AMBUSH_RAIDERS = 300;
const PACK: readonly RaiderKind[] = ['raider', 'darter', 'raider', 'sniper', 'darter', 'brute', 'raider', 'raider', 'darter'];
/** What a raider in a system's outskirts or at a signal flies, by its number. */
export const kindOfRaider = (n: number): RaiderKind => {
  if (n < AMBUSH_RAIDERS) return 'raider';
  // There is one captain at most, who comes first.
  return n === AMBUSH_RAIDERS ? 'captain' : PACK[(n - AMBUSH_RAIDERS - 1) % PACK.length]!;
};
