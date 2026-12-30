import { createRng, hashString } from './rng.ts';
import type { StarSystem } from './schema.ts';
import { systemDetail, type SystemDetail } from './system.ts';
import { RESOURCES, WORK_YIELDS, workKindsAt, type Resource } from './works.ts';

// What a scan turns up on some worlds, besides what they are like: ground so
// rich that whatever is made there is doubled, something somebody hid and never
// came back for, or raiders who were hoping not to be found. It is seeded from
// the map, so the same for everyone. Main worlds have none: too many people
// have been over them already.

export type WorldFind = 'rich' | 'cache' | 'hideout';
/** How many of a hundred worlds have each. */
const ODDS = { rich: 20, cache: 12, hideout: 10 };
/** The raiders hiding on a world: two near a pilot's home, and more further out, up to so many. */
export const hiding = (reach: number): number => Math.min(4, 2 + reach);

const known = new WeakMap<StarSystem, { seed: number; finds: (WorldFind | null)[] }>();

function findsAt(seed: number, system: StarSystem): (WorldFind | null)[] {
  const before = known.get(system);
  if (before?.seed === seed) return before.finds;
  const finds = systemDetail(seed, system).bodies.map((body, index): WorldFind | null => {
    if (body.main) return null;
    const roll = createRng((hashString(`find|${system.id}|${index}`) ^ seed) >>> 0).int(100);
    if (roll < ODDS.rich) return workKindsAt(seed, system, index).some((kind) => WORK_YIELDS[kind] !== null) ? 'rich' : null;
    return roll < ODDS.rich + ODDS.cache ? 'cache' : roll < ODDS.rich + ODDS.cache + ODDS.hideout ? 'hideout' : null;
  });
  known.set(system, { seed, finds });
  return finds;
}

/** What there is to be found on a world, if anything. */
export const findOn = (seed: number, system: StarSystem, index: number): WorldFind | null => findsAt(seed, system)[index] ?? null;
export const isRich = (seed: number, system: StarSystem, index: number): boolean => findOn(seed, system, index) === 'rich';
/** The worlds of a system on which twice as much is made, by their place among them. */
export const richAt = (seed: number, system: StarSystem): number[] => findsAt(seed, system).flatMap((find, index) => (find === 'rich' ? [index] : []));

/** What is in a hidden cache: some credits, and some of one resource. */
export function cacheOn(seed: number, system: StarSystem, index: number): { credits: number; resource: Resource; amount: number } {
  const rng = createRng((hashString(`cache|${system.id}|${index}`) ^ seed) >>> 0);
  return { credits: 50 + 10 * rng.int(7), resource: rng.pick(RESOURCES), amount: 40 + 10 * rng.int(7) };
}

/** The worlds of a system nothing new can be built on before they are scanned: all but the main one, whose people know it already. */
export const unscanned = (detail: SystemDetail, scanned: readonly number[] = []): number[] => detail.bodies.flatMap((body, index) => (body.main || scanned.includes(index) ? [] : [index]));
/** Whether something new can be built somewhere as far as scans go. Orbit and the belt need none. */
export const isKnown = (detail: SystemDetail, index: number, scanned: readonly number[] = []): boolean => !detail.bodies[index] || detail.bodies[index]!.main || scanned.includes(index);
