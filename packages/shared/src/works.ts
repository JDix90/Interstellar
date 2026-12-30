import type { Fit } from './fits.ts';
import { CANCEL_SHARE } from './game.ts';
import { populationOf, sizeOf, type Population } from './population.ts';
import { createRng, hashString } from './rng.ts';
import type { Role } from './roles.ts';
import type { StarSystem } from './schema.ts';
import { canSettle } from './surveys.ts';
import { systemDetail, type BodyKind, type SystemDetail } from './system.ts';

// What a player builds on the worlds of the systems they hold. A city's people
// work the farms, mines and skimmers of its system, pay their holder, let them
// keep a larger fleet, and once there are enough of them put up wardens. The
// other three each bring in one resource, which pays for further building and
// for every ship but a cutter.
//
// Everything has three levels, and is paid for and then takes a while to go up.
// How much fits on a world goes by its size, and what can be built by what kind
// of world it is; an asteroid belt has room for one mine. Resources go to the
// holder's stores for as long as the system is supplied, wherever it is.
//
// What a world sends up goes through a depot in the space round the main world.
// Enemies who fly in can destroy it: that puts what it belongs to out of action
// until it has mended by itself. So does a change of hands, or the Tide. Nothing
// built is ever lost to an enemy, except what was not finished.
//
// Stations stand in orbit, where depots do, and are built and damaged in the
// same way: see stations.ts for what they do. Here they are works like any
// other, whose place is not a world but the space round them. Ships are built
// only where there is a shipyard, which a capital always has. The larger the
// city below it, the more it can have added to it: each addition builds a kind of
// ship that a shipyard alone cannot.

export const RESOURCES = ['ore', 'fuel', 'food'] as const;
export type Resource = (typeof RESOURCES)[number];
export type Stock = Record<Resource, number>;
/** A price: credits, and what resources go with them. */
export type Price = { credits: number } & Partial<Stock>;

/** What goes on a world, and what goes in orbit. */
export const GROUND_KINDS = ['city', 'farm', 'mine', 'skimmer'] as const;
export const STATION_KINDS = ['shipyard', 'relay', 'fortress', 'sensors', 'drydock'] as const;
/** What can be added to a shipyard, and is part of it: see FIT_PART for the ships each builds. */
export const PART_KINDS = ['armory', 'foundry', 'workshop'] as const;
export type GroundKind = (typeof GROUND_KINDS)[number];
export type StationKind = (typeof STATION_KINDS)[number];
export type PartKind = (typeof PART_KINDS)[number];
export type WorkKind = GroundKind | StationKind | PartKind;
export const WORK_KINDS: readonly WorkKind[] = [...GROUND_KINDS, ...STATION_KINDS, ...PART_KINDS];
export const isPart = (kind: WorkKind): kind is PartKind => PART_KINDS.includes(kind as PartKind);
/** Whether something stands in orbit by itself, and not on a world. What is added to a shipyard counts too. */
export const isStation = (kind: WorkKind): kind is StationKind | PartKind => isPart(kind) || STATION_KINDS.includes(kind as StationKind);
/** Where stations are, in place of the number of a world. */
export const ORBIT = -1;
export const isWorkKind = (value: unknown): value is WorkKind => WORK_KINDS.includes(value as WorkKind);

/** Something built on a world. */
export interface Work {
  /** Which of the system's worlds it is on. The one after the last is its asteroid belt, and ORBIT is none of them. */
  body: number;
  kind: WorkKind;
  /** 1 to 3, or 0 while the first level goes up. */
  level: number;
  /** When the next level is done, or null if none is being built. While it waits for a Rigger that is as good as never: see riggers.ts. */
  doneAt: number | null;
  /** While it is being built: what is left of it, in milliseconds for one pair of hands, how fast it goes and who does it. */
  site?: { left: number; whole: number; since: number; speed: number; by: 'people' | 'riggers' };
  /** Whether it is out of action, and when it has mended. While nobody holds the system it does not mend, and this is null. */
  hurt: boolean;
  mendsAt: number | null;
}

