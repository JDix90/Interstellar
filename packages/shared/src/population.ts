import type { StarSystem } from './schema.ts';

// How many people live at a system decides how much of everything there is:
// what it pays whoever holds it, how many wardens its people put up, and how
// fast ships are built there. Its economy (economy.ts) says what kind of help
// it gives, its terrain (wardens.ts) what its wardens fly.

export interface Population {
  /** As the system's facts name it. */
  name: string;
  /** Credits it earns its holder each second. */
  pays: number;
  /** Wardens guarding it while it is free. */
  wardens: number;
  /** Time to build a ship there, in milliseconds. */
  buildMs: number;
}

/** Every size of population, fewest people first. */
export const POPULATIONS: readonly Population[] = [
  { name: 'A few outposts', pays: 0.0625, wardens: 1, buildMs: 40_000 },
  { name: 'Thousands', pays: 0.125, wardens: 1, buildMs: 32_000 },
  { name: 'Hundreds of thousands', pays: 0.1875, wardens: 2, buildMs: 25_000 },
  { name: 'Millions', pays: 0.25, wardens: 2, buildMs: 20_000 },
  { name: 'Tens of millions', pays: 0.375, wardens: 3, buildMs: 16_000 },
  { name: 'Hundreds of millions', pays: 0.5, wardens: 3, buildMs: 12_000 },
  { name: 'Billions', pays: 1, wardens: 4, buildMs: 8_000 },
  { name: 'Tens of billions', pays: 1.5, wardens: 5, buildMs: 6_000 },
];

const BY_NAME = new Map(POPULATIONS.map((population) => [population.name, population]));
const named = (name: string): Population => BY_NAME.get(name)!;
/** What a system whose facts name no population is taken to have, by tier (index 1 to 4). */
const TYPICAL = [named('Thousands'), named('Billions'), named('Hundreds of millions'), named('Millions'), named('Thousands')];
/** The size new pilots start at: enough people to settle other worlds, and far from the most there are. Larger systems are for taking. */
const START = POPULATIONS.indexOf(named('Millions'));
/** Where there are no wardens and nothing can be built, they start with the most that many can have alike. */
const START_PLAIN = POPULATIONS.indexOf(named('Billions'));

export const sizeOf = (population: Population): number => POPULATIONS.indexOf(population);

export const populationOf = (system: Pick<StarSystem, 'tier' | 'facts'>): Population => BY_NAME.get(system.facts?.population ?? '') ?? TYPICAL[system.tier] ?? TYPICAL[4]!;

/**
 * How suited a system is to start a new pilot at: 0 is best. Everyone starts
 * level while there are enough of the best. Given how many resources its worlds
 * can provide, those with all three come first, and of them the ones with
 * millions of people, then those with more. Without that, it goes by people alone.
 */
export function startRank(population: Population, resources: number | null = null): number {
  const size = sizeOf(population);
  if (resources === null) return size <= START_PLAIN ? START_PLAIN - size : size;
  const rank = size >= START ? size - START : POPULATIONS.length - size;
  return resources === 3 ? rank : rank + POPULATIONS.length * (4 - resources);
}
