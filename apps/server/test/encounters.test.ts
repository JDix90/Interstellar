import { describe, expect, it } from 'vitest';
import {
  ADRIFT,
  COURIER,
  DOOR,
  DOOR_KEEPS,
  EXPECTED,
  FIELD_STEP_MS,
  FITS,
  RIVALS,
  SEQUEL_MS,
  SIGNAL_KINDS,
  SIGNAL_LINGER_MS,
  SIGNAL_VARIETY,
  adriftAt,
  marketAt,
  outskirtsOf,
  rivalsAt,
  signalPlan,
  stockAt,
  type Fit,
  type SignalKind,
  type Talk,
} from '@galaxy/shared';
import { MemoryStore, SqliteStore, type SavedSignal, type Store } from '../src/store.ts';
import { World } from '../src/world.ts';
import { capital, galaxy } from './line.ts';
import { signalled } from './signalled.ts';

interface Deep {
  signals: Map<string, SavedSignal>;
  charts: Map<string, number[]>;
  sequels: Map<string, { kind: string; at: number }>;
  lately: SignalKind[];
  trust: Map<string, Map<string, number>>;
}

/** A signal of a kind with Ada's ships there, and luck that can be changed on the way. */
function at(kind: SignalKind, fits: Fit[] = ['cutter'], store: Store = new MemoryStore()) {
  const luck = { now: 0 };
  const game = signalled(kind, fits, store, capital, () => luck.now);
  const deep = game.world as unknown as Deep;
  const { sites } = signalPlan(galaxy.seed, game.id, kind);
  const talk = (): Talk | null => game.world.readingsOf(game.ada).find(({ id }) => id === game.id)?.talk ?? null;
  const fly = (site: number, ships = game.sent) => expect(game.world.steer(game.ada, game.id, sites[site]!.x, sites[site]!.y, ships)).toEqual({ ok: true });
  const says = (text: RegExp) => game.news.filter((item) => item.to === game.ada && text.test(item.text)).length;
  const reply = (id: string) => game.world.reply(game.ada, game.id, id);
  /** Long enough for whatever is to come of it. */
  const later = () => {
    game.world.view(game.ada, null);
    game.clock.now += SEQUEL_MS.latest;
    game.world.tick();
  };
  return { ...game, deep, sites, luck, talk, fly, says, reply, later };
}

describe('a ship adrift', () => {
  it('asks for fuel once a ship is beside it, and nothing can be chosen before', () => {
    const { arrive, talk, reply, fly, until, readings, id } = at('adrift');
    arrive();
    expect(talk()).toBeNull();
    expect(reply('give')).toMatchObject({ ok: false, code: 'too-late' });
    fly(0);
    until(() => talk() !== null);
    expect(talk()).toMatchObject({ lines: [adriftAt(galaxy.seed, id)], replies: [{ id: 'give' }, { id: 'strip' }] });
    // It is told to whoever is there, as it happens.
    expect(readings.at(-1)!.reading.talk).toEqual(talk());
  });

  it('takes the fuel, goes, and its thanks come later', () => {
    const { arrive, talk, reply, fly, until, me, listed, clock, says, later, credits, views, run } = at('adrift');
    arrive();
    fly(0);
    until(() => talk() !== null);
    const fuel = () => stockAt(me(), clock.now).fuel;
    const had = fuel();
    expect(reply('give')).toEqual({ ok: true });
    expect(had - fuel()).toBeCloseTo(ADRIFT.fuel, 0);
    expect(talk()).toBeNull();
    expect(reply('strip')).toMatchObject({ ok: false });
    run(FIELD_STEP_MS);
    // It has gone, and the signal with it before long.
    expect(views.at(-1)!.view.sites).toEqual([]);
    expect(listed()!.until - clock.now).toBeLessThanOrEqual(SIGNAL_LINGER_MS);
    const before = credits();
    later();
    expect(says(/got home, and has sent you 120 credits/)).toBe(1);
    expect(credits()).toBeGreaterThan(before + ADRIFT.thanks - 1);
    later();
    expect(says(/got home/)).toBe(1);
  });

  it('can be stripped, which is heard of too', () => {
    const { deep, ada, arrive, talk, reply, fly, until, says, later, credits, views, run } = at('adrift');
    const trust = () => [...(deep.trust.get(ada) ?? [])];
    arrive();
    fly(0);
    until(() => talk() !== null);
    const before = credits();
    expect(reply('strip')).toEqual({ ok: true });
    expect(credits() - before).toBeCloseTo(ADRIFT.strip, 0);
    run(FIELD_STEP_MS);
    expect(views.at(-1)!.view.sites).toMatchObject([{ kind: 'adrift', spent: true }]);
    // Those who live near thought well of her.
    for (const system of galaxy.systems) (deep.trust.get(ada) ?? deep.trust.set(ada, new Map()).get(ada)!).set(system.id, 10);
    const was = trust();
    later();
    expect(says(/sitting by one lamp\. The /)).toBe(1);
    expect(trust().filter(([system, much]) => much !== new Map(was).get(system))).toMatchObject([[expect.any(String), 10 - ADRIFT.shame]]);
  });

  it('is not given what a pilot does not have', () => {
    const { arrive, talk, reply, fly, until, inside, ada, clock } = at('adrift');
    Object.assign(inside.accounts.get(ada)!.stock, { fuel: 0 });
    inside.reprice(ada, clock.now);
    arrive();
    fly(0);
    until(() => talk() !== null);
    expect(talk()!.replies[0]).toMatchObject({ id: 'give', not: 'You do not have enough fuel.' });
    expect(reply('give')).toMatchObject({ ok: false, message: 'You do not have enough fuel.' });
  });
});

