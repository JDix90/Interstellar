import type { Point } from './field.ts';
import type { Handling } from './fits.ts';
import { createRng, hashString } from './rng.ts';
import type { Shelling } from './wardens.ts';

// Breakers: what the Tide sends against a system it strikes (see tide.ts).
// They gather in its outskirts, where a pilot can fly out and fight them, and
// then come in for its ships and batteries. One cutter or one battery beats
// one breaker, and loses to two.

export const BREAKER: { hull: number; damage: number; range: number; handling: Handling; shells: Shelling; sight: number; chase: number } = {
  hull: 80,
  /** Damage dealt each second to whatever it is firing at. */
  damage: 8,
  range: 22,
  handling: { speed: 11, engine: 6, thrusters: 4, turn: 2 },
  shells: { everyMs: 8000, share: 0.4 },
  /** While they gather they go for ships in the outskirts this close to them, and give up on one further off than `chase`. */
  sight: 40,
  chase: 66,
};

/** How far out they gather: well beyond the haven. */
const MUSTER_RADIUS = 122;

/** Where in a system's outskirts the breakers of a given Tide gather. */
export function breakerMuster(seed: number, systemId: string, tide: number): Point {
  const angle = createRng((hashString(`tide|${tide}|${systemId}`) ^ seed) >>> 0).range(0, Math.PI * 2);
  return { x: Math.cos(angle) * MUSTER_RADIUS, y: Math.sin(angle) * MUSTER_RADIUS };
}

/** Where the people who got away from a system the Tide took are waiting: well clear of where its breakers gathered. */
export function refugeAt(seed: number, systemId: string, tide: number): Point {
  const { x, y } = breakerMuster(seed, systemId, tide);
  const turn = createRng((hashString(`refuge|${tide}|${systemId}`) ^ seed) >>> 0).next() < 0.5 ? 1.9 : -1.9;
  return { x: x * Math.cos(turn) - y * Math.sin(turn), y: x * Math.sin(turn) + y * Math.cos(turn) };
}

/** Whether a unit in a field is a breaker, by its id. */
export const isBreaker = (id: string): boolean => /^t\d+$/.test(id);
