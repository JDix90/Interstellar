import { describe, expect, it } from 'vitest';
import {
  HELP_FIRST_MS,
  HELP_NEXT_MS,
  PATROL_MS,
  RAID_WARNING_MS,
  SACK_STOCK,
  TOLL_LASTS_MS,
  friendsOf,
  outskirtsOf,
  reachFrom,
  type Fit,
  type Ship,
  type Work,
} from '@galaxy/shared';
import { SqliteStore, type Store } from '../src/store.ts';
import { World } from '../src/world.ts';
import { capital, galaxy, graph, line, middle, near, outpost, told } from './line.ts';

const placeOf = (id: string) => galaxy.systems.find((s) => s.id === id)!;
/** The first system there is that a few things are true of. */
const find = (so: (id: string) => boolean) => graph.ids.find(so)!;
/** With what a player holds, whatever is far off is still far off. */
const reach = (id: string) => reachFrom(placeOf(capital), placeOf(id));

describe('World: patrols', () => {
  /** Ada's ships, sent somewhere far away and stopped on the way there. */
  function stopped(fits: Fit[] = ['cutter', 'cutter'], store?: Store) {
    const game = line(store, () => 0, false, true);
    const { inside, world, ada, place, guard, until, news, me } = game;
    inside.destroy(inside.ships.get(guard)!);
    const sent = fits.map((fit) => place(ada, capital, fit));
    const goal = find((id) => reach(id) === 3);
    expect(world.move(ada, sent, goal)).toEqual({ ok: true });
    until(() => !!me().patrol);
    const { system } = me().patrol!;
    inside.accounts.get(ada)!.credits = 500;
    const ship = (id = sent[0]!): Ship => world.snapshot().ships.find((s) => s.id === id)!;
    // She sees it for herself, so it is no news.
    expect(told(news, ada, /^A patrol of/)).toBe(false);
    return { ...game, sent, goal, system, ship };
  }

  it('stops ships only away from home, and holds them there', () => {
    const { world, ada, system, sent, ship, me, clock } = stopped();
    expect(reach(system)).toBeGreaterThan(0);
    expect(me().patrol).toMatchObject({ system, left: 2, size: 2, fighting: false });
    expect(Math.abs(me().patrol!.until - clock.now - PATROL_MS)).toBeLessThan(1000);
    for (const id of sent) expect(ship(id)).toMatchObject({ at: system, journey: null, claim: null });
    expect(world.move(ada, sent, capital)).toMatchObject({ ok: false, code: 'contested' });
  });

  it('lets them on for the toll, and through the rest of its region for a while', () => {
    const { world, inside, ada, goal, system, ship, me, credits, clock } = stopped();
    const { toll, region } = me().patrol!;
    const had = credits();
    expect(world.answerPatrol(ada, 'pay')).toEqual({ ok: true });
    expect(had - credits()).toBeCloseTo(toll, 0);
    expect(me().patrol).toBeFalsy();
    expect(ship().journey!.stops[0]!.id).toBe(system);
    expect(ship().journey!.stops.at(-1)!.id).toBe(goal);
    expect(ship().journey!.stops.every((stop) => stop.at >= clock.now - 1000)).toBe(true);
    expect(inside.accounts.get(ada)!.troubles.passes[region]).toBe(clock.now + TOLL_LASTS_MS);
    expect(world.answerPatrol(ada, 'pay')).toMatchObject({ ok: false, code: 'too-late' });
  });

  it('cannot be paid with what somebody does not have', () => {
    const { world, inside, ada, me } = stopped();
    inside.accounts.get(ada)!.credits = 1;
    expect(world.answerPatrol(ada, 'pay')).toMatchObject({ ok: false, code: 'no-credits' });
    expect(me().patrol).toBeTruthy();
  });

  it('turns back those who say so, and those who do not answer, and leaves them be on the way', () => {
    for (const answer of [true, false]) {
      const { world, ada, run, until, ship, me } = stopped();
      if (answer) expect(world.answerPatrol(ada, 'back')).toEqual({ ok: true });
      else run(PATROL_MS + 400);
      expect(me().patrol).toBeFalsy();
      expect(ship().journey!.stops.at(-1)!.id).toBe(capital);
      until(() => !ship().journey);
      expect(ship().at).toBe(capital);
    }
  });

  it('can be fought by ships left to it, which then go on', () => {
    const { world, ada, goal, ship, me, news, credits, run } = stopped(['lance', 'lance', 'lance', 'bulwark', 'tender']);
    const had = credits();
    expect(world.answerPatrol(ada, 'fight')).toEqual({ ok: true });
    expect(world.autofight(ada, me().patrol!.system)).toEqual({ ok: true });
    run(200);
    expect(me().patrol).toBeFalsy();
    expect(told(news, ada, /^The patrol at .+ is beaten\./)).toBe(true);
    expect(credits()).toBeGreaterThan(had);
    expect(ship('' + world.snapshot().ships.find((s) => s.owner === ada)!.id).journey!.stops.at(-1)!.id).toBe(goal);
  });

  it('can be fought by hand', () => {
    const { world, inside, ada, me, system, until, run, clock, views } = stopped(['lance', 'lance', 'lance']);
    world.view(ada, system);
    run(200);
    // It does not fire first.
    expect(views.at(-1)!.view.units.filter((unit) => /^g\d/.test(unit.id))).toHaveLength(me().patrol!.left);
    const { fields } = inside as unknown as { fields: Map<string, { ships: Map<string, { hull: number; max: number }> }> };
    const before = [...fields.get(system)!.ships.values()].map((unit) => unit.hull);
    run(4000);
    expect([...fields.get(system)!.ships.values()].map((unit) => unit.hull)).toEqual(before);
    expect(world.answerPatrol(ada, 'fight')).toEqual({ ok: true });
    for (const unit of fields.get(system)!.ships.values()) unit.hull = unit.max = 1e6;
    until(() => {
      const [target] = views.at(-1)!.view.units.filter((unit) => /^g\d/.test(unit.id));
      if (target) world.target(ada, system, target.id);
      return !me().patrol;
    }, 200_000);
    expect(inside.accounts.get(ada)!.troubles.passes[placeOf(system).region!]).toBeGreaterThan(clock.now);
  });

  it('is still there after a restart, with as long to answer', () => {
    const store = new SqliteStore(':memory:');
    const { world, ada, clock, me } = stopped(undefined, store);
    const before = me().patrol!;
    world.rest();
    const down = 5_000_000;
    const later = new World(galaxy, store, () => clock.now + down, () => 0, 1, false, false, true, false, true);
    expect(later.snapshot().players.find((p) => p.id === ada)!.patrol).toEqual({ ...before, until: before.until + down });
    expect(later.answerPatrol(ada, 'pay')).toEqual({ ok: true });
    store.close();
  });

  it('leaves everyone be when there are no dangers', () => {
    const { world, ada, guard, me, until, ship } = (() => {
      const game = line();
      return { ...game, ship: () => game.world.snapshot().ships.find((s) => s.id === game.guard) };
    })();
    expect(world.move(ada, [guard], find((id) => reach(id) === 3))).toEqual({ ok: true });
    until(() => !ship()?.journey);
    expect(me().patrol).toBeFalsy();
  });
});

