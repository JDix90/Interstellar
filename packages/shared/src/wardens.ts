import type { Handling } from './fits.ts';
import type { StarSystem } from './schema.ts';
import { TERRAIN_KIND, type BodyKind } from './system.ts';

// The wardens that guard a free system for its people. What they fly suits
// the world they come from, so its terrain says what a pilot will meet there
// and which ships to bring. One cutter beats any one warden, and loses to two.

/**
 * How something fires heavy shots. Each falls on a marked place a moment after
 * it is fired, on everything there, so ships that keep moving can be gone by
 * then. They are part of the damage a gun does, not more of it: a `share` of
 * it, saved up and sent once `everyMs`. Against one ship that sits still it
 * comes to the same.
 */
export interface Shelling {
  everyMs: number;
  share: number;
}
/** How long a heavy shot is on its way, with the place it will fall marked, and how far from there it reaches. */
export const SHELL_MS = 2000;
export const SHELL_RADIUS = 6;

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
  /** Whether some of its damage comes as heavy shots, which can be dodged. */
  shells: Shelling | null;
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
    range: 22,
    handling: { speed: 8, engine: 5, thrusters: 3.5, turn: 1.8 },
    shells: null,
    aggro: 36,
    leash: 56,
    hides: null,
  },
  hulk: {
    name: 'Hulk',
    text: 'thickly plated, but slow, with heavy shots. Keep moving, or shoot from beyond their reach.',
    hull: 125,
    damage: 5,
    range: 19,
    handling: { speed: 5, engine: 3, thrusters: 3, turn: 1.2 },
    shells: { everyMs: 7000, share: 0.6 },
    aggro: 36,
    leash: 56,
    hides: null,
  },
  skimmer: {
    name: 'Skimmer',
    text: 'light, but faster than anything except a Runner, and they give chase further than most.',
    hull: 50,
    damage: 9,
    range: 21,
    handling: { speed: 16, engine: 9, thrusters: 5, turn: 2.8 },
    shells: null,
    aggro: 36,
    leash: 68,
    hides: null,
  },
  longeye: {
    name: 'Longeye',
    text: 'fragile, but they fire from further off than any ship can, heavy shots among them. Close in fast, or send a Bulwark ahead.',
    hull: 45,
    damage: 8.5,
    range: 35,
    handling: { speed: 6, engine: 4, thrusters: 3, turn: 1.6 },
    shells: { everyMs: 6000, share: 0.3 },
    aggro: 36,
    leash: 56,
    hides: null,
  },
  lurker: {
    name: 'Lurker',
    text: 'hidden until they strike, hard and close. A Runner sees them before they wake.',
    hull: 55,
    damage: 9,
    range: 21,
    handling: { speed: 9, engine: 6, thrusters: 4, turn: 2 },
    shells: null,
    aggro: 22,
    leash: 44,
    hides: 0.4,
  },
};

export const WARDEN_KINDS = Object.keys(WARDENS) as WardenKind[];

const KIND_ON: Partial<Record<BodyKind, WardenKind>> = { lava: 'hulk', ocean: 'skimmer', ice: 'longeye', jungle: 'lurker' };

/** What a system's wardens fly, by the terrain of its main world. */
export const wardenKindOf = (system: Pick<StarSystem, 'facts'>): WardenKind => KIND_ON[TERRAIN_KIND[system.facts?.terrain ?? ''] ?? 'rocky'] ?? 'sentry';
/** "1 Sentry", "3 Sentries". */
export const wardenNames = (kind: WardenKind, count: number): string => (count === 1 ? WARDENS[kind].name : kind === 'sentry' ? 'Sentries' : `${WARDENS[kind].name}s`);
