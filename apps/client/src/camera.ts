import * as THREE from 'three';
import { wheelZoom } from './pinch.ts';

export interface RigLimits {
  minDist: number;
  maxDist: number;
  /** How far the look-at point may stray from the origin. */
  maxTargetRadius: number;
}

export interface RigHome {
  dist: number;
  polar: number;
  azimuth: number;
}

/** A box dragged out on the screen, from one corner to the other. */
export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** How long a finger rests before it starts a box and not a move of the map. */
const HOLD_MS = 350;
const MIN_POLAR = 0.12;
const MAX_POLAR = 1.42;

/** Default limits and starting view, sized for the galaxy map. */
export const GALAXY_LIMITS: RigLimits = { minDist: 8, maxDist: 420, maxTargetRadius: 170 };
/** How quickly a view eases to where it is going, as a rule. */
export const HASTE = 7;
export const HOME: RigHome = { dist: 300, polar: 0.78, azimuth: 0 };

interface View extends RigHome {
  target: THREE.Vector3;
}

/**
 * Orbit camera for a scene laid out on the x/z plane. Input moves a goal view;
 * the live view eases towards it each frame.
 */
export class OrbitRig {
  readonly camera: THREE.PerspectiveCamera;
  /** True while a pointer is held down and has moved far enough to be a drag. */
  dragged = false;
  /** With reduced motion on, the view snaps instead of easing. */
  instant = false;
  /** How quickly the view gets to where it is going: the share of the way left that it covers in a second, as a rate. */
  haste = HASTE;
  /** Several rigs can share one canvas; only an enabled one reacts to input. */
  enabled = true;
  /** Whether dragging draws a box, to choose things with, and does not move the view. A mouse then turns it with the right button, or with Alt or Ctrl held. */
  boxes: () => boolean = () => false;
  /** Told of a box as it is drawn, and when it is `done`; `null` if it is given up. `add` is whether Shift is held. */
  onBox: (box: Box | null, done: boolean, add: boolean) => void = () => {};
  /** Told when a pointer drags the view along. */
  onDrag: () => void = () => {};
  /** The view that reset() returns to. */
  home: RigHome;

  private readonly dom: HTMLElement;
  private readonly limits: RigLimits;
  private readonly view: View;
  private readonly goal: View;
  private readonly pointers = new Map<number, { x: number; y: number }>();
  private downAt = { x: 0, y: 0 };
  /** Whether what is held down is drawing a box. */
  private boxing = false;
  private holding: ReturnType<typeof setTimeout> | undefined;
  private pinch = 0;
  /** With two fingers down: the angle of the line between them and the height of its middle, as last seen. */
  private twist = 0;
  private midY = 0;
  private readonly raycaster = new THREE.Raycaster();
  private readonly ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  constructor(camera: THREE.PerspectiveCamera, dom: HTMLElement, limits: RigLimits = GALAXY_LIMITS, home: RigHome = HOME) {
    this.camera = camera;
    this.dom = dom;
    this.limits = limits;
    this.home = { ...home };
    this.view = { target: new THREE.Vector3(), ...home };
    this.goal = { target: new THREE.Vector3(), ...home };
    dom.addEventListener('pointerdown', this.onDown);
    dom.addEventListener('pointermove', this.onMove);
    dom.addEventListener('pointerup', this.onUp);
    dom.addEventListener('pointercancel', this.onUp);
    dom.addEventListener('wheel', this.onWheel, { passive: false });
    dom.addEventListener('contextmenu', (e) => e.preventDefault());
    this.apply();
  }

  get distance(): number {
    return this.view.dist;
  }

  /** The compass angle the view is seen from. */
  get azimuth(): number {
    return this.view.azimuth;
  }

  /** Whether the view has all but got to where it is easing to. */
  get settled(): boolean {
    const { view, goal } = this;
    return view.target.distanceTo(goal.target) < goal.dist * 0.01 && Math.abs(view.dist - goal.dist) < goal.dist * 0.01 && Math.abs(view.azimuth - goal.azimuth) < 0.01 && Math.abs(view.polar - goal.polar) < 0.01;
  }

  /** Whether a pointer is moving the view. */
  get held(): boolean {
    return this.pointers.size > 0 && this.dragged;
  }

  /** Moves the whole view along the ground at once, wherever it is easing to. */
  shift(dx: number, dz: number): void {
    for (const view of [this.view, this.goal]) {
      view.target.x += dx;
      view.target.z += dz;
    }
    this.clampGoal();
  }

  /** Moves the view along the ground from the keyboard or an edge of the screen: `right` and `up` are shares of full speed. */
  drift(right: number, up: number, dt: number): void {
    const step = this.dom.clientHeight * 0.9 * dt;
    this.pan(-right * step, up * step);
  }

  /** Whether a point is behind the camera, where its place on the screen means nothing. */
  behind(point: THREE.Vector3): boolean {
    return point.clone().project(this.camera).z > 1;
  }

