import { endsOf, type Cover, RELIC_RADIUS, isRebel, isRisen, RISEN_GUNS, isGreat, isPatrol, isFortress, DEN, FIELD_RADIUS, FITS, HAVEN_RADIUS, isBreaker, isDepot, isFreighter, isPost, type Belt, type FieldUnit, type WardenKind, WARDENS } from '@galaxy/shared';
import { TIDE_COLOR } from './events.ts';
import { PATROL_COLOR, RAIDER_COLOR, RELIC_COLOR, REBEL_COLOR, SITE_COLOR, STANCE_COLOR } from './glyphs.ts';
import type { RelicMark } from './fieldScene.ts';
import type { GameStore } from './store.ts';

// A small chart of all the space round a system's main world, haven and
// outskirts, with what this player's ships can see and have found in it. It
// turns with the view, so that up on it is up on the screen.

export interface Heading {
  x: number;
  y: number;
}

/** From a place in the field to one on the chart, with `scale` pixels to a unit and the main world at 0, 0. */
export function toChart(x: number, y: number, azimuth: number, scale: number): Heading {
  const [sin, cos] = [Math.sin(azimuth), Math.cos(azimuth)];
  return { x: (x * cos - y * sin) * scale, y: (x * sin + y * cos) * scale };
}

/** And back, no further out than the edge of the field. */
export function fromChart(px: number, py: number, azimuth: number, scale: number): Heading {
  const [sin, cos] = [Math.sin(azimuth), Math.cos(azimuth)];
  const [right, down] = [px / scale, py / scale];
  const out = Math.max(1, Math.hypot(right, down) / FIELD_RADIUS);
  return { x: (right * cos + down * sin) / out, y: (-right * sin + down * cos) / out };
}

export class Radar {
  private readonly ctx: CanvasRenderingContext2D;
  private azimuth = 0;
  private scale = 1;
  private readonly canvas: HTMLCanvasElement;

