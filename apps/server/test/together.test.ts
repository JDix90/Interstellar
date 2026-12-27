import { describe, expect, it } from 'vitest';
import { BATTERY, LAST_WARNING_MS, ORBIT, POSTING_MS, START_LOYALTY, buildRouteGraph, isLaden, outskirtsOf, type Freighter, type Governor, type GovernorStrength, type Resource, type Ship, type SignalKind, type Tide, type Works } from '@galaxy/shared';
import { MemoryStore, SqliteStore } from '../src/store.ts';
import { World } from '../src/world.ts';
import { capital, detail, galaxy, line, middle, outpost } from './line.ts';

// How what one part of the game does tells on the others.

interface Deep {
  accounts: Map<string, { credits: number; capital: string | null; raidDue: number }>;
  holdings: Map<string, string>;
  defences: Map<string, number[]>;
  hulls: Map<string, { hull: number; at: number }>;
  works: Map<string, Works>;
  outskirts: Map<string, { rescuer: string | null }>;
  freighters: Map<string, Freighter>;
  governors: Map<string, Governor>;
  live: Map<string, unknown>;
  fields: Map<string, { forts: { hull: number }[]; batteries: { hull: number }[] }>;
  tide: Tide;
  free(system: string, t: number): void;
  place(signal: { gx: number; gy: number; base: string; kind: SignalKind }, t: number): { id: string };
  settleRaid(freighter: Freighter, t: number): void;
  setTrust(player: string, system: string, trust: number, t: number): void;
  sway(governor: Governor, by: number, t: number): void;
  hold(strike: Tide['strikes'][number], t: number): void;
  raidersFell(system: string, lost: { n: number; by: string }[], t: number): void;
  batteriesFell(system: string, by: (string | null)[]): void;
  changeOutskirts(system: string, change: { rescuer: string | null }): void;
  isWarlords(system: string): boolean;
}
const deepOf = (world: World) => world as unknown as Deep;
const graph = buildRouteGraph(galaxy);
const main = (system: string) => detail(system).bodies.findIndex((body) => body.main);
const city = (system: string) => ({ body: main(system), kind: 'city' as const, level: 1, doneAt: null, hurt: false, mendsAt: null });

function played(natives = false) {
  const game = natives ? line(undefined, () => 0, true) : line();
  const deep = deepOf(game.world);
  const rich = (credits = 3000) => Object.assign(deep.accounts.get(game.ada)!, { credits, stock: { ore: 900, fuel: 900, food: 900 }, asOf: game.clock.now });
  const appointed = (at: string, strength: GovernorStrength, more: Partial<Governor> = {}) => {
    const governor: Governor = { id: 'g_1', name: 'Ilse Varga', owner: game.ada, at, strength, creed: 'people', loyalty: START_LOYALTY, captor: null, dilemma: null, leavesAt: null, startsAt: 0, ...more };
    deep.governors.set('g_1', governor);
    return governor;
  };
  /** A signal beside a system. */
  const signal = (at: string) => {
    const i = graph.index.get(at)!;
    return deep.place({ gx: graph.x[i]! + 0.2, gy: graph.y[i]!, base: at, kind: 'graves' }, game.clock.now).id;
  };
  /** Has raiders stop Ada's laden freighter at the system in the middle. */
  const stopped = (left: number) => {
    game.until(() => !!game.freighter()?.journey && isLaden(game.freighter()!));
    const freighter = [...deep.freighters.values()].find(({ home }) => home === outpost)!;
    Object.assign(freighter, { at: middle, journey: null, raid: { from: middle, left }, cargo: { ore: 160, fuel: 0, food: 0 } satisfies Record<Resource, number>, since: game.clock.now, until: game.clock.now + 1000 });
    return freighter;
  };
  const befriend = (name: string) => {
    const ally = game.world.join(undefined, name).playerId;
    game.world.ally(game.ada, ally);
    game.world.ally(ally, game.ada);
    return ally;
  };
  const toldTo = (player: string) => game.news.filter(({ to }) => to === player).map(({ text }) => text).join(' ');
  return { ...game, deep, rich, appointed, signal, stopped, befriend, toldTo };
}

