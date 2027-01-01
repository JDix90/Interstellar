import * as THREE from 'three';
import { FIELD_SCALE, createRng, endsOf, hashString, type Cover, type Dust, type Fit, type GreatWreck } from '@galaxy/shared';
import { tint } from './effects.ts';
import { WRECKS, buildCraft, darkLook, type Craft, type CraftMesh } from './models.ts';

// The places there are to fight in, as they look: clouds of dust lit by the
// star, wrecks of great old ships, and what battles have left. Where each of
// them begins and ends is as the rules have it: see places.ts in the shared
// rules. On small devices there is less in a cloud, but its edge is the same.

/** How dust looks by itself, before any light falls on it. */
const DUST_COLOR = '#8d8073';
/** How wide the body of a wreck is either way, and how far ships rise to pass over it, in map units. */
const WRECK_WIDE = 2;
const WRECK_HIGH = 2.3;
/** How much of a cloud there is of each thing: what shows its body, and the specks in it. */
const MANY = { veils: 30, specks: 380 };
const FEW = { veils: 11, specks: 110 };
/** What lies in the wreck a battle has left, if nothing more is known of who was there. */
const LOST: readonly Craft[] = ['cutter', 'lance', 'bulwark', 'cutter', 'runner', 'tender'] satisfies Fit[];

/** What goes into how the wreck of a battle looks. It is the same as any other to whoever takes cover there. */
export interface Lost {
  lost: number;
  /** Whether raiders were among them. */
  raiders: boolean;
}

/** A soft round cloud, worked out once: thicker in the middle, and uneven. */
function puffMap(): THREE.DataTexture {
  const size = 64;
  const rng = createRng(77);
  const lattice = Float32Array.from({ length: 1024 }, () => rng.next());
  const at = (x: number, y: number) => lattice[((y & 31) << 5) | (x & 31)]!;
  const soft = (t: number) => t * t * (3 - 2 * t);
  const noise = (x: number, y: number) => {
    const [i, j] = [Math.floor(x), Math.floor(y)];
    const [u, v] = [soft(x - i), soft(y - j)];
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
  };
  const pixels = new Uint8Array(size * size * 4);
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      const [x, y] = [(col + 0.5) / size, (row + 0.5) / size];
      const out = Math.hypot(x - 0.5, y - 0.5) * 2;
      const grain = noise(x * 5, y * 5) * 0.55 + noise(x * 11 + 3, y * 11) * 0.3 + noise(x * 23, y * 23 + 7) * 0.15;
      const body = soft(Math.max(0, Math.min(1, (1 - out) * 1.25))) * Math.max(0, Math.min(1, (grain - 0.22) * 1.9));
      pixels.set([Math.round((0.6 + 0.6 * grain) ** (1 / 2.2) * 200), 0, 0, Math.round(body * 255)], (row * size + col) * 4);
    }
  }
  const map = new THREE.DataTexture(pixels, size, size, THREE.RGBAFormat);
  map.magFilter = map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return map;
}

type Shared = Record<'uTime' | 'uSun' | 'uLight' | 'uDark' | 'uPx', { value: unknown }> & { uTime: { value: number }; uSun: { value: THREE.Vector3 }; uLight: { value: THREE.Color }; uDark: { value: number }; uPx: { value: number } };

/**
 * How much light of the star gets to somewhere in a cloud, and what colour it
 * has there, ready for the screen. It is worked out at the corners of things
 * and not for every pixel, as a cloud near the camera covers all of it many
 * times over.
 */
const LIT = /* glsl */ `
  uniform vec3 uSun;
  uniform vec3 uLight;
  uniform float uDark;
  vec3 lit(vec3 paint, vec3 from, vec3 middle, float reach) {
    float side = dot(normalize(from - middle + vec3(0.0, 0.001, 0.0)), normalize(uSun - middle)) * min(1.0, length(from - middle) / reach);
    return pow(paint * (0.3 + uLight * (0.5 + 0.75 * side)) * (1.0 - 0.6 * uDark), vec3(1.0 / 2.2));
  }
`;

