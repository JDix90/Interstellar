import type { Handling } from './fits.ts';
import { DEN_RAIDERS, DRAWN_RAIDERS, RAIDER, RAIDER_BOUNTY } from './outskirts.ts';
import { createRng, hashString } from './rng.ts';

// What raiders fly, and how good they are at it. There are five kinds, and each
// comes in five levels: one of the fifth takes more than twice as much to
// destroy as one of the first, and hits half as hard again. A system has raiders
// of its own, always the same ones. The further it is from a pilot's home, the
// higher the level of whoever they meet there, and a pilot who has only just
// begun meets the lowest. A band that comes for something of a pilot's brings
// more kinds and higher levels the more that pilot has to their name.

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

const KINDS: Record<RaiderKind, RaiderInfo> = {
  raider: { name: 'Raider', ...RAIDER, handling: RAIDER_HANDLING, bounty: RAIDER_BOUNTY, worth: 1 },
  darter: { name: 'Darter', hull: 32, damage: 6, range: 17, handling: { speed: 18, engine: 10, thrusters: 6, turn: 3 }, bounty: 14, worth: 1 },
  sniper: { name: 'Sniper', hull: 32, damage: 8, range: 32, handling: { speed: 9, engine: 5, thrusters: 3.5, turn: 1.8 }, bounty: 20, worth: 1.5 },
  brute: { name: 'Brute', hull: 135, damage: 10, range: 18, handling: { speed: 8, engine: 4.5, thrusters: 3.5, turn: 1.6 }, bounty: 35, worth: 2.5 },
  captain: { name: 'Captain', hull: 210, damage: 12, range: 24, handling: { speed: 11, engine: 6, thrusters: 4, turn: 2.2 }, bounty: 130, worth: 4 },
};
export const RAIDER_KINDS: readonly RaiderKind[] = ['raider', 'darter', 'sniper', 'brute', 'captain'];

/** How good a raider is, from 1 to 5. */
export type RaiderLevel = 1 | 2 | 3 | 4 | 5;
export const TOP_LEVEL = 5;
/** One of some kind and level, as it is sent and saved: the kind by itself for the first level, and otherwise with the level after it, as in `brute-3`. */
export type RaiderCraft = RaiderKind | `${RaiderKind}-${Exclude<RaiderLevel, 1>}`;
/** What each level has, next to the first. */
const LEVELS: readonly Pick<RaiderInfo, 'hull' | 'damage' | 'bounty' | 'worth'>[] = [
  { hull: 1, damage: 1, bounty: 1, worth: 1 },
  { hull: 1.3, damage: 1.1, bounty: 1.4, worth: 1.2 },
  { hull: 1.6, damage: 1.2, bounty: 1.9, worth: 1.4 },
  { hull: 2, damage: 1.35, bounty: 2.6, worth: 1.65 },
  { hull: 2.4, damage: 1.5, bounty: 3.5, worth: 1.9 },
];
export const craftOf = (kind: RaiderKind, level: number): RaiderCraft => (level <= 1 ? kind : `${kind}-${Math.min(TOP_LEVEL, level) as 2}`);
export const RAIDERS = Object.fromEntries(
  RAIDER_KINDS.flatMap((kind) =>
    LEVELS.map((more, i): [RaiderCraft, RaiderInfo & { kind: RaiderKind; level: number }] => {
      const plain = KINDS[kind];
      return [craftOf(kind, i + 1), { ...plain, kind, level: i + 1, hull: Math.round(plain.hull * more.hull), damage: plain.damage * more.damage, bounty: Math.round(plain.bounty * more.bounty), worth: plain.worth * more.worth }];
    }),
  ),
) as Record<RaiderCraft, RaiderInfo & { kind: RaiderKind; level: number }>;
export const isRaider = (craft: string): craft is RaiderCraft => Object.hasOwn(RAIDERS, craft);

/** The same raider so many levels up, or down. */
export const raised = (craft: RaiderCraft, by: number): RaiderCraft => craftOf(RAIDERS[craft].kind, Math.max(1, RAIDERS[craft].level + by));
/** How much more it takes to destroy one that is so many levels up, and how much harder it hits. */
export function toughOf(craft: RaiderCraft, by: number): { hull: number; damage: number } {
  const [is, as] = [RAIDERS[craft], RAIDERS[raised(craft, by)]];
  return { hull: as.hull / is.hull, damage: as.damage / is.damage };
}
/** What a raider is called, as in "Level 3 Brute". */
export const raiderName = (craft: RaiderCraft): string => (RAIDERS[craft].level > 1 ? `Level ${RAIDERS[craft].level} ${RAIDERS[craft].name}` : RAIDERS[craft].name);

