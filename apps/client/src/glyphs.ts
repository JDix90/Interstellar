import type { Fit, RelicPower, SiteKind, Stance, WardenKind } from '@galaxy/shared';

// The small drawn signs of the star chart: one for a ship, one for each relic.
// Everything is line-work on the 2D canvas, so it reads at any zoom and needs
// no image files.

export const RELIC_COLOR = '#ffd27a';
export const RAIDER_COLOR = '#ff9f45';
/** Wardens and their peoples, by what they are to this player. */
export const STANCE_COLOR: Record<Stance, string> = { ally: '#7fe0a0', neutral: '#a9b8cf', enemy: '#ff5d5d' };
export const SITE_COLOR: Record<SiteKind, string> = { derelict: '#b9c4d6', beacon: '#7fd4f0', drydock: '#8fe3a5', den: RAIDER_COLOR, wreck: '#7fd8ff' };
const OUTLINE = 'rgba(4, 6, 12, 0.9)';

/**
 * The outline of each fit, nose to the right, as points for a size of 1. A
 * dart, a needle with swept wings, a long forked spine, a blunt slab and a
 * round-shouldered box: told apart by shape alone, even small.
 */
const HULLS: Record<Fit, readonly (readonly [number, number])[]> = {
  cutter: [[1, 0], [-0.75, 0.65], [-0.4, 0], [-0.75, -0.65]],
  runner: [[1.25, 0], [-0.1, 0.22], [-0.95, 0.75], [-0.6, 0.12], [-0.6, -0.12], [-0.95, -0.75], [-0.1, -0.22]],
  lance: [[1.45, 0.16], [0.1, 0.24], [-0.25, 0.62], [-0.85, 0.62], [-0.6, 0], [-0.85, -0.62], [-0.25, -0.62], [0.1, -0.24], [1.45, -0.16]],
  bulwark: [[0.85, 0.42], [0.45, 0.92], [-0.8, 0.92], [-0.95, 0.4], [-0.95, -0.4], [-0.8, -0.92], [0.45, -0.92], [0.85, -0.42]],
  tender: [[0.95, 0.28], [0.35, 0.68], [-0.5, 0.68], [-0.85, 0.35], [-0.85, -0.35], [-0.5, -0.68], [0.35, -0.68], [0.95, -0.28]],
};

/** A ship: the shape of its fit pointing along `angle`, in its owner's colour. This player's own are outlined in white. */
export function drawShip(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, size: number, color: string, own: boolean, fit: Fit = 'cutter'): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  HULLS[fit].forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px * size, py * size) : ctx.lineTo(px * size, py * size)));
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = own ? 1.5 : 1;
  ctx.strokeStyle = own ? '#ffffff' : OUTLINE;
  ctx.stroke();
  // A tender carries a cross; a bulwark, a bar across its bows.
  if (fit === 'tender' || fit === 'bulwark') {
    ctx.beginPath();
    if (fit === 'tender') {
      ctx.moveTo(-size * 0.4, 0);
      ctx.lineTo(size * 0.35, 0);
      ctx.moveTo(-size * 0.02, -size * 0.38);
      ctx.lineTo(-size * 0.02, size * 0.38);
    } else {
      ctx.moveTo(size * 0.3, -size * 0.6);
      ctx.lineTo(size * 0.3, size * 0.6);
    }
    ctx.lineWidth = Math.max(1.25, size * 0.17);
    ctx.strokeStyle = OUTLINE;
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * A warden, dark inside with a bright outline so that it is never taken for a
 * ship. Each kind has its own shape: a barred diamond, a plated hexagon, a
 * swept chevron, a long barrel with a sight, and a claw. Those that turn to
 * face something point along `angle`; the others turn slowly as they stand.
 */
export function drawWarden(ctx: CanvasRenderingContext2D, kind: WardenKind, x: number, y: number, angle: number, size: number, color: string, firing: boolean, spin: number): void {
  const u = size;
  const outline = (points: readonly (readonly [number, number])[]) => {
    ctx.beginPath();
    points.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px * u, py * u) : ctx.lineTo(px * u, py * u)));
    ctx.closePath();
  };
  const hexagon = (r: number) => outline(Array.from({ length: 6 }, (_, i) => [Math.cos((i * Math.PI) / 3) * r, Math.sin((i * Math.PI) / 3) * r] as const));
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(kind === 'sentry' ? spin : kind === 'hulk' ? spin * 0.4 : angle);
  ctx.strokeStyle = color;
  ctx.fillStyle = firing ? 'rgba(255, 93, 93, 0.35)' : 'rgba(4, 6, 12, 0.8)';
  ctx.lineWidth = kind === 'hulk' ? 2.4 : 1.6;
  if (kind === 'sentry') outline([[0, -1], [1, 0], [0, 1], [-1, 0]]);
  else if (kind === 'hulk') hexagon(1.2);
  else if (kind === 'skimmer') outline([[1.2, 0], [-0.9, 0.95], [-0.35, 0], [-0.9, -0.95]]);
  else if (kind === 'longeye') {
    ctx.beginPath();
    ctx.arc(-u * 0.25, 0, u * 0.75, 0, Math.PI * 2);
  } else outline([[1.1, 0.75], [0.1, 1], [-0.9, 0.55], [-0.9, -0.55], [0.1, -1], [1.1, -0.75], [0.15, -0.3], [0.15, 0.3]]);
  ctx.fill();
  ctx.stroke();
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  if (kind === 'sentry') {
    ctx.moveTo(-u * 0.5, 0);
    ctx.lineTo(u * 0.5, 0);
  } else if (kind === 'hulk') hexagon(0.6);
  else if (kind === 'longeye') {
    ctx.moveTo(-u * 0.25, 0);
    ctx.lineTo(u * 1.6, 0);
    ctx.moveTo(u * 1.15, -u * 0.3);
    ctx.lineTo(u * 1.15, u * 0.3);
  }
  ctx.stroke();
  ctx.restore();
}

