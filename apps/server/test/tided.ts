// A Tide on its way to Ada's three systems, for tests of what it does to the free worlds near them.
import type { Tide, TideRhythm, Wild } from '@galaxy/shared';
import { MemoryStore, type Store } from '../src/store.ts';
import { capital, galaxy, line, middle, outpost } from './line.ts';

export interface Deep {
  tide: Tide;
  population: Map<string, { pays: number; wardens: number }>;
  relics: Map<string, { at: string }>;
  changeWild(wild: Wild): void;
  setTrust(player: string, system: string, trust: number, t: number): void;
  wardensAt(system: string): number;
  wardensFell(system: string, left: number, by: string[], t: number): void;
}

/** Ada's three systems, and a Tide on its way to them, whose tremor has just been felt. */
export function coming({ rhythm = true, store = new MemoryStore(), before = () => {}, relics = false }: { rhythm?: boolean | TideRhythm; store?: Store; before?: (game: ReturnType<typeof line> & { deep: Deep }) => void; relics?: boolean } = {}) {
  const game = line(store, () => 0.22, false, false, rhythm, false, {}, relics);
  const deep = game.world as unknown as Deep;
  game.quiet(capital, middle, outpost);
  before({ ...game, deep });
  const { world, clock, ada } = game;
  const tide = () => world.snapshot().tide;
  const worlds = () => tide().overrun ?? [];
  const wild = (system: string) => world.snapshot().wild.find((one) => one.system === system);
  /** Goes straight to a time, a stretch at a time. */
  const to = (at: number) => {
    while (clock.now < at) {
      clock.now = Math.min(at, clock.now + 5000);
      world.stir(ada);
      world.tick();
    }
  };
  if (typeof rhythm === 'object') deep.tide.met = { [ada]: 0 };
  to(tide().tremorAt);
  return { ...game, deep, tide, worlds, wild, to };
}

export const placed = (system: string) => galaxy.systems.find(({ id }) => id === system)!;
