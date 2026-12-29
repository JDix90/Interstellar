import { describe, expect, it } from 'vitest';
import {
  DEN_BOUNTY,
  FIELD_STEP_MS,
  FREIGHTER_HULL,
  FREIGHT_TRAVEL,
  HOLD,
  LEAST_LOAD,
  LOAD_MS,
  PILE_CAP,
  RAID_GAP_MS,
  RAID_MS,
  RAIDER_BOUNTY,
  UNLOAD_MS,
  YIELD,
  berthOf,
  buildRouteGraph,
  creditsAt,
  generateGalaxy,
  isRobber,
  noStock,
  outskirtsOf,
  pileAt,
  raidersFor,
  stockAt,
  systemDetail,
  totalOf,
  upkeepAt,
  workKindsAt,
  type FieldView,
  type Fit,
  type Freighter,
  type Player,
  type Ship,
  type Stock,
  type Work,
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
const hasDen = (id: string) => outskirtsOf(galaxy.seed, id).sites.some((site) => site.kind === 'den');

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
  // Enough of the rest for the mine to keep going.
  Object.assign(inside.accounts.get(ada)!.stock, { fuel: 450, food: 450 });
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

describe('World: freighters', () => {
  it('carries what a system makes along the supply line to the capital, unloads, and goes back for more', () => {
    const { world, deltas, news, run, until, me, ore, freighter, pile, ada } = line();
    const had = ore();
    // Only what is used up there, by the city and the mine, comes out of store.
    const { ore: _, fuel, food } = upkeepAt(world.snapshot().works.find(({ system }) => system === outpost)!.works, 0, []);
    expect(me().output).toEqual({ ore: 0, fuel: -fuel, food: -food });
    expect(freighter()).toMatchObject({ owner: ada, home: outpost, at: outpost, journey: null, cargo: noStock(), raid: null });
    expect(told(news, ada, /^A freighter now carries what /)).toBe(true);
    run(LOAD_MS + 200);
    const out = freighter();
    // It goes the way supply comes, a quarter as fast as a cutter would.
    expect(out.journey!.stops.map((stop) => stop.id)).toEqual([outpost, middle, capital]);
    const hop = (a: string, b: string) => Math.min(...graph.edges[graph.index.get(a)!]!.filter((edge) => graph.ids[edge.to] === b).map((edge) => edge.hours)) * 1000;
    expect(out.journey!.stops.at(-1)!.at - out.journey!.stops[0]!.at).toBeCloseTo((hop(outpost, middle) + hop(middle, capital)) * FREIGHT_TRAVEL, -1);
    expect(out.cargo.ore).toBe(Math.floor((LOAD_MS / 1000) * 3 * YIELD));
    expect(pile().ore).toBeLessThan(1);
    expect(ore()).toBe(had);
    until(() => freighter().at === capital && !freighter().journey);
    expect(ore()).toBe(had);
    run(UNLOAD_MS + 200);
    expect(ore()).toBe(had + out.cargo.ore);
    expect(freighter()).toMatchObject({ back: true, cargo: noStock(), journey: { stops: [{ id: capital }, { id: middle }, { id: outpost }] } });
    until(() => freighter().at === outpost && !freighter().journey);
    expect(freighter().back).toBe(false);
    // What has gathered meanwhile goes with it the next time.
    until(() => totalOf(freighter().cargo) > 0);
    expect(freighter().cargo.ore).toBeGreaterThan(out.cargo.ore);
    // Whoever only saw the changes knows as much.
    const last = deltas.flatMap((d) => d.freighters ?? []).at(-1)!;
    expect({ ...last, journey: { stops: last.journey!.stops } }).toEqual({ ...freighter(), journey: { stops: freighter().journey!.stops } });
  });

  it('loads no more than it holds, and lets no more than so much wait', () => {
    const { inside, clock, run, freighter, pile, until } = line();
    const works = [...inside.freighters.values()][0]!;
    works.until += 2_000_000;
    run(600_000);
    expect(pile().ore).toBe(PILE_CAP);
    works.until = clock.now;
    until(() => freighter().journey !== null);
    expect(freighter().cargo.ore).toBe(HOLD);
    expect(pile().ore).toBeCloseTo(PILE_CAP - HOLD, 0);
  });

  it('puts what is made at the capital straight into stores, and what waits there when it becomes the capital', () => {
    const { world, inside, clock, run, ada, me, ore, freighter } = line();
    run(20_000);
    const had = ore();
    inside.accounts.get(ada)!.credits = 1000;
    expect(world.setCapital(ada, outpost)).toEqual({ ok: true });
    run(200);
    expect(ore()).toBeGreaterThan(had + 8);
    expect(me().output.ore).toBeCloseTo(3 * YIELD);
    expect(freighter()).toBeUndefined();
    expect(world.snapshot().piles.every((pile) => totalOf(pileAt(pile, clock.now)) === 0)).toBe(true);
  });

  it('waits while the system is cut off, and keeps what is there', () => {
    const { inside, run, until, freighter, pile, rival, ships } = line();
    const { bob } = rival(middle, 'cutter');
    run(LOAD_MS + 10_000);
    expect(freighter()).toMatchObject({ journey: null, at: outpost });
    expect(pile().ore).toBeGreaterThan(LEAST_LOAD);
    for (const ship of ships(bob)) inside.destroy(inside.ships.get(ship.id)!);
    inside.holdings.delete('');
    until(() => freighter().journey !== null, 10_000);
  });

  it('leaves what waits in a captured system to whoever takes it, and its freighter with them', () => {
    const { world, inside, run, freighter, rival, give } = line();
    run(30_000);
    const { bob } = rival(outpost, 'cutter');
    give(bob, outpost);
    inside.accounts.get(bob)!.capital = outpost;
    inside.reprice(bob, 0);
    run(300);
    expect(freighter()).toBeUndefined();
    expect(world.snapshot().players.find((p) => p.id === bob)!.stock.ore).toBeGreaterThan(12);
  });

  it('is there after a restart, having waited while the server was down', () => {
    const store = new SqliteStore(':memory:');
    const { world, clock, run, freighter, pile } = line(store);
    run(LOAD_MS + 3000);
    const before = freighter();
    expect(before.journey).not.toBeNull();
    const waiting = pile().ore;
    world.rest();
    const down = 500_000;
    const waits = new World(galaxy, store, () => clock.now, () => 0, 1, false, false, true).snapshot();
    expect(pileAt(waits.piles.find((p) => p.system === outpost)!, clock.now).ore).toBeCloseTo(waiting, 1);
    const later = new World(galaxy, store, () => clock.now + down, () => 0, 1, false, false, true).snapshot();
    const after = later.freighters.find((f) => f.home === outpost)!;
    expect(after.cargo).toEqual(before.cargo);
    expect(after.journey!.stops).toEqual(before.journey!.stops.map((stop) => ({ ...stop, at: stop.at + down })));
    store.close();
  });

  it('has none where nobody guards systems', () => {
    const world = new World(galaxy, new MemoryStore(), () => 1_000_000, () => 0, 1, false, false, false);
    world.join(undefined, 'Ada');
    world.tick();
    expect(world.snapshot().freighters).toEqual([]);
  });

  describe('and raiders', () => {
    it('leaves a new line alone for a while, then stops a laden one where a den is near', () => {
      const { inside, clock, run, until, news, ada, freighter } = line();
      // The first freighter put raids off.
      const other = line();
      expect(other.inside.accounts.get(other.ada)!.raidDue).toBe(Infinity);
      inside.accounts.get(ada)!.raidDue = clock.now + RAID_GAP_MS;
      run(RAID_GAP_MS - 5000);
      expect(freighter().raid).toBeNull();
      until(() => freighter().raid !== null);
      const { raid, cargo, at, since, until: end } = freighter();
      expect(raid!.left).toBe(raidersFor(cargo));
      expect([outpost, middle, capital]).toContain(at);
      expect([at, ...near(at)]).toContain(raid!.from);
      expect(hasDen(raid!.from)).toBe(true);
      expect(end - since).toBe(RAID_MS);
      expect(told(news, ada, /stopped your freighter at .+ Drive them off/)).toBe(true);
      expect(inside.accounts.get(ada)!.raidDue).toBeGreaterThan(clock.now + RAID_GAP_MS / 2);
    });

    it('carries the cargo off to their den if nobody comes, where whoever destroys it finds it', () => {
      const { world, clock, run, until, news, ada, ore, credits, freighter, raids, place } = line();
      raids();
      until(() => freighter().raid !== null);
      const { cargo, raid } = freighter();
      const had = ore();
      run(RAID_MS + 200);
      expect(freighter()).toMatchObject({ raid: null, cargo: noStock() });
      expect(told(news, ada, /^Raiders took \d+ ore from your freighter .+ destroy that to get it back\.$/)).toBe(true);
      const from = raid!.from;
      expect(world.snapshot().raiders.find((r) => r.system === from)).toMatchObject({ den: true, loot: cargo });
      const den = outskirtsOf(galaxy.seed, from).sites.find((site) => site.kind === 'den')!;
      place(ada, from);
      const paid = credits();
      (world as unknown as { denFell(system: string, den: { site: number; by: string; inside: number }, t: number): void }).denFell(from, { site: den.id, by: ada, inside: 0 }, clock.now);
      expect(ore()).toBeCloseTo(had + cargo.ore);
      expect(credits() - paid).toBeCloseTo(DEN_BOUNTY, 0);
      expect(world.snapshot().raiders.find((r) => r.system === from)!.loot).toBeUndefined();
    });

    it('does not trouble a line with no den near it', () => {
      const { run, news, ada, raids, quiet } = line();
      quiet(...new Set([outpost, middle, capital].flatMap((at) => [at, ...near(at)])));
      raids();
      run(300_000);
      expect(told(news, ada, /stopped your freighter/)).toBe(false);
    });

    it('fights whatever is there when the time is up, and lets it go if beaten', () => {
      const { run, until, news, ada, ore, freighter, raids, place, credits, ships } = line();
      for (let i = 0; i < 3; i++) place(ada, outpost);
      raids();
      until(() => freighter().raid !== null);
      const { cargo } = freighter();
      const [had, paid] = [ore(), credits()];
      run(RAID_MS + 200);
      expect(freighter().raid).toBeNull();
      expect(freighter().cargo).toEqual(cargo);
      expect(told(news, ada, /were driven off\. Your freighter .+ is on its way again\./)).toBe(true);
      expect(credits() - paid).toBeGreaterThanOrEqual(RAIDER_BOUNTY - 0.01);
      expect(ships(ada)).toHaveLength(4);
      until(() => ore() > had);
      expect(ore()).toBeCloseTo(had + cargo.ore);
    });

    it('is driven off by hand, by ships that come for it', () => {
      const { world, run, until, news, ada, freighter, raids, place, views, credits } = line();
      const sent = [place(ada, outpost), place(ada, outpost)];
      raids();
      until(() => freighter().raid !== null);
      expect(freighter().at).toBe(outpost);
      world.view(ada, outpost);
      run(300);
      const units = views.at(-1)!.view.units;
      const berth = berthOf(galaxy.seed, freighter().id);
      expect(units.filter((unit) => isRobber(unit.id))).toHaveLength(freighter().raid!.left);
      const paid = credits();
      world.steer(ada, outpost, berth.x, berth.y, sent);
      until(() => freighter().raid === null, 40_000);
      expect(credits() - paid).toBeGreaterThanOrEqual(RAIDER_BOUNTY - 0.01);
      expect(totalOf(freighter().cargo)).toBeGreaterThan(0);
      expect(told(news, ada, /driven off/)).toBe(true);
    });

    it('answers the call with ships ordered to relieve, and settles it at once when asked', () => {
      const { world, run, until, ada, guard, freighter, raids, ships } = line();
      world.setOrder(ada, guard, 'relieve');
      raids();
      until(() => freighter().raid !== null);
      expect(ships(ada)[0]!.journey!.stops.at(-1)!.id).toBe(freighter().at);
      until(() => !ships(ada)[0]!.journey);
      expect(world.autofight(ada, freighter().at)).toEqual({ ok: true });
      expect(freighter().raid).toBeNull();
      run(200);
    });
  });

  describe('and rivals', () => {
    it('is robbed by ships sent to meet it, who keep half and come home', () => {
      const { world, until, news, ada, ore, freighter, rival, ships } = line();
      const base = near(middle).find((id) => id !== capital && id !== outpost && id !== middle)!;
      const { bob, sent } = rival(base, 'runner');
      expect(world.rob(bob, sent, freighter().id)).toMatchObject({ ok: false, code: 'too-late' });
      until(() => freighter().journey !== null);
      const { cargo, id } = freighter();
      expect(world.rob(ada, [ships(ada)[0]!.id], id)).toMatchObject({ ok: false, code: 'bad-order' });
      const had = ore(bob);
      expect(world.rob(bob, sent, id)).toEqual({ ok: true });
      expect(ships(bob)[0]!.journey!.stops.at(-1)!.id).toBe(base);
      until(() => totalOf(freighter().cargo) === 0);
      expect(ore(bob)).toBeCloseTo(had + Math.floor(cargo.ore / 2));
      expect(told(news, bob, /^You robbed Ada's freighter near .+, and kept \d+ ore\.$/)).toBe(true);
      expect(told(news, ada, /^Bob robbed your freighter from /)).toBe(true);
      // It goes on to the next stop and turns for home there. He goes home too, and has nothing more to say.
      expect(freighter()).toMatchObject({ back: true });
      until(() => !ships(bob)[0]!.journey);
      expect(ships(bob)[0]!.at).toBe(base);
      expect(told(news, bob, /did not meet/)).toBe(false);
      until(() => freighter().at === outpost && !freighter().journey);
    });

    it('is fought for by its escort, which flies with it there and back', () => {
      const { world, until, ada, freighter, rival, ships, place, inside } = line();
      const base = near(middle).find((id) => id !== capital && id !== outpost && id !== middle)!;
      const escort = [place(ada, outpost, 'bulwark'), place(ada, outpost, 'lance'), place(ada, outpost, 'lance')];
      for (const id of escort) expect(world.setOrder(ada, id, 'escort')).toEqual({ ok: true });
      expect(world.setOrder(ada, ships(ada).find((s) => s.at === capital)!.id, 'escort')).toMatchObject({ ok: false, code: 'bad-order' });
      until(() => freighter().journey !== null);
      const guards = () => ships(ada).filter((s) => escort.includes(s.id));
      for (const ship of guards()) expect(ship.journey!.stops.at(-1)).toEqual(freighter().journey!.stops.at(-1));
      const { bob, sent } = rival(base, 'cutter');
      expect(world.rob(bob, sent, freighter().id)).toEqual({ ok: true });
      const { cargo } = freighter();
      until(() => !inside.ships.has(sent[0]!));
      expect(freighter().cargo).toEqual(cargo);
      expect(guards()).toHaveLength(3);
      until(() => freighter().back);
      for (const ship of guards()) expect(ship.journey!.stops.at(-1)!.id).toBe(outpost);
      until(() => !freighter().journey);
      expect(guards().every((ship) => ship.at === outpost && ship.order.kind === 'escort')).toBe(true);
      });

    it('sends an escort that has lost its freighter back to wait for it', () => {
      const { world, until, ada, guard, ships } = line();
      expect(world.setOrder(ada, guard, 'escort', outpost)).toEqual({ ok: true });
      until(() => !ships(ada)[0]!.journey && ships(ada)[0]!.at === outpost);
      // An order given by hand ends it.
      world.move(ada, guard, middle);
      expect(ships(ada)[0]!.order).toEqual({ kind: 'guard' });
    });

    it('is robbed on reaching a system they blockade, unless a friend is there to hold it open', () => {
      for (const held of [false, true]) {
        const { until, freighter, rival, place, ada, news } = line();
        until(() => freighter().journey !== null);
        rival(middle, 'cutter');
        if (held) place(ada, middle);
        until(() => totalOf(freighter().cargo) === 0);
        expect(told(news, ada, /^Bob robbed your freighter/)).toBe(!held);
      }
    });

    it('gives up what it is loading to ships that fire on it', () => {
      const { world, run, until, ada, news, freighter, rival, ore, views } = line();
      run(25_000);
      const { bob, sent } = rival(outpost, 'cutter', 'cutter');
      world.view(bob, outpost);
      run(300);
      const { id } = freighter();
      expect(views.at(-1)!.view.units.find((unit) => unit.id === id)).toMatchObject({ owner: ada, hull: FREIGHTER_HULL });
      const berth = berthOf(galaxy.seed, id);
      const had = ore(bob);
      world.steer(bob, outpost, berth.x, berth.y, sent);
      // Nobody fires on it until told to.
      run(12_000);
      expect(views.at(-1)!.view.units.find((unit) => unit.id === id)!.hull).toBe(FREIGHTER_HULL);
      expect(world.target(bob, outpost, id)).toEqual({ ok: true });
      until(() => told(news, bob, /^You robbed Ada's freighter at /), 30_000);
      expect(ore(bob)).toBeGreaterThan(had + 3);
      // It has fled, and comes back.
      run(200);
      expect(views.at(-1)!.view.units.some((unit) => unit.id === id)).toBe(false);
      run(9000);
      expect(views.at(-1)!.view.units.some((unit) => unit.id === id)).toBe(true);
    });
  });
});
