import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { buildRouteGraph, findRoute, generateGalaxy, gridToWorld, tideRegion } from '@galaxy/shared';
import { Stain, armOf, poolOf, scarOf, spreadOf, type Spread, type Strand, type Way } from '../src/stain.ts';
import type { GameStore } from '../src/store.ts';

const galaxy = generateGalaxy(7, 800);
const graph = buildRouteGraph(galaxy);
const places = galaxy.systems.map(({ gx, gy, h }) => {
  const { x, z } = gridToWorld(gx, gy);
  return new THREE.Vector3(x, h, z);
});
const [origin, near, far] = [0, 4, 11].map((n) => tideRegion(graph, galaxy.systems[0]!.id)[n]!.system) as [string, string, string];
const T = 5_000_000;

const seen = (tide: object | null, now: number, foresight: string | null = null, wild: { system: string; taken: boolean }[] = []) => spreadOf({ tide, foresight, wild: new Map(wild.map((one) => [one.system, one])), tideNow: () => now } as unknown as GameStore);
const tide = { n: 2, origin, tremorAt: T, startAt: T + 1000, strikes: [{ system: near, gathersAt: T + 1000, landsAt: T + 1200, breakers: null as number | null, outcome: null as string | null }] };
const struck = (more: object) => ({ ...tide, strikes: [{ ...tide.strikes[0]!, ...more }] });

describe('how far the Tide has spread', () => {
  it('sets out at the tremor, and is there as the breakers gather', () => {
    const reach = (now: number) => seen(tide, now).ways[0]!.reach;
    expect([reach(T), reach(T + 500), reach(T + 1000)]).toEqual([0, 0.5, 1]);
    expect(seen(tide, T + 500).ways[0]).toMatchObject({ from: origin, to: near, close: 0, lone: false });
    expect(seen(struck({ breakers: 3 }), T + 1100).ways[0]).toMatchObject({ reach: 1, close: 0.5 });
    expect(seen(tide, T + 500).pool!.deep).toBeGreaterThan(seen(tide, T).pool!.deep);
  });

  it('keeps what it took, and lets go of what held', () => {
    expect(seen(struck({ breakers: 2, outcome: 'fell' }), T + 1300).ways[0]).toMatchObject({ reach: 1, close: 1 });
    for (const outcome of ['held', 'passed']) expect(seen(struck({ breakers: 0, outcome }), T + 1300).ways).toEqual([]);
  });

  it('shows nothing in between, but to those who were told', () => {
    const calm = { ...tide, origin: null, strikes: [] };
    expect(seen(null, T)).toEqual({ ways: [], pool: null, scars: [], spared: [] });
    expect(seen(calm, T - 500)).toEqual({ ways: [], pool: null, scars: [], spared: [] });
    expect(seen(calm, T - 500, origin)).toMatchObject({ ways: [], pool: { at: origin } });
  });

  it('has one that comes alone come from where it does', () => {
    const lone = { ...tide, origin: null, strikes: [{ ...tide.strikes[0]!, from: far, gathersAt: T + 90_000, landsAt: T + 150_000 }] };
    expect(seen(lone, T)).toMatchObject({ ways: [{ from: far, to: near, lone: true }], pool: null });
    expect(seen(lone, T).ways[0]!.reach).toBeGreaterThan(0);
  });
});

