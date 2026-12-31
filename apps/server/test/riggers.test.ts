import { describe, expect, it } from 'vitest';
import { MOST_CREW, ORBIT, RIGGER_BOUNTY, RIGGER_CREDITS, UNMANNED, isRising, rigLimit, workKindsAt, workMs, workPrice, type Rigger, type Work, type WorkKind } from '@galaxy/shared';
import { SqliteStore, type Store } from '../src/store.ts';
import { World } from '../src/world.ts';
import { capital, detail, galaxy, line, middle, outpost, told } from './line.ts';

interface Deep {
  riggers: Map<string, Rigger>;
  giveRigger(owner: string, at: string): void;
}

const placeOf = (id: string) => galaxy.systems.find((system) => system.id === id)!;
const mainOf = (id: string) => detail(id).bodies.findIndex((body) => body.main);
/** A world of a system, other than its main one, or its belt, with room for something. */
const spotFor = (id: string, kind: WorkKind, not: number[] = []) => [...detail(id).bodies, null].findIndex((_, i) => i !== mainOf(id) && !not.includes(i) && workKindsAt(galaxy.seed, placeOf(id), i).includes(kind));
const city = (id: string, level: number): Work => ({ body: mainOf(id), kind: 'city', level, doneAt: null, hurt: false, mendsAt: null });

/** Ada's line, with so many Riggers at her capital, a city there and as much of everything as she wants. */
function crew(count = 1, store?: Store, dangers = false) {
  const game = line(store, undefined, false, dangers);
  const { world, inside, ada, clock } = game;
  const deep = world as unknown as Deep;
  const riggers = (owner = ada) => world.snapshot().riggers.filter((rigger) => rigger.owner === owner);
  for (const { id } of riggers()) (world as unknown as { scrap(rigger: Rigger): void }).scrap(deep.riggers.get(id)!);
  for (let i = 0; i < count; i++) deep.giveRigger(ada, capital);
  inside.changeWorks(capital, { works: [city(capital, 1)] }, clock.now);
  inside.changeWorks(outpost, { works: [city(outpost, 3)] }, clock.now);
  game.quiet(capital, middle, outpost);
  const rich = () => {
    Object.assign(inside.accounts.get(ada)!, { credits: 4000, stock: { ore: 900, fuel: 900, food: 900 }, asOf: clock.now });
    inside.reprice(ada, clock.now);
  };
  rich();
  const works = (system: string) => world.snapshot().works.find((w) => w.system === system)?.works ?? [];
  const work = (system: string, body: number, kind: WorkKind) => works(system).find((w) => w.body === body && w.kind === kind);
  const left = (system: string, body: number, kind: WorkKind) => work(system, body, kind)!.doneAt! - clock.now;
  return { ...game, deep, riggers, rich, works, work, left };
}

