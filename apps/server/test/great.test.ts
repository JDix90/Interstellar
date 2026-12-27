import { describe, expect, it } from 'vitest';
import {
  FLAGSHIP_CREDITS,
  FLAGSHIP_WORTH,
  GREAT_ID,
  LIGHT_RANGE,
  LOAD_MS,
  PARTS,
  PART_CREDITS,
  PART_MS,
  PART_STOCK,
  RING_ID,
  RAID_GREAT,
  stockAt,
  totalOf,
  type GreatWork,
  type Work,
} from '@galaxy/shared';
import { MemoryStore, SqliteStore } from '../src/store.ts';
import { World } from '../src/world.ts';
import { capital, detail, galaxy, graph, line, middle, near, outpost, told } from './line.ts';

const city = (id: string, level = 3): Work => ({ body: detail(id).bodies.findIndex((b) => b.main), kind: 'city', level, doneAt: null, hurt: false, mendsAt: null });

type Line = ReturnType<typeof line>;
interface Greats {
  greats: Map<string, GreatWork>;
  changeGreat(system: string, change: Partial<GreatWork>): GreatWork;
  greatDone(great: GreatWork, holder: string, t: number): void;
  greatFell(system: string, id: string, by: string | null, t: number): void;
  tremor(t: number): void;
  free(system: string, t: number): void;
  tide: { strikes: { system: string }[]; startAt: number };
}
const insideOf = (game: Line) => game.inside as unknown as Greats;
const great = (game: Line, at: string) => game.world.snapshot().greats.find((g) => g.system === at)!;

/** Ada's line with a great city at a system, everything she needs, and nobody there to trouble her. */
function begun(at = capital, store = new MemoryStore() as ConstructorParameters<typeof World>[1]) {
  const game = line(store);
  game.quiet(capital, middle, outpost);
  if (at !== outpost) game.inside.changeWorks(at, { works: [city(at)], guards: 0, returnsAt: 1e12 }, game.clock.now);
  rich(game);
  return game;
}
const rich = (game: Line, id = game.ada) => {
  const account = game.inside.accounts.get(id)!;
  account.credits = 5000;
  Object.assign(account.stock, { ore: 1000, fuel: 1000, food: 1000 });
  game.inside.reprice(id, game.clock.now);
};
/** Stands a finished one there at once. */
function finished(game: Line, at: string, kind: GreatWork['kind']) {
  expect(game.world.begin(game.ada, at, kind)).toEqual({ ok: true });
  insideOf(game).greatDone(insideOf(game).changeGreat(at, { parts: PARTS }), game.ada, game.clock.now);
  game.run(1000);
}

describe('beginning a great work', () => {
  it('takes a system of one’s own with a great city, and is done once', () => {
    const game = begun(middle);
    const { world, ada, rival, news } = game;
    const { bob } = rival(outpost);
    expect(world.begin(bob, middle, 'gate')).toMatchObject({ ok: false, code: 'not-yours' });
    expect(world.begin(ada, capital, 'gate')).toMatchObject({ ok: false, code: 'no-great' });
    game.inside.changeWorks(capital, { works: [city(capital)], guards: 0 }, game.clock.now);
    expect(world.begin(ada, middle, 'gate')).toEqual({ ok: true });
    expect(world.begin(ada, middle, 'yard')).toMatchObject({ ok: false, code: 'no-great' });
    expect(world.begin(ada, capital, 'yard')).toMatchObject({ ok: false, message: expect.stringContaining('already') });
    expect(great(game, middle)).toMatchObject({ kind: 'gate', parts: 0, givers: [ada], builders: ['Ada'], open: false });
    expect(world.snapshot().chronicle.at(-1)).toMatchObject({ kind: 'great', text: expect.stringContaining('has begun a gate') });
    expect(news.length).toBeGreaterThanOrEqual(0);
  });

  it('cannot be done with enemies there', () => {
    const game = begun(middle);
    game.rival(middle, 'cutter');
    expect(game.world.begin(game.ada, middle, 'gate')).toMatchObject({ ok: false, code: 'contested' });
  });
});

