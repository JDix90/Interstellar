import type { Box } from './camera.ts';
import type { Fit, GreatKind, RelicPower, SiteKind, Stance } from '@galaxy/shared';

// The small drawn signs of the star chart: one for a ship, one for each relic.
// Everything is line-work on the 2D canvas, so it reads at any zoom and needs
// no image files.

export const RELIC_COLOR = '#ffd27a';
export const RAIDER_COLOR = '#ff9f45';
/** Worlds that have risen, and the ships they send up. */
export const REBEL_COLOR = '#f06bdc';
/** Patrols, who stop strangers far from home. */
export const PATROL_COLOR = '#d4f06a';
/** Wardens and their peoples, by what they are to this player. */
export const STANCE_COLOR: Record<Stance, string> = { ally: '#7fe0a0', neutral: '#a9b8cf', enemy: '#ff5d5d' };
/** The Heart of the Tide, and whatever else is of the story. */
export const HEART_COLOR = '#ff9ec7';
export const SITE_COLOR: Record<SiteKind, string> = { derelict: '#b9c4d6', beacon: '#7fd4f0', drydock: '#8fe3a5', den: RAIDER_COLOR, wreck: '#7fd8ff', survivors: '#ffd98a', ark: '#a8f0c0', vault: '#ffd27a', hulk: '#c9d4ff', heart: HEART_COLOR, adrift: '#ffc98a', claim: '#b9c4d6', crew: '#f0b98f', door: '#d9ccff', post: '#7fd4f0', market: '#ffd27a' };
/** Signals on the map, before anyone knows what they are and after. */
export const SIGNAL_COLOR = '#c7a6ff';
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
  rigger: [[1.1, 0.5], [0.35, 0.5], [0.35, 0.22], [-0.1, 0.22], [-0.1, 0.55], [-0.9, 0.55], [-0.9, -0.55], [-0.1, -0.55], [-0.1, -0.22], [0.35, -0.22], [0.35, -0.5], [1.1, -0.5], [1.1, -0.28], [0.65, -0.28], [0.65, 0.28], [1.1, 0.28]],
  flagship: [[1.9, 0.12], [1.1, 0.4], [0.5, 0.42], [0.2, 0.8], [-0.5, 0.95], [-1.3, 0.8], [-1.1, 0.3], [-1.45, 0.2], [-1.45, -0.2], [-1.1, -0.3], [-1.3, -0.8], [-0.5, -0.95], [0.2, -0.8], [0.5, -0.42], [1.1, -0.4], [1.9, -0.12]],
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

/** The sign of a great work, in the colour set: a ring, a tower with its beams, a dish on its foot, or a slip with a hull in it. */
export function drawGreat(ctx: CanvasRenderingContext2D, x: number, y: number, kind: GreatKind): void {
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  if (kind === 'gate') {
    ctx.ellipse(x, y, 3.6, 6, 0, 0, Math.PI * 2);
    ctx.moveTo(x, y - 2.5);
    ctx.lineTo(x, y + 2.5);
  } else if (kind === 'lighthouse') {
    ctx.moveTo(x - 3, y + 6);
    ctx.lineTo(x - 1.4, y - 1.5);
    ctx.lineTo(x + 1.4, y - 1.5);
    ctx.lineTo(x + 3, y + 6);
    ctx.closePath();
    ctx.moveTo(x + 2.5, y - 4);
    ctx.lineTo(x + 7, y - 6);
    ctx.moveTo(x - 2.5, y - 4);
    ctx.lineTo(x - 7, y - 6);
    ctx.moveTo(x + 1.6, y - 4);
    ctx.arc(x, y - 4, 1.6, 0, Math.PI * 2);
  } else if (kind === 'observatory') {
    ctx.arc(x + 1, y - 2, 5, Math.PI * 0.05, Math.PI * 0.95);
    ctx.closePath();
    ctx.moveTo(x + 1, y - 2);
    ctx.lineTo(x + 1, y - 6);
    ctx.moveTo(x - 1, y + 3);
    ctx.lineTo(x - 3.5, y + 6.5);
    ctx.lineTo(x + 4.5, y + 6.5);
  } else {
    ctx.moveTo(x - 6, y - 5);
    ctx.lineTo(x - 6, y + 5);
    ctx.lineTo(x + 6, y + 5);
    ctx.lineTo(x + 6, y - 5);
    ctx.moveTo(x, y - 5);
    ctx.lineTo(x + 2.6, y + 1.5);
    ctx.lineTo(x - 2.6, y + 1.5);
    ctx.closePath();
  }
  ctx.stroke();
}