describe('the free worlds it takes', () => {
  const world = (more: object = {}) => ({ ...tide, overrun: [{ system: far, gathersAt: T + 400, landsAt: T + 600, breakers: null, outcome: null, ...more }] });
  const last = (tide: object, now: number) => seen(tide, now).ways.at(-1)!;

  it('are reached as its breakers gather there, and closed round as they fall', () => {
    expect(last(world(), T + 200)).toMatchObject({ from: origin, to: far, reach: 0.5, close: 0, aside: true });
    expect(last(world({ breakers: 2 }), T + 500)).toMatchObject({ reach: 1, close: 0.5 });
    expect(last(world({ breakers: 2, outcome: 'fell' }), T + 900)).toMatchObject({ reach: 1, close: 1 });
    // One that somebody saved it lets go of.
    for (const outcome of ['held', 'passed']) expect(seen(world({ breakers: 0, outcome }), T + 500).ways.map(({ to }) => to)).toEqual([near]);
  });

  it('keep a mark of it for as long as nobody has taken them back', () => {
    const calm = { ...tide, origin: null, strikes: [] };
    expect(seen(calm, T, null, [{ system: far, taken: false }, { system: near, taken: true }]).scars).toEqual([far]);
    expect(seen(null, T, null, [{ system: far, taken: false }]).scars).toEqual([far]);
    const mark = scarOf(new THREE.Vector3(5, 1, 5));
    expect(mark.patches.length).toBeGreaterThan(0);
    // It is all there, and a good deal smaller than what is there while the Tide is.
    const all = patches(mark);
    expect(all.every(({ grown }) => grown === 1)).toBe(true);
    expect(Math.max(...all.map(({ x, z }) => Math.hypot(x - 5, z - 5)))).toBeLessThan(5);
    expect(all.length).toBeLessThan(patches(poolOf(new THREE.Vector3(5, 1, 5), 1)).length / 3);
  });
});

const straight = [new THREE.Vector3(0, 1, 0), new THREE.Vector3(30, 1, 0)];
const way = (more: Partial<Way> = {}): Way => ({ key: 'a', from: origin, to: near, reach: 0.5, close: 0, lone: false, ...more });
const run = (strand: Strand, seconds: number) => {
  for (let i = 0; i < seconds * 30; i++) strand.step(1 / 30, Math.random);
};
const patches = (strand: Strand) => Array.from({ length: strand.patches.length / 6 }, (_, n) => ({ x: strand.patches[n * 6]!, z: strand.patches[n * 6 + 2]!, grown: strand.grown(n) }));

describe('the worlds that hide from it', () => {
  it('are gone round, unless it has seen one', () => {
    const hidden = (state: 'out' | 'past' | 'seen' | null) => ({ system: near, outAt: T, passesAt: T, litAt: T, state });
    expect([null, 'out', 'past', 'seen'].map((state) => seen({ ...tide, hidden: [hidden(state as 'out')] }, T).spared)).toEqual([[near], [near], [near], []]);
  });
});

describe('the pool it comes out of', () => {
  it('lies all round a world that hides there, and not over it', () => {
    const at = new THREE.Vector3(5, 1, 5);
    const near = (strand: Strand, far: number) => patches(strand).filter(({ x, z }) => Math.hypot(x - 5, z - 5) < far);
    expect(near(poolOf(at, 1), 2).length).toBeGreaterThan(20);
    expect(near(poolOf(at, 1, false, [at]), 2)).toEqual([]);
    expect(new Set(near(poolOf(at, 1, false, [at]), 3).map(({ x, z }) => Math.floor((Math.atan2(z - 5, x - 5) + Math.PI) * 1.9))).size).toBeGreaterThan(9);
  });
});