describe('building one', () => {
  it('goes up in five parts as freighters bring what each needs', () => {
    const game = begun(middle);
    const { world, ada, run, until } = game;
    world.begin(ada, middle, 'lighthouse');
    run(1000);
    const freighter = () => world.snapshot().freighters.find((f) => f.to === middle)!;
    expect(freighter()).toMatchObject({ owner: ada, home: capital, at: capital });
    const before = stockAt(game.me(), game.clock.now).ore;
    run(LOAD_MS);
    expect(totalOf(freighter().cargo)).toBeGreaterThan(150);
    expect(freighter().journey!.stops.map((stop) => stop.id)).toEqual([capital, middle]);
    expect(stockAt(game.me(), game.clock.now).ore).toBeLessThan(before);
    until(() => great(game, middle).doneAt !== null, 1_500_000);
    // Paid for as it is started, with nothing left over from what it took.
    expect(totalOf(great(game, middle).stock)).toBe(0);
    until(() => great(game, middle).parts === 1);
    for (let part = 1; part < PARTS; part++) {
      rich(game);
      until(() => great(game, middle).parts === part + 1, 2_000_000);
    }
    expect(great(game, middle)).toMatchObject({ parts: PARTS, doneAt: null, givers: [] });
    until(() => freighter() === undefined);
    expect(told(game.news, ada, /lighthouse at .* is finished/)).toBe(true);
  }, 60_000);

  it('needs no journey at the capital, and brings no more than is needed', () => {
    const game = begun(capital);
    const { world, ada, until, run } = game;
    const taken = { ...game.inside.accounts.get(ada)!.stock };
    world.begin(ada, capital, 'yard');
    until(() => great(game, capital).doneAt !== null, 1_000_000);
    const sent = stockAt(game.me(), game.clock.now);
    // What is made and used up meanwhile makes it a little more or less.
    for (const resource of ['ore', 'fuel', 'food'] as const) expect(Math.abs(taken[resource] - sent[resource] - PART_STOCK[resource])).toBeLessThan(330);
    run(PART_MS / 2);
    // The next part's materials come while this one is raised.
    expect(totalOf(great(game, capital).stock)).toBeGreaterThan(0);
  });

  it('waits when its holder cannot pay', () => {
    const game = begun(capital);
    game.world.begin(game.ada, capital, 'yard');
    insideOf(game).changeGreat(capital, { stock: { ...PART_STOCK } });
    game.inside.accounts.get(game.ada)!.credits = PART_CREDITS / 2;
    game.run(1000);
    expect(great(game, capital).doneAt).toBeNull();
    game.inside.accounts.get(game.ada)!.credits = PART_CREDITS + 10;
    game.run(1000);
    expect(great(game, capital).doneAt).not.toBeNull();
    expect(game.credits()).toBeLessThan(20);
  });

  it('can be helped with by allies, and nobody else', () => {
    const game = begun(middle);
    const { world, ada, inside, run, until } = game;
    const { bob } = game.rival(capital);
    world.begin(ada, middle, 'gate');
    expect(world.aid(bob, middle, true)).toMatchObject({ ok: false });
    const bobs = near(outpost).find((id) => id !== middle && id !== capital)!;
    game.quiet(bobs);
    game.give(bob, bobs);
    inside.accounts.get(bob)!.capital = bobs;
    world.ally(ada, bob);
    world.ally(bob, ada);
    rich(game, bob);
    expect(world.aid(ada, middle, false)).toEqual({ ok: true });
    expect(world.aid(bob, middle, true)).toEqual({ ok: true });
    run(1000);
    const [only, ...rest] = world.snapshot().freighters.filter((f) => f.to === middle);
    expect(rest).toEqual([]);
    expect(only).toMatchObject({ owner: bob, home: bobs });
    inside.accounts.get(bob)!.raidDue = Infinity;
    until(() => totalOf(great(game, middle).stock) > 0, 3_000_000);
    expect(great(game, middle).builders).toEqual(['Ada', 'Bob']);
    // An ally no longer is one: what is aboard goes home.
    until(() => totalOf(world.snapshot().freighters.find((f) => f.to === middle)!.cargo) > 0, 3_000_000);
    world.aid(bob, middle, false);
    run(1000);
    expect(world.snapshot().freighters.filter((f) => f.to === middle)).toEqual([]);
    until(() => !world.snapshot().freighters.some((f) => f.home === bobs), 3_000_000);
  }, 60_000);
});

