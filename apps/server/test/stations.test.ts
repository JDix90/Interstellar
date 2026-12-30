import { describe, expect, it } from 'vitest';
import {
  type Build,
  workPrice,
  ORBIT,
  depotPost,
  RAID_MS,
  outskirtsOf,
  stockAt,
  type Fit,
  type Work,
  type StationKind,
  type PartKind,
} from '@galaxy/shared';
import { SqliteStore, type Store } from '../src/store.ts';
import { World } from '../src/world.ts';
import { galaxy, detail, capital, middle, outpost, line, told } from './line.ts';

describe('World: stations', () => {
  const plain = { level: 1, doneAt: null, hurt: false, mendsAt: null };
  /** Ada's line, with a large city at each end and the stations given over the capital. */
  function stations(kinds: (StationKind | PartKind)[], at = capital, store?: Store) {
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
    expect(had - stockAt(me(), clock.now).ore).toBeCloseTo(workPrice('relay', 1).ore!, 0);
    expect(worksAt().at(-1)).toMatchObject({ body: ORBIT, kind: 'relay', level: 0 });
    // One Rigger takes twice as long as two.
    run(240_400);
    expect(worksAt().at(-1)).toMatchObject({ level: 1, doneAt: null });
    expect(world.raise(ada, capital, ORBIT, 'relay')).toMatchObject({ ok: false, message: 'It is as large as it can be.' });
    for (const kind of ['sensors', 'drydock'] as const) {
      expect(world.raise(ada, capital, ORBIT, kind)).toEqual({ ok: true });
      run(240_400);
    }
    expect(world.raise(ada, capital, ORBIT, 'fortress')).toMatchObject({ ok: false, message: 'There is no room for another station there. Each level of its largest city makes room for one.' });
    expect(world.raise(ada, capital, ORBIT, 'shipyard')).toMatchObject({ ok: false, message: 'Your capital has a shipyard already.' });
    expect(world.raise(ada, middle, ORBIT, 'shipyard')).toMatchObject({ ok: false, message: 'A shipyard needs a city on the main world first.' });
    // A system without a city has no room at all.
    expect(world.raise(ada, middle, ORBIT, 'relay')).toMatchObject({ ok: false, code: 'no-work' });
  });

  it('adds to a shipyard what builds more kinds of ship, one for each level of its city past the first', () => {
    const { world, ada, inside, worksAt, run, clock } = stations([]);
    const main = detail(capital).bodies.findIndex((b) => b.main);
    const city = (level: number) => inside.changeWorks(capital, { works: worksAt().map((work) => (work.kind === 'city' && work.body === main ? { ...work, level } : work)) }, clock.now);
    city(1);
    expect(world.raise(ada, capital, ORBIT, 'armory')).toMatchObject({ ok: false, message: 'Its shipyard can have something added once the city on the main world is level 2.' });
    city(2);
    // The people of the city build it, half as fast again at level 2, and no Rigger goes.
    expect(world.raise(ada, capital, ORBIT, 'armory')).toEqual({ ok: true });
    expect(worksAt().at(-1)).toMatchObject({ kind: 'armory', site: { by: 'people' } });
    expect(world.build(ada, capital, 'lance')).toMatchObject({ ok: false, code: 'no-industry' });
    run(60_400);
    expect(world.build(ada, capital, 'lance')).toEqual({ ok: true });
    expect(world.raise(ada, capital, ORBIT, 'foundry')).toMatchObject({ ok: false, message: 'Its shipyard can have something else added once the city on the main world is level 3.' });
    city(3);
    expect(world.raise(ada, capital, ORBIT, 'foundry')).toEqual({ ok: true });
    run(60_400);
    expect(world.raise(ada, capital, ORBIT, 'workshop')).toMatchObject({ ok: false, message: 'That shipyard has all it can hold. Demolish something first.' });
    // Neither takes the room of a station.
    expect(world.raise(ada, capital, ORBIT, 'relay')).toEqual({ ok: true });
    // Knocked out, it builds nothing until it has mended, and the rest of the shipyard goes on.
    inside.changeWorks(capital, { works: worksAt().map((work) => (work.kind === 'armory' ? { ...work, hurt: true, mendsAt: clock.now + 5000 } : work)) }, clock.now);
    expect(world.build(ada, capital, 'lance')).toMatchObject({ ok: false, code: 'no-industry' });
    expect(world.build(ada, capital, 'bulwark')).toEqual({ ok: true });
    run(5400);
    expect(world.build(ada, capital, 'lance')).toEqual({ ok: true });
  });

  it('adds nothing where there is no shipyard, and keeps a shipyard that has something added', () => {
    const { world, ada } = stations([], outpost);
    expect(world.raise(ada, outpost, ORBIT, 'armory')).toMatchObject({ ok: false, message: 'That is added to a shipyard. Build one there first.' });
    const other = stations(['shipyard', 'armory'], outpost);
    expect(other.world.raze(other.ada, outpost, ORBIT, 'shipyard')).toMatchObject({ ok: false, message: 'Demolish what was added to it first.' });
    expect(other.world.raze(other.ada, outpost, ORBIT, 'armory')).toEqual({ ok: true });
    expect(other.world.raze(other.ada, outpost, ORBIT, 'shipyard')).toEqual({ ok: true });
  });

  it('keeps a city while its stations need it', () => {
    const { world, ada, worksAt } = stations(['relay']);
    const main = detail(capital).bodies.findIndex((b) => b.main);
    expect(world.raze(ada, capital, main, 'city')).toMatchObject({ ok: false, message: 'Its stations depend on that city. Demolish them first.' });
    expect(world.raze(ada, capital, ORBIT, 'relay')).toEqual({ ok: true });
    expect(world.raze(ada, capital, main, 'city')).toEqual({ ok: true });
    expect(worksAt()).toEqual([]);
  });

  it('builds one ship at a time at a shipyard, and the next only once that is done', () => {
    const { world, ada, builds, clock, run } = stations(['shipyard'], middle);
    const from = clock.now;
    for (let i = 0; i < 3; i++) expect(world.build(ada, middle)).toEqual({ ok: true });
    const long = builds()[0]!.doneAt - from;
    expect(builds().map((b) => b.startedAt - from)).toEqual([0, long, long * 2]);
    // Cancelling the one under way brings the others forward.
    expect(world.cancel(ada, builds()[0]!.id)).toEqual({ ok: true });
    expect(builds().map((b) => b.startedAt - from)).toEqual([0, long]);
    run(long + 400);
    expect(builds()).toHaveLength(1);
  });

  it('lets two that an older game had under way side by side both finish, and the rest wait for both', () => {
    const { world, ada, builds, clock, inside } = stations(['shipyard'], middle);
    const from = clock.now;
    for (let i = 0; i < 3; i++) expect(world.build(ada, middle)).toEqual({ ok: true });
    const long = builds()[0]!.doneAt - from;
    // As they were kept: two begun together, and a third to follow the first of them.
    const [first, second, third] = [...inside.builds.values()] as [Build, Build, Build];
    Object.assign(second, { startedAt: from, doneAt: from + long + 50 });
    Object.assign(third, { startedAt: from + long, doneAt: from + long * 2 });
    clock.now = first.doneAt;
    world.tick();
    expect(builds().map((b) => b.startedAt - from)).toEqual([0, long + 50]);
  });

  it('sends ships off from a relay in half the time, an ally\u2019s too, and freighters as well', () => {
    const time = (kinds: (StationKind | PartKind)[], who: 'ada' | 'ally' | 'other') => {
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
    const cost = (kinds: (StationKind | PartKind)[]) => {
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
    const sites = (kinds: (StationKind | PartKind)[]) => {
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
