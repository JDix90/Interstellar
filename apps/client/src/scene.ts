import * as THREE from 'three';
import { ARMS, GALAXY_RADIUS, GRID, armAngle, createRng, gridToWorld, type GalaxyData } from '@galaxy/shared';
import { buildOverlays, type Overlays } from './overlays.ts';

const DISC_RADIUS = GALAXY_RADIUS * GRID.cell;
/** How far the dark lies round where a Tide comes from. */
const SHADE_RADIUS = DISC_RADIUS * 0.42;

const POINT_VERTEX = /* glsl */ `
  attribute float aSize;
  attribute vec3 aColor;
  attribute float aPhase;
  uniform float uPxScale;
  uniform float uMinPx;
  uniform float uMaxPx;
  uniform float uTime;
  uniform vec4 uShade;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    float px = aSize * uPxScale / -mv.z;
    gl_PointSize = clamp(px, uMinPx, uMaxPx);
    // Points smaller than a pixel keep their size but dim instead.
    vAlpha = clamp(px / uMinPx, 0.3, 1.0) * (0.78 + 0.22 * sin(uTime * 1.4 + aPhase));
    vColor = aColor;
    // The dark round where a Tide comes from: x and z of its middle, how wide it is, and how deep.
    float shade = uShade.w * smoothstep(uShade.z, uShade.z * 0.25, distance(position.xz, uShade.xy));
    vAlpha *= 1.0 - 0.9 * shade;
    vColor = mix(vColor, dot(vColor, vec3(0.33)) * vec3(0.35, 0.85, 1.1), shade);
  }
`;

const POINT_FRAGMENT = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord * 2.0 - 1.0);
    if (d > 1.0) discard;
    float a = pow(1.0 - d, 2.0);
    gl_FragColor = vec4(vColor, a * vAlpha);
  }
`;

const SYSTEM_VERTEX = /* glsl */ `
  attribute float aSize;
  attribute vec3 aColor;
  attribute float aTier;
  attribute float aLamp;
  uniform float uPxScale;
  uniform float uDpr;
  uniform float uDist;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vLamp;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    float minPx = (aTier < 1.5 ? 9.0 : aTier < 2.5 ? 7.0 : aTier < 3.5 ? 5.5 : 3.5) * uDpr;
    gl_PointSize = clamp(aSize * 3.0 * uPxScale / -mv.z, minPx, 46.0 * uDpr);
    // Minor systems stay faint until the camera is close.
    vAlpha = aTier > 3.5 ? mix(0.5, 1.0, smoothstep(260.0, 60.0, uDist)) : 1.0;
    // What is left of one whose lamps are out is its suns.
    vAlpha *= mix(0.3, 1.0, aLamp);
    vColor = mix(vec3(0.28, 0.36, 0.46), aColor, aLamp);
    vLamp = aLamp;
  }
`;

const SYSTEM_FRAGMENT = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  varying float vLamp;
  void main() {
    float d = length(gl_PointCoord * 2.0 - 1.0);
    if (d > 1.0) discard;
    float core = smoothstep(0.42, 0.24, d);
    float glow = pow(1.0 - d, 2.5) * 0.55 * vLamp;
    vec3 col = mix(vColor, vec3(1.0), core * 0.7 * vLamp);
    gl_FragColor = vec4(col, (core + glow) * vAlpha);
  }
`;

export interface GalaxyScene {
  scene: THREE.Scene;
  /** World position of each system, in the same order as the data. */
  positions: THREE.Vector3[];
  grid: THREE.LineSegments;
  /** Region shading, lanes and the plotted route. */
  overlays: Overlays;
  /** Call before each frame. */
  update(time: number, cameraDist: number): void;
  /** Has the lamps of some systems go out, by their place in the data, and the dark lie round one as deep as `depth` says, from 0 to 1. It comes and goes slowly. */
  shade(at: number | null, depth: number, out: ReadonlySet<number>): void;
  resize(heightPx: number, fovDeg: number, dpr: number): void;
}

