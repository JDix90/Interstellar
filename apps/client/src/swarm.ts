import * as THREE from 'three';
import { tint, type Effects } from './effects.ts';
import { TIDE_COLOR } from './events.ts';
import type { CraftMesh } from './models.ts';

// What a breaker is seen to be: a light with hundreds of small dark things
// round it. They pour after it, split and close up, reach for what it is
// fighting and crawl over it. Whatever it destroys they take apart, and carry
// off in lines, to lay the pieces out in rows. All of it is only for show: the
// server knows of one breaker with one hull, and the light is where that is.
//
// Every splinter is moved here and drawn as one instance of one shape, so that
// however many there are, they cost one draw call.

/** How many splinters there can be at once, and how many go round one light alone. */
const MOST = { many: 3300, few: 1050 };
const ALONE = { many: 640, few: 230 };
/** How many of those there can be are kept back for what is torn loose and what is laid out in rows. */
const SPARE = 0.2;

/** How many splinters each of this many lights has round it, when it is whole. */
export const splintersFor = (lights: number, few: boolean): number => {
  const [most, alone] = few ? [MOST.few, ALONE.few] : [MOST.many, ALONE.many];
  return Math.min(alone, Math.floor((most * (1 - SPARE)) / Math.max(1, lights)));
};
/** How many of them are left of those, by the share of its hull that is: at the end there is little but the light. */
export const splintersLeft = (full: number, hull: number): number => Math.round(full * (0.14 + 0.86 * Math.max(0, Math.min(1, hull))));

/** What a splinter is doing. */
export const FREE = 0;
export const SWARM = 1;
/** Taking something apart, carrying a piece of it off, and what it has set down. */
export const STRIP = 2;
export const CARRY = 3;
export const LAID = 4;
/** Torn loose, or without its light: it does nothing any more. */
export const DEAD = 5;
/** Finished here. */
export const LEAVE = 6;

export interface Spot { x: number; y: number; z: number }

/** A light and what it is after, as of now. */
export interface Light extends Spot {
  id: string;
  scale: number;
  /** The share of its hull that is left. */
  hull: number;
  heading: number;
  /** What it is fighting or feeding on: how large that is, and the share of it that is gone. */
  prey: (Spot & { scale: number; harm: number }) | null;
}

export interface Heart extends Light {
  slot: number;
  full: number;
  count: number;
  phase: number;
  /** When it was last given its place, by the frame. */
  frame: number;
  /** Once it has gone without having been destroyed: where its splinters go, and when all of them turn. */
  leaving: { x: number; z: number; at: number } | null;
}

/** Something being taken apart. */
interface Strip extends Spot {
  id: number;
  scale: number;
  mesh: CraftMesh;
  heart: number;
  age: number;
  life: number;
  colors: readonly THREE.Color[];
  /** Where the pieces are laid out, and how many have been. */
  rows: Spot;
  sent: number;
  pieces: number;
}

/** How long all of them hold still before they turn and leave, and how long the turn takes, in seconds. */
const HUSH_S = 0.7;
/** How long what is laid out stays to be seen, in seconds. */
const LAID_S = 14;
/** How many pieces to a row. */
const ROW = 9;
const TIDE = tint(TIDE_COLOR);
const TAU = Math.PI * 2;
/** Numbers for each instance: where and how large; which way it goes and its phase; which way is up from it and how lit it is; the colour of its light or of what it carries, and whether it does. */
const PER = 16;

/** Where the nth piece is laid, in rows, from the middle of them. */
export function rowSpot(rows: Spot, n: number, size: number): Spot {
  return { x: rows.x + ((n % ROW) - (ROW - 1) / 2) * size, y: rows.y, z: rows.z + Math.floor(n / ROW) * size * 1.25 };
}

export class Swarm {
  readonly group = new THREE.Group();
  /** Where they go when they are done here, if that is known. */
  home: { x: number; z: number } | null = null;
  /** Without motion they hang round their light, and nothing is taken apart. */
  animate = true;
  private readonly few: boolean;
  private readonly most: number;
  private readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly eyes: THREE.Points<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly data: THREE.InstancedInterleavedBuffer;
  private readonly hearts: (Heart | null)[] = [];
  private readonly strips = new Map<number, Strip>();
  private stripped = 0;
  private frame = 0;
  private clock = 0;

  // Of each splinter: what it is doing, for which light, its place and speed, its own four numbers, how long it has been at it.
  readonly state: Uint8Array;
  private readonly of: Int16Array;
  private readonly at: Float32Array;
  private readonly speed: Float32Array;
  private readonly seed: Float32Array;
  private readonly age: Float32Array;
  /** Which way each faces. */
  private readonly facing: Float32Array;
  /** What it strips, and where it takes what it has from that. */
  private readonly task: Int32Array;
  private readonly goal: Float32Array;
  private readonly tone: Float32Array;

  constructor(few = false) {
    this.few = few;
    const most = (this.most = few ? MOST.few : MOST.many);
    this.state = new Uint8Array(most);
    this.of = new Int16Array(most).fill(-1);
    this.task = new Int32Array(most);
    this.at = new Float32Array(most * 3);
    this.speed = new Float32Array(most * 3);
    this.goal = new Float32Array(most * 3);
    this.facing = new Float32Array(most * 3);
    this.tone = new Float32Array(most * 3);
    this.seed = new Float32Array(most * 4).map(() => Math.random());
    this.age = new Float32Array(most);
    const shape = splinter(few);
    this.data = new THREE.InstancedInterleavedBuffer(new Float32Array(most * PER), PER).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedInterleavedBuffer;
    const dot = onePoint();
    for (const of of [shape, dot]) ['iPlace', 'iWay', 'iUp', 'iTone'].forEach((name, i) => of.setAttribute(name, new THREE.InterleavedBufferAttribute(this.data, 4, i * 4)));
    this.mesh = new THREE.Mesh(shape, splinterMaterial());
    this.eyes = new THREE.Points(dot, eyeMaterial('attribute vec4 iPlace;\nattribute vec4 iUp;\nattribute vec4 iTone;', `
      // Those that carry something, or are dead, have none.
      vec4 at = modelMatrix * vec4(iPlace.xyz + normalize(iUp.xyz) * iPlace.w * 0.15, 1.0);
      vec3 tone = abs(iTone.w) > 0.5 ? vec3(0.0) : iTone.rgb;
      float size = iPlace.w * 0.2;`, {}));
    for (const part of [this.mesh, this.eyes]) {
      part.frustumCulled = false;
      this.group.add(part);
    }
    this.show(0);
  }

