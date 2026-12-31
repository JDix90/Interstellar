import { HAVEN_RADIUS, RELIC_RADIUS, callsYou, nameInStatic, hasLog, logWriter, outskirtsOf, relicPost, type Point, type StarSystem } from '@galaxy/shared';
import type { GameStore } from './store.ts';
import type { Layer, SoundName } from './sounds.ts';

// What is heard under everything else: a few low layers that come and go with
// where the player is looking. They step back while there is fighting, and as
// a Tide comes near they stop, one after another, until its clicking is all
// that is left. It is worked out here, and sound.ts plays it.

/** What sort of place it is, to the ear. */
export type Mood = 'map' | 'home' | 'free' | 'edge' | 'signal' | 'fallen';

export interface Around {
  mood: Mood;
  /** How near something very old is, from 0 to 1. */
  old: number;
  fight: boolean;
  /** How near a Tide is, from 0 to 1. */
  tide: number;
}
export type Levels = Record<Layer, number>;

const SILENT: Levels = { deep: 0, air: 0, warm: 0, lone: 0, old: 0 };
const MOODS: Record<Mood, Partial<Levels>> = {
  map: { deep: 0.75, air: 0.5 },
  home: { deep: 0.4, warm: 0.8, air: 0.2 },
  free: { deep: 0.65, warm: 0.25, air: 0.4 },
  edge: { deep: 0.6, air: 0.7, lone: 0.3 },
  signal: { deep: 0.5, air: 0.6, lone: 0.5 },
  // Where the Tide has been there is only the wind.
  fallen: { air: 0.45 },
};
/** How near a Tide is when each layer stops, in the order they do. */
const STOPS: Levels = { warm: 0.2, lone: 0.4, old: 0.55, air: 0.7, deep: 0.9 };
/** Over how much of its coming a layer goes, and how far everything steps back from a fight. */
const FADES = 0.12;
const STEP_BACK = 0.35;

export function levelsFor({ mood, old, fight, tide }: Around): Levels {
  const base: Levels = { ...SILENT, ...MOODS[mood], old: 0.9 * old };
  // Beside something very old the rest makes room for it.
  const room = 1 - 0.6 * old;
  const level = (layer: Layer) => base[layer] * (layer === 'old' ? 1 : room) * (fight ? STEP_BACK : 1) * Math.max(0, Math.min(1, (STOPS[layer] - tide) / FADES));
  return { deep: level('deep'), air: level('air'), warm: level('warm'), lone: level('lone'), old: level('old') };
}

/** How the background is just now. `ships` are where the player's own are in the field, `dark` how dark it is there, and `hot` whether something is going on. */
export function aroundOf(store: GameStore, here: { system: StarSystem; signal: string | null } | null, ships: readonly Point[], dark: number, hot: boolean, seed: number): Around {
  const { tide } = store;
  const spread = tide && tide.origin !== null ? Math.max(0, Math.min(1, (store.tideNow() - tide.tremorAt) / Math.max(1, tide.startAt - tide.tremorAt))) : 0;
  const mine = tide !== null && tide.strikes.some((strike) => strike.outcome === null && store.holdings.get(strike.system) === store.you);
  if (!here) return { mood: 'map', old: 0, fight: hot, tide: mine ? 0.15 + 0.6 * spread : 0.3 * spread };
  const { system, signal } = here;
  if (signal !== null) return { mood: 'signal', old: store.readings.get(signal) === 'door' ? 0.7 : 0, fight: hot, tide: dark * 0.6 };
  const relic = store.relicAt(system.id);
  const post = relic && !relic.carrier ? relicPost(seed, system) : null;
  const off = post && ships.length > 0 ? Math.min(...ships.map((ship) => Math.hypot(ship.x - post.x, ship.y - post.y))) : Infinity;
  const old = Math.max(0, Math.min(1, 2 - off / RELIC_RADIUS));
  const out = ships.length > 0 && ships.every(({ x, y }) => Math.hypot(x, y) > HAVEN_RADIUS);
  const wild = store.wild.get(system.id);
  const mood: Mood = wild && !wild.taken ? 'fallen' : out ? 'edge' : store.holdings.has(system.id) ? 'home' : 'free';
  return { mood, old, fight: hot, tide: dark };
}

