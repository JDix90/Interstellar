import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ALLY_TRUST, GRUDGE_TRUST, LET_DOWN_TRUST, PARTNER_GATHER_MS, PARTNER_LOAD, PARTNER_TRUST, PLEA_GAP, PLEA_LOOT, PLEA_MS, PLEA_TRUST, PLEA_WARNING_MS,
  peopleOf, outskirtsOf, totalOf, type Plea,
} from '@galaxy/shared';
import { MemoryStore, SqliteStore, type Store } from '../src/store.ts';
import { capital, galaxy, graph, line, middle, near, outpost, told } from './line.ts';

const hasDen = (id: string) => outskirtsOf(galaxy.seed, id).sites.some((site) => site.kind === 'den');
/** Free traders with a den by them, and that den. */
const [market, lair] = (() => {
  for (const id of graph.ids) {
    if ([capital, middle, outpost].includes(id) || peopleOf(galaxy.seed, id, null).craft !== 'traders' || hasDen(id)) continue;
    const den = near(id).find((other) => hasDen(other) && ![capital, middle, outpost].includes(other));
    if (den) return [id, den];
  }
  throw new Error('no such traders');
})() as [string, string];

interface Deep {
  pleas: Map<string, Plea>;
  pleaDue: number;
  changedPlea(plea: Plea): void;
  setTrust(player: string, system: string, trust: number, t: number): void;
  wardensAt(system: string): number;
  connections: Map<string, number>;
  freightStale: boolean;
}

function asked(store: Store = new MemoryStore()) {
  const game = line(store, () => 0, false, true, false, false, { dispatches: true });
  const deep = game.world as unknown as Deep;
  deep.setTrust(game.ada, market, 0, game.clock.now);
  deep.connections.set(game.ada, 1);
  /** Raiders set out for the market now. */
  const cry = (band: Plea['band'] = ['raider', 'raider']) => {
    const comesAt = game.clock.now + PLEA_WARNING_MS;
    deep.changedPlea({ system: market, from: lair, band, comesAt, until: comesAt + PLEA_MS });
  };
  const trust = (player = game.ada) => game.world.trustIn(player).find(({ system }) => system === market)?.trust ?? 0;
  const pass = (ms: number) => {
    game.clock.now += ms;
    game.world.tick();
  };
  const loot = () => game.world.snapshot().raiders.find(({ system }) => system === lair)?.loot?.food ?? 0;
  return { ...game, deep, cry, trust, pass, loot };
}

