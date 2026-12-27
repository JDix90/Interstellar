import { ENVOY_PRICE } from './governors.ts';
import { populationOf, POPULATIONS, sizeOf, type Population } from './population.ts';
import { createRng, hashString } from './rng.ts';
import type { StarSystem } from './schema.ts';
import type { Work } from './works.ts';
import { ORBIT } from './works.ts';

// Other ways to come by a free system than fighting its wardens, and the few
// where there is no other way: strongholds, each held by a warlord with a
// fortress, who deals with nobody. Whoever wins one keeps the fortress.

/** One free system in this many is a stronghold. */
const RARITY = 25;
/** How many more wardens a warlord keeps than a people of that size would. */
export const WARLORD_WARDENS = 2;

/** Whether a system is a warlord's to begin with. Those best for new pilots to start at never are. */
export const isStronghold = (seed: number, system: Pick<StarSystem, 'id' | 'tier' | 'facts'>): boolean =>
  populationOf(system).name !== 'Millions' && createRng((hashString(`warlord|${system.id}`) ^ seed) >>> 0).int(RARITY) === 0;

/** Who lives at a system, with the wardens it really has. */
export function guardedBy(seed: number, system: Pick<StarSystem, 'id' | 'tier' | 'facts'>): Population {
  const population = populationOf(system);
  return isStronghold(seed, system) ? { ...population, wardens: population.wardens + WARLORD_WARDENS } : population;
}

/** The fortress a warlord starts with. */
export const warlordsFortress = (): Work => ({ body: ORBIT, kind: 'fortress', level: 1, doneAt: null, hurt: false, mendsAt: null });

/**
 * What an allied people ask to join a pilot, by how many they are: more than
 * it costs to take them by force, in return for losing no ships. Those whose
 * raiders and den that pilot destroyed ask nothing.
 */
const JOIN_PRICE = [80, 100, 140, 200, 280, 380, 600, 900] as const;
export const joinPrice = (population: Population, rescued: boolean, envoy = false): number =>
  rescued ? 0 : Math.ceil(JOIN_PRICE[Math.max(0, sizeOf(POPULATIONS.find(({ name }) => name === population.name)!))]! * (envoy ? ENVOY_PRICE : 1));

/** A system's wardens give up one by one, this long apart, while enough enemy ships wait at its edge. */
export const STARVE_MS = 60_000;
/** How many ships it takes to starve so many out. One alone never does, or parking a ship would do. */
export const starvers = (wardens: number): number => Math.max(2, wardens);