  private show(n: number): void {
    this.mesh.geometry.instanceCount = this.eyes.geometry.instanceCount = n;
    this.mesh.visible = this.eyes.visible = n > 0;
  }

  clear(): void {
    this.state.fill(FREE);
    this.of.fill(-1);
    this.hearts.length = 0;
    for (const strip of this.strips.values()) this.discard(strip);
    this.strips.clear();
    this.show(0);
  }

  /** How many splinters are doing something. */
  count(state?: number): number {
    let n = 0;
    for (const is of this.state) if (state === undefined ? is !== FREE : is === state) n++;
    return n;
  }

  /** Whether anything here is being taken apart. */
  get busy(): boolean {
    return this.strips.size > 0;
  }

  /**
   * Says where the lights are now. `arriving` is where the splinters of a new
   * one come from; null if it was there before anyone looked.
   */
  lights(lights: readonly Light[], arriving: Spot | null): void {
    this.frame++;
    const known = lights.map((light) => this.hearts.find((heart) => heart && heart.id === light.id && !heart.leaving));
    const share = splintersFor(lights.length, this.few);
    lights.forEach((light, i) => {
      let heart = known[i];
      if (!heart) {
        let slot = this.hearts.indexOf(null);
        if (slot < 0) slot = this.hearts.length;
        heart = { ...light, slot, full: share, count: 0, phase: Math.random() * TAU, frame: 0, leaving: null };
        this.hearts[slot] = heart;
        this.grow(heart, arriving);
      }
      Object.assign(heart, light);
      heart.frame = this.frame;
      const due = splintersLeft(heart.full, light.hull) - heart.count;
      if (due < 0) this.shed(heart, -due, null);
      // One that mends gets them back, a few at a time, out of the dark.
      else if (due > 0) this.grow(heart, arriving ?? { x: heart.x * 2, y: 0, z: heart.z * 2 }, this.animate ? 3 : due);
    });
  }

  /** The splinters of a light, gathered round it or on their way to it. */
  private grow(heart: Heart, from: Spot | null, most = Infinity): void {
    const { at, speed, seed, age, facing } = this;
    const want = Math.min(heart.count + most, splintersLeft(heart.full, heart.hull));
    // Those another light has left behind come over to this one, and the rest are new.
    for (let i = 0; i < this.most && heart.count < want; i++) {
      const old = this.state[i] === LEAVE ? this.hearts[this.of[i]!] : null;
      if (!old || old === heart) continue;
      old.count--;
      this.state[i] = SWARM;
      this.of[i] = heart.slot;
      age[i] = 0;
      heart.count++;
    }
    for (let i = 0; i < this.most && heart.count < want; i++) {
      if (this.state[i] !== FREE) continue;
      const j = i * 3;
      const [a, out] = [Math.random() * TAU, heart.scale * 3 * Math.sqrt(Math.random())];
      // Those still coming are strung out behind it, a long way back.
      const back = from ? 0.15 + Math.random() * 1.3 : 0;
      at[j] = heart.x + Math.cos(a) * out * (1 + back) + (from ? (from.x - heart.x) * back : 0);
      at[j + 1] = heart.y + (Math.random() - 0.5) * out * (1 + back);
      at[j + 2] = heart.z + Math.sin(a) * out * (1 + back) + (from ? (from.z - heart.z) * back : 0);
      speed[j] = speed[j + 1] = speed[j + 2] = 0;
      facing[j] = -Math.sin(a);
      facing[j + 1] = 0;
      facing[j + 2] = Math.cos(a);
      for (let k = 0; k < 4; k++) seed[i * 4 + k] = Math.random();
      age[i] = from ? 0 : 1;
      this.state[i] = SWARM;
      this.of[i] = heart.slot;
      heart.count++;
    }
  }

  /** Tears splinters loose from a light, those nearest to `from` first if there is such a place. */
  private shed(heart: Heart, count: number, from: Spot | null): void {
    const { at, state, of } = this;
    for (let n = 0; n < count; n++) {
      let [best, near] = [-1, Infinity];
      // One in a few looked at is near enough to the nearest, and far less work.
      for (let i = Math.floor(Math.random() * 5); i < this.most; i += from ? 5 : 1) {
        if (state[i] !== SWARM || of[i] !== heart.slot) continue;
        if (!from) {
          best = i;
          if (Math.random() < 0.02) break;
          continue;
        }
        const j = i * 3;
        const off = (at[j]! - from.x) ** 2 + (at[j + 1]! - from.y) ** 2 + (at[j + 2]! - from.z) ** 2;
        if (off < near) [best, near] = [i, off];
      }
      if (best < 0) return;
      this.loose(best, heart, 5 + Math.random() * 7);
      heart.count--;
    }
  }

