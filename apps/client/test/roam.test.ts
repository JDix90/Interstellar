import { describe, expect, it } from 'vitest';
import { EDGE_PX, EDGE_PX_COVERED, LOOK_KEYS, edgePush } from '../src/roam.ts';

describe('looking round with the mouse', () => {
  const at = (x: number, y: number, strip?: number) => edgePush(x, y, 1000, 600, strip);

  it('moves the view only near an edge, faster the nearer, and towards that edge', () => {
    expect(at(500, 300)).toEqual([0, 0]);
    expect(at(EDGE_PX, 300)).toEqual([0, 0]);
    expect(at(999, 300)).toEqual([1, 0]);
    expect(at(0, 300)).toEqual([-1, 0]);
    expect(at(500, 0)).toEqual([0, 1]);
    expect(at(500, 599)).toEqual([0, -1]);
    expect(at(0, 0)).toEqual([-1, 1]);
    const [half] = at(EDGE_PX - 6, 300);
    expect(half).toBeLessThan(0);
    expect(half).toBeGreaterThan(-1);
  });

  it('leaves what is laid out along the edges usable', () => {
    expect(at(EDGE_PX_COVERED + 1, 300, EDGE_PX_COVERED)).toEqual([0, 0]);
    expect(at(0, 300, EDGE_PX_COVERED)).toEqual([-1, 0]);
    // Over a button there is no strip at all.
    expect(at(0, 0, 0)).toEqual([0, 0]);
  });

  it('has a key for each way', () => {
    const [x, y] = Object.values(LOOK_KEYS).reduce(([a, b], [right, up]) => [a + right, b + up], [0, 0]);
    expect([Object.keys(LOOK_KEYS).length, x, y]).toEqual([4, 0, 0]);
  });
});
