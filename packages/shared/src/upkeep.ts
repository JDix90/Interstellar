import { RESOURCES, inAction, isStation, noStock, type Resource, type Stock, type Work, type WorkKind } from './works.ts';

// Upkeep: what it takes to keep things going. Whatever is built uses
// something up all the time, each kind at its own pace, and ships have crews
// to pay and feed. Past the first few, each system takes some running too. It all comes out of its holder's stores, wherever it is.
//
// When a store runs dry, what needs it works at half its pace until there is
// some again: nothing is lost, and nothing stops altogether, so there is
// always a way out. Stations are the exception: without fuel they shut down.

/** Credits, and some of each resource. */
export interface Costs extends Stock {
  credits: number;
}
export const noCosts = (): Costs => ({ credits: 0, ...noStock() });

/** What each kind but a city uses up in a minute, for each level it has. */
const USES: Record<Exclude<WorkKind, 'city'>, Partial<Costs>> = {
  farm: { credits: 1.5, ore: 1 },
  mine: { credits: 1.5, fuel: 2 },
  skimmer: { credits: 1.5, ore: 2 },
  shipyard: { credits: 4, fuel: 2 },
  relay: { credits: 8, fuel: 6 },
  fortress: { credits: 8, ore: 5 },
  sensors: { credits: 6, fuel: 3 },
  drydock: { credits: 8, fuel: 3 },
  armory: { credits: 4, fuel: 2 },
  foundry: { credits: 4, fuel: 2 },
  workshop: { credits: 4, fuel: 2 },
};
/** What a city eats in a minute, by its level: the larger, the hungrier. */
const CITY_FOOD = [4, 10, 18];
/** What a battery uses in a minute. */
const BATTERY_USES: Partial<Costs> = { credits: 1, ore: 1 };
/** Ships anyone can keep for nothing, and what each one more costs in a minute. */
export const FREE_SHIPS = 3;
export const SHIP_USES: Partial<Costs> = { credits: 5, food: 2 };

/** What something of a kind and level uses up in a minute. */
export const usesOf = (kind: WorkKind, level: number): Partial<Costs> => {
  if (kind === 'city') return level > 0 ? { food: CITY_FOOD[level - 1]! } : {};
  return Object.fromEntries(Object.entries(USES[kind]).map(([what, amount]) => [what, amount * level]));
};

/** What each kind goes short of. */
export const NEEDS: Record<WorkKind, Resource> = { city: 'food', farm: 'ore', mine: 'fuel', skimmer: 'ore', shipyard: 'fuel', relay: 'fuel', fortress: 'ore', sensors: 'fuel', drydock: 'fuel', armory: 'fuel', foundry: 'fuel', workshop: 'fuel' };

/** How fast something works while its holder is short of some resources, as a share of its usual pace. A fortress holds out whatever happens. */
export function paceWhen(short: readonly Resource[], kind: WorkKind): number {
  if (kind === 'fortress' || !short.includes(NEEDS[kind])) return 1;
  return isStation(kind) ? 0 : 0.5;
}

/** What running low on each resource means, in a sentence. */
export const SHORT_MEANS: Record<Resource, string> = {
  ore: 'Farms and fuel skimmers work at half their pace.',
  fuel: 'Mines work at half their pace, and stations shut down.',
  food: 'Cities pay half, and put up no wardens.',
};

/** Somebody short of something is not any more once they have this much of it again. */
export const SHORT_UNTIL = 30;

const add = (total: Costs, uses: Partial<Costs>, share = 1): void => {
  total.credits += (uses.credits ?? 0) * share;
  for (const resource of RESOURCES) total[resource] += (uses[resource] ?? 0) * share;
};

/** What a system uses up each second: everything built there that is working, at the pace it is working at, and its batteries. `hunger` is what its cities eat, as a share of the usual. */
export function upkeepAt(works: readonly Work[], batteries: number, short: readonly Resource[] = [], hunger = 1): Costs {
  const total = noCosts();
  for (const work of works) if (inAction(work)) add(total, usesOf(work.kind, work.level), paceWhen(short, work.kind) * (work.kind === 'city' ? hunger : 1));
  add(total, BATTERY_USES, batteries);
  return perSecond(total);
}

/** Systems anyone can run for nothing. Each one more costs a credit a minute more than the last, up to the most any does. */
export const FREE_SYSTEMS = 4;
export const MOST_TO_RUN = 8;
/** What it costs to run so many systems, in credits a minute. */
export function runningCost(systems: number): number {
  const more = Math.max(0, systems - FREE_SYSTEMS);
  const rising = Math.min(more, MOST_TO_RUN);
  return (rising * (rising + 1)) / 2 + (more - rising) * MOST_TO_RUN;
}
/** The same, as part of what somebody uses up each second. */
export const empireUpkeep = (systems: number): Costs => perSecond({ ...noCosts(), credits: runningCost(systems) });

/** What a fleet uses up each second. */
export function fleetUpkeep(ships: number): Costs {
  const total = noCosts();
  add(total, SHIP_USES, Math.max(0, ships - FREE_SHIPS));
  return perSecond(total);
}

const perSecond = (costs: Costs): Costs => ({ credits: costs.credits / 60, ore: costs.ore / 60, fuel: costs.fuel / 60, food: costs.food / 60 });
export const sumCosts = (all: readonly Costs[]): Costs => {
  const total = noCosts();
  for (const costs of all) add(total, costs);
  return total;
};

/** "4 food", or "8 credits and 4 fuel": what something uses in a minute. Empty if it uses nothing. */
export function usesText(uses: Partial<Costs>): string {
  const round = (n: number) => String(Math.round(n * 10) / 10);
  const parts = (['credits', ...RESOURCES] as const).filter((what) => (uses[what] ?? 0) > 0).map((what) => `${round(uses[what]!)} ${what}`);
  return parts.length < 2 ? (parts[0] ?? '') : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`;
}

/** When a store next runs dry, or somebody short of it has enough again, given what comes in each second. Infinity if neither happens by itself. */
export function storeTurns(amount: number, rate: number, asOf: number, short: boolean): number {
  if (short) return amount >= SHORT_UNTIL ? asOf : rate > 0 ? asOf + ((SHORT_UNTIL - amount) / rate) * 1000 : Infinity;
  return rate < 0 ? asOf + (Math.max(0, amount) / -rate) * 1000 : Infinity;
}
