import * as THREE from 'three';
import { RIPPLE_WARNING_MS, createRng, findRoute, hashString, type RouteGraph } from '@galaxy/shared';
import { darkWorlds } from './omens.ts';
import type { RouteHop } from './overlays.ts';
import type { GameStore } from './store.ts';

// The Tide on the map: something black that wells up where it gathers and
// creeps along the lanes to each system it will strike. It gets there just as
// the breakers do, closes round the place from behind, and draws back once it
// is over. It closes round the free worlds it takes on the way as it comes to
// them, and leaves a mark on every place it has had until somebody takes that
// back. All of it is worked out from what every pilot is told anyway.

/** One way the Tide is taking. */
export interface Way {
  key: string;
  from: string;
  to: string;
  /** How far along the lanes it has come, and how far it has closed round what is at the end, from 0 to 1. */
  reach: number;
  close: number;
  /** Whether it is only what a breaker sent alone brings with it. */
  lone: boolean;
  /** Whether it goes to a free world, which may lie on the way to something else. */
  aside?: true;
}

export interface Spread {
  ways: Way[];
  /** Where it wells up, and how much of it there is, from 0 to 1. */
  pool: { at: string; deep: number } | null;
  /** The systems it has had that nobody has taken back. */
  scars: string[];
  /** The worlds it goes round: see lamps.ts in shared. */
  spared: string[];
}

const part = (now: number, start: number, end: number) => Math.max(0, Math.min(1, (now - start) / Math.max(1, end - start)));

/** Where it has got to. What has held against it, it lets go of at once; what it took it keeps until it leaves. */
export function spreadOf(store: GameStore): Spread {
  const { tide } = store;
  // Before the tremor only those who share an observatory's view see where it gathers.
  const origin = tide?.origin ?? store.foresight ?? null;
  const scars = darkWorlds(store);
  if (!tide) return { ways: [], pool: null, scars, spared: [] };
  const now = store.tideNow();
  const ways: Way[] = [];
  for (const { system, from, gathersAt, landsAt, breakers, outcome } of tide.strikes) {
    const start = from ?? tide.origin;
    if (start === null || (outcome !== null && outcome !== 'fell')) continue;
    const fell = outcome === 'fell';
    ways.push({
      key: `${tide.n}|${start}|${system}`,
      from: start,
      to: system,
      reach: fell || breakers !== null ? 1 : part(now, from ? gathersAt - RIPPLE_WARNING_MS : tide.tremorAt, gathersAt),
      close: fell ? 1 : breakers === null ? 0 : part(now, gathersAt, landsAt),
      lone: from !== undefined,
    });
  }
  for (const { system, gathersAt, landsAt, breakers, outcome } of tide.origin === null ? [] : tide.overrun ?? []) {
    if (outcome !== null && outcome !== 'fell') continue;
    const fell = outcome === 'fell';
    ways.push({
      key: `${tide.n}|${tide.origin}|${system}`, from: tide.origin!, to: system, lone: false, aside: true,
      reach: fell || breakers !== null ? 1 : part(now, tide.tremorAt, gathersAt),
      close: fell ? 1 : breakers === null ? 0 : part(now, gathersAt, landsAt),
    });
  }
  const spared = (tide.hidden ?? []).flatMap(({ system, state }) => (state === 'seen' ? [] : [system]));
  return { ways, scars, spared, pool: origin === null ? null : { at: origin, deep: tide.origin === null ? 0.3 : 0.45 + 0.55 * part(now, tide.tremorAt, tide.startAt) } };
}

/** How wide it spreads where it wells up, and how much more it comes on once it is there, in world units. */
const POOL = 7;
const CLOSING = 9;
/** How far on it has to have come for a patch of it to be all there. */
const SOFT = 2.2;
/** The most patches and glints there are, whatever is struck. */
const MOST = { patches: 5200, glints: 900 };
const FEW = { patches: 1900, glints: 320 };
/** How long all of it holds still once it is over, in seconds. The same as in a system. */
const HUSH_S = 0.7;
/** Points along a way are this far apart. */
const STEP = 0.5;