describe('an arm of it', () => {
  it('lies along its line as far as it has come, and no further', () => {
    const all = patches(armOf(straight, way()));
    const black = all.filter(({ grown }) => grown > 0.5);
    expect(all.every(({ x, z, grown }) => [x, z, grown].every(Number.isFinite))).toBe(true);
    expect(Math.max(...black.map(({ x }) => x))).toBeLessThan(20);
    for (let x = 1; x < 13; x++) expect(black.some((patch) => Math.hypot(patch.x - x, patch.z) < 1)).toBe(true);
    // It feels its way out to the sides, but not as far as the next system.
    expect(Math.max(...black.map(({ z }) => Math.abs(z)))).toBeGreaterThan(2);
    expect(Math.max(...all.map(({ z }) => Math.abs(z)))).toBeLessThan(9);
  });

  it('goes round a world that hides, and leaves none of it uncovered elsewhere', () => {
    const world = new THREE.Vector3(12, 1, 0.5);
    const off = ({ x, z }: { x: number; z: number }) => Math.hypot(x - world.x, z - world.z);
    const [over, round] = [armOf(straight, way({ reach: 1, close: 1 })), armOf(straight, way({ reach: 1, close: 1 }), false, [world])].map(patches) as [ReturnType<typeof patches>, ReturnType<typeof patches>];
    expect(over.filter((patch) => off(patch) < 2).length).toBeGreaterThan(20);
    expect(round.filter((patch) => off(patch) < 2)).toEqual([]);
    expect(round.length).toBeGreaterThan(over.length * 0.7);
    expect(round.filter((patch) => off(patch) < 3).length).toBeGreaterThan(20);
  });

  it('is all round the system once it has closed, and not before', () => {
    const sides = (strand: Strand) => new Set(patches(strand).filter(({ x, z, grown }) => grown > 0.5 && Math.hypot(x - 30, z) < 6).map(({ x, z }) => Math.floor(((Math.atan2(z, x - 30) + Math.PI) / Math.PI) * 4)));
    expect(sides(armOf(straight, way({ reach: 1 }))).size).toBeLessThan(6);
    const closed = armOf(straight, way({ reach: 1, close: 1 }));
    expect(sides(closed).size).toBeGreaterThanOrEqual(8);
    expect(patches(closed).every(({ grown }) => grown === 1)).toBe(true);
  });

  it('only creeps, whatever it is told', () => {
    const arm = armOf(straight, way({ reach: 0 }));
    arm.want = 30;
    run(arm, 1);
    expect(arm.shown).toBeGreaterThan(4);
    expect(arm.shown).toBeLessThan(9);
    run(arm, 5);
    expect(arm.shown).toBe(30);
  });

  it('holds still when it is let go, then draws back until nothing is left', () => {
    const arm = armOf(straight, way({ reach: 1, close: 1 }));
    arm.over = 0;
    run(arm, 0.6);
    expect([arm.still, arm.shown]).toEqual([true, 39]);
    run(arm, 1.5);
    expect(arm.shown).toBeLessThan(39);
    run(arm, 5);
    expect(arm.gone).toBe(true);
    expect(patches(arm).every(({ grown }) => grown === 0)).toBe(true);
  });

  it('has glints run along it, never ahead of it', () => {
    const arm = armOf(straight, way());
    const at = new THREE.Vector3();
    for (let i = 0; i < 40; i++) {
      run(arm, 0.5);
      const lit = arm.glints.map((_, n) => ({ bright: arm.glint(n, at), x: at.x, z: at.z })).filter(({ bright }) => bright > 0);
      expect(lit.length).toBeGreaterThan(5);
      for (const { x, z } of lit) {
        expect(x).toBeLessThan(16);
        expect(Math.abs(z)).toBeLessThan(2.5);
      }
    }
    // Before it has set out there are none.
    const still = armOf(straight, way({ reach: 0 }));
    expect(still.glints.every((_, n) => still.glint(n, at) === 0)).toBe(true);
  });

  it('is thinner for one that comes alone, and made of less on a phone', () => {
    const wide = (strand: Strand) => Math.max(...patches(strand).filter(({ x }) => x < 24).map(({ z }) => Math.abs(z)));
    expect(wide(armOf(straight, way({ lone: true })))).toBeLessThan(wide(armOf(straight, way())));
    expect(armOf(straight, way(), true).patches.length).toBeLessThan(armOf(straight, way()).patches.length * 0.75);
    expect(poolOf(straight[0]!, 1, true).patches.length).toBeLessThan(poolOf(straight[0]!, 1).patches.length * 0.75);
  });

  it('closes round a system it wells up at', () => {
    const arm = armOf([straight[0]!], way({ reach: 1, close: 1 }));
    expect(patches(arm).every(({ x, z, grown }) => grown === 1 && Number.isFinite(x + z))).toBe(true);
    expect(patches(armOf([straight[0]!], way({ reach: 0.5 }))).filter(({ grown }) => grown > 0.5)).toEqual([]);
  });
});

