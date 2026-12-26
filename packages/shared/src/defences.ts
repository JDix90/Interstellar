import type { Point } from './field.ts';
import { createRng, hashString } from './rng.ts';

// The defences of a held system: one battery for each level, fixed in place
// round its main world. A battery fires on its holder's enemies that come in
// range, never chases them, and does not mend by itself: its holder pays for
// repairs. One destroyed is a level lost. While any stands, enemy ships can
// wait at the edge of the system, but neither besiege it nor cut its supply.
//
// One battery beats any one ship, and loses to most pairs. They stand far
// enough apart that a pilot who picks a side meets one at a time; ships left
// to fight by themselves (see battle.ts) face all of them at once.

export const BATTERY = {
  hull: 120,
  /** Damage dealt each second to a ship in range. */
  damage: 10,
  /** Further than any ship can fire. */
  range: 32,
} as const;

/** How far out batteries stand. */
const BATTERY_RADIUS = 22;

/** Defences cannot be added to or repaired until this long after a battery was last hit. */
export const UNDER_FIRE_MS = 10_000;

/** Where a system's batteries stand, for as many as it can have: the same places every time, for a given map. */
export function batteryPosts(seed: number, systemId: string, count: number): Point[] {
  const turn = createRng((hashString(`batteries|${systemId}`) ^ seed) >>> 0).range(0, Math.PI * 2);
  return Array.from({ length: count }, (_, i) => {
    const angle = turn + (i / count) * Math.PI * 2;
    return { x: Math.cos(angle) * BATTERY_RADIUS, y: Math.sin(angle) * BATTERY_RADIUS };
  });
}

/** Whether a unit in a field is a battery, by its id. */
export const isBattery = (id: string): boolean => /^b\d+$/.test(id);
