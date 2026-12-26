import * as THREE from 'three';

// What light does in a battle: trails, shots, sparks and blasts. All of it goes
// into two buffers that are filled afresh every frame, one of streaks and one
// of points, so a whole battle costs two draw calls however much is going on.

const STREAK_VERTEX = /* glsl */ `
  attribute vec3 aOther;
  attribute vec4 aColor;
  attribute vec3 aShape;
  uniform vec2 uView;
  uniform float uPxScale;
  varying vec4 vColor;
  varying float vSide;
  varying float vHot;
  void main() {
    vec4 here = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    vec4 there = projectionMatrix * modelViewMatrix * vec4(aOther, 1.0);
    vColor = aColor;
    // The far end is marked by a width below zero.
    vSide = aShape.x * sign(aShape.y);
    vHot = aShape.z;
    if (here.w < 0.1 || there.w < 0.1) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }
    vec2 along = (there.xy / there.w - here.xy / here.w) * uView;
    vec2 across = length(along) > 0.001 ? normalize(vec2(-along.y, along.x)) : vec2(0.0, 1.0);
    // Never thinner than can be seen, however far off.
    float px = max(abs(aShape.y) * uPxScale / here.w, 1.3);
    here.xy += across * aShape.x * px / uView * here.w;
    gl_Position = here;
  }
`;

const STREAK_FRAGMENT = /* glsl */ `
  varying vec4 vColor;
  varying float vSide;
  varying float vHot;
  void main() {
    float near = 1.0 - abs(vSide);
    vec3 color = mix(vColor.rgb, vec3(1.0), vHot * smoothstep(0.45, 0.95, near));
    gl_FragColor = vec4(color, vColor.a * near * (0.4 + 0.6 * near));
    #include <colorspace_fragment>
  }
`;

const POINT_VERTEX = /* glsl */ `
  attribute vec4 aColor;
  attribute float aSize;
  uniform float uPxScale;
  uniform float uDpr;
  varying vec4 vColor;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = clamp(aSize * uPxScale * uDpr * 2.0 / -mv.z, 1.5 * uDpr, 220.0 * uDpr);
    vColor = aColor;
  }
`;

const POINT_FRAGMENT = /* glsl */ `
  varying vec4 vColor;
  void main() {
    float d = length(gl_PointCoord * 2.0 - 1.0);
    if (d > 1.0) discard;
    float a = (1.0 - d) * (1.0 - d);
    gl_FragColor = vec4(mix(vColor.rgb, vec3(1.0), smoothstep(0.55, 1.0, 1.0 - d) * 0.7), vColor.a * a);
    #include <colorspace_fragment>
  }
`;

interface Spark {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  age: number;
  life: number;
  size: number;
  color: THREE.Color;
}

interface Wave {
  x: number; y: number; z: number;
  age: number;
  life: number;
  radius: number;
  color: THREE.Color;
}

const MAX_STREAKS = 5000;
const MAX_POINTS = 1600;
const MAX_SPARKS = 1200;

/** Colours by name, so that nothing is made anew for every spark. */
const tints = new Map<string, THREE.Color>();
export function tint(color: string): THREE.Color {
  let made = tints.get(color);
  if (!made) tints.set(color, (made = new THREE.Color(color)));
  return made;
}

export class Effects {
  readonly group = new THREE.Group();
  /** Without motion nothing flies about; a blast is only a glow that fades. */
  animate = true;
  private readonly streaks: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private streakCount = 0;
  private pointCount = 0;
  private sparks: Spark[] = [];
  private waves: Wave[] = [];

  private readonly from = new Float32Array(MAX_STREAKS * 12);
  private readonly to = new Float32Array(MAX_STREAKS * 12);
  private readonly tone = new Float32Array(MAX_STREAKS * 16);
  private readonly shape = new Float32Array(MAX_STREAKS * 12);
  private readonly spot = new Float32Array(MAX_POINTS * 3);
  private readonly spotTone = new Float32Array(MAX_POINTS * 4);
  private readonly spotSize = new Float32Array(MAX_POINTS);