describe('two crews and one wreck', () => {
  function heard() {
    const game = at('rivals');
    game.arrive();
    game.fly(1);
    game.until(() => game.talk() !== null);
    expect(game.talk()!.replies).toEqual([]);
    game.fly(2);
    game.until(() => game.talk()!.replies.length > 0);
    return { ...game, truth: rivalsAt(galaxy.seed, game.id) };
  }

  it('can be told apart by what is on the wreck', () => {
    const { talk, fly, until, truth, credits, reply, later, says } = heard();
    expect(talk()!.lines).toMatchObject(truth.crews);
    fly(0);
    until(() => talk()!.lines.length === 3);
    expect(talk()!.lines[2]!.text).toBe(truth.clue);
    let before = credits();
    expect(reply(String(truth.honest))).toEqual({ ok: true });
    expect(credits() - before).toBeCloseTo(RIVALS.pay, 0);
    before = credits();
    later();
    expect(says(/was telling the truth/)).toBe(1);
    expect(credits() - before).toBeGreaterThan(RIVALS.share - 1);
  });

  it('pay the same if the wrong one is backed, and then it comes out', () => {
    const { truth, credits, reply, later, says } = heard();
    const before = credits();
    expect(reply(String(1 - truth.honest))).toEqual({ ok: true });
    expect(credits() - before).toBeCloseTo(RIVALS.pay, 0);
    later();
    expect(says(/was a raider/)).toBe(1);
    expect(says(/telling the truth/)).toBe(0);
  });
});

