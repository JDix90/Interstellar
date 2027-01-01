import { breakerMuster, comingTo, FIELD_SCALE, hiddenAt, RIPPLE_WARNING_MS, type Hidden } from '@galaxy/shared';
import type { Clicking } from './sound.ts';
import type { GameStore } from './store.ts';
import { callerOf } from './tide.ts';
import type { Coming } from './tidewave.ts';

// What there is to hear and see of the Tide besides what the screen says: its
// horn, the lamps of the peoples who hide from it going out one by one (see
// lamps.ts in shared), and how dark the sky has become. All of it is worked out from what
// every pilot is told anyway. Nothing ever says what these mean.

/** How long before a tremor its horn is first heard, very faint. */
export const HORN_AHEAD_MS = 120_000;
/** How long before breakers gather the first of them can be heard. */
const CLICKS_AHEAD_MS = 120_000;
/** The share of the time from the tremor to the first strike in which the dark spreads. */
const LAMPS_SHARE = 0.5;

export interface Horn {
  /** 'far' says nothing of where it is: only that something is out there. */
  kind: 'far' | 'tremor' | 'lone' | 'near';
  /** The system it sounds from, or null if there is no telling. */
  from: string | null;
}

/** Listens for the horn. What sounded before the page was opened is not sounded again. */
export class HornWatch {
  private heard: Set<string> | null = null;

  /** Those to be sounded now, given how things stand. Ask every second or so. */
  hear(store: GameStore): Horn[] {
    const { tide, you } = store;
    if (!tide || you === null || store.link !== 'online') return [];
    const now = store.tideNow();
    const due = new Map<string, Horn>();
    const ahead = tide.tremorAt - now;
    if (tide.origin === null && ahead <= HORN_AHEAD_MS && callerOf(store) === null) due.set(`far|${tide.n}`, { kind: 'far', from: null });
    if (tide.origin !== null) due.set(`tremor|${tide.n}`, { kind: 'tremor', from: tide.origin });
    for (const strike of tide.strikes) {
      if (strike.outcome !== null || store.holdings.get(strike.system) !== you) continue;
      const key = `${strike.system}|${strike.from ? 'lone' : tide.n}`;
      if (strike.from) due.set(`lone|${key}`, { kind: 'lone', from: strike.from });
      if (strike.breakers !== null) due.set(`near|${key}`, { kind: 'near', from: strike.system });
    }
    const { heard } = this;
    this.heard = new Set(due.keys());
    if (heard === null) return [];
    const fresh = [...due].filter(([key]) => !heard.has(key)).map(([, horn]) => horn);
    // Once at a time, and the closest, whatever has come together.
    return fresh.slice(-1);
  }
}

/** How each is played, by where it comes from and where the player is. `right` is how far to the right of them that is, from -1 to 1. */
export const hornSound = ({ kind }: Horn, right: number): { gain: number; pan: number; rate: number } => ({
  gain: { far: 0.16, tremor: 0.75, lone: 0.4, near: 1 }[kind],
  pan: kind === 'far' ? 0 : Math.max(-0.8, Math.min(0.8, right)),
  // It is lower the nearer it is.
  rate: { far: 1.06, tremor: 1, lone: 1.12, near: 0.89 }[kind],
});

/** The systems of free peoples whose lamps are out, and how far a Tide's dark has spread, from 0 to 1. Where the Tide has been they stay out. */
export function lampsOut(store: GameStore): { out: Set<string>; spread: number } {
  const { tide } = store;
  const gone = [...darkWorlds(store), ...(tide?.overrun ?? []).filter(({ breakers, outcome }) => breakers !== null && outcome === null).map(({ system }) => system)];
  if (!tide || tide.origin === null) return { out: new Set(gone), spread: 0 };
  const over = Math.max(1, (tide.startAt - tide.tremorAt) * LAMPS_SHARE);
  const spread = Math.max(0, Math.min(1, (store.tideNow() - tide.tremorAt) / over));
  const hiding = (tide.hidden ?? []).flatMap(({ system, state }) => (state === null || store.holdings.has(system) ? [] : [system]));
  return { out: new Set([...hiding, ...gone]), spread };
}

/** The systems the Tide has taken that nobody has taken back. */
export const darkWorlds = (store: GameStore): string[] => [...store.wild.values()].filter(({ taken }) => !taken).map(({ system }) => system);

/** A world here that hides, if its lamps are out and nobody has taken it since. */
export const dimmed = (store: GameStore, system: string): Hidden | null => (store.holdings.has(system) ? null : hiddenAt(store.tide, system));

/** How close the Tide is to a world it is going by, from 0 to 1: it comes, and it goes. */
function goingBy({ state, passesAt, litAt }: Hidden, now: number): number {
  return Math.max(0, Math.min(1, state === 'past' ? (litAt - now) / Math.max(1, litAt - passesAt) : 1 - (passesAt - now) / CLICKS_AHEAD_MS));
}