/** Patches as x, y, z, how large, a number of its own, and how far on it has to have come for there to be any of it. */
const PATCH = 6;

/** One arm of it, or the pool it comes out of. */
export class Strand {
  /** Where its middle runs, `STEP` apart, as x, y, z. */
  readonly line: readonly THREE.Vector3[];
  readonly length: number;
  readonly patches: Float32Array;
  readonly glints: { at: number; side: number; pace: number }[];
  /** How far on it is now, and has yet to come. */
  shown: number;
  want: number;
  /** How long ago it was let go, in seconds, or null while it goes on. */
  over: number | null = null;
  private readonly most: number;

  constructor(line: readonly THREE.Vector3[], patches: Float32Array, glints: number, length: number, most: number, want: number, random: () => number) {
    this.line = line;
    this.patches = patches;
    this.length = length;
    this.most = most;
    this.shown = this.want = want;
    this.glints = Array.from({ length: glints }, () => ({ at: random() * this.front, side: (random() + random() - 1) * 2.1, pace: 1.1 + random() * 2.2 }));
  }

  /** How far along its line it is. */
  get front(): number {
    return Math.max(0, Math.min(this.length, this.shown));
  }

  get gone(): boolean {
    return this.over !== null && this.shown <= -SOFT;
  }

  /** Whether nothing in it moves, because it has just been let go. */
  get still(): boolean {
    return this.over !== null && this.over < HUSH_S;
  }

  step(dt: number, random: () => number, still = false): void {
    if (this.over === null) {
      const by = this.want - this.shown;
      // Whoever sees it for the first time finds it where it is; after that it only ever creeps.
      this.shown += still ? by : Math.sign(by) * Math.min(Math.abs(by), 7 * dt);
    } else if (still) this.shown = -SOFT;
    else {
      const on = Math.max(0, this.over + dt - HUSH_S);
      this.over += dt;
      this.shown = Math.max(-SOFT, this.shown - Math.min(this.most / 1.5, 4 + 26 * on) * Math.min(on, dt));
    }
    if (still || this.still) return;
    const { front } = this;
    for (const glint of this.glints) {
      if (this.over !== null) glint.at -= glint.pace * 9 * dt;
      else glint.at += glint.pace * dt;
      // They come up out of the dark again further back.
      if (this.over === null && glint.at > front + 0.6) glint.at = Math.max(0, front - random() ** 1.6 * front);
    }
  }

  /** How much there is of a patch, from 0 to 1. */
  grown(n: number): number {
    return Math.max(0, Math.min(1, (this.shown - this.patches[n * PATCH + 5]!) / SOFT));
  }

  /** Where a glint is, into `out`, and how bright. */
  glint(n: number, out: THREE.Vector3): number {
    const { at, side } = this.glints[n]!;
    // While it has not come far there is room for only a few.
    if (at < 0 || at > this.front + 0.6 || this.shown <= 0 || n > 2 + (this.glints.length * this.front) / Math.max(1, this.length)) return 0;
    const i = Math.min(this.line.length - 1, at / STEP);
    const [a, b] = [this.line[Math.floor(i)]!, this.line[Math.min(this.line.length - 1, Math.floor(i) + 1)]!];
    out.lerpVectors(a, b, i - Math.floor(i));
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    const long = Math.hypot(dx, dz) || 1;
    const wave = side * (0.6 + 0.4 * Math.sin(at * 0.7 + side * 9));
    out.x -= (dz / long) * wave;
    out.z += (dx / long) * wave;
    return Math.min(1, at / 2.5) * (0.35 + 0.65 * Math.abs(Math.sin(at * 1.3 + side * 20)));
  }
}

