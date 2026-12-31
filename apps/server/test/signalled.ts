import { expect } from 'vitest';
import { FIELD_STEP_MS, signalAt, signalHeart, type Fit, type Reading, type Ship, type SignalKind } from '@galaxy/shared';
import type { Store } from '../src/store.ts';
import { capital, galaxy, graph, line } from './line.ts';

/** Ada's line, with ships of the kinds given at her capital and a signal a short way out from it. */
export function signalled(kind: SignalKind, fits: Fit[] = ['cutter'], store?: Store, base = capital, roll?: () => number) {
  const game = line(store, roll);
  const { world, inside, clock, ada, guard, place, run } = game;
  inside.destroy(inside.ships.get(guard)!);
  const sent = fits.map((fit) => place(ada, capital, fit));
  const i = graph.index.get(base)!;
  const readings: { to: string; reading: Reading }[] = [];
  world.onReading = (to, reading) => readings.push({ to, reading });
  const signal = world.place({ gx: graph.x[i]! + 0.2, gy: graph.y[i]!, base, kind }, clock.now);
  world.tick();
  const { id } = signal;
  const heart = signalHeart(galaxy.seed, id);
  const ship = (which = sent[0]!): Ship => world.snapshot().ships.find((s) => s.id === which)!;
  const go = (ships = sent) => expect(world.expedition(ada, ships, id)).toEqual({ ok: true });
  /** Sends them all, and waits until they are there. */
  const arrive = (ships = sent) => {
    go(ships);
    game.until(() => ships.every((s) => signalAt(ship(s)?.journey ?? null, clock.now) === id));
    // Ships that nobody watches come back to where they came in.
    world.view(ada, id);
    run(FIELD_STEP_MS);
  };
  /** Makes a player's ships there too tough to lose, for tests of what comes after the fighting. */
  const tough = () => {
    const camp = (world as unknown as { camps: Map<string, { ships: Map<string, { hull: number; max: number }> }> }).camps.get(id)!;
    for (const unit of camp.ships.values()) unit.hull = unit.max = 1e6;
  };
  const listed = () => world.snapshot().signals.find((s) => s.id === id);
  return { ...game, signal, id, sent, heart, ship, go, arrive, tough, listed, readings };
}
