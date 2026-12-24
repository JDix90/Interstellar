import { describe, expect, it } from 'vitest';
import {
  GRID,
  generateGalaxy,
  gridLabel,
  gridToWorld,
  parseGridLabel,
  HOP_HOURS,
  SPEED,
  buildRouteGraph,
  findRoute,
  supplyTree,
  travelHoursFrom,
  pointInPolygon,
  regionAt,
  searchSystems,
  systemDetail,
  validateGalaxy,
  worldToGrid,
  type Lane,
  type RouteGraph,
  type StarSystem,
} from '../src/index.ts';

describe('generateGalaxy', () => {
  const galaxy = generateGalaxy(42);

  it('is deterministic for a seed', () => {
    expect(generateGalaxy(42)).toEqual(galaxy);
    expect(generateGalaxy(43).systems[0]!.name).not.toBe(galaxy.systems[0]!.name);
  });

  it('produces the requested number of valid systems', () => {
    expect(galaxy.systems).toHaveLength(800);
    expect(() => validateGalaxy(JSON.parse(JSON.stringify(galaxy)))).not.toThrow();
  });

  it('gives every system a unique id and name', () => {
    expect(new Set(galaxy.systems.map((s) => s.id)).size).toBe(800);
    expect(new Set(galaxy.systems.map((s) => s.name)).size).toBe(800);
  });

  it('fills the prominent tiers and keeps tier 1 spread out', () => {
    const byTier = (t: number) => galaxy.systems.filter((s) => s.tier === t);
    expect(byTier(1)).toHaveLength(30);
    expect(byTier(2)).toHaveLength(65);
    expect(byTier(3)).toHaveLength(65);
    const top = byTier(1);
    for (const a of top) {
      for (const b of top) {
        if (a !== b) expect(Math.hypot(a.gx - b.gx, a.gy - b.gy)).toBeGreaterThanOrEqual(1.99);
      }
    }
  });
});

describe('validateGalaxy', () => {
  it('rejects duplicate ids and unknown regions', () => {
    const galaxy = generateGalaxy(1, 20);
    const dupe = structuredClone(galaxy);
    dupe.systems[1]!.id = dupe.systems[0]!.id;
    expect(() => validateGalaxy(dupe)).toThrow(/duplicate/);
    const lost = structuredClone(galaxy);
    lost.systems[0]!.region = 'ZZ';
    expect(() => validateGalaxy(lost)).toThrow(/unknown region/);
  });
});

describe('grid', () => {
  it('labels and parses squares', () => {
    expect(gridLabel(0.2, 0.9)).toBe('A-1');
    expect(gridLabel(10.5, 11.5)).toBe('K-12');
    expect(parseGridLabel('K-12')).toEqual({ col: 10, row: 11 });
    expect(parseGridLabel('k12')).toEqual({ col: 10, row: 11 });
    expect(parseGridLabel('Z-1')).toBeNull();
    expect(parseGridLabel('K-25')).toBeNull();
    expect(parseGridLabel('Kora')).toBeNull();
  });

  it('round-trips world coordinates', () => {
    const { x, z } = gridToWorld(3.25, 20.5);
    expect(worldToGrid(x, z)).toEqual({ gx: 3.25, gy: 20.5 });
    expect(gridToWorld(GRID.cols / 2, GRID.rows / 2)).toEqual({ x: 0, z: 0 });
  });
});

describe('searchSystems', () => {
  const sys = (name: string, tier: 1 | 2 | 3 | 4, gx = 1.5, gy = 1.5, aliases?: string[]): StarSystem => ({
    id: name.toLowerCase(),
    name,
    gx,
    gy,
    h: 0,
    region: 'ME',
    tier,
    sector: 'Test Sector',
    aliases,
  });
  const systems = [
    sys('Varn', 4),
    sys('Varnost', 1),
    sys('Old Varn', 2),
    sys('Kelvarn', 3),
    sys('Tesh', 2, 10.5, 11.5, ['Varnhold']),
    sys('Quil', 4, 10.1, 11.9),
  ];

  it('ranks exact, prefix, word and substring matches in that order', () => {
    expect(searchSystems(systems, 'varn').map((s) => s.name)).toEqual([
      'Varn',
      'Varnost',
      'Tesh',
      'Old Varn',
      'Kelvarn',
    ]);
  });

  it('finds systems by grid square, most prominent first', () => {
    expect(searchSystems(systems, 'K-12').map((s) => s.name)).toEqual(['Tesh', 'Quil']);
  });

  it('returns nothing for an empty query and respects the limit', () => {
    expect(searchSystems(systems, '  ')).toEqual([]);
    expect(searchSystems(systems, 'a', 2)).toHaveLength(2);
  });
});

