import { WORLD_SIZE } from './belt.ts';
import { createRng, hashString } from './rng.ts';
import type { StarSystem } from './schema.ts';
import { systemDetail, type Body, type BodyKind } from './system.ts';

// The worlds of a system, and what a cutter finds out by scanning one: what it
// is like, and whether people could live on it. What else may turn up is in
// finds.ts, and what can be built on them in works.ts.

/** How long a cutter takes to scan a world. In real time, whatever the game's pace. */
export const SCAN_MS = 4000;
/** How near a world a cutter has to be to scan it, from its middle, and how near it goes when it is sent to: further from a large one. */
export const scanReach = ({ radius }: Pick<Body, 'radius'>): number => radius * WORLD_SIZE + 16;
export const scanBerth = ({ radius }: Pick<Body, 'radius'>): number => radius * WORLD_SIZE + 8;

/** What one player's cutters have found out at a system: worlds scanned, and the scan under way, with when it is done, or null while the cutter is on its way there. With `on` the cutter goes on to the next world after it, until it has been to all of them. */
export interface Scans {
  system: string;
  bodies: number[];
  scanning: { body: number; doneAt: number | null; on?: true } | null;
}

/** What a scan of a world finds. */
export interface Survey {
  /** Whether it has solid ground. */
  terrestrial: boolean;
  /** Pull at the surface, where 1 is comfortable. */
  gravity: number;
  /** In degrees Celsius, on an ordinary day. */
  temperature: number;
  /** Length of its day, in hours. */
  day: number;
  air: string;
  ground: string;
  /** Why nobody could live there, or null if they could. */
  hostile: string | null;
}

const NATURE: Record<BodyKind, { heat: [number, number]; air: string[]; ground: string[] }> = {
  temperate: { heat: [4, 24], air: ['Breathable'], ground: ['Soil and forest', 'Grassland over granite'] },
  ocean: { heat: [8, 28], air: ['Breathable, and wet'], ground: ['Islands in deep water', 'Shallow seas over basalt'] },
  jungle: { heat: [22, 38], air: ['Breathable, and heavy'], ground: ['Deep loam', 'Swamp and root'] },
  city: { heat: [10, 30], air: ['Breathable, once filtered'], ground: ['Built over from pole to pole'] },
  desert: { heat: [18, 62], air: ['Thin and dry', 'Dusty, but it can be filtered'], ground: ['Sand over water-bearing rock', 'Salt pans and canyons'] },
  ice: { heat: [-95, -25], air: ['Thin and bitterly cold', 'Still nitrogen haze'], ground: ['Ice over a buried sea', 'Glaciers and black rock'] },
  rocky: { heat: [-50, 45], air: ['Thin', 'Carbon dioxide, thick enough for domes'], ground: ['Iron-rich rock', 'Cratered highland with ice in the shade'] },
  lava: { heat: [380, 900], air: ['Sulphur fumes'], ground: ['Crust over open magma'] },
  barren: { heat: [-160, 190], air: ['None'], ground: ['Bare rock and dust'] },
  gas: { heat: [-185, -90], air: ['Hydrogen and helium, all the way down'], ground: ['None'] },
};

/** More than this many people cannot stand, for long. */
const HEAVY = 1.5;

/** What there is to find out about a world: the same for everyone. */
export function surveyOf(seed: number, system: StarSystem, index: number): Survey {
  const body: Body = systemDetail(seed, system).bodies[index]!;
  const rng = createRng((hashString(`survey|${system.id}|${index}`) ^ seed) >>> 0);
  const { heat, air, ground } = NATURE[body.kind];
  const terrestrial = body.kind !== 'gas';
  const gravity = Math.round(body.radius * (terrestrial ? rng.range(0.75, 1.2) : rng.range(0.6, 0.9)) * 100) / 100;
  const hostile = body.main || body.kind === 'temperate' || body.kind === 'ocean' || body.kind === 'jungle' || body.kind === 'city' ? null
    : !terrestrial ? 'there is no ground to stand on'
    : body.kind === 'lava' ? 'the ground is molten'
    : body.kind === 'barren' ? 'it has neither air nor water'
    : gravity > HEAVY ? 'nobody could stand its gravity for long'
    : null;
  return { terrestrial, gravity, temperature: Math.round(rng.range(...heat)), day: Math.round(rng.range(9, 70)), air: rng.pick(air), ground: rng.pick(ground), hostile };
}

/** Whether people could settle a world: it is solid, fit to live on, and nobody lives there yet. */
export function canSettle(seed: number, system: StarSystem, index: number): boolean {
  const body = systemDetail(seed, system).bodies[index];
  return body !== undefined && !body.main && surveyOf(seed, system, index).hostile === null;
}
