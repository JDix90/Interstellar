import type { Handling } from './fits.ts';
import type { Point } from './field.ts';
import { REACHES } from './reach.ts';

// Patrols: whoever has a say in a region stops strangers who come through.
// The further from home a convoy is, the likelier (see reach.ts). It is held
// where it was stopped until its pilot chooses: pay the toll, which lets all
// their ships through that region for a while, turn back, or fight. The patrol
// does not fire first. Whoever does not choose is turned back.

export interface Patrol {
  /** Whose ships it has stopped, and at which system. */
  owner: string;
  system: string;
  /** The region it speaks for, by its id. */
  region: string;
  /** How many ships it has left, and how many it came with. */
  left: number;
  size: number;
  /** What it asks to let them through, in credits. */
  toll: number;
  /** When it sends them back if they have not chosen. */
  until: number;
  /** Whether it is being fought. */
  fighting: boolean;
}

/** What a patrol flies. */
export const PATROL: { hull: number; damage: number; range: number; handling: Handling } = { hull: 85, damage: 8, range: 23, handling: { speed: 12, engine: 7, thrusters: 4, turn: 2.2 } };

/** How long there is to choose, and how long a toll, or beating the patrol, keeps the region's others away. Both are stretched by the game's pace. */
export const PATROL_MS = 60_000;
export const TOLL_LASTS_MS = 10 * 60_000;
export const BEATEN_LASTS_MS = 5 * 60_000;
/** Credits for each ship of one destroyed. */
export const PATROL_BOUNTY = 25;
export const MOST_PATROL = 10;

export const patrolSize = (ships: number, reach: number): number => Math.min(MOST_PATROL, Math.max(2, Math.round(ships * REACHES[reach]!.patrol)));
/** What it asks: more for more ships, and further out. */
export const tollFor = (ships: number, reach: number): number => 10 * ships * Math.max(1, reach);

/** Where the ships of a patrol wait: in front of the middle of those it has stopped, between them and the main world. */
export function patrolPosts(of: Point, count: number): Point[] {
  const angle = Math.atan2(of.y, of.x);
  return Array.from({ length: count }, (_, i) => {
    const at = angle + (i - (count - 1) / 2) * 0.16;
    return { x: Math.cos(at) * 38, y: Math.sin(at) * 38 };
  });
}

export const isPatrol = (id: string): boolean => /^g\d+$/.test(id);

export const PATROL_ACTS = ['pay', 'back', 'fight'] as const;
export type PatrolAct = (typeof PATROL_ACTS)[number];
