import { describe, expect, it } from 'vitest';
import { FIELD_STEP_MS, FREIGHTER_HULL, Field, HAVEN_RADIUS, HOLD, PILE_CAP, RAID_GAP_MS, STOCK_CAP, addStock, berthOf, buildRouteGraph, comingIn, generateGalaxy, isBattery, isFreighter, isPost, isRobber, journeyAlong, loadFrom, noStock, parseClientMessage, pileAt, raidGap, raidersFor, shareOf, stockWords, supplyPath, totalOf } from '../src/index.ts';

const galaxy = generateGalaxy(20261223, 300);
const graph = buildRouteGraph(galaxy);
const stock = (ore: number, fuel = 0, food = 0) => ({ ore, fuel, food });

describe('what waits to be carried', () => {
  it('grows with the clock up to what there is room for, and never shrinks', () => {
    const pile = { stock: stock(10, 0, 250), output: stock(0.5, 2, 1), asOf: 1000 };
    expect(pileAt(pile, 1000)).toEqual(stock(10, 0, 250));
    expect(pileAt(pile, 21_000)).toEqual(stock(20, 40, 250));
    expect(pileAt(pile, 9e9)).toEqual(stock(PILE_CAP, PILE_CAP, 250));
    expect(pileAt(pile, 0)).toEqual(stock(10, 0, 250));
  });

  it('is loaded whole if it fits, and in even shares if not', () => {
    expect(loadFrom(stock(12.9, 3.2))).toEqual(stock(12, 3));
    const cargo = loadFrom(stock(200, 200, 100));
    expect(totalOf(cargo)).toBeLessThanOrEqual(HOLD);
    expect(totalOf(cargo)).toBeGreaterThan(HOLD - 3);
    expect(cargo.ore).toBe(cargo.fuel);
    expect(cargo.food).toBe(cargo.ore / 2);
  });

  it('is counted, shared and put in words in whole numbers', () => {
    expect(shareOf(stock(15, 3, 1), 0.5)).toEqual(stock(7, 1, 0));
    expect(addStock(stock(STOCK_CAP - 5), { ore: 50, food: 2 })).toEqual(stock(STOCK_CAP, 0, 2));
    expect([noStock(), stock(0.9), stock(4.7), stock(40, 12), stock(1, 2, 3)].map(stockWords)).toEqual(['nothing', 'nothing', '4 ore', '40 ore and 12 fuel', '1 ore, 2 fuel and 3 food']);
  });
});

describe('raids', () => {
  it('bring more raiders for more cargo, but never many', () => {
    expect([5, 50, 100, HOLD, 1000].map((ore) => raidersFor(stock(ore)))).toEqual([1, 2, 3, 4, 4]);
  });

  it('come less often where there are few dens', () => {
    expect(raidGap(9, () => 0.5)).toBe(RAID_GAP_MS);
    expect(raidGap(3, () => 0.5)).toBe(RAID_GAP_MS * 2);
    expect(raidGap(0, () => 0.5)).toBe(RAID_GAP_MS * 3);
    expect(raidGap(9, () => 0)).toBeLessThan(raidGap(9, () => 1));
  });
});

describe('the way to the capital', () => {
  it('follows the supply line step by step', () => {
    const tree = new Map<string, string | null>([['a', null], ['b', 'a'], ['c', 'b']]);
    expect(supplyPath(tree, 'c')).toEqual(['c', 'b', 'a']);
    expect(supplyPath(tree, 'a')).toEqual(['a']);
    expect(supplyPath(tree, 'z')).toBeNull();
  });

  it('takes time for every hop, and longer at a slower pace', () => {
    const from = graph.ids[0]!;
    const next = graph.ids[graph.edges[0]![0]!.to]!;
    const there = journeyAlong(graph, [from, next, from], 5000, 4)!;
    expect(there.stops.map((stop) => stop.id)).toEqual([from, next, from]);
    expect(there.stops[0]!.at).toBe(5000);
    expect(there.stops[2]!.at - there.stops[1]!.at).toBeCloseTo(there.stops[1]!.at - 5000, -1);
    expect(journeyAlong(graph, [from, next], 0, 8)!.stops[1]!.at).toBeCloseTo(journeyAlong(graph, [from, next], 0, 4)!.stops[1]!.at * 2, -1);
    expect(journeyAlong(graph, [from], 0, 1)).toBeNull();
    const apart = graph.ids.find((_, i) => i > 0 && !graph.edges[0]!.some((edge) => edge.to === i))!;
    expect(journeyAlong(graph, [from, apart], 0, 1)).toBeNull();
  });

  it('ends at a berth inside the haven, always the same for the same freighter', () => {
    for (let i = 0; i < 30; i++) {
      const berth = berthOf(7, `f_${i}`);
      expect(berth).toEqual(berthOf(7, `f_${i}`));
      expect(Math.hypot(berth.x, berth.y)).toBeLessThan(HAVEN_RADIUS);
      expect(comingIn(berth, 60_000)).toEqual(berth);
      const start = comingIn(berth, 0);
      expect(Math.hypot(start.x, start.y)).toBeGreaterThan(Math.hypot(berth.x, berth.y));
    }
  });
});

