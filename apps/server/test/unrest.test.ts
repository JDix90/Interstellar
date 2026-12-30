import { describe, expect, it } from 'vitest';
import {
  ALLY_TRUST,
  ORBIT,
  RAIDER_RETURN_MS,
  RISEN_HULL,
  RISING_MS,
  SCAN_MS,
  UNREST_BESIEGED,
  UNREST_EVERY_MS,
  UNREST_GROWS,
  UNREST_TAKEN,
  WORK_CALMS,
  populationOf,
  scanBerth,
  scanReach,
  worldPost,
  type Fit,
  type Unrest,
  type Work,
} from '@galaxy/shared';
import { MemoryStore, SqliteStore, type Store } from '../src/store.ts';
import { World } from '../src/world.ts';
import { capital, detail, galaxy, graph, line, middle, near, outpost, told } from './line.ts';

const plain = { level: 1, doneAt: null, hurt: false, mendsAt: null };
const placeOf = (id: string) => galaxy.systems.find((s) => s.id === id)!;
const main = (id: string) => detail(id).bodies.findIndex((body) => body.main);
/** A free system that is guarded, next to somewhere Ada holds. */
const free = [capital, middle, outpost].flatMap(near).find((id) => ![capital, middle, outpost].includes(id) && populationOf(placeOf(id)).wardens > 0)!;
const FLEET: Fit[] = ['lance', 'lance', 'lance', 'lance', 'lance', 'lance', 'bulwark', 'bulwark', 'tender', 'tender'];

interface Peek {
  connections: Map<string, number>;
  accounts: Map<string, { capital: string | null }>;
  setTrust(player: string, system: string, trust: number, t: number): void;
  wardensFell(system: string, left: number, by: string[], t: number): void;
  completeClaim(ship: unknown, t: number): void;
  fields: Map<string, { ships: Map<string, { hull: number; max: number; x: number; y: number }>; uprising: { worlds: { body: number; hull: number }[]; hands: number; up: number } | null }>;
}

/** Ada's line, and her fleet at a free system with no raiders about, whose wardens are down to one. `roll` decides everything there is to chance. */
function outside(roll: { now: number }, store: Store = new MemoryStore(), dangers = true) {
  const game = line(store, () => roll.now, false, dangers);
  const { inside, world, ada, place, clock, quiet } = game;
  const peek = inside as unknown as Peek;
  quiet(free);
  const fleet = FLEET.map((fit) => place(ada, free, fit));
  world.tick();
  const unrest = (system = free): Unrest | undefined => world.snapshot().unrest.find((one) => one.system === system);
  const holder = (system = free) => world.snapshot().holdings.find((one) => one.system === system)?.owner;
  /** Destroys what guards it. */
  const beat = () => {
    inside.setWardens(free, 0);
    peek.setTrust(ada, free, 0, clock.now);
    peek.wardensFell(free, 0, [ada], clock.now);
    world.tick();
  };
  return { ...game, peek, fleet, unrest, holder, beat };
}

describe('World: how a fight would go', () => {
  /** A system with so many wardens, enemies of Ada's, and so many of her ships there. */
  function facing(wardens: number, fits: readonly Fit[]) {
    const game = line(new MemoryStore(), () => 0.99, false, true);
    game.quiet(free);
    game.inside.setWardens(free, wardens);
    for (const fit of fits) game.place(game.ada, free, fit);
    game.world.attack(game.ada, free);
    const holder = () => game.world.snapshot().holdings.find((one) => one.system === free)?.owner;
    return { ...game, holder, left: () => game.ships(game.ada).filter((ship) => ship.at === free).length };
  }

  it('is told beforehand as it then turns out, and is nothing where there is nobody to fight', () => {
    const { world, ada, holder, left } = facing(2, FLEET);
    const odds = world.oddsAt(ada, free)!;
    expect(odds).toMatchObject({ wins: true, of: FLEET.length });
    expect(world.oddsAt(ada, capital)).toBeNull();
    expect(world.oddsAt('p_nobody', free)).toBeNull();
    expect(world.autofight(ada, free)).toEqual({ ok: true });
    expect(holder()).toBe(ada);
    expect(Math.abs(left() - odds.left)).toBeLessThanOrEqual(1);
    expect(world.oddsAt(ada, free)).toBeNull();
  });

  it('is a loss for a ship on its own against more than it can beat', () => {
    const { world, ada, holder } = facing(5, ['cutter']);
    expect(world.oddsAt(ada, free)).toMatchObject({ wins: false, of: 1 });
    expect(world.autofight(ada, free)).toEqual({ ok: true });
    expect(holder()).toBeUndefined();
  });
});

