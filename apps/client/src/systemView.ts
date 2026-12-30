import * as THREE from 'three';
import { beltMine, furniture } from './furniture.ts';
import { BELT_HALF, FIELD_SCALE, ORBIT_START, ORBIT_STEP, bodyAngle, createRng, type Body, type BodyKind, type SystemDetail, type Work } from '@galaxy/shared';
import { buildBackdrop, noDusk, type Dusk } from './scene.ts';

// The close-up is a diagram, not a scale model: orbits are evenly spaced and
// worlds are drawn far larger than they would be.
const BODY_SCALE = 1.7;
const STAR_SCALE = 6;

const FONT_FAMILY = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";

interface Look {
  /** Low ground, or the sea where `sea` is above zero. */
  a: string;
  b: string;
  c: string;
  atmosphere: string;
  /** Share of the surface below sea level. */
  sea: number;
  /** Size of the polar caps. */
  caps: number;
  /** 1 for banded gas giants. */
  bands: number;
  /** City lights on the night side. */
  lights: number;
  /** How strongly the sea glows by itself (lava). */
  glow: number;
}

const LOOKS: Record<BodyKind, Look> = {
  temperate: { a: '#1d4e89', b: '#3f7d3a', c: '#a08a5a', atmosphere: '#7fb4ff', sea: 0.5, caps: 0.12, bands: 0, lights: 0, glow: 0 },
  ocean: { a: '#134a8a', b: '#4f9a5a', c: '#d8cfa0', atmosphere: '#8fc6ff', sea: 0.7, caps: 0.08, bands: 0, lights: 0, glow: 0 },
  desert: { a: '#a86a34', b: '#d9a35c', c: '#f0d49a', atmosphere: '#ffcf9a', sea: 0, caps: 0, bands: 0, lights: 0, glow: 0 },
  ice: { a: '#8fb8e0', b: '#dcefff', c: '#ffffff', atmosphere: '#cfeaff', sea: 0.3, caps: 0.3, bands: 0, lights: 0, glow: 0 },
  lava: { a: '#ff5a1f', b: '#3a1d18', c: '#6b3a2c', atmosphere: '#ff7a3a', sea: 0.42, caps: 0, bands: 0, lights: 0, glow: 1 },
  jungle: { a: '#1f5f6b', b: '#1f6b2c', c: '#6f9f3f', atmosphere: '#9fffc0', sea: 0.35, caps: 0, bands: 0, lights: 0, glow: 0 },
  city: { a: '#3b3f4a', b: '#5a5f6e', c: '#8a8f9e', atmosphere: '#ffd9a0', sea: 0, caps: 0, bands: 0, lights: 1, glow: 0 },
  rocky: { a: '#6b4f3a', b: '#8a6a4d', c: '#b89a7a', atmosphere: '#c9a98a', sea: 0, caps: 0.06, bands: 0, lights: 0, glow: 0 },
  barren: { a: '#55524e', b: '#7d7a75', c: '#a8a49d', atmosphere: '#000000', sea: 0, caps: 0, bands: 0, lights: 0, glow: 0 },
  gas: { a: '#8a5a3a', b: '#c9a26b', c: '#e8d3a8', atmosphere: '#e8d3a8', sea: 0, caps: 0, bands: 1, lights: 0, glow: 0 },
};

const GAS_PALETTES: [string, string, string][] = [
  ['#8a5a3a', '#c9a26b', '#e8d3a8'],
  ['#3d5aa8', '#6f8fd9', '#a9c4ff'],
  ['#a8553d', '#d98f6f', '#f0c9a0'],
  ['#3d8a80', '#7fd0c0', '#c9f0e8'],
];

function lookFor(body: Body): Look {
  if (body.kind !== 'gas') return LOOKS[body.kind];
  const [a, b, c] = GAS_PALETTES[body.seed % GAS_PALETTES.length]!;
  return { ...LOOKS.gas, a, b, c, atmosphere: c };
}

/** Colour that stands for a body in lists and legends. */
export function bodyColor(body: Body): string {
  const look = lookFor(body);
  return look.sea >= 0.5 ? look.a : look.b;
}

