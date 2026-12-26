import { POPULATIONS, populationOf } from './population.ts';
import { createRng, hashString } from './rng.ts';
import type { StarSystem } from './schema.ts';
import { systemDetail, type Body, type BodyKind } from './system.ts';

// The other worlds of a system. A cutter there can scan one, which tells its
// pilot what it is like, and whether people could live on it. Where millions
// or more already live on the main world there are enough of them to settle
// another: whoever holds the system can then found a colony there. It starts
// as a few outposts and grows by itself, earns a little, and puts up wardens of
// its own, who fight for whoever holds the system beside its batteries. While
// any of them is left, enemy ships there are held off as they are by a battery.
//
// A colony stays when its system changes hands, and its people then put up
// wardens for the new holder. The Tide knocks it back to a few outposts.

/** How long a cutter takes to scan a world. In real time, whatever the game's pace. */
export const SCAN_MS = 4000;
/** Colonies a system can have. */
export const MAX_COLONIES = 2;
/** The fewest people on the main world, as an index of POPULATIONS, for there to be settlers. */
export const SETTLERS = POPULATIONS.findIndex((population) => population.name === 'Millions');
/** The most a colony grows to. It also always stays smaller than the main world. */
const LARGEST = SETTLERS;
/** How long a colony takes to grow from a few outposts to the next size, and that much longer for each size after. */
const GROW_MS = 120_000;
/** How long a colony takes to put up a warden in place of one it has lost. */
export const GUARD_MS = 60_000;

export interface Colony {
  /** Which of the system's worlds it is on. */
  body: number;
  /** How many live there, as an index of POPULATIONS. */
  size: number;
  /** When it reaches the next size, or null if it does not grow: it has done growing, or nobody holds the system. */
  growsAt: number | null;
}

/** The colonies of a system. */
export interface Colonies {
  system: string;
  worlds: Colony[];
  /** How many of their wardens are up, and when the next is, if any are missing. */
  guards: number;
  returnsAt: number | null;
}

/** What one player's cutters have found out at a system: worlds scanned, and the scan under way. */
export interface Scans {
  system: string;
  bodies: number[];
  scanning: { body: number; doneAt: number } | null;
}

const sizeOf = (system: StarSystem): number => POPULATIONS.indexOf(populationOf(system));

/** Whether enough people live at a system to settle another of its worlds. */
export const hasSettlers = (system: StarSystem): boolean => sizeOf(system) >= SETTLERS;
/** The largest a colony there grows to. */
export const largestColony = (system: StarSystem): number => Math.min(LARGEST, sizeOf(system) - 1);
/** Time for a colony to grow out of a size, before the game's pace. */
export const growMs = (size: number): number => GROW_MS * (size + 1);
/** What founding a colony costs someone who already has so many. */
export const colonyCost = (owned: number): number => Math.min(500, 150 + 50 * owned);
/** Credits a system's colonies earn its holder each second. */
export const colonyPays = (worlds: readonly Colony[]): number => worlds.reduce((sum, { size }) => sum + POPULATIONS[size]!.pays, 0);
/** Wardens a system's colonies put up between them. */
export const colonyGuards = (worlds: readonly Colony[]): number => worlds.reduce((sum, { size }) => sum + POPULATIONS[size]!.wardens, 0);
/** The most wardens the colonies of one system can have. */
export const MAX_COLONY_GUARDS = MAX_COLONIES * POPULATIONS[LARGEST]!.wardens;

/** Whether a unit in a field is a colony's warden, by its id. */
export const isGuard = (id: string): boolean => /^c\d+$/.test(id);

/** Whether a unit in a field belongs to a system's holder but is no ship: a battery, or a colony's warden. */
export const isPost = (id: string): boolean => /^[bc]\d+$/.test(id);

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

/** Whether people could found a colony on a world: it is solid, fit to live on, and nobody lives there yet. */
export function canSettle(seed: number, system: StarSystem, index: number): boolean {
  const body = systemDetail(seed, system).bodies[index];
  return body !== undefined && !body.main && surveyOf(seed, system, index).hostile === null;
}
