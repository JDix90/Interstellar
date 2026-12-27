import { describe, expect, it } from 'vitest';
import { clearBelow, type Placed } from '../src/place.ts';

const wide = { x: 100, width: 110 };

describe('keeping words on the map apart', () => {
  it('comes to an end where the numbers do not add up exactly', () => {
    // Here 14 further down is only 13.999999999999943 away.
    const y = 499.5371674763597;
    expect(y + 14 - y).toBeLessThan(14);
    expect(clearBelow([{ ...wide, y }], { ...wide, y })).toBe(y + 14);
  });

  it('keeps any number of them apart, wherever they are', () => {
    let seed = 7;
    const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    for (let round = 0; round < 3000; round++) {
      const placed: Placed[] = [];
      for (let n = 0; n < 12; n++) {
        const label = { x: random() * 300, y: random() * 90 - 20, width: 60 + random() * 90 };
        const y = clearBelow(placed, label);
        expect(y).toBeGreaterThanOrEqual(label.y);
        for (const other of placed) {
          const apart = label.x > other.x + other.width || other.x > label.x + label.width || Math.abs(other.y - y) > 13.99;
          expect(apart).toBe(true);
        }
        placed.push({ ...label, y });
      }
    }
  });

  it('leaves alone what is clear already', () => {
    expect(clearBelow([{ ...wide, y: 50 }], { ...wide, y: 70 })).toBe(70);
    expect(clearBelow([{ ...wide, y: 50 }], { x: 400, width: 80, y: 50 })).toBe(50);
    expect(clearBelow([], { ...wide, y: 50 })).toBe(50);
  });
});
