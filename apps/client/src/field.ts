import {
  FIELD_RADIUS,
  WARDEN_AGGRO,
  wardenPosts,
  type FieldUnit,
  type Point,
} from '@galaxy/shared';
import { drawShip } from './glyphs.ts';
import type { GameStore } from './store.ts';

const FONT_FAMILY = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
export const WARDEN_COLOR = '#ff5d5d';
/** Frames arrive ten times a second; drawing this far behind the newest lets movement be smoothed between two of them. */
const RENDER_DELAY_MS = 110;

/** Turns a point in the field into a place on the screen. */
export type Project = (x: number, y: number) => Point;

/**
 * Draws the space round a system's main world while this player is there:
 * the edge of the field, the wardens and the ground they guard, every ship
 * with its hull, who is firing at whom, and where this player's group was
 * last sent. In the line style of the rest of the map.
 */
export class FieldLayer {
  private readonly ctx: CanvasRenderingContext2D;
  /** Where this player last sent their group, and when. */
  goal: (Point & { at: number }) | null = null;
  animate = true;

  constructor(canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
  }

  /** A circle lying in the field's plane, as it appears on screen. */
  private ring(project: Project, cx: number, cy: number, radius: number): void {
    const { ctx } = this;
    ctx.beginPath();
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const p = project(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  }

  draw(store: GameStore, seed: number, system: string, tier: number, project: Project, time: number, dpr: number): void {
    const field = store.field;
    if (store.link !== 'online' || !field || field.system !== system) return;
    const { ctx } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineJoin = 'round';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Where each unit is now: part-way between the last two frames.
    const span = Math.max(1, field.at - field.prevAt);
    const k = Math.min(1, Math.max(0, (Date.now() - RENDER_DELAY_MS - field.prevAt) / span));
    const units = [...field.units.values()].map((unit) => {
      const before = field.prev.get(unit.id) ?? unit;
      return { ...unit, x: before.x + (unit.x - before.x) * k, y: before.y + (unit.y - before.y) * k, heading: before.heading + Math.atan2(Math.sin(unit.heading - before.heading), Math.cos(unit.heading - before.heading)) * k };
    });
    const placed = new Map(units.map((unit) => [unit.id, { unit, at: project(unit.x, unit.y) }]));
    const wardens = units.filter((unit) => unit.owner === null);

    // The edge of the field.
    ctx.strokeStyle = 'rgba(143, 166, 201, 0.22)';
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 6]);
    this.ring(project, 0, 0, FIELD_RADIUS);

    // The ground each remaining warden guards: come inside and it wakes.
    if (wardens.length > 0) {
      ctx.strokeStyle = 'rgba(255, 93, 93, 0.5)';
      ctx.setLineDash([5, 5]);
      wardenPosts(seed, system, tier).forEach((post, i) => {
        if (wardens.some((warden) => warden.id === `w${i}`)) this.ring(project, post.x, post.y, WARDEN_AGGRO);
      });
    }
    ctx.setLineDash([]);

