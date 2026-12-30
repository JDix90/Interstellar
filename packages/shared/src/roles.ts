import { MAX_DEFENCE } from './game.ts';
import type { Population } from './population.ts';
import type { StarSystem } from './schema.ts';
import { isKnown, isRich } from './finds.ts';
import { systemDetail } from './system.ts';
import { MAX_LEVEL, RESOURCES, hasSettlers, roomAt, workKindsAt, workersOf, workersUsed, type GroundKind, type Price, type Resource, type Stock, type Work } from './works.ts';

// What a system can be told to be, so that it needs no more telling. It builds
// what its role calls for by itself, one thing at a time and at the usual price,
// but only from what its holder has to spare: see SPARE for what is left alone.

export const ROLES = ['mining', 'farming', 'fuel', 'watch'] as const;
export type Role = (typeof ROLES)[number];
export const isRole = (value: unknown): value is Role => ROLES.includes(value as Role);

/** What a system with a role never spends, so that its holder always has some to use. */
export const SPARE: Price & Stock = { credits: 200, ore: 60, fuel: 60, food: 60 };

const DIGS: Record<Exclude<Role, 'watch'>, Extract<GroundKind, 'mine' | 'farm' | 'skimmer'>> = { mining: 'mine', farming: 'farm', fuel: 'skimmer' };

export const ROLE_INFO: Record<Role, { name: string; text: string }> = {
  mining: { name: 'Mining', text: 'Builds mines by itself, and cities for their workers.' },
  farming: { name: 'Farming', text: 'Builds farms by itself, and cities for their workers.' },
  fuel: { name: 'Fuel', text: 'Builds fuel skimmers by itself, and cities for their workers.' },
  watch: { name: 'Watch post', text: 'Adds and repairs batteries by itself, and warns you of enemies on their way there.' },
};

/** The roles a system can have: one for each resource its worlds can give, and a watch post anywhere. */
export function rolesAt(seed: number, system: StarSystem): Role[] {
  const detail = systemDetail(seed, system);
  const kinds = new Set(Array.from({ length: detail.bodies.length + 1 }, (_, i) => workKindsAt(seed, system, i)).flat());
  return ROLES.filter((role) => role === 'watch' || kinds.has(DIGS[role]));
}

/** What a system with a role would build next on its worlds, or null if it wants nothing more, or nothing more on those that have been scanned. Rich ground comes first. A watch post builds nothing there. */
export function nextForRole(seed: number, system: StarSystem, population: Population, works: readonly Work[], role: Role, scanned: readonly number[] = []): { body: number; kind: GroundKind; level: number } | null {
  if (role === 'watch') return null;
  const detail = systemDetail(seed, system);
  const kind = DIGS[role];
  const places = Array.from({ length: detail.bodies.length + 1 }, (_, body) => body).filter((body) => isKnown(detail, body, scanned)).sort((a, b) => Number(isRich(seed, system, b)) - Number(isRich(seed, system, a)) || a - b);
  /** The least built of what stands, or a new one where there is room: those come first, being cheapest. */
  const best = (of: GroundKind): { body: number; kind: GroundKind; level: number } | null => {
    const free = places.find((body) => {
      if (!workKindsAt(seed, system, body).includes(of) || works.some((work) => work.body === body && work.kind === of)) return false;
      if (of === 'city' && !detail.bodies[body]!.main && !hasSettlers(system, works)) return false;
      // The main world keeps a place for a city.
      const here = works.filter((work) => work.body === body);
      const kept = of !== 'city' && detail.bodies[body]?.main && !here.some((work) => work.kind === 'city') ? 1 : 0;
      return here.length < roomAt(detail, body, works) - kept;
    });
    if (free !== undefined) return { body: free, kind: of, level: 1 };
    const [least] = works.filter((work) => work.kind === of && !work.hurt && work.level < MAX_LEVEL).sort((a, b) => a.level - b.level || a.body - b.body);
    return least ? { body: least.body, kind: of, level: least.level + 1 } : null;
  };
  const wanted = best(kind);
  if (!wanted) return null;
  return workersUsed(works) < workersOf(population, works) ? wanted : best('city');
}

/** Whether a price can be paid from what a player has to spare. */
export const canSpare = (price: Partial<Stock> & { credits?: number }, credits: number, stock: Stock): boolean =>
  credits - (price.credits ?? 0) >= SPARE.credits && RESOURCES.every((resource: Resource) => (price[resource] ?? 0) === 0 || stock[resource] - price[resource]! >= SPARE[resource]);

/** Whether a watch post wants another battery. */
export const wantsBattery = (batteries: number): boolean => batteries < MAX_DEFENCE;
