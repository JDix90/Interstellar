import { describe, expect, it } from 'vitest';
import {
  HELP_TRUST,
  MOST_HELP,
  REACHES,
  buildRouteGraph,
  drawnBy,
  fleetUpkeep,
  friendsOf,
  generateGalaxy,
  hardened,
  haulFrom,
  helpFor,
  parseClientMessage,
  patrolSize,
  paceWhen,
  prizeOf,
  putsOff,
  raidable,
  reachFrom,
  sackGap,
  sackersFor,
  settleBattle,
  storeTurns,
  tollFor,
  trustOf,
  upkeepAt,
  usesOf,
  usesText,
  type Work,
} from '../src/index.ts';

const up = { doneAt: null, hurt: false, mendsAt: null };
const work = (kind: Work['kind'], level: number, body = 0): Work => ({ body, kind, level, ...up });

describe('upkeep', () => {
  it('asks for more the more there is, and nothing for what is not working', () => {
    const some = upkeepAt([work('farm', 1), work('mine', 2)], 1);
    const more = upkeepAt([work('farm', 2), work('mine', 2), work('city', 2)], 2);
    for (const what of ['credits', 'ore', 'food'] as const) expect(more[what]).toBeGreaterThan(some[what]);
    expect(upkeepAt([{ ...work('mine', 3), hurt: true }], 0)).toEqual({ credits: 0, ore: 0, fuel: 0, food: 0 });
    // Three ships are kept for nothing.
    expect(fleetUpkeep(3).credits).toBe(0);
    expect(fleetUpkeep(5).credits).toBeCloseTo(2 * fleetUpkeep(4).credits);
  });

  it('never stops what makes something, so that there is a way out of any shortage', () => {
    const all = ['ore', 'fuel', 'food'] as const;
    for (const kind of ['farm', 'mine', 'skimmer', 'city'] as const) expect(paceWhen(all, kind)).toBe(0.5);
    expect(paceWhen(all, 'relay')).toBe(0);
    expect(paceWhen(all, 'fortress')).toBe(1);
    // Half as fast, it takes half as much.
    expect(upkeepAt([work('mine', 2)], 0, ['fuel']).fuel).toBeCloseTo(upkeepAt([work('mine', 2)], 0).fuel / 2);
  });

  it('knows when a store runs dry, and when there is enough in it again', () => {
    expect(storeTurns(30, -0.5, 1000, false)).toBe(61_000);
    expect(storeTurns(30, 0.5, 1000, false)).toBe(Infinity);
    expect(storeTurns(0, 0.5, 1000, true)).toBe(61_000);
    expect(storeTurns(0, -0.5, 1000, true)).toBe(Infinity);
    expect(usesText(usesOf('relay', 1))).toBe('8 credits and 6 fuel');
    expect(usesText({})).toBe('');
  });
});

