import type { RelicPower } from '@galaxy/shared';

// The small drawn signs of the star chart: one for a ship, one for each relic.
// Everything is line-work on the 2D canvas, so it reads at any zoom and needs
// no image files.

export const RELIC_COLOR = '#ffd27a';
const OUTLINE = 'rgba(4, 6, 12, 0.9)';

/** A ship: a dart pointing along `angle`, in its owner's colour. This player's own are outlined in white. */
export function drawShip(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, size: number, color: string, own: boolean): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(size, 0);
  ctx.lineTo(-size * 0.75, size * 0.65);
  ctx.lineTo(-size * 0.4, 0);
  ctx.lineTo(-size * 0.75, -size * 0.65);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = own ? 1.5 : 1;
  ctx.strokeStyle = own ? '#ffffff' : OUTLINE;
  ctx.stroke();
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