describe('World: worlds that rise', () => {
  it('rise about half the time a system is taken by force, and not at all for a first conquest or in a calm galaxy', () => {
    const calm = outside({ now: 0.6 });
    calm.beat();
    expect(calm.unrest()).toMatchObject({ level: UNREST_TAKEN, worlds: null });
    expect(calm.holder()).toBe(calm.ada);

    const quiet = outside({ now: 0.4 }, undefined, false);
    quiet.beat();
    expect(quiet.holder()).toBe(quiet.ada);
    expect(quiet.unrest()).toBeUndefined();

    const first = outside({ now: 0.4 });
    for (const system of [middle, outpost]) first.inside.holdings.delete(system);
    first.beat();
    expect(first.holder()).toBe(first.ada);
    expect(first.unrest()).toBeUndefined();

    const { beat, unrest, holder, news, ada, world, clock } = outside({ now: 0.4 });
    beat();
    expect(holder()).toBeUndefined();
    expect(unrest()!.worlds).toEqual([{ body: main(free), hull: RISEN_HULL, max: RISEN_HULL }]);
    expect(told(news, ada, /has risen against you\. Besiege it until it sues for peace\./)).toBe(true);
    expect(world.snapshot().ships.some((ship) => ship.at === free && ship.claim)).toBe(false);
    expect(clock.now).toBeGreaterThan(0);
  });

  it('send up ships a few at a time, and give in when besieged, which leaves what is built there out of action', () => {
    const { beat, unrest, holder, news, ada, world, inside, clock, run, until, peek, fleet } = outside({ now: 0.4 });
    inside.changeWorks(free, { works: [{ ...plain, level: 3, body: main(free), kind: 'city' }] }, clock.now);
    beat();
    world.view(ada, free);
    const field = () => peek.fields.get(free)!;
    for (const ship of field().ships.values()) ship.hull = ship.max = 1e6;
    const crew = field().uprising!.hands;
    expect(crew).toBeGreaterThanOrEqual(2);
    let most = 0;
    world.target(ada, free, `q${main(free)}`, fleet);
    const post = worldPost(detail(free), main(free));
    world.steer(ada, free, post.x + 12, post.y, fleet);
    until(() => {
      const up = field()?.uprising;
      if (up) most = Math.max(most, up.up);
      return holder() === ada;
    }, 200_000);
    expect(most).toBeGreaterThan(0);
    expect(told(news, ada, /sues for peace\. .+ is yours\./)).toBe(true);
    expect(world.snapshot().works.find((w) => w.system === free)!.works).toEqual([expect.objectContaining({ kind: 'city', level: 2, hurt: true })]);
    // It is all the more restless for it.
    run(400);
    expect(unrest()).toMatchObject({ level: UNREST_BESIEGED, worlds: null });
  });

  it('can be left to the ships there, and mend once nobody is about', () => {
    const { beat, unrest, holder, ada, world, inside, clock, run } = outside({ now: 0.4 });
    beat();
    expect(world.autofight(ada, free)).toEqual({ ok: true });
    const battle = world.snapshot().ships.filter((ship) => ship.owner === ada && ship.at === free);
    if (holder() === ada) expect(unrest()).toMatchObject({ level: UNREST_BESIEGED });
    else {
      for (const ship of battle) inside.destroy(inside.ships.get(ship.id)!);
      clock.now += RAIDER_RETURN_MS + 1;
      run(400);
      expect(unrest()!.worlds![0]!.hull).toBe(RISEN_HULL);
    }
  });

  it('are still at it after a restart', () => {
    const store = new SqliteStore(':memory:');
    const { beat, world, clock, unrest } = outside({ now: 0.4 }, store);
    beat();
    world.rest();
    const later = new World(galaxy, store, () => clock.now + 1000, () => 0.9, 1, false, false, true, false, true);
    expect(later.snapshot().unrest.find((one) => one.system === free)).toEqual(unrest());
    store.close();
  });

  it('may refuse to join, which costs nothing but their trust', () => {
    for (const [chance, refuses] of [[0.2, true], [0.3, false]] as const) {
      const { peek, world, ada, inside, clock, holder, unrest, credits, news } = outside({ now: chance });
      peek.setTrust(ada, free, ALLY_TRUST, clock.now);
      inside.setWardens(free, 2);
      inside.accounts.get(ada)!.credits = 2000;
      const had = credits();
      expect(world.invite(ada, free)).toEqual({ ok: true });
      expect(holder()).toBe(refuses ? undefined : ada);
      expect(unrest()?.worlds?.length ?? 0).toBe(Number(refuses));
      expect(told(news, ada, /^They refuse\. /)).toBe(refuses);
      if (refuses) expect(credits()).toBeCloseTo(had, 0);
      else expect(had - credits()).toBeGreaterThan(50);
      if (refuses) expect(world.invite(ada, free)).toMatchObject({ ok: false });
    }
  });
});

