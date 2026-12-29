import { describe, expect, it } from 'vitest';
import { runningCost, empireUpkeep, MOST_TO_RUN, BASE_FLEET, DEPOT_HULL, FIT_STOCK, Field, HAVEN_RADIUS, GROUND_KINDS, MAX_GUARDS, MOST_FLEET, RESOURCES, STOCK_CAP, YIELD, beltIndex, cityGuards, cityPays, depotId, depotPost, fleetLimit, generateGalaxy, isDepot, isPost, localWorkers, mostLevels, noStock, populationOf, priceText, readDepot, resourcesAt, roomAt, shortOf, stockAt, stockRefund, systemDetail, workKindsAt, workMs, workPrice, workersOf, workersUsed, yieldsOf, type Work, type WorkKind } from '../src/index.ts';

const galaxy = generateGalaxy(20261223, 300);
const work = (body: number, kind: WorkKind, level: number, more: Partial<Work> = {}): Work => ({ body, kind, level, doneAt: null, hurt: false, mendsAt: null, ...more });
const few = populationOf({ tier: 4 });

describe('what can be built where', () => {
  it('goes by the kind of world, and there is a use for some world in every system', () => {
    for (const system of galaxy.systems) {
      const detail = systemDetail(galaxy.seed, system);
      detail.bodies.forEach((body, i) => {
        const kinds = workKindsAt(galaxy.seed, system, i);
        if (body.main) expect(kinds).toContain('city');
        if (body.kind === 'gas') expect(kinds).toContain('skimmer');
        if (body.kind !== 'gas') expect(kinds).not.toContain('skimmer');
        if (body.kind === 'ocean') expect(kinds).not.toContain('mine');
        expect(roomAt(detail, i)).toBeGreaterThanOrEqual(1);
        expect(roomAt(detail, i)).toBeLessThanOrEqual(3);
      });
      const belt = beltIndex(detail);
      if (belt !== null) expect(workKindsAt(galaxy.seed, system, belt)).toEqual(['mine']);
      expect(workKindsAt(galaxy.seed, system, detail.bodies.length + 1)).toEqual([]);
      expect(resourcesAt(galaxy.seed, system)).toContain('ore');
    }
  });

  it('leaves only some systems with everything, so there is a reason to hold several', () => {
    const all = galaxy.systems.filter((system) => resourcesAt(galaxy.seed, system).length === 3).length;
    expect(all).toBeGreaterThan(galaxy.systems.length * 0.08);
    expect(all).toBeLessThan(galaxy.systems.length * 0.5);
  });
});

describe('prices', () => {
  it('rise with each level, and the first of all but a city takes credits alone', () => {
    for (const kind of GROUND_KINDS) {
      for (let level = 2; level <= mostLevels(kind); level++) {
        expect(workPrice(kind, level).credits).toBeGreaterThan(workPrice(kind, level - 1).credits);
        expect(workMs(level)).toBeGreaterThan(workMs(level - 1));
      }
      if (kind !== 'city') expect(shortOf(workPrice(kind, 1), 60, noStock())).toEqual([]);
    }
    // Whoever has lost everything can always build a cutter.
    expect(FIT_STOCK.cutter).toEqual({});
  });

  it('are told with what is missing', () => {
    expect(priceText({ credits: 80, food: 5, ore: 20 })).toBe('80 credits, 20 ore, 5 food');
    expect(shortOf({ credits: 80, ore: 20, fuel: 5 }, 70.5, { ore: 7.5, fuel: 5, food: 0 })).toEqual(['10 credits', '13 ore']);
    expect(stockRefund({ ore: 10, fuel: 15 })).toEqual({ ore: 7, fuel: 11 });
  });
});