describe('a people who ask for help', () => {
  it('do so near someone who is playing, and holds enough, and not otherwise', () => {
    const { deep, world, clock, ada } = asked();
    clock.now = deep.pleaDue;
    world.tick();
    const { pleas } = world.snapshot();
    expect(pleas).toHaveLength(1);
    const [plea] = pleas;
    expect(near(plea!.system).concat(plea!.system)).toContain(plea!.from);
    expect(hasDen(plea!.from)).toBe(true);
    // They send more than the wardens there could see to.
    expect(plea!.band.length).toBeGreaterThan(0);
    expect(deep.pleaDue - clock.now).toBeGreaterThanOrEqual(PLEA_GAP.soonest);
    const quiet = asked();
    quiet.deep.connections.delete(quiet.ada);
    quiet.clock.now = quiet.deep.pleaDue;
    quiet.world.tick();
    expect(quiet.world.snapshot().pleas).toEqual([]);
    expect(ada).toBeDefined();
  });

  it('do not in a game without dispatches', () => {
    const { world, clock, inside } = line(new MemoryStore(), () => 0, false, true);
    expect(inside).toBeDefined();
    clock.now += 60 * 60_000;
    world.tick();
    expect(world.snapshot()).toMatchObject({ dispatches: false, pleas: [] });
  });

  it('trust whoever drives the raiders off, once', () => {
    const { world, ada, place, cry, trust, pass, news, me, deep } = asked();
    for (let i = 0; i < 4; i++) place(ada, market);
    const guards = deep.wardensAt(market);
    cry();
    pass(PLEA_WARNING_MS);
    expect(world.snapshot().pleas[0]!.here).toBe(true);
    expect(world.oddsAt(ada, market)).toMatchObject({ wins: true, of: 4 });
    expect(world.autofight(ada, market)).toEqual({ ok: true });
    expect(world.snapshot().pleas).toEqual([]);
    expect(trust()).toBe(PLEA_TRUST);
    expect(me().tally).toMatchObject({ saved: 1 });
    expect(told(news, ada, /raiders are gone from .* trust you more: 5 of 10/)).toBe(true);
    // Asking again changes nothing.
    expect(world.autofight(ada, market).ok).toBe(false);
    pass(PLEA_MS * 2);
    expect(trust()).toBe(PLEA_TRUST);
    expect(me().tally).toMatchObject({ saved: 1 });
    expect(deep.wardensAt(market)).toBe(guards);
  });

  it('thank two pilots who came alike, and tell a third who was too late', () => {
    const { world, ada, place, cry, trust, pass, news, deep, clock } = asked();
    const [bob, cy] = ['Bob', 'Cy'].map((name) => world.join(undefined, name).playerId) as [string, string];
    for (const id of [bob, cy]) {
      deep.setTrust(id, market, 0, clock.now);
      deep.connections.set(id, 1);
    }
    // Rivals who both come would fight each other as well; these two are allies.
    world.ally(ada, bob);
    world.ally(bob, ada);
    place(ada, market);
    place(ada, market);
    place(bob, market);
    place(bob, market);
    cry();
    pass(PLEA_WARNING_MS);
    const late = place(cy, capital);
    world.move(cy, late, market);
    expect(world.autofight(bob, market)).toEqual({ ok: true });
    // The other one presses the same button a moment later.
    expect(world.autofight(ada, market).ok).toBe(false);
    expect([trust(), trust(bob), trust(cy)]).toEqual([PLEA_TRUST, PLEA_TRUST, 0]);
    expect(told(news, cy, /Ada and Bob drove the raiders off|Bob and Ada drove the raiders off/)).toBe(true);
  });

  it('are robbed if nobody comes, and what is taken is in the den', () => {
    const { world, ada, cry, trust, pass, loot, news, deep } = asked();
    cry();
    pass(PLEA_WARNING_MS);
    pass(PLEA_MS);
    expect(world.snapshot().pleas).toEqual([]);
    expect(loot()).toBe(PLEA_LOOT);
    expect(trust()).toBe(0);
    expect(deep.wardensAt(market)).toBeGreaterThan(0);
    expect(told(news, ada, /Raiders took/)).toBe(false);
  });

  it('are fought for by hand, with their wardens beside whoever comes', () => {
    const { world, ada, place, cry, trust, run, until, deep, views } = asked();
    for (let i = 0; i < 5; i++) place(ada, market, 'lance');
    world.view(ada, market, 'one');
    cry(['raider']);
    until(() => deep.pleas.get(market)?.here === true, PLEA_WARNING_MS + 1000);
    run(300);
    expect(views.at(-1)!.view.units.some(({ id }) => /^h\d+$/.test(id))).toBe(true);
    const foe = views.at(-1)!.view.units.find(({ id }) => /^h\d+$/.test(id))!;
    expect(world.steer(ada, market, foe.x, foe.y)).toEqual({ ok: true });
    until(() => !deep.pleas.has(market), 120_000);
    expect(trust()).toBe(PLEA_TRUST);
  });

  it('trust nobody more for ships that only lie there, and do not beat the raiders by themselves', () => {
    const { world, ada, place, cry, trust, run, until, deep, views, clock } = asked();
    const bob = world.join(undefined, 'Bob').playerId!;
    deep.setTrust(bob, market, 0, clock.now);
    world.ally(ada, bob);
    world.ally(bob, ada);
    // Bob's ship stays where it is, at the edge; Ada's go for the raiders.
    place(bob, market);
    for (let i = 0; i < 5; i++) place(ada, market, 'lance');
    world.view(ada, market, 'one');
    cry(['raider', 'raider']);
    until(() => deep.pleas.get(market)?.here === true, PLEA_WARNING_MS + 1000);
    run(20_000);
    expect(deep.pleas.get(market)?.band).toHaveLength(2);
    const foe = views.at(-1)!.view.units.find(({ id }) => /^h\d+$/.test(id))!;
    world.steer(ada, market, foe.x, foe.y);
    until(() => !deep.pleas.has(market), 120_000);
    expect([trust(), trust(bob)]).toEqual([PLEA_TRUST, 0]);
  });

  it('still ask after a restart', () => {
    const dir = mkdtempSync(join(tmpdir(), 'pleas-'));
    const file = join(dir, 'game.db');
    const store = new SqliteStore(file);
    const { cry, world, clock } = asked(store);
    cry();
    world.tick();
    store.close();
    const again = new SqliteStore(file);
    expect(again.load().pleas).toMatchObject([{ system: market, from: lair, comesAt: clock.now + PLEA_WARNING_MS }]);
    again.close();
    rmSync(dir, { recursive: true });
  });
});

