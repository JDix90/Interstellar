import { describe, expect, it } from 'vitest';
import {
  RICH_YIELD,
  SCAN_MS,
  WORK_YIELDS,
  YIELD,
  cacheOn,
  findOn,
  isStronghold,
  stockAt,
  workKindsAt,
  type Scans,
  type Stock,
  type Work,
  type WorldFind,
} from '@galaxy/shared';
import { capital, detail, galaxy, line, middle, outpost, told } from './line.ts';

const main = (id: string) => detail(id).bodies.findIndex((body) => body.main);

describe('Scans of all the worlds of a system', () => {
  it('go on from one world to the next, until nothing is left but the main one, which needs none', () => {
    const { world, inside, ada, run, until, guard, news } = line();
    inside.surveys.clear();
    world.view(ada, capital);
    run(400);
    let last: Scans = { system: capital, bodies: [], scanning: null };
    world.onScans = (_player, state) => (last = state);
    const others = detail(capital).bodies.map((_, i) => i).filter((i) => i !== main(capital));
    expect(others.length).toBeGreaterThan(1);
    expect(world.survey(ada, capital)).toEqual({ ok: true });
    expect(last.scanning).toMatchObject({ on: true });
    until(() => last.bodies.length === 1, 120_000);
    // The same Cutter is on its way to the next already.
    expect(last.scanning).toMatchObject({ on: true });
    until(() => last.scanning === null, 400_000);
    expect(last.bodies).toEqual(others);
    expect(told(news, ada, /broken off/)).toBe(false);
    expect(world.survey(ada, capital)).toMatchObject({ ok: false, code: 'no-world' });
    // Any order of its own ends it, wherever it has got to.
    inside.surveys.clear();
    world.survey(ada, capital);
    if ((last.scanning as Scans['scanning'])?.doneAt !== null) until(() => last.bodies.length === 1 && last.scanning?.doneAt === null, 60_000);
    world.steer(ada, capital, 0, 30, [guard]);
    run(200);
    expect(last.scanning).toBeNull();
  });

  it('go on with nobody there to see it, and in a system that builds by itself begin so', () => {
    const { world, inside, ada, clock, run, place } = line();
    inside.surveys.clear();
    // She looks in, sends it off and turns away. Another ship out there keeps the place going.
    world.view(ada, capital);
    run(400);
    const other = place(ada, capital);
    run(200);
    world.steer(ada, capital, 150, 0, [other]);
    world.survey(ada, capital);
    world.view(ada, null);
    run(120_000);
    expect(inside.surveys.get(`${ada}|${capital}`)).toHaveLength(detail(capital).bodies.length - 1);
    // One with a role sees to its own, once there is a Cutter to do it.
    Object.assign(inside.accounts.get(ada)!, { credits: 4000, stock: { ore: 900, fuel: 900, food: 900 }, asOf: clock.now });
    expect(world.setRole(ada, middle, 'mining')).toEqual({ ok: true });
    run(5000);
    expect(inside.surveys.has(`${ada}|${middle}`)).toBe(false);
    place(ada, middle);
    run(60_000);
    expect(inside.surveys.get(`${ada}|${middle}`)).toHaveLength(detail(middle).bodies.length - 1);
  });

  /** Gives Ada a system with something of a kind to be found on one of its worlds, and a Cutter there. */
  const somewhere = (find: WorldFind) => {
    const game = line();
    const { world, inside, ada, give, place, run, quiet } = game;
    const at = galaxy.systems.find((s) => !inside.holdings.has(s.id) && !isStronghold(galaxy.seed, s) && detail(s.id).bodies.some((_, i) => findOn(galaxy.seed, s, i) === find))!;
    const body = detail(at.id).bodies.findIndex((_, i) => findOn(galaxy.seed, at, i) === find);
    give(ada, at.id);
    quiet(at.id);
    place(ada, at.id);
    run(400);
    return { ...game, at: at.id, body, world, inside, ada, run };
  };

  it('turn up what somebody hid, for whoever comes first', () => {
    const { world, inside, ada, at, body, run, news, credits, place } = somewhere('cache');
    const { credits: worth, resource, amount } = cacheOn(galaxy.seed, galaxy.systems.find(({ id }) => id === at)!, body);
    const [had, stock] = [credits(), stockAt(world.snapshot().players.find(({ id }) => id === ada)!, 0)[resource]];
    world.scan(ada, at, body);
    run(SCAN_MS + 400);
    expect(credits() - had).toBeGreaterThanOrEqual(worth);
    expect(credits() - had).toBeLessThan(worth + 40);
    expect(inside.accounts.get(ada)!.stock[resource]).toBeGreaterThan(stock + amount - 20);
    expect(told(news, ada, new RegExp(`hid a cache on .+: ${worth} credits and ${amount} ${resource}`))).toBe(true);
    const bob = world.join(undefined, 'Bob').playerId;
    place(bob, at);
    world.ally(ada, bob);
    world.ally(bob, ada);
    world.scan(bob, at, body);
    run(SCAN_MS + 400);
    expect(inside.surveys.get(`${bob}|${at}`)).toEqual([body]);
    expect(told(news, bob, /cache/)).toBe(false);
  });

  it('wake whoever is hiding there, if there is somebody to see to them who is no beginner', () => {
    const { world, inside, ada, at, body, run, news, until } = somewhere('hideout');
    world.view(ada, at);
    run(400);
    const raiders = () => (inside as unknown as { raidersAt(system: string): number }).raidersAt(at);
    const before = raiders();
    world.survey(ada, at);
    until(() => inside.surveys.get(`${ada}|${at}`)?.includes(body) ?? false, 300_000);
    run(400);
    const came = raiders() - before;
    expect(came).toBeGreaterThanOrEqual(2);
    expect(came).toBeLessThanOrEqual(4);
    expect(told(news, ada, new RegExp(`Raiders were hiding on .+: ${came} ships`))).toBe(true);
    // It has more to do now than to look at worlds.
    expect(world.scansOf(ada).find(({ system }) => system === at)!.scanning).toBeNull();

    const calm = somewhere('hideout');
    for (const system of [middle, outpost]) calm.inside.holdings.delete(system);
    calm.world.view(calm.ada, calm.at);
    calm.run(400);
    const were = (calm.inside as unknown as { raidersAt(system: string): number }).raidersAt(calm.at);
    calm.world.scan(calm.ada, calm.at, calm.body);
    calm.until(() => calm.inside.surveys.get(`${calm.ada}|${calm.at}`)?.includes(calm.body) ?? false, 300_000);
    calm.run(400);
    expect((calm.inside as unknown as { raidersAt(system: string): number }).raidersAt(calm.at)).toBe(were);
  });

  it('find ground on which twice as much is made', () => {
    const { world, inside, ada, at, body, run, news, clock } = somewhere('rich');
    const kind = workKindsAt(galaxy.seed, galaxy.systems.find(({ id }) => id === at)!, body).find((other) => WORK_YIELDS[other] !== null)!;
    world.scan(ada, at, body);
    run(SCAN_MS + 400);
    expect(told(news, ada, /is rich in .+ Whatever is made there is doubled\./)).toBe(true);
    const work: Work = { body, kind, level: 1, doneAt: null, hurt: false, mendsAt: null };
    inside.changeWorks(at, { works: [work] }, clock.now);
    run(200);
    const made = (inside as unknown as { yieldsAt(owner: string, system: string): Stock }).yieldsAt(ada, at);
    expect(made[WORK_YIELDS[kind]!]).toBeCloseTo(YIELD * RICH_YIELD);
  });
});
