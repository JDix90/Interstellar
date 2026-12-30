import * as THREE from 'three';
import { tint } from './effects.ts';
import { TIDE_COLOR } from './events.ts';
import { SPLINTER_FRAGMENT, SPLINTER_TURN, eyeMaterial, onePoint, splinter } from './swarm.ts';

// The wave a Tide comes in on: thousands of the same splinters that go round
// its breakers, too many to tell apart, over something black that puts out the
// stars. It gathers beyond the outskirts, behind the breakers, and pours in
// when they do, until it is all the way round. It is only for show, and lies
// below where ships fly, so that nothing in it is ever hidden.

/** How far in it comes, from the main world, in map units: while it gathers, once it is let go, and in the end. */
const EDGE = { far: 150, gathered: 66, in: 47, closed: 33 };
/** How deep it is, from its edge to where it ends. */
const DEPTH = 85;
/** How far below the ships it is. */
const UNDER = 2.4;
/** How wide it is to either side of where it comes from, as an angle: gathered, and once it is in. */
const WIDE = { gathered: 0.62, in: Math.PI * 1.02 };
/** How long it holds still once it is over, and how long it then takes to turn round, in seconds. */
const HUSH_S = 0.7;
const TURN_S = 0.8;
const COUNT = { many: 5200, few: 1300 };

/** What there is of a Tide at a system. */
export interface Coming {
  /** Where its breakers gather, in map units from the main world. */
  muster: { x: number; z: number };
  /** How far along its gathering is, from 0 to 1. */
  gathered: number;
  /** Whether it has been let go. */
  loose: boolean;
  /** The share of its breakers that are left. */
  left: number;
}

/** Where the wave is and what it does, without anything of how it looks. */
export class WaveState {
  /** How much of it there is to be seen, from 0 to 1. */
  show = 0;
  edge = EDGE.far;
  wide = WIDE.gathered;
  angle = 0;
  /** How far everything in it has come since it was first seen: it goes down when they leave. */
  flow = 0;
  /** How far round they have turned to go, from 0 to 1. */
  turned = 0;
  /** How many of them there are, as a share. */
  share = 1;
  private pace = 0;
  private since = 0;
  /** How long ago it was over, in seconds, or null while it goes on. */
  over: number | null = null;

  get there(): boolean {
    return this.show > 0;
  }

  /** How far it has come round the system, from 0 to 1. */
  get round(): number {
    return this.there ? Math.max(0, Math.min(1, (this.wide - WIDE.gathered) / (WIDE.in - WIDE.gathered))) : 0;
  }

  /** Moves on by `dt` seconds. With `still`, it is at once where it would come to. */
  step(coming: Coming | null, dt: number, still = false): void {
    if (!coming) return this.end(dt, still);
    if (this.over !== null || !this.there) Object.assign(this, { over: null, turned: 0, edge: EDGE.far, wide: WIDE.gathered, since: 0, flow: 0, share: 1 });
    this.angle = Math.atan2(coming.muster.z, coming.muster.x);
    this.since = coming.loose ? this.since + dt : 0;
    const { since } = this;
    const edge = coming.loose ? EDGE.in + (EDGE.closed - EDGE.in) * (1 - Math.exp(-since / 60)) : EDGE.far + (EDGE.gathered - EDGE.far) * (1 - (1 - coming.gathered) ** 2);
    // Whoever comes to it late finds it where it is.
    const k = still || !this.there ? 1 : 1 - Math.exp(-dt * (coming.loose ? 0.22 : 0.8));
    this.edge += (edge - this.edge) * k;
    this.wide += ((coming.loose ? WIDE.in : WIDE.gathered) - this.wide) * (still ? 1 : 1 - Math.exp(-dt * 0.09));
    this.share += ((0.35 + 0.65 * coming.left) - this.share) * (still ? 1 : 1 - Math.exp(-dt * 0.7));
    this.show = still ? 1 : Math.min(1, this.show + dt / 2.5);
    this.pace += ((coming.loose ? 7.5 : 3) - this.pace) * Math.min(1, dt * 0.8);
    if (!still) this.flow += this.pace * dt;
  }

