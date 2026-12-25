import * as THREE from 'three';
import type { RouteGraph } from '@galaxy/shared';
import { formatCountdown } from './format.ts';
import type { RouteHop } from './overlays.ts';
import type { GameStore } from './store.ts';
import { breakersText } from './tide.ts';

const FONT_FAMILY = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
/** The Tide's colour on the map, and the colour of an alliance breaking. */
export const TIDE_COLOR = '#7fd8ff';
export const RIFT_COLOR = '#ff6b81';
/** How long a battle's flash stays on the map, in milliseconds. */
export const BATTLE_FLASH_MS = 2600;

/**
 * An alliance breaking, which spreads across the map at ship speed. `at` is the server time it reaches each system, in map order.
 */
export interface Front {
  at: Float64Array;
  /** Index of the system it starts from. */
  origin: number;
  color: string;
  /** Words drawn beside the origin. */
  label: string;
}

/** A point part-way along a line of points, with `t` from 0 to 1. */
function along(points: readonly THREE.Vector3[], t: number, out: THREE.Vector3): THREE.Vector3 {
  const f = THREE.MathUtils.clamp(t, 0, 1) * (points.length - 1);
  const i = Math.min(Math.floor(f), points.length - 2);
  return out.lerpVectors(points[i]!, points[i + 1]!, f - i);
}

/**
 * Draws what is happening to the galaxy as a whole on the 2D canvas, under
 * the ships: the Tide and what it will strike, alliances breaking, blockades on this
 * player's supply, and the flash of each battle. Like the ships, none of it is
 * sent frame by frame: every front is worked out from when it reaches each
 * system and the shared clock.
 */
export class EventLayer {
  /** Fronts now on the map. Set by whoever knows the game state. */
  fronts: Front[] = [];
  /** Systems where an enemy ship sits on this player's supply, with the enemy's colour. */
  blockades: { index: number; color: string }[] = [];
  /** False with reduced motion: nothing pulses. */
  animate = true;

  private readonly ctx: CanvasRenderingContext2D;
  private readonly positions: readonly THREE.Vector3[];
  private readonly hopPoints: (hop: RouteHop) => THREE.Vector3[];
  private readonly indexById: Map<string, number>;
  /** Every link ships can fly, once each. */
  private readonly links: RouteHop[] = [];
  private readonly v = new THREE.Vector3();
  private readonly w = new THREE.Vector3();
  private readonly s = new THREE.Vector3();

  constructor(canvas: HTMLCanvasElement, graph: RouteGraph, positions: readonly THREE.Vector3[], hopPoints: (hop: RouteHop) => THREE.Vector3[]) {
    this.ctx = canvas.getContext('2d')!;
    this.positions = positions;
    this.hopPoints = hopPoints;
    this.indexById = graph.index;
    graph.edges.forEach((edges, from) => {
      for (const edge of edges) {
        if (edge.to > from) this.links.push({ from, to: edge.to, laneId: edge.lane >= 0 ? graph.lanes[edge.lane]!.id : null });
      }
    });
  }

  /** Draws everything. Call after the labels and before the ships, with the canvas already sized. */
  draw(camera: THREE.Camera, store: GameStore, width: number, height: number, dpr: number): void {
    if (store.link !== 'online') return;
    const { ctx } = this;
    const now = store.now();
    const beat = this.animate ? performance.now() / 1000 : 0;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    for (const front of this.fronts) {
      this.drawFront(camera, front, now, width, height);
      this.drawOrigin(camera, front, width, height);
    }
    this.drawTide(camera, store, now, beat, width, height);
    this.labels.length = 0;
    ctx.lineCap = 'butt';

    // An enemy ship sitting on this player's supply: a barred ring.
    for (const { index, color } of this.blockades) {
      const p = this.project(this.positions[index]!, camera, width, height);
      if (!p) continue;
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.75;
      ctx.setLineDash([2.5, 3]);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 13.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(p.x - 9.5, p.y + 9.5);
      ctx.lineTo(p.x + 9.5, p.y - 9.5);
      ctx.stroke();
    }

    for (const { battle, at } of store.battleLog) {
      const age = (now - at) / BATTLE_FLASH_MS;
      if (age < 0 || age >= 1) continue;
      const a = this.indexById.get(battle.between ? battle.between[0] : battle.at);
      const b = this.indexById.get(battle.between ? battle.between[1] : battle.at);
      if (a === undefined || b === undefined) continue;
      const where = this.v.lerpVectors(this.positions[a]!, this.positions[b]!, 0.5);
      const p = this.project(where, camera, width, height);
      if (!p) continue;
      const attacker = store.players.get(battle.attacker)?.color ?? (battle.by === 'tide' ? TIDE_COLOR : '#ffffff');
      const defender = store.players.get(battle.defender)?.color ?? '#ffffff';
      // One ring for each ship lost, up to a few a side; without a full account, one for whoever is known to have lost one.
      const { forces } = battle;
      const rings = forces ? [...forces.attacker.lost.slice(0, 4).map(() => attacker), ...forces.defender.lost.slice(0, 4).map(() => defender)] : [attacker];
      this.drawFlash(p.x, p.y, this.animate ? age : 0.35, attacker, defender, battle.by === 'defences', rings);
    }
    ctx.globalAlpha = 1;
  }

