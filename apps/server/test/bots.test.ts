import { describe, expect, it } from 'vitest';
import { BOT_KINDS, BOT_WAR_AFTER_MS, BOT_WAR_FROM, MOST_BOTS, buildRouteGraph, createRng, type BotKind, type Ship } from '@galaxy/shared';
import { Bots } from '../src/bots.ts';
import { MemoryStore, SqliteStore, type Account, type Store } from '../src/store.ts';
import { World } from '../src/world.ts';
import { galaxy } from './line.ts';

interface Deep {
  accounts: Map<string, Account>;
  ships: Map<string, Ship>;
  changed(ship: Ship): void;
  holdings: Map<string, string>;
}

function game(store: Store = new MemoryStore(), dangers = true) {
  const clock = { now: 1_000_000 };
  const rng = createRng(3);
  const world = new World(galaxy, store, () => clock.now, () => rng.next(), 1, false, true, true, true, dangers);
  const bots = new Bots(world, galaxy, () => rng.next());
  const run = (ms: number) => {
    for (const until = clock.now + ms; clock.now < until; ) {
      clock.now += 200;
      world.tick();
      bots.tick(clock.now);
    }
  };
  const add = (kind: BotKind) => {
    expect(world.addBot(kind)).toEqual({ ok: true });
    return world.bots().at(-1)!.id;
  };
  const player = (id: string) => world.snapshot().players.find((each) => each.id === id)!;
  const held = (id: string) => world.sight(id).held;
  return { world, inside: world as unknown as Deep, clock, run, add, player, held };
}