const PLANET_VERTEX = /* glsl */ `
  varying vec3 vObject;
  varying vec3 vNormal;
  varying vec3 vWorld;
  void main() {
    vObject = position;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const PLANET_FRAGMENT = /* glsl */ `
  uniform vec3 uA;
  uniform vec3 uB;
  uniform vec3 uC;
  uniform vec3 uAtmosphere;
  uniform float uSea;
  uniform float uCaps;
  uniform float uBands;
  uniform float uLights;
  uniform float uGlow;
  uniform float uSeed;
  uniform float uDark;
  uniform float uLamps;
  uniform float uOut;
  varying vec3 vObject;
  varying vec3 vNormal;
  varying vec3 vWorld;

  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }
  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y),
      f.z);
  }
  float fbm(vec3 p) {
    float amplitude = 0.5;
    float sum = 0.0;
    for (int i = 0; i < 5; i++) {
      sum += amplitude * noise(p);
      p *= 2.02;
      amplitude *= 0.5;
    }
    return sum;
  }

  void main() {
    vec3 q = normalize(vObject);
    float n = smoothstep(0.25, 0.75, fbm(q * 2.4 + uSeed));
    float band = noise(vec3(q.y * 7.0 + (fbm(q * 3.0 + uSeed) - 0.5) * 1.3, uSeed * 3.1, 0.5));
    n = mix(n, band, uBands);

    float land = step(uSea, n);
    float t = (n - uSea) / max(1.0 - uSea, 0.001);
    vec3 dry = n < 0.5 ? mix(uA, uB, n * 2.0) : mix(uB, uC, (n - 0.5) * 2.0);
    vec3 landColor = uSea > 0.0 ? mix(uB, uC, smoothstep(0.0, 0.9, t)) : dry;
    vec3 seaColor = mix(uA * 0.55, uA, n / max(uSea, 0.001));
    vec3 color = mix(seaColor, landColor, land);

    float cap = uCaps > 0.0 ? smoothstep(1.0 - uCaps - 0.05, 1.0 - uCaps + 0.03, abs(q.y) + (n - 0.5) * 0.12) : 0.0;
    color = mix(color, vec3(0.94, 0.97, 1.0), cap);

    // The suns sit at the origin, so light always comes from there.
    vec3 toSun = normalize(-vWorld);
    float sun = dot(vNormal, toSun);
    float diffuse = max(sun, 0.0);
    // Under the Tide a sun gives less light than it should, and a colder one.
    diffuse *= 1.0 - 0.62 * uDark;
    vec3 lit = color * (0.09 + diffuse);
    lit = mix(lit, dot(lit, vec3(0.3, 0.5, 0.2)) * vec3(0.62, 0.92, 1.08), 0.55 * uDark);

    lit += uGlow * (1.0 - land) * uA * 0.9;
    float night = smoothstep(0.15, -0.1, sun);
    // They go out a quarter of the world at a time.
    float lamps = max(uLights, uLamps) * step(uOut, 0.001 + 0.998 * noise(q * 3.1 + uSeed * 1.7));
    if (lamps > 0.0 && night > 0.0) lit += 1.25 * lamps * night * vec3(1.0, 0.82, 0.5) * smoothstep(0.46, 0.7, noise(q * 11.0 + uSeed)) * smoothstep(0.42, 0.66, noise(q * 58.0 + uSeed));

    vec3 toCamera = normalize(cameraPosition - vWorld);
    float rim = pow(1.0 - max(dot(vNormal, toCamera), 0.0), 3.0);
    lit += uAtmosphere * rim * (0.2 + diffuse * 0.6);

    gl_FragColor = vec4(lit, 1.0);
  }