/** The same points, evenly spaced. */
function even(points: readonly THREE.Vector3[]): { line: THREE.Vector3[]; length: number } {
  const line = [points[0]!.clone()];
  let [length, due] = [0, STEP];
  for (let i = 1; i < points.length; i++) {
    const long = points[i - 1]!.distanceTo(points[i]!);
    for (; due <= length + long && long > 0; due += STEP) line.push(points[i - 1]!.clone().lerp(points[i]!, (due - length) / long));
    length += long;
  }
  return { line, length };
}

type Add = (x: number, y: number, z: number, size: number, at: number) => void;

/** A root that feels its way out from a place, thinner as it goes and forking now and then. It starts once the rest is `at` far on, and comes on by `slow` for each unit of its length. */
function root(add: Add, random: () => number, from: { x: number; y: number; z: number }, turn: number, reach: number, thick: number, at: number, slow: number, apart: number): void {
  let { x, z } = from;
  const bend = (random() - 0.5) * 0.35;
  for (let d = 0, by = 0; d < reach; d += by) {
    // Closer together the thinner it is, or it would come apart.
    by = Math.max(0.13, Math.min(0.3, thick * (1 - d / reach) * 0.7)) * apart;
    x += Math.cos(turn) * by;
    z += Math.sin(turn) * by;
    turn += bend * by + (random() - 0.5) * 0.55;
    const left = 1 - d / reach;
    add(x, from.y, z, thick * left + 0.1, at + d * slow);
    if (left > 0.3 && random() < 0.3 * by) root(add, random, { x, y: from.y, z }, turn + (random() < 0.5 ? -1 : 1) * (0.5 + random() * 0.6), reach * left * 0.7, thick * left * 0.8, at + d * slow, slow, apart);
  }
}

/** How far from a world it goes round it keeps. */
const BERTH = 2.3;

/** Keeps what is laid down off the places it goes round: what would have lain over one lies thick round its edge instead. */
function skirting(spared: readonly THREE.Vector3[], random: () => number, lay: Add): Add {
  return (x, y, z, size, when) => {
    for (const place of spared) {
      const off = Math.hypot(x - place.x, z - place.z);
      if (off >= BERTH) continue;
      const turn = off > 0.01 ? Math.atan2(z - place.z, x - place.x) : random() * Math.PI * 2;
      const far = BERTH + random() * 0.5 - 0.1;
      [x, z, size] = [place.x + Math.cos(turn) * far, place.z + Math.sin(turn) * far, Math.min(size, 0.7)];
    }
    lay(x, y, z, size, when);
  };
}