describe('pilots played by the computer', () => {
  it('are marked as such, and there can be only so many', () => {
    const { world, add, player } = game();
    const ids = Array.from({ length: MOST_BOTS }, (_, i) => add(BOT_KINDS[i % BOT_KINDS.length]!));
    expect(world.addBot('settler')).toMatchObject({ ok: false });
    expect(new Set(ids.map((id) => player(id).name)).size).toBe(MOST_BOTS);
    expect(player(ids[0]!).bot).toBe('settler');
    expect(world.roster().find(({ id }) => id === ids[1])).toMatchObject({ bot: 'explorer', login: null });
    const ada = world.join(undefined, 'Ada').playerId;
    expect(player(ada).bot).toBeUndefined();
    expect(world.remove(ids[0]!)).toEqual({ ok: true });
    expect(world.addBot('settler')).toEqual({ ok: true });
  });

  it('play only while somebody else does', () => {
    const { world, run, add, player } = game();
    const id = add('settler');
    run(1000);
    const has = () => JSON.stringify([world.sight(id).ships, world.sight(id).at(world.sight(id).me.capital!).works]);
    const before = has();
    run(120_000);
    expect(player(id).online).toBe(false);
    expect(has()).toBe(before);

    const ada = world.join(undefined, 'Ada').playerId;
    expect(player(id).online).toBe(true);
    run(120_000);
    expect(world.sight(id).ships.length + world.sight(id).builds.length).toBeGreaterThan(1);
    world.leave(ada);
    expect(player(id).online).toBe(false);
  });

  it('build, fight and spread by the orders anyone gives', () => {
    const { world, run, add, held } = game();
    world.join(undefined, 'Ada');
    const ids = BOT_KINDS.map(add);
    run(40 * 60_000);
    // Luck has a hand in how each of them does, but not in all of them doing nothing.
    expect(ids.reduce((sum, id) => sum + held(id).length, 0)).toBeGreaterThan(ids.length + 1);
    for (const id of ids) {
      const { me, at } = world.sight(id);
      expect(me.capital === null || at(me.capital).works.length > 1).toBe(true);
    }
  }, 60_000);

  it('build a larger squadron rather than sit on their credits', () => {
    const { world, inside, run, add } = game();
    world.join(undefined, 'Ada');
    const id = add('settler');
    run(60_000);
    // Rich, and with nothing to spend it on but ships.
    for (let i = 0; i < 40; i++) {
      inside.accounts.get(id)!.credits = 3000;
      run(30_000);
    }
    expect(world.sight(id).ships.length + world.sight(id).builds.length).toBeGreaterThan(6);
  });

  it('attack only those who are here, hold enough and are not new', () => {
    const { world, inside, clock, run, add, held } = game(undefined, false);
    const { playerId: ada, token } = world.join(undefined, 'Ada');
    const bot = add('conqueror');
    run(1000);
    const graph = buildRouteGraph(galaxy);
    const next = (id: string) => graph.edges[graph.index.get(id)!]!.map((edge) => graph.ids[edge.to]!);
    // Ada holds what lies round them, and they have the ships to take it.
    const home = held(bot)[0]!;
    const free = [...new Set(next(home).flatMap((id) => [id, ...next(id)]))].filter((id) => id !== home && world.sight(bot).at(id).holder === null);
    const near = free.slice(0, BOT_WAR_FROM);
    expect(near).toHaveLength(BOT_WAR_FROM);
    /** Gives them a fleet, and says whether any of it goes for something of hers over the next while. */
    const attacked = () => {
      for (let i = 0; i < 10; i++) inside.changed({ id: `s_${clock.now}${i}`, owner: bot, at: home, journey: null, claim: null, order: { kind: 'guard' }, fit: 'cutter' });
      let struck = false;
      world.onDelta = (delta) => {
        for (const ship of delta.ships ?? []) struck ||= ship.owner === bot && !ship.journey && near.includes(ship.at) && world.sight(bot).at(ship.at).holder === ada;
      };
      for (let i = 0; i < 40 && !struck; i++) run(30_000);
      return struck;
    };
    const since = (ms: number) => (inside.accounts.get(ada)!.createdAt = clock.now - ms);

    // Her home is one as well.
    for (const id of near.slice(2)) inside.holdings.set(id, ada);
    since(BOT_WAR_AFTER_MS);
    expect(attacked(), 'with too few systems').toBe(false);
    for (const id of near) if (world.sight(bot).at(id).holder !== ada) inside.holdings.set(id, ada);
    since(0);
    expect(attacked(), 'just after she began').toBe(false);
    since(BOT_WAR_AFTER_MS);
    const bob = world.join(undefined, 'Bob').playerId;
    world.leave(ada);
    expect(world.sight(bot).pilots.find(({ id }) => id === bob)?.here).toBe(true);
    expect(attacked(), 'while she is away').toBe(false);
    world.join(token, undefined);
    // Against somebody who watches it has to be flown by hand, so they do that.
    near.forEach((id, i) => {
      inside.changed({ id: `s_ada${i}`, owner: ada, at: id, journey: null, claim: null, order: { kind: 'guard' }, fit: 'cutter' });
      expect(world.view(ada, id, `screen ${i}`)).toEqual({ ok: true });
    });
    expect(attacked(), 'once she is back').toBe(true);
    run(120_000);
    expect(near.some((_, i) => !inside.ships.has(`s_ada${i}`))).toBe(true);
  }, 60_000);

  it('are kept in the save, and leave people alone who are away', () => {
    const store = new SqliteStore(':memory:');
    const first = game(store);
    const id = first.add('explorer');
    first.world.rest();
    const again = game(store);
    expect(again.world.bots()).toEqual([{ id, kind: 'explorer', character: 'ione', awake: false }]);
    // However long nobody plays, they are not cleared away.
    again.clock.now += 40 * 86_400_000;
    again.world.tick();
    expect(again.world.bots()).toHaveLength(1);
  }, 60_000);

  it('start again with the galaxy', () => {
    const store = new SqliteStore(':memory:');
    const { world, add, run } = game(store);
    world.join(undefined, 'Ada');
    const id = add('settler');
    run(300_000);
    store.turn(world.startOver());
    const next = game(store);
    next.world.join(undefined, 'Bob');
    next.run(60_000);
    expect(next.world.bots()).toEqual([{ id, kind: 'settler', character: 'halloran', awake: true }]);
    expect(next.held(id)).toHaveLength(1);
    expect(next.world.sight(id).ships.length + next.world.sight(id).builds.length).toBeGreaterThan(0);
  });
});