function pointsMaterial(vertex: string, fragment: string, uniforms: Record<string, THREE.IUniform>) {
  return new THREE.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

/** Dust and stars that give the galaxy its shape. Purely decorative. */
function buildDust(count: number, animate: boolean) {
  const rng = createRng(7);
  const position = new Float32Array(count * 3);
  const color = new Float32Array(count * 3);
  const size = new Float32Array(count);
  const phase = new Float32Array(count);

  const warm = new THREE.Color('#ffe2a8');
  const white = new THREE.Color('#dfe9ff');
  const blue = new THREE.Color('#7da2ff');
  const rose = new THREE.Color('#ff8fb8');
  const tint = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const roll = rng.next();
    let rNorm: number;
    let angle: number;
    let lift = 1;
    if (roll < 0.58) {
      rNorm = 0.05 + 0.98 * Math.pow(rng.next(), 0.7);
      angle = armAngle(rng.int(ARMS.count), rNorm) + rng.gauss() * 0.26 * (1.15 - 0.5 * rNorm);
    } else if (roll < 0.8) {
      rNorm = Math.abs(rng.gauss()) * 0.09;
      angle = rng.range(0, Math.PI * 2);
      lift = 2.4;
    } else {
      rNorm = Math.sqrt(rng.next()) * 1.12;
      angle = rng.range(0, Math.PI * 2);
    }
    const r = rNorm * DISC_RADIUS;
    const thickness = (0.5 + 3.2 * Math.max(0, 1 - rNorm * 1.5)) * lift;
    position[i * 3] = Math.cos(angle) * r;
    position[i * 3 + 1] = rng.gauss() * thickness;
    position[i * 3 + 2] = Math.sin(angle) * r;

    tint.copy(warm).lerp(white, Math.min(1, rNorm * 2.2));
    if (rNorm > 0.3) tint.lerp(blue, rng.next() * 0.6);
    if (roll < 0.58 && rng.next() < 0.08) tint.lerp(rose, 0.7);
    const brightness = rng.range(0.35, 1);
    color[i * 3] = tint.r * brightness;
    color[i * 3 + 1] = tint.g * brightness;
    color[i * 3 + 2] = tint.b * brightness;

    size[i] = rng.range(0.25, 0.95);
    phase[i] = animate ? rng.range(0, Math.PI * 2) : Math.PI / 2;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(color, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
  const uniforms = { uPxScale: { value: 1 }, uMinPx: { value: 1.2 }, uMaxPx: { value: 5 }, uTime: { value: 0 }, uShade: { value: new THREE.Vector4(0, 0, 1, 0) } };
  const points = new THREE.Points(geometry, pointsMaterial(POINT_VERTEX, POINT_FRAGMENT, uniforms));
  points.frustumCulled = false;
  return { points, uniforms };
}

/** How dark it has become, and which way that comes from: shared by everything in a view that darkens. */
export interface Dusk {
  uDark: { value: number };
  uFrom: { value: THREE.Vector3 };
}
export const noDusk = (): Dusk => ({ uDark: { value: 0 }, uFrom: { value: new THREE.Vector3(0, 0, -1) } });

/** Distant background stars, shared by the galaxy and the close-up. In the dark they go out, those on the side it comes from first. */
export function buildBackdrop(dusk: Dusk = noDusk()): THREE.Points {
  const rng = createRng(11);
  const count = 2500;
  const position = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const v = new THREE.Vector3(rng.gauss(), rng.gauss(), rng.gauss()).normalize().multiplyScalar(2600);
    position.set([v.x, v.y, v.z], i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  const material = new THREE.PointsMaterial({
    color: '#aebbd6',
    size: 1.6,
    sizeAttenuation: false,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, dusk);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uDark;\nuniform vec3 uFrom;\nvarying float vStays;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 way = normalize(position);
        float turn = dot(way, uFrom) * 0.42 + 0.5 + fract(dot(way, vec3(217.3, 91.7, 143.1))) * 0.16 - 0.08;
        vStays = smoothstep(-0.06, 0.06, 1.1 - 1.12 * uDark - turn);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vStays;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= vStays;');
  };
  return new THREE.Points(geometry, material);
}

function buildCoreGlow(): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  gradient.addColorStop(0, 'rgba(255, 236, 190, 0.9)');
  gradient.addColorStop(0.25, 'rgba(255, 200, 130, 0.35)');
  gradient.addColorStop(1, 'rgba(255, 180, 110, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 256);
  const material = new THREE.SpriteMaterial({
    map: new THREE.CanvasTexture(canvas),
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
    opacity: 0.7,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.setScalar(DISC_RADIUS * 0.75);
  return sprite;
}

function buildGrid(): THREE.LineSegments {
  const vertices: number[] = [];
  const x0 = gridToWorld(0, 0);
  const x1 = gridToWorld(GRID.cols, GRID.rows);
  for (let c = 0; c <= GRID.cols; c++) {
    const { x } = gridToWorld(c, 0);
    vertices.push(x, 0, x0.z, x, 0, x1.z);
  }
  for (let r = 0; r <= GRID.rows; r++) {
    const { z } = gridToWorld(0, r);
    vertices.push(x0.x, 0, z, x1.x, 0, z);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  const material = new THREE.LineBasicMaterial({ color: '#7fd8c8', transparent: true, opacity: 0.16, depthWrite: false });
  const grid = new THREE.LineSegments(geometry, material);
  grid.visible = false;
  return grid;
}

function buildSystems(data: GalaxyData) {
  const count = data.systems.length;
  const regionColor = new Map(data.regions.map((r) => [r.id, new THREE.Color(r.color)]));
  const worldSize = [0, 2.2, 1.6, 1.2, 0.8];
  const positions: THREE.Vector3[] = [];
  const position = new Float32Array(count * 3);
  const color = new Float32Array(count * 3);
  const size = new Float32Array(count);
  const tier = new Float32Array(count);

  data.systems.forEach((system, i) => {
    const { x, z } = gridToWorld(system.gx, system.gy);
    const p = new THREE.Vector3(x, system.h, z);
    positions.push(p);
    position.set([p.x, p.y, p.z], i * 3);
    const c = regionColor.get(system.region)!;
    color.set([c.r, c.g, c.b], i * 3);
    size[i] = worldSize[system.tier]!;
    tier[i] = system.tier;
  });

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(color, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geometry.setAttribute('aTier', new THREE.BufferAttribute(tier, 1));
  const lamps = new THREE.BufferAttribute(new Float32Array(count).fill(1), 1);
  geometry.setAttribute('aLamp', lamps);
  const uniforms = { uPxScale: { value: 1 }, uDpr: { value: 1 }, uDist: { value: 300 } };
  const points = new THREE.Points(geometry, pointsMaterial(SYSTEM_VERTEX, SYSTEM_FRAGMENT, uniforms));
  points.frustumCulled = false;
  points.renderOrder = 3;
  return { points, uniforms, positions, lamps };
}

export function buildGalaxyScene(data: GalaxyData, options: { lowPower: boolean; animate: boolean }): GalaxyScene {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#05070d');

  const dust = buildDust(options.lowPower ? 35000 : 75000, options.animate);
  const systems = buildSystems(data);
  const grid = buildGrid();
  const overlays = buildOverlays(data, systems.positions);
  const backdrop = buildBackdrop();
  const glow = buildCoreGlow();
  // Everything is transparent and centred on the origin, so draw order is set
  // by hand: shading first, then dust, lanes, systems and the route on top.
  backdrop.renderOrder = -1;
  dust.points.renderOrder = 1;
  glow.renderOrder = 1;
  scene.add(backdrop, overlays.regions, grid, dust.points, glow, overlays.lanes, systems.points, overlays.route);

  let [depth, was] = [0, -1];
  let out: ReadonlySet<number> = new Set();
  let settled = true;

  return {
    scene,
    positions: systems.positions,
    grid,
    overlays,
    update(time, cameraDist) {
      if (options.animate) dust.uniforms.uTime.value = time;
      systems.uniforms.uDist.value = cameraDist;
      const pass = was < 0 ? 0 : Math.min(0.25, time - was);
      was = time;
      if (settled) return;
      settled = true;
      const toward = (now: number, then: number, seconds: number) => {
        const step = options.animate ? pass / seconds : 1;
        const next = Math.abs(then - now) <= step ? then : now + Math.sign(then - now) * step;
        if (next !== then) settled = false;
        return next;
      };
      const { uShade } = dust.uniforms;
      uShade.value.w = toward(uShade.value.w, depth, 6);
      for (let i = 0; i < systems.lamps.count; i++) systems.lamps.setX(i, toward(systems.lamps.getX(i), out.has(i) ? 0 : 1, 1.6));
      systems.lamps.needsUpdate = true;
    },
    shade(at, deep, dark) {
      const { uShade } = dust.uniforms;
      if (at !== null) uShade.value.set(systems.positions[at]!.x, systems.positions[at]!.z, SHADE_RADIUS, uShade.value.w);
      settled = false;
      [depth, out] = [at === null ? 0 : deep, dark];
    },
    resize(heightPx, fovDeg, dpr) {
      const pxScale = (heightPx * dpr) / (2 * Math.tan(THREE.MathUtils.degToRad(fovDeg / 2)));
      dust.uniforms.uPxScale.value = pxScale;
      dust.uniforms.uMinPx.value = 1.2 * dpr;
      dust.uniforms.uMaxPx.value = 5 * dpr;
      systems.uniforms.uPxScale.value = pxScale;
      systems.uniforms.uDpr.value = dpr;
    },
  };
}