/** An arm along a line to a system, which closes round it at the end, and goes round each place in `spared`. */
export function armOf(points: readonly THREE.Vector3[], way: Pick<Way, 'reach' | 'close' | 'lone' | 'key'>, few = false, spared: readonly THREE.Vector3[] = []): Strand {
  const random = createRng(hashString(way.key)).next;
  const { line, length } = even(points);
  const out: number[] = [];
  const girth = way.lone ? 0.6 : 1;
  const apart = few ? 1.7 : 1;
  // All of it is there by the time it has closed.
  const add = skirting(spared, random, (x, y, z, size, at) => out.push(x, y, z, size * girth * Math.sqrt(apart), random(), Math.min(at, length + CLOSING - SOFT)));
  /** A place beside the line, and which way that runs there. */
  const beside = (along: number, side: number) => {
    const i = Math.min(line.length - 2, Math.max(0, Math.round(along / STEP)));
    const [a, b] = [line[i]!, line[i + 1]!];
    const turn = Math.atan2(b.z - a.z, b.x - a.x);
    return { x: a.x - Math.sin(turn) * side, y: a.y, z: a.z + Math.cos(turn) * side, turn };
  };
  if (line.length > 1) {
    // A thread along the lane first, then what spreads to either side of it, then what feels its way further out.
    for (let along = 0; along < length - 1; along += 0.5 * apart) {
      const { x, y, z } = beside(along, (random() - 0.5) * 0.8);
      add(x, y, z, 0.5 + random() * 0.45, along);
    }
    for (let along = 1; along < length - 1; along += 0.34 * apart) {
      const side = (random() + random() - 1) * 2.1 * girth;
      const { x, y, z } = beside(along, side);
      add(x, y, z, 0.35 + random() * 0.75 - Math.abs(side) * 0.1, along + Math.abs(side) * 2.4 + random() * 3);
    }
    for (let along = 1.5 + random() * 2; along < length - 1.5; along += (0.9 + random() * 2) / girth) {
      const from = beside(along, 0);
      root(add, random, from, from.turn + (random() < 0.5 ? -1 : 1) * (0.5 + random() * 0.8), (2.2 + random() * 3.6) * girth, 0.42, along + 1.5, 1.7, apart);
    }
  }
  // At the end it comes round both sides, and closes behind.
  const end = line.at(-1)!;
  const came = line.length > 1 ? Math.atan2(line.at(-2)!.z - end.z, line.at(-2)!.x - end.x) : 0;
  const round = (turn: number, far: number) => length + (Math.abs(turn) / Math.PI) * (CLOSING - SOFT) * 0.75 + (4.5 - far) * 0.35;
  for (let n = 0; n < (way.lone ? 55 : 150) / apart; n++) {
    const turn = (random() * 2 - 1) * Math.PI;
    const far = 1.2 + 2.4 * girth * Math.sqrt(random());
    add(end.x + Math.cos(came + turn) * far, end.y, end.z + Math.sin(came + turn) * far, 0.5 + random() * 0.7, round(turn, far));
  }
  for (let n = 0; n < (way.lone ? 6 : 13); n++) {
    const turn = (random() * 2 - 1) * Math.PI;
    const far = 2 + 1.2 * girth;
    root(add, random, { x: end.x + Math.cos(came + turn) * far, y: end.y, z: end.z + Math.sin(came + turn) * far }, came + turn + (random() - 0.5) * 1.6, (1.6 + random() * 2.2) * girth, 0.4, round(turn, far), 0.2, apart);
  }
  return new Strand(line, new Float32Array(out), Math.min(70, Math.ceil(5 + length * 0.9 * girth)) / apart, length, length + CLOSING, goneTo(length, way), random);
}

/** How far on an arm has to be. One that starts where it ends has nothing to come along. */
const goneTo = (length: number, { reach, close }: Pick<Way, 'reach' | 'close'>) => (reach < 1 ? reach * length : length + close * CLOSING);

/** The pool it comes out of. If that is round a world that hides, so much the worse for whoever lives there, but it does not see them. */
export function poolOf(at: THREE.Vector3, deep: number, few = false, spared: readonly THREE.Vector3[] = []): Strand {
  const random = createRng(Math.round(Math.abs(at.x * 97 + at.z * 13)) + 3).next;
  const out: number[] = [];
  const apart = few ? 1.7 : 1;
  const add = skirting(spared, random, (x, y, z, size, when) => out.push(x, y, z, size * Math.sqrt(apart), random(), when));
  for (let n = 0; n < 130 / apart; n++) {
    const [far, turn] = [3.4 * Math.sqrt(random()), random() * Math.PI * 2];
    add(at.x + Math.cos(turn) * far, at.y, at.z + Math.sin(turn) * far, 0.95 - far * 0.13 + random() * 0.45, far * 0.7);
  }
  // Out of its edge it feels about on every side.
  for (let arm = 0; arm < 17; arm++) {
    const turn = random() * Math.PI * 2;
    root(add, random, { x: at.x + Math.cos(turn) * 2.9, y: at.y, z: at.z + Math.sin(turn) * 2.9 }, turn + (random() - 0.5) * 0.9, 1.4 + random() ** 2 * 6, 0.5, 2, 0.36, apart);
  }
  return new Strand([at.clone()], new Float32Array(out), 0, 0, POOL, deep * POOL, random);
}

