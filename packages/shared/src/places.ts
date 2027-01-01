import { beltOf, BELT_HALF, inBelt, WORLD_SIZE, worldPost, ORBIT_START, ORBIT_STEP, FIELD_SCALE, type Belt } from './belt.ts';
import type { Point } from './field.ts';
import { SPACING } from './formations.ts';
import { RELIC_RADIUS, relicPost } from './lore.ts';
import { DEN, HAVEN_RADIUS, outskirtsOf } from './outskirts.ts';
import { createRng, hashString, type Rng } from './rng.ts';
import type { StarSystem } from './schema.ts';
import { signalHeart, type SignalKind } from './signals.ts';
import { systemDetail } from './system.ts';

// Places to fight in: clouds of dust and the wrecks of great old ships, out in
// the outskirts of a system and at some signals. Everything they do comes from
// two questions that field.ts asks here: can this be seen from there, and does
// a shot get through. The sun and an asteroid belt answer the first as well.
//
// Dust hides whatever is in it from anyone further off than DUST_SIGHT, and so
// does a belt, for a ship that keeps still among its rocks. A wreck stops shots
// and nothing else: ships pass over or under it. Raiders on their rounds do
// not notice a ship that comes at them straight out of the sun until it is
// close. None of it hides the Tide, and none of it is anywhere near a main
// world, where systems are taken and held.
//
// Each system always has the same ones, which the map decides. Only the wrecks
// that battles leave behind are saved.

/** Something hidden is seen from this close, and no further. */
export const DUST_SIGHT = 15;
/** And a ship coming out of the sun, by a raider with nobody to chase. */
export const SUN_SIGHT = 20;
/** How far to either side of the sun still counts as in front of it, in radians. */
export const SUN_HALF = 0.3;
/** How long a ship goes on being hidden once it has fired, or has left whatever hid it. */
export const SURPRISE_MS = 2000;
/** And how long after its last shot it can be seen, wherever it is. */
export const GIVEN_AWAY_MS = 3000;
/** How long whoever has lost a ship looks round where they last saw it. */
export const SEARCH_MS = 4000;

export interface Dust extends Point {
  kind: 'dust';
  /** How far it reaches from the middle. */
  r: number;
  /** The round parts it is made of. */
  puffs: readonly (Point & { r: number })[];
}

export interface GreatWreck extends Point {
  kind: 'wreck';
  /** Which way it points, in radians, and how far it reaches either way. */
  heading: number;
  r: number;
}

export type Cover = Dust | GreatWreck;

/** What there is to hide in and behind somewhere, and where its suns are. */
export interface Ground {
  places: readonly Cover[];
  sun: Point | null;
  belt: Belt | null;
}
export const OPEN_SPACE: Ground = { places: [], sun: null, belt: null };

const apart = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);

/** The cloud somewhere is in, if it is in one. */
export const dustAt = (places: readonly Cover[], at: Point): Dust | null =>
  (places.find((place) => place.kind === 'dust' && apart(place, at) <= place.r && place.puffs.some((puff) => apart(puff, at) <= puff.r)) as Dust | undefined) ?? null;

/** The two ends of a wreck. */
export const endsOf = ({ x, y, heading, r }: GreatWreck): [Point, Point] => [
  { x: x + Math.cos(heading) * r, y: y + Math.sin(heading) * r },
  { x: x - Math.cos(heading) * r, y: y - Math.sin(heading) * r },
];

const side = (a: Point, b: Point, at: Point): number => (b.x - a.x) * (at.y - a.y) - (b.y - a.y) * (at.x - a.x);

/** The wreck that stops a shot from one place to another, or null if it gets there. */
export function inTheWay(places: readonly Cover[], from: Point, to: Point): GreatWreck | null {
  for (const place of places) {
    if (place.kind !== 'wreck') continue;
    const [a, b] = endsOf(place);
    if (side(a, b, from) * side(a, b, to) < 0 && side(from, to, a) * side(from, to, b) < 0) return place;
  }
  return null;
}

/** Whether somewhere has the sun right behind it, looked at from a place out in the outskirts. */
export function inTheSun(sun: Point | null, from: Point, at: Point): boolean {
  if (!sun || Math.hypot(from.x, from.y) <= HAVEN_RADIUS) return false;
  const off = Math.atan2(sun.y - from.y, sun.x - from.x) - Math.atan2(at.y - from.y, at.x - from.x);
  return Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) <= SUN_HALF;
}

