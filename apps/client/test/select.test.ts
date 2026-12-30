import { describe, expect, it } from 'vitest';
import { FieldLayer } from '../src/field.ts';

/** A layer with ships drawn at places on the screen, each looking as big as `r`. */
function drawn(...placed: { id: string; x: number; y: number; r: number }[]) {
  const layer = new FieldLayer({ getContext: () => null } as unknown as HTMLCanvasElement);
  Object.assign(layer, { placed });
  return layer;
}

describe('choosing ships with a box', () => {
  const layer = drawn({ id: 'a', x: 100, y: 100, r: 20 }, { id: 'b', x: 160, y: 100, r: 20 }, { id: 'c', x: 400, y: 300, r: 50 });

  it('takes those inside it, and none outside', () => {
    expect(layer.within({ x0: 80, y0: 80, x1: 180, y1: 120 })).toEqual(['a', 'b']);
    expect(layer.within({ x0: 0, y0: 0, x1: 900, y1: 900 })).toEqual(['a', 'b', 'c']);
    expect(layer.within({ x0: 200, y0: 150, x1: 300, y1: 200 })).toEqual([]);
  });

  it('takes one it only touches, the more readily the bigger it looks', () => {
    // Ten pixels short of the middle of a small ship, and 28 short of a big one's.
    expect(layer.within({ x0: 60, y0: 60, x1: 90, y1: 120 })).toEqual(['a']);
    expect(layer.within({ x0: 300, y0: 250, x1: 372, y1: 350 })).toEqual(['c']);
    expect(layer.within({ x0: 60, y0: 60, x1: 80, y1: 120 })).toEqual([]);
  });
});

describe('choosing a Rigger', () => {
  const layer = drawn({ id: 'a', x: 100, y: 100, r: 20 });
  Object.assign(layer, { rigs: [{ id: 'k_1', x: 300, y: 200, r: 12 }, { id: 'k_2', x: 130, y: 100, r: 25 }] });

  it('takes the one under the pointer, a finger more readily, and nothing for a miss', () => {
    expect(layer.pickRig(302, 203)).toBe('k_1');
    expect(layer.pickRig(300, 220)).toBeNull();
    expect(layer.pickRig(300, 220, 24)).toBe('k_1');
    expect(layer.pickRig(600, 600, 24)).toBeNull();
  });

  it('leaves to a ship what is nearer to that', () => {
    expect(layer.pickRig(122, 100)).toBe('k_2');
    expect(layer.pickRig(110, 100)).toBeNull();
    expect(layer.pick(110, 100)).toBe('a');
  });

  it('never counts one among the ships in a box, and finds one that is alone in it', () => {
    expect(layer.within({ x0: 0, y0: 0, x1: 900, y1: 900 })).toEqual(['a']);
    expect(layer.within({ x0: 250, y0: 150, x1: 350, y1: 250 })).toEqual([]);
    expect(layer.rigWithin({ x0: 250, y0: 150, x1: 350, y1: 250 })).toBe('k_1');
    expect(layer.rigWithin({ x0: 500, y0: 150, x1: 600, y1: 250 })).toBeNull();
  });

  it('has none to take once nothing is shown', () => {
    layer.rest();
    expect(layer.pickRig(300, 200)).toBeNull();
  });
});
