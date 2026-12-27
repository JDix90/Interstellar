import { describe, expect, it } from 'vitest';
import { type Work, BELT_HALF, FIELD_RADIUS, FITS, FIT_IDS, POPULATIONS, ROCK_DAMAGE, beltOf, canSettle, generateGalaxy, hasSettlers, inBelt, populationOf, surveyOf, systemDetail, Field, type Fit } from '../src/index.ts';

const galaxy = generateGalaxy(20261223, 800);
const details = galaxy.systems.map((system) => ({ system, detail: systemDetail(galaxy.seed, system) }));

describe('asteroid belts', () => {
  it('run through the field of every system that has one, and of no other', () => {
    for (const { detail } of details) {
      const belt = beltOf(detail);
      expect(belt === null).toBe(detail.beltAfter === null);
      if (!belt) continue;
      // Never over the main world itself.
      expect(inBelt(belt, { x: 0, y: 0 })).toBe(false);
      const gap = Math.abs(Math.hypot(belt.x, belt.y) - belt.radius);
      expect(gap).toBeGreaterThan(BELT_HALF + 5);
      expect(gap).toBeLessThan(FIELD_RADIUS);
    }
  });

  /** The hull a ship loses flying straight through 12 units of rocks. */
  const crossing = (fit: Fit, hull = FITS[fit].hull): number => {
    const field = new Field([], 0);
    field.belt = { x: 1000, y: 0, radius: 1000 - 40 };
    field.add('s', 'ada', hull, 0, undefined, fit);
    field.steer('ada', 0, 0, ['s']);
    for (let t = 100; t < 30_000; t += 100) field.step(t);
    // Mended since, so what matters is the least it had.
    return hull - field.hullOf('s')!;
  };
  const least = (fit: Fit, hull = FITS[fit].hull): number => {
    const field = new Field([], 0);
    field.belt = { x: 1000, y: 0, radius: 1000 - 40 };
    field.add('s', 'ada', hull, 0, undefined, fit);
    field.steer('ada', 0, 0, ['s']);
    let low = hull;
    for (let t = 100; t < 30_000; t += 100) {
      field.step(t);
      low = Math.min(low, field.hullOf('s')!);
    }
    return hull - low;
  };

  it('wear ships down a little, runners and lances most and bulwarks not at all, and mend like any damage', () => {
    const lost = Object.fromEntries(FIT_IDS.map((fit) => [fit, least(fit)])) as Record<Fit, number>;
    expect(lost.bulwark).toBe(0);
    expect(lost.cutter).toBeGreaterThan(3);
    expect(lost.cutter).toBeLessThan(8);
    expect(lost.runner).toBeGreaterThan(lost.cutter * 1.5);
    expect(lost.lance).toBeGreaterThan(lost.cutter * 1.5);
    expect(lost.runner).toBeLessThan(FITS.runner.hull / 4);
    expect(crossing('cutter')).toBe(0);
    expect(ROCK_DAMAGE.tender).toBeGreaterThan(0);
  });

  it('never finish a ship off, nor harm one that is at rest among the rocks', () => {
    const worn = new Field([], 0);
    worn.belt = { x: 1000, y: 0, radius: 1000 - 40 };
    worn.add('s', 'ada', 60, 0, undefined, 'lance');
    worn.steer('ada', 0, 0, ['s']);
    let low = 60;
    for (let t = 100; t < 15_000; t += 100) {
      worn.setHull('s', 1.2);
      expect(worn.step(t).lostShips).toEqual([]);
      low = Math.min(low, worn.hullOf('s')!);
    }
    expect(low).toBe(1);
    const field = new Field([], 0);
    field.add('s', 'ada', 50, 0, undefined, 'lance');
    field.belt = { x: 1000, y: 0, radius: 1000 - 72 };
    field.step(100);
    expect(field.hullOf('s')).toBeGreaterThanOrEqual(50);
  });
});

describe('surveys', () => {
  it('find the same on a world every time, and only solid, bearable, empty worlds fit to settle', () => {
    for (const { system, detail } of details) {
      detail.bodies.forEach((body, i) => {
        const survey = surveyOf(galaxy.seed, system, i);
        expect(surveyOf(galaxy.seed, system, i)).toEqual(survey);
        expect(survey.terrestrial).toBe(body.kind !== 'gas');
        if (canSettle(galaxy.seed, system, i)) expect([body.main, survey.terrestrial, survey.hostile]).toEqual([false, true, null]);
      });
      expect(canSettle(galaxy.seed, system, 99)).toBe(false);
    }
  });

  it('takes millions, and most systems that size have somewhere to settle', () => {
    const big = details.filter(({ system }) => hasSettlers(system));
    for (const { system } of details) expect(hasSettlers(system)).toBe(POPULATIONS.indexOf(populationOf(system)) >= 3);
    const some = big.filter(({ system, detail }) => detail.bodies.some((_, i) => canSettle(galaxy.seed, system, i)));
    expect(some.length).toBeGreaterThan(big.length * 0.7);
    // A city of level 2 sends settlers out of anywhere.
    const small = details.find(({ system }) => !hasSettlers(system))!.system;
    const city = (level: number): Work => ({ body: 0, kind: 'city', level, doneAt: null, hurt: false, mendsAt: null });
    expect([hasSettlers(small, [city(1)]), hasSettlers(small, [city(2)])]).toEqual([false, true]);
  });
});

describe('the wardens of cities in a field', () => {
  const post = [{ x: 20, y: 0 }];
  const enemies = (a: string, b: string) => a !== b;
  it('chase and shoot their holder\'s enemies, and are nobody else\'s', () => {
    const field = new Field([], 0);
    field.levy('ada', 1, post);
    field.add('mine', 'ada', 100, 0.5);
    field.add('foe', 'bob', 100, 0);
    field.steer('bob', 24, 0);
    const lost: unknown[] = [];
    for (let t = 100; t < 60_000 && lost.length === 0; t += 100) {
      const events = field.step(t, enemies);
      lost.push(...events.lostShips, ...events.lostGuards);
      expect(field.frame().find((unit) => unit.id === 'mine')!.hull).toBe(100);
    }
    expect(lost).toHaveLength(1);
    expect(['foe', 'bob']).toContain((lost[0] as { id?: string }).id ?? lost[0]);
  });

  it('fight breakers that come in', () => {
    const field = new Field([], 0);
    field.levy('ada', 1, post);
    field.storm(1, { x: 60, y: 0 }, true);
    let hurt = false;
    for (let t = 100; t < 60_000 && !hurt; t += 100) {
      field.step(t);
      hurt = field.storming.length === 0 || field.storming[0]!.hull < 100;
    }
    expect(field.levied.length === 0 || hurt).toBe(true);
  });

  it('leave when the system changes hands', () => {
    const field = new Field([], 0);
    field.levy('ada', 1, post);
    field.levy('bob', 0, post);
    expect(field.levied).toEqual([]);
  });
});