describe('signals and the rest', () => {
  it('lets ships sent on from a signal break off once like any others', () => {
    const { world, inside, clock, ada, place, rival, deltas, signal, run, until, guard, ships } = played(true);
    inside.destroy(inside.ships.get(guard)!);
    const mine = [0, 1, 2, 3].map(() => place(ada, capital));
    const id = signal(capital);
    world.tick();
    expect(world.expedition(ada, mine, id)).toEqual({ ok: true });
    run(200);
    expect(world.move(ada, mine, middle)).toEqual({ ok: true });
    const { bob, sent } = rival(middle, ...Array(8).fill('cutter'));
    const { stops } = inside.ships.get(mine[0]!)!.journey!;
    until(() => clock.now >= stops.at(-2)!.at - 100);
    world.move(bob, sent, capital);
    deltas.length = 0;
    run(stops.at(-1)!.at - clock.now + 300);
    const met = deltas.flatMap((delta) => delta.battles ?? []).filter((battle) => battle.between);
    expect(met).toHaveLength(1);
    expect(ships(ada).filter((ship) => mine.includes(ship.id)).length).toBeGreaterThan(0);
  });

  it('sends relief to a system whose own ships are away at a signal', () => {
    const { world, inside, ada, place, rival, signal, run, deep } = played(true);
    const relief = place(ada, middle);
    world.setOrder(ada, relief, 'relieve');
    const away = place(ada, outpost);
    expect(world.expedition(ada, [away], signal(outpost))).toEqual({ ok: true });
    rival(outpost, 'cutter');
    run(1000);
    expect(inside.ships.get(relief)!.journey).not.toBeNull();
    run(60_000);
    expect(deep.holdings.get(outpost)).toBe(ada);
  });
});

describe('freighters and the rest', () => {
  it('take their cargo to the new capital when the old one has fallen into nobody\'s hands', () => {
    const { world, ada, deep, clock, until, run, freighter, inside } = played();
    until(() => !!freighter()?.journey && isLaden(freighter()!));
    deep.accounts.get(ada)!.capital = null;
    deep.free(capital, clock.now);
    inside.reprice(ada, clock.now);
    world.tick();
    expect(world.setCapital(ada, middle)).toEqual({ ok: true });
    run(120_000);
    expect(isLaden(freighter()!) && freighter()!.at === capital && !freighter()!.journey).toBe(false);
    expect(freighter()!.at).not.toBe(capital);
  });

  it('tells each pilot what raiders cost them, and nobody what they cost another', () => {
    const { world, ada, place, stopped, befriend, deep, clock, news, toldTo } = played();
    const cy = befriend('Cy');
    const freighter = stopped(4);
    for (const id of [place(cy, middle, 'runner'), place(ada, middle, 'cutter')]) deep.hulls.set(id, { hull: 3, at: clock.now + 1e9 });
    news.length = 0;
    deep.settleRaid(freighter, clock.now);
    world.tick();
    expect(toldTo(ada)).toContain('You lost 1 Cutter.');
    expect(toldTo(ada)).not.toContain('Runner');
    expect(toldTo(cy)).toContain('You lost 1 Runner.');
  });

  it('tells of batteries lost to raiders, and blames nobody else for them', () => {
    const { ada, inside, stopped, deep, clock, news, toldTo, run, world, place } = played();
    const freighter = stopped(4);
    inside.setDefence(middle, [60]);
    news.length = 0;
    deep.settleRaid(freighter, clock.now);
    world.tick();
    expect(toldTo(ada)).toContain('You lost a battery.');
    inside.setDefence(outpost, [120]);
    place(ada, outpost);
    world.view(ada, outpost);
    run(200);
    deep.batteriesFell(outpost, [null]);
    world.tick();
    expect(toldTo(ada)).toContain('Raiders destroyed a battery of yours');
  });
});

describe('freighters while the server is not running', () => {
  it('wait for as long as it slept', () => {
    const { world, until, freighter, clock, deep } = played();
    until(() => !!freighter()?.journey && isLaden(freighter()!));
    const before = structuredClone(freighter()!);
    clock.now += 600_000;
    world.slept(600_000);
    world.tick();
    expect(freighter()!.journey!.stops.map(({ at }) => at - 600_000)).toEqual(before.journey!.stops.map(({ at }) => at));
    expect(deep.freighters.get(before.id)!.cargo).toEqual(before.cargo);
  });
});

