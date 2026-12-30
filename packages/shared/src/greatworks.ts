import { paced, type Holding } from './game.ts';
import type { Costs } from './upkeep.ts';
import type { RouteGraph } from './route.ts';
import type { StarSystem } from './schema.ts';
import { systemDetail } from './system.ts';
import { ORBIT, RESOURCES, depotPost, noStock, workKindsAt, workPost, type Resource, type Stock, type Work } from './works.ts';

// Great works: the largest things anyone builds, and more than most can pay
// for alone. One goes up in five parts beside a great city. Each part needs a
// store's worth of materials, brought by freighter from the capital of
// everyone who is helping, and then takes a while to be raised. Everyone can
// see one from the day it is begun.
//
// A gate joins its system to another of its holder's or their allies', where
// a ring stands. What enters one end leaves the other moments later: ships,
// freighters and supply. A lighthouse turns the Tide aside from every system
// near it, so it goes for someone else. A great yard builds flagships.
//
// One stands in the space round its system, as a depot does. Destroying it
// puts it out of action until it has mended; if it is not finished, the part
// going up is lost, or else what lies there for the next one, and never more.
// Whoever takes the system has it as it stands.

export const GREAT_KINDS = ['gate', 'lighthouse', 'yard'] as const;
/**
 * A fourth, which is a prototype. An observatory sees farther than anyone can go: what every signal in the galaxy is, and
 * where the next Tide will come from, long before the tremor. Everyone who had a real part in it sees what it sees, for as
 * long as it stands and somebody holds it, whoever that is: what was built together is not lost to one of them alone.
 */
export type GreatKind = (typeof GREAT_KINDS)[number] | 'observatory';
export const isGreatKind = (value: unknown): value is GreatKind => GREAT_KINDS.includes(value as (typeof GREAT_KINDS)[number]) || value === 'observatory';

export interface GreatWork {
  /** The system it is in. There is one to a system. */
  system: string;
  kind: GreatKind;
  /** Parts finished, of PARTS. */
  parts: number;
  /** What has been brought for the next part. */
  stock: Stock;
  /** When the part being raised is done, or null if none is. */
  doneAt: number | null;
  /** Whether it is out of action, and when it has mended. While nobody holds the system it does not mend, and this is null. */
  hurt: boolean;
  mendsAt: number | null;
  /** Ids of the players whose freighters bring materials. */
  givers: string[];
  /** Names of everyone who has brought any, whoever began it first. */
  builders: string[];
  /** How much each of them has brought, by id, for an observatory: see SHARE_FROM. */
  shares?: Record<string, number>;
  /** A gate's other end, once it has one, and when that opens if it is shut. */
  to?: { system: string; opensAt: number | null };
  /** Whether a gate is open to everyone, or only to its holder and their allies. */
  open?: boolean;
}

export const PARTS = 5;
/** What each part takes. */
export const PART_STOCK: Stock = { ore: 400, fuel: 300, food: 200 };
export const PART_CREDITS = 300;
/** What somebody has to bring to an observatory, of anything, to share its view: a couple of loads. */
export const SHARE_FROM = 400;
/** How long a part takes to raise once everything for it is there. */
export const PART_MS = 180_000;
/** The level of city that has to stand in a system before anyone begins one there. */
export const GREAT_CITY = 3;
/** What a freighter with materials for one carries at most, and what it leaves in its sender's stores of each resource. */
export const GREAT_HOLD = 200;
export const GREAT_SPARE = 50;

/** The hull of a site by the parts finished, and of a gate's far ring. */
export const greatHull = (parts: number): number => 400 + 160 * parts;
export const RING_HULL = 600;
/** What a player gets for destroying either, in credits. */
export const RAID_GREAT = 150;

/** What a finished one uses up each second, while it is in action. */
export const GREAT_USES: Costs = { credits: 20 / 60, ore: 0, fuel: 8 / 60, food: 0 };

/** How near a lighthouse a system must be to be under its light, in grid squares. */
export const LIGHT_RANGE = 2.5;

export const GREAT_INFO: Record<GreatKind, { name: string; text: string }> = {
  gate: { name: 'Gate', text: 'Joins this system to another of yours or an ally’s, however far. Ships, freighters and supply cross in moments.' },
  lighthouse: { name: 'Lighthouse', text: 'Turns the Tide aside from every system near it. It goes for someone else instead.' },
  observatory: { name: 'Observatory', text: 'Sees what every signal is, and where the next Tide will come from. Everyone who helps to build it shares the view.' },
  yard: { name: 'Great yard', text: 'Builds flagships, one at a time. A flagship is worth a small fleet.' },
};

/** "a gate", "an observatory". */
export const oneGreat = (kind: GreatKind): string => `${kind === 'observatory' ? 'an' : 'a'} ${GREAT_INFO[kind].name.toLowerCase()}`;

export const newGreatWork = (system: string, kind: GreatKind, by: string, name: string): GreatWork => ({
  system, kind, parts: 0, stock: noStock(), doneAt: null, hurt: false, mendsAt: null, givers: [by], builders: [name], ...(kind === 'gate' && { open: false }), ...(kind === 'observatory' && { shares: {} }),
});

export const isFinished = ({ parts }: Pick<GreatWork, 'parts'>): boolean => parts >= PARTS;
/** Whether it is doing what it is for, as far as itself goes. */
export const greatInAction = (work: Pick<GreatWork, 'parts' | 'hurt'>): boolean => isFinished(work) && !work.hurt;