  /** One splinter torn loose, thrown out from its light. */
  private loose(i: number, from: Spot, hard: number): void {
    const { at, speed } = this;
    const j = i * 3;
    const [x, y, z] = [at[j]! - from.x, at[j + 1]! - from.y, at[j + 2]! - from.z];
    const far = Math.hypot(x, y, z) || 1;
    speed[j] = (x / far + (Math.random() - 0.5) * 0.7) * hard;
    speed[j + 1] = (y / far + (Math.random() - 0.5) * 0.7) * hard;
    speed[j + 2] = (z / far + (Math.random() - 0.5) * 0.7) * hard;
    this.state[i] = this.animate ? DEAD : FREE;
    this.age[i] = 0;
  }

  private heartOf(id: string): Heart | null {
    return this.hearts.find((heart) => heart?.id === id && !heart.leaving) ?? null;
  }

  /** A shot has struck a light, or what is round it: those nearest are thrown back, and find their way again. */
  struck(id: string, by: Spot, force: number): void {
    const heart = this.heartOf(id);
    if (!heart || !this.animate) return;
    const { at, speed, state, of } = this;
    const reach = heart.scale * 1.9;
    for (let i = 0; i < this.most; i++) {
      if (state[i] !== SWARM || of[i] !== heart.slot) continue;
      const j = i * 3;
      const [x, y, z] = [at[j]! - by.x, at[j + 1]! - by.y, at[j + 2]! - by.z];
      const off = Math.hypot(x, y, z);
      if (off > reach) continue;
      const push = (force * (1 - off / reach)) / (off + 0.2);
      speed[j]! += x * push;
      speed[j + 1]! += y * push;
      speed[j + 2]! += z * push;
    }
  }

  /** A light has been put out. What was close to it is blown away; the rest stop where they are, all at once. */
  die(id: string): void {
    const heart = this.heartOf(id);
    if (!heart) return;
    const { at, state, of, speed } = this;
    for (let i = 0; i < this.most; i++) {
      if (of[i] !== heart.slot || state[i] === FREE || state[i] === DEAD || state[i] === LAID) continue;
      const j = i * 3;
      const off = Math.hypot(at[j]! - heart.x, at[j + 1]! - heart.y, at[j + 2]! - heart.z) / heart.scale;
      this.loose(i, heart, off < 2 ? 9 * Math.random() * (2.2 - off) : 0.35);
      if (off >= 2) speed[j + 1] = -0.25 * Math.random();
    }
    this.forget(heart);
  }

  /** A light has gone, with nothing having been done to it. Its splinters finish what they are at, stop, turn and go the same way. */
  leave(id: string, toward: { x: number; z: number }): void {
    const heart = this.heartOf(id);
    if (!heart) return;
    if (this.animate) {
      const far = Math.hypot(toward.x, toward.z) || 1;
      heart.leaving = { x: toward.x / far, z: toward.z / far, at: this.clock };
      heart.prey = null;
      return;
    }
    for (let i = 0; i < this.most; i++) if (this.of[i] === heart.slot) this.state[i] = FREE;
    this.forget(heart);
  }

  private forget(heart: Heart): void {
    this.hearts[heart.slot] = null;
    // What it had begun on is left as it is, and goes out.
    for (const strip of this.strips.values()) if (strip.heart === heart.slot) strip.heart = -1;
    for (let i = 0; i < this.most; i++) if (this.of[i] === heart.slot) this.of[i] = -1;
  }

  /** The light nearest to a place that has any splinters, or had until a moment ago. */
  nearest(at: { x: number; z: number }): Heart | null {
    let best: Heart | null = null;
    const off = (heart: Heart) => Math.hypot(heart.x - at.x, heart.z - at.z);
    for (const heart of this.hearts) if (heart && heart.count > 0 && (!heart.leaving || this.clock - heart.leaving.at < 0.5) && (!best || off(heart) < off(best))) best = heart;
    return best;
  }

  /**
   * Has something taken apart by the splinters of the light nearest to it: they
   * cover it, it goes to pieces under them, and they carry those off to `rows`.
   * What is given is this swarm's to throw away. False if there is nobody to do it.
   */
  strip(mesh: CraftMesh, scale: number, colors: readonly THREE.Color[], rows: Spot, life: number): boolean {
    const heart = this.nearest(mesh.position);
    if (!heart || !this.animate) return false;
    const { x, y, z } = mesh.position;
    // Rows go on from where those before them ended.
    const before = [...this.strips.values()].reduce((sum, strip) => sum + (Math.hypot(strip.rows.x - rows.x, strip.rows.z - rows.z) < 12 ? Math.ceil(strip.pieces / ROW) : 0), this.rowsLaid(rows));
    const pieces = Math.round((this.few ? 22 : 54) * Math.min(1.5, 0.6 + scale * 0.3));
    this.group.add(mesh);
    const id = this.stripped++;
    this.strips.set(id, { id, x, y, z, scale, mesh, heart: heart.slot, age: 0, life, colors, rows: { ...rows, z: rows.z + before * 1.25 }, sent: 0, pieces });
    // Those nearest to it do the work: they have been at it already.
    const hands: [number, number][] = [];
    for (let i = 0; i < this.most; i++) if (this.state[i] === SWARM && this.of[i] === heart.slot) hands.push([i, Math.hypot(this.at[i * 3]! - x, this.at[i * 3 + 2]! - z)]);
    hands.sort((p, q) => p[1] - q[1]);
    for (const [i] of hands.slice(0, Math.max(pieces, Math.floor(hands.length * 0.7)))) {
      this.state[i] = STRIP;
      this.task[i] = id;
      this.age[i] = 0;
    }
    return true;
  }

  private rowsLaid(rows: Spot): number {
    let last = 0;
    for (let i = 0; i < this.most; i++) if (this.state[i] === LAID && Math.abs(this.at[i * 3]! - rows.x) < 8) last = Math.max(last, Math.ceil((this.at[i * 3 + 2]! - rows.z) / 1.25) + 1);
    return Math.min(8, Math.max(0, last));
  }