describe('ships that go back and forth while the server is not running', () => {
  const DAY = 86_400_000;
  /** A pilot with a ship on patrol, and how many times it has reached the end of its way. */
  const patrolling = () => {
    const store = new SqliteStore(':memory:');
    const game = line(store);
    const id = game.place(game.ada, capital);
    expect(game.world.setOrder(game.ada, id, 'patrol', middle)).toEqual({ ok: true });
    game.run(1000);
    const turnsOf = (world: World) => {
      const inside = world as unknown as { arrive(convoy: Ship[], t: number): void };
      const { arrive } = inside;
      let turns = 0;
      inside.arrive = function (convoy, t) {
        turns++;
        arrive.call(this, convoy, t);
      };
      return () => turns;
    };
    const again = () => new World(galaxy, store, () => game.clock.now, () => 0, 1, false, false, true);
    const flying = (world: World) => world.snapshot().ships.find((ship) => ship.id === id)!;
    return { ...game, store, turnsOf, again, flying };
  };

  it('has a patrol carry on where it was, and not fly every round since then at once', () => {
    const { world, clock, store, turnsOf, again, flying } = patrolling();
    const before = flying(world);
    expect(before.journey).not.toBeNull();
    world.rest();
    clock.now += DAY;
    const later = again();
    expect(flying(later).journey!.stops.map(({ at }) => at - DAY)).toEqual(before.journey!.stops.map(({ at }) => at));
    const turns = turnsOf(later);
    later.tick();
    expect(turns()).toBe(0);
    for (let i = 0; i < 600; i++) {
      clock.now += 200;
      later.tick();
    }
    expect(turns()).toBeGreaterThan(1);
    expect(flying(later).order.kind).toBe('patrol');
    store.close();
  });

  it('does the same after a server that was stopped before it had caught up', () => {
    const { world, clock, store, turnsOf, again, flying } = patrolling();
    world.rest();
    clock.now += DAY;
    // All that it had saved is that it was running.
    store.saveAlive(clock.now);
    store.commit();
    const later = again();
    const turns = turnsOf(later);
    later.tick();
    expect(turns()).toBeLessThanOrEqual(2);
    expect(flying(later).journey!.stops.at(-1)!.at).toBeGreaterThan(clock.now);
    store.close();
  });

  it('has a patrol wait for as long as the machine slept', () => {
    const { world, clock, store, turnsOf, flying } = patrolling();
    const before = flying(world).journey!.stops.map(({ at }) => at);
    clock.now += DAY;
    world.slept(DAY);
    const turns = turnsOf(world);
    world.tick();
    expect(turns()).toBe(0);
    expect(flying(world).journey!.stops.map(({ at }) => at - DAY)).toEqual(before);
    store.close();
  });

  it('has a freighter that kept trying to set out try once', () => {
    const { world, clock, store, again, until, freighter, ada, rival } = patrolling();
    until(() => !!freighter());
    // With enemies there it goes on waiting, for as long as they stay.
    rival(outpost, 'cutter');
    world.rest();
    clock.now += DAY;
    store.saveAlive(clock.now);
    store.commit();
    const later = again();
    const inside = later as unknown as { tendFreighter(freighter: Freighter, t: number): void };
    const { tendFreighter } = inside;
    let tries = 0;
    inside.tendFreighter = function (one, t) {
      tries += Number(one.owner === ada);
      tendFreighter.call(this, one, t);
    };
    later.tick();
    expect(tries).toBeLessThanOrEqual(3);
    store.close();
  });

  it('keeps an escort beside its freighter', () => {
    const { world, clock, store, again, flying, ada, place, until, freighter } = patrolling();
    const guard = place(ada, outpost);
    expect(world.setOrder(ada, guard, 'escort', outpost)).toEqual({ ok: true });
    const escort = (of: World) => of.snapshot().ships.find((ship) => ship.id === guard)!;
    until(() => !!freighter()?.journey && !!escort(world).journey);
    world.rest();
    clock.now += DAY;
    const later = again();
    const theirs = later.snapshot().freighters.find(({ home }) => home === outpost)!;
    expect(escort(later).journey!.stops.at(-1)).toMatchObject({ id: theirs.journey!.stops.at(-1)!.id, at: theirs.journey!.stops.at(-1)!.at });
    expect(flying(later).order.kind).toBe('patrol');
    store.close();
  });
});