describe('regions', () => {
  it('tests points against a polygon', () => {
    const square: [number, number][] = [[0, 0], [4, 0], [4, 4], [0, 4]];
    expect(pointInPolygon(2, 2, square)).toBe(true);
    expect(pointInPolygon(5, 2, square)).toBe(false);
    expect(pointInPolygon(2, -1, square)).toBe(false);
  });

  it('agrees with the region stored on every generated system', () => {
    const galaxy = generateGalaxy(42);
    for (const system of galaxy.systems) {
      expect(regionAt(galaxy.regions, system.gx, system.gy)?.id).toBe(system.region);
    }
    expect(regionAt(galaxy.regions, GRID.cols / 2, GRID.rows / 2)?.id).toBe(galaxy.regions[0]!.id);
    expect(new Set(galaxy.systems.map((s) => s.region)).size).toBe(galaxy.regions.length);
  });
});

describe('lanes', () => {
  const galaxy = generateGalaxy(42);

  it('generates five major routes and a web of minor lanes', () => {
    const majors = galaxy.lanes.filter((l) => l.kind === 'major');
    const minors = galaxy.lanes.filter((l) => l.kind === 'minor');
    expect(majors).toHaveLength(5);
    for (const lane of majors) expect(lane.via.length).toBeGreaterThanOrEqual(4);
    expect(minors.length).toBeGreaterThan(50);
    expect(new Set(majors.map((l) => l.name)).size).toBe(5);
  });

  it('closes the ring route and starts the arm routes at one hub', () => {
    const majors = galaxy.lanes.filter((l) => l.kind === 'major');
    const ring = majors[4]!;
    expect(ring.via[0]).toBe(ring.via[ring.via.length - 1]);
    expect(new Set(majors.slice(0, 4).map((l) => l.via[0])).size).toBe(1);
  });
});

describe('findRoute', () => {
  const sys = (id: string, gx: number, gy: number): StarSystem => ({
    id,
    name: id.toUpperCase(),
    gx,
    gy,
    h: 0,
    region: 'ME',
    tier: 2,
    sector: 'Test Sector',
  });
  const lane = (id: string, kind: Lane['kind'], via: string[]): Lane => ({ id, name: `Lane ${id}`, kind, color: '#ffffff', via });

  it('follows a lane, then jumps through open space, and merges hops into legs', () => {
    const graph = buildRouteGraph({
      systems: [sys('a', 2, 2), sys('b', 4, 2), sys('c', 6, 2), sys('d', 6, 3)],
      lanes: [lane('m1', 'major', ['a', 'b', 'c'])],
    });
    const route = findRoute(graph, 'a', 'd')!;
    expect(route.path).toEqual(['a', 'b', 'c', 'd']);
    expect(route.jumps).toBe(3);
    expect(route.legs.map((l) => [l.kind, l.laneId, l.path])).toEqual([
      ['major', 'm1', ['a', 'b', 'c']],
      ['open', null, ['c', 'd']],
    ]);
    expect(route.distance).toBeCloseTo(5);
    expect(route.hours).toBeCloseTo(4 / SPEED.major + 2 * HOP_HOURS.major + 1 / SPEED.open + HOP_HOURS.open);
    expect(findRoute(graph, 'd', 'a')!.hours).toBeCloseTo(route.hours);
  });

  it('prefers a longer lane over a shorter open-space jump', () => {
    const graph = buildRouteGraph({
      systems: [sys('a', 2, 2), sys('b', 3, 4), sys('c', 4, 2)],
      lanes: [lane('m1', 'major', ['a', 'b', 'c'])],
    });
    expect(findRoute(graph, 'a', 'c')!.path).toEqual(['a', 'b', 'c']);
  });

  it('falls back to a direct crossing when nothing connects two systems', () => {
    const graph = buildRouteGraph({ systems: [sys('a', 2, 2), sys('z', 20, 2)], lanes: [] });
    const route = findRoute(graph, 'a', 'z')!;
    expect(route.legs).toHaveLength(1);
    expect(route.legs[0]!.kind).toBe('open');
    expect(route.distance).toBeCloseTo(18);
  });

  it('returns null for unknown or identical systems', () => {
    const graph = buildRouteGraph({ systems: [sys('a', 2, 2), sys('b', 3, 2)], lanes: [] });
    expect(findRoute(graph, 'a', 'a')).toBeNull();
    expect(findRoute(graph, 'a', 'nope')).toBeNull();
  });

  it('finds the same travel time as a brute-force search on a generated galaxy', () => {
    const galaxy = generateGalaxy(7, 250);
    const graph = buildRouteGraph(galaxy);
    const reference = (g: RouteGraph, start: number): Float64Array => {
      const best = new Float64Array(g.ids.length).fill(Infinity);
      const done = new Uint8Array(g.ids.length);
      best[start] = 0;
      for (;;) {
        let node = -1;
        for (let i = 0; i < best.length; i++) if (!done[i] && (node < 0 || best[i]! < best[node]!)) node = i;
        if (node < 0 || best[node] === Infinity) break;
        done[node] = 1;
        for (const e of g.edges[node]!) best[e.to] = Math.min(best[e.to]!, best[node]! + e.hours);
      }
      return best;
    };
    for (const start of [0, 17, 120]) {
      const best = reference(graph, start);
      for (const goal of [3, 60, 199, 249]) {
        if (goal === start || best[goal] === Infinity) continue;
        const route = findRoute(graph, graph.ids[start]!, graph.ids[goal]!)!;
        expect(route.hours).toBeCloseTo(best[goal]!, 9);
        expect(route.path[0]).toBe(graph.ids[start]);
        expect(route.path[route.path.length - 1]).toBe(graph.ids[goal]);
      }
    }
  });
});