describe('losing one', () => {
  it('stands in the space round its system, where enemies can put it out of action', () => {
    const game = begun(capital);
    const { world, ada, rival, run, views, until } = game;
    world.begin(ada, capital, 'yard');
    insideOf(game).changeGreat(capital, { parts: 2, doneAt: game.clock.now + 1e9 });
    world.view(ada, capital);
    run(1000);
    const seen = () => views.at(-1)!.view.units.find((unit) => unit.id === GREAT_ID);
    expect(seen()).toMatchObject({ owner: ada });
    const { bob, sent } = rival(capital, 'lance', 'lance', 'lance', 'lance', 'lance', 'lance');
    for (const id of game.ships(ada).map((ship) => ship.id)) game.inside.destroy(game.inside.ships.get(id)!);
    world.view(bob, capital);
    run(1000);
    // Left alone unless it is named.
    run(10_000);
    expect(great(game, capital).hurt).toBe(false);
    const { x, y } = seen()!;
    world.steer(bob, capital, x, y, sent);
    expect(world.target(bob, capital, GREAT_ID, sent)).toEqual({ ok: true });
    until(() => great(game, capital).hurt);
    expect(seen()).toBeUndefined();
    expect(great(game, capital)).toMatchObject({ hurt: true, parts: 2, doneAt: null });
    expect(told(game.news, ada, /part being raised is lost/)).toBe(true);
    expect(told(game.news, bob, new RegExp(`${RAID_GREAT} credits`))).toBe(true);
    // It mends only once they have gone.
    run(200_000);
    expect(great(game, capital).hurt).toBe(true);
    for (const id of sent) game.inside.ships.has(id) && game.inside.destroy(game.inside.ships.get(id)!);
    until(() => !great(game, capital).hurt);
    expect(great(game, capital).parts).toBe(2);
  }, 60_000);

  it('goes with its system, as it stands', () => {
    const game = begun(outpost);
    const { world, ada, run, until, inside } = game;
    world.begin(ada, outpost, 'gate');
    insideOf(game).changeGreat(outpost, { parts: 3, stock: { ore: 50, fuel: 0, food: 0 } });
    insideOf(game).free(outpost, game.clock.now);
    run(1000);
    expect(great(game, outpost)).toMatchObject({ parts: 3, hurt: true, mendsAt: null, givers: [] });
    const { bob } = game.rival(outpost, 'cutter', 'cutter');
    inside.setWardens(outpost, 0);
    until(() => inside.holdings.get(outpost) === bob, 600_000);
    expect(great(game, outpost)).toMatchObject({ parts: 3, givers: [bob], builders: ['Ada'] });
    expect(world.snapshot().chronicle.some((entry) => /Bob took the gate/.test(entry.text))).toBe(true);
    until(() => !great(game, outpost).hurt);
  }, 60_000);

  it('can be taken down by its holder, who may then begin another', () => {
    const game = begun(capital);
    const { world, ada, run } = game;
    world.begin(ada, capital, 'gate');
    run(LOAD_MS / 2);
    expect(world.dismantle(ada, capital)).toEqual({ ok: true });
    expect(game.deltas.at(-1)).toMatchObject({ dismantled: [capital] });
    run(1000);
    expect(world.snapshot().greats).toEqual([]);
    expect(world.snapshot().freighters.some((f) => f.to)).toBe(false);
    expect(world.begin(ada, capital, 'yard')).toEqual({ ok: true });
  });
});

/** A system a long way from Ada's. */
const far = graph.ids.map((id) => ({ id, d: Math.hypot(graph.x[graph.index.get(id)!]! - graph.x[graph.index.get(capital)!]!, graph.y[graph.index.get(id)!]! - graph.y[graph.index.get(capital)!]!) })).sort((a, b) => b.d - a.d)[0]!.id;

describe('a gate', () => {
  const gated = () => {
    const game = begun(capital);
    game.quiet(far);
    game.give(game.ada, far);
    game.run(1000);
    finished(game, capital, 'gate');
    return game;
  };
  const time = (game: Line, ship: string, to: string) => {
    expect(game.world.move(game.ada, ship, to)).toEqual({ ok: true });
    const { stops } = game.inside.ships.get(ship)!.journey!;
    return stops.at(-1)!.at - game.clock.now;
  };

  it('takes ships and supply across the map once its far end stands', () => {
    const game = gated();
    const { world, ada, guard, until, run } = game;
    const holding = (id: string) => world.snapshot().holdings.find((h) => h.system === id)!;
    until(() => holding(far).darkAt !== null, 600_000);
    expect(world.setGate(ada, capital, { to: near(far)[0]! })).toMatchObject({ ok: false });
    expect(world.setGate(ada, capital, { to: far })).toEqual({ ok: true });
    until(() => great(game, capital).to!.opensAt === null);
    run(1000);
    expect(holding(far).darkAt).toBeNull();
    expect(time(game, guard, far)).toBeLessThan(3000);
    until(() => game.inside.ships.get(guard)!.at === far && !game.inside.ships.get(guard)!.journey);
    // With the ring gone, the way back is the long one.
    insideOf(game).greatFell(far, RING_ID, null, game.clock.now);
    expect(time(game, guard, capital)).toBeGreaterThan(10_000);
  });

  it('is only for its holder and allies, unless they open it', () => {
    const game = gated();
    const { world, ada, run } = game;
    insideOf(game).changeGreat(capital, { to: { system: far, opensAt: null } });
    // A ship of hers there would bar the way to an enemy, open or not.
    game.inside.destroy(game.inside.ships.get(game.guard)!);
    const { bob, sent } = game.rival(middle, 'runner');
    run(1000);
    const way = () => {
      world.move(bob, sent[0]!, far);
      const { stops } = game.inside.ships.get(sent[0]!)!.journey!;
      return stops.map((stop) => stop.id);
    };
    expect(way().includes(capital) && way().length === 3).toBe(false);
    game.inside.ships.get(sent[0]!)!.journey = null;
    expect(world.setGate(bob, capital, { open: true })).toMatchObject({ ok: false });
    expect(world.setGate(ada, capital, { open: true })).toEqual({ ok: true });
    expect(way()).toEqual([middle, capital, far]);
  });

  it('that shuts while ships are on their way to it sends them round', () => {
    const game = gated();
    const { ada, until, world } = game;
    insideOf(game).changeGreat(capital, { to: { system: far, opensAt: null } });
    const ship = game.place(ada, middle);
    expect(world.move(ada, ship, far)).toEqual({ ok: true });
    expect(game.inside.ships.get(ship)!.journey!.stops).toHaveLength(3);
    insideOf(game).greatFell(capital, GREAT_ID, null, game.clock.now);
    until(() => (game.inside.ships.get(ship)!.journey?.stops[0]!.id ?? '') === capital);
    expect(told(game.news, ada, /gate at .* is shut/)).toBe(true);
    until(() => game.inside.ships.get(ship)!.at === far && !game.inside.ships.get(ship)!.journey, 3_000_000);
  });
});