describe('all of it', () => {
  const lanes = (hop: { from: number; to: number }) => [places[hop.from]!, places[hop.to]!];
  const spread = (more: Partial<Way> = {}): Spread => ({ ways: [way({ key: 'near', ...more }), way({ key: 'far', to: far, ...more })], pool: { at: origin, deep: 1 }, scars: [], spared: [] });
  const drawn = (stain: Stain) => (stain.group.children[0] as THREE.Mesh<THREE.InstancedBufferGeometry>).geometry;
  const go = (stain: Stain, seconds: number) => {
    for (let i = 0; i < seconds * 20; i++) stain.update(i / 20, 1 / 20);
  };

  it('comes by the lanes that ships take', () => {
    const stain = new Stain(graph, places, lanes);
    stain.set(spread({ reach: 1 }));
    expect([...stain.strands.keys()]).toEqual([`pool|${origin}`, 'near', 'far']);
    const { line } = stain.strands.get('far')!;
    for (const id of findRoute(graph, origin, far)!.path) expect(line.some((at) => at.distanceTo(places[graph.index.get(id)!]!) < 1)).toBe(true);
  });

  it('has no arm of its own come for a free world that lies on its way, and one for any other', () => {
    const { path } = findRoute(graph, origin, far)!;
    const [on] = path.slice(1, -1) as [string];
    const off = tideRegion(graph, origin).map(({ system }) => system).find((id) => id !== origin && ![near, far].some((to) => findRoute(graph, origin, to)!.path.includes(id)))!;
    const stain = new Stain(graph, places, lanes);
    stain.set({ ...spread({ reach: 1 }), ways: [...spread({ reach: 1 }).ways, way({ key: 'on', to: on, reach: 1, close: 1, aside: true }), way({ key: 'off', to: off, reach: 1, close: 1, aside: true })] });
    expect(stain.strands.get('on')!.length).toBe(0);
    expect(stain.strands.get('on')!.line[0]!.distanceTo(places[graph.index.get(on)!]!)).toBe(0);
    expect(stain.strands.get('off')!.length).toBeGreaterThan(0);
  });

  it('leaves its mark when it goes, until the place is taken back', () => {
    const stain = new Stain(graph, places, lanes);
    stain.set({ ...spread({ reach: 1, close: 1 }), scars: [far], spared: [] });
    stain.set({ ways: [], pool: null, scars: [far], spared: [] });
    go(stain, 8);
    expect([...stain.strands.keys()]).toEqual([`scar|${far}`]);
    expect(stain.group.visible).toBe(true);
    stain.set({ ways: [], pool: null, scars: [], spared: [] });
    go(stain, 4);
    expect([stain.strands.size, stain.group.visible]).toEqual([0, false]);
  });

  it('goes away by itself when there is no more of it, and is not drawn', () => {
    const stain = new Stain(graph, places, lanes);
    stain.set(spread({ reach: 1, close: 1 }));
    go(stain, 0.1);
    expect(stain.group.visible).toBe(true);
    const all = drawn(stain).instanceCount;
    // One holds, and only that one draws back.
    stain.set({ ...spread({ reach: 1, close: 1 }), ways: [way({ key: 'far', to: far, reach: 1, close: 1 })] });
    go(stain, 8);
    expect([...stain.strands.keys()]).toEqual([`pool|${origin}`, 'far']);
    expect(drawn(stain).instanceCount).toBeLessThan(all);
    stain.set({ ways: [], pool: null, scars: [], spared: [] });
    go(stain, 8);
    expect([stain.strands.size, stain.group.visible]).toEqual([0, false]);
  });

  it('has room for a Tide of any size', () => {
    for (const few of [true, false]) {
      const stain = new Stain(graph, places, lanes, few);
      const ways = galaxy.systems.filter((_, i) => i % 16 === 0).map(({ id }) => way({ key: id, to: id, reach: 1, close: 1 }));
      stain.set({ ways, pool: { at: origin, deep: 1 }, scars: [], spared: [] });
      go(stain, 0.2);
      const most = few ? 1900 : 5200;
      expect(drawn(stain).instanceCount).toBeLessThanOrEqual(most);
      expect(drawn(stain).instanceCount).toBeGreaterThan(most * 0.95);
    }
  });

  it('is where it is, and still, for whoever does not want things to move', () => {
    const stain = new Stain(graph, places, lanes);
    stain.animate = false;
    stain.set(spread({ reach: 0.2 }));
    stain.set(spread({ reach: 0.8 }));
    go(stain, 0.1);
    const arm = stain.strands.get('far')!;
    expect(arm.shown).toBeCloseTo(arm.length * 0.8);
    const before = arm.glints.map(({ at }) => at);
    go(stain, 2);
    expect(arm.glints.map(({ at }) => at)).toEqual(before);
    stain.set({ ways: [], pool: null, scars: [], spared: [] });
    go(stain, 0.1);
    expect(stain.strands.size).toBe(0);
  });
});
