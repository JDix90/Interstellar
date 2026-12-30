import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { Effects } from '../src/effects.ts';
import { buildCraft, darkLook, type CraftMesh } from '../src/models.ts';
import { CARRY, DEAD, LAID, LEAVE, STRIP, SWARM, Swarm, beatAt, rowSpot, splinter, splintersFor, splintersLeft, type Light } from '../src/swarm.ts';
import { WaveState } from '../src/tidewave.ts';

const light = (id: string, more: Partial<Light> = {}): Light => ({ id, x: 0, y: 0, z: 0, scale: 1.2, hull: 1, heading: 0, prey: null, ...more });
const effects = new Effects();
const WHITE = new THREE.Color('#ffffff');
let clock = 0;
/** Goes on for so many seconds, with these lights in place. */
const run = (swarm: Swarm, seconds: number, lights: readonly Light[] = []) => {
  for (let i = 0; i < seconds * 30; i++) {
    effects.begin();
    swarm.lights(lights, null);
    swarm.update((clock += 1 / 30), 1 / 30, WHITE, 1, effects, 1000);
  }
};
const drawn = (swarm: Swarm) => (swarm.group.children[0] as THREE.Mesh<THREE.InstancedBufferGeometry>).geometry;
const placesOf = (swarm: Swarm) => {
  const geometry = drawn(swarm);
  const at = geometry.getAttribute('iPlace');
  return Array.from({ length: geometry.instanceCount }, (_, i) => [at.getX(i), at.getY(i), at.getZ(i), at.getW(i)]);
};
const something = (x: number, z: number): CraftMesh => {
  const mesh = buildCraft('battery', darkLook('#ff8866'));
  mesh.position.set(x, 0, z);
  return mesh;
};