/** What stays of it on a place it has had. */
const SCAR = 4;
export function scarOf(at: THREE.Vector3, few = false): Strand {
  const random = createRng(Math.round(Math.abs(at.x * 89 + at.z * 17)) + 7).next;
  const out: number[] = [];
  const apart = few ? 1.7 : 1;
  const add: Add = (x, y, z, size, when) => out.push(x, y, z, size * Math.sqrt(apart), random(), Math.min(when, SCAR - SOFT));
  for (let n = 0; n < 12 / apart; n++) {
    const [far, turn] = [1.1 * Math.sqrt(random()), random() * Math.PI * 2];
    add(at.x + Math.cos(turn) * far, at.y, at.z + Math.sin(turn) * far, 0.55 + random() * 0.3, far);
  }
  for (let arm = 0; arm < 5; arm++) {
    const turn = random() * Math.PI * 2;
    root(add, random, { x: at.x + Math.cos(turn) * 0.9, y: at.y, z: at.z + Math.sin(turn) * 0.9 }, turn, 0.8 + random() * 1.4, 0.36, 0.8, 0.4, apart * 1.6);
  }
  return new Strand([at.clone()], new Float32Array(out), 0, 0, SCAR, SCAR, random);
}

const TILE = 256;
const CELLS = 32;

/** Backs beyond counting, seen from far above: how near each point is to the middle of one, how far from between two, and which. It repeats. */
function backs(): THREE.DataTexture {
  const random = createRng(11).next;
  const cells = Array.from({ length: CELLS * CELLS }, () => ({ x: 0.15 + random() * 0.7, y: 0.15 + random() * 0.7, which: random() }));
  const data = new Uint8Array(TILE * TILE * 4);
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const [u, v] = [(x / TILE) * CELLS, (y / TILE) * CELLS];
      let [near, next, which] = [9, 9, 0];
      for (let j = -1; j <= 1; j++) {
        for (let i = -1; i <= 1; i++) {
          const [cx, cy] = [Math.floor(u) + i, Math.floor(v) + j];
          const cell = cells[((cy + CELLS) % CELLS) * CELLS + ((cx + CELLS) % CELLS)]!;
          const d = Math.hypot(cx + cell.x - u, (cy + cell.y - v) * 0.7);
          if (d < near) [near, next, which] = [d, near, cell.which];
          else if (d < next) next = d;
        }
      }
      data.set([255 * Math.max(0, 1 - near), 255 * Math.min(1, next - near), 255 * which, 255], (y * TILE + x) * 4);
    }
  }
  const texture = new THREE.DataTexture(data, TILE, TILE);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

const PATCH_VERTEX = /* glsl */ `
  attribute vec4 iPatch;
  attribute vec2 iHow;
  uniform float uTime;
  uniform float uPxScale;
  varying vec2 vCorner;
  varying vec2 vAt;
  varying float vGrown;
  void main() {
    vec4 middle = viewMatrix * vec4(iPatch.xyz, 1.0);
    float r = iPatch.w * iHow.x * (1.0 + 0.08 * sin(uTime * 0.8 + iHow.y * 40.0));
    // From far out it would be too thin to make anything of.
    r *= 1.0 + 0.6 * smoothstep(110.0, 300.0, -middle.z);
    #ifdef RIM
    // However far out it is seen from, its edge is a few pixels wide.
    r += max(0.5, 2.6 * -middle.z / uPxScale) * min(1.0, iHow.x * 3.0);
    #endif
    vCorner = position.xz;
    vGrown = iHow.x;
    vec3 at = iPatch.xyz + vec3(position.x, 0.0, position.z) * r * 1.4 * step(0.001, iHow.x);
    vAt = at.xz;
    gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
    // All of it as far off as can be, so that what is black already is not painted again, and nothing else is hidden by it.
    // Its light is a little further off still. At the same distance, rounding would let it through the black in places.
    #ifdef RIM
    gl_Position.z = gl_Position.w * 0.999997;
    #else
    gl_Position.z = gl_Position.w * 0.99999;
    #endif
  }
`;

