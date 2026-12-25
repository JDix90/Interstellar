import { describe, expect, it } from 'vitest';
import { pushOf } from '../src/stick.ts';

describe('the thumb control', () => {
  it('ignores a thumb that is only resting on it', () => {
    expect(pushOf(0, 0, 40)).toEqual({ right: 0, up: 0 });
    expect(pushOf(4, -3, 40)).toEqual({ right: 0, up: 0 });
  });

  it('goes the way it is pushed, faster the further it is pushed, up to full speed', () => {
    expect(pushOf(40, 0, 40)).toEqual({ right: 1, up: 0 });
    // Up the screen is less, not more, down the page.
    expect(pushOf(0, -40, 40)).toEqual({ right: 0, up: 1 });
    const half = pushOf(20, 0, 40).right;
    expect(half).toBeGreaterThan(0.3);
    expect(half).toBeLessThan(0.5);
    // A thumb that has slid off it asks for no more than one at its edge.
    const far = pushOf(300, 400, 40);
    expect(far.right).toBeCloseTo(0.6);
    expect(far.up).toBeCloseTo(-0.8);
  });

  it('starts from nothing at the edge of where it ignores the thumb, with no jump', () => {
    expect(pushOf(5.7, 0, 40).right).toBeLessThan(0.01);
  });
});