describe('orders', () => {
  it('to go after a freighter are saved in place of what a ship was doing before', () => {
    const { world, rival, until, freighter, inside, store, ada, place } = played();
    const { bob, sent } = rival(middle, 'runner');
    place(ada, middle);
    Object.assign(inside.ships.get(sent[0]!)!, { order: { kind: 'patrol', between: [middle, capital] } });
    until(() => !!freighter()?.journey && isLaden(freighter()!));
    expect(world.rob(bob, sent, freighter()!.id)).toEqual({ ok: true });
    expect(store.load().ships.find(({ id }) => id === sent[0])!.order).toEqual({ kind: 'guard' });
  });

  it('that change nothing are not sent to everyone', () => {
    const { world, ada, place, deltas } = played();
    const ship = place(ada, outpost);
    world.tick();
    expect(world.setRole(ada, outpost, 'watch')).toEqual({ ok: true });
    deltas.length = 0;
    expect(world.setOrder(ada, ship, 'guard')).toEqual({ ok: true });
    expect(world.setRole(ada, outpost, 'watch')).toEqual({ ok: true });
    expect(deltas).toEqual([]);
  });

  it('to demolish are refused while enemies are there', () => {
    const { world, ada, rival, deep } = played();
    const { body, kind } = deep.works.get(outpost)!.works[0]!;
    rival(outpost, 'cutter');
    expect(world.raze(ada, outpost, body, kind)).toMatchObject({ ok: false, code: 'contested' });
  });
});

describe('governors and the rest', () => {
  it('will not be moved out of the way once they have made up their mind to leave', () => {
    const { world, ada, inside, clock, appointed, deep, run } = played();
    for (const system of [capital, outpost]) inside.changeWorks(system, { works: [city(system)] }, clock.now);
    deep.sway(appointed(outpost, 'envoy', { loyalty: 5 }), -10, clock.now);
    expect(world.post(ada, 'g_1', capital)).toMatchObject({ ok: false, code: 'no-governor' });
    run(LAST_WARNING_MS + 500);
    expect(deep.holdings.has(outpost)).toBe(false);
  });

  it('take time to be of use where they are sent', () => {
    const { world, ada, inside, clock, appointed, deep, run } = played();
    for (const system of [capital, outpost]) {
      inside.changeWorks(system, { works: [city(system)] }, clock.now);
      inside.setDefence(system, [1]);
    }
    appointed(capital, 'marshal');
    run(200);
    expect(deep.defences.get(capital)).toEqual([BATTERY.hull]);
    expect(world.post(ada, 'g_1', outpost)).toEqual({ ok: true });
    run(POSTING_MS - 1000);
    expect(deep.defences.get(outpost)![0]).toBeLessThan(BATTERY.hull);
    run(1500);
    expect(deep.defences.get(outpost)).toEqual([BATTERY.hull]);
  });

  it('cannot put up a battery in the middle of a siege, nor charge for one that does not fit', () => {
    const { world, ada, inside, clock, rival, appointed, rich, run, me, deep } = played();
    inside.changeWorks(outpost, { works: [city(outpost)], guards: 0 }, clock.now);
    const governor = appointed(outpost, 'envoy');
    rich();
    world.ask(governor, 'guns', clock.now);
    inside.setDefence(outpost, [120, 120, 120]);
    const { ore } = me().stock;
    expect(world.answer(ada, 'g_1', 0)).toMatchObject({ ok: false });
    expect(me().stock.ore).toBeCloseTo(ore, 0);
    inside.setDefence(outpost, []);
    rival(outpost, 'cutter');
    run(1000);
    expect(world.answer(ada, 'g_1', 0)).toMatchObject({ ok: false, code: 'contested' });
    expect(deep.defences.has(outpost)).toBe(false);
  });

  it('gives up the role of a system that becomes the capital', () => {
    const { world, ada, rich, run, deep } = played();
    rich();
    expect(world.setRole(ada, outpost, 'watch')).toEqual({ ok: true });
    expect(world.setCapital(ada, outpost)).toEqual({ ok: true });
    run(3000);
    expect(deep.works.get(outpost)!.role).toBeUndefined();
    expect(deep.defences.has(outpost)).toBe(false);
  });
});