/** What still has to be brought for the next part to be raised, less what is on its way. Nothing once nothing more is needed. */
export function stillNeeded(work: Pick<GreatWork, 'parts' | 'stock' | 'doneAt'>, coming: Partial<Stock> = {}): Stock {
  const need = noStock();
  if (work.parts + (work.doneAt === null ? 0 : 1) >= PARTS) return need;
  for (const resource of RESOURCES) need[resource] = Math.max(0, PART_STOCK[resource] - work.stock[resource] - (coming[resource] ?? 0));
  return need;
}

/** What a freighter takes from its sender's stores for one: as much as it holds of what is needed and can be spared, evenly by what is needed. */
export function materialsFrom(stores: Stock, need: Stock): Stock {
  const load = noStock();
  const can = (resource: Resource) => Math.max(0, Math.min(need[resource], Math.floor(stores[resource]) - GREAT_SPARE) - load[resource]);
  for (let room = GREAT_HOLD; room > 0; ) {
    const open = RESOURCES.filter((resource) => can(resource) >= 1);
    const wanted = open.reduce((sum, resource) => sum + need[resource], 0);
    if (open.length === 0) break;
    const before = room;
    for (const resource of open) {
      const take = Math.min(room, can(resource), Math.max(1, Math.floor((before * need[resource]) / wanted)));
      load[resource] += take;
      room -= take;
    }
  }
  return load;
}

/** How much of the part under way there is, from 0 to 1: what has been brought is half of it, and raising it the rest. */
export function partShare(work: GreatWork, now: number, pace: number): number {
  if (isFinished(work)) return 0;
  if (work.doneAt !== null) return 1 - Math.max(0, Math.min(1, (work.doneAt - now) / paced(PART_MS, pace))) / 2;
  const all = RESOURCES.reduce((sum, resource) => sum + PART_STOCK[resource], 0);
  return RESOURCES.reduce((sum, resource) => sum + Math.min(PART_STOCK[resource], work.stock[resource]), 0) / all / 2;
}

/** What it is called in a field, there and at a gate's far end. */
export const GREAT_ID = `p${ORBIT}-great`;
export const RING_ID = `p${ORBIT}-ring`;
export const isGreat = (id: string): boolean => id === GREAT_ID || id === RING_ID;
/** How far out they stand, and how far apart at least. */
const GREAT_RADIUS = 50;
const APART = 45;
/** Where they stand: the same places every time, for a given map, as clear as can be of any depot there could be. */
export function greatPost(seed: number, system: StarSystem, id: string): { x: number; y: number } {
  const key = `${seed}|${system.id}`;
  let posts = greatPosts.get(key);
  if (!posts) {
    const taken = systemDetail(seed, system).bodies.flatMap((_, body) => workKindsAt(seed, system, body).map((kind) => depotPost(seed, system.id, { body, kind }))).concat(workPost(seed, system, { body: ORBIT, kind: 'shipyard' }));
    const places = Array.from({ length: 48 }, (_, i) => {
      const at = { x: Math.cos((i / 24) * Math.PI) * GREAT_RADIUS, y: Math.sin((i / 24) * Math.PI) * GREAT_RADIUS };
      return { ...at, room: Math.min(20, ...taken.map((post) => Math.hypot(post.x - at.x, post.y - at.y))) };
    }).sort((a, b) => b.room - a.room);
    const first = places[0]!;
    const second = places.find((place) => Math.hypot(place.x - first.x, place.y - first.y) >= APART)!;
    greatPosts.set(key, (posts = [first, second].map(({ x, y }) => ({ x, y }))));
  }
  return posts[id === GREAT_ID ? 0 : 1]!;
}
const greatPosts = new Map<string, { x: number; y: number }[]>();

/** Whether a system has the city it takes. */
export const hasGreatCity = (works: readonly Work[]): boolean => works.some((work) => work.kind === 'city' && work.level >= GREAT_CITY && !work.hurt);

/** Whether a gate's two ends both stand and are held by its holder or, at the far end, a friend of theirs. It works even where a system has gone dark: it may be what lights that up again. */
export function gateWorks(gate: GreatWork, holding: (system: string) => Pick<Holding, 'owner'> | undefined, friends: (a: string, b: string, at: string) => boolean): boolean {
  if (gate.kind !== 'gate' || !greatInAction(gate) || !gate.to || gate.to.opensAt !== null) return false;
  const [near, far] = [holding(gate.system), holding(gate.to.system)];
  return near !== undefined && far !== undefined && friends(near.owner, far.owner, gate.to.system);
}

/** Systems that lighthouses in action keep the Tide from. */
export function underLight(graph: RouteGraph, lights: Iterable<string>): Set<string> {
  const lit = new Set<string>();
  for (const light of lights) {
    const from = graph.index.get(light);
    if (from !== undefined) graph.ids.forEach((id, i) => Math.hypot(graph.x[i]! - graph.x[from]!, graph.y[i]! - graph.y[from]!) <= LIGHT_RANGE && lit.add(id));
  }
  return lit;
}

// The flagship: see fits.ts for what it can do.

/** What one costs beside its share of FIT_STOCK, however large the fleet, and how long it takes to build. */
export const FLAGSHIP_CREDITS = 1000;
export const FLAGSHIP_MS = 300_000;

