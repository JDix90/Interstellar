import { describe, expect, it } from 'vitest';
import { BATTERY, FITS, FIT_IDS, WARDENS, battleReasons, battleWinner, createRng, fleetText, journeyProgress, settleBattle, slipsPast, turnBack, type Fighter, type Fit } from '../src/index.ts';

const side = (name: string, ...fits: Fit[]): Fighter[] => fits.map((fit, i) => ({ id: `${name}${i}`, fit, hull: FITS[fit].hull }));
const of = (n: number, fit: Fit): Fit[] => Array<Fit>(n).fill(fit);

describe('settling a battle', () => {
  it('lets the stronger of two fleets the same size win, and lose less', () => {
    const { a, b, left } = settleBattle(side('a', ...of(4, 'cutter')), side('b', ...of(4, 'tender')));
    expect(battleWinner(a, b)).toBe('a');
    expect([a.lost, a.fled]).toEqual([[], false]);
    expect([b.lost, b.fled]).toEqual([['tender', 'tender'], true]);
    // The winners carry their damage away with them.
    expect(a.hullLeft).toBeLessThan(a.hull);
    expect([...left.keys()].sort()).toEqual(['a0', 'a1', 'a2', 'a3', 'b2', 'b3']);
    expect(battleReasons(a, b)).toEqual(['heavier guns (40 damage a second to 16)', 'more hull (400 to 320)', 'longer reach to fire first']);
  });

  it('counts numbers, range, bulwarks and damage already taken', () => {
    const winner = (a: Fighter[], b: Fighter[]) => {
      const result = settleBattle(a, b);
      return battleWinner(result.a, result.b);
    };
    expect(winner(side('a', ...of(5, 'cutter')), side('b', ...of(4, 'cutter')))).toBe('a');
    expect(winner(side('a', ...of(4, 'lance')), side('b', ...of(4, 'runner')))).toBe('a');
    expect(winner(side('a', 'bulwark', 'lance', 'lance'), side('b', ...of(3, 'cutter')))).toBe('a');
    const hurt = side('a', ...of(3, 'cutter')).map((ship) => ({ ...ship, hull: 40 }));
    expect(winner(hurt, side('b', ...of(3, 'cutter')))).toBe('b');
    // One poor ship no longer takes a strong one with it.
    const { a, b } = settleBattle(side('a', 'bulwark'), side('b', 'tender'));
    expect([a.lost, b.lost]).toEqual([[], ['tender']]);
  });

  it('breaks even fleets off at half strength, and leaves two even single ships both lost', () => {
    const fleets = settleBattle(side('a', ...of(6, 'cutter')), side('b', ...of(6, 'cutter')));
    for (const force of [fleets.a, fleets.b]) expect([force.lost.length, force.fled]).toEqual([3, true]);
    expect(battleWinner(fleets.a, fleets.b)).toBeNull();
    const duel = settleBattle(side('a', 'cutter'), side('b', 'cutter'));
    expect([duel.a.lost.length, duel.b.lost.length, duel.a.fled, duel.b.fled, duel.left.size]).toEqual([1, 1, false, false, 0]);
  });

  it('always ends, plays no favourites and makes nothing up, whoever meets', () => {
    const rng = createRng(11);
    const some = (name: string) => Array.from({ length: 1 + rng.int(10) }, (_, i): Fighter => {
      const fit = rng.pick(FIT_IDS);
      return { id: `${name}${i}`, fit, hull: 1 + rng.int(FITS[fit].hull) };
    });
    for (let i = 0; i < 1500; i++) {
      const [x, y] = [some('a'), some('b')];
      for (const toTheEnd of [false, true]) {
        const { a, b, left } = settleBattle(x, y, toTheEnd ? 'both' : null);
        const swapped = settleBattle(y, x, toTheEnd ? 'both' : null);
        expect([swapped.b, swapped.a]).toEqual([a, b]);
        expect(left.size).toBe(x.length + y.length - a.lost.length - b.lost.length);
        for (const ship of [...x, ...y]) expect(left.get(ship.id) ?? 1).toBeLessThanOrEqual(FITS[ship.fit as Fit].hull);
        const beaten = [a, b].filter((force) => force.fled || force.lost.length === force.ships.length);
        expect(beaten.length).toBeGreaterThan(0);
        if (toTheEnd) expect([a, b].some((force) => force.lost.length === force.ships.length)).toBe(true);
        for (const force of [a, b]) if (force.fled) expect(force.lost.length).toBeLessThan(force.ships.length);
      }
    }
  });

  it('lets runners by unless there is a runner among those they meet', () => {
    expect(slipsPast(['runner', 'runner'], ['cutter', 'lance'])).toBe(true);
    expect(slipsPast(['runner'], ['cutter', 'runner'])).toBe(false);
    expect(slipsPast(['runner', 'cutter'], ['bulwark'])).toBe(false);
  });

  const batteries = (n: number) => Array.from({ length: n }, (_, i): Fighter => ({ id: `b${i}`, fit: 'battery', hull: BATTERY.hull }));

  it('has a battery beat any one ship, lose to a pair, and cost them for it', () => {
    for (const fit of FIT_IDS) {
      const alone = settleBattle(side('a', fit), batteries(1), 'b');
      expect([fit, alone.a.lost, alone.b.lost]).toEqual([fit, [fit], []]);
      expect(alone.b.hullLeft).toBeLessThan(BATTERY.hull);
    }
    for (const fit of ['cutter', 'lance', 'bulwark'] as const) {
      const pair = settleBattle(side('a', fit, fit), batteries(1), 'b');
      expect([fit, pair.b.lost, pair.a.hullLeft < pair.a.hull]).toEqual([fit, ['battery'], true]);
    }
  });

  it('turns a weak force back from full defences, and lets a strong one through', () => {
    const weak = settleBattle(side('a', ...of(4, 'cutter')), batteries(3), 'b');
    expect([weak.a.fled, weak.b.fled, battleWinner(weak.a, weak.b)]).toEqual([true, false, 'b']);
    const strong = settleBattle(side('a', 'bulwark', 'bulwark', ...of(4, 'lance')), batteries(3), 'b');
    expect([strong.a.fled, strong.b.lost, battleWinner(strong.a, strong.b)]).toEqual([false, of(3, 'battery' as Fit), 'a']);
  });

  it('has defenders fight to the end, wardens too', () => {
    const wardens = Array.from({ length: 4 }, (_, i): Fighter => ({ id: `w${i}`, fit: 'longeye', hull: WARDENS.longeye.hull }));
    const { a, b } = settleBattle(side('a', ...of(8, 'cutter')), wardens, 'b');
    expect([a.fled, b.fled, b.lost.length]).toEqual([false, false, 4]);
    expect(fleetText([...b.lost, 'battery', 'cutter', 'battery'])).toBe('1 Cutter, 2 Batteries and 4 Longeyes');
  });

  it('puts fleets in words', () => {
    expect(fleetText(['lance', 'bulwark', 'lance', 'cutter'])).toBe('1 Cutter, 2 Lances and 1 Bulwark');
    expect(fleetText([])).toBe('nothing');
  });
});

describe('turning back', () => {
  it('goes back from where it is, at the speed it came', () => {
    const journey = { stops: [{ id: 'a', at: 0, lane: null }, { id: 'b', at: 1000, lane: 'l' }, { id: 'c', at: 3000, lane: 'm' }] };
    const back = turnBack(journey, 1, 1500);
    expect(back.stops).toEqual([{ id: 'c', at: 0, lane: null }, { id: 'b', at: 2000, lane: 'm' }]);
    // A quarter of the way from B to C is three quarters of the way from C to B.
    expect(journeyProgress(journey, 1500)).toMatchObject({ hop: 1, t: 0.25 });
    expect(journeyProgress(back, 1500)).toMatchObject({ hop: 0, t: 0.75 });
    // Turned at the far end, it flies the whole hop back.
    expect(turnBack(journey, 0, 1000).stops).toEqual([{ id: 'b', at: 1000, lane: null }, { id: 'a', at: 2000, lane: 'l' }]);
  });
});
