import { describe, expect, it } from 'vitest';
import {
  ORBIT,
  depotPost,
  FIELD_STEP_MS,
  RAID_MS,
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
  type Player,
  type Ship,
  type Stock,
  type Work,
  type StationKind,
} from '@galaxy/shared';
import { MemoryStore, SqliteStore, type Store } from '../src/store.ts';
import { World, type Delta } from '../src/world.ts';

/** The usual map, without economies, so that everything takes and earns the same. */
const galaxy = (() => {
  const map = generateGalaxy(7, 200);
  return { ...map, systems: map.systems.map((s) => ({ ...s, facts: { ...s.facts!, economy: '' } })) };
})();
const graph = buildRouteGraph(galaxy);
const near = (id: string) => [...new Set(graph.edges[graph.index.get(id)!]!.map((edge) => graph.ids[edge.to]!))];
const detail = (id: string) => systemDetail(galaxy.seed, galaxy.systems.find((s) => s.id === id)!);
const mineAt = (id: string) => detail(id).bodies.findIndex((_, i) => workKindsAt(galaxy.seed, galaxy.systems.find((s) => s.id === id)!, i).includes('mine'));

/** Three systems in a line, the first and last not joined, all with a place for a mine. */
const [capital, middle, outpost] = (() => {
  for (const a of graph.ids) {
    for (const b of near(a)) {
      const c = near(b).find((id) => id !== a && !near(a).includes(id) && mineAt(id) >= 0);
      if (c && mineAt(b) >= 0 && mineAt(a) >= 0) return [a, b, c];
    }
  }
  throw new Error('no such line');
})() as [string, string, string];

interface Inside {
  holdings: Map<string, string>;
  ships: Map<string, Ship>;
  freighters: Map<string, Freighter>;
  accounts: Map<string, { credits: number; stock: Stock; capital: string | null; raidDue: number }>;
  supplyStale: boolean;
  setWardens(system: string, left: number): void;
  setDefence(system: string, hulls: number[]): void;
  changeWorks(system: string, change: { works?: Work[]; guards?: number; returnsAt?: number }, t: number): void;
  changed(ship: Ship): void;
  destroy(ship: Ship): void;
  reprice(owner: string, t: number): void;
  changeOutskirts(system: string, change: { gone?: number; downed: number[] }): void;
}

