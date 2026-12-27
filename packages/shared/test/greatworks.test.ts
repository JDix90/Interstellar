import { describe, expect, it } from 'vitest';
import { FIELD_STEP_MS, HOP_HOURS, FIT_IDS, FITS, Field, GREAT_HOLD, GREAT_ID, GREAT_SPARE, PARTS, PART_STOCK, RING_ID, SIEGE_DAMAGE, buildRouteGraph, fleetText, findRoute, generateGalaxy, greatPost, materialsFrom, newGreatWork, noStock, parseClientMessage, partShare, settleBattle, shipsWorth, stillNeeded, totalOf, withGates, GATE_LANE, planJourney } from '../src/index.ts';

const galaxy = generateGalaxy(7, 200);
const graph = buildRouteGraph(galaxy);

describe('materials', () => {
  const work = newGreatWork('a', 'gate', 'p1', 'Ada');
  it('are what the next part takes, less what is there and coming', () => {
    expect(stillNeeded(work)).toEqual(PART_STOCK);
    expect(stillNeeded({ ...work, stock: { ore: 100, fuel: 0, food: 200 } }, { ore: 50 })).toEqual({ ore: PART_STOCK.ore - 150, fuel: PART_STOCK.fuel, food: 0 });
    // While the last part goes up there is no next one.
    expect(totalOf(stillNeeded({ ...work, parts: PARTS - 1, doneAt: 5 }))).toBe(0);
    expect(totalOf(stillNeeded({ ...work, parts: PARTS }))).toBe(0);
  });
  it('fill a freighter with what can be spared', () => {
    const load = materialsFrom({ ore: 1000, fuel: 1000, food: 1000 }, PART_STOCK);
    expect(totalOf(load)).toBe(GREAT_HOLD);
    expect(load.ore).toBeGreaterThan(load.food);
    expect(materialsFrom({ ore: GREAT_SPARE + 30.7, fuel: 10, food: 1000 }, { ore: 400, fuel: 100, food: 0 })).toEqual({ ore: 30, fuel: 0, food: 0 });
    expect(materialsFrom(noStock(), PART_STOCK)).toEqual(noStock());
  });
  it('are half of a part, and raising it the other half', () => {
    expect(partShare(work, 0, 1)).toBe(0);
    expect(partShare({ ...work, stock: { ...PART_STOCK } }, 0, 1)).toBeCloseTo(0.5);
    expect(partShare({ ...work, doneAt: 1000 }, 1000, 1)).toBe(1);
  });
});

it('stand apart from each other in every system', () => {
  for (const system of galaxy.systems) {
    const [a, b] = [greatPost(galaxy.seed, system, GREAT_ID), greatPost(galaxy.seed, system, RING_ID)];
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(44.9);
    expect(greatPost(galaxy.seed, system, GREAT_ID)).toEqual(a);
  }
});

describe('gates in the route graph', () => {
  const from = graph.ids[0]!;
  // As far off as there is that can be reached.
  const to = graph.ids.map((id) => ({ id, hours: findRoute(graph, from, id)?.hours ?? 0 })).sort((a, b) => b.hours - a.hours)[0]!.id;
  it('are the quickest way for whoever has the use of them, and leave the rest as it was', () => {
    const before = findRoute(graph, from, to)!;
    const gated = withGates(graph, [[from, to]]);
    expect(findRoute(gated, from, to)!.hours).toBeLessThan(before.hours / 10);
    expect(findRoute(graph, from, to)!.hours).toBe(before.hours);
    const journey = planJourney(gated, to, from, 0)!;
    expect(journey.stops).toHaveLength(2);
    expect(journey.stops[1]!.lane).toBe(GATE_LANE);
    expect(withGates(graph, [['nowhere', to]])).toBe(graph);
  });
  it('are found even where getting to one means going the wrong way', () => {
    // Against every other way there is, by trying each system as a stop at the gate's near end.
    const near = graph.ids[graph.edges[graph.index.get(from)!]![0]!.to]!;
    const gated = withGates(graph, [[near, to]]);
    for (const { id } of galaxy.systems.slice(0, 60)) {
      if (id === to || id === near) continue;
      const best = Math.min(findRoute(graph, id, to)!.hours, findRoute(graph, id, near)!.hours + HOP_HOURS.gate);
      expect(findRoute(gated, id, to)!.hours).toBeLessThanOrEqual(best + 1e-9);
    }
  });
});