/** What is built in a system. */
export interface Works {
  system: string;
  works: Work[];
  /** How many of its cities' wardens are up, and when the next is, if any are missing. */
  guards: number;
  returnsAt: number | null;
  /** What its holder has told it to be, if anything: see roles.ts. */
  role?: Role;
}

export const MAX_LEVEL = 3;
/** Stores hold this much of each resource. */
export const STOCK_CAP = 1000;
/** What each level of a farm, mine or skimmer brings in each second. */
export const YIELD = 0.15;
/** How many times as much is made on rich ground: see finds.ts. */
export const RICH_YIELD = 2;
/** How long a level takes to build, by the level. */
const BUILD_MS = [20_000, 45_000, 90_000];
/** How long a station takes. A shipyard, which every system needs before ships can be built there, is up sooner. */
const STATION_MS = 120_000;
const SHIPYARD_MS = 45_000;
const PART_MS = 90_000;
export const workMs = (level: number, kind: WorkKind = 'city'): number => (kind === 'shipyard' ? SHIPYARD_MS : isPart(kind) ? PART_MS : isStation(kind) ? STATION_MS : BUILD_MS[level - 1]!);
/** How many levels something has. */
export const mostLevels = (kind: WorkKind): number => (isStation(kind) ? 1 : MAX_LEVEL);
/** How long something out of action takes to mend. It is done only once no enemy is there. */
export const MEND_MS = 180_000;
/** How long a city takes to put up a warden in place of one it has lost. */
export const GUARD_MS = 60_000;

/** What a new pilot sets out with, beside a small city in their first system. The food lasts their people through the first steps, which end with a farm. */
export const START_CREDITS = 150;
export const START_STOCK: Stock = { ore: 20, fuel: 20, food: 45 };
export const noStock = (): Stock => ({ ore: 0, fuel: 0, food: 0 });

const PRICES: Record<WorkKind, readonly Price[]> = {
  city: [{ credits: 80, ore: 30, food: 30 }, { credits: 100, ore: 60, food: 80 }, { credits: 200, ore: 150, fuel: 80, food: 200 }],
  farm: [{ credits: 40 }, { credits: 50, ore: 30 }, { credits: 100, ore: 80 }],
  mine: [{ credits: 40 }, { credits: 50, ore: 30 }, { credits: 100, ore: 80, fuel: 20 }],
  skimmer: [{ credits: 60 }, { credits: 70, ore: 40 }, { credits: 110, ore: 90 }],
  shipyard: [{ credits: 120, ore: 60, fuel: 20 }],
  relay: [{ credits: 200, ore: 100, fuel: 160 }],
  fortress: [{ credits: 300, ore: 300, fuel: 100 }],
  sensors: [{ credits: 150, ore: 100, fuel: 100 }],
  drydock: [{ credits: 200, ore: 200 }],
  armory: [{ credits: 250, ore: 120, fuel: 120 }],
  foundry: [{ credits: 250, ore: 240 }],
  workshop: [{ credits: 200, ore: 140, fuel: 60 }],
};
/** What a level costs. */
export const workPrice = (kind: WorkKind, level: number): Price => PRICES[kind][level - 1]!;

/** What each kind brings in, if it does. */
export const WORK_YIELDS: Record<WorkKind, Resource | null> = { city: null, farm: 'food', mine: 'ore', skimmer: 'fuel', shipyard: null, relay: null, fortress: null, sensors: null, drydock: null, armory: null, foundry: null, workshop: null };

/** What a city's level gives. */
const CITY = [
  { pays: 0.1, workers: 2, wardens: 0 },
  { pays: 0.2, workers: 4, wardens: 1 },
  { pays: 0.3, workers: 6, wardens: 2 },
];
/** The most wardens the cities of one system put up. */
export const MAX_GUARDS = 4;
/** Ships a player can have with no city, and the most any number of cities lets them have. Each level of a city adds one. */
export const BASE_FLEET = 6;
export const MOST_FLEET = 20;

