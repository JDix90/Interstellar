import { describe, expect, it } from 'vitest';
import {
  FIRST_RAIDERS, HEAD_START_MS, HEAD_START_SYSTEMS, HOME_RAIDERS, POPULATIONS, RAIDED_FROM, SACK_GAP_MS, isBeginners, outskirtsOf, paced, planJourney, shipCost, workMs, workPrice, START_CREDITS,
} from '@galaxy/shared';
import { MemoryStore } from '../src/store.ts';
import { World } from '../src/world.ts';
import { galaxy, graph, mineAt, near, type Inside } from './line.ts';

const find = (id: string) => galaxy.systems.find((system) => system.id === id)!;
/** The systems next to a home that are easy to take, as things are in a world. */
const firsts = (world: World, home: string) => near(home).filter((id) => {
  const about = world.snapshot().raiders.find(({ system }) => system === id);
  const plan = outskirtsOf(galaxy.seed, id);
  return id !== home && isBeginners(galaxy.seed, find(id)) && (about ? !about.den : plan.sites.every(({ kind }) => kind !== 'den')) && (about?.left ?? plan.raiders.length) <= FIRST_RAIDERS;
});

/** A game of some pace with a number of pilots in it, each just arrived. */
function arrivals(count: number, pace = 1) {
  const clock = { now: 1_000_000 };
  const world = new World(galaxy, new MemoryStore(), () => clock.now, () => 0, pace, false, false, true);
  const ids = Array.from({ length: count }, (_, i) => world.join(undefined, `Pilot ${i}`).playerId);
  clock.now += 100;
  world.tick();
  const player = (id: string) => world.snapshot().players.find((p) => p.id === id)!;
  return { world, clock, ids, player, inside: world as unknown as Inside };
}

describe('how a new pilot starts', () => {
  it('gives each a home with one raider about it and no den, and a system next to it to take first', () => {
    const { world, ids, player } = arrivals(12);
    const { raiders } = world.snapshot();
    const homes = ids.map((id) => player(id).capital!);
    expect(new Set(homes).size).toBe(homes.length);
    for (const home of homes) {
      expect(raiders.find(({ system }) => system === home)).toMatchObject({ left: HOME_RAIDERS, den: false });
      // Next to it, so that it is supplied from the moment it is taken.
      expect(firsts(world, home).length).toBeGreaterThan(0);
    }
  });

  it('keeps its raider and den away over a restart, and leaves other systems as they are', () => {
    const clock = { now: 1_000_000 };
    const store = new MemoryStore();
    const open = () => new World(galaxy, store, () => clock.now, () => 0, 1, false, false, true);
    const world = open();
    world.join(undefined, 'Ada');
    clock.now += 100;
    world.tick();
    world.rest();
    expect(world.snapshot().raiders.length).toBeGreaterThan(0);
    expect(world.snapshot().raiders.length).toBeLessThanOrEqual(2);
    expect(open().snapshot().raiders).toEqual(world.snapshot().raiders);
  });

  it('starts someone somewhere even when nowhere is easy', () => {
    const none = { ...galaxy, systems: galaxy.systems.filter((system) => !isBeginners(galaxy.seed, system)) };
    const ids = new Set(none.systems.map(({ id }) => id));
    const bare = { ...none, lanes: none.lanes.filter((lane) => lane.via.every((id) => ids.has(id))) };
    const world = new World(bare, new MemoryStore(), () => 1_000_000, () => 0, 1, false, false, true);
    world.join(undefined, 'Ada');
    world.tick();
    expect(world.snapshot().players[0]!.capital).not.toBeNull();
  });

  it('leaves as many raiders to beat once the warden has fallen as there were before', () => {
    // A long while into the game, so that any raiders lost would be made up for if they could be.
    const clock = { now: 1_000_000_000 };
    const world = new World(galaxy, new MemoryStore(), () => clock.now, () => 0, 1, false, false, true);
    const ada = world.join(undefined, 'Ada').playerId;
    world.tick();
    const inside = world as unknown as Inside;
    const target = firsts(world, inside.accounts.get(ada)!.capital!)[0]!;
    inside.changeOutskirts(target, { downed: outskirtsOf(galaxy.seed, target).raiders.map((_, n) => n).slice(1) });
    const left = () => world.snapshot().raiders.find(({ system }) => system === target)!.left;
    expect(left()).toBe(1);
    inside.setWardens(target, 0);
    for (let i = 0; i < 100; i++) {
      clock.now += 500;
      world.tick();
    }
    expect(left()).toBe(1);
  });

  it('has the credits for a second ship and two things to build', () => {
    expect(START_CREDITS).toBeGreaterThanOrEqual(shipCost(1) + workPrice('farm', 1).credits + workPrice('mine', 1).credits);
  });

  it('has raiders wait a while once there is something new to lose', () => {
    expect(RAIDED_FROM).toBe(2);
    const game = arrivals(1);
    const [bob] = game.ids as [string];
    const target = firsts(game.world, game.player(bob).capital!)[0]!;
    game.inside.setWardens(target, 0);
    game.inside.changeOutskirts(target, { downed: [0, 1, 2, 3, 4, 5] });
    const ship = [...game.inside.ships.values()][0]!;
    expect(game.world.move(bob, ship.id, target)).toEqual({ ok: true });
    for (let i = 0; i < 2000 && !game.inside.holdings.has(target); i++) {
      game.clock.now += 100;
      game.world.tick();
    }
    expect(game.inside.holdings.get(target)).toBe(bob);
    expect(game.inside.accounts.get(bob)!.troubles.sackDue).toBeGreaterThanOrEqual(game.clock.now + SACK_GAP_MS - 200);
  });
});