  private discard(strip: Strip): void {
    this.group.remove(strip.mesh);
    for (const part of [strip.mesh, ...strip.mesh.children] as CraftMesh[]) part.material.dispose();
  }

  /** Moves everything on by `dt` seconds, and has the lights shine. `time` runs on whether or not anything moves. */
  update(time: number, dt: number, sunColor: THREE.Color, dark: number, effects: Effects, pxScale: number): void {
    dt = this.animate ? Math.min(0.1, dt) : 0;
    this.clock += dt;
    for (const heart of this.hearts) {
      // One that is no longer spoken of and has not been said to be destroyed has only gone.
      if (heart && !heart.leaving && heart.frame !== this.frame) this.leave(heart.id, this.home ?? heart);
    }
    this.undo(dt);
    const t = this.animate ? time : 0;
    let n = 0;
    const out = this.data.array as Float32Array;
    for (let i = 0; i < this.most; i++) {
      const state = this.state[i];
      if (state === FREE) continue;
      this.age[i]! += dt;
      let size = 0;
      if (state === SWARM) size = this.swarm(i, t, dt);
      else if (state === STRIP) size = this.stripping(i, t, dt);
      else if (state === CARRY) size = this.carry(i, dt);
      else if (state === LAID) size = this.lie(i);
      else if (state === DEAD) size = this.drift(i, dt);
      else size = this.go(i, t, dt);
      if (size <= 0) continue;
      this.write(out, n++, i, t, size);
    }
    for (const heart of this.hearts) {
      if (!heart) continue;
      this.shine(heart, t, effects);
      if (heart.leaving && heart.count <= 0 && !this.working(heart)) this.forget(heart);
    }
    this.show(n);
    this.data.clearUpdateRanges();
    if (n > 0) {
      this.data.addUpdateRange(0, n * PER);
      this.data.needsUpdate = true;
    }
    const { uniforms } = this.mesh.material;
    uniforms.uTime!.value = t;
    uniforms.uSunColor!.value.copy(sunColor);
    uniforms.uDark!.value = dark;
    this.eyes.material.uniforms.uPxScale!.value = pxScale;
  }

  /** Whether a light's splinters still have something to take apart. */
  private working(heart: Heart): boolean {
    for (const strip of this.strips.values()) if (strip.heart === heart.slot && strip.sent < strip.pieces) return true;
    return false;
  }

  /** What is seen of a light from outside: cold, and never still. */
  private shine(heart: Heart, t: number, effects: Effects): void {
    const { x, y, z, scale, phase, hull, leaving } = heart;
    if (leaving && !this.working(heart)) return;
    const beat = this.animate ? beatAt(t, phase, hull) : 0.4;
    const left = leaving ? 0.5 : 1;
    effects.glow(x, y, z, scale * (0.9 + 0.35 * beat), TIDE, left * (0.5 + 0.5 * beat));
    effects.glow(x, y, z, scale * (3.1 + 0.7 * beat), TIDE, left * (0.22 + 0.24 * beat));
    effects.glow(x, y, z, scale * (6.5 + 1.2 * beat), TIDE, left * (0.1 + 0.1 * beat));
  }

  /** Has a splinter go after a place, as far as it can in a moment. */
  private chase(i: number, x: number, y: number, z: number, pull: number, drag: number, top: number, dt: number): void {
    const { at, speed, facing } = this;
    const j = i * 3;
    if (dt <= 0) {
      at[j] = x;
      at[j + 1] = y;
      at[j + 2] = z;
      return;
    }
    const slow = Math.exp(-drag * dt);
    let vx = (speed[j]! + (x - at[j]!) * pull * dt) * slow;
    let vy = (speed[j + 1]! + (y - at[j + 1]!) * pull * dt) * slow;
    let vz = (speed[j + 2]! + (z - at[j + 2]!) * pull * dt) * slow;
    const fast = Math.hypot(vx, vy, vz);
    if (fast > top) {
      const k = top / fast;
      vx *= k;
      vy *= k;
      vz *= k;
    }
    speed[j] = vx;
    speed[j + 1] = vy;
    speed[j + 2] = vz;
    at[j]! += vx * dt;
    at[j + 1]! += vy * dt;
    at[j + 2]! += vz * dt;
    if (fast > 0.25) {
      // It turns to where it is going, quickly and not at once.
      const turn = Math.min(1, dt * 14) / fast;
      facing[j]! += (vx - facing[j]! * fast) * turn;
      facing[j + 1]! += (vy - facing[j + 1]! * fast) * turn;
      facing[j + 2]! += (vz - facing[j + 2]! * fast) * turn;
    }
  }