describe('partners', () => {
  const gifts = (game: ReturnType<typeof asked>) => game.world.snapshot().freighters.filter(({ gift }) => gift);

  it('are made by protecting traders, and not with gifts', () => {
    const game = asked();
    const { world, ada, place, cry, trust, pass, inside, clock, deep } = game;
    for (let i = 0; i < 4; i++) place(ada, market);
    inside.accounts.get(ada)!.credits = 2000;
    for (let i = 0; i < 6; i++) world.gift(ada, market);
    expect(trust()).toBe(ALLY_TRUST);
    expect(gifts(game)).toEqual([]);
    for (const wanted of [ALLY_TRUST + PLEA_TRUST, PARTNER_TRUST]) {
      cry();
      pass(PLEA_WARNING_MS);
      world.autofight(ada, market);
      expect(trust()).toBe(wanted);
    }
    expect(gifts(game)).toMatchObject([{ owner: ada, home: market, at: market }]);
    expect(world.snapshot().chronicle.at(-1)!.text).toMatch(/became partners/);
    // One more comes to nothing more.
    cry();
    pass(PLEA_WARNING_MS);
    world.autofight(ada, market);
    expect(trust()).toBe(PARTNER_TRUST);
    expect(gifts(game)).toHaveLength(1);
    expect(deep && clock).toBeTruthy();
  });

  it('send what their partner has least of, on a freighter that flies there and goes back for more', () => {
    const game = asked();
    const { ada, deep, clock, inside, until, pass, me } = game;
    inside.accounts.get(ada)!.stock = { ore: 5, fuel: 400, food: 400 };
    deep.setTrust(ada, market, PARTNER_TRUST, clock.now);
    pass(200);
    pass(PARTNER_GATHER_MS + 200);
    const [sent] = gifts(game);
    expect(sent!.cargo).toMatchObject({ ore: PARTNER_LOAD, fuel: 0, food: 0 });
    expect(sent!.journey!.stops.at(-1)!.id).toBe(capital);
    const before = me().tally?.load ?? 0;
    until(() => totalOf(gifts(game)[0]!.cargo) === 0);
    expect(inside.accounts.get(ada)!.stock.ore).toBeGreaterThanOrEqual(PARTNER_LOAD);
    expect(me().tally?.load).toBeGreaterThan(before);
    until(() => gifts(game)[0]!.at === market && gifts(game)[0]!.journey === null);
  });

  it('send nothing more once they are let down or turned on', () => {
    const game = asked();
    const { ada, deep, clock, cry, pass, trust, world, place, news, loot } = game;
    deep.setTrust(ada, market, PARTNER_TRUST, clock.now);
    pass(200);
    expect(gifts(game)).toHaveLength(1);
    cry();
    pass(PLEA_WARNING_MS);
    pass(PLEA_MS);
    expect(trust()).toBe(PARTNER_TRUST - LET_DOWN_TRUST);
    expect(loot()).toBe(PLEA_LOOT);
    expect(told(news, ada, /had counted on you, and trust you less: 17 of 20/)).toBe(true);
    // One that had set out still arrives, and then there are no more.
    for (let i = 0; i < 400 && gifts(game).length > 0; i++) pass(1000);
    expect(gifts(game)).toEqual([]);
    deep.setTrust(ada, market, PARTNER_TRUST, clock.now);
    pass(200);
    pass(PARTNER_GATHER_MS + 500);
    expect(totalOf(gifts(game)[0]!.cargo)).toBe(PARTNER_LOAD);
    place(ada, market);
    expect(world.attack(ada, market)).toEqual({ ok: true });
    expect(trust()).toBe(GRUDGE_TRUST);
    expect(gifts(game)).toEqual([]);
  });

  it('do not blame anyone who was away', () => {
    const { ada, deep, clock, cry, pass, trust } = asked();
    deep.setTrust(ada, market, PARTNER_TRUST, clock.now);
    deep.connections.delete(ada);
    cry();
    pass(PLEA_WARNING_MS);
    pass(PLEA_MS);
    expect(trust()).toBe(PARTNER_TRUST);
  });
});