/** Ada with her capital at one end of the line and a mine of level 3 at the other, where her one ship is not. No raids until asked for. */
function line(store: Store = new MemoryStore(), roll: () => number = () => 0) {
  const clock = { now: 1_000_000 };
  const world = new World(galaxy, store, () => clock.now, roll, 1, false, false, true);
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
  inside.reprice(ada, clock.now);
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

const told = (news: { to: string; text: string }[], to: string, text: RegExp) => news.some((item) => item.to === to && text.test(item.text));

describe('World: stations', () => {
  const plain = { level: 1, doneAt: null, hurt: false, mendsAt: null };
  /** Ada's line, with a large city at each end and the stations given over the capital. */
  function stations(kinds: StationKind[], at = capital, store?: Store) {
    const game = line(store);
    const { inside, world, clock, ada } = game;
    const main = detail(at).bodies.findIndex((b) => b.main);
    inside.changeWorks(at, { works: [{ ...plain, body: main, kind: 'city', level: 3 }, ...kinds.map((kind): Work => ({ ...plain, body: ORBIT, kind }))], guards: 0, returnsAt: 1e12 }, clock.now);
    Object.assign(inside.accounts.get(ada)!, { credits: 4000, stock: { ore: 900, fuel: 900, food: 900 } });
    inside.reprice(ada, clock.now);
    const worksAt = (system = at) => world.snapshot().works.find((w) => w.system === system)!.works;
    const builds = () => world.snapshot().builds.sort((a, b) => a.doneAt - b.doneAt);
    /** Bob as Ada's ally. */
    const befriend = (bob: string) => {
      world.ally(ada, bob);
      world.ally(bob, ada);
    };
    return { ...game, worksAt, builds, befriend };
  }

  it('builds one for each level of the largest city, for credits, ore and fuel', () => {
    const { world, ada, worksAt, run, me, clock } = stations([]);
    const had = stockAt(me(), clock.now).ore;
    expect(world.raise(ada, capital, ORBIT, 'mine')).toMatchObject({ ok: false, code: 'no-work' });
    expect(world.raise(ada, capital, 0, 'relay')).toMatchObject({ ok: false, code: 'no-work' });
    expect(world.raise(ada, capital, ORBIT, 'relay')).toEqual({ ok: true });
    expect(had - stockAt(me(), clock.now).ore).toBeCloseTo(60, 0);
    expect(worksAt().at(-1)).toMatchObject({ body: ORBIT, kind: 'relay', level: 0 });
    run(120_400);
    expect(worksAt().at(-1)).toMatchObject({ level: 1, doneAt: null });
    expect(world.raise(ada, capital, ORBIT, 'relay')).toMatchObject({ ok: false, message: 'It is as large as it can be.' });
    for (const kind of ['sensors', 'drydock'] as const) {
      expect(world.raise(ada, capital, ORBIT, kind)).toEqual({ ok: true });
      run(120_400);
    }
    expect(world.raise(ada, capital, ORBIT, 'shipyard')).toMatchObject({ ok: false, message: 'There is no room for another station there. Each level of its largest city makes room for one.' });
    // A system without a city has no room at all.
    expect(world.raise(ada, middle, ORBIT, 'relay')).toMatchObject({ ok: false, code: 'no-work' });
  });

  it('keeps a city while its stations need it', () => {
    const { world, ada, worksAt } = stations(['relay']);
    const main = detail(capital).bodies.findIndex((b) => b.main);
    expect(world.raze(ada, capital, main, 'city')).toMatchObject({ ok: false, message: 'Its stations depend on that city. Demolish them first.' });
    expect(world.raze(ada, capital, ORBIT, 'relay')).toEqual({ ok: true });
    expect(world.raze(ada, capital, main, 'city')).toEqual({ ok: true });
    expect(worksAt()).toEqual([]);
  });

  it('builds two ships at once at a shipyard, and goes back to one while it is out of action', () => {
    const { world, ada, builds, clock, inside, run, worksAt } = stations(['shipyard']);
    const from = clock.now;
    for (let i = 0; i < 4; i++) expect(world.build(ada, capital)).toEqual({ ok: true });
    const long = builds()[0]!.doneAt - from;
    expect(builds().map((b) => b.startedAt - from)).toEqual([0, 0, long, long]);
    // Out of action: both that are begun go on, and the others wait their turn, one by one.
    inside.changeWorks(capital, { works: worksAt().map((work) => (work.kind === 'shipyard' ? { ...work, hurt: true, mendsAt: clock.now + 1e6 } : work)) }, clock.now);
    expect(builds().map((b) => b.startedAt - from)).toEqual([0, 0, long, long * 2]);
    inside.changeWorks(capital, { works: worksAt().map((work) => (work.kind === 'shipyard' ? { ...work, hurt: false, mendsAt: null } : work)) }, clock.now);
    expect(builds().map((b) => b.startedAt - from)).toEqual([0, 0, long, long]);
    // Cancelling one that is under way brings the next forward.
    expect(world.cancel(ada, builds()[0]!.id)).toEqual({ ok: true });
    expect(builds().map((b) => b.startedAt - from)).toEqual([0, 0, long]);
    run(long + 400);
    expect(builds()).toHaveLength(1);
  });

  it('sends ships off from a relay in half the time, an ally\u2019s too, and freighters as well', () => {
    const time = (kinds: StationKind[], who: 'ada' | 'ally' | 'other') => {
      const { world, ada, guard, rival, befriend, clock } = stations(kinds);
      let [pilot, ship] = [ada, guard];
      if (who !== 'ada') {
        const { bob, sent } = rival(capital, 'cutter');
        if (who === 'ally') befriend(bob);
        [pilot, ship] = [bob, sent[0]!];
      }
      expect(world.move(pilot, ship, middle)).toEqual({ ok: true });
      return world.snapshot().ships.find((s) => s.id === ship)!.journey!.stops.at(-1)!.at - clock.now;
    };
    const usual = time([], 'ada');
    expect(time(['relay'], 'ada')).toBeCloseTo(usual / 2, -1);
    expect(time(['relay'], 'ally')).toBeCloseTo(usual / 2, -1);
    expect(time(['relay'], 'other')).toBeCloseTo(usual, -1);
  });

  it('holds off a siege with a fortress until it is destroyed, which lasts three minutes', () => {
    const { world, inside, rival, run, until, worksAt, news, ada, clock, ships } = stations(['fortress'], middle);
    const { bob } = rival(middle, ...Array<Fit>(9).fill('bulwark'));
    run(400);
    const sieging = () => ships(bob).some((ship) => ship.claim);
    expect(sieging()).toBe(false);
    world.view(bob, middle);
    const at = depotPost(galaxy.seed, middle, { body: ORBIT, kind: 'fortress' });
    world.steer(bob, middle, at.x, at.y);
    until(() => worksAt().some((work) => work.kind === 'fortress' && work.hurt));
    expect(worksAt().find((work) => work.kind === 'fortress')).toMatchObject({ level: 1, hurt: true });
    expect(told(news, ada, /^Bob destroyed the fortress at .*Nothing else guards it, so a siege can begin/)).toBe(true);
    expect(told(news, bob, /^You destroyed the fortress at .* 75 credits/)).toBe(true);
    run(400);
    expect(sieging()).toBe(true);
    // Once they are gone, it mends.
    for (const ship of world.snapshot().ships.filter((s) => s.owner === bob)) inside.destroy(inside.ships.get(ship.id)!);
    clock.now += 181_000;
    world.tick();
    expect(worksAt().find((work) => work.kind === 'fortress')).toMatchObject({ hurt: false });
  });

  it('counts the fortress when ships are left to fight by themselves', () => {
    const { world, rival, run, worksAt } = stations(['fortress'], middle);
    const { bob } = rival(middle, 'cutter', 'cutter');
    run(400);
    expect(world.autofight(bob, middle)).toEqual({ ok: true });
    // One is lost and the other breaks off.
    expect(world.snapshot().ships.filter((s) => s.owner === bob).map((s) => s.claim)).toEqual([null]);
    expect(worksAt().find((work) => work.kind === 'fortress')).toMatchObject({ hurt: false });
  });

  it('refits for no credits at a drydock', () => {
    const cost = (kinds: StationKind[]) => {
      const { world, ada, guard, credits, inside } = stations(kinds);
      (inside as unknown as { yard(...args: unknown[]): unknown }).yard = () => ({ builders: null, goods: [] });
      const had = credits();
      expect(world.refit(ada, guard, 'lance')).toEqual({ ok: true });
      return Math.round(had - credits());
    };
    expect(cost([])).toBeGreaterThan(20);
    expect(cost(['drydock'])).toBe(0);
  });

  it('gives longer to save a freighter in reach of a sensor array, there or next door', () => {
    const left = (at: string | null) => {
      const { until, freighter, raids, inside, worksAt, clock } = stations(at === capital ? ['sensors'] : [], capital);
      if (at === middle) inside.changeWorks(middle, { works: [{ ...plain, body: ORBIT, kind: 'sensors' }] }, clock.now);
      void worksAt;
      raids();
      until(() => freighter().raid !== null);
      return { at: freighter().at, ms: freighter().until! - clock.now };
    };
    const usual = left(null);
    expect(usual.ms).toBeGreaterThan(RAID_MS * 0.9);
    expect(usual.ms).toBeLessThanOrEqual(RAID_MS);
    expect(left(middle).ms).toBeGreaterThan(RAID_MS * 1.9);
  });

  it('shows the whole outskirts where a sensor array reaches', () => {
    const sites = (kinds: StationKind[]) => {
      const { world, ada, run, views } = stations(kinds);
      world.view(ada, capital);
      run(400);
      return views.filter((v) => v.to === ada).at(-1)!.view.sites.length;
    };
    const all = outskirtsOf(galaxy.seed, capital).sites.length;
    expect(sites(['sensors'])).toBe(all);
    expect(sites([])).toBeLessThan(all);
  });

  it('comes back from a restart as it was', () => {
    const store = new SqliteStore(':memory:');
    const { world, ada, clock, builds, worksAt } = stations(['shipyard', 'fortress'], capital, store);
    for (let i = 0; i < 3; i++) world.build(ada, capital);
    world.raise(ada, capital, ORBIT, 'drydock');
    const before = { builds: builds(), works: worksAt() };
    world.rest();
    const again = new World(galaxy, store, () => clock.now, () => 0, 1, false, false, true).snapshot();
    expect(again.builds.sort((a, b) => a.doneAt - b.doneAt)).toEqual(before.builds);
    expect(again.works.find((w) => w.system === capital)!.works).toEqual(before.works);
  });
});