/** What a ship costs beside credits, by its fit. Cutters cost nothing else, so that a pilot who has lost everything can start again. */
export const FIT_STOCK: Record<Fit, Partial<Stock>> = { cutter: {}, runner: { fuel: 10 }, lance: { ore: 10, fuel: 15 }, bulwark: { ore: 30 }, tender: { ore: 15, fuel: 5 }, rigger: {}, flagship: { ore: 400, fuel: 300, food: 100 } };

/** What a shipyard needs added to it before it can build each kind of ship, if anything. */
export const FIT_PART: Record<Fit, PartKind | null> = { cutter: null, runner: null, rigger: null, flagship: null, lance: 'armory', bulwark: 'foundry', tender: 'workshop' };
/** The kind of ship each of them builds. */
export const PART_FIT: Record<PartKind, Fit> = { armory: 'lance', foundry: 'bulwark', workshop: 'tender' };

/** What of a ship's resources cancelling it gives back. */
export const stockRefund = (stock: Partial<Stock>): Partial<Stock> => Object.fromEntries(Object.entries(stock).map(([resource, amount]) => [resource, Math.floor(amount * CANCEL_SHARE)]));

/** What a level of a city is, on its own. */
export const cityAt = (level: number): { pays: number; workers: number; wardens: number } => CITY[level - 1] ?? { pays: 0, workers: 0, wardens: 0 };
/** Whether something is doing what it is for: built, and not out of action. */
export const inAction = (work: Work): boolean => work.level > 0 && !work.hurt;
const cities = (works: readonly Work[]): Work[] => works.filter((work) => work.kind === 'city' && inAction(work));

/** Credits a system's cities earn its holder each second. */
export const cityPays = (works: readonly Work[]): number => cities(works).reduce((sum, { level }) => sum + cityAt(level).pays, 0);
/** Wardens they put up between them. */
export const cityGuards = (works: readonly Work[]): number => Math.min(MAX_GUARDS, cities(works).reduce((sum, { level }) => sum + cityAt(level).wardens, 0));
/** Levels of city that count towards their holder's fleet. */
export const cityLevels = (works: readonly Work[]): number => cities(works).reduce((sum, { level }) => sum + level, 0);
/** Ships a player with so many levels of city can have. */
export const fleetLimit = (levels: number): number => Math.min(MOST_FLEET, BASE_FLEET + levels);

/** Workers a system's own people provide. */
export const localWorkers = (population: Population): number => 1 + Math.floor(sizeOf(population) / 2);
export const workersOf = (population: Population, works: readonly Work[]): number => localWorkers(population) + cities(works).reduce((sum, { level }) => sum + cityAt(level).workers, 0);
/** Workers taken up: one for each level of a farm, mine or skimmer, counting the level being built. Stations need none. */
export const workersUsed = (works: readonly Work[]): number => works.reduce((sum, work) => sum + (WORK_YIELDS[work.kind] === null ? 0 : work.level + (work.doneAt === null ? 0 : 1)), 0);

/** What a system brings in each second. With too few workers everything in it goes slower by as much, `pace` says how fast each kind can work besides, and `rich` lists the worlds that give twice as much: see finds.ts. */
export function yieldsOf(population: Population, works: readonly Work[], pace: (kind: WorkKind) => number = () => 1, rich: readonly number[] = []): Stock {
  const stock = noStock();
  const needed = works.reduce((sum, work) => sum + (WORK_YIELDS[work.kind] !== null && inAction(work) ? work.level : 0), 0);
  if (needed === 0) return stock;
  const share = Math.min(1, workersOf(population, works) / needed);
  for (const work of works) {
    const resource = WORK_YIELDS[work.kind];
    if (resource && inAction(work)) stock[resource] += work.level * YIELD * share * pace(work.kind) * (rich.includes(work.body) ? RICH_YIELD : 1);
  }
  return stock;
}