/** A freighter: a blunt cab with its crates in a row behind it. With nothing aboard only their frames show. The cab of one's own is white. */
export function drawFreighter(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, size: number, color: string, own: boolean, laden: boolean): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.lineWidth = 1;
  ctx.fillStyle = own ? '#ffffff' : color;
  ctx.strokeStyle = OUTLINE;
  ctx.beginPath();
  ctx.moveTo(size * 1.25, -size * 0.25);
  ctx.lineTo(size * 1.25, size * 0.25);
  ctx.lineTo(size * 0.7, size * 0.5);
  ctx.lineTo(size * 0.7, -size * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = color;
  for (const from of [0.05, -0.62, -1.29]) {
    ctx.beginPath();
    ctx.rect(from * size, -size * 0.5, size * 0.54, size);
    if (laden) ctx.fill();
    else ctx.strokeStyle = color;
    ctx.stroke();
  }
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
    case 'ark':
      path([[-1, -0.35], [0.7, -0.35], [1.1, 0], [0.7, 0.35], [-1, 0.35]]);
      break;
    case 'survivors':
      // Three boats keeping close together.
      for (const [x, y] of [[0.15, -0.75], [-0.55, 0.1], [0.5, 0.65]] as const) path([[x - 0.55, y - 0.28], [x + 0.35, y - 0.28], [x + 0.65, y], [x + 0.35, y + 0.28], [x - 0.55, y + 0.28]]);
      break;
    case 'heart':
      // A lamp in a ring, with six locks.
      ctx.beginPath();
      ctx.arc(0, 0, u * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, u, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        path([[Math.cos(a) * 0.82, Math.sin(a) * 0.82], [Math.cos(a) * 1.25, Math.sin(a) * 1.25]], false);
      }
      break;
    case 'vault':
      path([[0, -1], [0.87, -0.5], [0.87, 0.5], [0, 1], [-0.87, 0.5], [-0.87, -0.5]]);
      path([[-0.87, 0], [0.87, 0]], false);
      break;
    case 'hulk':
      path([[1.1, 0], [-0.7, 0.65], [-0.35, 0], [-0.7, -0.65]]);
      break;
    case 'adrift':
    case 'crew':
      // A hull with its lamp lit.
      path([[1.1, 0], [0.4, 0.5], [-0.9, 0.5], [-0.9, -0.5], [0.4, -0.5]]);
      ctx.beginPath();
      ctx.arc(u * 0.3, 0, u * 0.18, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case 'claim':
      // Half a hull, broken off short.
      path([[1, -0.55], [1, 0.55], [-0.5, 0.55], [-0.1, 0.2], [-0.7, 0], [-0.2, -0.25], [-0.6, -0.55]]);
      break;
    case 'door':
      path([[-0.65, -1], [0.65, -1], [0.65, 1], [-0.65, 1]]);
      path([[-0.3, -0.65], [0.3, -0.65], [0.3, 0.65], [-0.3, 0.65]]);
      break;
    case 'post':
      // A dish on its mast.
      path([[-0.4, 1], [0, 0.1], [0.4, 1]], false);
      ctx.beginPath();
      ctx.arc(0, -0.35 * u, u * 0.7, 0.1, Math.PI - 0.1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      path([[0, 0.2], [0, -0.8]], false);
      break;
    case 'market':
      // An awning over a stall.
      path([[-1, -0.2], [-0.7, -0.8], [0.7, -0.8], [1, -0.2]]);
      path([[-0.75, -0.2], [-0.75, 0.8], [0.75, 0.8], [0.75, -0.2]], false);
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

/** A box being dragged out to choose ships with. */
export function drawBox(ctx: CanvasRenderingContext2D, { x0, y0, x1, y1 }: Box): void {
  // Under a finger that has only just come to rest there is no box yet: show that one has been started.
  const grow = Math.max(x1 - x0, y1 - y0) < 6 ? 22 : 0;
  const box = [x0 - grow, y0 - grow, x1 - x0 + grow * 2, y1 - y0 + grow * 2] as const;
  ctx.fillStyle = 'rgba(127, 240, 220, 0.1)';
  ctx.fillRect(...box);
  ctx.strokeStyle = 'rgba(127, 240, 220, 0.85)';
  ctx.lineWidth = 1;
  ctx.strokeRect(...box);
}

/** A signal: rings going out from a point, brighter while nobody knows what it is, with a wedge taken out as it fades. */
export function drawSignal(ctx: CanvasRenderingContext2D, x: number, y: number, left: number, time: number, chosen: boolean, color = SIGNAL_COLOR): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  for (const n of [0, 1]) {
    const out = (time * 0.45 + n / 2) % 1;
    ctx.globalAlpha = (1 - out) * 0.7;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, 7 + out * 17, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // How long it has left.
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, 9, -Math.PI / 2, -Math.PI / 2 + Math.max(0.02, left) * Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, y - 4.5);
  ctx.lineTo(x + 4.5, y);
  ctx.lineTo(x, y + 4.5);
  ctx.lineTo(x - 4.5, y);
  ctx.closePath();
  ctx.fill();
  if (chosen) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(x, y, 14, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}