    // Where this player's group is heading.
    const mine = units.filter((unit) => unit.owner === store.you);
    if (this.goal && mine.length > 0) {
      const g = project(this.goal.x, this.goal.y);
      const age = (Date.now() - this.goal.at) / 1000;
      const arrived = mine.some((unit) => Math.hypot(unit.x - this.goal!.x, unit.y - this.goal!.y) < 1.5);
      if (!arrived || age < 0.6) {
        const color = store.me?.color ?? '#ffffff';
        ctx.strokeStyle = color;
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 5]);
        ctx.beginPath();
        const lead = placed.get(mine[0]!.id)!.at;
        ctx.moveTo(lead.x, lead.y);
        ctx.lineTo(g.x, g.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 0.9;
        const pulse = this.animate && age < 0.6 ? 1 - age / 0.6 : 0;
        ctx.beginPath();
        ctx.arc(g.x, g.y, 5 + pulse * 12, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(g.x - 3, g.y);
        ctx.lineTo(g.x + 3, g.y);
        ctx.moveTo(g.x, g.y - 3);
        ctx.lineTo(g.x, g.y + 3);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }

    // Fire: a dashed tracer from each unit to what it is shooting.
    for (const { unit, at } of placed.values()) {
      const target = unit.aim ? placed.get(unit.aim) : undefined;
      if (!target) continue;
      ctx.strokeStyle = unit.owner === null ? WARDEN_COLOR : store.players.get(unit.owner)?.color ?? '#ffffff';
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = 1.25;
      ctx.setLineDash([4, 7]);
      ctx.lineDashOffset = this.animate ? -time * 60 : 0;
      ctx.beginPath();
      ctx.moveTo(at.x, at.y);
      ctx.lineTo(target.at.x, target.at.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.lineDashOffset = 0;
      // A spark where it lands.
      const flicker = this.animate ? 2 + ((time * 9 + at.x) % 1) * 3 : 3;
      ctx.beginPath();
      ctx.arc(target.at.x, target.at.y, flicker, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    const named = new Set<string>();
    for (const { unit, at } of placed.values()) {
      // Turned into screen space, so a tilted view still shows ships pointing the way they do.
      const ahead = project(unit.x + Math.cos(unit.heading), unit.y + Math.sin(unit.heading));
      const heading = Math.atan2(ahead.y - at.y, ahead.x - at.x);
      const warden = unit.owner === null;
      const color = warden ? WARDEN_COLOR : store.players.get(unit.owner!)?.color ?? '#ffffff';
      if (warden) this.drawWarden(at.x, at.y, color, unit.aim !== null, time);
      else {
        if (unit.burn) this.drawBurn(at.x, at.y, heading, time);
        drawShip(ctx, at.x, at.y, heading, unit.owner === store.you ? 10 : 9, color, unit.owner === store.you);
      }
      this.drawHull(at.x, at.y + (warden ? 15 : 14), unit, color);
      if (warden || named.has(unit.owner!)) continue;
      named.add(unit.owner!);
      ctx.font = `500 11px ${FONT_FAMILY}`;
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(4, 6, 12, 0.85)';
      const name = unit.owner === store.you ? 'You' : store.players.get(unit.owner!)?.name ?? '';
      ctx.strokeText(name, at.x, at.y - 16);
      ctx.fillStyle = color;
      ctx.fillText(name, at.x, at.y - 16);
    }
    ctx.textAlign = 'left';
  }

  /** The engine burning: a short flame behind the ship. Without it, the ship is coasting. */
  private drawBurn(x: number, y: number, heading: number, time: number): void {
    const { ctx } = this;
    const length = 8 + (this.animate ? ((time * 11) % 1) * 5 : 3);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(heading);
    ctx.strokeStyle = '#ffd9a0';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-8, -2.5);
    ctx.lineTo(-8 - length, 0);
    ctx.lineTo(-8, 2.5);
    ctx.stroke();
    ctx.restore();
  }

  /** A warden: a barred diamond, turning slowly, brighter while it fires. */
  private drawWarden(x: number, y: number, color: string, firing: boolean, time: number): void {
    const { ctx } = this;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(this.animate ? time * 0.5 : 0);
    ctx.strokeStyle = color;
    ctx.fillStyle = firing ? 'rgba(255, 93, 93, 0.35)' : 'rgba(4, 6, 12, 0.8)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(9, 0);
    ctx.lineTo(0, 9);
    ctx.lineTo(-9, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-4.5, 0);
    ctx.lineTo(4.5, 0);
    ctx.stroke();
    ctx.restore();
  }

  /** A short bar under a unit: how much of its hull is left. Hidden while it is whole. */
  private drawHull(x: number, y: number, unit: FieldUnit, color: string): void {
    if (unit.hull >= unit.max) return;
    const { ctx } = this;
    const width = 22;
    const share = Math.max(0, unit.hull / unit.max);
    ctx.fillStyle = 'rgba(4, 6, 12, 0.85)';
    ctx.fillRect(x - width / 2 - 1, y - 1, width + 2, 5);
    ctx.fillStyle = share < 0.3 ? '#ff5d5d' : color;
    ctx.fillRect(x - width / 2, y, width * share, 3);
  }
}