/**
 * Where some ships stand that are sent to a place, given where each would be
 * in formation round it. Sent into a cloud, they draw together until all of
 * them are in it, if they can; sent into a belt, they stand along it, among
 * the rocks. Anywhere else they stand as they are.
 */
export function standIn({ places, belt }: Pick<Ground, 'places' | 'belt'>, at: Point, offsets: readonly Point[]): { at: Point; offsets: Point[] } {
  const as = { at: { x: at.x, y: at.y }, offsets: offsets.map(({ x, y }) => ({ x, y })) };
  const cloud = dustAt(places, at);
  if (cloud) {
    let best = { ...as, out: Infinity };
    for (const close of [1, 0.85, 0.7, 0.55]) {
      for (const inward of [0, 0.25, 0.5, 0.75, 1]) {
        const to = { x: at.x + (cloud.x - at.x) * inward, y: at.y + (cloud.y - at.y) * inward };
        const round = offsets.map(({ x, y }) => ({ x: x * close, y: y * close }));
        const out = round.filter(({ x, y }) => !dustAt([cloud], { x: to.x + x, y: to.y + y })).length;
        if (out < best.out) best = { at: to, offsets: round, out };
        if (out === 0) return { at: to, offsets: round };
      }
    }
    return { at: best.at, offsets: best.offsets };
  }
  if (!belt || offsets.length === 0 || !inBelt(belt, at)) return as;
  const angle = Math.atan2(at.y - belt.y, at.x - belt.x);
  const on = (turn: number): Point => ({ x: belt.x + Math.cos(angle + turn) * belt.radius, y: belt.y + Math.sin(angle + turn) * belt.radius });
  // Each keeps to the side of the others that it was on.
  const along = offsets.map(({ x, y }, i) => ({ i, by: -x * Math.sin(angle) + y * Math.cos(angle) })).sort((a, b) => a.by - b.by || a.i - b.i);
  const to = on(0);
  const round = Array<Point>(offsets.length);
  along.forEach(({ i }, n) => {
    const place = on(((n - (offsets.length - 1) / 2) * SPACING) / belt.radius);
    round[i] = { x: place.x - to.x, y: place.y - to.y };
  });
  return { at: to, offsets: round };
}

// --- Where they are ------------------------------------------------------------

/** How long a great wreck is, either way from its middle. */
const WRECK_HALF = 15;
/** How far from the haven anything of the sort keeps, and from the edge of the outskirts. */
const CLEAR_OF_HAVEN = 8;
const OUTERMOST = 234;
/** How far apart two of them are at the least, and how far they are from the guns of a den. */
const GAP = 16;
const CLEAR_OF_DEN = DEN.range + 5;
/** And the furthest the one near a den is from it, so that whoever goes for that can make something of it. */
const BY_DEN = 82;
/** How much room a sun takes. */
const SUN_ROOM = 26;
/** How many there are, by luck: none in one system of ten, and three at most. */
const HOW_MANY = [0.1, 0.35, 0.7];

/** Where a system's suns are in its field. */
export function sunOf(system: StarSystem, seed: number): Point {
  const detail = systemDetail(seed, system);
  const main = Math.max(0, detail.bodies.findIndex((body) => body.main));
  const angle = detail.bodies[main]!.phase * Math.PI * 2;
  const out = (ORBIT_START + main * ORBIT_STEP) / FIELD_SCALE;
  return { x: -Math.cos(angle) * out, y: -Math.sin(angle) * out };
}

/** To the tenth of a unit, so that they are short to send and the same for whoever works them out. */
const tenth = (value: number): number => Math.round(value * 10) / 10;