  /** Point on the ground plane under a client position, or null if the ray misses. */
  groundAt(clientX: number, clientY: number): THREE.Vector3 | null {
    const rect = this.dom.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    return this.raycaster.ray.intersectPlane(this.ground, new THREE.Vector3());
  }

  /**
   * Eases the view to a point. `shiftRightPx` and `shiftUpPx` place the point
   * that many pixels off centre, for when a panel covers part of the screen.
   */
  flyTo(point: THREE.Vector3, dist?: number, shiftRightPx = 0, shiftUpPx = 0): void {
    this.goal.target.set(point.x, 0, point.z);
    if (dist !== undefined) this.goal.dist = dist;
    this.clampGoal();
    // Panning runs along the tilted ground, so a vertical shift needs more of it.
    if (shiftRightPx || shiftUpPx) this.pan(shiftRightPx, -shiftUpPx / Math.cos(this.goal.polar));
  }

  /**
   * Keeps pace with something circling the origin that moved from `before` to
   * `after`: the whole view turns with it, at once, so it holds its place on
   * screen and is seen from the same side. Without `turning`, it only moves along.
   */
  follow(before: THREE.Vector3, after: THREE.Vector3, turning = true): void {
    const angle = turning ? Math.atan2(after.z, after.x) - Math.atan2(before.z, before.x) : 0;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    for (const view of [this.view, this.goal]) {
      const x = view.target.x - before.x;
      const z = view.target.z - before.z;
      view.target.x = after.x + x * cos - z * sin;
      view.target.z = after.z + x * sin + z * cos;
      view.azimuth -= Math.atan2(sin, cos);
    }
  }

  /** Swings the camera round to a compass angle and tilt, the short way. */
  lookFrom(azimuth: number, polar: number): void {
    const turn = Math.PI * 2;
    const delta = ((((azimuth - this.view.azimuth + Math.PI) % turn) + turn) % turn) - Math.PI;
    this.goal.azimuth = this.view.azimuth + delta;
    this.goal.polar = polar;
    this.clampGoal();
  }

  /** Moves the view for `dt` seconds towards a side of the screen, as fast on the screen however far out it is. */
  glide(right: number, up: number, dt: number): void {
    const step = (this.dom.clientHeight * 0.9 * dt) / (Math.hypot(right, up) || 1);
    this.pan(-right * step, up * step);
  }

  /** Swings the view round by an angle, in radians. */
  turnBy(angle: number): void {
    this.goal.azimuth += angle;
  }

  zoomBy(factor: number): void {
    this.goal.dist *= factor;
    this.clampGoal();
  }

  reset(): void {
    // Unwind whole turns so the reset takes the short way round.
    const turn = Math.PI * 2;
    this.view.azimuth = ((((this.view.azimuth + Math.PI) % turn) + turn) % turn) - Math.PI;
    this.goal.target.set(0, 0, 0);
    this.goal.dist = this.home.dist;
    this.goal.polar = this.home.polar;
    this.goal.azimuth = this.home.azimuth;
  }

  /** Jumps straight to the goal view, skipping the ease. */
  snap(): void {
    this.view.target.copy(this.goal.target);
    this.view.dist = this.goal.dist;
    this.view.polar = this.goal.polar;
    this.view.azimuth = this.goal.azimuth;
    this.apply();
  }

  /** Starts from further off than the goal, to close in on it at a rate of its own. */
  pullIn(factor: number, haste: number): void {
    this.view.dist = this.goal.dist * factor;
    this.haste = haste;
    this.apply();
  }

  update(dt: number): void {
    const k = this.instant ? 1 : 1 - Math.exp(-dt * this.haste);
    this.view.target.lerp(this.goal.target, k);
    this.view.dist += (this.goal.dist - this.view.dist) * k;
    this.view.polar += (this.goal.polar - this.view.polar) * k;
    this.view.azimuth += (this.goal.azimuth - this.view.azimuth) * k;
    this.apply();
  }

  private apply(): void {
    const { target, dist, polar, azimuth } = this.view;
    this.camera.position.set(
      target.x + dist * Math.sin(polar) * Math.sin(azimuth),
      target.y + dist * Math.cos(polar),
      target.z + dist * Math.sin(polar) * Math.cos(azimuth),
    );
    this.camera.lookAt(target);
  }

  private clampGoal(): void {
    const g = this.goal;
    g.dist = THREE.MathUtils.clamp(g.dist, this.limits.minDist, this.limits.maxDist);
    g.polar = THREE.MathUtils.clamp(g.polar, MIN_POLAR, MAX_POLAR);
    const r = Math.hypot(g.target.x, g.target.z);
    if (r > this.limits.maxTargetRadius) g.target.multiplyScalar(this.limits.maxTargetRadius / r);
  }