describe('peoples and the rest', () => {
  it('join for nothing whoever destroyed the last of their raiders, also where there is no den', () => {
    const { world, ada, place, deep, clock, rich, credits } = played();
    const free = (id: string) => !deep.holdings.has(id) && !deep.isWarlords(id);
    const at = galaxy.systems.find(({ id }) => outskirtsOf(galaxy.seed, id).sites.every(({ kind }) => kind !== 'den') && free(id))!.id;
    place(ada, at);
    deep.setTrust(ada, at, 8, clock.now);
    deep.raidersFell(at, outskirtsOf(galaxy.seed, at).raiders.map((_, n) => ({ n, by: ada })), clock.now);
    rich();
    const before = credits();
    expect(world.invite(ada, at)).toEqual({ ok: true });
    expect(credits()).toBeCloseTo(before, 0);
  });

  it('forget who freed them when that pilot leaves the galaxy', () => {
    const { world, rival, deep } = played();
    const { bob } = rival(middle);
    deep.changeOutskirts(middle, { rescuer: bob });
    world.remove(bob);
    expect(deep.outskirts.get(middle)!.rescuer).toBeNull();
  });
});

describe('the Tide and stations', () => {
  it('puts a fortress back if the system holds, also after a restart in the middle of it', () => {
    const { world, ada, inside, clock, place, run, store, deep } = played();
    inside.changeWorks(middle, { works: [city(middle), { body: ORBIT, kind: 'fortress', level: 1, doneAt: null, hurt: false, mendsAt: null }] }, clock.now);
    inside.setDefence(middle, [120]);
    deep.tide = { n: 1, origin: capital, tremorAt: 0, startAt: 0, last: null, strikes: [{ system: middle, gathersAt: clock.now - 1, landsAt: clock.now, breakers: 1, outcome: null }] };
    place(ada, middle);
    world.view(ada, middle);
    world.tick();
    expect(deep.live.has(middle)).toBe(true);
    deep.fields.get(middle)!.forts[0]!.hull = 0;
    run(100);
    expect(deep.works.get(middle)!.works[1]!.hurt).toBe(true);
    const again = deepOf(new World(galaxy, store, () => clock.now, () => 0, 1, 1, false, true));
    again.hold(again.tide.strikes.find(({ system }) => system === middle)!, clock.now);
    expect(again.works.get(middle)!.works[1]!.hurt).toBe(false);
  });
});

describe('news for a pilot who is away', () => {
  it('waits for them, the same kind once, and is told once', () => {
    const { world, ada, stopped, deep, clock, news, rival, inside } = played();
    const freighter = stopped(2);
    world.leave(ada);
    news.length = 0;
    deep.settleRaid(freighter, clock.now);
    const again = stopped(3);
    deep.settleRaid(again, clock.now);
    const { sent } = rival(outpost, 'cutter');
    (world as unknown as { completeClaim(ship: Ship, t: number): void }).completeClaim(inside.ships.get(sent[0]!)!, clock.now);
    world.tick();
    expect(news.filter(({ to }) => to === ada)).toEqual([]);
    const missed = world.takeMissed(ada);
    expect(missed.filter(({ text }) => text.startsWith('Raiders took'))).toEqual([expect.objectContaining({ times: 2 })]);
    expect(missed.at(-1)!.text).toMatch(/^Bob took .* from you\.$/);
    expect(world.takeMissed(ada)).toEqual([]);
  });

  it('is saved, and gone with the pilot', () => {
    for (const store of [new MemoryStore(), new SqliteStore(':memory:')]) {
      const { ada, world } = line(store);
      const news = [{ text: 'Something happened.', topic: 'x', at: 5, times: 2 }];
      store.saveMissed({ player: ada, news });
      expect(store.load().missed).toEqual([{ player: ada, news }]);
      world.remove(ada);
      expect(store.load().missed).toEqual([]);
    }
  });
});
