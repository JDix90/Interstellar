import type { RouteGraph } from './route.ts';

// Relics: a handful of things older than any empire, each resting at a system.
// Whoever holds that system wields the relic, for as long as they hold it and
// keep it supplied. A ship can take a relic aboard and carry it elsewhere,
// which is the only way to keep one out of reach or to bring one home; a
// relic does nothing while it is carried, and if the ship is lost it falls to
// the system where that happened, for whoever holds or takes it.

export type RelicPower = 'lantern' | 'anvil' | 'crown' | 'compass' | 'anchor';

export interface RelicKind {
  power: RelicPower;
  name: string;
  /** What it does for whoever wields it, as a sentence. */
  effect: string;
  /** What is told of it. */
  lore: string;
}

/** Extra ships the Anvil lets a fleet have. */
export const ANVIL_SHIPS = 3;
/** How much more Renown the Crown's wielder earns for each system they hold, or help hold, against the Tide. */
export const CROWN_RENOWN = 1.5;
/** How long the Compass's wielder's ships take over any journey, against anyone else's. */
export const COMPASS_TIME = 0.75;

export const RELICS: readonly RelicKind[] = [
  { power: 'lantern', name: 'The Lantern', effect: 'The system it rests at supplies your systems as a second capital does, and never goes dark.', lore: 'A caged star, no larger than a house, lit before the first ships flew. Its keepers left no names, only a rule cut into the frame: never let it go out.' },
  { power: 'anvil', name: 'The Anvil', effect: `Your fleet may have ${ANVIL_SHIPS} more ships.`, lore: 'A foundry that works by itself. Hulls laid across it come away without a seam, and nobody has found what drives its hammer, or who set it going.' },
  { power: 'crown', name: 'The Crown', effect: 'You earn 50% more Renown for every system you hold, or help an ally hold, against the Tide.', lore: 'A ring of spires round an empty throne. Each people that found it added a spire of their own, and each was sure that it had been made for them.' },
  { power: 'compass', name: 'The Compass', effect: 'Your ships make every journey in three quarters of the time.', lore: 'Three great rings, always turning, that never point the same way twice. Pilots who steer by them arrive sooner than the distance allows.' },
  { power: 'anchor', name: 'The Anchor', effect: 'The Tide passes over the system it rests at, which then earns no Renown either, and sends one Breaker fewer, but at least one, against each of your others.', lore: 'A weight on a chain that ends in empty space. Whatever holds the other end has not let go, and the Tide will not come near it.' },
];

export const relicKind = (power: RelicPower): RelicKind => RELICS.find((kind) => kind.power === power)!;

/** One relic, and where it is. */
export interface Relic {
  id: RelicPower;
  /** The system it rests at. While it is carried, the one it was taken from. */
  at: string;
  /** The ship carrying it, or null while it rests. */
  carrier: string | null;
}

/** Maps smaller than this have no relics; larger ones have one for each this many systems, up to all of them. */
export const SYSTEMS_PER_RELIC = 40;

/**
 * Where a map's relics first rest: spread as far from each other as can be,
 * at systems of the second rank where there are enough, so that nobody is
 * born holding one. The same map always gives the same places.
 */
export function relicSites(graph: RouteGraph, tierOf: (system: string) => number, seed: number): string[] {
  const count = Math.min(RELICS.length, Math.floor(graph.ids.length / SYSTEMS_PER_RELIC));
  if (count === 0) return [];
  let candidates = graph.ids.map((_, i) => i).filter((i) => tierOf(graph.ids[i]!) === 2);
  if (candidates.length < count) candidates = graph.ids.map((_, i) => i);
  const chosen = [candidates[Math.abs(Math.floor(seed)) % candidates.length]!];
  while (chosen.length < count) {
    let best = -1;
    let bestGap = -1;
    for (const i of candidates) {
      const gap = Math.min(...chosen.map((c) => Math.hypot(graph.x[i]! - graph.x[c]!, graph.y[i]! - graph.y[c]!)));
      if (gap > bestGap) {
        bestGap = gap;
        best = i;
      }
    }
    chosen.push(best);
  }
  return chosen.map((i) => graph.ids[i]!);
}

/**
 * Who wields a relic: the holder of the system it rests at, unless it is being
 * carried or that system has gone dark. The Lantern keeps its own system lit,
 * so it is never lost that way.
 */
export function relicWielder(relic: Relic, holderOf: (system: string) => string | undefined, isDark: (system: string) => boolean): string | null {
  if (relic.carrier !== null) return null;
  const holder = holderOf(relic.at);
  if (holder === undefined) return null;
  return relic.id !== 'lantern' && isDark(relic.at) ? null : holder;
}
