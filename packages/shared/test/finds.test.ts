import { describe, expect, it } from 'vitest';
import {
  ORBIT, RICH_YIELD, WORK_YIELDS, YIELD, beltIndex, cacheOn, findOn, generateGalaxy, hiding, isKnown, isRich, nextForRole, parseClientMessage, populationOf, richAt, rolesAt, systemDetail, unscanned, workKindsAt, yieldsOf,
  type Work, type WorkKind, type WorldFind,
} from '../src/index.ts';

const galaxy = generateGalaxy(20261223);
const work = (body: number, kind: WorkKind, level = 1): Work => ({ body, kind, level, doneAt: null, hurt: false, mendsAt: null });
const worlds = galaxy.systems.flatMap((system) => systemDetail(galaxy.seed, system).bodies.map((body, index) => ({ system, body, index, find: findOn(galaxy.seed, system, index) })));

describe('what a scan turns up', () => {
  it('is on four worlds in ten, never the main one, and always the same', () => {
    const others = worlds.filter(({ body }) => !body.main);
    const share = (find: WorldFind) => others.filter((world) => world.find === find).length / others.length;
    expect(share('rich')).toBeGreaterThan(0.15);
    expect(share('rich')).toBeLessThan(0.22);
    expect(share('cache')).toBeCloseTo(0.12, 1);
    expect(share('hideout')).toBeCloseTo(0.1, 1);
    expect(worlds.filter(({ body, find }) => body.main && find !== null)).toEqual([]);
    const again = generateGalaxy(20261223);
    for (const [i, system] of again.systems.entries()) expect(richAt(again.seed, system)).toEqual(richAt(galaxy.seed, galaxy.systems[i]!));
    expect(findOn(galaxy.seed, galaxy.systems[0]!, 99)).toBeNull();
    expect(findOn(galaxy.seed, galaxy.systems[0]!, ORBIT)).toBeNull();
  });

  it('is rich ground only where something can be made of it, and then twice as much', () => {
    const rich = worlds.filter(({ find }) => find === 'rich');
    for (const { system, index } of rich) expect(workKindsAt(galaxy.seed, system, index).some((kind) => WORK_YIELDS[kind] !== null)).toBe(true);
    const { system, index } = rich[0]!;
    const kind = workKindsAt(galaxy.seed, system, index).find((other) => WORK_YIELDS[other] !== null)!;
    const made = (at: number) => yieldsOf(populationOf({ tier: 4 }), [work(at, kind)], () => 1, richAt(galaxy.seed, system))[WORK_YIELDS[kind]!];
    expect(made(index)).toBeCloseTo(YIELD * RICH_YIELD);
    expect(made(ORBIT)).toBeCloseTo(YIELD);
  });

  it('is a cache worth stopping for, or more raiders the further out it is', () => {
    for (const { system, index } of worlds.filter(({ find }) => find === 'cache')) {
      const { credits, amount } = cacheOn(galaxy.seed, system, index);
      expect(credits).toBeGreaterThanOrEqual(50);
      expect(credits).toBeLessThanOrEqual(110);
      expect(amount).toBeGreaterThanOrEqual(40);
      expect(amount).toBeLessThanOrEqual(100);
    }
    expect([0, 1, 2, 3].map(hiding)).toEqual([2, 3, 4, 4]);
  });
});

describe('worlds nobody has scanned', () => {
  it('are all but the main one, and neither orbit nor the belt', () => {
    const belted = galaxy.systems.find((system) => beltIndex(systemDetail(galaxy.seed, system)) !== null)!;
    const detail = systemDetail(galaxy.seed, belted);
    const main = detail.bodies.findIndex((body) => body.main);
    const others = detail.bodies.map((_, i) => i).filter((i) => i !== main);
    expect(unscanned(detail)).toEqual(others);
    expect(unscanned(detail, others.slice(1))).toEqual(others.slice(0, 1));
    expect([main, ORBIT, beltIndex(detail)!].every((index) => isKnown(detail, index))).toBe(true);
    expect(isKnown(detail, others[0]!)).toBe(false);
    expect(isKnown(detail, others[0]!, others)).toBe(true);
  });

  it('are left alone by systems that build by themselves, which take rich ground first', () => {
    let first = 0;
    for (const system of galaxy.systems) {
      const detail = systemDetail(galaxy.seed, system);
      const all = detail.bodies.map((_, i) => i);
      for (const role of rolesAt(galaxy.seed, system)) {
        const blind = nextForRole(galaxy.seed, system, populationOf(system), [], role);
        if (blind) expect(isKnown(detail, blind.body)).toBe(true);
        const next = nextForRole(galaxy.seed, system, populationOf(system), [], role, all);
        if (!next || next.kind === 'city' || !richAt(galaxy.seed, system).some((body) => workKindsAt(galaxy.seed, system, body).includes(next.kind))) continue;
        expect(isRich(galaxy.seed, system, next.body)).toBe(true);
        first++;
      }
    }
    expect(first).toBeGreaterThan(50);
  });

  it('are asked for all at once by naming the system', () => {
    expect(parseClientMessage(JSON.stringify({ type: 'survey', at: 'alpha' }))).toEqual({ type: 'survey', at: 'alpha' });
    expect(parseClientMessage(JSON.stringify({ type: 'survey', at: 7 }))).toBeNull();
  });
});