/** A cloud, made of one large puff with others round it, more to either side than across. */
function cloud(rng: Rng, middle: Point): Dust {
  const at = { x: tenth(middle.x), y: tenth(middle.y) };
  const turn = rng.range(0, Math.PI * 2);
  const puffs = [{ ...at, r: tenth(rng.range(16, 19)) }];
  for (const way of [0, 0.5, 1, 1.5]) {
    const angle = turn + (way + rng.range(-0.1, 0.1)) * Math.PI;
    const out = way % 1 === 0 ? rng.range(11, 15) : rng.range(5, 9);
    puffs.push({ x: tenth(at.x + Math.cos(angle) * out), y: tenth(at.y + Math.sin(angle) * out), r: tenth(rng.range(11, 14)) });
  }
  return { kind: 'dust', ...at, r: Math.max(...puffs.map((puff) => apart(puff, at) + puff.r)), puffs };
}
const wreck = ({ x, y }: Point, heading: number): GreatWreck => ({ kind: 'wreck', x: tenth(x), y: tenth(y), heading: Math.round(heading * 1000) / 1000, r: WRECK_HALF });
/** How much room either takes, before it is known just how it lies. */
const ROOM: Record<Cover['kind'], number> = { dust: 29, wreck: WRECK_HALF + 3 };

const taken = new Map<string, (Point & { r: number })[]>();
/** What there is in a system that places keep clear of: its worlds, its suns, what lies in its outskirts, and where a relic may stand. */
function crowd(seed: number, system: StarSystem): (Point & { r: number })[] {
  const key = `${seed}|${system.id}`;
  let all = taken.get(key);
  if (!all) {
    const detail = systemDetail(seed, system);
    all = [
      ...detail.bodies.map((body, i) => ({ ...worldPost(detail, i), r: body.radius * WORLD_SIZE + 7 })),
      ...outskirtsOf(seed, system.id).sites.map(({ x, y, kind }) => ({ x, y, r: kind === 'den' ? CLEAR_OF_DEN : 13 })),
      { ...sunOf(system, seed), r: SUN_ROOM },
      { ...relicPost(seed, system), r: RELIC_RADIUS + 4 },
    ];
    taken.set(key, all);
  }
  return all;
}

const made = new Map<string, Cover[]>();

/** The places there are in a system's outskirts: the same every time, for a given map. */
export function placesOf(seed: number, system: StarSystem): Cover[] {
  const key = `${seed}|${system.id}`;
  let places = made.get(key);
  if (places) return places;
  const rng = createRng((hashString(`places|${system.id}`) ^ seed) >>> 0);
  const luck = rng.next();
  const count = HOW_MANY.filter((share) => luck >= share).length;
  const others = crowd(seed, system);
  const belt = beltOf(systemDetail(seed, system));
  const den = outskirtsOf(seed, system.id).sites.find(({ kind }) => kind === 'den');
  places = [];
  for (let n = 0; n < count; n++) {
    // Turn and turn about, so that a system with two has one of each.
    const kind: Cover['kind'] = n === 0 ? (rng.next() < 0.6 ? 'dust' : 'wreck') : places[n - 1]?.kind === 'dust' ? 'wreck' : 'dust';
    const r = ROOM[kind];
    for (let tries = 0; tries < 200; tries++) {
      const angle = rng.range(0, Math.PI * 2);
      // The first of them is within reach of the den, if there is one.
      const by = n === 0 && den ? den : { x: 0, y: 0 };
      const out = by === den ? rng.range(CLEAR_OF_DEN + r, BY_DEN) : Math.sqrt(rng.range((HAVEN_RADIUS + CLEAR_OF_HAVEN + r) ** 2, (OUTERMOST - r) ** 2));
      const at = { x: by.x + Math.cos(angle) * out, y: by.y + Math.sin(angle) * out };
      const from = Math.hypot(at.x, at.y);
      if (from < HAVEN_RADIUS + CLEAR_OF_HAVEN + r || from > OUTERMOST - r) continue;
      if (others.some((other) => apart(other, at) < other.r + r) || places.some((other) => apart(other, at) < other.r + r + GAP)) continue;
      if (belt && Math.abs(apart(at, belt) - belt.radius) < BELT_HALF + r) continue;
      // One near a den lies across the way to it, to be of use as cover.
      places.push(kind === 'dust' ? cloud(rng, at) : wreck(at, by === den ? angle + Math.PI / 2 + rng.range(-0.4, 0.4) : rng.range(0, Math.PI)));
      break;
    }
  }
  made.set(key, places);
  return places;
}

/** All there is to hide in and behind in a system, with the wrecks that battles have left. */
export const groundOf = (seed: number, system: StarSystem, wrecks: readonly GreatWreck[] = []): Ground => ({
  places: wrecks.length > 0 ? [...placesOf(seed, system), ...wrecks] : placesOf(seed, system),
  sun: sunOf(system, seed),
  belt: beltOf(systemDetail(seed, system)),
});