describe('World: raids on what is built', () => {
  /** Ada's line, with a den beside the mine she has at the far end of it. */
  function raided(store?: Store) {
    const game = line(store, () => 0, false, true);
    const { inside, ada, until, me, clock } = game;
    // Whatever den raiders come from is near what they raid.
    const troubles = () => inside.accounts.get(ada)!.troubles;
    const soon = () => (troubles().sackDue = clock.now);
    const works = () => [...(inside as unknown as { works: Map<string, { works: Work[] }> }).works.entries()].flatMap(([system, { works }]) => (inside.holdings.get(system) === ada ? works : []));
    const come = () => {
      soon();
      until(() => {
        if (!me().raid && troubles().sackDue > clock.now + 1000) soon();
        return !!me().raid;
      }, 60_000);
      return me().raid!;
    };
    return { ...game, troubles, works, come };
  }

  it('gives warning, then breaks into what there is, and takes what it can to its den', () => {
    const { inside, ada, come, run, me, news, works, clock } = raided();
    const raid = come();
    expect([capital, middle, outpost]).toContain(raid.system);
    expect(Math.abs(raid.comesAt - clock.now - RAID_WARNING_MS)).toBeLessThan(1000);
    expect(raid.here).toBeFalsy();
    expect(outskirtsOf(galaxy.seed, raid.from).sites.some((site) => site.kind === 'den')).toBe(true);
    expect(told(news, ada, /raiders from .+ are making for /)).toBe(false);
    const had = me().stock;
    run(RAID_WARNING_MS + 400);
    expect(me().raid!.here).toBe(true);
    run(46_000);
    expect(me().raid).toBeFalsy();
    const hurt = works().filter((work) => work.hurt);
    expect(hurt).toHaveLength(1);
    // Nothing is lost for good.
    expect(hurt[0]).toMatchObject({ level: expect.any(Number), mendsAt: expect.any(Number) });
    expect(told(news, ada, /^Raiders broke into .+ and took .+ What they took is in their den at /)).toBe(true);
    const { loot } = (inside as unknown as { outskirts: Map<string, { loot: Record<string, number> }> }).outskirts.get(raid.from)!;
    const taken = Object.values(loot).reduce((sum, n) => sum + n, 0);
    expect(taken).toBeGreaterThan(0);
    expect(taken).toBeLessThanOrEqual(3 * SACK_STOCK);
    expect(me().stock.food).toBeLessThanOrEqual(had.food);
  });

  it('is driven off by ships and batteries that are there', () => {
    const { ada, come, run, me, news, works, place } = raided();
    const { system } = come();
    for (const fit of ['lance', 'lance', 'bulwark'] as const) place(ada, system, fit);
    run(RAID_WARNING_MS + 60_000);
    expect(me().raid).toBeFalsy();
    expect(told(news, ada, /^The raiders at .+ were driven off, with nothing\./)).toBe(true);
    expect(works().some((work) => work.hurt)).toBe(false);
  });

  it('leaves what is well guarded alone', () => {
    const { inside, ada, troubles, clock, run, me } = raided();
    for (const system of [capital, middle, outpost]) inside.setDefence(system, [60, 60, 60, 60, 60, 60, 60, 60]);
    for (let i = 0; i < 20; i++) {
      troubles().sackDue = clock.now;
      run(400);
      expect(me(ada).raid).toBeFalsy();
    }
  });

  it('comes to nothing if the system is given up meanwhile', () => {
    const { world, inside, ada, come, run, me, works, news } = raided();
    const { system } = come();
    if (system === capital) inside.accounts.get(ada)!.capital = system === middle ? outpost : middle;
    expect(world.abandon(ada, system)).toEqual({ ok: true });
    run(400);
    expect(me().raid).toBeFalsy();
    run(RAID_WARNING_MS + 60_000);
    expect(works().some((work) => work.hurt)).toBe(false);
    expect(told(news, ada, /^Raiders broke into/)).toBe(false);
  });

  it('is still on its way after a restart, no closer', () => {
    const store = new SqliteStore(':memory:');
    const { world, ada, come, clock } = raided(store);
    const before = come();
    world.rest();
    const down = 5_000_000;
    const later = new World(galaxy, store, () => clock.now + down, () => 0, 1, false, false, true, false, true);
    expect(later.snapshot().players.find((p) => p.id === ada)!.raid).toEqual({ ...before, comesAt: before.comesAt + down, until: before.until + down });
    store.close();
  });
});