const PATCH_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform vec3 uTide;
  uniform sampler2D uBacks;
  varying vec2 vCorner;
  varying vec2 vAt;
  varying float vGrown;
  void main() {
    // The edge is ragged in the same places for every patch, so that all of them together have one.
    vec2 rag = texture2D(uBacks, vAt * 0.026 + uTime * 0.0006).rg;
    vec2 fray = texture2D(uBacks, vAt.yx * 0.085 - uTime * 0.0011).rg;
    float d = length(vCorner) * 1.4 + (rag.r - 0.55) * 0.45 + (fray.r - 0.55) * 0.5 - (fray.g - 0.3) * 0.25;
    #ifdef RIM
    // It is brighter in some places than in others, and comes and goes.
    float lit = 0.35 + 0.65 * smoothstep(0.3, 0.9, sin(vAt.x * 0.9 + uTime * 0.5) * sin(vAt.y * 0.7 - uTime * 0.37) * 0.5 + rag.r);
    // Bright against the black, and gone a little way out from it.
    float glow = 1.0 - smoothstep(0.5, 1.2, d);
    gl_FragColor = vec4(uTide * (0.16 * glow + 0.7 * glow * glow * glow) * lit * min(1.0, vGrown * 2.0), 1.0);
    #else
    float alpha = clamp((1.04 - d) / max(0.0001, 1.4 * fwidth(length(vCorner))) + 0.5, 0.0, 1.0);
    if (alpha < SOLID) discard;
    vec3 one = texture2D(uBacks, vAt * 0.15 + vec2(uTime * 0.006, uTime * 0.003)).rgb;
    vec3 two = texture2D(uBacks, vAt.yx * 0.117 - vec2(uTime * 0.004, uTime * 0.007)).rgb;
    // Backs that slide over one another, thicker here than there, and a cold eye now and then.
    float thick = smoothstep(0.25, 0.8, rag.r);
    vec3 color = uTide * (0.01 + (0.06 + 0.3 * thick) * one.g * two.g);
    float blink = sin(uTime * 1.3 + one.b * 90.0 + vAt.x * 0.4);
    color += uTide * 0.8 * smoothstep(0.8, 0.95, one.r) * step(0.86, one.b) * smoothstep(0.0, 1.0, blink) * (0.3 + 0.7 * thick);
    gl_FragColor = vec4(color, alpha);
    #endif
  }
`;

const GLINT_VERTEX = /* glsl */ `
  attribute float aBright;
  uniform float uPxScale;
  uniform float uDpr;
  varying float vBright;
  void main() {
    vec4 mv = viewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = aBright <= 0.0 ? 0.0 : clamp(0.55 * uPxScale / -mv.z, 2.2 * uDpr, 7.0 * uDpr);
    vBright = aBright;
  }
`;

const GLINT_FRAGMENT = /* glsl */ `
  uniform vec3 uTide;
  varying float vBright;
  void main() {
    float d = length(gl_PointCoord * 2.0 - 1.0);
    if (d > 1.0) discard;
    gl_FragColor = vec4(mix(uTide, vec3(1.0), smoothstep(0.5, 0.0, d)), pow(1.0 - d, 1.6) * vBright);
  }