`;

function planetMaterial(look: Look, seed: number, dusk: Dusk): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: PLANET_VERTEX,
    fragmentShader: PLANET_FRAGMENT,
    uniforms: {
      uA: { value: new THREE.Color(look.a) },
      uB: { value: new THREE.Color(look.b) },
      uC: { value: new THREE.Color(look.c) },
      uAtmosphere: { value: new THREE.Color(look.atmosphere) },
      uSea: { value: look.sea },
      uCaps: { value: look.caps },
      uBands: { value: look.bands },
      uLights: { value: look.lights },
      uGlow: { value: look.glow },
      uSeed: { value: seed * 0.37 },
      uDark: dusk.uDark,
      uLamps: { value: 0 },
      uOut: { value: 0 },
    },
  });
}

function glowSprite(color: string, size: number): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  // Falls off fast and then slowly, as light does, with no edge to it.
  for (let i = 0; i <= 16; i++) gradient.addColorStop(i / 16, `rgba(255, 255, 255, ${((1 - i / 16) ** 3.2).toFixed(4)})`);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const material = new THREE.SpriteMaterial({
    map: new THREE.CanvasTexture(canvas),
    color,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.setScalar(size);
  return sprite;
}

/** What a sun turns towards under the Tide. */
const COLD = new THREE.Color('#5f8fa0');
/** The finest of what is in a belt. */
const GRIT = '#9a917f';

/** Lets the dark come on and lift slowly, and lamps go out. What is so when a view opens is so at once. */
function duskFall(dusk: Dusk, animate: boolean) {
  let [dark, out, lamps] = [0, 0, 0];
  let [was, begun, dirty] = [-1, false, false];
  const fall = {
    /** How much of the light of lamps there is to be seen, and how much of it has gone out. */
    lamps: 0,
    out: 0,
    toward(depth: number, from: { x: number; z: number } | null, state: 'none' | 'lit' | 'out'): void {
      [dark, lamps, out] = [depth, state === 'none' ? 0 : 1, state === 'out' ? 1 : 0];
      if (from) dusk.uFrom.value.set(from.x, 0.12, from.z).normalize();
      if (!begun) [dusk.uDark.value, fall.lamps, fall.out] = [dark, lamps, out];
      begun = dirty = true;
    },
    /** Lets time go by. Says whether anything has changed. */
    pass(time: number): boolean {
      const gone = was < 0 ? 0 : Math.min(0.25, time - was);
      was = time;
      if (!dirty) return false;
      dirty = false;
      const near = (now: number, then: number, seconds: number) => {
        const step = animate ? gone / seconds : 1;
        if (Math.abs(then - now) <= step) return then;
        dirty = true;
        return now + Math.sign(then - now) * step;
      };
      dusk.uDark.value = near(dusk.uDark.value, dark, 9);
      fall.lamps = near(fall.lamps, lamps, 3);
      fall.out = near(fall.out, out, 7);
      return true;
    },
  };
  return fall;
}

/** Colours of the clouds behind a system: most of it, and what it shades into. */
const SKIES = [['#1b3fae', '#6a2bb8'], ['#7a2350', '#2b2f9e'], ['#0f6a80', '#1f3f9a'], ['#7a3f18', '#5a1f5f'], ['#4a2aa8', '#0f6f8a'], ['#1a6a4c', '#1b3f8a']] as const;

/**
 * Faint clouds of light far behind everything, different in every system.
 * Worked out once, on a small image: they are soft, so it need not be a large
 * one, and drawing them then costs next to nothing.
 */
function nebula(seed: number, dusk: Dusk): THREE.Mesh {
  const rng = createRng(seed);
  const [width, height] = [192, 96];
  const [near, far] = SKIES[rng.int(SKIES.length)]!.map((color) => new THREE.Color(color)) as [THREE.Color, THREE.Color];
  const lattice = Float32Array.from({ length: 4096 }, () => rng.next());
  const at = (x: number, y: number, z: number) => lattice[((x & 15) << 8) | ((y & 15) << 4) | (z & 15)]!;
  const soft = (t: number) => t * t * (3 - 2 * t);
  const noise = (x: number, y: number, z: number): number => {
    const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
    const [u, v, w] = [soft(x - i), soft(y - j), soft(z - k)];
    const row = (dj: number, dk: number) => at(i, j + dj, k + dk) * (1 - u) + at(i + 1, j + dj, k + dk) * u;
    return (row(0, 0) * (1 - v) + row(1, 0) * v) * (1 - w) + (row(0, 1) * (1 - v) + row(1, 1) * v) * w;
  };
  const cloud = (x: number, y: number, z: number) => noise(x, y, z) * 0.5 + noise(x * 2.1, y * 2.1, z * 2.1) * 0.27 + noise(x * 4.3, y * 4.3, z * 4.3) * 0.15 + noise(x * 8.7, y * 8.7, z * 8.7) * 0.08;
  const mixed = new THREE.Color();
  const pixels = new Uint16Array(width * height * 4);
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      const [a, up] = [(col / width) * Math.PI * 2, ((row + 0.5) / height - 0.5) * Math.PI];
      const [x, y, z] = [Math.cos(up) * Math.cos(a) * 1.7 + 5, Math.sin(up) * 1.7 + 5, Math.cos(up) * Math.sin(a) * 1.7 + 5];
      const bright = Math.min(1, Math.max(0, (cloud(x, y, z) - 0.44) / 0.34)) ** 1.6 * 0.24;
      const shade = soft(Math.min(1, Math.max(0, (noise(x * 1.3 + 7, y * 1.3, z * 1.3) - 0.25) * 2)));
      // Kept as the screen wants it, so that nothing is left to work out for every pixel of every frame.
      mixed.copy(near).lerp(far, shade).multiplyScalar(bright);
      mixed.setRGB(mixed.r + 0.0012, mixed.g + 0.0016, mixed.b + 0.004).convertLinearToSRGB();
      [mixed.r, mixed.g, mixed.b, 1].forEach((value, i) => (pixels[(row * width + col) * 4 + i] = THREE.DataUtils.toHalfFloat(value)));
    }
  }
  const map = new THREE.DataTexture(pixels, width, height, THREE.RGBAFormat, THREE.HalfFloatType);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.wrapS = THREE.RepeatWrapping;
  map.needsUpdate = true;
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    uniforms: { map: { value: map }, uDark: dusk.uDark, uFrom: dusk.uFrom },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWay;
      void main() {
        vUv = uv;
        vWay = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    // A little noise, finer than one step of colour, keeps such dark shades from showing in bands.
    fragmentShader: /* glsl */ `
      uniform sampler2D map;
      uniform float uDark;
      uniform vec3 uFrom;
      varying vec2 vUv;
      varying vec3 vWay;
      void main() {
        float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        vec3 sky = texture2D(map, vUv).rgb;
        // The colour goes out of it, and then the light, most on the side the dark comes from.
        float side = dot(normalize(vWay), uFrom) * 0.5 + 0.5;
        sky = mix(sky, dot(sky, vec3(0.33)) * vec3(0.3, 0.75, 1.0), min(1.0, uDark * 1.3));
        sky *= 1.0 - clamp(uDark * (0.55 + 0.75 * side), 0.0, 0.94);
        gl_FragColor = vec4(sky + (grain - 0.5) / 255.0, 1.0);
      }
    `,
  });
  material.addEventListener('dispose', () => map.dispose());
  const sky = new THREE.Mesh(new THREE.SphereGeometry(3000, 32, 16), material);
  sky.renderOrder = -1;
  return sky;
}

function circle(radius: number, color: string, opacity: number): THREE.LineLoop {
  const vertices: number[] = [];
  const steps = 160;
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    vertices.push(Math.cos(a) * radius, 0, Math.sin(a) * radius);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  return new THREE.LineLoop(geometry, new THREE.LineBasicMaterial({ color, transparent: true, opacity }));
}

/**
 * An asteroid belt: rocks that ships weave between, in a haze of smaller ones.
 * It is as wide as the space in which it does ships harm; see belt.ts.
 */
function belt(radius: number, seed: number, dusk: Dusk): THREE.Object3D {
  const rng = createRng(seed);
  const half = BELT_HALF * FIELD_SCALE;
  const group = new THREE.Group();
  // Thickest along the middle, and nothing beyond the edge.
  const across = () => Math.max(-1, Math.min(1, rng.gauss() * 0.45)) * half;
  const count = Math.round(radius * 34);
  const position = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const [a, r] = [rng.range(0, Math.PI * 2), radius + across()];
    position.set([Math.cos(a) * r, rng.gauss() * 0.4, Math.sin(a) * r], i * 3);
  }
  const dust = new THREE.BufferGeometry();
  dust.setAttribute('position', new THREE.BufferAttribute(position, 3));
  group.add(new THREE.Points(dust, new THREE.PointsMaterial({ color: GRIT, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0.6, depthWrite: false })));

  // One lump, with its faces flat, turned and stretched differently for each rock.
  const lump = new THREE.IcosahedronGeometry(1, 1);
  const corners = lump.getAttribute('position');
  for (let i = 0; i < corners.count; i++) {
    const [x, y, z] = [corners.getX(i), corners.getY(i), corners.getZ(i)];
    // From where the corner is, so that faces that share it still meet.
    const k = 0.82 + 0.3 * Math.abs(Math.sin(x * 5.1 + y * 3.7 + z * 7.3));
    corners.setXYZ(i, x * k, y * k, z * k);
  }
  lump.computeVertexNormals();
  const rocks = new THREE.InstancedMesh(lump, new THREE.ShaderMaterial({
    uniforms: { uDark: dusk.uDark },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vWorld;
      varying vec3 vTone;
      void main() {
        vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        vNormal = mat3(modelMatrix) * mat3(instanceMatrix) * normal;
        vTone = instanceColor;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    // Lit by the suns, which sit at the origin.
    fragmentShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vWorld;
      varying vec3 vTone;
      uniform float uDark;
      void main() {
        float sun = max(dot(normalize(vNormal), normalize(-vWorld)), 0.0) * (1.0 - 0.62 * uDark);
        gl_FragColor = vec4(mix(vTone, vTone * vec3(0.6, 0.85, 1.0), uDark) * (0.16 + 1.05 * sun), 1.0);
      }
    `,
  }), Math.round(radius * 7));
  const at = new THREE.Object3D();
  const tone = new THREE.Color();
  for (let i = 0; i < rocks.count; i++) {
    const [a, r] = [rng.range(0, Math.PI * 2), radius + across()];
    const size = 0.09 + 0.34 * rng.next() ** 3;
    at.position.set(Math.cos(a) * r, rng.gauss() * 0.3, Math.sin(a) * r);
    at.rotation.set(rng.range(0, 6.3), rng.range(0, 6.3), rng.range(0, 6.3));
    at.scale.set(size * rng.range(0.7, 1.3), size * rng.range(0.6, 1), size);
    at.updateMatrix();
    rocks.setMatrixAt(i, at.matrix);
    rocks.setColorAt(i, tone.set('#a0917c').lerp(new THREE.Color('#5d5a5e'), rng.next()));
  }
  // They are all round the suns, so there is no telling from one place whether any is in view.
  rocks.frustumCulled = false;
  group.add(rocks);
  return group;
}