  private swarm(i: number, t: number, dt: number): number {
    const heart = this.hearts[this.of[i]!];
    if (!heart) {
      this.state[i] = DEAD;
      this.age[i] = 0;
      return 0;
    }
    const [a0, b0, c0, d0] = [this.seed[i * 4]!, this.seed[i * 4 + 1]!, this.seed[i * 4 + 2]!, this.seed[i * 4 + 3]!];
    const size = heart.scale * (0.2 + 0.2 * d0 * d0 + (d0 > 0.93 ? 0.16 : 0));
    if (heart.leaving && !this.working(heart)) {
      this.state[i] = LEAVE;
      this.age[i] = 0;
      return size;
    }
    const { prey, scale } = heart;
    // Things that skitter go by starts and stops.
    const step = t + 0.3 * Math.sin(t * 3.1 + a0 * 40) + 0.12 * Math.sin(t * 7.7 + b0 * 40);
    if (prey && a0 < 0.24 + 0.46 * prey.harm) {
      // In a stream from the light to what it is after, over that, and back again.
      const lap = (t * (0.13 + 0.07 * b0) + c0) % 1;
      if (lap < 0.78) {
        const hop = Math.floor(step * 2.6 + b0 * 9);
        const [u, v] = [hash(hop + a0 * 91.7), hash(hop * 1.7 + c0 * 57.3)];
        const [turn, r] = [u * TAU, prey.scale * (0.42 + 0.3 * d0)];
        const low = v * 1.7 - 0.7;
        const flat = Math.sqrt(1 - Math.min(1, low * low));
        this.chase(i, prey.x + Math.cos(turn) * flat * r, prey.y + low * r * 0.6, prey.z + Math.sin(turn) * flat * r, 46, 7, 17, dt);
        return size * 0.86;
      }
    }
    // Two halves, which part every so often, and close up again.
    const part = Math.max(0, Math.sin(t * 0.43 + heart.phase)) ** 3 * scale * 1.9;
    const side = a0 < 0.5 ? part : -part;
    const [cos, sin] = [Math.cos(heart.heading), Math.sin(heart.heading)];
    const way = a0 < 0.5 ? 1 : -1;
    let turn = b0 * TAU + step * (0.55 + 1.2 * c0) * way + 0.9 * Math.sin(t * 0.37 + a0 * 9);
    let far = scale * (0.62 + 2.05 * Math.cbrt(c0) * (0.86 + 0.2 * Math.sin(t * 1.3 + b0 * 12 + heart.phase)));
    let flat = 0.5;
    if (d0 > 0.62) {
      // The rest are in arms, which feel about for something and are drawn in.
      const arm = Math.floor(b0 * 5);
      const lash = Math.max(0, Math.sin(t * (0.7 + arm * 0.11) + arm * 2.3 + heart.phase)) ** 2;
      const along = c0 * (1 + 2.6 * lash);
      turn = (arm / 5) * TAU + t * 0.16 + along * 0.55 * Math.sin(t * 0.6 + arm * 1.7) + (a0 - 0.5) * 0.5;
      far = scale * (1.2 + 2.1 * along);
      flat = 0.24;
    }
    // Leaning the way it is going, as if in a hurry to be there.
    const lead = scale * 0.9 * (c0 - 0.3);
    const up = (hash(a0 * 133.1 + 0.5) * 2 - 1) * far * flat;
    this.chase(
      i,
      heart.x + Math.cos(turn) * far - sin * side + cos * lead,
      heart.y + up + scale * 0.3 * Math.sin(t * 1.9 + b0 * 20) * flat,
      heart.z + Math.sin(turn) * far + cos * side + sin * lead,
      9 + 22 * d0,
      3.4 + 2.2 * a0,
      heart.scale * 9 + (this.age[i]! < 6 ? 16 : 0),
      dt,
    );
    return size;
  }

  /** Goes on with what is being taken apart: how far that is, and who carries what. */
  private undo(dt: number): void {
    for (const [id, strip] of this.strips) {
      strip.age += dt;
      const orphan = strip.heart < 0;
      const gone = Math.max(0, strip.age / strip.life - 0.12) / 0.88;
      const { mesh, age, scale } = strip;
      for (const part of [mesh, ...mesh.children] as CraftMesh[]) {
        const { uniforms } = part.material;
        uniforms.uGone!.value = Math.min(1.02, gone * 1.02);
        uniforms.uLit!.value = Math.max(0, 1 - gone * 3) * (Math.sin(age * 31) > -0.2 ? 1 : 0.2);
        uniforms.uBurn!.value = uniforms.uHit!.value = 0;
      }
      if (!orphan) {
        // It is pulled about as they work.
        const pull = 0.05 * scale * Math.max(0, 1 - gone);
        mesh.position.set(strip.x + Math.sin(age * 23) * pull, strip.y + Math.sin(age * 17) * pull * 0.6, strip.z + Math.sin(age * 19 + 1) * pull);
        const due = Math.min(strip.pieces, Math.floor(Math.min(1, gone) * strip.pieces));
        for (let i = 0; strip.sent < due && i < this.most; i++) if (this.state[i] === STRIP && this.task[i] === id) this.send(i, strip);
        // Nobody left to carry any more.
        strip.sent = Math.max(strip.sent, due);
      }
      if (age < strip.life) continue;
      this.discard(strip);
      this.strips.delete(id);
    }
  }

  /** Sends one off with a piece. */
  private send(i: number, strip: Strip): void {
    const place = rowSpot(strip.rows, strip.sent, 1);
    this.goal.set([place.x, place.y, place.z], i * 3);
    const color = strip.colors[strip.sent % strip.colors.length]!;
    this.tone.set([color.r, color.g, color.b], i * 3);
    this.state[i] = CARRY;
    this.age[i] = 0;
    strip.sent++;
  }

  private stripping(i: number, t: number, dt: number): number {
    const strip = this.strips.get(this.task[i]!);
    const heart = this.hearts[this.of[i]!];
    if (!strip || !heart) {
      this.state[i] = heart ? SWARM : DEAD;
      this.age[i] = 0;
      return 0;
    }
    const [a0, b0, c0, d0] = [this.seed[i * 4]!, this.seed[i * 4 + 1]!, this.seed[i * 4 + 2]!, this.seed[i * 4 + 3]!];
    const hop = Math.floor(t * 3.4 + b0 * 9 + 0.3 * Math.sin(t * 3 + a0 * 30));
    const [u, v] = [hash(hop + a0 * 91.7), hash(hop * 1.7 + c0 * 57.3)];
    const low = v * 1.6 - 0.6;
    const flat = Math.sqrt(1 - Math.min(1, low * low));
    const r = strip.scale * (0.4 + 0.42 * d0);
    this.chase(i, strip.x + Math.cos(u * TAU) * flat * r, strip.y + low * r * 0.55, strip.z + Math.sin(u * TAU) * flat * r, 60, 8, 19, dt);
    return Math.min(1.9, heart.scale) * (0.2 + 0.18 * d0);
  }