  constructor() {
    const light = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
    const buffer = (array: Float32Array, size: number) => new THREE.BufferAttribute(array, size).setUsage(THREE.DynamicDrawUsage);
    const lines = new THREE.BufferGeometry();
    lines.setAttribute('position', buffer(this.from, 3));
    lines.setAttribute('aOther', buffer(this.to, 3));
    lines.setAttribute('aColor', buffer(this.tone, 4));
    lines.setAttribute('aShape', buffer(this.shape, 3));
    const index = new Uint16Array(MAX_STREAKS * 6);
    for (let i = 0; i < MAX_STREAKS; i++) index.set([0, 1, 2, 2, 1, 3].map((n) => i * 4 + n), i * 6);
    lines.setIndex(new THREE.BufferAttribute(index, 1));
    this.streaks = new THREE.Mesh(lines, new THREE.ShaderMaterial({
      vertexShader: STREAK_VERTEX, fragmentShader: STREAK_FRAGMENT, side: THREE.DoubleSide, ...light,
      uniforms: { uView: { value: new THREE.Vector2(1, 1) }, uPxScale: { value: 1 } },
    }));
    const dots = new THREE.BufferGeometry();
    dots.setAttribute('position', buffer(this.spot, 3));
    dots.setAttribute('aColor', buffer(this.spotTone, 4));
    dots.setAttribute('aSize', buffer(this.spotSize, 1));
    this.points = new THREE.Points(dots, new THREE.ShaderMaterial({
      vertexShader: POINT_VERTEX, fragmentShader: POINT_FRAGMENT, ...light,
      uniforms: { uPxScale: { value: 1 }, uDpr: { value: 1 } },
    }));
    for (const part of [this.streaks, this.points]) part.frustumCulled = false;
    this.group.add(this.streaks, this.points);
  }

  clear(): void {
    this.sparks = [];
    this.waves = [];
  }

  /** Starts a frame. What follows until end() is all that will be seen. */
  begin(): void {
    this.streakCount = 0;
    this.pointCount = 0;
  }

  /** A streak of light, which can fade along its length. `hot` is how white its middle is. */
  streak(ax: number, ay: number, az: number, bx: number, by: number, bz: number, width: number, color: THREE.Color, alphaA: number, alphaB = alphaA, hot = 0, widthB = width): void {
    if (this.streakCount >= MAX_STREAKS) return;
    const i = this.streakCount++;
    const { from, to, tone, shape } = this;
    // Written out one number at a time: there can be thousands of these a frame.
    for (let v = i * 4; v < i * 4 + 4; v++) {
      const [far, side] = [v - i * 4 > 1, (v & 1) === 1];
      from[v * 3] = far ? bx : ax;
      from[v * 3 + 1] = far ? by : ay;
      from[v * 3 + 2] = far ? bz : az;
      to[v * 3] = far ? ax : bx;
      to[v * 3 + 1] = far ? ay : by;
      to[v * 3 + 2] = far ? az : bz;
      tone[v * 4] = color.r;
      tone[v * 4 + 1] = color.g;
      tone[v * 4 + 2] = color.b;
      tone[v * 4 + 3] = far ? alphaB : alphaA;
      // Seen from the far end, left and right change places.
      shape[v * 3] = side === far ? -1 : 1;
      shape[v * 3 + 1] = far ? -Math.max(widthB, 1e-4) : Math.max(width, 1e-4);
      shape[v * 3 + 2] = hot;
    }
  }

  glow(x: number, y: number, z: number, size: number, color: THREE.Color, alpha: number): void {
    if (this.pointCount >= MAX_POINTS) return;
    const i = this.pointCount++;
    this.spot.set([x, y, z], i * 3);
    this.spotTone.set([color.r, color.g, color.b, alpha], i * 4);
    this.spotSize[i] = size;
  }

  /** Sparks thrown out from a point, or a glow that dies away if `speed` is 0. */
  burst(at: { x: number; y: number; z: number }, color: string, count: number, speed: number, size: number, life: number, drift = { x: 0, z: 0 }): void {
    const tone = tint(color);
    for (let i = 0; i < count && this.sparks.length < MAX_SPARKS; i++) {
      if (speed > 0 && !this.animate) return;
      const [a, up] = [Math.random() * Math.PI * 2, Math.random() * 1.4 - 0.7];
      const v = speed * (0.3 + 0.7 * Math.random());
      this.sparks.push({ x: at.x, y: at.y, z: at.z, vx: Math.cos(a) * v + drift.x, vy: up * v, vz: Math.sin(a) * v + drift.z, age: 0, life: life * (0.6 + 0.4 * Math.random()), size, color: tone });
    }
  }

