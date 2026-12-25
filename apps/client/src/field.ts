import {
  BATTERY,
  BREAKER,
  DEN_HULL,
  FIELD_RADIUS,
  HAVEN_RADIUS,
  FITS,
  SITE_INFO,
  WARDENS,
  breakerMuster,
  isBattery,
  isBreaker,
  strikeOn,
  wardenPosts,
  type FieldUnit,
  type Fit,
  type Point,
  type Site,
  type WardenKind,
} from '@galaxy/shared';
import { RAIDER_COLOR, SITE_COLOR, STANCE_COLOR, drawBattery, drawBreaker, drawRaider, drawShip, drawSite, drawWarden } from './glyphs.ts';
import { TIDE_COLOR } from './events.ts';
import type { GameStore } from './store.ts';

const FONT_FAMILY = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
/** Frames arrive ten times a second; drawing this far behind the newest lets movement be smoothed between two of them. */
const RENDER_DELAY_MS = 110;

/** Turns a point in the field into a place on the screen. */
export type Project = (x: number, y: number) => Point;

/**
 * Draws the space round a system's main world while this player is there:
 * the haven and the outskirts beyond it, the wardens and the ground they
 * guard, the batteries of its holder, raiders and structures that have been found, every ship with its
 * hull, who is firing at whom, and where this player's ships were last sent. In the line style of the rest of the map.
 */
export class FieldLayer {
  private readonly ctx: CanvasRenderingContext2D;
  /** Where this player last sent their group, and when. */
  goal: (Point & { at: number }) | null = null;
  /** This player's ships that orders go to. Drawn with corner marks when they are not all of them. */
  chosen: ReadonlySet<string> = new Set();
  /** Where this player's ships were last drawn, so they can be clicked on. */
  private placed: { id: string; x: number; y: number }[] = [];
  animate = true;

  constructor(canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
  }

  /** The ship of this player's under a point on the screen, or null. */
  pick(x: number, y: number): string | null {
    const near = this.placed.map((ship) => ({ id: ship.id, d: Math.hypot(ship.x - x, ship.y - y) })).sort((a, b) => a.d - b.d)[0];
    return near && near.d <= 14 ? near.id : null;
  }

  /** The middle of the ships orders go to, on the screen, and whether any is moving. Null if there are none. */
  centre(): (Point & { moving: boolean }) | null {
    const ships = this.placed.filter((ship) => this.chosen.has(ship.id));
    if (ships.length === 0) return null;
    const mean = (of: (ship: Point) => number) => ships.reduce((sum, ship) => sum + of(ship), 0) / ships.length;
    return { x: mean((ship) => ship.x), y: mean((ship) => ship.y), moving: this.moving };
  }
  private moving = false;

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