/** How dark it is at a system, from 0 to 1, and the system it comes from. */
export function duskAt(store: GameStore, system: string, out: ReadonlySet<string>): { dark: number; from: string | null } {
  const { tide } = store;
  const strike = comingTo(tide, system);
  if (tide && strike) {
    const now = store.tideNow();
    const from = strike.from ?? tide.origin;
    const most = strike.from ? 0.7 : 1;
    const share = (start: number, end: number) => Math.max(0, Math.min(1, (now - start) / Math.max(1, end - start)));
    if (strike.breakers === null) return { dark: most * (0.12 + 0.43 * share(strike.from ? strike.gathersAt - RIPPLE_WARNING_MS : tide.tremorAt, strike.gathersAt)), from };
    return { dark: most * (0.65 + 0.35 * share(strike.gathersAt, strike.landsAt)), from };
  }
  const hidden = dimmed(store, system);
  if (out.has(system)) return { dark: 0.32 + (hidden ? 0.38 * goingBy(hidden, store.tideNow()) : 0), from: tide?.origin ?? null };
  // What it has taken it leaves half dark, until somebody takes it back.
  const wild = store.wild.get(system);
  return { dark: wild && !wild.taken ? 0.42 : 0, from: null };
}

/** Those on their way to a system or going by it, once they are near enough to be heard: how near, from 0 to 1, and where they will gather, or would. */
export function nearing(store: GameStore, seed: number, system: string): { near: number; at: { x: number; z: number } } | null {
  const strike = comingTo(store.tide, system);
  const hidden = strike ? null : dimmed(store, system);
  if ((!strike && !hidden) || (strike && strike.breakers !== null)) return null;
  const near = strike ? 1 - (strike.gathersAt - store.tideNow()) / CLICKS_AHEAD_MS : goingBy(hidden!, store.tideNow());
  if (near <= 0) return null;
  const { x, y } = breakerMuster(seed, system, store.tide!.n);
  return { near: Math.min(1, near), at: { x: x * FIELD_SCALE, z: y * FIELD_SCALE } };
}

/** What there is to hear of the Tide at a system, and all of it falls silent the moment they stop. */
export function clicksOf(at: {
  /** How near those on their way are, from 0 to 1. */
  nearing: number | null;
  /** The wave that is here: how far along its gathering is, whether it has been let go, how far round it has come, and the share of its breakers left. */
  wave: { gathered: number; loose: boolean; round: number; left: number } | null;
  /** How loud each breaker here would be from where it is, from 0 to 1. */
  lights: readonly number[];
  /** Whether they are taking something apart. */
  busy: boolean;
  /** Whether it has just ended. */
  hushed: boolean;
}): Omit<Clicking, 'pan'> {
  if (at.hushed) return { few: 0, many: 0, wide: 0 };
  let [few, many, wide] = [0, 0, 0];
  if (at.nearing !== null) few = 0.1 + 0.16 * at.nearing ** 2;
  const close = Math.max(0, ...at.lights);
  if (at.lights.length > 0) [few, many, wide] = [0.15 + 0.4 * close, 0.25 * close * Math.min(1, 0.4 + 0.2 * at.lights.length), 0.2];
  if (at.wave && !at.wave.loose) {
    const { gathered } = at.wave;
    [few, many, wide] = [0.27 + 0.33 * gathered, 0.03 + 0.2 * gathered ** 2, 0.1 + 0.2 * gathered];
  } else if (at.wave) {
    const { round, left } = at.wave;
    [few, many, wide] = [0.65, (0.22 + 0.5 * round) * (0.5 + 0.5 * left) + 0.22 * close, 0.3 + 0.7 * round];
  }
  if (at.busy) [few, many] = [few + 0.12, many + 0.08];
  return { few: Math.min(1, few), many: Math.min(1, many), wide };
}

/** Where breakers at a system gather and take what they get, in map units from its main world, or null if there are none. */
export function musterAt(store: GameStore, seed: number, system: string): { x: number; z: number } | null {
  const strike = comingTo(store.tide, system);
  const wild = store.wild.get(system);
  if (!wild && (!strike || strike.breakers === null)) return null;
  const { x, y } = breakerMuster(seed, system, strike && strike.breakers !== null ? store.tide!.n : wild!.tide);
  return { x: x * FIELD_SCALE, z: y * FIELD_SCALE };
}

/** How long before a free world falls the wave is let go, at the most. Nobody holds it back there. */
const SWEEP_MS = 25_000;

/** The wave behind the breakers at a system. A breaker sent alone has none. */
export function waveAt(store: GameStore, seed: number, system: string): Omit<Coming, 'left'> | null {
  const strike = comingTo(store.tide, system);
  if (!strike || strike.breakers === null || strike.from !== undefined) return null;
  const now = store.tideNow();
  const { gathersAt, landsAt } = strike;
  const loose = store.holdings.has(system) ? landsAt : landsAt - Math.min(SWEEP_MS, (landsAt - gathersAt) / 3);
  const gathered = Math.max(0, Math.min(1, (now - gathersAt) / Math.max(1, loose - gathersAt)));
  return { muster: musterAt(store, seed, system)!, gathered, loose: now >= loose };
}
