import { createRng, type Rng } from './rng.ts';
import type { StarSystem, Tier } from './schema.ts';

export type BodyKind =
  | 'temperate'
  | 'ocean'
  | 'desert'
  | 'ice'
  | 'lava'
  | 'jungle'
  | 'city'
  | 'rocky'
  | 'barren'
  | 'gas';

export const BODY_LABEL: Record<BodyKind, string> = {
  temperate: 'Temperate world',
  ocean: 'Ocean world',
  desert: 'Desert world',
  ice: 'Ice world',
  lava: 'Volcanic world',
  jungle: 'Jungle world',
  city: 'City world',
  rocky: 'Rocky world',
  barren: 'Barren rock',
  gas: 'Gas giant',
};

export interface Star {
  name: string;
  /** Plain description, for example "Yellow star". */
  kind: string;
  color: string;
  /** Relative size; 1 is a typical yellow star. */
  radius: number;
}

export interface Body {
  name: string;
  kind: BodyKind;
  /** Orbital distance in astronomical units. Bodies are listed innermost first. */
  orbit: number;
  /** Relative radius; 1 is a typical rocky world. */
  radius: number;
  moons: number;
  rings: boolean;
  /** The world the system is known for. Exactly one per system. */
  main: boolean;
  /** Seed for the body's surface pattern. */
  seed: number;
  /** Starting position around its orbit, from 0 to 1. */
  phase: number;
}

export interface SystemDetail {
  stars: Star[];
  bodies: Body[];
  /** An asteroid belt sits outside the body at this index, or null for none. */
  beltAfter: number | null;
}

const STAR_KINDS = [
  { kind: 'Red dwarf', color: '#ff8a5c', radius: 0.7, weight: 30 },
  { kind: 'Orange star', color: '#ffb36b', radius: 0.85, weight: 25 },
  { kind: 'Yellow star', color: '#ffe9a8', radius: 1, weight: 28 },
  { kind: 'White star', color: '#f4f6ff', radius: 1.15, weight: 12 },
  { kind: 'Blue giant', color: '#a9c4ff', radius: 1.6, weight: 5 },
];

/** The main world's look follows the terrain already listed in its facts. */
const TERRAIN_KIND: Record<string, BodyKind> = {
  'Open plains': 'temperate',
  'Mountain chains': 'temperate',
  'Shallow seas': 'ocean',
  Archipelagos: 'ocean',
  'Dune fields': 'desert',
  'Canyon lands': 'desert',
  'Salt flats': 'desert',
  Rainforest: 'jungle',
  'Fungal forest': 'jungle',
  'Ice shelves': 'ice',
  'Volcanic ridges': 'lava',
  'City sprawl': 'city',
};

const INNER_KINDS: BodyKind[] = ['lava', 'barren', 'barren', 'desert', 'rocky'];
const MIDDLE_KINDS: BodyKind[] = ['rocky', 'desert', 'ice', 'barren', 'gas'];
const OUTER_KINDS: BodyKind[] = ['gas', 'gas', 'ice', 'ice', 'barren'];
const BODY_COUNT: Record<Tier, [number, number]> = { 1: [5, 9], 2: [4, 8], 3: [3, 7], 4: [2, 6] };

/** FNV-1a, so each system id gets its own stable random stream. */
function hashString(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function pickStar(rng: Rng) {
  const total = STAR_KINDS.reduce((sum, s) => sum + s.weight, 0);
  let roll = rng.next() * total;
  for (const star of STAR_KINDS) {
    roll -= star.weight;
    if (roll < 0) return star;
  }
  return STAR_KINDS[0]!;
}

const round = (v: number, dp: number) => {
  const f = 10 ** dp;
  return Math.round(v * f) / f;
};

/**
 * Suns, worlds and moons of a star system. Uses the system's own `detail` if
 * the map data supplies one; otherwise builds one from the galaxy seed and the
 * system id, so every client and the server see the same system.
 */
export function systemDetail(galaxySeed: number, system: StarSystem): SystemDetail {
  if (system.detail) return system.detail;
  const rng = createRng((hashString(system.id) ^ galaxySeed) >>> 0);

  const starRoll = rng.next();
  const starCount = starRoll < 0.78 ? 1 : starRoll < 0.97 ? 2 : 3;
  const stars: Star[] = [];
  for (let i = 0; i < starCount; i++) {
    const star = pickStar(rng);
    stars.push({
      name: starCount === 1 ? `${system.name} Star` : `${system.name} ${'ABC'[i]}`,
      kind: star.kind,
      color: star.color,
      // Companions are smaller than the primary.
      radius: round(star.radius * (i === 0 ? 1 : rng.range(0.55, 0.85)), 2),
    });
  }

  const [min, max] = BODY_COUNT[system.tier];
  const count = min + rng.int(max - min + 1);
  const mainIndex = Math.min(count - 1, 1 + rng.int(2));
  const mainKind = TERRAIN_KIND[system.facts?.terrain ?? ''] ?? 'rocky';

  const bodies: Body[] = [];
  let orbit = rng.range(0.25, 0.5);
  let letter = 'b'.charCodeAt(0);
  for (let i = 0; i < count; i++) {
    const main = i === mainIndex;
    const kind = main
      ? mainKind
      : rng.pick(i < mainIndex ? INNER_KINDS : i < Math.max(mainIndex + 2, count * 0.55) ? MIDDLE_KINDS : OUTER_KINDS);
    const gas = kind === 'gas';
    bodies.push({
      name: main ? system.name : `${system.name} ${String.fromCharCode(letter++)}`,
      kind,
      orbit: round(orbit, 2),
      radius: round(gas ? rng.range(2.6, 4.2) : main ? rng.range(1.2, 1.6) : rng.range(0.7, 1.5), 2),
      moons: gas ? 1 + rng.int(4) : main ? rng.int(4) : rng.int(3),
      rings: rng.next() < (gas ? 0.35 : 0.03),
      main,
      seed: rng.int(1000),
      phase: round(rng.next(), 3),
    });
    orbit *= rng.range(1.35, 1.75);
  }

  const beltAfter = count >= 3 && rng.next() < 0.3 ? rng.int(count - 1) : null;
  return { stars, bodies, beltAfter };
}
