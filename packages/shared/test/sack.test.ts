import { describe, expect, it } from 'vitest';
import { FIELD_STEP_MS, Field, SACK_MS, type RaiderKind } from '../src/index.ts';

describe('raiders breaking into a depot with somebody there', () => {
  it('takes them as long as with nobody there, however many they are', () => {
    for (const count of [1, 4]) {
      const field = new Field([], 0);
      field.supply('ada', [{ id: 'p0-mine', x: 20, y: 0 }]);
      field.prize = 'p0-mine';
      field.waylay(Array<RaiderKind>(count).fill('raider'), { x: 20, y: 0 });
      let t = 0;
      while (field.step(t).lostDepots.length === 0 && t < 3 * SACK_MS) t += FIELD_STEP_MS;
      expect(t).toBeGreaterThanOrEqual(SACK_MS);
      // The rest is their way there from the edge.
      expect(t).toBeLessThan(SACK_MS + 15_000);
    }
  });
});