describe('systemDetail', () => {
  const galaxy = generateGalaxy(42);

  it('is deterministic and differs between systems', () => {
    const a = galaxy.systems[0]!;
    const b = galaxy.systems[1]!;
    expect(systemDetail(galaxy.seed, a)).toEqual(systemDetail(galaxy.seed, a));
    expect(systemDetail(galaxy.seed, a)).not.toEqual(systemDetail(galaxy.seed, b));
    expect(systemDetail(galaxy.seed + 1, a)).not.toEqual(systemDetail(galaxy.seed, a));
  });

  it('gives every system one main world, rising orbits and one to three stars', () => {
    const limits = { 1: [5, 9], 2: [4, 8], 3: [3, 7], 4: [2, 6] } as const;
    for (const system of galaxy.systems) {
      const detail = systemDetail(galaxy.seed, system);
      expect(detail.stars.length).toBeGreaterThanOrEqual(1);
      expect(detail.stars.length).toBeLessThanOrEqual(3);
      const [min, max] = limits[system.tier];
      expect(detail.bodies.length).toBeGreaterThanOrEqual(min);
      expect(detail.bodies.length).toBeLessThanOrEqual(max);
      const mains = detail.bodies.filter((b) => b.main);
      expect(mains).toHaveLength(1);
      expect(mains[0]!.name).toBe(system.name);
      expect(new Set(detail.bodies.map((b) => b.name)).size).toBe(detail.bodies.length);
      for (let i = 1; i < detail.bodies.length; i++) {
        expect(detail.bodies[i]!.orbit).toBeGreaterThan(detail.bodies[i - 1]!.orbit);
      }
      if (detail.beltAfter !== null) expect(detail.beltAfter).toBeLessThan(detail.bodies.length - 1);
    }
  });

  it("matches the main world to the system's listed terrain", () => {
    const pick = (terrain: string) => galaxy.systems.find((s) => s.facts?.terrain === terrain)!;
    const mainKind = (s: StarSystem) => systemDetail(galaxy.seed, s).bodies.find((b) => b.main)!.kind;
    expect(mainKind(pick('City sprawl'))).toBe('city');
    expect(mainKind(pick('Ice shelves'))).toBe('ice');
    expect(mainKind(pick('Dune fields'))).toBe('desert');
  });

  it('returns hand-authored detail unchanged', () => {
    const detail = systemDetail(1, galaxy.systems[2]!);
    const authored = { ...galaxy.systems[3]!, detail };
    expect(systemDetail(galaxy.seed, authored)).toBe(detail);
  });
});

describe('travelHoursFrom', () => {
  const galaxy = generateGalaxy(42, 300);
  const graph = buildRouteGraph(galaxy);

  it('gives the same hours as the fastest route to each system', () => {
    const from = galaxy.systems[0]!.id;
    const hours = travelHoursFrom(graph, from)!;
    expect(hours[0]).toBe(0);
    for (const system of galaxy.systems.slice(1, 60)) {
      expect(hours[graph.index.get(system.id)!]).toBeCloseTo(findRoute(graph, from, system.id)!.hours, 9);
    }
    expect(travelHoursFrom(graph, 'nowhere')).toBeNull();
  });
});

describe('supplyTree', () => {
  // Five systems in a row, linked only along one lane.
  const systems = ['a', 'b', 'c', 'd', 'e'].map((id, i) => ({ ...generateGalaxy(1, 1).systems[0]!, id, gx: i * 3, gy: 0 }));
  const graph = buildRouteGraph({ systems, lanes: [{ id: 'l', name: 'L', kind: 'minor', color: '#fff', via: ['a', 'b', 'c', 'd', 'e'] } as Lane] });
  const all = () => true;
  const none = () => false;

  it('reaches every friendly system linked to the capital, each from the one before', () => {
    expect([...supplyTree(graph, 'a', all, none)]).toEqual([['a', null], ['b', 'a'], ['c', 'b'], ['d', 'c'], ['e', 'd']]);
    expect([...supplyTree(graph, 'c', (id) => id !== 'b', none).keys()].sort()).toEqual(['c', 'd', 'e']);
  });

  it('stops at a gap, and reaches a blockaded system without passing it', () => {
    expect([...supplyTree(graph, 'a', (id) => id !== 'c', none).keys()]).toEqual(['a', 'b']);
    expect([...supplyTree(graph, 'a', all, (id) => id === 'c').keys()]).toEqual(['a', 'b', 'c']);
    expect([...supplyTree(graph, 'a', all, (id) => id === 'a').keys()]).toEqual(['a']);
  });

  it('supplies nothing without a capital', () => {
    expect(supplyTree(graph, null, all, none).size).toBe(0);
    expect(supplyTree(graph, 'nowhere', all, none).size).toBe(0);
  });
});
