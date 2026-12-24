import * as THREE from 'three';
import { createRng, type Body, type BodyKind, type SystemDetail } from '@galaxy/shared';
import { buildBackdrop } from './scene.ts';

// The close-up is a diagram, not a scale model: orbits are evenly spaced and
// worlds are drawn far larger than they would be.
const ORBIT_START = 22;
const ORBIT_STEP = 16;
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
    vec3 lit = color * (0.09 + diffuse);

    lit += uGlow * (1.0 - land) * uA * 0.9;
    float night = smoothstep(0.15, -0.1, sun);
    lit += uLights * night * vec3(1.0, 0.82, 0.5) * smoothstep(0.55, 0.75, noise(q * 14.0 + uSeed));

    vec3 toCamera = normalize(cameraPosition - vWorld);
    float rim = pow(1.0 - max(dot(vNormal, toCamera), 0.0), 3.0);
    lit += uAtmosphere * rim * (0.2 + diffuse * 0.6);

    gl_FragColor = vec4(lit, 1.0);
  }
`;

function planetMaterial(look: Look, seed: number): THREE.ShaderMaterial {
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
    },
  });
}

function glowSprite(color: string, size: number): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
  gradient.addColorStop(0.2, 'rgba(255, 255, 255, 0.45)');
  gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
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

/** A ring of rocks, drawn at a fixed pixel size so they stay specks up close. */
function belt(radius: number, seed: number): THREE.Points {
  const rng = createRng(seed);
  const count = 1400;
  const position = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const a = rng.range(0, Math.PI * 2);
    const r = radius + rng.gauss() * 1.6;
    position.set([Math.cos(a) * r, rng.gauss() * 0.35, Math.sin(a) * r], i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  const material = new THREE.PointsMaterial({ color: '#9a917f', size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0.7, depthWrite: false });
  return new THREE.Points(geometry, material);
}

export interface SystemLabelState {
  hover: number;
  focus: number;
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
  /** Moves everything along its orbit. `time` is in seconds. */
  update(time: number): void;
  drawLabels(canvas: HTMLCanvasElement, camera: THREE.PerspectiveCamera, dpr: number, state: SystemLabelState): void;
  /** Index of the body under a canvas position, or -1. Uses the last drawn frame. */
  pick(x: number, y: number): number;
  dispose(): void;
}

export function buildSystemView(detail: SystemDetail, options: { animate: boolean }): SystemView {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#03040a');
  scene.add(buildBackdrop());

  const sphere = new THREE.SphereGeometry(1, 48, 24);

  // Suns: one at the centre, or a close group circling it.
  const starMeshes = detail.stars.map((star, i) => {
    const radius = star.radius * STAR_SCALE * (detail.stars.length > 1 ? 0.7 : 1);
    const mesh = new THREE.Mesh(sphere, new THREE.MeshBasicMaterial({ color: star.color }));
    mesh.scale.setScalar(radius);
    mesh.add(glowSprite(star.color, 7));
    scene.add(mesh);
    return { mesh, radius, offset: detail.stars.length === 1 ? 0 : i === 2 ? 11 : 5.5, phase: i * Math.PI };
  });

  const moonMaterial = planetMaterial(LOOKS.barren, 3);
  const bodies = detail.bodies.map((body, index) => {
    const orbit = ORBIT_START + index * ORBIT_STEP;
    const radius = body.radius * BODY_SCALE;
    const look = lookFor(body);
    scene.add(circle(orbit, body.main ? '#ffcf70' : '#8ea6c9', body.main ? 0.4 : 0.16));

    const pivot = new THREE.Group();
    const globe = new THREE.Mesh(sphere, planetMaterial(look, body.seed));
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
    // Inner worlds orbit faster, as real ones do.
    return { body, orbit, radius, pivot, globe, moons, speed: 0.11 / Math.pow(1 + index, 1.2), position: new THREE.Vector3() };
  });

  if (detail.beltAfter !== null) {
    scene.add(belt(ORBIT_START + (detail.beltAfter + 0.5) * ORBIT_STEP, detail.bodies[0]!.seed + 17));
  }

  const projected = bodies.map(() => ({ x: 0, y: 0, r: 0, visible: false }));
  const v = new THREE.Vector3();

  const view: SystemView = {
    scene,
    extent: ORBIT_START + Math.max(0, bodies.length - 1) * ORBIT_STEP,
    bodyPosition: (index) => bodies[index]!.position.clone(),
    bodyRadius: (index) => bodies[index]!.radius,
    mainIndex: Math.max(0, detail.bodies.findIndex((body) => body.main)),
    mainWorld() {
      const main = Math.max(0, detail.bodies.findIndex((body) => body.main));
      const p = projected[main];
      return p?.visible ? { x: p.x, y: p.y, r: p.r } : null;
    },

    update(time) {
      const t = options.animate ? time : 0;
      for (const star of starMeshes) {
        const a = star.phase + t * 0.25;
        star.mesh.position.set(Math.cos(a) * star.offset, 0, Math.sin(a) * star.offset);
      }
      for (const item of bodies) {
        const a = item.body.phase * Math.PI * 2 + t * item.speed;
        item.position.set(Math.cos(a) * item.orbit, 0, Math.sin(a) * item.orbit);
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

    pick(x, y) {
      let best = -1;
      let bestDistance = Infinity;
      projected.forEach((p, i) => {
        if (!p.visible) return;
        const d = Math.hypot(p.x - x, p.y - y);
        if (d <= Math.max(14, p.r + 6) && d < bestDistance) {
          bestDistance = d;
          best = i;
        }
      });
      return best;
    },

    dispose() {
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