`;

/** The cold light at the edge of it: deeper than the blue the rest of the Tide is written in. */
const COLD = new THREE.Color(0.3, 0.74, 0.92);

/** All of it, as it lies on the map. */
export class Stain {
  readonly group = new THREE.Group();
  /** False with reduced motion: it is where it is, and nothing in it moves. */
  animate = true;
  readonly strands = new Map<string, Strand>();
  private readonly graph: RouteGraph;
  private readonly positions: readonly THREE.Vector3[];
  private readonly hopPoints: (hop: RouteHop) => THREE.Vector3[];
  private readonly few: boolean;
  private readonly random = createRng(5).next;
  private readonly uniforms = { uTime: { value: 0 }, uPxScale: { value: 1000 }, uDpr: { value: 1 }, uTide: { value: COLD }, uBacks: { value: null as THREE.Texture | null } };
  private readonly patches: THREE.InstancedBufferGeometry;
  private readonly glints = new THREE.BufferGeometry();
  private readonly at = new THREE.Vector3();
  /** Which patch of which strand each one drawn is. */
  private drawn: [Strand, number][] = [];

  /** With `few`, there is less of it, and its edges are not smoothed, as nothing's are then. */
  constructor(graph: RouteGraph, positions: readonly THREE.Vector3[], hopPoints: (hop: RouteHop) => THREE.Vector3[], few = false) {
    this.graph = graph;
    this.positions = positions;
    this.hopPoints = hopPoints;
    this.few = few;
    const { patches, glints } = few ? FEW : MOST;
    const instanced = (size: number) => new THREE.InstancedBufferAttribute(new Float32Array(patches * size), size).setUsage(THREE.DynamicDrawUsage);
    this.patches = new THREE.InstancedBufferGeometry();
    this.patches.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, -1, 0, 1, 1, 0, 1, 1, 0, -1], 3));
    this.patches.setIndex([0, 1, 2, 0, 2, 3]);
    this.patches.setAttribute('iPatch', instanced(4));
    this.patches.setAttribute('iHow', instanced(2));
    this.patches.instanceCount = 0;
    this.glints.setAttribute('position', new THREE.BufferAttribute(new Float32Array(glints * 3), 3).setUsage(THREE.DynamicDrawUsage));
    this.glints.setAttribute('aBright', new THREE.BufferAttribute(new Float32Array(glints), 1).setUsage(THREE.DynamicDrawUsage));
    this.glints.setDrawRange(0, 0);
    const material = (vertexShader: string, fragmentShader: string, more: THREE.ShaderMaterialParameters) => new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: this.uniforms, transparent: true, side: THREE.DoubleSide, ...more });
    const lit = { blending: THREE.AdditiveBlending, depthWrite: false };
    // Where the light of many falls together it is no brighter than that of one.
    const glow = { blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthWrite: false };
    // The black comes first and marks where it is, so that its light is only cast beyond the edge of it. All of it lies over the lanes, and under the systems.
    const parts = [
      new THREE.Mesh(this.patches, material(PATCH_VERTEX, PATCH_FRAGMENT, { blending: THREE.NoBlending, depthFunc: THREE.LessDepth, alphaToCoverage: !few, defines: { SOLID: few ? '0.5' : '0.01' } })),
      new THREE.Mesh(this.patches, material(PATCH_VERTEX, PATCH_FRAGMENT, { ...glow, depthFunc: THREE.LessDepth, defines: { RIM: '' } })),
      new THREE.Points(this.glints, material(GLINT_VERTEX, GLINT_FRAGMENT, { ...lit, depthTest: false })),
    ];
    parts.forEach((part, i) => {
      part.frustumCulled = false;
      part.renderOrder = 2.4 + i * 0.1;
      this.group.add(part);
    });
    this.group.visible = false;
  }

  resize(heightPx: number, fovDeg: number, dpr: number): void {
    this.uniforms.uPxScale.value = (heightPx * dpr) / (2 * Math.tan(THREE.MathUtils.degToRad(fovDeg / 2)));
    this.uniforms.uDpr.value = dpr;
  }

  /** The lanes from one system to another, as they are drawn. */
  private lanes(from: string, to: string): THREE.Vector3[] {
    const route = findRoute(this.graph, from, to);
    const end = this.graph.index.get(to)!;
    if (!route) return [this.positions[end]!];
    const points = [this.positions[this.graph.index.get(from)!]!];
    for (const { path, laneId } of route.legs) {
      for (let i = 1; i < path.length; i++) points.push(...this.hopPoints({ from: this.graph.index.get(path[i - 1]!)!, to: this.graph.index.get(path[i]!)!, laneId }).slice(1));
    }
    return points;
  }

  /** Whether a free world lies along the way to something else, so that no arm of its own need come for it. */
  private passes({ from, to, aside }: Way, ways: readonly Way[]): boolean {
    return aside === true && ways.some((other) => !other.aside && other.from === from && findRoute(this.graph, from, other.to)?.legs.some(({ path }) => path.includes(to)));
  }

  /** Has it be where it should: call once a second or so. */
  set({ ways, pool, scars, spared }: Spread): void {
    const { graph, strands, few } = this;
    const live = new Set<string>();
    const keep = (key: string, make: () => Strand, want: (strand: Strand) => number) => {
      live.add(key);
      let strand = strands.get(key);
      if (!strand || strand.over !== null) {
        strands.set(key, (strand = make()));
        this.lay();
      }
      strand.want = want(strand);
    };
    const hiding = spared.flatMap((id) => this.positions[graph.index.get(id) ?? -1] ?? []);
    if (pool && graph.index.has(pool.at)) keep(`pool|${pool.at}`, () => poolOf(this.positions[graph.index.get(pool.at)!]!, pool.deep, few, hiding), () => pool.deep * POOL);
    for (const at of scars) if (graph.index.has(at)) keep(`scar|${at}`, () => scarOf(this.positions[graph.index.get(at)!]!, few), () => SCAR);
    for (const way of ways) {
      if (graph.index.has(way.from) && graph.index.has(way.to)) keep(way.key, () => armOf(this.passes(way, ways) ? [this.positions[graph.index.get(way.to)!]!] : this.lanes(way.from, way.to), way, few, hiding.filter((place) => place !== this.positions[graph.index.get(way.to)!])), ({ length }) => goneTo(length, way));
    }
    for (const [key, strand] of strands) if (!live.has(key)) strand.over ??= 0;
  }

  /** Works out which patches there is room for, when there are more or fewer strands. */
  private lay(): void {
    const { patches: most } = this.few ? FEW : MOST;
    const every: [Strand, number][] = [];
    for (const strand of this.strands.values()) for (let n = 0; n < strand.patches.length / PATCH; n++) every.push([strand, n]);
    const share = Math.min(1, most / every.length);
    this.drawn = share === 1 ? every : every.filter((_, i) => Math.floor((i + 1) * share) > Math.floor(i * share));
    const patch = this.patches.getAttribute('iPatch') as THREE.InstancedBufferAttribute;
    const how = this.patches.getAttribute('iHow') as THREE.InstancedBufferAttribute;
    this.drawn.forEach(([strand, n], i) => {
      const [x, y, z, size, own] = strand.patches.subarray(n * PATCH, n * PATCH + 5) as unknown as [number, number, number, number, number];
      patch.setXYZW(i, x, y, z, size / Math.sqrt(share));
      how.setY(i, own);
    });
    patch.needsUpdate = true;
    this.patches.instanceCount = this.drawn.length;
  }

  /** Call before each frame of the map. */
  update(time: number, dt: number): void {
    const { strands } = this;
    this.group.visible = strands.size > 0;
    if (strands.size === 0) return;
    let fewer = false;
    for (const [key, strand] of strands) {
      strand.step(dt, this.random, !this.animate);
      if (strand.gone) fewer = strands.delete(key);
    }
    if (fewer) this.lay();
    // It holds its breath with them, if all of it is let go at once.
    if (this.animate && ![...strands.values()].every((strand) => strand.still)) this.uniforms.uTime.value = time;
    this.uniforms.uBacks.value ??= backs();
    const how = this.patches.getAttribute('iHow') as THREE.InstancedBufferAttribute;
    this.drawn.forEach(([strand, n], i) => how.setX(i, strand.grown(n)));
    how.needsUpdate = true;
    const [at, bright] = [this.glints.getAttribute('position') as THREE.BufferAttribute, this.glints.getAttribute('aBright') as THREE.BufferAttribute];
    let count = 0;
    for (const strand of strands.values()) {
      for (let n = 0; n < strand.glints.length && count < bright.count; n++) {
        const lit = strand.glint(n, this.at);
        if (lit <= 0) continue;
        at.setXYZ(count, this.at.x, this.at.y, this.at.z);
        bright.setX(count++, lit);
      }
    }
    at.needsUpdate = bright.needsUpdate = true;
    this.glints.setDrawRange(0, count);
  }
}