describe('the swarm', () => {
  it('is hundreds to a light, fewer the more lights there are, and far fewer on a phone', () => {
    expect(splintersFor(1, false)).toBeGreaterThan(500);
    expect(splintersFor(6, false)).toBeGreaterThan(300);
    expect(splintersFor(6, false)).toBeLessThan(splintersFor(1, false));
    for (const lights of [1, 3, 6, 12]) expect(splintersFor(lights, true)).toBeLessThan(splintersFor(lights, false) / 2);
    expect(splintersFor(6, true) * 6).toBeLessThan(900);
  });

  it('thins out as its light is hurt, and is made whole as it mends', () => {
    expect(splintersLeft(600, 1)).toBe(600);
    expect(splintersLeft(600, 0)).toBeLessThan(100);
    const swarm = new Swarm();
    run(swarm, 0.1, [light('t0')]);
    expect(swarm.count(SWARM)).toBe(640);
    run(swarm, 0.1, [light('t0', { hull: 0.5 })]);
    expect(swarm.count(SWARM)).toBe(splintersLeft(640, 0.5));
    expect(swarm.count(DEAD)).toBe(640 - splintersLeft(640, 0.5));
    // What was torn loose does not stay.
    run(swarm, 7, [light('t0', { hull: 0.5 })]);
    expect(swarm.count(DEAD)).toBe(0);
    run(swarm, 6, [light('t0')]);
    expect(swarm.count(SWARM)).toBe(640);
  });

  it('stays by its light, wherever that goes, and streams over whatever it is after', () => {
    const swarm = new Swarm();
    run(swarm, 3, [light('t0')]);
    const far = (x: number, z: number, within: number) => placesOf(swarm).filter(([px, , pz]) => Math.hypot(px! - x, pz! - z) < within).length;
    expect(far(0, 0, 14)).toBe(640);
    run(swarm, 6, [light('t0', { x: 30 })]);
    expect(far(30, 0, 14)).toBe(640);
    expect(far(39, 0, 1.6)).toBeLessThan(40);
    run(swarm, 6, [light('t0', { x: 30, prey: { x: 39, y: 0, z: 0, scale: 1.4, harm: 0.8 } })]);
    expect(far(39, 0, 1.6)).toBeGreaterThan(80);
    expect(placesOf(swarm).flat().every(Number.isFinite)).toBe(true);
  });

  it('has room for as many lights as there could ever be, and forgets those that are gone', () => {
    const swarm = new Swarm(true);
    const many = Array.from({ length: 14 }, (_, i) => light(`t${i}`, { x: i * 5 }));
    run(swarm, 0.5, many);
    expect(swarm.count()).toBeLessThanOrEqual(1050);
    for (const { id } of many) swarm.die(id);
    run(swarm, 7);
    expect(swarm.count()).toBe(0);
    expect(drawn(swarm).instanceCount).toBe(0);
  });

  it('goes dead when its light is put out, all at once', () => {
    const swarm = new Swarm();
    run(swarm, 2, [light('t0')]);
    swarm.die('t0');
    expect([swarm.count(SWARM), swarm.count(DEAD)]).toEqual([0, 640]);
    run(swarm, 7);
    expect(swarm.count()).toBe(0);
  });

  it('holds still, turns and goes, when its light has gone and nobody destroyed it', () => {
    const swarm = new Swarm();
    run(swarm, 2, [light('t0')]);
    swarm.leave('t0', { x: 60, z: 0 });
    run(swarm, 0.1);
    expect(swarm.count(LEAVE)).toBe(640);
    const before = placesOf(swarm);
    run(swarm, 0.4);
    expect(placesOf(swarm).map(([x, y, z]) => [x, y, z])).toEqual(before.map(([x, y, z]) => [x, y, z]));
    run(swarm, 4);
    expect(placesOf(swarm).every(([x]) => x! > 5)).toBe(true);
    run(swarm, 6);
    expect(swarm.count()).toBe(0);
  });

  it('comes over to a new light rather than leave without one', () => {
    const swarm = new Swarm();
    run(swarm, 1, Array.from({ length: 6 }, (_, i) => light(`t${i}`)));
    for (let i = 0; i < 6; i++) swarm.leave(`t${i}`, { x: 60, z: 0 });
    run(swarm, 0.1);
    const leaving = swarm.count(LEAVE);
    run(swarm, 0.1, [light('t0', { x: 60 })]);
    expect(swarm.count(SWARM)).toBe(640);
    expect(swarm.count(LEAVE)).toBe(leaving - 640);
  });

  it('takes apart what is destroyed, and lays it out in rows', () => {
    const swarm = new Swarm();
    const near = [light('t0')];
    run(swarm, 1, near);
    const mesh = something(6, 0);
    const thrown = vi.spyOn(mesh.material, 'dispose');
    const rows = { x: 40, y: 0, z: 0 };
    expect(swarm.strip(mesh, 1.4, [WHITE], rows, 3)).toBe(true);
    expect(mesh.parent).toBe(swarm.group);
    expect(swarm.count(STRIP)).toBeGreaterThan(100);
    run(swarm, 2, near);
    expect(mesh.material.uniforms.uGone!.value).toBeGreaterThan(0.4);
    expect(swarm.count(CARRY)).toBeGreaterThan(5);
    run(swarm, 8, near);
    expect(mesh.parent).toBeNull();
    expect(thrown).toHaveBeenCalledOnce();
    expect(swarm.busy).toBe(false);
    expect([swarm.count(STRIP), swarm.count(CARRY)]).toEqual([0, 0]);
    // Everything that was carried off is there, each piece in a place of its own.
    const laid = swarm.count(LAID);
    expect(laid).toBeGreaterThan(40);
    const places = Array.from({ length: laid }, (_, n) => rowSpot(rows, n, 1));
    expect(new Set(places.map(({ x, z }) => `${x}|${z}`)).size).toBe(laid);
    const seen = placesOf(swarm).filter(([, , , size]) => size! > 0);
    for (const { x, z } of places) expect(seen.some(([px, , pz]) => Math.abs(px! - x) < 0.01 && Math.abs(pz! - z) < 0.01)).toBe(true);
    expect(swarm.count(SWARM)).toBe(640);
    run(swarm, 16, near);
    expect(swarm.count(LAID)).toBe(0);
  });

  it('finishes what it is taking apart before it leaves, and drops it if its light is put out', () => {
    const swarm = new Swarm();
    run(swarm, 1, [light('t0')]);
    swarm.leave('t0', { x: 60, z: 0 });
    expect(swarm.strip(something(4, 0), 1.4, [WHITE], { x: 40, y: 0, z: 0 }, 2)).toBe(true);
    run(swarm, 1);
    expect(swarm.count(LEAVE)).toBe(0);
    run(swarm, 25);
    expect(swarm.count()).toBe(0);

    run(swarm, 1, [light('t1')]);
    swarm.strip(something(4, 0), 1.4, [WHITE], { x: 40, y: 0, z: 0 }, 2);
    run(swarm, 0.8, [light('t1')]);
    swarm.die('t1');
    expect([swarm.count(STRIP), swarm.count(CARRY)]).toEqual([0, 0]);
    run(swarm, 7);
    expect(swarm.count(DEAD)).toBe(0);
    expect(swarm.busy).toBe(false);
  });

  it('leaves alone what is destroyed with nobody by', () => {
    const swarm = new Swarm();
    const mesh = something(0, 0);
    expect(swarm.strip(mesh, 1, [WHITE], { x: 0, y: 0, z: 0 }, 2)).toBe(false);
    expect(mesh.parent).toBeNull();
  });

  it('hangs still for whoever does not want things to move', () => {
    const swarm = new Swarm();
    swarm.animate = false;
    run(swarm, 0.1, [light('t0')]);
    const before = placesOf(swarm);
    run(swarm, 1, [light('t0')]);
    expect(placesOf(swarm)).toEqual(before);
    expect(swarm.strip(something(1, 0), 1, [WHITE], { x: 0, y: 0, z: 0 }, 2)).toBe(false);
    swarm.lights([], null);
    swarm.leave('t0', { x: 1, z: 0 });
    expect(swarm.count()).toBe(0);
  });

  it('beats, and faster as it is hurt', () => {
    const beats = (hull: number) => {
      let n = 0;
      for (let t = 0.01; t < 20; t += 0.01) if (beatAt(t, 0, hull) > 0.9 && beatAt(t - 0.01, 0, hull) <= 0.9) n++;
      return n;
    };
    expect(beats(1)).toBeGreaterThan(8);
    expect(beats(0.1)).toBeGreaterThan(beats(1) * 1.8);
  });

  it('is made of something light enough to draw thousands of', () => {
    for (const few of [true, false]) {
      const triangles = splinter(few).getAttribute('position').count / 3;
      expect(triangles).toBeGreaterThan(20);
      expect(triangles).toBeLessThan(50);
    }
    expect(splinter(true).getAttribute('position').count).toBeLessThan(splinter(false).getAttribute('position').count);
  });
});