/** What a band of raiders is worth in a fight, in plain raiders, and what destroying them brings. */
export const bandWorth = (band: readonly RaiderCraft[]): number => band.reduce((sum, craft) => sum + RAIDERS[craft].worth, 0);
export const bandBounty = (band: readonly RaiderCraft[]): number => band.reduce((sum, craft) => sum + RAIDERS[craft].bounty, 0);

/** Which raiders are in a band. Those in a save from before there were kinds are all plain ones. */
export const bandOf = ({ left, band }: { left: number; band?: RaiderCraft[] }): RaiderCraft[] => (band?.length === left ? band : Array<RaiderCraft>(left).fill('raider'));

/** How many systems someone has to hold before each kind comes for them. */
export const KIND_FROM: Record<RaiderKind, number> = { raider: 0, darter: 3, sniper: 5, brute: 7, captain: 9 };
/** The highest level that comes for them: one more for every three systems. */
export const topLevel = (systems: number): number => Math.min(TOP_LEVEL, 1 + Math.floor(Math.max(0, systems - 1) / 3));
/** A captain only leads a band worth at least this much. */
export const CAPTAIN_FROM = 8;

/**
 * Puts together a band worth about `worth` plain raiders to go for someone with
 * so many systems: fewer of them, the better they are. `quick` ones are mostly
 * darters, and those met `further` out are so many levels up.
 */
export function gatherBand(worth: number, systems: number, random: () => number, { quick = false, further = 0 } = {}): RaiderCraft[] {
  const band: RaiderCraft[] = [];
  const top = Math.min(TOP_LEVEL, topLevel(systems) + further);
  // Mostly somewhere between: the best are few, and so are the worst of a good band.
  const level = () => Math.max(1, Math.round(top * (0.35 + 0.65 * Math.max(random(), random()))));
  let left = worth;
  if (systems >= KIND_FROM.captain && worth >= CAPTAIN_FROM) {
    const captain = craftOf('captain', Math.min(top, 3));
    band.push(captain);
    left -= RAIDERS[captain].worth;
  }
  while (left > 0) {
    const could = RAIDER_KINDS.filter((kind) => kind !== 'captain' && systems >= KIND_FROM[kind] && KINDS[kind].worth <= left + 0.5);
    const kind = quick && could.includes('darter') && random() < 0.6 ? 'darter' : random() < 0.4 ? 'raider' : could[Math.floor(random() * could.length)] ?? 'raider';
    let craft = craftOf(kind, level());
    while (RAIDERS[craft].level > 1 && RAIDERS[craft].worth > left + 0.5) craft = raised(craft, -1);
    band.push(craft);
    left -= RAIDERS[craft].worth;
  }
  return band;
}

/** Raiders who lie in wait at a signal, or follow ships there, are numbered from here on, clear of those who are drawn to a fight. */
export const AMBUSH_RAIDERS = 300;
const PACK: readonly RaiderKind[] = ['raider', 'darter', 'raider', 'sniper', 'darter', 'brute', 'raider', 'raider', 'darter'];
/** What those who rove, those from a den and those who are drawn to a fight fly. The last are a level up at least, and more the more of them come. */
const ROVE: readonly RaiderKind[] = ['raider', 'raider', 'raider', 'darter', 'darter', 'sniper'];
const DEFEND: readonly RaiderKind[] = ['raider', 'raider', 'raider', 'darter', 'sniper', 'brute'];
const DRAWN: readonly RaiderKind[] = ['raider', 'raider', 'darter', 'sniper', 'brute', 'brute'];
/** How many in a hundred are of the first level, of the second at most, and of the third at most. The rest are of the fourth, and only distance makes a fifth. */
const RANKS = [42, 76, 94];

/**
 * What a raider in a system's outskirts or at a signal flies, by its number and
 * by whose `pack` it is in: always the same. In no pack they are plain ones, but
 * for those at a signal.
 */
export function craftOfRaider(n: number, pack?: number): RaiderCraft {
  // There is one captain at most, who comes first.
  const set = n === AMBUSH_RAIDERS ? 'captain' : n > AMBUSH_RAIDERS ? PACK[(n - AMBUSH_RAIDERS - 1) % PACK.length]! : null;
  if (pack === undefined) return set ?? 'raider';
  const rng = createRng((hashString(`raider|${n}`) ^ pack) >>> 0);
  const roll = rng.int(100);
  const drawn = n >= DRAWN_RAIDERS && n < AMBUSH_RAIDERS;
  const level = 1 + RANKS.filter((most) => roll >= most).length + (drawn ? 1 + Math.floor((n - DRAWN_RAIDERS) / 4) : 0);
  const kinds = n < DEN_RAIDERS ? ROVE : drawn ? DRAWN : DEFEND;
  return craftOf(set ?? kinds[rng.int(kinds.length)]!, level);
}