describe('a freighter in a field', () => {
  const berth = { x: 40, y: 0 };
  const field = () => {
    const made = new Field([], 1);
    made.haul([{ id: 'f_1', owner: 'ada', ...berth }]);
    return made;
  };
  /** Plays on, and returns what was lost. */
  const play = (on: Field, ms: number) => {
    const lost = { haulers: [] as { id: string; by: string | null }[], robbers: 0, ships: 0 };
    for (let t = FIELD_STEP_MS; t <= ms; t += FIELD_STEP_MS) {
      const step = on.step(t, (a, b) => a !== b);
      lost.haulers.push(...step.lostHaulers);
      lost.robbers += step.lostRobbers.length;
      lost.ships += step.lostShips.length;
    }
    return lost;
  };

  it('is told from ships and raiders by its id, as nothing a pilot flies', () => {
    expect([isFreighter('f_1'), isPost('f_1'), isBattery('f_1'), isRobber('f_1')]).toEqual([true, true, false, false]);
    expect([isRobber('h0'), isPost('h0'), isFreighter('h0')]).toEqual([true, false, false]);
    expect(field().frame()).toMatchObject([{ id: 'f_1', owner: 'ada', hull: FREIGHTER_HULL }]);
  });

  it('is fired on only by those told to, and gives up when its hull is gone', () => {
    const idle = field();
    idle.add('s1', 'bob', 100, 0);
    idle.steer('bob', 40, 6);
    expect(play(idle, 20_000).haulers).toEqual([]);

    const told = field();
    told.add('s1', 'bob', 100, 0);
    told.pursue('bob', 'f_1');
    expect(play(told, 40_000).haulers).toEqual([{ id: 'f_1', by: 'bob' }]);
    expect(told.frame().map((unit) => unit.id)).toEqual(['s1']);
  });

  it('goes when it is no longer listed, and robbers stay round it until they are beaten', () => {
    const raided = field();
    raided.waylay(['raider', 'raider'], berth);
    expect(raided.waylaying.length).toBe(2);
    for (const { id } of raided.waylaying) expect(isRobber(id)).toBe(true);
    // They leave the freighter's hull alone: they want what is in it.
    expect(play(raided, 10_000)).toEqual({ haulers: [], robbers: 0, ships: 0 });
    for (const [i, id] of ['s1', 's2', 's3', 's4'].entries()) raided.add(id, 'ada', 100, i / 100);
    raided.steer('ada', 40, 0);
    expect(play(raided, 40_000)).toMatchObject({ haulers: [], robbers: 2 });
    expect(raided.waylaying).toEqual([]);
    raided.haul([]);
    expect(raided.frame().some((unit) => isFreighter(unit.id))).toBe(false);
  });
});

it('takes orders to rob and to escort, and refuses what makes no sense', () => {
  const parse = (message: object) => parseClientMessage(JSON.stringify(message));
  expect(parse({ type: 'rob', ships: ['s1', 's2'], freighter: 'f_1' })).toEqual({ type: 'rob', ships: ['s1', 's2'], freighter: 'f_1' });
  expect(parse({ type: 'rob', ships: [], freighter: 'f_1' })).toBeNull();
  expect(parse({ type: 'rob', ships: ['s1'] })).toBeNull();
  expect(parse({ type: 'order', ship: 's1', order: 'escort' })).toEqual({ type: 'order', ship: 's1', order: 'escort' });
  expect(parse({ type: 'order', ship: 's1', order: 'escort', to: 'alpha' })).toEqual({ type: 'order', ship: 's1', order: 'escort', to: 'alpha' });
  expect(parse({ type: 'order', ship: 's1', order: 'escort', to: 7 })).toEqual({ type: 'order', ship: 's1', order: 'escort' });
});