describe('a head start in a slow game', () => {
  const PACE = 60;

  it('has a new pilot build and fly at the quick pace, for an hour', () => {
    const { world, clock, ids, player, inside } = arrivals(1, PACE);
    const [ada] = ids as [string];
    const home = player(ada).capital!;
    expect(player(ada).headStart).toBe(1_000_000 + HEAD_START_MS);
    const site = Math.max(0, mineAt(home));
    const { buildMs } = POPULATIONS.find(({ name }) => name === find(home).facts!.population)!;
    expect(world.build(ada, home)).toEqual({ ok: true });
    const built = world.snapshot().builds[0]!;
    expect(built.doneAt - built.startedAt).toBe(buildMs);
    if (world.raise(ada, home, site, 'mine').ok) expect(world.snapshot().works.find(({ system }) => system === home)!.works.find(({ kind }) => kind === 'mine')!.doneAt).toBe(clock.now + workMs(1, 'mine') * 2);
    const target = firsts(world, home)[0]!;
    const ship = [...inside.ships.values()][0]!;
    expect(world.move(ada, ship.id, target)).toEqual({ ok: true });
    const span = () => {
      const stops = ship.journey!.stops;
      return stops.at(-1)!.at - stops[0]!.at;
    };
    const quick = planJourney(graph, home, target, 0)!.stops.at(-1)!.at;
    expect(span()).toBeLessThan(quick * 1.05);
    // An hour later it is over.
    clock.now += HEAD_START_MS;
    for (let i = 0; i < 20; i++) {
      clock.now += 1000;
      world.tick();
    }
    expect(player(ada).headStart).toBeUndefined();
    inside.accounts.get(ada)!.credits = 1000;
    expect(world.build(ada, home)).toEqual({ ok: true });
    const slow = world.snapshot().builds.at(-1)!;
    expect(slow.doneAt - slow.startedAt).toBe(paced(buildMs, PACE));
  });

  it('is over with a third system, and never helps against another pilot', () => {
    const { world, ids, player, inside, clock } = arrivals(2, PACE);
    const [ada, bob] = ids as [string, string];
    const [home, theirs] = [player(ada).capital!, player(bob).capital!];
    const ship = [...inside.ships.values()].find(({ owner }) => owner === ada)!;
    expect(world.move(ada, ship.id, theirs)).toEqual({ ok: true });
    const stops = ship.journey!.stops;
    expect(stops.at(-1)!.at - stops[0]!.at).toBeGreaterThan(planJourney(graph, home, theirs, 0)!.stops.at(-1)!.at * PACE * 0.9);
    for (const system of galaxy.systems.filter(({ id }) => id !== home && id !== theirs).slice(0, HEAD_START_SYSTEMS - 1)) inside.holdings.set(system.id, ada);
    clock.now += 100;
    world.tick();
    expect(player(ada).headStart).toBeUndefined();
    expect(player(bob).headStart).toBeDefined();
  });

  it('is nothing in a game that is quick already', () => {
    const { ids, player } = arrivals(1);
    expect(player(ids[0]!).headStart).toBeUndefined();
  });
});
