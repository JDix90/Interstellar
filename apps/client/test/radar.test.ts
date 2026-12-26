import { expect, it } from 'vitest';
import { FIELD_RADIUS } from '@galaxy/shared';
import { fromChart, toChart } from '../src/radar.ts';

it('puts a place in the field on the chart, and a press on the chart back in the field', () => {
  for (const azimuth of [0, 0.75, 2.5, -1.9]) {
    const on = toChart(60, -110, azimuth, 0.35);
    const back = fromChart(on.x, on.y, azimuth, 0.35);
    expect(back.x).toBeCloseTo(60);
    expect(back.y).toBeCloseTo(-110);
  }
  // With the view from the south, east is to the right of it and south at the bottom.
  expect(toChart(10, 0, 0, 1)).toEqual({ x: 10, y: 0 });
  expect(toChart(0, 10, 0, 1).y).toBe(10);
});

it('takes a press outside the ring as its edge', () => {
  const at = fromChart(500, 0, 0, 1);
  expect(Math.hypot(at.x, at.y)).toBeCloseTo(FIELD_RADIUS);
});