  /** Walks a piece off to where it belongs, one behind another. */
  private carry(i: number, dt: number): number {
    const { at, goal } = this;
    const j = i * 3;
    const [dx, dy, dz] = [goal[j]! - at[j]!, goal[j + 1]! - at[j + 1]!, goal[j + 2]! - at[j + 2]!];
    const left = Math.hypot(dx, dz);
    if (left < 0.5) {
      // Set down, square with the rest. Whoever brought it goes back for more, or home.
      const free = this.state.indexOf(FREE);
      if (free >= 0) {
        this.at.set([goal[j]!, goal[j + 1]!, goal[j + 2]!], free * 3);
        this.tone.set([this.tone[j]!, this.tone[j + 1]!, this.tone[j + 2]!], free * 3);
        this.facing.set([1, 0, 0], free * 3);
        this.state[free] = LAID;
        this.of[free] = -1;
        this.age[free] = 0;
      }
      this.state[i] = this.hearts[this.of[i]!] ? SWARM : DEAD;
      this.age[i] = 0;
      return 0.34;
    }
    const pace = 11 + Math.min(12, left * 0.25);
    const k = Math.min(1, dt * 5);
    // The line bends a little, the same for all, and closes on its end.
    const bend = Math.min(1, left / 25) * 0.35 * Math.sin(left * 0.13);
    const [ux, uz] = [dx / left - (dz / left) * bend, dz / left + (dx / left) * bend];
    const { speed, facing } = this;
    speed[j]! += (ux * pace - speed[j]!) * k;
    speed[j + 1]! += (dy * 1.5 - speed[j + 1]!) * k;
    speed[j + 2]! += (uz * pace - speed[j + 2]!) * k;
    // Close to the end it goes straight there.
    const near = left < 2 ? 1 : 0;
    at[j]! += (near ? (dx / left) * pace : speed[j]!) * dt;
    at[j + 1]! += speed[j + 1]! * dt;
    at[j + 2]! += (near ? (dz / left) * pace : speed[j + 2]!) * dt;
    facing[j] = ux;
    facing[j + 1] = 0;
    facing[j + 2] = uz;
    return 0.36 + 0.1 * this.seed[i * 4 + 3]!;
  }

  private lie(i: number): number {
    const left = LAID_S + (this.seed[i * 4]! - 0.5) * 2 - this.age[i]!;
    if (left > 0) return 0.36 * Math.min(1, left);
    this.state[i] = FREE;
    return 0;
  }

  /** Dead, it goes on as it was going, ever slower, and is lost to sight. */
  private drift(i: number, dt: number): number {
    const { at, speed } = this;
    const life = 2.6 + 3.4 * this.seed[i * 4]!;
    const age = this.age[i]!;
    if (age > life) {
      this.state[i] = FREE;
      this.of[i] = -1;
      return 0;
    }
    const slow = Math.exp(-1.7 * dt);
    for (let j = i * 3; j < i * 3 + 3; j++) {
      speed[j]! *= slow;
      at[j]! += speed[j]! * dt;
    }
    return (0.2 + 0.2 * this.seed[i * 4 + 3]!) * 1.3 * Math.min(1, (life - age) / 1.6);
  }

  /** All of them hold still for a breath, turn together, and go. */
  private go(i: number, t: number, dt: number): number {
    const heart = this.hearts[this.of[i]!];
    const { at, speed, facing } = this;
    const j = i * 3;
    const age = this.age[i]!;
    if (!heart?.leaving || age > 9) {
      if (heart) heart.count--;
      this.state[i] = FREE;
      this.of[i] = -1;
      return 0;
    }
    const { x, z } = heart.leaving;
    if (age < HUSH_S) {
      speed[j] = speed[j + 1] = speed[j + 2] = 0;
    } else {
      const turn = Math.min(1, dt * 6);
      facing[j]! += (x - facing[j]!) * turn;
      facing[j + 1]! += -facing[j + 1]! * turn;
      facing[j + 2]! += (z - facing[j + 2]!) * turn;
      const on = Math.max(0, age - HUSH_S - 0.8);
      const fast = Math.min(30, 9 * on);
      const sway = 1.4 * Math.sin(t * 2 + this.seed[i * 4 + 1]! * TAU) * Math.min(1, on);
      at[j]! += (x * fast - z * sway) * dt;
      at[j + 2]! += (z * fast + x * sway) * dt;
      // They draw together into a column as they go.
      const aside = (at[j]! - heart.x) * -z + (at[j + 2]! - heart.z) * x;
      const close = Math.min(1, on * 0.6) * dt * 0.7;
      at[j]! -= -z * aside * close;
      at[j + 2]! -= x * aside * close;
    }
    return heart.scale * (0.2 + 0.2 * this.seed[i * 4 + 3]! ** 2) * Math.min(1, (9 - age) / 2);
  }