/** What there is of the kind at a signal: wrecks among a dead fleet and where the Tide has been, and dust where raiders gather. */
export function signalPlaces(seed: number, id: string, kind: SignalKind): Cover[] {
  const heart = signalHeart(seed, id);
  const rng = createRng((hashString(`places|${id}`) ^ seed) >>> 0);
  // They lie on the side that ships come from, to one side of the way there or the other.
  const back = Math.atan2(-heart.y, -heart.x);
  const way = rng.next() < 0.5 ? 1 : -1;
  const by = (out: number, turn: number): Point => ({ x: heart.x + Math.cos(back + way * turn) * out, y: heart.y + Math.sin(back + way * turn) * out });
  const across = (turn: number): number => back + way * turn + Math.PI / 2 + rng.range(-0.5, 0.5);
  switch (kind) {
    case 'graves':
      return [wreck(by(54, 0.35), across(0.35)), wreck(by(56, -1.15), across(-1.15))];
    case 'remnant':
      return [wreck(by(52, 0.5), across(0.5)), wreck(by(56, -0.9), across(-0.9))];
    case 'muster':
      return [cloud(rng, by(66, 0.45)), wreck(by(50, -0.8), across(-0.8))];
    case 'ark':
      return [wreck(by(40, 0.8), across(0.8))];
    case 'vault':
    case 'lost':
      return [cloud(rng, by(62, 0.55))];
    default:
      return [];
  }
}

// --- What battles leave ----------------------------------------------------------

/** A battle that cost at least this many ships, so many of them pilots', leaves what is left of them behind, and a system keeps so many such wrecks at most. */
export const BATTLE_LOSSES = 6;
export const BATTLE_PILOTS = 2;
/** And one that cost this many is talked of all over the galaxy. */
export const GREAT_BATTLE = 20;
/** It is over once no ship has been lost for so long. */
export const BATTLE_OVER_MS = 45_000;
export const MOST_BATTLE_WRECKS = 2;

/** What a battle left, drifted together: real cover from then on, until two later battles have left theirs. */
export interface BattleWreck extends Point {
  system: string;
  heading: number;
  /** When it was, how many ships were lost there, and the pilots whose ships were in it. */
  at: number;
  lost: number;
  /** By name, with what to call those there who were nobody's. */
  who: string[];
}
/** The ones a system has, the older first. */
export interface Battlefield {
  system: string;
  left: BattleWreck[];
}

export const wreckLeft = ({ x, y, heading }: BattleWreck): GreatWreck => wreck({ x, y }, heading);

/** Where what a battle leaves comes to rest: as near to where it was fought as there is room, but out of the haven. */
export function wreckPost(seed: number, system: StarSystem, near: Point, others: readonly Point[], random: () => number): Point & { heading: number } {
  const r = ROOM.wreck;
  const all = [...crowd(seed, system), ...placesOf(seed, system), ...others.map(({ x, y }) => ({ x, y, r }))];
  const belt = beltOf(systemDetail(seed, system));
  const least = HAVEN_RADIUS + CLEAR_OF_HAVEN + r;
  const from = near.x === 0 && near.y === 0 ? random() * Math.PI * 2 : Math.atan2(near.y, near.x);
  const start = Math.min(OUTERMOST - r, Math.max(least, Math.hypot(near.x, near.y)));
  let best = { x: Math.cos(from) * start, y: Math.sin(from) * start };
  let [clear, off] = [-Infinity, Infinity];
  for (let out = least; out <= OUTERMOST - r; out += 8) {
    for (let i = 0; i < 72; i++) {
      const at = { x: Math.cos(from + (i / 36) * Math.PI) * out, y: Math.sin(from + (i / 36) * Math.PI) * out };
      const room = Math.min(0, ...all.map((other) => apart(other, at) - other.r - r), belt ? Math.abs(apart(at, belt) - belt.radius) - BELT_HALF - r : 0);
      const far = apart(at, near);
      if (room > clear + 0.01 || (room >= clear - 0.01 && far < off)) [best, clear, off] = [at, Math.max(clear, room), far];
    }
  }
  return { ...best, heading: random() * Math.PI };
}
