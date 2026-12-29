import type { Fit } from './fits.ts';

// Specials: the one thing each fit can do when its pilot says so, in the space
// round a system (see field.ts). Nothing uses one by itself, so they are what a
// pilot gains by being there: ships left to fight alone do without.

export interface SpecialInfo {
  name: string;
  /** What it does, in a sentence. */
  text: string;
  /** How long it goes on. */
  lastsMs: number;
  /** How long after it is used until it can be used again. */
  waitMs: number;
}

export const SPECIALS: Record<Fit, SpecialInfo> = {
  cutter: { name: 'Overcharge', text: 'Fires twice as hard for 4 seconds.', lastsMs: 4000, waitMs: 20_000 },
  runner: { name: 'Surge', text: 'Flies nearly twice as fast for 3 seconds.', lastsMs: 3000, waitMs: 14_000 },
  lance: { name: 'Pierce', text: 'One heavy beam at its target, past any Bulwark in the way.', lastsMs: 600, waitMs: 16_000 },
  bulwark: { name: 'Brace', text: 'Takes a quarter of the damage for 4 seconds.', lastsMs: 4000, waitMs: 20_000 },
  flagship: { name: 'Broadside', text: 'Fires at every enemy in range at once for 5 seconds.', lastsMs: 5000, waitMs: 25_000 },
  rigger: { name: 'None', text: 'Builds, and nothing else.', lastsMs: 1, waitMs: 1 },
  tender: { name: 'Restore', text: 'Mends 25 hull at once on itself and every friend beside it.', lastsMs: 600, waitMs: 20_000 },
};

/** How much harder a cutter fires while overcharged. */
export const OVERCHARGE = 2;
/** What a runner's speed, engine and thrusters are multiplied by while it surges. */
export const SURGE = { speed: 1.8, engine: 3, thrusters: 2 };
/** Damage a lance's beam does in all, over as long as it lasts. */
export const PIERCE_DAMAGE = 45;
/** The share of damage that gets through to a braced bulwark. */
export const BRACE = 0.25;
/** Hull a tender's burst mends on each ship. */
export const RESTORE_HULL = 25;