describe('the door', () => {
  function before(fits: Fit[] = ['lance', 'bulwark']) {
    const game = at('door', fits);
    game.arrive();
    game.fly(0, [game.sent[0]!]);
    game.until(() => game.talk() !== null);
    return game;
  }

  it('opens for one ship alone', () => {
    const { fly, talk, reply, until, sent, ship, world, ada, views, run, id } = before();
    // The other is still where they came in.
    expect(talk()!.replies).toEqual([{ id: 'enter', label: 'Go in', note: `1 in ${DOOR_KEEPS} is not seen again` }]);
    fly(0, [sent[1]!]);
    until(() => talk()!.replies[0]!.not !== undefined);
    expect(reply('enter')).toMatchObject({ ok: false });
    world.steer(ada, id, 0, 0, [sent[1]!]);
    until(() => talk()?.replies[0]?.not === undefined, 60_000);
    expect(reply('enter')).toEqual({ ok: true });
    run(FIELD_STEP_MS);
    expect(views.at(-1)!.view.units.map((unit) => unit.id)).toEqual([sent[1]]);
    expect(talk()!.lines[0]!.text).toBe('Your Lance is inside.');
    // It is nobody's to command until it is out.
    expect(world.move(ada, sent[0]!, capital)).toMatchObject({ ok: false, message: 'That ship has gone in at the door.' });
    expect(ship(sent[0]).journey).not.toBeNull();
  });

  it('gives most of them back, changed, laden or wise, and as good as new', () => {
    for (const [luck, text] of [[0.2, /It has come out a /], [0.5, /Its hold is full/], [0.7, /There are charts aboard/], [0.95, /gone for a year/]] as const) {
      const { luck: roll, reply, run, says, sent, ship, inside, views, listed, clock } = before();
      const camp = views.at(-1)!;
      expect(camp.view.units).toHaveLength(2);
      expect(reply('enter')).toEqual({ ok: true });
      roll.now = luck;
      run(DOOR.insideMs + FIELD_STEP_MS);
      expect(says(text)).toBe(1);
      const back = views.at(-1)!.view.units.find((unit) => unit.id === sent[0])!;
      expect(back.hull).toBe(back.max);
      expect(back.max).toBe(FITS[ship(sent[0]).fit].hull);
      expect(ship(sent[0]).fit === 'lance').toBe(luck !== 0.2);
      expect(inside.ships.has(sent[0]!)).toBe(true);
      expect(listed()!.until - clock.now).toBeLessThanOrEqual(SIGNAL_LINGER_MS);
    }
  });

  it('keeps one in eight', () => {
    const { reply, run, says, sent, inside, luck, world } = before();
    expect(reply('enter')).toEqual({ ok: true });
    luck.now = 0.1;
    run(DOOR.insideMs + FIELD_STEP_MS);
    expect(says(/has not come out/)).toBe(1);
    expect(inside.ships.has(sent[0]!)).toBe(false);
    // Wherever it has gone, it is no longer expected.
    expect(world.snapshot().tide.count).toBe(EXPECTED - 1);
    expect(world.snapshot().chronicle.at(-1)!.text).toMatch(/went in at a door/);
  });

  it('stays shut to the only ship a pilot has, and to a Flagship', () => {
    expect(before(['cutter']).talk()!.replies[0]!.not).toMatch(/only ship/);
    expect(before(['flagship', 'cutter']).talk()!.replies[0]!.not).toMatch(/too small/);
  });

  it('gives a ship back to whoever sent it in alone, and after a restart', () => {
    const store = new SqliteStore(':memory:');
    const game = at('door', ['lance'], store);
    const { ada, inside, clock, id, sent, luck } = game;
    game.place(ada, capital, 'bulwark');
    game.arrive();
    game.fly(0);
    game.until(() => game.talk() !== null);
    expect(game.reply('enter')).toEqual({ ok: true });
    game.run(1000);
    // Nothing of theirs is there to see by, but they are still shown the door.
    expect(game.views.at(-1)!.view).toMatchObject({ units: [], sites: [{ kind: 'door' }] });
    expect(inside.ships.has(sent[0]!)).toBe(true);
    luck.now = 0.95;
    const again = new World(galaxy, store, () => clock.now, () => luck.now, 1, false, undefined, true, true, false);
    for (let done = 0; done < DOOR.insideMs + 1000; done += FIELD_STEP_MS) {
      clock.now += FIELD_STEP_MS;
      again.tick();
    }
    expect((again as unknown as Deep).signals.get(id)).toMatchObject({ inside: null, gone: [0] });
    expect(again.snapshot().ships.some((ship) => ship.id === sent[0])).toBe(true);
  });
});

describe('a listening post', () => {
  it('is heard only while nothing of theirs moves, and then tells of everything near', () => {
    const { world, inside, deep, arrive, fly, sites, sent, until, run, says, tough, readings, ada, id, clock } = at('post', ['cutter', 'cutter']);
    const other = world.place({ gx: 1, gy: 1, base: capital, kind: 'vault' }, clock.now, 60 * 60_000);
    arrive();
    tough();
    // The raiders are none of this test's business.
    (inside as unknown as { camps: Map<string, { raiders: unknown[] }> }).camps.get(id)!.raiders.length = 0;
    // One is beside it, while the other flies about.
    fly(0, [sent[0]!]);
    for (let i = 0; i < 40; i++) {
      world.steer(ada, id, i % 2 ? 30 : -30, 0, [sent[1]!]);
      run(1000);
    }
    expect(says(/hear it all/)).toBe(0);
    // Not until the other has settled as well.
    until(() => says(/You can hear it all from here/) > 0, 60_000);
    expect(readings.some(({ reading }) => reading.id === other.id && reading.kind === 'vault')).toBe(true);
    expect(deep.charts.get(`${ada}|${capital}`)).toHaveLength(outskirtsOf(galaxy.seed, capital).sites.length);
    expect(sites).toHaveLength(1);
  });
});