/** The seconds between one thing far off and the next, given a roll from 0 to 1, and what it is. Null where nothing calls: near a Tide, or where one has been. */
export function farOff({ mood, tide, fight }: Around, roll: number): { in: number; name: SoundName; gain: number } | null {
  if (tide > 0.35 || fight || mood === 'fallen') return null;
  const lonely = mood === 'edge' || mood === 'signal';
  return { in: (lonely ? 25 : 45) + 50 * roll, name: (roll * 7) % 1 < (lonely ? 0.65 : 0.3) ? 'far' : 'toll', gain: lonely ? 0.3 : 0.2 };
}

// Somebody is reading out names, where an old beacon or a listening post still
// hears them. Nothing ever says why.

/** How near a ship has to be to hear, and for how long before the first. */
export const HEARS_NAMES = 24;
const LISTEN_MS = 5000;
/** From one name to the next: about as long as it takes to say one, and then to wait for an answer. */
export const NAME_EVERY_MS = 9000;
/** A listener's own name comes to nobody who has not stayed for this many others, and then not again for this long. */
export const OWN_AFTER = 5;
export const OWN_APART_MS = 3 * 24 * 3_600_000;
/** Raiders this near drown it out. */
const DROWNS = 80;

export interface Name {
  text: string;
  /** What it is heard from. */
  site: number;
  x: number;
  y: number;
}

/** When the listener last heard their own name, kept from visit to visit. */
export interface Calls {
  last(): number | null;
  called(at: number): void;
}

/** Listens for names. Ask every second or so. */
export class StaticEar {
  /** Where the player is listening, since when, how many names they have heard there, and whether theirs was one. */
  private at: { key: string; since: number; heard: number; called: boolean } | null = null;
  private last = -1;

  private readonly seed: number;
  private readonly near: (system: string) => readonly string[];
  private readonly calls: Calls;

  constructor(seed: number, near: (system: string) => readonly string[], calls: Calls) {
    this.seed = seed;
    this.near = near;
    this.calls = calls;
  }

  /**
   * The name being read at this moment, once. Whoever listens anywhere near
   * the same place hears the same one, but for their own, which only they
   * hear. After that there is only the wait, for as long as they stay.
   */
  hear(store: GameStore, now = store.now()): Name | null {
    const { field, you } = store;
    const units = field ? [...field.units.values()] : [];
    const mine = units.filter((unit) => unit.owner === you && store.ships.has(unit.id));
    const beside = (at: Point, reach: number) => mine.some((ship) => Math.hypot(ship.x - at.x, ship.y - at.y) <= reach);
    // A beacon has been read once it has nothing more to tell.
    const site = field?.sites.find((other) => (other.kind === 'post' || (other.kind === 'beacon' && field.hidden === 0 && other.progress === 0)) && beside(other, HEARS_NAMES));
    if (!field || !site || (site.kind === 'beacon' && units.some((unit) => /^[rh]\d+$/.test(unit.id) && beside(unit, DROWNS)))) {
      this.at = null;
      return null;
    }
    const key = `${field.system}|${site.id}`;
    if (this.at?.key !== key) this.at = { key, since: now, heard: 0, called: false };
    const n = Math.floor(now / NAME_EVERY_MS);
    // Never from the middle of one.
    if (n * NAME_EVERY_MS < this.at.since + LISTEN_MS || n === this.last) return null;
    this.last = n;
    if (this.at.called) return null;
    const where = { site: site.id, x: site.x, y: site.y };
    const [own, last] = [store.me?.name, this.calls.last()];
    if (own && this.at.heard >= OWN_AFTER && (last === null || now - last >= OWN_APART_MS) && callsYou(this.seed, you!, n)) {
      this.at.called = true;
      this.calls.called(now);
      return { text: own, ...where };
    }
    this.at.heard++;
    const place = store.signals.get(field.system)?.base ?? field.system;
    return { text: nameInStatic(this.seed, place, n, this.writers(place)), ...where };
  }

  /** Whoever left a log in a derelict here, or in the systems next to it. */
  private writers(place: string): string[] {
    return [place, ...this.near(place)].flatMap((system) => outskirtsOf(this.seed, system).sites.filter(({ id, kind }) => kind === 'derelict' && hasLog(this.seed, system, id)).map(({ id }) => logWriter(this.seed, system, id)));
  }
}

/** The sound of a name being read: one of as many beats as it has. */
export const soundOfName = (name: string): SoundName => (['said2', 'said3', 'said4', 'said5'] as const)[Math.max(0, Math.min(3, (name.toLowerCase().match(/[aeiouy]+/g)?.length ?? 2) - 2))]!;
