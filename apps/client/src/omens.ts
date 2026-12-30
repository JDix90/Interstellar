import { breakerMuster, FIELD_SCALE, RIPPLE_WARNING_MS, strikeOn, tideRegion, type RouteGraph } from '@galaxy/shared';
import type { GameStore } from './store.ts';
import { callerOf } from './tide.ts';
import type { Coming } from './tidewave.ts';

// What there is to hear and see of the Tide besides what the screen says: its
// horn, the lamps of the free peoples near where it gathers going out one by
// one, and how dark the sky has become. All of it is worked out from what
// every pilot is told anyway. Nothing ever says what these mean.

/** How long before a tremor its horn is first heard, very faint. */
export const HORN_AHEAD_MS = 120_000;
/** The share of the time from the tremor to the first strike in which the lamps go out. */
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

/** The systems of free peoples whose lamps have gone out, and how far a Tide's dark has spread, from 0 to 1. */
export function lampsOut(graph: RouteGraph, store: GameStore): { out: Set<string>; spread: number } {
  const { tide } = store;
  if (!tide || tide.origin === null) return { out: new Set(), spread: 0 };
  const over = Math.max(1, (tide.startAt - tide.tremorAt) * LAMPS_SHARE);
  const spread = Math.max(0, Math.min(1, (store.tideNow() - tide.tremorAt) / over));
  const free = region(graph, tide.origin).filter((system) => !store.holdings.has(system));
  return { out: new Set(free.slice(0, Math.floor(spread * free.length))), spread };
}

let last: { graph: RouteGraph; origin: string; systems: string[] } | null = null;
function region(graph: RouteGraph, origin: string): string[] {
  if (last?.graph !== graph || last.origin !== origin) last = { graph, origin, systems: tideRegion(graph, origin).map(({ system }) => system) };
  return last.systems;
}

/** How dark it is at a system, from 0 to 1, and the system it comes from. */
export function duskAt(store: GameStore, system: string, out: ReadonlySet<string>): { dark: number; from: string | null } {
  const { tide } = store;
  const strike = strikeOn(tide, system);
  if (tide && strike) {
    const now = store.tideNow();
    const from = strike.from ?? tide.origin;
    const most = strike.from ? 0.7 : 1;
    const share = (start: number, end: number) => Math.max(0, Math.min(1, (now - start) / Math.max(1, end - start)));
    if (strike.breakers === null) return { dark: most * (0.12 + 0.43 * share(strike.from ? strike.gathersAt - RIPPLE_WARNING_MS : tide.tremorAt, strike.gathersAt)), from };
    return { dark: most * (0.65 + 0.35 * share(strike.gathersAt, strike.landsAt)), from };
  }
  if (out.has(system)) return { dark: 0.32, from: tide?.origin ?? null };
  // What it has taken it leaves half dark, until somebody takes it back.
  const wild = store.wild.get(system);
  return { dark: wild && !wild.taken ? 0.42 : 0, from: null };
}

/** Where breakers at a system gather and take what they get, in map units from its main world, or null if there are none. */
export function musterAt(store: GameStore, seed: number, system: string): { x: number; z: number } | null {
  const strike = strikeOn(store.tide, system);
  const wild = store.wild.get(system);
  if (!wild && (!strike || strike.breakers === null)) return null;
  const { x, y } = breakerMuster(seed, system, strike && strike.breakers !== null ? store.tide!.n : wild!.tide);
  return { x: x * FIELD_SCALE, z: y * FIELD_SCALE };
}

/** The wave behind the breakers at a system. A breaker sent alone has none. */
export function waveAt(store: GameStore, seed: number, system: string): Omit<Coming, 'left'> | null {
  const strike = strikeOn(store.tide, system);
  if (!strike || strike.breakers === null || strike.from !== undefined) return null;
  const now = store.tideNow();
  const gathered = Math.max(0, Math.min(1, (now - strike.gathersAt) / Math.max(1, strike.landsAt - strike.gathersAt)));
  return { muster: musterAt(store, seed, system)!, gathered, loose: now >= strike.landsAt };
}