  private write(out: Float32Array, n: number, i: number, t: number, size: number): void {
    const { at, facing, seed, tone } = this;
    const state = this.state[i]!;
    const [o, j] = [n * PER, i * 3];
    const heart = this.hearts[this.of[i]!];
    out[o] = at[j]!;
    out[o + 1] = at[j + 1]!;
    out[o + 2] = at[j + 2]!;
    out[o + 3] = size;
    out[o + 4] = facing[j]!;
    out[o + 5] = facing[j + 1]!;
    out[o + 6] = facing[j + 2]!;
    out[o + 7] = seed[i * 4 + 1]! * TAU;
    let [ux, uy, uz, lit, eye] = [0, 1, 0, 0, 0];
    if (heart && (state === SWARM || state === STRIP || state === LEAVE)) {
      const strip = state === STRIP ? this.strips.get(this.task[i]!) : undefined;
      const from = strip ?? heart;
      [ux, uy, uz] = [at[j]! - from.x, at[j + 1]! - from.y, at[j + 2]! - from.z];
      const off = Math.hypot(ux, uy, uz) || 1;
      const beat = beatAt(t - (off / heart.scale) * 0.11, heart.phase, heart.hull);
      if (heart.leaving) {
        // Its light has gone on ahead of them.
        lit = 0.05;
        eye = 0.5;
      } else {
        const near = off / heart.scale;
        lit = (strip ? 0.3 : 1.3 / (0.3 + near * near * near * 0.35)) * (0.55 + 0.75 * beat);
        // A ripple of small lights goes out through them with every beat.
        eye = (seed[i * 4 + 3]! > 0.45 ? 0.2 : 0.02) + 1.1 * beat * Math.max(0.12, 1 - near * 0.13);
      }
      ux /= off;
      uy = uy / off + 0.35;
      uz /= off;
    }
    out[o + 8] = ux;
    out[o + 9] = uy;
    out[o + 10] = uz;
    out[o + 11] = lit;
    const carries = state === CARRY || state === LAID;
    out[o + 12] = carries ? tone[j]! : TIDE.r * eye;
    out[o + 13] = carries ? tone[j + 1]! : TIDE.g * eye;
    out[o + 14] = carries ? tone[j + 2]! : TIDE.b * eye;
    // 1 carries a piece, 2 is a piece and nobody, -1 is dead and tumbles.
    out[o + 15] = state === CARRY ? 1 : state === LAID ? 2 : state === DEAD ? -1 - this.age[i]! : 0;
  }
}

/** A number from 0 up to 1 that has nothing to do with the one given, and is always the same for it. */
function hash(n: number): number {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return s - Math.floor(s);
}

/** How bright a light is at a moment, from 0 to 1: it beats, twice and a rest, and faster the less there is left of it. */
export function beatAt(t: number, phase: number, hull: number): number {
  const p = (((t * (0.55 + 0.75 * (1 - hull)) + phase) % 1) + 1) % 1;
  const thump = (at: number, wide: number) => Math.exp(-(((p - at) / wide) ** 2));
  return Math.min(1, thump(0.16, 0.07) + 0.6 * thump(0.38, 0.08));
}

/** One splinter: a hooked head and a drop of a body on thin legs, which reaches out in front of it with two sickles. `carries` gives it something on its back that is only there when it does. */
export function splinter(few: boolean, carries = true): THREE.InstancedBufferGeometry {
  const at: number[] = [];
  const part: number[] = [];
  const bend: number[] = [];
  type V = readonly [number, number, number];
  const tri = (a: V, b: V, c: V, kind: number, bends: readonly [number, number, number] = [0, 0, 0]) => {
    at.push(...a, ...b, ...c);
    part.push(kind, kind, kind);
    bend.push(...bends);
  };
  /** Something pointed at both ends, with four sides. */
  const drop = (from: V, to: V, x: number, y: number, wide: number, high: number) => {
    const ring: V[] = [[x, y + high, 0], [x, y, wide], [x, y - high * 0.7, 0], [x, y, -wide]];
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % 4]!;
      tri(from, p, q, 0);
      tri(to, p, q, 0);
    });
  };
  drop([0.02, 0.07, 0], [-0.72, 0.2, 0], -0.3, 0.14, 0.17, 0.17);
  if (!few) drop([0.52, 0.0, 0], [-0.04, 0.08, 0], 0.2, 0.08, 0.12, 0.1);
  else for (const s of [1, -1]) tri([0.5, 0.02, 0], [0, 0.14, 0], [0.05, 0.03, 0.13 * s], 0);
  for (const s of [1, -1]) {
    // A sickle, up and out and down again in front.
    tri([0.28, 0.08, 0.08 * s], [0.5, 0.42, 0.26 * s], [0.6, 0.38, 0.25 * s], 1, [0, 7.4, 7.4]);
    tri([0.5, 0.42, 0.26 * s], [0.62, 0.36, 0.25 * s], [0.95, -0.12, 0.13 * s], 1, [7.4, 7.4, 8]);
    for (const [n, x] of (few ? [0.2, -0.2] : [0.24, 0, -0.24]).entries()) {
      const reach = x * 1.1;
      const hip: V = [x * 0.6, 0.08, 0.06 * s];
      const knee: V = [x * 0.6 + reach * 0.5, 0.34, 0.4 * s];
      const wide: V = [x * 0.6 + reach * 0.5 + 0.045, 0.29, 0.42 * s];
      const foot: V = [x * 0.6 + reach * 1.4, -0.24, 0.74 * s];
      // Each leg steps in its turn: which one it is goes in the size of its bend.
      const step = 1 + n + (s > 0 ? 3 : 0);
      tri(hip, knee, wide, 1, [0, step * 0.5, step * 0.5]);
      tri(knee, wide, foot, 1, [step * 0.5, step * 0.5, step]);
    }
  }
  tri([0.42, 0.055, 0.05], [0.42, 0.055, -0.05], [0.2, 0.19, 0], 2);
  if (carries) {
    const plate: V[] = [[-0.45, 0.46, -0.34], [0.4, 0.46, -0.3], [0.45, 0.46, 0.34], [-0.38, 0.46, 0.3], [0, 0.3, 0]];
    for (const [a, b, c] of [[0, 1, 2], [0, 2, 3], [0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]] as const) tri(plate[a]!, plate[b]!, plate[c]!, 3);
  }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  geometry.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1));
  geometry.setAttribute('aBend', new THREE.Float32BufferAttribute(bend, 1));
  return geometry;
}

/** One point, to be drawn once for each splinter. */
export function onePoint(): THREE.InstancedBufferGeometry {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3));
  return geometry;
}