describe('World: unrest', () => {
  /** Ada with a system she has just taken by force, which gave in at once. */
  function taken(roll = { now: 0.9 }, store?: Store) {
    const game = outside(roll, store);
    game.beat();
    expect(game.unrest()).toEqual({ system: free, level: UNREST_TAKEN, risesAt: null, worlds: null });
    return { ...game, roll };
  }
  const city = (doneAt: number | null): Work => ({ ...plain, body: main(free), kind: 'city', level: doneAt === null ? 1 : 0, doneAt });

  it('grows while nothing is built, and is calmed by what is', () => {
    const { run, unrest, inside, clock, news, ada } = taken();
    run(UNREST_EVERY_MS * 2 + 400);
    expect(unrest()!.level).toBe(UNREST_TAKEN + UNREST_GROWS * 2);
    inside.changeWorks(free, { works: [city(clock.now + UNREST_EVERY_MS * 2)] }, clock.now);
    run(UNREST_EVERY_MS + 400);
    expect(unrest()!.level).toBe(UNREST_TAKEN + UNREST_GROWS * 2);
    run(UNREST_EVERY_MS);
    expect(unrest()!.level).toBeLessThanOrEqual(UNREST_TAKEN + UNREST_GROWS * 3 - WORK_CALMS);
    inside.changeWorks(free, { works: [city(clock.now + 1000)] }, clock.now);
    run(2000);
    expect(unrest()).toBeUndefined();
    expect(told(news, ada, /have settled down/)).toBe(true);
  });

  it('gives warning, then breaks away, and has to be besieged again', () => {
    const { run, unrest, holder, news, ada, roll } = taken();
    roll.now = 0;
    run(UNREST_EVERY_MS + 400);
    expect(unrest()!.risesAt).not.toBeNull();
    expect(told(news, ada, /is about to rise against you\. Finish building something there to stop it\./)).toBe(true);
    expect(holder()).toBe(ada);
    run(RISING_MS + 400);
    expect(holder()).toBeUndefined();
    expect(unrest()!.worlds).toHaveLength(1);
  });

  it('is put off by something finished in time', () => {
    const { run, unrest, holder, ada, roll, inside, clock } = taken();
    roll.now = 0;
    run(UNREST_EVERY_MS + 400);
    roll.now = 0.99;
    inside.changeWorks(free, { works: [city(clock.now + 5000)] }, clock.now);
    run(RISING_MS + 400);
    expect(holder()).toBe(ada);
    expect(unrest()?.risesAt ?? null).toBeNull();
  });

  it('waits while its holder is away, and never comes to a capital', () => {
    const { run, unrest, holder, ada, roll, world, inside } = taken();
    roll.now = 0;
    world.leave(ada);
    run(UNREST_EVERY_MS * 3);
    expect(unrest()!.level).toBe(UNREST_TAKEN);
    (inside as unknown as Peek).connections.set(ada, 1);
    inside.accounts.get(ada)!.credits = 5000;
    expect(world.setCapital(ada, free)).toEqual({ ok: true });
    expect(unrest()).toBeUndefined();
    run(UNREST_EVERY_MS * 3);
    expect(holder()).toBe(ada);
  });

  it('is kept over a restart', () => {
    const store = new SqliteStore(':memory:');
    const { world, unrest, clock } = taken(undefined, store);
    world.rest();
    const later = new World(galaxy, store, () => clock.now + 1000, () => 0.9, 1, false, false, true, false, true);
    expect(later.snapshot().unrest.find((one) => one.system === free)).toEqual(unrest());
    store.close();
  });
});