describe('how far from home', () => {
  it('gets worse the further out it is', () => {
    const home = { gx: 0, gy: 0 };
    expect([1, 5, 9, 40].map((gx) => reachFrom(home, { gx, gy: 0 }))).toEqual([0, 1, 2, 3]);
    expect(reachFrom(null, { gx: 40, gy: 0 })).toBe(0);
    for (let i = 1; i < REACHES.length; i++) {
      const [near, far] = [REACHES[i - 1]!, REACHES[i]!];
      expect(far.hull).toBeGreaterThan(near.hull);
      expect(far.damage).toBeGreaterThan(near.damage);
      expect(far.warm).toBeLessThan(near.warm);
      expect(far.stopped).toBeGreaterThan(near.stopped);
      for (let temper = 0; temper < 1; temper += 0.05) expect(trustOf(temper, i)).toBeLessThanOrEqual(trustOf(temper, i - 1));
    }
  });

  it('makes the same ships harder to beat', () => {
    const us = () => Array.from({ length: 4 }, (_, i) => ({ id: `c${i}`, fit: 'cutter' as const, hull: 100 }));
    const them = Array.from({ length: 3 }, (_, i) => ({ id: `w${i}`, fit: 'sentry' as const, hull: 70 }));
    const left = [0, 2, 3].map((reach) => {
      const { left } = settleBattle(us(), hardened(them, reach), 'b');
      return us().reduce((sum, { id }) => sum + (left.get(id) ?? 0), 0);
    });
    expect(left[1]).toBeLessThan(left[0]!);
    expect(left[2]).toBeLessThan(left[1]!);
  });

  it('has peoples stand by their neighbours, with more ships the more they face', () => {
    const graph = buildRouteGraph(generateGalaxy(7, 200));
    for (const id of graph.ids.slice(0, 40)) {
      const friends = friendsOf(graph, id);
      expect(friends.length).toBeLessThanOrEqual(3);
      expect(new Set([id, ...friends]).size).toBe(friends.length + 1);
    }
    expect(friendsOf(graph, 'nowhere')).toEqual([]);
    expect(helpFor(3, 3, 0)).toBe(0);
    expect(helpFor(6, 3, 0)).toBe(2);
    expect(helpFor(6, 3, 3)).toBe(4);
    expect(helpFor(6, 0, 3)).toBe(0);
    expect(helpFor(50, 3, 3)).toBe(MOST_HELP);
    expect(HELP_TRUST).toBeLessThan(0);
  });

  it('draws a pack of raiders for more than three ships', () => {
    expect([1, 3, 4, 6, 50].map(drawnBy)).toEqual([0, 0, 1, 4, 15]);
  });

  it('has patrols that are larger, and ask for more, for more ships and further out', () => {
    expect(patrolSize(1, 1)).toBe(2);
    expect(patrolSize(6, 3)).toBeGreaterThan(patrolSize(6, 1));
    expect(patrolSize(50, 3)).toBe(10);
    expect(tollFor(3, 3)).toBe(90);
    expect(tollFor(3, 1)).toBe(30);
  });
});

describe('raids on what is built', () => {
  it('goes for the largest thing that makes something, and never for a station', () => {
    const works = [work('farm', 1, 1), work('mine', 3, 2), work('shipyard', 1, -1)];
    expect(prizeOf(works)).toBe('p2-mine');
    expect(raidable(works)).toHaveLength(2);
    expect(prizeOf([{ ...work('mine', 3, 2), hurt: true }])).toBeNull();
    expect(haulFrom(work('mine', 3))).toMatchObject({ fuel: 0, food: 0, ore: 60 });
  });

  it('brings more raiders for more, but never so many that nothing can stand up to them', () => {
    expect(sackersFor([work('farm', 1)], 0)).toBe(2);
    expect(sackersFor(Array.from({ length: 30 }, (_, i) => work('mine', 3, i)), 3)).toBe(8);
    expect(putsOff(2, 2)).toBe(true);
    expect(putsOff(1, 2)).toBe(false);
  });

  it('comes round more often the more there is, but not much, and rarely to whoever is away', () => {
    const half = () => 0.5;
    expect(sackGap(20, true, half)).toBeLessThan(sackGap(2, true, half));
    expect(sackGap(500, true, () => 0)).toBeGreaterThanOrEqual(100_000);
    expect(sackGap(2, false, half)).toBe(3 * sackGap(2, true, half));
  });
});

describe('the messages for them', () => {
  it('takes only what makes sense', () => {
    const parse = (message: unknown) => parseClientMessage(JSON.stringify(message));
    expect(parse({ type: 'abandon', at: 's1', more: 1 })).toEqual({ type: 'abandon', at: 's1' });
    expect(parse({ type: 'abandon', at: 7 })).toBeNull();
    expect(parse({ type: 'abandon' })).toBeNull();
    for (const act of ['pay', 'back', 'fight']) expect(parse({ type: 'patrol', act })).toEqual({ type: 'patrol', act });
    expect(parse({ type: 'patrol', act: 'bribe' })).toBeNull();
    expect(parse({ type: 'patrol' })).toBeNull();
  });
});
