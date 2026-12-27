import { describe, expect, it } from 'vitest';
import { wheelZoom } from '../src/pinch.ts';

const turn = (deltaY: number, ctrlKey = false, deltaMode = 0) => wheelZoom({ deltaY, deltaMode, ctrlKey });

describe('zooming with a wheel or a trackpad', () => {
  it('follows the fingers in a pinch, however many steps it comes in', () => {
    // Spreading the fingers to 1.6 times as far apart is worth -100 * ln(1.6).
    const steps = 10;
    let zoom = 1;
    for (let i = 0; i < steps; i++) zoom *= turn((-100 * Math.log(1.6)) / steps, true);
    expect(zoom).toBeCloseTo(1 / 1.6);
  });

  it('does not leap when Ctrl is held and a mouse wheel turned', () => {
    expect(turn(-120, true)).toBeGreaterThan(0.7);
    expect(turn(120, true)).toBeLessThan(1.3);
  });

  it('scrolls gently, by lines as by pixels, and nearer the other way from farther', () => {
    expect(turn(100)).toBeCloseTo(1.16, 2);
    expect(turn(3, false, 1)).toBeCloseTo(turn(48));
    expect(turn(-100) * turn(100)).toBeCloseTo(1);
  });
});
