import * as THREE from 'three';
import { GRID, columnLetter, gridToWorld, type StarSystem } from '@galaxy/shared';

/** Camera distance below which each tier's labels appear (index = tier). */
const TIER_RANGE = [0, Infinity, 200, 105, 48];
const TIER_FONT = ['', '600 14px', '600 13px', '500 12px', '400 11px'];
const FONT_FAMILY = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
const MAX_LABELS = 220;
const PICK_RADIUS = 13;

interface Rect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  index: number;
}

export interface LabelState {
  hover: number;
  selected: number;
  showGrid: boolean;
  /** When false, only the selected, hovered and route-end systems are named. */
  showNames: boolean;
  /** Start and destination of the plotted route. */
  routeEnds: number[];
  /** Systems the route passes through. */
  routeStops: number[];
}

/**
 * Draws system names on a 2D canvas over the WebGL scene, and answers
 * "what is under the pointer". Systems are expected most-prominent first.
 */
export class LabelLayer {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly screen: Float32Array;
  private readonly onScreen: Uint8Array;
  private readonly widths = new Map<string, number>();
  private rects: Rect[] = [];
  private width = 0;
  private height = 0;
  private dpr = 1;
  private readonly v = new THREE.Vector3();
  private readonly canvas: HTMLCanvasElement;
  private readonly systems: readonly StarSystem[];
  private readonly positions: readonly THREE.Vector3[];

  constructor(canvas: HTMLCanvasElement, systems: readonly StarSystem[], positions: readonly THREE.Vector3[]) {
    this.canvas = canvas;
    this.systems = systems;
    this.positions = positions;
    this.ctx = canvas.getContext('2d')!;
    this.screen = new Float32Array(systems.length * 2);
    this.onScreen = new Uint8Array(systems.length);
  }

  resize(width: number, height: number, dpr: number): void {
    this.width = width;
    this.height = height;
    this.dpr = dpr;
    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);
  }

  /** Index of the system under a canvas position, or -1. Uses the last drawn frame. */
  pick(x: number, y: number, radius = PICK_RADIUS): number {
    let best = -1;
    let bestDist = radius;
    for (let i = 0; i < this.systems.length; i++) {
      if (!this.onScreen[i]) continue;
      const d = Math.hypot(this.screen[i * 2]! - x, this.screen[i * 2 + 1]! - y);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    }
    if (best >= 0) return best;
    for (const r of this.rects) {
      if (x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1) return r.index;
    }
    return -1;
  }

  draw(camera: THREE.Camera, cameraDist: number, state: LabelState): void {
    const { ctx, width, height } = this;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';

    for (let i = 0; i < this.systems.length; i++) {
      const visible = this.project(this.positions[i]!, camera);
      this.onScreen[i] = visible ? 1 : 0;
      this.screen[i * 2] = this.v.x;
      this.screen[i * 2 + 1] = this.v.y;
    }

    if (state.showGrid) this.drawGridLetters(camera);

    this.rects = [];
    const place = (index: number, forced: boolean) => {
      if (!this.onScreen[index] || this.rects.length >= MAX_LABELS) return;
      const system = this.systems[index]!;
      const range = TIER_RANGE[system.tier]!;
      const alpha = forced ? 1 : THREE.MathUtils.smoothstep(range - cameraDist, 0, range * 0.15);
      if (alpha <= 0.01) return;

      const font = `${TIER_FONT[forced ? Math.min(system.tier, 2) : system.tier]} ${FONT_FAMILY}`;
      ctx.font = font;
      const key = font + system.name;
      let w = this.widths.get(key);
      if (w === undefined) {
        w = ctx.measureText(system.name).width;
        this.widths.set(key, w);
      }
      const sx = this.screen[index * 2]!;
      const sy = this.screen[index * 2 + 1]!;
      const rect: Rect = { x0: sx + 9, y0: sy - 9, x1: sx + 13 + w, y1: sy + 9, index };
      if (!forced && this.rects.some((r) => rect.x0 < r.x1 && rect.x1 > r.x0 && rect.y0 < r.y1 && rect.y1 > r.y0)) {
        return;
      }
      this.rects.push(rect);

      ctx.globalAlpha = alpha;
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(4, 6, 12, 0.85)';
      ctx.strokeText(system.name, sx + 11, sy);
      ctx.fillStyle = index === state.selected ? '#ffcf70' : system.tier === 4 ? '#b3c0d4' : '#eef3fb';
      ctx.fillText(system.name, sx + 11, sy);
      ctx.globalAlpha = 1;
    };

    const forced = new Set<number>(state.routeEnds);
    if (state.selected >= 0) forced.add(state.selected);
    if (state.hover >= 0) forced.add(state.hover);
    for (const index of forced) place(index, true);
    if (state.showNames) {
      for (let i = 0; i < this.systems.length; i++) {
        if (!forced.has(i)) place(i, false);
      }
    }

    for (const index of state.routeStops) this.ring(index, 5, 'rgba(127, 240, 220, 0.9)', 1.5);
    for (const index of state.routeEnds) this.ring(index, 11, '#7ff0dc', 2);

    if (state.hover >= 0 && state.hover !== state.selected) this.ring(state.hover, 9, 'rgba(238, 243, 251, 0.85)', 1.5);
    if (state.selected >= 0) {
      this.ring(state.selected, 10, '#ffcf70', 2);
      this.ring(state.selected, 15, 'rgba(255, 207, 112, 0.4)', 1);
    }
  }

  /** Writes canvas coordinates into this.v; false if behind the camera or off screen. */
  private project(world: THREE.Vector3, camera: THREE.Camera): boolean {
    this.v.copy(world).project(camera);
    const inFront = this.v.z > -1 && this.v.z < 1;
    this.v.x = (this.v.x * 0.5 + 0.5) * this.width;
    this.v.y = (-this.v.y * 0.5 + 0.5) * this.height;
    return inFront && this.v.x > -40 && this.v.x < this.width + 40 && this.v.y > -20 && this.v.y < this.height + 20;
  }

  private ring(index: number, radius: number, stroke: string, lineWidth: number): void {
    if (!this.onScreen[index]) return;
    const { ctx } = this;
    ctx.beginPath();
    ctx.arc(this.screen[index * 2]!, this.screen[index * 2 + 1]!, radius, 0, Math.PI * 2);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }

  private drawGridLetters(camera: THREE.Camera): void {
    const { ctx } = this;
    const world = new THREE.Vector3();
    ctx.font = `500 11px ${FONT_FAMILY}`;
    ctx.fillStyle = 'rgba(127, 216, 200, 0.75)';
    ctx.textAlign = 'center';
    const mark = (gx: number, gy: number, text: string) => {
      const { x, z } = gridToWorld(gx, gy);
      if (this.project(world.set(x, 0, z), camera)) ctx.fillText(text, this.v.x, this.v.y);
    };
    for (let c = 0; c < GRID.cols; c++) mark(c + 0.5, -0.4, columnLetter(c));
    for (let r = 0; r < GRID.rows; r++) mark(-0.4, r + 0.5, String(r + 1));
    ctx.textAlign = 'left';
  }
}