  private pan(dx: number, dy: number): void {
    const g = this.goal;
    const worldPerPixel =
      (2 * g.dist * Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2))) / this.dom.clientHeight;
    const sin = Math.sin(g.azimuth);
    const cos = Math.cos(g.azimuth);
    // Screen right is (cos, 0, -sin); screen up along the ground is (-sin, 0, -cos).
    g.target.x += (-dx * cos - dy * sin) * worldPerPixel;
    g.target.z += (dx * sin - dy * cos) * worldPerPixel;
    this.clampGoal();
  }

  private onDown = (e: PointerEvent): void => {
    if (!this.enabled) return;
    try {
      this.dom.setPointerCapture(e.pointerId);
    } catch {
      // Synthetic events have no active pointer to capture; dragging still works.
    }
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pointers.size === 1) {
      this.downAt = { x: e.clientX, y: e.clientY };
      this.dragged = false;
      this.boxing = e.pointerType !== 'touch' && e.button === 0 && !e.altKey && !e.ctrlKey && this.boxes();
      if (e.pointerType === 'touch' && this.boxes()) {
        this.holding = setTimeout(() => {
          this.boxing = this.dragged = true;
          this.onBox(this.boxTo(this.downAt), false, false);
        }, HOLD_MS);
      }
    } else {
      this.dropBox();
      this.dragged = true;
      this.grip();
    }
  };

  private onMove = (e: PointerEvent): void => {
    const last = this.pointers.get(e.pointerId);
    if (!last || !this.enabled) return;
    const dx = e.clientX - last.x;
    const dy = e.clientY - last.y;
    last.x = e.clientX;
    last.y = e.clientY;

    if (this.pointers.size === 1) {
      if (!this.dragged && Math.hypot(e.clientX - this.downAt.x, e.clientY - this.downAt.y) < 5) return;
      this.dragged = true;
      clearTimeout(this.holding);
      if (this.boxing) return this.onBox(this.boxTo(last), false, e.shiftKey);
      this.dom.classList.add('dragging');
      // A finger moves the map, as on any touch map; a mouse turns it, and pans with shift or the right button.
      // Where the left button draws boxes, the right one turns the view.
      if (e.pointerType === 'touch' || e.shiftKey || (e.buttons === 2 && !this.boxes())) {
        this.pan(dx, dy);
        this.onDrag();
      } else {
        this.goal.azimuth -= dx * 0.005;
        this.goal.polar -= dy * 0.004;
        this.clampGoal();
      }
    } else if (this.pointers.size === 2) {
      // Two fingers: pinch to zoom, twist to turn, and drag both up or down to tilt.
      const [span, twist, midY] = [this.pinch, this.twist, this.midY];
      this.grip();
      if (span > 0 && this.pinch > 0) this.goal.dist *= span / this.pinch;
      const turned = Math.atan2(Math.sin(this.twist - twist), Math.cos(this.twist - twist));
      this.goal.azimuth -= turned;
      this.goal.polar -= (this.midY - midY) * 0.006;
      this.clampGoal();
    }
  };

  private onUp = (e: PointerEvent): void => {
    clearTimeout(this.holding);
    if (this.boxing && this.dragged && this.pointers.has(e.pointerId) && e.type === 'pointerup') {
      this.boxing = false;
      this.onBox(this.boxTo({ x: e.clientX, y: e.clientY }), true, e.shiftKey);
    }
    this.dropBox();
    this.pointers.delete(e.pointerId);
    if (this.pointers.size === 0) this.dom.classList.remove('dragging');
    this.grip();
  };

  private boxTo({ x, y }: { x: number; y: number }): Box {
    return { x0: Math.min(this.downAt.x, x), y0: Math.min(this.downAt.y, y), x1: Math.max(this.downAt.x, x), y1: Math.max(this.downAt.y, y) };
  }

  /** Gives up a box that is being drawn, or a finger's wait to start one. Returns whether there was one. */
  dropBox(): boolean {
    clearTimeout(this.holding);
    const had = this.boxing;
    this.boxing = false;
    if (had) this.onBox(null, true, false);
    return had;
  }

  private onWheel = (e: WheelEvent): void => {
    if (!this.enabled) return;
    e.preventDefault();
    this.zoomAt(wheelZoom(e), e.clientX, e.clientY);
  };

  /** Zooms, keeping what is at a place on the screen roughly where it is. */
  zoomAt(factor: number, clientX: number, clientY: number): void {
    const g = this.goal;
    const before = g.dist;
    g.dist = THREE.MathUtils.clamp(g.dist * factor, this.limits.minDist, this.limits.maxDist);
    const anchor = this.groundAt(clientX, clientY);
    if (anchor) {
      const ratio = g.dist / before;
      g.target.x += (anchor.x - g.target.x) * (1 - ratio);
      g.target.z += (anchor.z - g.target.z) * (1 - ratio);
    }
    this.clampGoal();
  }

  /** Notes how two fingers are placed: how far apart, at what angle, and how high. */
  private grip(): void {
    this.pinch = 0;
    if (this.pointers.size < 2) return;
    const [a, b] = [...this.pointers.values()];
    this.pinch = Math.hypot(a!.x - b!.x, a!.y - b!.y);
    this.twist = Math.atan2(b!.y - a!.y, b!.x - a!.x);
    this.midY = (a!.y + b!.y) / 2;
  }
}
