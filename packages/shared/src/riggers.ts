import { beltOf, worldPost } from './belt.ts';
import type { Journey } from './game.ts';
import type { StarSystem } from './schema.ts';
import { scanBerth } from './surveys.ts';
import type { SystemDetail } from './system.ts';
import { onPort, ORBIT, workPost, type Work, type WorkKind } from './works.ts';

// Riggers: ships that build and do nothing else. Nobody flies one by hand.
// Whoever orders something built on a world where nobody lives has their
// nearest idle Rigger fly there and get on with it, and one that is done stays
// where it is until it is wanted again. One alone is slow, and more on the same
// job are quicker.
//
// A city builds on its own world without one, quicker the larger it is, and the
// people of a main world can put up a city there by themselves. What is ordered
// while no Rigger is free waits for the next that is.
//
// A Rigger at work is there to be seen beside the world it builds on, and to be
// shot at. It is unarmed, and one that is destroyed is gone, though what it was
// building only waits for another.

export interface Rigger {
  id: string;
  owner: string;
  /** The system it is at, or set out from. */
  at: string;
  journey: Journey | null;
  /** What it is building, or on its way to build. */
  job: { system: string; body: number; kind: WorkKind } | null;
}

export const RIGGER_CREDITS = 80;
export const RIGGER_HULL = 120;
/** What a pilot gets for destroying a rival's. */
export const RIGGER_BOUNTY = 40;
/** How long its journeys take, as a share of a cutter's. */
export const RIGGER_TRAVEL = 1;
/** How many a pilot with so many systems can have. They are no part of the fleet. */
const FIRST_RIGGERS = 2;
export const MOST_RIGGERS = 6;
export const rigLimit = (systems: number): number => Math.min(MOST_RIGGERS, FIRST_RIGGERS + Math.floor(systems / 3));

/** How fast so many of them build together. At 1 a job takes the time given in works.ts. */
const CREW_SPEED = [0, 0.5, 1, 1.4, 1.7];
export const MOST_CREW = CREW_SPEED.length - 1;
export const crewSpeed = (crew: number): number => CREW_SPEED[Math.min(crew, MOST_CREW)]!;
/** How fast people build on their own world, by the level of the city there. */
const CITY_SPEED = [1, 1, 1.5, 2.25];

/** What is due when nobody is at work on it: never, as far as anyone counts. */
export const UNMANNED = 1e15;
/** Whether something is being built at this moment, and not only waiting for a Rigger. */
export const isRising = (work: Pick<Work, 'doneAt'>): boolean => work.doneAt !== null && work.doneAt < UNMANNED;

/** Which city builds something: the one on its world, or for what is part of a spaceport, the one below it. */
const cityFor = ({ bodies }: SystemDetail, works: readonly Work[], body: number, kind: WorkKind): Work | undefined =>
  works.find((work) => work.kind === 'city' && work.level > 0 && !work.hurt && (onPort(kind) ? bodies[work.body]?.main : work.body === body));

/** How fast those who live there build something by themselves, or null if it takes Riggers. */
export function peopleSpeed(detail: SystemDetail, works: readonly Work[], body: number, kind: WorkKind): number | null {
  const city = cityFor(detail, works, body, kind);
  if (city) return CITY_SPEED[city.level]!;
  return kind === 'city' && detail.bodies[body]?.main ? CITY_SPEED[0]! : null;
}

/** What the people of a world are building already, there or on the spaceport over it, if anything. They do one thing at a time. */
export function peopleBusy(detail: SystemDetail, works: readonly Work[], body: number, kind: WorkKind): Work | undefined {
  const worldOf = (work: Pick<Work, 'body' | 'kind'>) => (onPort(work.kind) ? detail.bodies.findIndex(({ main }) => main) : work.body);
  return works.find((work) => work.doneAt !== null && work.site?.by !== 'riggers' && worldOf(work) === worldOf({ body, kind }));
}

/** Puts so many hands to something being built, and says when it is done at that rate. */
export function manned(work: Work, speed: number, t: number): Work {
  const site = work.site!;
  const left = Math.max(0, site.left - Math.max(0, t - site.since) * site.speed);
  return { ...work, doneAt: speed > 0 ? t + left / speed : UNMANNED, site: { ...site, left, since: t, speed } };
}

/** How far on something being built is, from 0 to 1. */
export function siteShare({ site }: Pick<Work, 'site'>, t: number): number {
  return site ? Math.min(1, 1 - Math.max(0, site.left - Math.max(0, t - site.since) * site.speed) / site.whole) : 0;
}

/** Where a Rigger is while it builds something, in the system's field, and which way it faces: beside the world, on the side towards the main one. */
export function rigPost(seed: number, system: StarSystem, detail: SystemDetail, { body, kind }: Pick<Work, 'body' | 'kind'>, n: number): { x: number; y: number; facing: number } {
  const about = (at: { x: number; y: number }, out: number, inward: number) => {
    // One to either side of the middle, and then further round.
    const angle = inward + (n === 0 ? 0 : Math.ceil(n / 2) * (n % 2 ? 0.7 : -0.7));
    return { x: at.x + Math.cos(angle) * out, y: at.y + Math.sin(angle) * out, facing: angle + Math.PI };
  };
  if (body === ORBIT) {
    const at = workPost(seed, system, { body, kind });
    return about(at, 8, Math.atan2(at.y, at.x));
  }
  const world = detail.bodies[body];
  if (!world) {
    // The nearest part of the belt.
    const { x, y, radius } = beltOf(detail)!;
    const [out, k] = [Math.hypot(x, y), radius / Math.hypot(x, y)];
    const at = out === 0 ? { x: radius, y: 0 } : { x: x - x * k, y: y - y * k };
    return about(at, 5, Math.atan2(-at.y, -at.x));
  }
  const at = worldPost(detail, body);
  return about(at, scanBerth(world), at.x === 0 && at.y === 0 ? 0 : Math.atan2(-at.y, -at.x));
}

/** Where one with nothing to do waits, and which way it faces: beside the shipyard, or where that would be. */
export function rigBerth(seed: number, system: StarSystem, n: number): { x: number; y: number; facing: number } {
  const yard = workPost(seed, system, { body: ORBIT, kind: 'shipyard' });
  const out = Math.atan2(yard.y, yard.x);
  // To either side in turn, clear of what may be fixed to the yard.
  const aside = (n % 2 ? -1 : 1) * (11 + Math.floor(n / 2) * 6);
  return { x: yard.x - Math.sin(out) * aside, y: yard.y + Math.cos(out) * aside, facing: out };
}

/** Whether a unit in a field is a Rigger. */
export const isRigger = (id: string): boolean => id.startsWith('k_');