describe('World: shipyards', () => {
  it('are needed to build ships anywhere but at a capital, and take no room', () => {
    const { world, inside, ada, clock } = line();
    Object.assign(inside.accounts.get(ada)!, { credits: 4000, stock: { ore: 900, fuel: 900, food: 900 } });
    expect(world.build(ada, capital)).toEqual({ ok: true });
    expect(world.build(ada, middle)).toMatchObject({ ok: false, message: 'Ships are built at a shipyard, which needs a city on the main world. Build that there first.' });
    expect(world.raise(ada, middle, ORBIT, 'shipyard')).toMatchObject({ ok: false });
    inside.changeWorks(middle, { works: [{ ...plain, body: main(middle), kind: 'city' }, { ...plain, body: ORBIT, kind: 'relay' }] }, clock.now);
    expect(world.build(ada, middle)).toMatchObject({ ok: false, message: 'Ships are built at a shipyard. Build one in orbit there first.' });
    // The relay has taken all the room there is.
    expect(world.raise(ada, middle, ORBIT, 'shipyard')).toEqual({ ok: true });
    clock.now += 200_000;
    world.tick();
    expect(world.build(ada, middle)).toEqual({ ok: true });
    expect(world.raze(ada, middle, main(middle), 'city')).toMatchObject({ ok: false });
  });

  it('come with a capital and go with it', () => {
    const { world, inside, ada } = line();
    Object.assign(inside.accounts.get(ada)!, { credits: 4000 });
    expect(world.setCapital(ada, middle)).toEqual({ ok: true });
    expect(world.build(ada, middle)).toEqual({ ok: true });
    expect(world.build(ada, capital)).toMatchObject({ ok: false, code: 'no-work' });
  });
});

describe('World: scans', () => {
  it('need the Cutter near the world, and send it there if it is not', () => {
    const { world, inside, ada, run, until, guard, clock } = line();
    inside.surveys.clear();
    world.view(ada, capital);
    run(400);
    const { fields } = inside as unknown as Peek;
    const cutter = () => fields.get(capital)!.ships.get(guard)!;
    const { bodies } = detail(capital);
    const far = bodies.map((_, i) => i).sort((a, b) => Math.hypot(...Object.values(worldPost(detail(capital), b))) - Math.hypot(...Object.values(worldPost(detail(capital), a))))[0]!;
    const post = worldPost(detail(capital), far);
    const off = () => Math.hypot(cutter().x - post.x, cutter().y - post.y);
    expect(off()).toBeGreaterThan(scanReach(bodies[far]!));
    const scans: { bodies: number[]; scanning: { body: number; doneAt: number | null } | null }[] = [];
    world.onScans = (_player, state) => scans.push(state);
    expect(world.scan(ada, capital, far)).toEqual({ ok: true });
    expect(scans.at(-1)!.scanning).toEqual({ body: far, doneAt: null });
    until(() => scans.at(-1)!.scanning?.doneAt != null, 120_000);
    expect(off()).toBeLessThanOrEqual(scanReach(bodies[far]!));
    expect(scans.at(-1)!.scanning!.doneAt! - clock.now).toBe(SCAN_MS);
    run(SCAN_MS + 400);
    expect(scans.at(-1)).toMatchObject({ bodies: [far], scanning: null });
    expect(off()).toBeCloseTo(scanBerth(bodies[far]!), -1);
  });

  it('are broken off when the Cutter is sent somewhere else, or flies off', () => {
    const { world, inside, ada, run, until, news } = line();
    inside.surveys.clear();
    world.view(ada, capital);
    run(400);
    expect((inside as unknown as Peek).fields.has(capital)).toBe(true);
    let last: { scanning: unknown } = { scanning: null };
    world.onScans = (_player, state) => (last = state);
    const far = main(capital) === 0 ? 1 : 0;
    world.scan(ada, capital, far);
    expect(last.scanning).not.toBeNull();
    world.steer(ada, capital, 0, 30);
    run(200);
    expect(last.scanning).toBeNull();
    world.scan(ada, capital, main(capital));
    until(() => (last.scanning as { doneAt: number | null } | null)?.doneAt != null, 60_000);
    world.steer(ada, capital, -120, 120);
    until(() => last.scanning === null, SCAN_MS);
    expect(told(news, ada, /was broken off: the Cutter flew too far from the world\./)).toBe(true);
  });
});

it('has a system to try all this at', () => expect(graph.ids).toContain(free));