describe('the wave', () => {
  const muster = { x: 0, z: 61 };
  const go = (wave: WaveState, seconds: number, coming: Parameters<WaveState['step']>[0]) => {
    for (let i = 0; i < seconds * 20; i++) wave.step(coming, 0.05);
  };

  it('gathers behind the breakers, pours in after them, and comes round behind', () => {
    const wave = new WaveState();
    go(wave, 1, null);
    expect(wave.there).toBe(false);
    go(wave, 5, { muster, gathered: 0.1, loose: false, left: 1 });
    expect(wave.angle).toBeCloseTo(Math.PI / 2);
    const far = wave.edge;
    go(wave, 20, { muster, gathered: 1, loose: false, left: 1 });
    expect(wave.edge).toBeLessThan(far);
    // Never past where they wait, until they come in.
    expect(wave.edge).toBeGreaterThan(61);
    const wide = wave.wide;
    go(wave, 60, { muster, gathered: 1, loose: true, left: 1 });
    expect(wave.edge).toBeLessThan(50);
    // It stays clear of the main world and what is round it.
    expect(wave.edge).toBeGreaterThan(30);
    expect(wave.wide).toBeGreaterThan(wide * 3);
  });

  it('is thinner the fewer of the breakers are left', () => {
    const wave = new WaveState();
    go(wave, 10, { muster, gathered: 1, loose: true, left: 1 });
    const whole = wave.share;
    go(wave, 10, { muster, gathered: 1, loose: true, left: 1 / 6 });
    expect(wave.share).toBeLessThan(whole * 0.6);
  });

  it('stops, turns and goes back when it is over, and is new the next time', () => {
    const wave = new WaveState();
    go(wave, 40, { muster, gathered: 1, loose: true, left: 1 });
    const { flow, edge } = wave;
    go(wave, 0.5, null);
    expect([wave.flow, wave.edge, wave.turned]).toEqual([flow, edge, 0]);
    go(wave, 1.2, null);
    expect(wave.turned).toBe(1);
    go(wave, 2, null);
    expect(wave.flow).toBeLessThan(flow);
    expect(wave.edge).toBeGreaterThan(edge);
    go(wave, 10, null);
    expect(wave.there).toBe(false);
    go(wave, 0.1, { muster: { x: 61, z: 0 }, gathered: 0, loose: false, left: 1 });
    expect([wave.turned, wave.over, wave.angle]).toEqual([0, null, 0]);
    expect(wave.edge).toBeGreaterThan(140);
  });

  it('is simply there, and then not, for whoever does not want things to move', () => {
    const wave = new WaveState();
    wave.step({ muster, gathered: 1, loose: true, left: 1 }, 0.05, true);
    expect([wave.show, wave.flow]).toEqual([1, 0]);
    expect(wave.edge).toBeLessThan(50);
    wave.step(null, 0.05, true);
    expect(wave.there).toBe(false);
  });
});