  /** It is over: they all stop, turn, and go back the way they came. */
  private end(dt: number, still: boolean): void {
    if (!this.there) return;
    if (still) {
      this.show = 0;
      return;
    }
    this.over = (this.over ?? 0) + dt;
    const on = this.over - HUSH_S;
    if (on <= 0) return;
    this.turned = Math.min(1, on / TURN_S);
    const away = Math.max(0, on - TURN_S);
    if (away === 0) return;
    const pace = Math.min(34, 7 * away);
    this.flow -= pace * dt;
    this.edge += pace * dt;
    this.show = Math.max(0, Math.min(this.show, (EDGE.far + 25 - this.edge) / 40));
  }

  clear(): void {
    Object.assign(this, { show: 0, over: null, pace: 0 });
  }
}

const COMMON = /* glsl */ `
  const float DEPTH = ${DEPTH.toFixed(1)};
  const float UNDER = ${UNDER.toFixed(1)};
  uniform float uEdge;
  uniform float uWide;
  uniform float uAngle;
  uniform float uFlow;
  uniform float uShow;
  uniform float uTime;
  uniform vec2 uSeenFrom;
  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 345.45));
    p += dot(p, p + 34.345);
    return fract(p.x * p.y);
  }
  float noise2(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x), mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y);
  }
  // How far in it has come at an angle from its middle: in tongues, that go on ahead of the rest.
  float edgeAt(float turn) {
    float tongues = noise2(vec2(turn * 5.0 + 3.0, uTime * 0.07)) * 0.65 + noise2(vec2(turn * 13.0, uTime * 0.16 + 7.0)) * 0.35;
    float side = max(0.0, abs(turn) / uWide - 0.55) / 0.45;
    return uEdge + 13.0 - 26.0 * tongues + min(1.0, side * side) * (uWide > 3.0 ? 0.0 : 46.0);
  }
  // How high it stands. Out past everything it goes up like a wall, but never between the middle and whoever is looking.
  float riseAt(float r, float turn, float a) {
    float wall = smoothstep(uEdge + 16.0, uEdge + 62.0, r) * (11.0 + 9.0 * noise2(vec2(turn * 6.0 + 9.0, uTime * 0.06)));
    return wall * smoothstep(-0.25, 0.5, -dot(vec2(cos(a), sin(a)), uSeenFrom));
  }
`;

/** Where each of them is, and which way it goes: `at`, `to`, `deep` (how far behind its edge, from 0 to 1), `grown`, and how lit it is. */
const PLACE = /* glsl */ `
  // By far the most of them are at its edge.
  float deep = pow(fract(iSeed.y - uFlow * (0.7 + 0.6 * iSeed.z) / 110.0), 2.6);
  float turn = (iSeed.x * 2.0 - 1.0) * uWide;
  float a = uAngle + turn + 0.05 * sin(uFlow * 0.16 + iSeed.w * 40.0) + 0.02 * sin(uFlow * 0.6 + iSeed.z * 50.0);
  float r = edgeAt(turn) + deep * DEPTH;
  // It swells up behind its edge, and falls away again.
  float swell = 3.0 * exp(-pow((deep - 0.07) / 0.07, 2.0)) * (0.3 + 0.7 * noise2(vec2(turn * 9.0, uFlow * 0.08)));
  vec3 at = vec3(cos(a) * r, -UNDER - 4.0 * iSeed.w * iSeed.w * (1.0 - deep) + swell + riseAt(r, turn, a), sin(a) * r);
  // They face inwards, and all turn round together when it is over.
  float bend = uTurned * 3.14159 + 0.7 * sin(uFlow * 0.5 + iSeed.z * 60.0);
  vec2 inward = -vec2(cos(a), sin(a));
  vec3 to = vec3(inward.x * cos(bend) - inward.y * sin(bend), 0.0, inward.x * sin(bend) + inward.y * cos(bend));
  float grown = uSize * (0.4 + 0.9 * iSeed.w * iSeed.w + 0.9 * deep) * smoothstep(0.0, 0.015, deep) * (1.0 - smoothstep(0.85, 1.0, deep)) * step(iSeed.z, uShow * 1.01);
  // The edge of it is lit, by something that passes along it.
  float lip = exp(-deep * 13.0);
  float pass = pow(0.5 + 0.5 * sin(turn * 7.0 - uTime * 0.9 + sin(turn * 3.0 + uTime * 0.3) * 2.0), 3.0);
  // Small lights here and there, which go on and off in waves.
  float blink = smoothstep(0.55, 1.0, sin(r * 0.22 + uTime * 1.7 + noise2(at.xz * 0.05) * 9.0));
  vec3 light = uTide * (0.05 + 0.75 * blink * step(0.4, fract(iSeed.x * 7.0)) + 0.8 * lip * pass);
`;