  /** A ring of force, spreading over the plane the ships fly in. */
  shockwave(at: { x: number; y: number; z: number }, color: string, radius: number, life: number): void {
    if (this.animate) this.waves.push({ ...at, age: 0, life, radius, color: tint(color) });
  }

  /** The end of a ship: a flash, the hull going up, and the shock of it. */
  blast(at: { x: number; y: number; z: number }, color: string, size: number, drift = { x: 0, z: 0 }): void {
    this.burst(at, '#fff3dc', 1, 0, 2.6 * size, this.animate ? 0.3 : 0.9, drift);
    this.burst(at, '#ff9a3d', 1, 0, 3.8 * size, 0.75, drift);
    this.burst(at, '#ffb45c', 26, 6.5 * size, 0.22 * size, 0.9, drift);
    this.burst(at, color, 18, 9 * size, 0.18 * size, 0.7, drift);
    this.burst(at, '#c2502a', 10, 2.4 * size, 0.6 * size, 1.5, drift);
    this.shockwave(at, color, 5 * size, 0.6);
  }

  /** A ring lying in the plane the ships fly in. */
  hoop(at: { x: number; y: number; z: number }, radius: number, width: number, color: THREE.Color, alpha: number, hot = 0): void {
    for (let i = 0; i < 32; i++) {
      const [a, b] = [(i / 32) * Math.PI * 2, ((i + 1) / 32) * Math.PI * 2];
      this.streak(at.x + Math.cos(a) * radius, at.y, at.z + Math.sin(a) * radius, at.x + Math.cos(b) * radius, at.y, at.z + Math.sin(b) * radius, width, color, alpha, alpha, hot);
    }
  }

  end(dt: number, camera: THREE.PerspectiveCamera, width: number, height: number, dpr: number): void {
    this.sparks = this.sparks.filter((spark) => (spark.age += dt) < spark.life);
    for (const spark of this.sparks) {
      const drag = Math.exp(-2.4 * dt);
      spark.vx *= drag;
      spark.vy *= drag;
      spark.vz *= drag;
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
      spark.z += spark.vz * dt;
      const left = 1 - spark.age / spark.life;
      this.glow(spark.x, spark.y, spark.z, spark.size * (0.5 + 0.5 * left), spark.color, left);
    }
    this.waves = this.waves.filter((wave) => (wave.age += dt) < wave.life);
    for (const wave of this.waves) {
      const t = wave.age / wave.life;
      const r = wave.radius * (1 - (1 - t) ** 3);
      for (let i = 0; i < 36; i++) {
        const [a, b] = [(i / 36) * Math.PI * 2, ((i + 1) / 36) * Math.PI * 2];
        this.streak(wave.x + Math.cos(a) * r, wave.y, wave.z + Math.sin(a) * r, wave.x + Math.cos(b) * r, wave.y, wave.z + Math.sin(b) * r, 0.22, wave.color, 0.8 * (1 - t), 0.8 * (1 - t), 0.5);
      }
    }
    const pxScale = height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    const lines = this.streaks.geometry;
    for (const [name, size] of [['position', 3], ['aOther', 3], ['aColor', 4], ['aShape', 3]] as const) send(lines, name, this.streakCount * 4 * size);
    lines.setDrawRange(0, this.streakCount * 6);
    const dots = this.points.geometry;
    for (const [name, size] of [['position', 3], ['aColor', 4], ['aSize', 1]] as const) send(dots, name, this.pointCount * size);
    dots.setDrawRange(0, this.pointCount);
    this.streaks.material.uniforms.uView!.value.set(width / 2, height / 2);
    this.streaks.material.uniforms.uPxScale!.value = pxScale;
    this.points.material.uniforms.uPxScale!.value = pxScale;
    this.points.material.uniforms.uDpr!.value = dpr;
  }
}

/** Sends only the part of a buffer that is in use. */
function send(geometry: THREE.BufferGeometry, name: string, length: number): void {
  const attribute = geometry.getAttribute(name) as THREE.BufferAttribute;
  attribute.clearUpdateRanges();
  if (length === 0) return;
  attribute.addUpdateRange(0, length);
  attribute.needsUpdate = true;
}
