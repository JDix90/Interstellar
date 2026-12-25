import { MAX_DEFENCE } from './game.ts';
import type { WardenInfo } from './wardens.ts';

// Wild systems: what the Tide leaves behind. A system it takes is free, but
// its wardens have turned: they are far tougher, and answer to nobody, so
// there is no winning them over. What it carried off lies in the outskirts
// where its breakers gathered, with some of them still there to guard it.
// Anyone may fly in and recover that, whether or not they take the system;
// taking the system ends its wildness.

export interface Wild {
  system: string;
  /** The Tide that took it. */
  tide: number;
  /** Credits to be had from what it carried off. 0 once that has been recovered. */
  worth: number;
  /** How many breakers still guard that. */
  breakers: number;
  /** Whether someone has taken the system since. Its wardens are gone, but what is in the outskirts is still there. */
  taken: boolean;
}

/** How much tougher the wardens of a wild system are, and how much harder they hit: enough that a lone cutter loses to any of them, and two beat it. */
export const WILD_HULL = 2;
export const WILD_DAMAGE = 1.5;
export const wildWarden = <T extends Pick<WardenInfo, 'hull' | 'damage'>>(info: T): T => ({ ...info, hull: info.hull * WILD_HULL, damage: info.damage * WILD_DAMAGE });

/** The most breakers that stay behind. */
export const MAX_STAYING = 3;
/** How long a ship must stay beside what the Tide carried off to recover it. */
export const RECOVER_MS = 6000;

/** Credits in what the Tide carried off: more from a system that pays more, and that had more batteries. */
export const wreckWorth = (pays: number, batteries: number): number => 40 + Math.round(15 * pays) + 25 * Math.min(MAX_DEFENCE, batteries);