/** A battery: a square mount that never moves, with twin barrels turned on what it is firing at. */
export function drawBattery(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, size: number, color: string, firing: boolean): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = color;
  ctx.fillStyle = 'rgba(4, 6, 12, 0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.rect(-size * 0.8, -size * 0.8, size * 1.6, size * 1.6);
  ctx.fill();
  ctx.stroke();
  ctx.rotate(angle);
  ctx.lineWidth = firing ? 2.4 : 1.8;
  ctx.beginPath();
  for (const side of [-0.28, 0.28]) {
    ctx.moveTo(0, side * size);
    ctx.lineTo(size * 1.5, side * size);
  }
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * A relic: the only ornate marks on the map, each its own shape, in gold on a
 * dark disc with a fine ring. `size` is the disc's radius.
 */
export function drawRelic(ctx: CanvasRenderingContext2D, power: RelicPower, x: number, y: number, size: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.arc(0, 0, size, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(8, 10, 18, 0.92)';
  ctx.fill();
  ctx.lineWidth = 1.25;
  ctx.strokeStyle = RELIC_COLOR;
  ctx.stroke();
  // Four fine ticks outside the ring, at the corners.
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    ctx.moveTo(Math.cos(a) * (size + 1.5), Math.sin(a) * (size + 1.5));
    ctx.lineTo(Math.cos(a) * (size + 4), Math.sin(a) * (size + 4));
  }
  ctx.stroke();

  const u = size * 0.58;
  ctx.lineWidth = 1.4;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.fillStyle = RELIC_COLOR;
  ctx.beginPath();
  switch (power) {
    case 'lantern':
      // A flame in a frame.
      ctx.moveTo(0, -u);
      ctx.lineTo(u * 0.75, 0);
      ctx.lineTo(0, u);
      ctx.lineTo(-u * 0.75, 0);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, u * 0.28, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'anvil':
      ctx.moveTo(-u, -u * 0.6);
      ctx.lineTo(u, -u * 0.6);
      ctx.lineTo(u * 0.45, -u * 0.05);
      ctx.lineTo(u * 0.45, u * 0.35);
      ctx.lineTo(u * 0.8, u * 0.8);
      ctx.lineTo(-u * 0.8, u * 0.8);
      ctx.lineTo(-u * 0.45, u * 0.35);
      ctx.lineTo(-u * 0.45, -u * 0.05);
      ctx.closePath();
      ctx.fill();
      break;
    case 'crown':
      ctx.moveTo(-u, u * 0.7);
      ctx.lineTo(-u, -u * 0.5);
      ctx.lineTo(-u * 0.45, u * 0.05);
      ctx.lineTo(0, -u * 0.85);
      ctx.lineTo(u * 0.45, u * 0.05);
      ctx.lineTo(u, -u * 0.5);
      ctx.lineTo(u, u * 0.7);
      ctx.closePath();
      ctx.stroke();
      break;
    case 'compass':
      // A four-pointed star, long north to south.
      for (let i = 0; i < 8; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 4;
        const r = i % 2 === 1 ? u * 0.28 : i % 4 === 0 ? u * 1.05 : u * 0.7;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      break;
    case 'anchor':
      ctx.moveTo(0, -u * 0.55);
      ctx.lineTo(0, u * 0.9);
      ctx.moveTo(-u * 0.5, -u * 0.2);
      ctx.lineTo(u * 0.5, -u * 0.2);
      ctx.moveTo(-u * 0.9, u * 0.2);
      ctx.quadraticCurveTo(-u * 0.7, u * 0.95, 0, u * 0.9);
      ctx.quadraticCurveTo(u * 0.7, u * 0.95, u * 0.9, u * 0.2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -u * 0.8, u * 0.24, 0, Math.PI * 2);
      ctx.stroke();
      break;
  }
  ctx.restore();
}

/** One of the Tide's breakers: a crest with a wake behind it, pointing along `angle`. */
export function drawBreaker(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, size: number, color: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.strokeStyle = color;
  ctx.fillStyle = 'rgba(6, 34, 52, 0.95)';
  ctx.lineWidth = 1.75;
  ctx.beginPath();
  ctx.moveTo(-size * 0.55, -size * 1.15);
  ctx.quadraticCurveTo(size * 1.6, 0, -size * 0.55, size * 1.15);
  ctx.quadraticCurveTo(size * 0.45, 0, -size * 0.55, -size * 1.15);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-size * 1.05, -size * 0.6);
  ctx.quadraticCurveTo(-size * 0.25, 0, -size * 1.05, size * 0.6);
  ctx.stroke();
  ctx.restore();
}