/** What is left of a player's stores at a given time, after what has come in and been used up since. */
export function stockAt({ stock, output, asOf }: { stock: Stock; output: Stock; asOf: number }, now: number, cap = STOCK_CAP): Stock {
  const after = noStock();
  for (const resource of RESOURCES) after[resource] = output[resource] > 0 ? Math.max(stock[resource], Math.min(cap, stock[resource] + (output[resource] * Math.max(0, now - asOf)) / 1000)) : Math.max(0, stock[resource] + (output[resource] * Math.max(0, now - asOf)) / 1000);
  return after;
}

/** What is missing to pay a price, as words such as "20 ore", or an empty list if nothing is. */
export function shortOf(price: Partial<Stock> & { credits?: number }, credits: number, stock: Stock): string[] {
  const missing = RESOURCES.filter((resource) => (price[resource] ?? 0) > stock[resource]).map((resource) => `${Math.ceil(price[resource]! - stock[resource])} ${resource}`);
  return (price.credits ?? 0) > credits ? [`${Math.ceil(price.credits! - credits)} credits`, ...missing] : missing;
}

/** A price in words: "80 credits, 20 ore". */
export const priceText = (price: Partial<Stock> & { credits?: number }): string =>
  [...(price.credits === undefined ? [] : [`${price.credits} credits`]), ...RESOURCES.filter((resource) => price[resource]).map((resource) => `${price[resource]} ${resource}`)].join(', ');

const GREEN: readonly BodyKind[] = ['temperate', 'ocean', 'jungle'];
/** Nothing can be dug where the ground is under water. */
const DUG: readonly BodyKind[] = ['temperate', 'jungle', 'city', 'desert', 'ice', 'rocky', 'lava', 'barren'];

/** Where a system's asteroid belt comes among its worlds, or null if it has none. */
export const beltIndex = (detail: SystemDetail): number | null => (detail.beltAfter === null ? null : detail.bodies.length);
/** Whether there is anywhere of that number in a system: a world, its belt, or its orbit. */
export const isPlace = (detail: SystemDetail, index: number): boolean => index === ORBIT || detail.bodies[index] !== undefined || index === beltIndex(detail);

/** What a world, the belt or the orbit can have built on it, whoever holds the system. */
export function workKindsAt(seed: number, system: StarSystem, index: number): WorkKind[] {
  if (index === ORBIT) return [...STATION_KINDS, ...PART_KINDS];
  const detail = systemDetail(seed, system);
  const body = detail.bodies[index];
  if (!body) return index === beltIndex(detail) ? ['mine'] : [];
  if (body.kind === 'gas' && !body.main) return ['skimmer'];
  const kinds: WorkKind[] = [];
  if (body.main || canSettle(seed, system, index)) kinds.push('city');
  if (GREEN.includes(body.kind)) kinds.push('farm');
  if (DUG.includes(body.kind)) kinds.push('mine');
  if (body.kind === 'gas') kinds.push('skimmer');
  return kinds;
}

/** How many different things there is room for on a world. In orbit there is room for a station for each level of the largest city, of what is built there. */
export function roomAt(detail: SystemDetail, index: number, works: readonly Work[] = []): number {
  if (index === ORBIT) return Math.max(0, ...works.filter((work) => work.kind === 'city').map((work) => work.level));
  const body = detail.bodies[index];
  if (!body) return 1;
  if (body.main) return 3;
  return body.kind === 'gas' || body.radius < 1 ? 1 : body.radius < 1.3 ? 2 : 3;
}