export interface SystemLabelState {
  hover: number;
  focus: number;
  /** The world being scanned and how far along that is, from 0 to 1. */
  scan?: { body: number; share: number } | null;
}

export interface SystemView {
  scene: THREE.Scene;
  /** Radius of the outermost orbit, for framing the whole system. */
  extent: number;
  /** Current world position of a body (a fresh vector). */
  bodyPosition(index: number): THREE.Vector3;
  /** Drawn radius of a body, in world units. */
  bodyRadius(index: number): number;
  /** Index of the system's main world among its bodies. */
  mainIndex: number;
  /** Where the system's main world was last drawn on the canvas, and how big, or null if it is out of view. */
  mainWorld(): { x: number; y: number; r: number } | null;
  /** How far above the plane something at a place must fly to clear the world or sun there. */
  clearance(x: number, z: number): number;
  sunColor: string;
  /** Turns the worlds and moves the suns and moons. `time` is in seconds. */
  update(time: number): void;
  drawLabels(canvas: HTMLCanvasElement, camera: THREE.PerspectiveCamera, dpr: number, state: SystemLabelState): void;
  /** Index of the body under a canvas position, or -1. Uses the last drawn frame. `exact` leaves out near misses. */
  pick(x: number, y: number, exact?: boolean): number;
  /** Shows what is built on each world and in the belt, and cities by their lights at night. */
  furnish(works: readonly Work[]): void;
  /** How dark the Tide has made it, from 0 to 1, which way it comes from on the map if there is telling, and whether the people who live here have lamps of their own, lit or gone out. It comes and goes slowly, but at first. */
  darken(dark: number, from: { x: number; z: number } | null, lamps: 'none' | 'lit' | 'out'): void;
  dispose(): void;
}