export class TideWave {
  readonly group = new THREE.Group();
  readonly state = new WaveState();
  animate = true;
  private readonly splinters: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly eyes: THREE.Points<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly dark: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly most: number;

  constructor(few = false) {
    const most = (this.most = few ? COUNT.few : COUNT.many);
    const shared = { uEdge: { value: 0 }, uWide: { value: 1 }, uAngle: { value: 0 }, uFlow: { value: 0 }, uShow: { value: 0 }, uTime: { value: 0 }, uSeenFrom: { value: new THREE.Vector2() }, uTurned: { value: 0 }, uSize: { value: few ? 1.5 : 0.95 }, uTide: { value: tint(TIDE_COLOR).clone() } };
    const shape = splinter(true, false);
    const dot = onePoint();
    const seeds = new THREE.InstancedBufferAttribute(new Float32Array(most * 4).map(() => Math.random()), 4);
    for (const of of [shape, dot]) of.setAttribute('iSeed', seeds);
    this.splinters = new THREE.Mesh(shape, new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { ...shared, uSun: { value: new THREE.Vector3() }, uSunColor: { value: new THREE.Color('#ffffff') }, uDark: { value: 0 } },
      vertexShader: /* glsl */ `
        attribute float aPart;
        attribute float aBend;
        attribute vec4 iSeed;
        uniform float uTurned;
        uniform float uSize;
        uniform vec3 uTide;
        varying vec3 vWorld;
        varying vec3 vUp;
        varying vec3 vTone;
        varying float vLit;
        flat varying float vPart;
        ${COMMON}
        ${SPLINTER_TURN}
        void main() {
          ${PLACE}
          vec3 p = stepped(position, aBend, iSeed.z * 40.0, uTurned > 0.0 && uTurned < 1.0 ? 14.0 : 22.0);
          vec4 world = modelMatrix * vec4(at + facing(to, vec3(0.0, 1.0, 0.0)) * p * grown, 1.0);
          vWorld = world.xyz;
          vUp = vec3(to.x, 0.6, to.z);
          vLit = lip * (0.1 + 0.8 * pass);
          vTone = light;
          vPart = aPart;
          gl_Position = projectionMatrix * viewMatrix * world;
        }
      `,
      fragmentShader: SPLINTER_FRAGMENT,
    }));
    this.eyes = new THREE.Points(dot, eyeMaterial(`attribute vec4 iSeed;\nuniform float uTurned;\nuniform float uSize;\nuniform vec3 uTide;\n${COMMON}`, `
      ${PLACE}
      vec3 tone = grown > 0.0 ? light : vec3(0.0);
      at = (modelMatrix * vec4(at + vec3(0.0, grown * 0.2, 0.0), 1.0)).xyz;
      float size = grown * 0.2;`, shared));
    // What is under them, and lets nothing through.
    const [around, across] = [few ? 96 : 200, few ? 14 : 24];
    const sheet = new THREE.PlaneGeometry(2, 1, around, across);
    this.dark = new THREE.Mesh(sheet, new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      defines: few ? { FEW: '' } : {},
      uniforms: shared,
      vertexShader: /* glsl */ `
        varying float vDeep;
        varying float vTurn;
        varying vec2 vAt;
        ${COMMON}
        void main() {
          float turn = position.x * uWide;
          vDeep = position.y + 0.5;
          vTurn = position.x;
          float r = edgeAt(turn) - 5.0 + vDeep * ${(DEPTH + 40).toFixed(1)};
          float a = uAngle + turn;
          vAt = vec2(cos(a), sin(a)) * r;
          gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(vAt.x, -UNDER - 4.5 + riseAt(r, turn, a), vAt.y, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uTide;
        varying float vDeep;
        varying float vTurn;
        varying vec2 vAt;
        ${COMMON}
        void main() {
          float grain = noise2(vAt * 0.45 + uFlow * 0.05) * 0.6 + noise2(vAt * 1.6 - uFlow * 0.04) * 0.4;
          float alpha = smoothstep(0.0, 0.1, vDeep - 0.06 * grain) * (1.0 - smoothstep(0.8, 1.0, vDeep)) * (1.0 - smoothstep(0.9, 1.0, abs(vTurn)) * step(uWide, 3.1));
          // Not quite black.
          float far = exp(-vDeep * 2.6);
          // Backs beyond counting, crawling over one another, and an eye here and there.
          vec2 p = vec2(atan(vAt.y, vAt.x) * 70.0, length(vAt) * 1.15 + uFlow * 0.8);
          // With less to draw it with, only the four nearest are looked at, and they keep their places.
          #ifdef FEW
          vec2 cell = floor(p - 0.5) + 1.0;
          const int LAST = 0;
          #else
          vec2 cell = floor(p);
          const int LAST = 1;
          #endif
          float near = 9.0, next = 9.0, which = 0.0;
          for (int i = -1; i <= LAST; i++) for (int k = -1; k <= LAST; k++) {
            vec2 c = cell + vec2(float(i), float(k));
            float h = hash21(c);
            #ifdef FEW
            vec2 o = c + 0.22 + 0.56 * vec2(h, fract(h * 17.3)) - p;
            #else
            vec2 o = c + 0.5 + 0.42 * vec2(sin(uTime * (1.0 + h * 2.0) + h * 60.0), cos(uTime * (1.3 + h) + h * 90.0)) - p;
            #endif
            float d = length(o * vec2(1.0, 0.7));
            if (d < near) { next = near; near = d; which = h; } else if (d < next) next = d;
          }
          float back = smoothstep(0.0, 0.5, next - near);
          vec3 color = uTide * vec3(1.25, 0.9, 0.8) * (0.002 + 0.024 * pow(back, 2.0) * smoothstep(0.3, 0.8, grain) * (0.3 + far));
          float blink = smoothstep(0.5, 1.0, sin(length(vAt) * 0.22 + uTime * 1.7 + noise2(vAt * 0.05) * 9.0));
          color += uTide * step(0.8, which) * (1.0 - smoothstep(0.05, 0.17, near)) * (0.1 + 0.8 * blink) * (0.25 + 0.75 * far);
          gl_FragColor = vec4(color, alpha * uShow * 0.97);
          #include <colorspace_fragment>
        }
      `,
    }));
    this.dark.renderOrder = -1;
    for (const part of [this.dark, this.splinters, this.eyes]) part.frustumCulled = false;
    this.group.add(this.dark, this.splinters, this.eyes);
    this.group.visible = false;
  }

  clear(): void {
    this.state.clear();
    this.group.visible = false;
  }

  /** Draws it as it is now. `coming` is null when there is no Tide here, or no more. `from` is where it is looked at from. */
  update(coming: Coming | null, time: number, dt: number, sunColor: THREE.Color, dark: number, from: { x: number; z: number }, pxScale: number): void {
    const { state } = this;
    state.step(coming, Math.min(0.1, dt), !this.animate);
    this.group.visible = state.there;
    if (!state.there) return;
    const { uniforms } = this.splinters.material;
    uniforms.uEdge!.value = state.edge;
    uniforms.uWide!.value = state.wide;
    uniforms.uAngle!.value = state.angle;
    uniforms.uFlow!.value = state.flow;
    uniforms.uShow!.value = state.show;
    uniforms.uTime!.value = this.animate && state.over === null ? time : uniforms.uTime!.value;
    uniforms.uTurned!.value = state.turned;
    uniforms.uDark!.value = dark;
    uniforms.uSunColor!.value.copy(sunColor);
    // From straight above it there is no far side.
    const out = Math.max(30, Math.hypot(from.x, from.z));
    uniforms.uSeenFrom!.value.set(from.x / out, from.z / out);
    this.eyes.material.uniforms.uPxScale!.value = pxScale;
    this.splinters.geometry.instanceCount = this.eyes.geometry.instanceCount = Math.round(this.most * state.share);
  }
}