/** Whether something is part of the spaceport over the main world: a shipyard, and what is added to one. It needs the city there, whose people build it. */
export const onPort = (kind: WorkKind): boolean => kind === 'shipyard' || isPart(kind);
/** Whether something takes up room where it stands. What is part of a spaceport does not. */
export const takesRoom = ({ kind }: Pick<Work, 'kind'>): boolean => !onPort(kind);
/** How many things a shipyard can have added to it: one from level 2 of the city on the main world, and another at level 3. */
export const partRoom = ({ bodies }: SystemDetail, works: readonly Work[]): number => Math.max(0, ...works.filter((work) => work.kind === 'city' && bodies[work.body]?.main).map((work) => work.level - 1));
export const partsTaken = (works: readonly Work[]): number => works.filter((work) => isPart(work.kind)).length;
/** How much of the room on a world or in orbit is taken. */
export const roomTaken = (works: readonly Work[], index: number): number => works.filter((work) => work.body === index && takesRoom(work)).length;
/** Whether the main world of a system has a city, if only one out of action, whose spaceport a shipyard can be fixed to. */
export const hasPort = ({ bodies }: SystemDetail, works: readonly Work[]): boolean => works.some((work) => work.kind === 'city' && work.level > 0 && bodies[work.body]?.main);

/** The fewest people on the main world, as an index of POPULATIONS, for some to leave for another by themselves. */
const SETTLERS = 3;
/** Whether there are people enough in a system to settle another of its worlds: millions on the main world, or a city there or elsewhere of level 2. */
export const hasSettlers = (system: StarSystem, works: readonly Work[] = []): boolean => sizeOf(populationOf(system)) >= SETTLERS || works.some((work) => work.kind === 'city' && work.level >= 2);

/** Which resources a system's worlds can provide. */
export function resourcesAt(seed: number, system: StarSystem): Resource[] {
  const detail = systemDetail(seed, system);
  const kinds = new Set(Array.from({ length: detail.bodies.length + 1 }, (_, i) => workKindsAt(seed, system, i)).flat());
  return RESOURCES.filter((resource) => [...kinds].some((kind) => WORK_YIELDS[kind] === resource));
}

/** Damage a depot takes before it is destroyed. */
export const DEPOT_HULL = 160;
/** What a player gets for destroying one, for each level of what it belongs to: its resource, or for a city, credits. */
export const RAID_STOCK = 15;
export const RAID_CREDITS = 25;
/** What a player gets for destroying a station, in credits. */
export const RAID_STATION = 75;
/** What a depot is called in a field: `p`, the number of its world, and what it belongs to. A station is its own depot. */
export const depotId = (work: Pick<Work, 'body' | 'kind'>): string => `p${work.body}-${work.kind}`;
export const isDepot = (id: string): boolean => /^p-?\d+-/.test(id);
export function readDepot(id: string): { body: number; kind: WorkKind } | null {
  const [, body, kind] = /^p(-?\d+)-(\w+)$/.exec(id) ?? [];
  return isWorkKind(kind) ? { body: Number(body), kind } : null;
}

/** Where the depot of something stands: the same place every time, for a given map. For a shipyard, and what is added to it, see workPost(). Most are beyond the middle of the haven, where batteries only just reach. */
export function depotPost(seed: number, systemId: string, { body, kind }: Pick<Work, 'body' | 'kind'>): { x: number; y: number } {
  if (isStation(kind)) return stationPost(seed, systemId, isPart(kind) ? 'shipyard' : kind);
  const slot = body * GROUND_KINDS.length + GROUND_KINDS.indexOf(kind);
  const turn = createRng((hashString(`depots|${systemId}`) ^ seed) >>> 0).range(0, Math.PI * 2);
  const angle = turn + slot * Math.PI * (3 - Math.sqrt(5));
  const radius = 40 + ((slot * 7) % 5) * 5;
  return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
}