  draw(store: GameStore, seed: number, system: string, kind: WardenKind, project: Project, time: number, dpr: number): void {
    const field = store.field;
    this.placed = [];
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
    const fitOf = (unit: FieldUnit): Fit => store.ships.get(unit.id)?.fit ?? 'cutter';
    const wardens = units.filter((unit) => unit.id.startsWith('w'));
    const mine = units.filter((unit) => unit.owner === store.you && !isBattery(unit.id));
    this.placed = mine.map((unit) => ({ id: unit.id, ...placed.get(unit.id)!.at }));
    this.moving = mine.some((unit) => {
      const before = this.chosen.has(unit.id) ? field.prev.get(unit.id) : undefined;
      const latest = field.units.get(unit.id)!;
      return before !== undefined && Math.hypot(latest.x - before.x, latest.y - before.y) > 0.15;
    });

    // The edge of the haven, and of the outskirts.
    ctx.strokeStyle = 'rgba(143, 166, 201, 0.34)';
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 6]);
    this.ring(project, 0, 0, HAVEN_RADIUS);
    ctx.strokeStyle = 'rgba(143, 166, 201, 0.14)';
    ctx.setLineDash([]);
    this.ring(project, 0, 0, FIELD_RADIUS);
    // How far this player's ships see, out there.
    ctx.strokeStyle = 'rgba(127, 240, 220, 0.2)';
    for (const ship of mine) {
      if (Math.hypot(ship.x, ship.y) > HAVEN_RADIUS) this.ring(project, ship.x, ship.y, FITS[fitOf(ship)].sensors);
    }
    this.drawSites(field.sites, project);
    if (field.echo && placed.has(field.echo.ship)) this.drawEcho(field.echo, placed.get(field.echo.ship)!.unit, project, time);

    // Wardens wear what they are to this player: enemies if roused, whatever their people think.
    const stance = field.roused ? 'enemy' : store.peopleAt(system)?.stance ?? 'enemy';
    const wardenColor = STANCE_COLOR[stance];
    // The ground each warden in sight guards against this player: come inside and it wakes. Those that hide are not sent until spotted.
    if (wardens.length > 0 && stance === 'enemy') {
      ctx.strokeStyle = 'rgba(255, 93, 93, 0.5)';
      ctx.setLineDash([5, 5]);
      wardenPosts(seed, system, store.populationAt(system).wardens).forEach((post, i) => {
        if (wardens.some((warden) => warden.id === `w${i}`)) this.ring(project, post.x, post.y, WARDENS[kind].aggro);
      });
    }
    // How far batteries reach: a warning round an enemy's, and just a mark round a friend's.
    for (const battery of units.filter((unit) => isBattery(unit.id))) {
      const friend = battery.owner === store.you || store.relation(battery.owner!) === 'ally';
      ctx.strokeStyle = friend ? 'rgba(127, 240, 220, 0.22)' : 'rgba(255, 93, 93, 0.5)';
      ctx.setLineDash(friend ? [2, 6] : [5, 5]);
      this.ring(project, battery.x, battery.y, BATTERY.range);
    }
    // Where breakers gather, until they come in: go inside and they come for you.
    // Those that have stayed behind at a wild system do the same.
    const strike = strikeOn(store.tide, system);
    const gathering = strike?.breakers ? (store.now() < strike.landsAt ? store.tide!.n : null) : store.wild.get(system)?.breakers ? store.wild.get(system)!.tide : null;
    if (gathering !== null) {
      const muster = breakerMuster(seed, system, gathering);
      ctx.strokeStyle = TIDE_COLOR;
      ctx.globalAlpha = 0.6;
      ctx.setLineDash([5, 5]);
      this.ring(project, muster.x, muster.y, BREAKER.sight);
      ctx.globalAlpha = 1;
    }
    ctx.setLineDash([]);

    // Where this player's ships are heading.
    const sent = mine.filter((unit) => this.chosen.has(unit.id));
    if (this.goal && sent.length > 0) {
      const g = project(this.goal.x, this.goal.y);
      const age = (Date.now() - this.goal.at) / 1000;
      const arrived = sent.some((unit) => Math.hypot(unit.x - this.goal!.x, unit.y - this.goal!.y) < 1.5);
      if (!arrived || age < 0.6) {
        const color = store.me?.color ?? '#ffffff';
        ctx.strokeStyle = color;
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 5]);
        ctx.beginPath();
        const lead = placed.get(sent[0]!.id)!.at;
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

    // Mending: a steady green line from a tender to the ship it is working on.
    for (const { unit, at } of placed.values()) {
      const patient = unit.mends ? placed.get(unit.mends) : undefined;
      if (!patient) continue;
      ctx.strokeStyle = SITE_COLOR.drydock;
      ctx.globalAlpha = 0.8;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(at.x, at.y);
      ctx.lineTo(patient.at.x, patient.at.y);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(patient.at.x, patient.at.y, this.animate ? 13 + Math.sin(time * 4) * 1.5 : 13, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Fire: a dashed tracer from each unit to what it is shooting.
    for (const { unit, at } of placed.values()) {
      const den = unit.aim?.startsWith('d') ? field.sites.find((site) => `d${site.id}` === unit.aim) : undefined;
      const target = den ? { at: project(den.x, den.y) } : unit.aim ? placed.get(unit.aim) : undefined;
      if (!target) continue;
      ctx.strokeStyle = isBreaker(unit.id) ? TIDE_COLOR : unit.id.startsWith('r') ? RAIDER_COLOR : unit.owner === null ? wardenColor : store.players.get(unit.owner)?.color ?? '#ffffff';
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
      const warden = unit.id.startsWith('w');
      const raider = unit.id.startsWith('r');
      const battery = isBattery(unit.id);
      const breaker = isBreaker(unit.id);
      const color = breaker ? TIDE_COLOR : warden ? wardenColor : raider ? RAIDER_COLOR : store.players.get(unit.owner!)?.color ?? '#ffffff';
      if (warden) drawWarden(ctx, kind, at.x, at.y, heading, 9, color, unit.aim !== null, this.animate ? time * 0.5 : 0);
      else if (battery) drawBattery(ctx, at.x, at.y, heading, 9, color, unit.aim !== null);
      else {
        if (unit.burn) this.drawBurn(at.x, at.y, heading, time);
        if (breaker) drawBreaker(ctx, at.x, at.y, heading, 9, color);
        else if (raider) drawRaider(ctx, at.x, at.y, heading, 9);
        else drawShip(ctx, at.x, at.y, heading, unit.owner === store.you ? 10 : 9, color, unit.owner === store.you, fitOf(unit));
        if (this.chosen.has(unit.id) && this.chosen.size < mine.length) this.drawChosen(at.x, at.y);
      }
      this.drawHull(at.x, at.y + (warden || battery ? 15 : 14), unit, color);
      if (unit.owner === null || named.has(`${unit.owner}|${battery}`)) continue;
      named.add(`${unit.owner}|${battery}`);
      ctx.font = `500 11px ${FONT_FAMILY}`;
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(4, 6, 12, 0.85)';
      const pilot = store.players.get(unit.owner)?.name ?? '';
      const name = battery ? (unit.owner === store.you ? 'Your battery' : `${pilot}'s battery`) : unit.owner === store.you ? 'You' : pilot;
      // A battery's goes below, clear of the ships that fight over it.
      const y = at.y + (battery ? 28 : -16);
      ctx.strokeText(name, at.x, y);
      ctx.fillStyle = color;
      ctx.fillText(name, at.x, y);
    }
    ctx.textAlign = 'left';
  }

  /** Structures this player has found: a sign, a name, and how far along they are with using it. */
  private drawSites(sites: readonly Site[], project: Project): void {
    const { ctx } = this;
    for (const site of sites) {
      const p = project(site.x, site.y);
      drawSite(ctx, site.kind, p.x, p.y, 12, site.spent);
      ctx.globalAlpha = site.spent ? 0.5 : 1;
      ctx.font = `500 11px ${FONT_FAMILY}`;
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(4, 6, 12, 0.85)';
      const name = `${SITE_INFO[site.kind].name}${site.spent ? (site.kind === 'den' ? ', destroyed' : ', stripped') : ''}`;
      ctx.strokeText(name, p.x, p.y + 28);
      ctx.fillStyle = SITE_COLOR[site.kind];
      ctx.fillText(name, p.x, p.y + 28);
      ctx.globalAlpha = 1;
      if (site.hull !== null && !site.spent) this.drawHull(p.x, p.y + 17, { hull: site.hull, max: DEN_HULL }, RAIDER_COLOR);
      if (site.progress > 0) {
        ctx.strokeStyle = SITE_COLOR[site.kind];
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 20, -Math.PI / 2, -Math.PI / 2 + site.progress * Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  /** An echo of something not yet found: ripples off the ship that hears it, roughly towards it, brighter the nearer it is. */
  private drawEcho(echo: { bearing: number; strength: number }, ship: Point, project: Project, time: number): void {
    const { ctx } = this;
    const phase = this.animate ? (time * 0.8) % 1 : 0.5;
    ctx.strokeStyle = '#7fd4f0';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 3; i++) {
      const out = 8 + (i + phase) * 4;
      ctx.globalAlpha = (0.25 + echo.strength * 0.75) * (1 - (i + phase) / 3.2);
      ctx.beginPath();
      for (let j = -4; j <= 4; j++) {
        const a = echo.bearing + j * 0.09;
        const p = project(ship.x + Math.cos(a) * out, ship.y + Math.sin(a) * out);
        if (j === -4) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  /** Four corners round a ship that orders go to. */
  private drawChosen(x: number, y: number): void {
    const { ctx } = this;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      ctx.moveTo(x + sx * 15, y + sy * 9);
      ctx.lineTo(x + sx * 15, y + sy * 15);
      ctx.lineTo(x + sx * 9, y + sy * 15);
    }
    ctx.stroke();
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

  /** A short bar under a unit: how much of its hull is left. Hidden while it is whole. */
  private drawHull(x: number, y: number, unit: Pick<FieldUnit, 'hull' | 'max'>, color: string): void {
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