export function buildSystemView(detail: SystemDetail, options: { animate: boolean }): SystemView {
  const scene = new THREE.Scene();
  const dusk = noDusk();
  const falls = duskFall(dusk, options.animate);
  scene.add(nebula(detail.bodies[0]!.seed, dusk), buildBackdrop(dusk));

  const sphere = new THREE.SphereGeometry(1, 48, 24);

  // Suns: one at the centre, or a close group circling it.
  const starMeshes = detail.stars.map((star, i) => {
    const radius = star.radius * STAR_SCALE * (detail.stars.length > 1 ? 0.7 : 1);
    const mesh = new THREE.Mesh(sphere, new THREE.MeshBasicMaterial({ color: star.color }));
    mesh.scale.setScalar(radius);
    const glow = glowSprite(star.color, 7);
    mesh.add(glow);
    scene.add(mesh);
    return { mesh, glow, color: new THREE.Color(star.color), radius, offset: detail.stars.length === 1 ? 0 : i === 2 ? 11 : 5.5, phase: i * Math.PI };
  });

  const moonMaterial = planetMaterial(LOOKS.barren, 3, dusk);
  const bodies = detail.bodies.map((body, index) => {
    const orbit = ORBIT_START + index * ORBIT_STEP;
    const radius = body.radius * BODY_SCALE;
    const look = lookFor(body);
    scene.add(circle(orbit, body.main ? '#ffcf70' : '#8ea6c9', body.main ? 0.4 : 0.16));

    const pivot = new THREE.Group();
    const globe = new THREE.Mesh(sphere, planetMaterial(look, body.seed, dusk));
    globe.scale.setScalar(radius);
    // A slight axial tilt, different for each world.
    const tilt = new THREE.Group();
    tilt.rotation.z = ((body.seed % 50) / 50 - 0.5) * 0.7;
    tilt.add(globe);
    pivot.add(tilt);

    if (body.rings) {
      const ringGeometry = new THREE.RingGeometry(radius * 1.35, radius * 2.0, 72);
      ringGeometry.rotateX(-Math.PI / 2);
      const ring = new THREE.Mesh(
        ringGeometry,
        new THREE.MeshBasicMaterial({ color: look.c, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false }),
      );
      tilt.add(ring);
    }

    const moons = Array.from({ length: Math.min(body.moons, 4) }, (_, m) => {
      const moon = new THREE.Mesh(sphere, moonMaterial);
      moon.scale.setScalar(0.24 + ((body.seed + m * 7) % 5) * 0.045);
      pivot.add(moon);
      return { mesh: moon, distance: radius * (body.rings ? 2.3 : 1.7) + m * 0.95, phase: (body.seed + m * 2.4) % 6.28, speed: 0.9 / (1 + m * 0.6) };
    });

    scene.add(pivot);
    // Worlds keep their places, which are the same for everyone: a Cutter has to fly to one to scan it. They turn, and their moons go round.
    const angle = bodyAngle(detail, index);
    return { body, orbit, radius, pivot, globe, moons, position: new THREE.Vector3(Math.cos(angle) * orbit, 0, Math.sin(angle) * orbit) };
  });

  const rocks = detail.beltAfter === null ? null : belt(ORBIT_START + (detail.beltAfter + 0.5) * ORBIT_STEP, detail.bodies[0]!.seed + 17, dusk);
  if (rocks) scene.add(rocks);
  const grit = rocks?.children[0] as THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial> | undefined;

  // The belt's own mine stands where the belt is nearest to the main world.
  const mainAt = Math.max(0, detail.bodies.findIndex((body) => body.main));
  const beltSpot = new THREE.Group();
  if (detail.beltAfter !== null) {
    const [angle, out] = [bodyAngle(detail, mainAt), ORBIT_START + (detail.beltAfter + 0.5) * ORBIT_STEP];
    beltSpot.position.set(Math.cos(angle) * out, 0.6, Math.sin(angle) * out);
    scene.add(beltSpot);
  }
  let furnished = '';
  const standing: THREE.Group[] = [];

  const projected = bodies.map(() => ({ x: 0, y: 0, r: 0, visible: false }));
  const v = new THREE.Vector3();

  const view: SystemView = {
    scene,
    extent: ORBIT_START + Math.max(0, bodies.length - 1) * ORBIT_STEP,
    // The one after the last world is the asteroid belt, where its mine stands.
    bodyPosition: (index) => (bodies[index] ?? beltSpot).position.clone(),
    bodyRadius: (index) => bodies[index]?.radius ?? 1.4,
    mainIndex: Math.max(0, detail.bodies.findIndex((body) => body.main)),
    mainWorld() {
      const main = Math.max(0, detail.bodies.findIndex((body) => body.main));
      const p = projected[main];
      return p?.visible ? { x: p.x, y: p.y, r: p.r } : null;
    },

    sunColor: detail.stars[0]!.color,
    clearance(x, z) {
      let up = 0;
      const over = (at: THREE.Vector3, radius: number) => {
        const near = 1 - (Math.hypot(at.x - x, at.z - z) / (radius * 1.6)) ** 2;
        // Rises gently over the edge, and stays outside the ball all the way across.
        if (near > 0) up = Math.max(up, radius * 1.15 * near * near);
      };
      for (const { position, radius } of bodies) over(position, radius + 1.2);
      for (const { mesh, radius } of starMeshes) over(mesh.position, radius + 2);
      return up;
    },

    darken(dark, from, lamps) {
      falls.toward(dark, from, lamps);
    },

    update(time) {
      const t = options.animate ? time : 0;
      if (falls.pass(time)) {
        const { value } = dusk.uDark;
        for (const { mesh, glow, color } of starMeshes) {
          // Something comes between the sun and everything else, until only its edge is left.
          const covered = THREE.MathUtils.smoothstep(value, 0.4, 1);
          mesh.material.color.copy(color).lerp(COLD, value * 0.6).multiplyScalar((1 - 0.3 * value) * (1 - 0.97 * covered));
          glow.material.color.copy(color).lerp(COLD, value * 0.45).multiplyScalar(1 - 0.35 * value);
        }
        grit?.material.color.set(GRIT).multiplyScalar(1 - 0.7 * value);
        bodies.forEach(({ body, globe }) => {
          const { uLamps, uOut } = globe.material.uniforms;
          uLamps!.value = body.main ? falls.lamps * 0.55 : 0;
          uOut!.value = falls.out;
        });
      }
      for (const star of starMeshes) {
        const a = star.phase + t * 0.25;
        star.mesh.position.set(Math.cos(a) * star.offset, 0, Math.sin(a) * star.offset);
      }
      for (const item of bodies) {
        item.pivot.position.copy(item.position);
        item.globe.rotation.y = item.body.seed + t * 0.12;
        for (const moon of item.moons) {
          const m = moon.phase + t * moon.speed;
          moon.mesh.position.set(Math.cos(m) * moon.distance, Math.sin(m) * moon.distance * 0.12, Math.sin(m) * moon.distance);
        }
      }
    },

    drawLabels(canvas, camera, dpr, state) {
      const ctx = canvas.getContext('2d')!;
      const width = canvas.width / dpr;
      const height = canvas.height / dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      const pxPerUnit = height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));

      bodies.forEach((item, i) => {
        const p = projected[i]!;
        const depth = v.copy(item.position).applyMatrix4(camera.matrixWorldInverse).z;
        v.copy(item.position).project(camera);
        p.visible = depth < 0 && v.z < 1;
        p.x = (v.x * 0.5 + 0.5) * width;
        p.y = (-v.y * 0.5 + 0.5) * height;
        p.r = depth < 0 ? (item.radius * pxPerUnit) / -depth : 0;
        if (!p.visible) return;

        const emphasised = i === state.focus || i === state.hover;
        ctx.font = `${item.body.main || emphasised ? '600 13px' : '400 12px'} ${FONT_FAMILY}`;
        const x = p.x + p.r + 8;
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(3, 4, 10, 0.85)';
        ctx.strokeText(item.body.name, x, p.y);
        ctx.fillStyle = item.body.main ? '#ffcf70' : emphasised ? '#ffffff' : '#b3c0d4';
        ctx.fillText(item.body.name, x, p.y);

        if (state.scan?.body === i) {
          const around = Math.max(12, p.r + 9);
          ctx.strokeStyle = '#7ff0dc';
          ctx.lineWidth = 1;
          ctx.globalAlpha = 0.35;
          ctx.beginPath();
          ctx.arc(p.x, p.y, around, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 1;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(p.x, p.y, around, -Math.PI / 2, -Math.PI / 2 + state.scan.share * Math.PI * 2);
          ctx.stroke();
          // A line passing down over it, there and back.
          const sweep = Math.sin(state.scan.share * Math.PI * 6) * p.r;
          const wide = Math.sqrt(Math.max(0, p.r ** 2 - sweep ** 2));
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(p.x - wide, p.y + sweep);
          ctx.lineTo(p.x + wide, p.y + sweep);
          ctx.stroke();
        }

        // Up close the world speaks for itself; a ring would only crowd it.
        if (emphasised && (i === state.hover || p.r < 28)) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r + 5, 0, Math.PI * 2);
          ctx.strokeStyle = i === state.focus ? '#7ff0dc' : 'rgba(238, 243, 251, 0.8)';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      });
    },


    furnish(works) {
      const key = JSON.stringify(works.map(({ body, kind, level, hurt }) => [body, kind, level, hurt]));
      if (key === furnished) return;
      furnished = key;
      // Their shapes and paint are shared, so there is nothing else to let go of.
      for (const group of standing.splice(0)) group.removeFromParent();
      const add = (group: THREE.Group, to: THREE.Object3D) => {
        to.add(group);
        standing.push(group);
      };
      bodies.forEach((item, i) => {
        const here = works.filter((work) => work.body === i);
        const city = here.find((work) => work.kind === 'city' && !work.hurt);
        item.globe.material.uniforms.uLights!.value = Math.max(lookFor(item.body).lights, city ? city.level * 0.3 : 0);
        if (here.length > 0) add(furniture(here, item.body.seed), item.globe);
      });
      const mine = works.find((work) => work.body === bodies.length);
      if (mine) add(beltMine(mine), beltSpot);
    },

    pick(x, y, exact = false) {
      let best = -1;
      let bestDistance = Infinity;
      projected.forEach((p, i) => {
        if (!p.visible) return;
        const d = Math.hypot(p.x - x, p.y - y);
        if (d <= (exact ? Math.max(9, p.r) : Math.max(14, p.r + 6)) && d < bestDistance) {
          bestDistance = d;
          best = i;
        }
      });
      return best;
    },

    dispose() {
      for (const group of standing.splice(0)) group.removeFromParent();
      scene.traverse((object) => {
        const mesh = object as THREE.Mesh;
        mesh.geometry?.dispose();
        const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
        for (const m of Array.isArray(material) ? material : material ? [material] : []) {
          (m as THREE.SpriteMaterial).map?.dispose();
          m.dispose();
        }
      });
    },
  };

  view.update(0);
  return view;
}

