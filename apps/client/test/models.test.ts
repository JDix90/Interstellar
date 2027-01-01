import { describe, expect, it } from 'vitest';
import { FINS, FIT_IDS, RAIDERS, RELICS, WORK_KINDS, SITE_INFO, WARDEN_KINDS, type RaiderCraft, type SiteKind } from '@galaxy/shared';
import { WRECKS, relicShapes, shapeOf, type Craft } from '../src/models.ts';

const everything: Craft[] = [
  ...FIT_IDS,
  'raider',
  ...(Object.keys(RAIDERS) as RaiderCraft[]).map((craft): Craft => `raider-${craft}`),
  'breaker',
  'battery',
  ...WARDEN_KINDS.map((kind): Craft => `warden-${kind}`),
  ...(Object.keys(SITE_INFO) as SiteKind[]).map((kind): Craft => `site-${kind}`),
  ...WORK_KINDS.map((kind): Craft => `depot-${kind}`),
  'rising',
  'site-ruin',
  ...Array.from({ length: WRECKS }, (_, n): Craft => `wreck-${n}`),
  ...RELICS.flatMap(({ power }) => Array.from({ length: relicShapes(power) }, (_, part): Craft => (part === 0 ? `relic-${power}` : `relic-${power}-${part}`))),
];

describe('models', () => {
  it.each(everything)('has a sound shape for a %s', (craft) => {
    const shape = shapeOf(craft);
    const at = [...shape.getAttribute('position').array];
    expect(at.length / 9).toBeGreaterThan(/^relic-.*\d$/.test(craft) ? 30 : 60);
    // Light enough to draw dozens of. There is never more than one relic in a system, or three great wrecks, so those can have more to them.
    expect(at.length / 9).toBeLessThan(craft.startsWith('relic-') ? 9000 : craft.startsWith('wreck-') ? 2500 : 950);
    expect(at.every(Number.isFinite)).toBe(true);
    shape.computeBoundingSphere();
    expect(shape.boundingSphere!.radius).toBeGreaterThan(craft.startsWith('relic-') ? 0.4 : 0.7);
    // The Anchor's chain goes on for a long way.
    expect(shape.boundingSphere!.radius).toBeLessThan(craft === 'relic-anchor-1' ? 5 : craft.startsWith('relic-') ? 2.6 : 2);
  });

  it('gives every kind of ship every kind of fins, and shares what it has made', () => {
    for (const fit of FIT_IDS) {
      expect(new Set(FINS.map(({ id }) => shapeOf(fit, id).getAttribute('position').count)).size).toBe(FINS.length);
      expect(shapeOf(fit, 'twin')).toBe(shapeOf(fit, 'twin'));
    }
  });

  it('is the same on both sides', () => {
    for (const fit of FIT_IDS) {
      const at = shapeOf(fit, 'blades').getAttribute('position').array;
      const side = [Infinity, -Infinity];
      for (let i = 2; i < at.length; i += 3) [side[0], side[1]] = [Math.min(side[0]!, at[i]!), Math.max(side[1]!, at[i]!)];
      expect(side[0]! + side[1]!).toBeCloseTo(0, 5);
    }
  });
});