/** How far beyond the spaceport it is fixed to a shipyard stands. */
export const YARD_REACH = 9;
/** Where what is added to a shipyard stands, from the middle of it: how much further out, and how far to the side. */
const PART_AT: Record<PartKind, readonly [number, number]> = { armory: [0.4, 5], foundry: [0.4, -5], workshop: [6, 0] };
/** Where whatever is built in a system stands in its field. A shipyard is fixed to the outer side of the spaceport over the main world, and what is added to it to its own sides and its far end. */
export function workPost(seed: number, system: StarSystem, work: Pick<Work, 'body' | 'kind'>): { x: number; y: number } {
  if (!onPort(work.kind)) return depotPost(seed, system.id, work);
  const port = depotPost(seed, system.id, { body: Math.max(0, systemDetail(seed, system).bodies.findIndex((body) => body.main)), kind: 'city' });
  const reach = Math.hypot(port.x, port.y);
  const [x, y] = [port.x / reach, port.y / reach];
  const [out, aside] = isPart(work.kind) ? PART_AT[work.kind] : [0, 0];
  return { x: x * (reach + YARD_REACH + out) - y * aside, y: y * (reach + YARD_REACH + out) + x * aside };
}

/** Stations stand in a ring of their own, between the batteries and the depots. */
function stationPost(seed: number, systemId: string, kind: StationKind): { x: number; y: number } {
  const turn = createRng((hashString(`stations|${systemId}`) ^ seed) >>> 0).range(0, Math.PI * 2);
  const angle = turn + (STATION_KINDS.indexOf(kind) / STATION_KINDS.length) * Math.PI * 2;
  return { x: Math.cos(angle) * STATION_RADIUS, y: Math.sin(angle) * STATION_RADIUS };
}
const STATION_RADIUS = 31;

/** Whether a unit in a field is the warden of a city, by its id. */
export const isGuard = (id: string): boolean => /^c\d+$/.test(id);
/** Whether a unit in a field belongs to a pilot but is not a ship they command: a battery, a city's warden, a depot, a freighter or a Rigger. */
export const isPost = (id: string): boolean => /^([bc]\d+$|[fk]_)/.test(id) || isDepot(id);

/** What each kind is called, and what it is for. */
export const WORK_INFO: Record<WorkKind, { name: string; depot: string; text: string }> = {
  city: { name: 'City', depot: 'spaceport', text: 'Workers, credits and room for more ships. From level 2 it puts up wardens.' },
  farm: { name: 'Farm', depot: 'granary', text: 'Food, which cities need to grow.' },
  mine: { name: 'Mine', depot: 'ore depot', text: 'Ore, for building and for tougher ships.' },
  skimmer: { name: 'Fuel skimmer', depot: 'fuel depot', text: 'Fuel, for faster and sharper ships.' },
  shipyard: { name: 'Shipyard', depot: 'shipyard', text: 'Builds ships here, one at a time. Your capital always has one.' },
  relay: { name: 'Relay', depot: 'relay', text: 'Ships and freighters that set out from here take half as long.' },
  fortress: { name: 'Fortress', depot: 'fortress', text: 'A great gun platform. Nobody can besiege this system while it stands.' },
  sensors: { name: 'Sensor array', depot: 'sensor array', text: 'Warns you of enemies on their way here and next door, shows the outskirts, and gives you twice as long to answer raiders.' },
  drydock: { name: 'Drydock', depot: 'drydock', text: 'Ships here mend four times as fast, and refitting costs no credits.' },
  armory: { name: 'Armory', depot: 'armory', text: 'Builds Lances, which hit hard from afar.' },
  foundry: { name: 'Foundry', depot: 'foundry', text: 'Builds Bulwarks, which take the fire for the others.' },
  workshop: { name: 'Repair works', depot: 'repair works', text: 'Builds Tenders, which mend the others.' },
};
/** One of them, in the middle of a sentence. */
export const oneOf = (kind: WorkKind): string => (kind === 'armory' ? 'an ' : 'a ') + WORK_INFO[kind].name.toLowerCase();
