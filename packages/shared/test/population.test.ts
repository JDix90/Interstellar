import { describe, expect, it } from 'vitest';
import { POPULATIONS, generateGalaxy, populationOf, startRank } from '../src/index.ts';

describe('populations', () => {
  it('pay more, guard better and build faster the larger they are', () => {
    for (let i = 1; i < POPULATIONS.length; i++) {
      const [less, more] = [POPULATIONS[i - 1]!, POPULATIONS[i]!];
      expect(more.pays).toBeGreaterThan(less.pays);
      expect(more.wardens).toBeGreaterThanOrEqual(less.wardens);
      expect(more.buildMs).toBeLessThan(less.buildMs);
    }
    expect([POPULATIONS[0]!.wardens, POPULATIONS.at(-1)!.wardens]).toEqual([1, 5]);
  });

  it('covers every population on the map, and falls back on the tier', () => {
    const { systems } = generateGalaxy(3, 800);
    for (const system of systems) expect(populationOf(system).name).toBe(system.facts!.population);
    expect(new Set(systems.map((system) => populationOf(system))).size).toBe(POPULATIONS.length);
    expect([1, 2, 3, 4].map((tier) => populationOf({ tier: tier as 1 }).name)).toEqual(['Billions', 'Hundreds of millions', 'Millions', 'Thousands']);
  });

  it('start new pilots at billions, then at ever smaller ones, and at the very largest last', () => {
    const order = [...POPULATIONS].sort((a, b) => startRank(a) - startRank(b)).map((population) => population.name);
    expect(order).toEqual(['Billions', 'Hundreds of millions', 'Tens of millions', 'Millions', 'Hundreds of thousands', 'Thousands', 'A few outposts', 'Tens of billions']);
  });

  it('start new pilots where all three resources are, among millions and up, where worlds can be built on', () => {
    const order = [...POPULATIONS].sort((a, b) => startRank(a, 3) - startRank(b, 3)).map((population) => population.name);
    expect(order.slice(0, 5)).toEqual(['Millions', 'Tens of millions', 'Hundreds of millions', 'Billions', 'Tens of billions']);
    const worst = Math.max(...POPULATIONS.map((population) => startRank(population, 3)));
    for (const population of POPULATIONS) expect(startRank(population, 2)).toBeGreaterThan(worst);
  });
});