/** One cloud of dust: its soft body, the specks in it, and a faint line where it begins. */
function buildDustCloud(cloud: Dust, seed: number, map: THREE.Texture, shared: Shared, few: boolean): THREE.Group {
  const rng = createRng(seed);
  const group = new THREE.Group();
  const count = few ? FEW : MANY;
  const reach = cloud.r * FIELD_SCALE;
  const puffs = cloud.puffs.map(({ x, y, r }) => ({ x: (x - cloud.x) * FIELD_SCALE, z: (y - cloud.y) * FIELD_SCALE, r: r * FIELD_SCALE }));
  const whole = puffs.reduce((sum, { r }) => sum + r * r, 0);
  /** Somewhere in it, no nearer to the edge than `margin` of a puff. */
  const inside = (margin: number) => {
    let pick = rng.next() * whole;
    const puff = puffs.find(({ r }) => (pick -= r * r) <= 0) ?? puffs[0]!;
    const [a, out] = [rng.range(0, Math.PI * 2), Math.sqrt(rng.next()) * puff.r * (1 - margin)];
    return { x: puff.x + Math.cos(a) * out, z: puff.z + Math.sin(a) * out, r: puff.r };
  };
  const middle = { uMiddle: { value: new THREE.Vector3() }, uReach: { value: reach } };

  // The edge, as the rules have it. It is drawn on one flat sheet, under everything that flies.
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(reach * 2.04, reach * 2.04, 6, 6).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { ...shared, ...middle, uPuffs: { value: puffs.map(({ x, z, r }) => new THREE.Vector3(x, z, r)) }, uPaint: { value: new THREE.Color(DUST_COLOR) } },
    vertexShader: /* glsl */ `
      uniform vec3 uPaint;
      uniform vec3 uMiddle;
      uniform float uReach;
      varying vec2 vAt;
      varying vec3 vColor;
      ${LIT}
      void main() {
        vAt = position.xz;
        vec4 world = modelMatrix * vec4(position, 1.0);
        vColor = lit(uPaint, world.xyz, uMiddle, uReach);
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uPuffs[${puffs.length}];
      varying vec2 vAt;
      varying vec3 vColor;
      void main() {
        float off = 1e5;
        for (int i = 0; i < ${puffs.length}; i++) off = min(off, length(vAt - uPuffs[i].xy) - uPuffs[i].z);
        float wide = max(fwidth(off), 0.035);
        float line = 1.0 - smoothstep(0.0, wide * 1.6, abs(off));
        float body = smoothstep(0.0, -3.5, off);
        if (off > wide * 2.0) discard;
        gl_FragColor = vec4(vColor, body * 0.46 + line * 0.36);
      }
    `,
  }));
  sheet.position.y = -1.2;
  sheet.renderOrder = 1;
  group.add(sheet);

  // Its body. More of it is under the ships than over them, so that they can be seen in it.
  const veil = new THREE.InstancedBufferGeometry();
  // Eight corners and not four, as there is nothing in the corners of a round thing.
  const round = Array.from({ length: 8 }, (_, i) => [Math.cos(((i + 0.5) / 4) * Math.PI) * 1.08, Math.sin(((i + 0.5) / 4) * Math.PI) * 1.08, 0]);
  veil.setAttribute('position', new THREE.Float32BufferAttribute(round.flat(), 3));
  veil.setIndex([1, 2, 3, 4, 5, 6].flatMap((i) => [0, i, i + 1]));
  const [places, ways] = [new Float32Array(count.veils * 4), new Float32Array(count.veils * 4)];
  for (let i = 0; i < count.veils; i++) {
    const over = i % 4 === 0;
    const { x, z, r } = inside(0.38);
    places.set([x, over ? rng.range(0.9, 2.2) : rng.range(-3.4, -0.9), z, r * (few ? 1.25 : 1) * rng.range(0.55, 0.85)], i * 4);
    ways.set([rng.range(0, Math.PI * 2), rng.range(-1, 1) * 0.035, (over ? 0.2 : 0.42) * (few ? 1.25 : 1), rng.range(0.75, 1.15)], i * 4);
  }
  veil.setAttribute('iPlace', new THREE.InstancedBufferAttribute(places, 4));
  veil.setAttribute('iWay', new THREE.InstancedBufferAttribute(ways, 4));
  veil.instanceCount = count.veils;
  const veils = new THREE.Mesh(veil, new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { ...shared, ...middle, map: { value: map }, uPaint: { value: new THREE.Color(DUST_COLOR) } },
    vertexShader: /* glsl */ `
      attribute vec4 iPlace;
      attribute vec4 iWay;
      uniform float uTime;
      uniform vec3 uPaint;
      uniform vec3 uMiddle;
      uniform float uReach;
      varying vec2 vUv;
      varying vec3 vColor;
      varying float vAlpha;
      ${LIT}
      void main() {
        float turn = iWay.x + iWay.y * uTime;
        vec2 corner = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * position.xy;
        vUv = position.xy * 0.5 + 0.5;
        vec4 world = modelMatrix * vec4(iPlace.xyz, 1.0);
        vec4 seen = viewMatrix * world;
        // In the texture, what is as bright as the cloud itself is not quite white, to leave room for more.
        vColor = lit(uPaint * iWay.w, world.xyz + vec3(corner.x, 0.0, -corner.y) * iPlace.w * 0.6, uMiddle, uReach) * 1.275;
        // From close by it thins out, or the camera would be lost in it.
        vAlpha = iWay.z * smoothstep(9.0, 30.0, -seen.z);
        // And what is too thin to see is not drawn at all.
        seen.xy += corner * iPlace.w * step(0.02, vAlpha);
        gl_Position = projectionMatrix * seen;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D map;
      varying vec2 vUv;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vec4 puff = texture2D(map, vUv);
        gl_FragColor = vec4(vColor * puff.r, puff.a * vAlpha);
      }
    `,
  }));
  veils.frustumCulled = false;
  veils.renderOrder = 2;
  group.add(veils);

  // Specks that catch the light.
  const specks = new THREE.BufferGeometry();
  const [spots, seeds] = [new Float32Array(count.specks * 3), new Float32Array(count.specks)];
  for (let i = 0; i < count.specks; i++) {
    const { x, z } = inside(0.02);
    spots.set([x, rng.gauss() * 1.1 - 0.5, z], i * 3);
    seeds[i] = rng.next();
  }
  specks.setAttribute('position', new THREE.BufferAttribute(spots, 3));
  specks.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  const points = new THREE.Points(specks, new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { ...shared, ...middle, uPaint: { value: new THREE.Color('#d9c9b2') } },
    vertexShader: /* glsl */ `
      attribute float aSeed;
      uniform float uTime;
      uniform float uPx;
      uniform vec3 uPaint;
      uniform vec3 uMiddle;
      uniform float uReach;
      varying vec3 vColor;
      varying float vAlpha;
      ${LIT}
      void main() {
        vec3 at = position + vec3(sin(uTime * 0.07 + aSeed * 40.0), sin(uTime * 0.11 + aSeed * 90.0) * 0.4, cos(uTime * 0.06 + aSeed * 70.0)) * 0.5;
        vec4 world = modelMatrix * vec4(at, 1.0);
        vColor = lit(uPaint, world.xyz, uMiddle, uReach);
        vec4 seen = viewMatrix * world;
        gl_Position = projectionMatrix * seen;
        float size = (0.045 + aSeed * 0.07) * uPx / max(1.0, -seen.z);
        gl_PointSize = clamp(size, 1.0, 9.0);
        vAlpha = min(1.0, size) * (0.35 + 0.4 * fract(aSeed * 7.0));
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        gl_FragColor = vec4(vColor, vAlpha * (1.0 - smoothstep(0.2, 1.0, length(gl_PointCoord - 0.5) * 2.0)));
      }
    `,
  }));
  points.frustumCulled = false;
  points.renderOrder = 3;
  group.add(points);
  group.userData.middle = middle.uMiddle.value;
  return group;
}