describe('World: help for a people attacked', () => {
  /** Ada's ships at a hostile system next to one of hers, whose wardens they have been set on. */
  function attack(count: number) {
    const game = line();
    const { inside, world, ada, place, run, news } = game;
    const at = near(capital).find((id) => id !== middle && friendsOf(graph, id).length > 0)!;
    const ships = Array.from({ length: count }, () => place(ada, capital, 'cutter'));
    const { setTrust } = inside as unknown as { setTrust(player: string, system: string, trust: number, t: number): void };
    for (const system of [at, ...friendsOf(graph, at)]) if (!inside.holdings.has(system)) setTrust.call(inside, ada, system, -10, game.clock.now);
    world.move(ada, ships, at);
    game.until(() => world.snapshot().ships.filter((s) => ships.includes(s.id)).every((s) => !s.journey));
    world.view(ada, at);
    run(200);
    const { fields } = inside as unknown as { fields: Map<string, { guards: unknown[]; ships: Map<string, { hull: number; max: number }> }> };
    const field = fields.get(at)!;
    for (const unit of field.ships.values()) unit.hull = unit.max = 1e6;
    const wardens = () => world.snapshot().wardens.find((w) => w.system === at);
    return { ...game, at, field, wardens, ships, told: (text: RegExp) => told(news, ada, text) };
  }

  it('comes for those who are attacked in force, and goes home again', () => {
    const { world, ada, field, run, told, at, ships } = attack(6);
    world.steer(ada, at, 0, 0);
    let [last, more] = [field.guards.length, 0];
    for (let i = 0; i < (HELP_FIRST_MS + 3 * HELP_NEXT_MS) / 200; i++) {
      run(200);
      more += Math.max(0, field.guards.length - last);
      last = field.guards.length;
    }
    expect(told(/have called on their friends: /)).toBe(true);
    expect(more).toBeGreaterThan(0);
    expect(world.move(ada, ships, capital)).toEqual({ ok: true });
    run(60_000);
    expect(world.snapshot().wardens.find((w) => w.system === at)?.coming ?? 0).toBe(0);
  });

  it('does not for a few ships near home', () => {
    const { run, told } = attack(2);
    run(HELP_FIRST_MS);
    expect(told(/have called on their friends/)).toBe(false);
  });
});

