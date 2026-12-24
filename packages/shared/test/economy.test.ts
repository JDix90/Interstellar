import { describe, expect, it } from 'vitest';
import { ECONOMIES, FIT_IDS, FIT_NEEDS, canFit, defenceShare, economyOf, fortifyCost, generateGalaxy, goodsAt, goodsOf, goodsText, peopleOf, refitPrice, reserveShare, shipPrice, shipShare, supplyLine, tradeShare, type Economy } from '../src/index.ts';

describe('economies', () => {
  it('reads what a system lives by from its facts', () => {
    const facts = { climate: '', terrain: '', population: '' };
    expect(economyOf({ facts: { ...facts, economy: 'Ore mining' } })).toBe('Ore mining');
    expect(economyOf({ facts: { ...facts, economy: 'Moisture farming' } })).toBeNull();
    expect(economyOf({})).toBeNull();
    const galaxy = generateGalaxy(5, 800);
    const goods = goodsOf(galaxy.systems.map(economyOf));
    for (const economy of ECONOMIES) expect(goods[economy]).toBeGreaterThan(40);
  });

  it('makes each fit possible with any one of what it needs, and cutters with nothing', () => {
    expect(FIT_IDS.filter((fit) => canFit({}, fit))).toEqual(['cutter']);
    for (const fit of FIT_IDS) for (const economy of FIT_NEEDS[fit]) expect(canFit({ [economy]: 1 }, fit)).toBe(true);
    expect(canFit({ Research: 3 }, 'bulwark')).toBe(false);
  });

  it('adds up to a limit', () => {
    expect([0, 1, 3, 9].map((n) => shipShare({ Shipyards: n }))).toEqual([1, 0.9, 0.7, 0.7]);
    expect([0, 1, 3, 9].map((n) => defenceShare({ Manufacturing: n }))).toEqual([1, 0.9, 0.7, 0.7]);
    expect(tradeShare({ Banking: 1, 'Trade hub': 1 })).toBeCloseTo(1.1);
    expect(tradeShare({ Banking: 4, 'Trade hub': 4 })).toBe(1.25);
    expect(reserveShare({ Agriculture: 9 })).toBe(3);
    expect(shipPrice(2, 'shipwrights', { Shipyards: 1 })).toBe(68);
    expect(refitPrice(null, { Shipyards: 2 })).toBe(20);
    expect(fortifyCost(1, { Manufacturing: 3 })).toBe(42);
  });

  it('counts only systems on the line that work for the player, and a yard\u2019s own', () => {
    const lives: Record<string, Economy> = { home: 'Banking', mine: 'Ore mining', theirs: 'Research', far: 'Salvage' };
    const line = supplyLine(new Set(['home', 'mine', 'theirs']), (id) => lives[id]!, (id) => id !== 'theirs');
    expect(line.goods).toEqual({ Banking: 1, 'Ore mining': 1 });
    expect(goodsAt(line, 'home', 'Banking', true)).toEqual({ Banking: 1, 'Ore mining': 1 });
    expect(goodsAt(line, 'theirs', 'Research', false)).toEqual({ Banking: 1, 'Ore mining': 1, Research: 1 });
    expect(goodsAt(line, 'far', 'Salvage', true)).toEqual({ Salvage: 1 });
    expect(goodsAt(undefined, 'far', null, true)).toEqual({});
    expect(goodsText({ ...line.goods, Shipyards: 1 }, () => 'Bulwark')).toEqual(['Bulwarks', 'ships 10% cheaper', 'earnings up 5%']);
    expect(goodsText({}, () => '')).toEqual([]);
  });

  it('gives each system people who suit it', () => {
    expect(peopleOf(1, 'x', 'Shipyards').craft).toBe('shipwrights');
    expect(peopleOf(1, 'x', 'Trade hub').craft).toBe('traders');
    expect(peopleOf(1, 'x', 'Salvage').craft).toBe('wayfarers');
    // Only their craft follows from it, not their temper.
    expect(peopleOf(1, 'x', 'Salvage').trust).toBe(peopleOf(1, 'x', null).trust);
  });
});
