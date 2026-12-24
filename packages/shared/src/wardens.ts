import type { Handling } from './fits.ts';
import type { StarSystem } from './schema.ts';
import { TERRAIN_KIND, type BodyKind } from './system.ts';

// The wardens that guard a free system for its people. What they fly suits
// the world they come from, so its terrain says what a pilot will meet there
// and which ships to bring. One cutter beats any one warden, and loses to two.

export type WardenKind = 'sentry' | 'hulk' | 'skimmer' | 'longeye' | 'lurker';

export interface WardenInfo {
  /** One of them, and several. */
  name: string;
  /** What to expect of them, to follow "They are Skimmers: ". */
  text: string;
  hull: number;
  /** Damage dealt each second to a ship in range. */
  damage: number;
  range: number;
  handling: Handling;
  /** It wakes when an enemy comes this close to its post. */
  aggro: number;
  /** Once awake, it gives up on a ship further than this from its post. */
  leash: number;
  /** Asleep, it is seen only by ships within this share of their sensor range. Null if it does not hide. */
  hides: number | null;
}

export const WARDENS: Record<WardenKind, WardenInfo> = {
  sentry: {
    name: 'Sentry',
    text: 'no great strength, and no great weakness.',
    hull: 70,
    damage: 7,
    range: 14,
    handling: { speed: 8, engine: 5, thrusters: 3.5, turn: 1.8 },
    aggro: 30,
    leash: 48,
    hides: null,
  },
  hulk: {
    name: 'Hulk',
    text: 'thickly plated, but slow. Outrun them, or shoot from beyond their reach.',
    hull: 125,
    damage: 5,
    range: 12,
    handling: { speed: 5, engine: 3, thrusters: 3, turn: 1.2 },
    aggro: 30,
    leash: 48,
    hides: null,
  },
  skimmer: {
    name: 'Skimmer',
    text: 'light, but faster than anything except a Runner, and they give chase further than most.',
    hull: 50,
    damage: 9,
    range: 13,
    handling: { speed: 16, engine: 9, thrusters: 5, turn: 2.8 },
    aggro: 30,
    leash: 60,
    hides: null,
  },
  longeye: {
    name: 'Longeye',
    text: 'fragile, but they fire from further off than any ship can. Close in fast, or send a Bulwark ahead.',
    hull: 45,
    damage: 8.5,
    range: 22,
    handling: { speed: 6, engine: 4, thrusters: 3, turn: 1.6 },
    aggro: 30,
    leash: 48,
    hides: null,
  },
  lurker: {
    name: 'Lurker',
    text: 'hidden until they strike, hard and close. A Runner sees them before they wake.',
    hull: 55,
    damage: 9,
    range: 13,
    handling: { speed: 9, engine: 6, thrusters: 4, turn: 2 },
    aggro: 20,
    leash: 40,
    hides: 0.4,
  },
};

export const WARDEN_KINDS = Object.keys(WARDENS) as WardenKind[];

const KIND_ON: Partial<Record<BodyKind, WardenKind>> = { lava: 'hulk', ocean: 'skimmer', ice: 'longeye', jungle: 'lurker' };

/** What a system's wardens fly, by the terrain of its main world. */
export const wardenKindOf = (system: Pick<StarSystem, 'facts'>): WardenKind => KIND_ON[TERRAIN_KIND[system.facts?.terrain ?? ''] ?? 'rocky'] ?? 'sentry';
/** "1 Sentry", "3 Sentries". */
export const wardenNames = (kind: WardenKind, count: number): string => (count === 1 ? WARDENS[kind].name : kind === 'sentry' ? 'Sentries' : `${WARDENS[kind].name}s`);