describe('Riggers', () => {
  it('come with a first ship, and only so many can be had', () => {
    const { world, ada, riggers, run, rich, inside, news, credits } = crew(0);
    const bob = world.join(undefined, 'Bob').playerId;
    expect(riggers(bob)).toMatchObject([{ journey: null, job: null }]);
    const body = spotFor(middle, 'mine');
    const had = credits();
    expect(world.raise(ada, middle, body, 'mine')).toMatchObject({ ok: false, code: 'no-rigger' });
    expect(credits()).toBe(had);
    for (let i = 0; i < rigLimit(3); i++) expect(world.build(ada, capital, 'rigger')).toEqual({ ok: true });
    expect(had - credits()).toBeCloseTo(rigLimit(3) * RIGGER_CREDITS, 0);
    expect(world.build(ada, capital, 'rigger')).toMatchObject({ ok: false, code: 'fleet-full' });
    // One on order is enough to have things wait for it.
    expect(world.raise(ada, middle, body, 'mine')).toEqual({ ok: true });
    rich();
    run(400_000);
    expect(riggers()).toHaveLength(rigLimit(3));
    expect(told(news, ada, /^Your new Rigger is ready at /)).toBe(true);
    // They are no part of the fleet.
    expect([...inside.ships.values()].filter((ship) => ship.owner === ada)).toHaveLength(1);
    expect(world.refit(ada, [...inside.ships.values()].find((ship) => ship.owner === ada)!.id, 'rigger').ok).toBe(false);
  });

  it('fly to what is wanted, the nearest first, and stay where they are when it is done', () => {
    const { world, ada, riggers, until, deep, works, work, left } = crew(1);
    deep.giveRigger(ada, middle);
    const body = spotFor(middle, 'mine');
    expect(world.raise(ada, middle, body, 'mine')).toEqual({ ok: true });
    // The one that is there begins at once, by itself, at half the pace.
    expect(riggers().find(({ job }) => job)).toMatchObject({ at: middle, journey: null, job: { system: middle, body, kind: 'mine' } });
    expect(left(middle, body, 'mine')).toBeCloseTo(workMs(1, 'mine') * 2, 0);
    const far = spotFor(outpost, 'mine');
    expect(world.raise(ada, outpost, far, 'mine')).toEqual({ ok: true });
    const other = riggers().find(({ job }) => job?.system === outpost)!;
    expect(other.journey!.stops.at(-1)!.id).toBe(outpost);
    expect(work(outpost, far, 'mine')).toMatchObject({ doneAt: UNMANNED, site: { speed: 0 } });
    until(() => isRising(work(outpost, far, 'mine')!));
    expect(left(outpost, far, 'mine')).toBeCloseTo(workMs(1, 'mine') * 2, -3);
    until(() => works(middle).every((w) => w.doneAt === null));
    until(() => work(outpost, far, 'mine')!.level === 1);
    expect(riggers().map(({ at, job }) => [at, job]).sort()).toEqual([[middle, null], [outpost, null]].sort());
    expect(work(outpost, far, 'mine')).toMatchObject({ doneAt: null, site: undefined });
  });

  it('are the one that was asked for, if it is there and free', () => {
    const { world, ada, riggers, deep } = crew(3);
    const [first, second, third] = riggers().map(({ id }) => id) as [string, string, string];
    const doing = (id: string) => riggers().find((rigger) => rigger.id === id)!.job?.kind ?? null;
    const body = spotFor(capital, 'mine');
    expect(world.raise(ada, capital, body, 'mine', third)).toEqual({ ok: true });
    expect([first, second, third].map(doing)).toEqual([null, null, 'mine']);
    expect(world.rig(ada, capital, body, 'mine', second)).toEqual({ ok: true });
    expect([first, second, third].map(doing)).toEqual([null, 'mine', 'mine']);
    // One that is busy, or somewhere else, or somebody else's, is not taken away from what it does: the nearest free one goes.
    expect(world.raise(ada, capital, ORBIT, 'relay', second)).toEqual({ ok: true });
    expect([first, second, third].map(doing)).toEqual(['relay', 'mine', 'mine']);
    deep.giveRigger(ada, capital);
    const bob = world.join(undefined, 'Bob').playerId;
    const his = riggers(bob)[0]!;
    const far = spotFor(middle, 'mine');
    expect(world.raise(ada, middle, far, 'mine', his.id)).toEqual({ ok: true });
    expect(riggers(bob)).toEqual([his]);
    expect(riggers().map(({ job }) => job?.system)).toContain(middle);
  });

  it('build several things at once in a system, and see to what waits as they come free', () => {
    const { world, ada, riggers, until, work } = crew(1);
    const [mine, other] = [spotFor(capital, 'mine'), ORBIT];
    expect(world.raise(ada, capital, mine, 'mine')).toEqual({ ok: true });
    expect(world.raise(ada, capital, other, 'relay')).toEqual({ ok: true });
    expect(world.raise(ada, capital, other, 'relay')).toMatchObject({ ok: false, code: 'busy' });
    expect([isRising(work(capital, mine, 'mine')!), isRising(work(capital, other, 'relay')!)]).toEqual([true, false]);
    until(() => work(capital, mine, 'mine')!.level === 1);
    expect(riggers()[0]!.job).toMatchObject({ kind: 'relay' });
    expect(isRising(work(capital, other, 'relay')!)).toBe(true);
  });

  it('are quicker together, by less each time', () => {
    const { world, ada, run, left } = crew(MOST_CREW + 1);
    const body = spotFor(capital, 'mine');
    expect(world.rig(ada, capital, body, 'mine')).toMatchObject({ ok: false, code: 'no-work' });
    expect(world.raise(ada, capital, body, 'mine')).toEqual({ ok: true });
    const whole = workMs(1, 'mine');
    const times = [left(capital, body, 'mine')];
    for (let i = 1; i < MOST_CREW; i++) {
      expect(world.rig(ada, capital, body, 'mine')).toEqual({ ok: true });
      times.push(left(capital, body, 'mine'));
    }
    [0.5, 1, 1.4, 1.7].forEach((speed, i) => expect(times[i]).toBeCloseTo(whole / speed, 0));
    expect(world.rig(ada, capital, body, 'mine')).toMatchObject({ ok: false, code: 'busy' });
    // What has been done stays done when they are fewer.
    run(4000);
    expect(left(capital, body, 'mine')).toBeCloseTo(whole / 1.7 - 4000, -1);
  });

  it('are not wanted on a world with a city, whose people build faster the larger it is', () => {
    const { world, ada, riggers, inside, clock, left, work } = crew(1);
    const main = mainOf(capital);
    for (const [level, speed] of [[1, 1], [2, 1.5]] as const) {
      inside.changeWorks(capital, { works: [city(capital, level)] }, clock.now);
      expect(world.raise(ada, capital, main, 'city')).toEqual({ ok: true });
      expect(left(capital, main, 'city')).toBeCloseTo(workMs(level + 1, 'city') / speed, 0);
      expect(riggers()[0]!.job).toBeNull();
    }
    // They do one thing at a time, while a Rigger builds elsewhere.
    const farm = workKindsAt(galaxy.seed, placeOf(capital), main).find((kind) => kind !== 'city');
    if (farm) expect(world.raise(ada, capital, main, farm)).toMatchObject({ ok: false, code: 'busy' });
    expect(world.raise(ada, capital, spotFor(capital, 'mine'), 'mine')).toEqual({ ok: true });
    // Those of a main world put up a first city by themselves, though nothing else.
    inside.changeWorks(middle, { works: [] }, clock.now);
    expect(world.raise(ada, middle, mainOf(middle), 'city')).toEqual({ ok: true });
    expect(work(middle, mainOf(middle), 'city')).toMatchObject({ site: { by: 'people', speed: 1 } });
  });

  it('can be shot down at work, and what they were building waits for another', () => {
    const { world, ada, riggers, rival, until, work, news, inside, guard, credits } = crew(1);
    inside.destroy(inside.ships.get(guard)!);
    const { bob } = rival(capital, 'lance', 'lance', 'lance');
    const had = credits(bob);
    expect(world.raise(ada, capital, ORBIT, 'relay')).toMatchObject({ ok: false });
    // Enemies here keep anything from being begun, so it is begun already.
    inside.changeWorks(capital, { works: [city(capital, 1), { body: ORBIT, kind: 'relay', level: 0, doneAt: UNMANNED, hurt: false, mendsAt: null, site: { left: 1e6, whole: 1e6, since: 0, speed: 0, by: 'riggers' } }] }, 0);
    world.tick();
    const [rigger] = riggers();
    expect(rigger!.job).toMatchObject({ kind: 'relay' });
    world.view(bob, capital);
    until(() => world.target(bob, capital, rigger!.id).ok, 5000);
    until(() => riggers().length === 0);
    expect(told(news, ada, /destroyed a Rigger of yours at .*, building the relay/)).toBe(true);
    expect(told(news, bob, /^You destroyed a Rigger of Ada's/)).toBe(true);
    expect(credits(bob) - had).toBeGreaterThanOrEqual(RIGGER_BOUNTY - 1);
    expect(work(capital, ORBIT, 'relay')).toMatchObject({ level: 0, doneAt: UNMANNED });
  });

  it('are gone for by raiders when nobody is in the way', () => {
    const { world, ada, riggers, inside, clock, guard, until, news, work } = crew(1, undefined, true);
    inside.destroy(inside.ships.get(guard)!);
    // Someone far off, so that she is not without a ship.
    for (const system of galaxy.systems) if (![capital, middle, outpost].includes(system.id)) { inside.changed({ id: 's_far', owner: ada, at: system.id, journey: null, claim: null, order: { kind: 'guard' }, fit: 'cutter' }); break; }
    expect(world.raise(ada, capital, ORBIT, 'relay')).toEqual({ ok: true });
    world.view(ada, capital);
    const account = inside.accounts.get(ada)!;
    account.troubles.raid = { system: capital, from: capital, target: `p${mainOf(capital)}-city`, left: 4, comesAt: clock.now + 1000, until: clock.now + 46_000 };
    until(() => riggers().length === 0, 60_000);
    expect(told(news, ada, /destroyed a Rigger of yours at /)).toBe(true);
    expect(work(capital, ORBIT, 'relay')).toMatchObject({ level: 0, doneAt: UNMANNED });
  });

  it('leave off when the system is lost, and go home', () => {
    const { world, ada, riggers, until, inside, deep } = crew(0);
    deep.giveRigger(ada, middle);
    const body = spotFor(middle, 'mine');
    expect(world.raise(ada, middle, body, 'mine')).toEqual({ ok: true });
    inside.holdings.delete(middle);
    inside.changeWorks(middle, { works: [] }, 0);
    world.tick();
    expect(riggers()[0]).toMatchObject({ job: null });
    until(() => riggers()[0]!.at === capital);
  });

  it('are remembered across a restart, and given to pilots from before there were any', () => {
    const store = new SqliteStore(':memory:');
    const { world, ada, riggers, clock, work, run } = crew(1, store);
    const body = spotFor(outpost, 'mine');
    expect(world.raise(ada, outpost, body, 'mine')).toEqual({ ok: true });
    run(1000);
    const again = () => new World(galaxy, store, () => clock.now, () => 0, 1, false, false, true);
    expect(again().snapshot().riggers.filter(({ owner }) => owner === ada)).toEqual(riggers());
    expect(again().snapshot().works.find((w) => w.system === outpost)!.works).toEqual(JSON.parse(JSON.stringify([city(outpost, 3), work(outpost, body, 'mine')])));
    // Whoever has lost all of theirs has to build another: starting the server again gives none back.
    for (const { id } of riggers()) store.deleteRigger(id);
    expect(again().snapshot().riggers.filter(({ owner }) => owner === ada)).toEqual([]);
    // A save from before there were any gives one, however much its pilot holds, and only once.
    const load = store.load.bind(store);
    store.load = () => ({ ...load(), beforeRiggers: true });
    expect(again().snapshot().riggers.filter(({ owner }) => owner === ada)).toMatchObject([{ at: capital, job: null }]);
    store.close();
  });

  it('are not waited for by a system that builds by itself', () => {
    const { world, ada, works, run, rich, riggers } = crew(1);
    expect(world.raise(ada, capital, ORBIT, 'relay')).toEqual({ ok: true });
    world.setRole(ada, middle, 'mining');
    rich();
    run(3000);
    expect(works(middle).filter((work) => work.site?.by === 'riggers')).toEqual([]);
    expect(riggers()[0]!.job).toMatchObject({ kind: 'relay' });
    expect(workPrice('relay', 1).credits).toBeGreaterThan(0);
  });
});