describe('what is built', () => {
  it('needs workers, and goes slower by as much as they are too few', () => {
    expect(workersOf(few, [work(0, 'city', 2)])).toBe(localWorkers(few) + 4);
    expect(workersUsed([work(0, 'city', 2), work(1, 'mine', 2), work(1, 'farm', 1, { doneAt: 5 })])).toBe(4);
    const full = yieldsOf(few, [work(0, 'city', 3), work(1, 'mine', 2), work(2, 'skimmer', 3)]);
    expect(full).toEqual({ ore: 2 * YIELD, fuel: expect.closeTo(3 * YIELD), food: 0 });
    // The city out of action, only the people who were there first are left to work.
    const short = yieldsOf(few, [work(0, 'city', 3, { hurt: true }), work(1, 'mine', 2), work(2, 'skimmer', 3)]);
    expect(short.ore).toBeCloseTo((2 * YIELD * localWorkers(few)) / 5);
    expect(yieldsOf(few, [work(1, 'mine', 2, { hurt: true })])).toEqual(noStock());
  });

  it('costs more to run the more systems there are, but never more than a small city pays and its people do', () => {
    expect([0, 4, 5, 6, 12, 13, 20].map(runningCost)).toEqual([0, 0, 1, 3, 36, 44, 100]);
    for (let n = 0; n < 200; n++) expect(runningCost(n + 1) - runningCost(n)).toBeLessThanOrEqual(MOST_TO_RUN);
    expect(empireUpkeep(12)).toEqual({ credits: 36 / 60, ore: 0, fuel: 0, food: 0 });
    // What the fewest people there are pay, and a small city among them, is more than that.
    expect((cityPays([work(0, 'city', 1)]) + 0.0625) * 60).toBeGreaterThan(MOST_TO_RUN);
  });

  it('gives nothing while it is out of action', () => {
    const cities = [work(0, 'city', 3), work(1, 'city', 2, { hurt: true })];
    expect([cityPays(cities), cityGuards(cities)]).toEqual([0.3, 2]);
    expect(cityGuards([0, 1, 2, 3].map((body) => work(body, 'city', 3)))).toBe(MAX_GUARDS);
    expect([fleetLimit(0), fleetLimit(3), fleetLimit(99)]).toEqual([BASE_FLEET, BASE_FLEET + 3, MOST_FLEET]);
  });

  it('fills the stores, up to what they hold, and never takes away what is over', () => {
    const at = (ore: number, now: number) => stockAt({ stock: { ore, fuel: 0, food: 0 }, output: { ore: 0.5, fuel: 0, food: 0 }, asOf: 1000 }, now).ore;
    expect([at(10, 1000), at(10, 11_000), at(10, 1e9), at(STOCK_CAP + 50, 1e9), at(10, 0)]).toEqual([10, 15, STOCK_CAP, STOCK_CAP + 50, 10]);
  });
});

describe('depots', () => {
  it('stand at a place of their own inside the haven, by a name that says what they belong to', () => {
    for (const system of galaxy.systems.slice(0, 60)) {
      const count = systemDetail(galaxy.seed, system).bodies.length + 1;
      const all = Array.from({ length: count }, (_, i) => workKindsAt(galaxy.seed, system, i).map((kind) => ({ body: i, kind }))).flat();
      const posts = all.map((one) => depotPost(galaxy.seed, system.id, one));
      posts.forEach((post, i) => {
        expect(Math.hypot(post.x, post.y)).toBeLessThan(HAVEN_RADIUS);
        for (const other of posts.slice(i + 1)) expect(Math.hypot(post.x - other.x, post.y - other.y)).toBeGreaterThan(4);
        const id = depotId(all[i]!);
        expect([isDepot(id), isPost(id), readDepot(id)]).toEqual([true, true, all[i]]);
      });
    }
    expect([isDepot('b1'), isPost('s_12'), readDepot('p1-palace'), RESOURCES.length]).toEqual([false, false, null, 3]);
  });

  it('are left alone until their holder\'s enemy names one, and do not fire back', () => {
    const field = new Field([], 0);
    field.supply('ada', [{ id: 'p1-mine', x: 20, y: 0 }, { id: 'p2-farm', x: -20, y: 0 }]);
    field.add('raider', 'bob', 100, 0);
    field.steer('bob', 16, 0);
    const enemies = (a: string, b: string) => a !== b;
    const hull = (id: string) => field.frame().find((unit) => unit.id === id)?.hull;
    let t = 0;
    const lost: unknown[] = [];
    const step = (ms: number) => {
      for (const end = t + ms; t < end; ) lost.push(...field.step((t += 100), enemies).lostDepots);
    };
    step(15_000);
    expect(hull('p1-mine')).toBe(DEPOT_HULL);
    expect(field.pursue('bob', 'p1-mine')).toBe(true);
    step(60_000);
    expect(lost).toEqual([{ id: 'p1-mine', by: 'bob' }]);
    expect([hull('p1-mine'), hull('p2-farm'), hull('raider')]).toEqual([undefined, DEPOT_HULL, 100]);
    // Its own holder's ships do nothing to it.
    field.supply('ada', [{ id: 'p2-farm', x: -20, y: 0 }]);
    expect(field.frame().filter((unit) => isDepot(unit.id))).toHaveLength(1);
  });
});