/** The small light each splinter has, which is to be seen from further off than it is itself. `place` says where that is, as `at`, `tone` and `size`. */
export function eyeMaterial(declares: string, place: string, uniforms: Record<string, THREE.IUniform>): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { ...uniforms, uPxScale: { value: 1 } },
    vertexShader: /* glsl */ `
      uniform float uPxScale;
      varying vec3 vTone;
      ${declares}
      void main() {
        ${place}
        vec4 mv = viewMatrix * vec4(at.xyz, 1.0);
        gl_Position = dot(tone, tone) < 0.003 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv;
        float px = size * uPxScale / -mv.z;
        gl_PointSize = clamp(px, 2.2, 26.0);
        // Too small to be drawn as small as it is, it is fainter instead, but not by much.
        vTone = tone * clamp(px / 2.2, 0.55, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vTone;
      void main() {
        float d = length(gl_PointCoord * 2.0 - 1.0);
        gl_FragColor = vec4(vTone * 1.3 + vec3(max(0.0, vTone.b - 0.6)), max(0.0, 1.0 - d));
        #include <colorspace_fragment>
      }
    `,
  });
}

/** What splinters are made of: something black that takes the light like a beetle's back. Shared with the wave they come in; see tidewave.ts. */
export const SPLINTER_FRAGMENT = /* glsl */ `
  uniform vec3 uSun;
  uniform vec3 uSunColor;
  uniform float uDark;
  uniform vec3 uTide;
  varying vec3 vWorld;
  varying vec3 vUp;
  varying vec3 vTone;
  varying float vLit;
  flat varying float vPart;
  void main() {
    vec3 toCamera = normalize(cameraPosition - vWorld);
    vec3 normal = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
    if (dot(normal, toCamera) < 0.0) normal = -normal;
    vec3 color;
    if (vPart > 2.5) {
      // Off something that had a colour of its own.
      float sun = max(dot(normal, normalize(uSun - vWorld)), 0.0);
      color = vTone * (0.55 + 0.35 * max(normal.y, 0.0) + 0.6 * sun * (1.0 - uDark));
    } else if (vPart > 1.5) {
      color = vTone * 1.5 + vec3(max(0.0, vTone.b - 0.55)) * 0.7;
    } else {
      vec3 toSun = normalize(uSun - vWorld);
      float sun = max(dot(normal, toSun), 0.0);
      float shine = pow(max(dot(reflect(-toCamera, normal), toSun), 0.0), 18.0);
      // Lit from within, by what they are round, on the side that is turned to it.
      float inner = max(dot(normal, -normalize(vUp)) * 0.75 + 0.25, 0.0) * vLit;
      float rim = pow(1.0 - max(dot(normal, toCamera), 0.0), 3.0);
      vec3 shell = vPart > 0.5 ? vec3(0.03, 0.034, 0.042) : vec3(0.014, 0.016, 0.022);
      color = shell * (0.5 + 1.7 * sun * uSunColor * (1.0 - 0.85 * uDark))
        + uSunColor * shine * 0.3 * (1.0 - 0.85 * uDark)
        + uTide * (inner * 0.4 + rim * 0.05 + pow(max(dot(normal, toCamera), 0.0), 40.0) * 0.1);
    }
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

/** Turns a splinter the way it goes, with its back to what is up. */
export const SPLINTER_TURN = /* glsl */ `
  mat3 facing(vec3 way, vec3 up) {
    vec3 f = normalize(way + vec3(1e-4, 0.0, 0.0));
    vec3 s = cross(f, normalize(up + vec3(0.0, 1e-3, 0.0)));
    s = length(s) > 1e-3 ? normalize(s) : normalize(cross(f, vec3(0.31, 0.2, 0.93)));
    return mat3(f, cross(s, f), s);
  }
  // Legs, by the number of each, which go in turn.
  vec3 stepped(vec3 p, float bend, float phase, float pace) {
    if (bend < 0.01) return p;
    float leg = ceil(bend);
    float beat = phase + leg * 2.2 + uTime * pace;
    float far = bend / leg;
    return p + vec3(0.16 * sin(beat), 0.12 * max(0.0, cos(beat)), 0.0) * far;
  }
`;

function splinterMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uSun: { value: new THREE.Vector3() }, uSunColor: { value: new THREE.Color('#ffffff') }, uDark: { value: 0 }, uTide: { value: tint(TIDE_COLOR).clone() } },
    vertexShader: /* glsl */ `
      attribute float aPart;
      attribute float aBend;
      attribute vec4 iPlace;
      attribute vec4 iWay;
      attribute vec4 iUp;
      attribute vec4 iTone;
      uniform float uTime;
      varying vec3 vWorld;
      varying vec3 vUp;
      varying vec3 vTone;
      varying float vLit;
      flat varying float vPart;
      ${SPLINTER_TURN}
      void main() {
        bool dead = iTone.w < -0.5;
        vec3 p = stepped(position, aBend, iWay.w, dead ? 0.0 : 26.0);
        // A piece is there only while it is carried, and whoever carries it only until it is set down.
        if (aPart > 2.5 ? iTone.w < 0.5 : iTone.w > 1.5) p = vec3(0.0);
        if (dead) {
          float turn = (iTone.w + 1.0) * (1.5 + fract(iWay.w) * 3.0) + iWay.w;
          p.xy = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * p.xy;
          p.yz = mat2(cos(turn * 0.7), sin(turn * 0.7), -sin(turn * 0.7), cos(turn * 0.7)) * p.yz;
        }
        vec4 world = modelMatrix * vec4(iPlace.xyz + facing(iWay.xyz, iUp.xyz) * p * iPlace.w * 1.35, 1.0);
        vWorld = world.xyz;
        vUp = iUp.xyz;
        vLit = iUp.w;
        vTone = dead && aPart < 2.5 ? vec3(0.0) : iTone.rgb;
        vPart = aPart;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: SPLINTER_FRAGMENT,
  });
}
