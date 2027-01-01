import { describe, expect, it } from 'vitest';
import { HIDES_SHARE, PLAY_RHYTHM, buildRouteGraph, createRng, darkCity, darkPlea, generateGalaxy, hiddenAt, hides, planHidden, planTide, rhythmOf, tideRegion } from '../src/index.ts';

const galaxy = generateGalaxy(7, 800);
const graph = buildRouteGraph(galaxy);

describe('worlds that hide from the Tide', () => {
  const plans = [rhythmOf(1), PLAY_RHYTHM].flatMap((rhythm, k) => {
    const rng = createRng(3 + k);
    return Array.from({ length: 30 }, () => {
      const near = tideRegion(graph, rng.pick(galaxy.systems).id).map(({ system }) => system);
      const holdings = new Map(near.slice(0, 1 + rng.int(12)).map((system) => [system, 'ada']));
      const startAt = 1000 + rhythm.warning;
      const plan = planTide(graph, holdings, startAt, rhythm, () => rng.next())!;
      const may = (system: string) => !holdings.has(system) && hides(7, system);
      return { rhythm, startAt, plan, may, hidden: planHidden(graph, plan, 1000, rhythm.gather, may) };
    });
  });

  it('are about two in five, and always the same ones', () => {
    const those = galaxy.systems.filter(({ id }) => hides(7, id));
    expect(Math.abs(those.length / galaxy.systems.length - HIDES_SHARE)).toBeLessThan(0.05);
    expect(galaxy.systems.filter(({ id }) => hides(7, id))).toEqual(those);
  });

  it('are some of those near it or on its way, and never what it comes for', () => {
    for (const { plan, may, hidden } of plans) {
      expect(new Set(hidden.map(({ system }) => system)).size).toBe(hidden.length);
      for (const { system } of hidden) expect([may(system), plan.strikes.some((strike) => strike.system === system)]).toEqual([true, false]);
      for (const { system } of tideRegion(graph, plan.origin)) if (may(system)) expect(hidden.some((world) => world.system === system)).toBe(true);
    }
    expect(plans.reduce((sum, { hidden }) => sum + hidden.length, 0) / plans.length).toBeGreaterThan(4);
  });

  it('have their lamps out well before it goes by, the nearest first', () => {
    for (const { hidden, startAt, plan } of plans) {
      const outs = hidden.map(({ outAt }) => outAt);
      expect(outs).toEqual([...outs].sort((a, b) => a - b));
      for (const { outAt, passesAt, litAt } of hidden) {
        expect(outAt).toBeGreaterThan(1000);
        expect(outAt).toBeLessThanOrEqual(1000 + (startAt - 1000) / 2 + 1);
        expect(passesAt - outAt).toBeGreaterThanOrEqual((startAt - 1000) / 4 - 1);
        expect(litAt).toBeGreaterThan(passesAt);
        // By the time it is over it has been by all of them.
        expect(passesAt).toBeLessThanOrEqual(Math.max(...plan.strikes.map(({ gathersAt }) => gathersAt)) + 1);
      }
    }
  });

  it('are none if there are none that may, and are found once their lamps are out', () => {
    const [{ plan }] = plans as [(typeof plans)[number]];
    expect(planHidden(graph, plan, 0, 1, () => false)).toEqual([]);
    const world = { system: 'a', outAt: 1, passesAt: 2, litAt: 3, state: null };
    expect([hiddenAt({ hidden: [world] }, 'a'), hiddenAt({ hidden: [{ ...world, state: 'past' }] }, 'a')?.state, hiddenAt({}, 'a'), hiddenAt(null, 'a')]).toEqual([null, 'past', null, null]);
  });

  it('say that whoever is there has to go, whatever else they say, and look empty from above', () => {
    for (const { id } of galaxy.systems.slice(0, 60)) {
      for (const enemy of [false, true]) expect(darkPlea(7, id, 1, enemy)).toMatch(/^“.*(go|Go|somewhere else|Please).*”$/);
      expect(darkCity(7, id).length).toBeLessThan(200);
    }
    expect(new Set(galaxy.systems.slice(0, 60).map(({ id }) => darkCity(7, id))).size).toBe(5);
  });
});