/** A raider: a swept hook, unlike any pilot's ship, pointing along `angle`. */
export function drawRaider(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, size: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(size, 0);
  ctx.lineTo(-size * 0.2, size * 0.35);
  ctx.lineTo(size * 0.1, size);
  ctx.lineTo(-size, size * 0.4);
  ctx.lineTo(-size * 0.5, 0);
  ctx.lineTo(-size, -size * 0.4);
  ctx.lineTo(size * 0.1, -size);
  ctx.lineTo(-size * 0.2, -size * 0.35);
  ctx.closePath();
  ctx.fillStyle = 'rgba(60, 28, 6, 0.95)';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = RAIDER_COLOR;
  ctx.stroke();
  ctx.restore();
}

/** A structure in the outskirts: line-work in its kind's colour, faint once there is nothing more to be had from it. */
export function drawSite(ctx: CanvasRenderingContext2D, kind: SiteKind, x: number, y: number, size: number, spent: boolean): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.setLineDash([]);
  ctx.globalAlpha = spent ? 0.4 : 1;
  ctx.strokeStyle = SITE_COLOR[kind];
  ctx.fillStyle = 'rgba(8, 10, 18, 0.85)';
  ctx.lineWidth = 1.5;
  ctx.lineJoin = 'round';
  const u = size;
  const path = (points: [number, number][], close = true) => {
    ctx.beginPath();
    points.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px * u, py * u) : ctx.lineTo(px * u, py * u)));
    if (close) {
      ctx.closePath();
      ctx.fill();
    }
    ctx.stroke();
  };
  switch (kind) {
    case 'derelict':
      // A hull broken in two.
      path([[-1, -0.35], [-0.15, -0.5], [-0.35, 0], [-0.1, 0.45], [-0.9, 0.3]]);
      path([[0.2, -0.45], [0.75, -0.3], [1.05, 0.1], [0.7, 0.4], [0.25, 0.5], [0.05, 0.05]]);
      break;
    case 'beacon':
      // A mast, with two waves going out from it.
      path([[-0.45, 0.9], [0, -0.35], [0.45, 0.9]], false);
      for (const r of [0.45, 0.85]) {
        ctx.beginPath();
        ctx.arc(0, -0.45 * u, r * u, -Math.PI * 0.85, -Math.PI * 0.15);
        ctx.stroke();
      }
      break;
    case 'drydock':
      // Two arms, open between them.
      path([[-0.3, -0.95], [-1, -0.95], [-1, 0.95], [-0.3, 0.95]], false);
      path([[0.3, -0.95], [1, -0.95], [1, 0.95], [0.3, 0.95]], false);
      path([[-0.35, 0], [0.35, 0]], false);
      path([[0, -0.35], [0, 0.35]], false);
      break;
    case 'den':
      // A spiked rock.
      path(Array.from({ length: 14 }, (_, i): [number, number] => {
        const a = (i / 14) * Math.PI * 2;
        const r = i % 2 ? 0.7 : 1.15;
        return [Math.cos(a) * r, Math.sin(a) * r];
      }));
      ctx.beginPath();
      ctx.arc(0, 0, u * 0.28, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case 'wreck':
      // A crate cast up on two waves.
      path([[-0.5, -0.95], [0.5, -0.8], [0.4, 0.15], [-0.6, 0]]);
      for (const y of [0.45, 0.95]) {
        ctx.beginPath();
        ctx.moveTo(-1.05 * u, y * u);
        ctx.bezierCurveTo(-0.5 * u, (y - 0.5) * u, 0.5 * u, (y + 0.5) * u, 1.05 * u, y * u);
        ctx.stroke();
      }
      break;
  }
  ctx.restore();
}