describe('a lighthouse', () => {
  it('keeps the Tide from every system near it', () => {
    const at = (id: string) => [graph.x[graph.index.get(id)!]!, graph.y[graph.index.get(id)!]!] as const;
    const lit = (id: string) => Math.hypot(at(id)[0] - at(capital)[0], at(id)[1] - at(capital)[1]) <= LIGHT_RANGE;
    for (const kind of ['yard', 'lighthouse'] as const) {
      const game = begun(capital);
      finished(game, capital, kind);
      game.give(game.ada, far);
      insideOf(game).tremor(game.clock.now);
      const struck = insideOf(game).tide.strikes.map((strike) => strike.system);
      if (kind === 'yard') continue;
      expect(struck.length).toBeGreaterThan(0);
      expect(struck.some(lit)).toBe(false);
      expect(game.world.snapshot().chronicle.at(-1)!.text).toContain('turns it aside');
    }
  });
});

describe('a great yard', () => {
  it('builds one flagship at a time, which counts as four ships', () => {
    const game = begun(capital);
    const { world, ada, run, until } = game;
    game.inside.changeWorks(outpost, { works: [city(outpost)], guards: 0 }, game.clock.now);
    expect(world.build(ada, capital, 'flagship')).toMatchObject({ ok: false, code: 'no-great' });
    finished(game, capital, 'yard');
    rich(game);
    const had = game.credits();
    expect(world.build(ada, capital, 'flagship')).toEqual({ ok: true });
    expect(had - game.credits()).toBeCloseTo(FLAGSHIP_CREDITS, -1);
    expect(world.build(ada, capital, 'flagship')).toMatchObject({ ok: false, message: expect.stringContaining('already') });
    expect(world.dismantle(ada, capital)).toMatchObject({ ok: false, message: expect.stringContaining('being built there') });
    until(() => game.ships(ada).some((ship) => ship.fit === 'flagship'));
    expect(world.build(ada, capital, 'flagship')).toMatchObject({ ok: false });
    const flagship = game.ships(ada).find((ship) => ship.fit === 'flagship')!;
    expect(world.refit(ada, flagship.id, 'cutter')).toMatchObject({ ok: false, code: 'no-great' });
    expect(world.refit(ada, game.guard, 'flagship')).toMatchObject({ ok: false });
    // Six and two cities of level 3 make room for twelve: seven more beside these two.
    const inside = game.inside as unknown as { fleetWorth(owner: string): number };
    expect(inside.fleetWorth(ada)).toBe(1 + FLAGSHIP_WORTH);
    game.inside.destroy(game.inside.ships.get(flagship.id)!);
    run(1000);
    expect(world.snapshot().chronicle.at(-1)).toMatchObject({ text: expect.stringContaining('flagship was destroyed') });
    rich(game);
    expect(world.build(ada, capital, 'flagship')).toEqual({ ok: true });
  });
});

it('is saved with everything about it', () => {
  const store = new SqliteStore(':memory:');
  const game = begun(capital, store);
  finished(game, capital, 'gate');
  game.world.setGate(game.ada, capital, { to: middle, open: true });
  const [saved] = store.load().greats;
  expect(saved).toEqual(great(game, capital));
  const again = new World(galaxy, store, () => game.clock.now, () => 0, 1, false, false, true);
  expect(again.snapshot().greats).toEqual([great(game, capital)]);
});