describe('a flagship', () => {
  it('is no ordinary fit, and counts as four ships', () => {
    expect(FIT_IDS).not.toContain('flagship');
    expect(shipsWorth([{ fit: 'flagship' }, { fit: 'cutter' }])).toBe(5);
    expect(fleetText(['flagship', 'cutter', 'cutter'])).toMatch(/Flagship/);
  });
  const side = (fit: 'flagship' | 'cutter' | 'battery' | 'raider', count: number, hull: number) => Array.from({ length: count }, (_, i) => ({ id: `${fit}${i}`, fit, hull }));
  const flagship = () => side('flagship', 1, FITS.flagship.hull);

  it('beats four cutters and not six, settled or flown', () => {
    for (const [count, wins] of [[4, true], [6, false]] as const) {
      expect(settleBattle(flagship(), side('cutter', count, 100), 'b').left.has('flagship0')).toBe(wins);
      const field = new Field([], 0);
      const enemies = (a: string, b: string) => a !== b;
      field.add('f', 'ada', FITS.flagship.hull, 0, enemies, 'flagship');
      for (let i = 0; i < count; i++) field.add(`c${i}`, 'bob', 100, 3, enemies);
      field.steer('ada', 0, 0);
      field.steer('bob', 0, 0);
      for (let t = FIELD_STEP_MS; t < 60_000; t += FIELD_STEP_MS) field.step(t, enemies);
      expect(field.frame().some((unit) => unit.id === 'f')).toBe(wins);
    }
  });

  it('breaks what stands still twice as fast', () => {
    const left = (fit: 'battery' | 'raider') => [...settleBattle(side(fit, 1, 1000), flagship(), 'b').left.keys()];
    expect(left('battery')).toEqual(['flagship0']);
    const time = (site: boolean) => {
      const field = new Field([], 0);
      const enemies = (a: string, b: string) => a !== b;
      field.supply('bob', [{ id: site ? GREAT_ID : RING_ID, hull: 800, x: 0, y: 0 }]);
      field.add('f', 'ada', FITS.flagship.hull, 0, enemies, site ? 'flagship' : 'bulwark');
      field.steer('ada', 0, 5);
      field.pursue('ada', site ? GREAT_ID : RING_ID);
      let first = 0;
      for (let t = FIELD_STEP_MS; ; t += FIELD_STEP_MS) {
        const { lostDepots } = field.step(t, enemies);
        const hull = field.frame().find((unit) => unit.owner === 'bob')?.hull ?? 0;
        if (hull < 800 && !first) first = t;
        if (lostDepots.length > 0) return t - first;
      }
    };
    expect(800 / (time(true) / 1000)).toBeCloseTo(FITS.flagship.damage * SIEGE_DAMAGE, -1);
    expect(800 / (time(false) / 1000)).toBeCloseTo(FITS.bulwark.damage, 0);
  });

  it('fires at everything in range with its broadside, and mends friends beside it', () => {
    const enemies = (a: string, b: string) => a !== b;
    const field = new Field([], 0);
    field.add('f', 'ada', FITS.flagship.hull, 0, enemies, 'flagship');
    field.add('hurt', 'ada', 20, 0, enemies, 'cutter');
    for (let i = 0; i < 3; i++) field.add(`b${i}`, 'bob', 200, 0.1 * i, enemies, 'tender');
    const hulls = () => field.frame().filter((unit) => unit.owner === 'bob').map((unit) => unit.hull);
    let t = 0;
    const run = (ms: number) => {
      for (const end = t + ms; t < end; ) field.step((t += FIELD_STEP_MS), enemies);
    };
    // Both to the middle, so that they are in range with something to aim at.
    field.steer('ada', 0, 0);
    field.steer('bob', 0, 0);
    run(4000);
    const before = hulls();
    expect(field.special('ada', t, ['f'])).toBe(1);
    run(3000);
    expect(hulls().every((hull, i) => hull < before[i]!)).toBe(true);
    const mended = new Field([], 0);
    mended.add('f', 'ada', FITS.flagship.hull, 0, enemies, 'flagship');
    mended.add('hurt', 'ada', 20, 0, enemies, 'cutter');
    for (let at = FIELD_STEP_MS; at < 4000; at += FIELD_STEP_MS) mended.step(at, enemies);
    expect(mended.frame().find((unit) => unit.id === 'hurt')!.hull).toBeGreaterThan(35);
  });
});

describe('messages about great works', () => {
  it('are read if they make sense', () => {
    expect(parseClientMessage(JSON.stringify({ type: 'great', at: 'a', kind: 'gate' }))).toEqual({ type: 'great', at: 'a', kind: 'gate' });
    expect(parseClientMessage(JSON.stringify({ type: 'great', at: 'a', kind: 'mine' }))).toBeNull();
    expect(parseClientMessage(JSON.stringify({ type: 'aid', at: 'a', on: true }))).toEqual({ type: 'aid', at: 'a', on: true });
    expect(parseClientMessage(JSON.stringify({ type: 'gate', at: 'a', to: 'b' }))).toEqual({ type: 'gate', at: 'a', to: 'b' });
    expect(parseClientMessage(JSON.stringify({ type: 'gate', at: 'a', open: 'yes' }))).toBeNull();
    expect(parseClientMessage(JSON.stringify({ type: 'dismantle', at: 'a' }))).toEqual({ type: 'dismantle', at: 'a' });
  });
});