  /** A battle: tracer lines thrown outwards in both sides' colours, and a ring for each ship lost. */
  private drawFlash(x: number, y: number, age: number, attacker: string, defender: string, defences: boolean, rings: string[]): void {
    const { ctx } = this;
    const fade = 1 - age;
    const ease = 1 - (1 - age) ** 3;
    ctx.lineWidth = 1.5;
    const spokes = 10;
    for (let i = 0; i < spokes; i++) {
      // Defences fire outwards only; two ships trade fire.
      const mine = defences || i % 2 === 0;
      const angle = (i / spokes) * Math.PI * 2 + 0.3;
      const inner = 5 + ease * (mine ? 12 : 9);
      const outer = inner + 5 + fade * 7;
      ctx.globalAlpha = fade;
      ctx.strokeStyle = mine ? defender : attacker;
      ctx.setLineDash([3, 2.5]);
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(angle) * inner, y + Math.sin(angle) * inner);
      ctx.lineTo(x + Math.cos(angle) * outer, y + Math.sin(angle) * outer);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    rings.forEach((color, i) => {
      ctx.globalAlpha = fade * 0.9;
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 4 + ease * (20 + i * 6), 0, Math.PI * 2);
      ctx.stroke();
    });
    ctx.globalAlpha = fade;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y, 2.5 * fade + 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  /** Where a front is right now: a bright point with a short tail on every link it is part-way along. */
  private drawFront(camera: THREE.Camera, front: Front, now: number, width: number, height: number): void {
    const { ctx } = this;
    const { at } = front;
    ctx.strokeStyle = front.color;
    ctx.fillStyle = front.color;
    const heads: { x: number; y: number }[] = [];
    ctx.beginPath();
    for (const link of this.links) {
      let hop = link;
      let [reached, ahead] = [at[link.from]!, at[link.to]!];
      if (reached > ahead) {
        hop = { from: link.to, to: link.from, laneId: link.laneId };
        [reached, ahead] = [ahead, reached];
      }
      if (now < reached || now >= ahead) continue;
      const points = this.hopPoints(hop);
      const t = (now - reached) / (ahead - reached);
      const head = this.project(along(points, t, this.v), camera, width, height);
      const tail = head && this.project(along(points, Math.max(0, t - 0.12), this.w), camera, width, height, 4000);
      if (!head || !tail) continue;
      heads.push(head);
      ctx.moveTo(tail.x, tail.y);
      ctx.lineTo(head.x, head.y);
    }
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.globalAlpha = 0.95;
    ctx.beginPath();
    for (const head of heads) {
      ctx.moveTo(head.x + 2, head.y);
      ctx.arc(head.x, head.y, 2, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  /**
   * The Tide: rings at its origin, a streak on its way to each system it will
   * strike, and a ring round each of those that tightens as breakers gather.
   */
  private drawTide(camera: THREE.Camera, store: GameStore, now: number, beat: number, width: number, height: number): void {
    const { ctx } = this;
    const { tide } = store;
    const start = tide?.origin ? this.indexById.get(tide.origin) : undefined;
    if (!tide || start === undefined) return;
    ctx.strokeStyle = TIDE_COLOR;
    ctx.fillStyle = TIDE_COLOR;
    const from = this.project(this.positions[start]!, camera, width, height);
    if (from) {
      ctx.lineWidth = 1.5;
      for (let ring = 0; ring < 3; ring++) {
        const phase = (beat * 0.6 + ring / 3) % 1;
        ctx.globalAlpha = this.animate ? 1 - phase : 0.7 - ring * 0.2;
        ctx.beginPath();
        ctx.arc(from.x, from.y, 10 + (this.animate ? phase : (ring + 1) / 3) * 22, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    for (const strike of tide.strikes) {
      const index = this.indexById.get(strike.system);
      if (strike.outcome !== null || index === undefined) continue;
      const p = this.project(this.positions[index]!, camera, width, height);
      if (!p) continue;
      const gathered = strike.breakers !== null;
      const origin = this.project(this.positions[start]!, camera, width, height, 4000);
      if (!gathered && origin && index !== start) {
        const t = Math.min(1, Math.max(0, (now - tide.tremorAt) / (strike.gathersAt - tide.tremorAt)));
        const head = { x: origin.x + (p.x - origin.x) * t, y: origin.y + (p.y - origin.y) * t };
        ctx.lineWidth = 1;
        ctx.globalAlpha = 0.35;
        ctx.setLineDash([2, 6]);
        ctx.beginPath();
        ctx.moveTo(head.x, head.y);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.lineWidth = 2;
        ctx.globalAlpha = 0.6;
        ctx.beginPath();
        ctx.moveTo(origin.x, origin.y);
        ctx.lineTo(head.x, head.y);
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.arc(head.x, head.y, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      const share = gathered ? Math.min(1, Math.max(0, (strike.landsAt - now) / Math.max(1, strike.landsAt - strike.gathersAt))) : 1;
      ctx.globalAlpha = gathered && this.animate ? 0.65 + 0.35 * Math.sin(beat * 6) : 0.85;
      ctx.lineWidth = gathered ? 2.25 : 1.5;
      ctx.setLineDash(gathered ? [] : [4, 4]);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 17 + share * 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
      const label = !gathered ? `Tide in ${formatCountdown(strike.gathersAt - now)}` : share > 0 ? `${breakersText(strike.breakers!)}, in ${formatCountdown(strike.landsAt - now)}` : `${breakersText(strike.breakers!)} attacking`;
      this.label(label, p.x + 22, p.y - 18, TIDE_COLOR);
    }
    if (from && !tide.strikes.some((strike) => strike.system === tide.origin && strike.outcome === null)) this.label(`Tide ${tide.n} comes from here`, from.x + 20, from.y + 16, TIDE_COLOR);
  }

  /** Where labels have been put in this frame, so that those of systems close together do not cover each other. */
  private readonly labels: { x: number; y: number; width: number }[] = [];

  /** A few words on the map, moved down as far as it takes to be clear of the others. */
  private label(text: string, x: number, y: number, color: string): void {
    const { ctx } = this;
    ctx.font = `600 11px ${FONT_FAMILY}`;
    const width = ctx.measureText(text).width;
    for (let i = 0; i < this.labels.length; i++) {
      const other = this.labels[i]!;
      if (Math.abs(other.y - y) >= 14 || x > other.x + other.width + 6 || other.x > x + width + 6) continue;
      y = other.y + 14;
      i = -1;
    }
    this.labels.push({ x, y, width });
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(4, 6, 12, 0.85)';
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }

  /** Where an alliance broke: a ring broken in two, with a few words beside it. */
  private drawOrigin(camera: THREE.Camera, front: Front, width: number, height: number): void {
    const { ctx } = this;
    const p = this.project(this.positions[front.origin]!, camera, width, height);
    if (!p) return;
    ctx.strokeStyle = front.color;
    ctx.lineWidth = 1.5;
    for (const start of [0.35, Math.PI + 0.35]) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 15, start, start + Math.PI - 0.7);
      ctx.stroke();
    }
    this.label(front.label, p.x + 20, p.y + 16, front.color);
  }

  /** Canvas coordinates of a world point, or null if it is behind the camera or far off screen. */
  private project(point: THREE.Vector3, camera: THREE.Camera, width: number, height: number, margin = 40): { x: number; y: number } | null {
    const v = this.s.copy(point).project(camera);
    if (v.z <= -1 || v.z >= 1) return null;
    const x = (v.x * 0.5 + 0.5) * width;
    const y = (-v.y * 0.5 + 0.5) * height;
    return x > -margin && x < width + margin && y > -margin && y < height + margin ? { x, y } : null;
  }
}