describe('World: giving a system up', () => {
  it('frees it for its people, who bear no grudge, and what is kept there no longer has to be', () => {
    const { world, inside, ada, me, news, run, clock } = line();
    inside.setDefence(outpost, [60, 60]);
    inside.reprice(ada, clock.now);
    world.tick();
    const { income } = me();
    expect(world.abandon(ada, outpost)).toEqual({ ok: true });
    expect(world.snapshot().holdings.some((h) => h.system === outpost)).toBe(false);
    expect(told(news, ada, /^You have given up /)).toBe(true);
    expect(world.snapshot().freighters.some((f) => f.home === outpost)).toBe(false);
    expect(me().income).not.toBe(income);
    const { trust } = inside as unknown as { trust: Map<string, Map<string, number>> };
    expect(trust.get(ada)?.get(outpost) ?? 0).toBeGreaterThanOrEqual(0);
    run(1000);
  });

  it('is not for a capital, for what is not theirs, or with enemies there', () => {
    const { world, ada, rival } = line();
    expect(world.abandon(ada, capital)).toMatchObject({ ok: false, code: 'not-yours' });
    expect(world.abandon(ada, 'nowhere')).toMatchObject({ ok: false, code: 'unknown-system' });
    expect(world.abandon(ada, near(outpost).find((id) => id !== middle)!)).toMatchObject({ ok: false, code: 'not-yours' });
    const { bob } = rival(outpost, 'cutter');
    expect(world.abandon(bob, outpost)).toMatchObject({ ok: false, code: 'not-yours' });
    expect(world.abandon(ada, outpost)).toMatchObject({ ok: false, code: 'contested' });
    expect(world.abandon('p_nobody', outpost)).toMatchObject({ ok: false, code: 'not-joined' });
  });
});

describe('World: running short', () => {
  it('slows what lacks something, says so once, and lets it go on when there is some again', () => {
    const { world, inside, ada, me, run, clock } = line();
    const account = inside.accounts.get(ada)!;
    // Away, so that it is kept for her: here she would see it for herself.
    (inside as unknown as { connections: Map<string, number> }).connections.clear();
    expect(me().short ?? []).toEqual([]);
    account.stock = { ore: 0, fuel: 1, food: 400 };
    inside.reprice(ada, clock.now);
    run(60_000);
    expect(me().short).toContain('fuel');
    expect(me().stock.fuel).toBeGreaterThanOrEqual(0);
    const kept = world.takeMissed(ada).filter((item) => /fuel/i.test(item.text));
    expect(kept.map((item) => item.times)).toEqual([1]);
    const pile = () => (inside as unknown as { piles: Map<string, { output: { ore: number } }> }).piles.get(outpost)!.output.ore;
    const slow = pile();
    account.stock.fuel = 400;
    inside.reprice(ada, clock.now);
    run(400);
    expect(me().short ?? []).not.toContain('fuel');
    expect(pile()).toBeCloseTo(2 * slow);
  });
});