/**
 * Empty space, for a signal: no suns or worlds, only dust to tell speed by and
 * one far star to see by. It has a middle, where ships arrive, which stands in
 * for the main world.
 */
export function buildSpaceView(seed: number): SystemView {
  const scene = new THREE.Scene();
  const dusk = noDusk();
  const falls = duskFall(dusk, true);
  scene.add(nebula(seed, dusk), buildBackdrop(dusk));
  const rng = createRng(seed);
  // Light comes from where a system's suns would be, a long way off.
  const middle = new THREE.Vector3(260, 0, 150);
  const star = glowSprite('#cfe0ff', 26);
  star.position.set(-420, 60, -240);
  scene.add(star);
  const dust = new THREE.BufferGeometry();
  const reach = 210 * FIELD_SCALE;
  dust.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 420 }, () => {
    const [a, r] = [rng.range(0, Math.PI * 2), Math.sqrt(rng.next()) * reach];
    return [middle.x + Math.cos(a) * r, rng.gauss() * 1.6 - 1, middle.z + Math.sin(a) * r];
  }).flat(), 3));
  scene.add(new THREE.Points(dust, new THREE.PointsMaterial({ color: '#8fa6c9', size: 1.3, sizeAttenuation: false, transparent: true, opacity: 0.55, depthWrite: false })));
  return {
    scene,
    extent: 40,
    bodyPosition: () => middle.clone(),
    bodyRadius: () => 1,
    mainIndex: 0,
    mainWorld: () => null,
    clearance: () => 0,
    sunColor: '#dfe9ff',
    darken: (dark, from) => falls.toward(dark, from, 'none'),
    update: (time) => void falls.pass(time),
    drawLabels(canvas, _camera, dpr) {
      const ctx = canvas.getContext('2d')!;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);
    },
    furnish: () => {},
    pick: () => -1,
    dispose() {
      scene.traverse((object) => {
        const mesh = object as THREE.Mesh;
        mesh.geometry?.dispose();
        const material = mesh.material as THREE.Material | undefined;
        (material as THREE.SpriteMaterial | undefined)?.map?.dispose();
        material?.dispose();
      });
    },
  };
}