  /** `onGo` is told where in the field the chart was pressed. */
  constructor(canvas: HTMLCanvasElement, onGo: (x: number, y: number) => void) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      const box = canvas.getBoundingClientRect();
      const at = fromChart(e.clientX - box.left - box.width / 2, e.clientY - box.top - box.height / 2, this.azimuth, this.scale);
      onGo(at.x, at.y);
    });
  }

  draw(store: GameStore, units: readonly FieldUnit[], system: string, kind: WardenKind, chosen: ReadonlySet<string>, goal: Heading | null, belt: Belt | null, places: readonly Cover[], relic: { x: number; y: number; marks: readonly RelicMark[] } | null, azimuth: number, time: number, dpr: number): void {
    const { canvas, ctx } = this;
    const field = store.field;
    const size = canvas.clientWidth;
    if (!field || field.system !== system || size === 0) return;
    if (canvas.width !== Math.round(size * dpr)) canvas.width = canvas.height = Math.round(size * dpr);
    const scale = (this.scale = (size / 2 - 5) / FIELD_RADIUS);
    this.azimuth = azimuth;
    ctx.setTransform(dpr, 0, 0, dpr, (size / 2) * dpr, (size / 2) * dpr);
    ctx.clearRect(-size / 2, -size / 2, size, size);
    const at = (x: number, y: number) => toChart(x, y, azimuth, scale);
    const circle = (x: number, y: number, r: number) => {
      const p = at(x, y);
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    };

    // The field, the haven in it, and the belt, which runs on past the edge.
    ctx.save();
    circle(0, 0, FIELD_RADIUS * scale);
    ctx.fillStyle = 'rgba(9, 14, 25, 0.93)';
    ctx.fill();
    ctx.clip();
    if (belt) {
      ctx.strokeStyle = 'rgba(200, 180, 150, 0.2)';
      ctx.lineWidth = Math.max(3, 12 * scale);
      circle(belt.x, belt.y, belt.radius * scale);
      ctx.stroke();
    }
    // Dust to hide in, as one pale patch to a cloud, and wrecks to hide behind.
    for (const place of places) {
      ctx.beginPath();
      if (place.kind === 'dust') {
        for (const puff of place.puffs) {
          const p = at(puff.x, puff.y);
          ctx.moveTo(p.x + puff.r * scale, p.y);
          ctx.arc(p.x, p.y, puff.r * scale, 0, Math.PI * 2);
        }
        ctx.fillStyle = 'rgba(213, 192, 164, 0.46)';
        ctx.fill();
        continue;
      }
      const [a, b] = endsOf(place).map((end) => at(end.x, end.y)) as [Heading, Heading];
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.strokeStyle = 'rgba(214, 222, 236, 0.8)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(127, 240, 220, 0.07)';
    const mine = units.filter((unit) => unit.owner === store.you && !isPost(unit.id));
    for (const ship of mine) {
      circle(ship.x, ship.y, FITS[store.ships.get(ship.id)?.fit ?? 'cutter'].sensors * scale);
      ctx.fill();
    }
    const stance = field.roused ? 'enemy' : store.peopleAt(system)?.stance ?? 'enemy';
    ctx.strokeStyle = 'rgba(255, 93, 93, 0.45)';
    ctx.lineWidth = 1;
    for (const site of field.sites) {
      if (site.kind !== 'den' || site.spent || field.truce) continue;
      circle(site.x, site.y, DEN.range * scale);
      ctx.stroke();
    }
    for (const unit of units) {
      if (!isRisen(unit.id)) continue;
      circle(unit.x, unit.y, RISEN_GUNS.range * scale);
      ctx.stroke();
    }
    if (stance === 'enemy') {
      for (const unit of units) {
        if (!/^w\d+$/.test(unit.id)) continue;
        circle(unit.x, unit.y, WARDENS[kind].aggro * scale);
        ctx.stroke();
      }
    }
    // Which way a ship has heard something it has not found.
    const { echo } = field;
    const hears = echo && mine.find((unit) => unit.id === echo.ship);
    if (echo && hears) {
      const from = at(hears.x, hears.y);
      const to = at(hears.x + Math.cos(echo.bearing) * FIELD_RADIUS, hears.y + Math.sin(echo.bearing) * FIELD_RADIUS);
      const way = Math.atan2(to.y - from.y, to.x - from.x);
      ctx.fillStyle = `rgba(127, 240, 220, ${(0.3 + 0.1 * Math.sin(time * 4)).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.arc(from.x, from.y, size, way - Math.PI / 16, way + Math.PI / 16);
      ctx.fill();
    }
    ctx.restore();

    ctx.strokeStyle = 'rgba(143, 166, 201, 0.5)';
    ctx.lineWidth = 1;
    circle(0, 0, FIELD_RADIUS * scale);
    ctx.stroke();
    ctx.setLineDash([2, 3]);
    circle(0, 0, HAVEN_RADIUS * scale);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffcf70';
    circle(0, 0, 3);
    ctx.fill();

    // The relic, as large as it is, with a light for each thing on it that this player has not read.
    if (relic) {
      ctx.strokeStyle = RELIC_COLOR;
      ctx.globalAlpha = 0.55;
      circle(relic.x, relic.y, RELIC_RADIUS * scale);
      ctx.stroke();
      ctx.fillStyle = RELIC_COLOR;
      ctx.globalAlpha = 0.6 + 0.4 * Math.sin(time * 3);
      for (const mark of relic.marks) {
        if (mark.read) continue;
        circle(mark.x, mark.y, 2.2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    for (const site of field.sites) {
      const p = at(site.x, site.y);
      ctx.globalAlpha = site.spent ? 0.35 : 1;
      ctx.fillStyle = SITE_COLOR[site.kind];
      const r = site.kind === 'den' ? 4 : 3;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - r);
      ctx.lineTo(p.x + r, p.y);
      ctx.lineTo(p.x, p.y + r);
      ctx.lineTo(p.x - r, p.y);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    if (goal && chosen.size > 0) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
      circle(goal.x, goal.y, 3.5);
      ctx.stroke();
    }
    // This player's ships last, so that nothing hides them.
    for (const unit of [...units].sort((a, b) => Number(a.owner === store.you) - Number(b.owner === store.you))) {
      const own = unit.owner === store.you && !isPost(unit.id);
      ctx.fillStyle = isBreaker(unit.id) ? TIDE_COLOR : isPatrol(unit.id) ? PATROL_COLOR : unit.owner !== null ? store.players.get(unit.owner)?.color ?? '#ffffff' : isRisen(unit.id) || isRebel(unit.id) || (/^h\d+$/.test(unit.id) && store.rebelsAt(system)) ? REBEL_COLOR : /^[rh]\d+$/.test(unit.id) ? RAIDER_COLOR : STANCE_COLOR[stance];
      // Depots are small squares, and freighters larger ones, so that they are not taken for ships.
      if (isDepot(unit.id) || isFreighter(unit.id)) {
        const p = at(unit.x, unit.y);
        const side = isFortress(unit.id) ? 6 : isGreat(unit.id) ? 7 : isDepot(unit.id) ? 3.5 : 5;
        ctx.fillRect(p.x - side / 2, p.y - side / 2, side, side);
        continue;
      }
      circle(unit.x, unit.y, own ? 3 : isRisen(unit.id) ? 4 : 2.4);
      ctx.fill();
      if (!own || !chosen.has(unit.id)) continue;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    }
  }
}