describe('a drifting market', () => {
  it('makes each pilot one trade', () => {
    const { arrive, fly, until, talk, reply, id, credits, me, clock } = at('market');
    arrive();
    fly(0);
    until(() => talk() !== null);
    const { offers } = marketAt(galaxy.seed, id);
    expect(talk()!.replies.map((one) => one.id)).toEqual(offers.map((offer) => offer.id));
    const sell = offers[0]!;
    const [resource] = Object.keys(sell.price) as ['ore' | 'fuel' | 'food'];
    const stock = () => stockAt(me(), clock.now)[resource];
    const had = { credits: credits(), stock: stock() };
    if (talk()!.replies[0]!.not) return;
    expect(reply('sell')).toEqual({ ok: true });
    expect(credits() - had.credits).toBeCloseTo(sell.credits!, 0);
    expect(had.stock - stock()).toBeCloseTo(150, 0);
    expect(talk()).toMatchObject({ lines: [{ text: 'That was your trade.' }], replies: [] });
    expect(reply('buy')).toMatchObject({ ok: false });
  });
});

describe('a raider courier', () => {
  it('fights nobody, can be run down, and was on its way to dens nearby', () => {
    const { arrive, world, ada, id, run, until, views, says, credits, listed, clock, ship, readings } = at('courier', ['cutter', 'cutter']);
    arrive();
    // It can be seen from anywhere, and everyone there knows what it is.
    expect(views.at(-1)!.view.units.filter((unit) => unit.id === 'r0')).toHaveLength(1);
    expect(readings).toContainEqual({ to: ada, reading: { id, kind: 'courier' } });
    const before = credits();
    for (let i = 0; says(/The courier had/) === 0; i++) {
      if (i > 200) throw new Error('it got away');
      world.target(ada, id, 'r0');
      run(1000);
    }
    until(() => says(/The courier had/) > 0);
    expect(credits() - before).toBeGreaterThan(COURIER.credits);
    expect(ship().journey).not.toBeNull();
    expect(listed()!.until - clock.now).toBeLessThanOrEqual(SIGNAL_LINGER_MS);
  });
});

describe('what signals come', () => {
  it('is not the same thing again until a good many others have', () => {
    const { deep, world, clock } = at('graves');
    const inside = world as unknown as { pickUp(t: number): void; signals: Map<string, SavedSignal>; random: () => number };
    let n = 0;
    Object.assign(inside, { random: () => (n = (n * 16807 + 11) % 2147483647) / 2147483647 });
    for (let i = 0; i < 60; i++) {
      inside.signals.clear();
      inside.pickUp(clock.now);
    }
    const kinds = deep.lately;
    expect(kinds.length).toBeGreaterThan(50);
    for (let i = 1; i < kinds.length; i++) expect(kinds.slice(Math.max(0, i - SIGNAL_VARIETY), i)).not.toContain(kinds[i]);
    expect(new Set(kinds).size).toBe(SIGNAL_KINDS.length);
  });
});

describe('what comes of a choice', () => {
  it('is kept in the save, and does not come twice', () => {
    const store = new SqliteStore(':memory:');
    const { arrive, fly, until, talk, reply, deep, clock, ada } = at('adrift', ['cutter'], store);
    arrive();
    fly(0);
    until(() => talk() !== null);
    reply('give');
    expect([...deep.sequels.values()]).toMatchObject([{ kind: 'helped' }]);
    clock.now += SEQUEL_MS.latest;
    const again = new World(galaxy, store, () => clock.now, () => 0, 1, false, undefined, true, false, false);
    again.tick();
    expect(again.logFor(ada).log.filter(({ text }) => /got home/.test(text))).toHaveLength(1);
    expect(store.load().sequels).toEqual([]);
  });
});