/** What a battle left: the ships lost in it, drifted together along the line where they stop shots. */
function buildTangle(wreck: GreatWreck, { lost, raiders }: Lost, seed: number, few: boolean): CraftMesh[] {
  const rng = createRng(seed);
  const kinds = raiders ? [...LOST, 'raider-raider', 'raider-brute', 'raider-darter'] as Craft[] : LOST;
  const count = Math.min(few ? 9 : 14, Math.max(7, lost));
  const half = wreck.r * FIELD_SCALE;
  return Array.from({ length: count }, (_, i) => {
    const mesh = buildCraft(kinds[rng.int(kinds.length)]!, darkLook('#6a5d52', 0.25));
    const along = ((i + 0.5) / count) * 2 - 1;
    mesh.position.set(along * (half - 0.9), rng.gauss() * 0.3, rng.gauss() * 0.34);
    mesh.scale.setScalar(rng.range(1.15, 1.75));
    mesh.rotation.set(rng.range(-1.2, 1.2), rng.range(0, Math.PI * 2), rng.range(-0.7, 0.7));
    mesh.userData.turn = [rng.range(-1, 1) * 0.02, rng.range(-1, 1) * 0.03];
    return mesh;
  });
}

export class PlacesScene {
  readonly group = new THREE.Group();
  animate = true;
  private readonly few: boolean;
  private readonly map = puffMap();
  private readonly shared: Shared = { uTime: { value: 0 }, uSun: { value: new THREE.Vector3() }, uLight: { value: new THREE.Color('#ffffff') }, uDark: { value: 0 }, uPx: { value: 800 } };
  private shown = '';
  private clouds: THREE.Group[] = [];
  private wrecks: { mesh: THREE.Object3D; parts: CraftMesh[]; at: GreatWreck }[] = [];

