// Ada's three systems in a line, which several of these tests are played on.
import {
  type Build,
  FIELD_STEP_MS,
  buildRouteGraph,
  creditsAt,
  generateGalaxy,
  outskirtsOf,
  pileAt,
  stockAt,
  systemDetail,
  workKindsAt,
  type FieldView,
  type Fit,
  type Freighter,
  type Rigger,
  type Player,
  type Ship,
  type Stock,
  type TideRhythm,
  type Work,
} from '@galaxy/shared';
import { MemoryStore, type Store, type Troubles } from '../src/store.ts';
import { World, type Delta, type Extras } from '../src/world.ts';

/** The usual map, without economies, so that everything takes and earns the same. */
export const galaxy = (() => {
  const map = generateGalaxy(7, 200);
  return { ...map, systems: map.systems.map((s) => ({ ...s, facts: { ...s.facts!, economy: '' } })) };
})();
export const graph = buildRouteGraph(galaxy);
export const near = (id: string) => [...new Set(graph.edges[graph.index.get(id)!]!.map((edge) => graph.ids[edge.to]!))];
export const detail = (id: string) => systemDetail(galaxy.seed, galaxy.systems.find((s) => s.id === id)!);
export const mineAt = (id: string) => detail(id).bodies.findIndex((_, i) => workKindsAt(galaxy.seed, galaxy.systems.find((s) => s.id === id)!, i).includes('mine'));

/** Three systems in a line, the first and last not joined, all with a place for a mine. */
export const [capital, middle, outpost] = (() => {
  for (const a of graph.ids) {
    for (const b of near(a)) {
      const c = near(b).find((id) => id !== a && !near(a).includes(id) && mineAt(id) >= 0);
      if (c && mineAt(b) >= 0 && mineAt(a) >= 0) return [a, b, c];
    }
  }
  throw new Error('no such line');
})() as [string, string, string];

export interface Inside {
  builds: Map<string, Build>;
  holdings: Map<string, string>;
  ships: Map<string, Ship>;
  freighters: Map<string, Freighter>;
  riggers: Map<string, Rigger>;
  accounts: Map<string, { credits: number; stock: Stock; capital: string | null; raidDue: number; troubles: Troubles }>;
  supplyStale: boolean;
  surveys: Map<string, number[]>;
  setWardens(system: string, left: number): void;
  setDefence(system: string, hulls: number[]): void;
  changeWorks(system: string, change: { works?: Work[]; guards?: number; returnsAt?: number }, t: number): void;
  changed(ship: Ship): void;
  destroy(ship: Ship): void;
  reprice(owner: string, t: number): void;
  changeOutskirts(system: string, change: { gone?: number; downed: number[] }): void;
}

/** Ada with her capital at one end of the line and a mine of level 3 at the other, where her one ship is not. No raids until asked for. */
export function line(store: Store = new MemoryStore(), roll: () => number = () => 0, signals = false, dangers = false, tides: boolean | number | TideRhythm = false, story: boolean | number | null = false, extras: Extras = {}, relics = false) {
  const clock = { now: 1_000_000 };
  const world = new World(galaxy, store, () => clock.now, roll, 1, tides, relics, true, signals, dangers, story, extras);
  const inside = world as unknown as Inside;
  const deltas: Delta[] = [];
  world.onDelta = (delta) => deltas.push(structuredClone(delta));
  const news: { to: string; text: string }[] = [];
  world.onNews = (to, text) => news.push({ to, text });
  const views: { to: string; view: FieldView }[] = [];
  world.onField = (_system, view, to) => views.push({ to, view });
  const run = (ms: number) => {
    for (let done = 0; done < ms; done += FIELD_STEP_MS) {
      clock.now += FIELD_STEP_MS;
      world.tick();
    }
  };
  const ada = world.join(undefined, 'Ada').playerId;
  const first = [...inside.ships.values()][0]!;
  const give = (player: string, ...systems: string[]) => {
    for (const system of systems) {
      inside.setWardens(system, 0);
      inside.holdings.set(system, player);
      inside.setDefence(system, []);
    }
    inside.supplyStale = true;
  };
  /** Puts a ship of a player's at a system. */
  const place = (player: string, at: string, fit: Fit = 'cutter') => {
    const ship: Ship = { id: `s_${player}${inside.ships.size}${fit}`, owner: player, at, journey: null, claim: null, order: { kind: 'guard' }, fit };
    inside.changed(ship);
    return ship.id;
  };
  give(ada, capital, middle, outpost);
  inside.accounts.get(ada)!.capital = capital;
  inside.destroy(first);
  const guard = place(ada, capital);
  inside.holdings.delete(first.at === capital || first.at === middle || first.at === outpost ? '' : first.at);
  const body = mineAt(outpost);
  inside.changeWorks(outpost, { works: [{ body: detail(outpost).bodies.findIndex((b) => b.main), kind: 'city', level: 3, doneAt: null, hurt: false, mendsAt: null }, { body, kind: 'mine', level: 3, doneAt: null, hurt: false, mendsAt: null }], guards: 0, returnsAt: 1e12 }, clock.now);
  // Enough of the rest for what is there to keep going.
  Object.assign(inside.accounts.get(ada)!.stock, { fuel: 450, food: 450 });
  inside.reprice(ada, clock.now);
  for (const rigger of inside.riggers.values()) Object.assign(rigger, { at: capital, journey: null });
  // She has been over her worlds already.
  for (const system of [capital, middle, outpost]) inside.surveys.set(`${ada}|${system}`, detail(system).bodies.map((_, i) => i));
  world.tick();
  world.tick();
  inside.accounts.get(ada)!.raidDue = Infinity;
  const me = (id = ada): Player => world.snapshot().players.find((p) => p.id === id)!;
  const ore = (id = ada) => stockAt(me(id), clock.now).ore;
  const credits = (id = ada) => creditsAt(me(id), clock.now);
  const freighter = () => world.snapshot().freighters.find((f) => f.home === outpost)!;
  const ships = (id: string) => world.snapshot().ships.filter((s) => s.owner === id);
  const pile = () => pileAt(world.snapshot().piles.find((p) => p.system === outpost)!, clock.now);
  /** Runs until something is so. */
  const until = (so: () => boolean, most = 400_000) => {
    for (let done = 0; !so(); done += FIELD_STEP_MS) {
      if (done > most) throw new Error('it never came to that');
      run(FIELD_STEP_MS);
    }
  };
  /** Has raiders come for the next freighter there is. */
  const raids = () => (inside.accounts.get(ada)!.raidDue = 0);
  /** Bob, far from all this, with ships of the kinds given at a system. */
  const rival = (at: string, ...fits: Fit[]) => {
    const bob = world.join(undefined, 'Bob').playerId;
    for (const ship of ships(bob)) inside.destroy(inside.ships.get(ship.id)!);
    const sent = fits.map((fit) => place(bob, at, fit));
    return { bob, sent };
  };
  const quiet = (...systems: string[]) => {
    for (const system of systems) {
      const plan = outskirtsOf(galaxy.seed, system);
      inside.changeOutskirts(system, { gone: plan.sites.find((site) => site.kind === 'den')?.id, downed: plan.raiders.map((_, n) => n) });
    }
  };
  return { world, inside, store, clock, deltas, news, views, run, until, ada, guard, give, place, me, ore, credits, freighter, ships, pile, raids, rival, quiet };
}

export const told = (news: { to: string; text: string }[], to: string, text: RegExp) => news.some((item) => item.to === to && text.test(item.text));