  constructor(few = false) {
    this.few = few;
  }

  /** Shows the places there are somewhere. `lost` says of each wreck what battle left it, or nothing if it was there before. */
  show(places: readonly Cover[], lost: readonly (Lost | null)[] = []): void {
    const key = JSON.stringify([places.map(({ kind, x, y }) => [kind, x, y]), lost]);
    if (key === this.shown) return;
    this.clear();
    this.shown = key;
    places.forEach((place, i) => {
      const seed = hashString(`${place.x.toFixed(2)}|${place.y.toFixed(2)}`);
      const group = place.kind === 'dust' ? buildDustCloud(place, seed, this.map, this.shared, this.few) : new THREE.Group();
      group.position.set(place.x * FIELD_SCALE, 0, place.y * FIELD_SCALE);
      this.group.add(group);
      if (place.kind === 'dust') return void this.clouds.push(group);
      group.rotation.y = -place.heading;
      const left = lost[i];
      const parts = left ? buildTangle(place, left, seed, this.few) : [buildCraft(`wreck-${seed % WRECKS}`, { hull: '#4d5058', trim: '#ffcf8a', pilot: '#2a2f38' })];
      if (!left) parts[0]!.scale.setScalar(place.r * FIELD_SCALE);
      group.add(...parts);
      this.wrecks.push({ mesh: group, parts, at: place });
    });
  }

  clear(): void {
    this.shown = '';
    for (const { parts } of this.wrecks) for (const part of parts) part.material.dispose();
    for (const cloud of this.clouds) {
      cloud.traverse((object) => {
        const mesh = object as THREE.Mesh;
        mesh.geometry?.dispose();
        (mesh.material as THREE.Material | undefined)?.dispose();
      });
    }
    this.group.clear();
    this.clouds = [];
    this.wrecks = [];
  }

  /** How far something has to rise to pass over whatever wreck is under it, in map units from the middle of the field. */
  rise(x: number, z: number): number {
    let most = 0;
    for (const { at } of this.wrecks) {
      const [a, b] = endsOf(at);
      const [ax, az, dx, dz] = [a.x * FIELD_SCALE, a.y * FIELD_SCALE, (b.x - a.x) * FIELD_SCALE, (b.y - a.y) * FIELD_SCALE];
      const along = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
      const off = Math.hypot(x - ax - dx * along, z - az - dz * along);
      const k = Math.max(0, Math.min(1, 1 - (off - WRECK_WIDE * 0.6) / (WRECK_WIDE * 1.6)));
      most = Math.max(most, WRECK_HIGH * k * k * (3 - 2 * k));
    }
    return most;
  }

  /** `main` is where the middle of the field is, and `px` how many pixels a map unit takes up one unit away from the camera. */
  update(main: THREE.Vector3, sunColor: string, dark: number, px: number, time: number, dt: number): void {
    const { shared } = this;
    shared.uTime.value = this.animate ? time : 0;
    shared.uLight.value.copy(tint(sunColor)).lerp(tint('#ffffff'), 0.3);
    shared.uDark.value = dark;
    shared.uPx.value = px;
    for (const cloud of this.clouds) (cloud.userData.middle as THREE.Vector3).copy(cloud.position).add(main);
    for (const { parts } of this.wrecks) {
      for (const part of parts) {
        const { uniforms } = part.material;
        uniforms.uSunColor!.value.copy(tint(sunColor)).lerp(tint('#ffffff'), 0.55);
        // Its lamps went out long ago. One or two have not been told.
        uniforms.uLit!.value = part.userData.turn ? 0.03 : 0.5;
        uniforms.uTime!.value = shared.uTime.value;
        const turn = part.userData.turn as [number, number] | undefined;
        if (!turn || !this.animate) continue;
        part.rotation.x += turn[0] * dt;
        part.rotation.y += turn[1] * dt;
      }
    }
  }
}
