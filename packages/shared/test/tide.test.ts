import { describe, expect, it } from 'vitest';
import {
  BATTERY, BREAKER, ENTRY_RADIUS, FIELD_STEP_MS, FITS, Field, GATHER_MS, HAVEN_RADIUS, MAX_BREAKERS, MAX_DEFENCE, SPREAD_MS, batteryPosts, breakerMuster, breakersFor, buildRouteGraph, createRng, generateGalaxy,
  holdAgainst, isBreaker, planTide, rhythmOf, strikeOn, tideRegion, type Combatant, type FieldEvents, type Fighter, type Strike,
} from '../src/index.ts';

const galaxy = generateGalaxy(7, 200);
const graph = buildRouteGraph(galaxy);
const start = galaxy.systems[0]!.id;

describe('planning a Tide', () => {
  it('has nothing to come for when nobody holds anything', () => {
    expect(planTide(graph, new Map(), 0, rhythmOf(1), () => 0)).toBeNull();
  });

  it('strikes no more than a third of what any pilot holds, near where it comes from, the nearest first', () => {
    const rng = createRng(5);
    const near = tideRegion(graph, start).map((place) => place.system);
    expect(near[0]).toBe(start);
    expect(near).toHaveLength(10);
    for (let round = 0; round < 200; round++) {
      const holdings = new Map(near.slice(0, 1 + rng.int(10)).map((system) => [system, rng.next() < 0.5 ? 'ada' : 'bob']));
      for (let i = 0; i < 5; i++) holdings.set(rng.pick(galaxy.systems).id, rng.pick(['ada', 'bob', 'cy']));
      const { origin, strikes } = planTide(graph, holdings, 1000, rhythmOf(1), () => rng.next())!;
      expect(strikes.length).toBeGreaterThan(0);
      const region = new Set(tideRegion(graph, origin).map((place) => place.system));
      // Only the system that drew it may lie a little outside.
      expect(strikes.filter((strike) => !region.has(strike.system)).length).toBeLessThanOrEqual(1);
      for (const pilot of ['ada', 'bob', 'cy']) {
        const held = [...holdings.values()].filter((owner) => owner === pilot).length;
        expect(strikes.filter((strike) => holdings.get(strike.system) === pilot).length).toBeLessThanOrEqual(Math.ceil(held / 3));
      }
      const times = strikes.map((strike) => strike.gathersAt);
      expect(times).toEqual([...times].sort((a, b) => a - b));
      expect(times[0]).toBe(1000);
      expect(times.at(-1)!).toBeLessThanOrEqual(1000 + SPREAD_MS);
      for (const strike of strikes) expect(strike).toMatchObject({ landsAt: strike.gathersAt + GATHER_MS, breakers: null, outcome: null });
    }
  });

  it('stretches with the pace', () => {
    const [strike] = planTide(graph, new Map([[start, 'ada']]), 0, rhythmOf(10), () => 0)!.strikes;
    expect(strike!.landsAt - strike!.gathersAt).toBe(GATHER_MS * 10);
  });

  it('sends more breakers the more a pilot holds', () => {
    expect([1, 2, 3, 6, 15, 100].map((held) => breakersFor(held))).toEqual([1, 1, 2, 3, MAX_BREAKERS, MAX_BREAKERS]);
  });

  it('sends one fewer against whoever wields the Anchor, but never none', () => {
    expect([1, 3, 6, 100].map((held) => breakersFor(held, true))).toEqual([1, 1, 2, MAX_BREAKERS - 1]);
  });

  it('knows which strikes are still to be settled', () => {
    const strike = (system: string, outcome: Strike['outcome']): Strike => ({ system, gathersAt: 0, landsAt: 1, breakers: 1, outcome });
    const tide = { strikes: [strike('a', 'held'), strike('b', null)] };
    expect([strikeOn(tide, 'a'), strikeOn(tide, 'b')?.system, strikeOn(null, 'b')]).toEqual([null, 'b', null]);
  });
});

describe('holding a system by numbers alone', () => {
  const hull = (kind: Combatant) => (kind === 'battery' ? BATTERY.hull : kind === 'breaker' ? BREAKER.hull : FITS[kind as 'cutter'].hull);
  const side = (...kinds: Combatant[]): Fighter[] => kinds.map((fit, i) => ({ id: `${fit}${i}`, fit, hull: hull(fit) }));
  const meet = (defenders: Combatant[], breakers: number) => holdAgainst(side(...defenders), side(...Array<Combatant>(breakers).fill('breaker')));

  it('takes one cutter or one battery for one breaker, and two for two', () => {
    expect([meet(['cutter'], 1).held, meet(['battery'], 1).held]).toEqual([true, true]);
    expect([meet(['cutter'], 2).held, meet(['battery'], 2).held]).toEqual([false, false]);
    expect([meet(['cutter', 'cutter'], 2).held, meet(['cutter', 'battery'], 2).held]).toEqual([true, true]);
  });

  it('has defenders who cannot win break off at half strength, and never the breakers', () => {
    const { held, a, b } = meet(['cutter', 'cutter', 'cutter', 'cutter'], 6);
    expect(held).toBe(false);
    expect([a.fled, a.lost.length, b.fled]).toEqual([true, 2, false]);
  });

  it('has them hold on past half strength if that wins it', () => {
    // Worn ships: the first two go down fast, but the rest finish it.
    const worn: Fighter[] = [...side('cutter', 'cutter').map((ship) => ({ ...ship, hull: 10 })), { id: 'z', fit: 'cutter', hull: 100 }];
    const { held, a } = holdAgainst(worn, side('breaker', 'breaker'));
    expect(held).toBe(true);
    expect(a.lost.length).toBeGreaterThanOrEqual(2);
    expect(a.fled).toBe(false);
  });
});

describe('breakers in the space round a system', () => {
  const muster = breakerMuster(7, 'alpha', 1);
  function stormed(breakers: number, batteries = 0, cutters = 1) {
    const field = new Field([], 0);
    field.arm('ada', Array(batteries).fill(BATTERY.hull), batteryPosts(7, 'alpha', MAX_DEFENCE));
    for (let i = 0; i < cutters; i++) field.add(`s${i}`, 'ada', 100, 0);
    let t = 0;
    let landed = false;
    let left = breakers;
    const run = (ms: number) => {
      const lost: FieldEvents['lostShips'] = [];
      let batteriesLost = 0;
      for (const end = t + ms; t < end; ) {
        t += FIELD_STEP_MS;
        field.storm(left, muster, landed);
        field.attend('ada', t);
        const events = field.step(t);
        left -= events.lostBreakers;
        lost.push(...events.lostShips);
        batteriesLost += events.lostBatteries.length;
      }
      return { lost, batteriesLost, left };
    };
    return { field, run, land: () => (landed = true) };
  }

  it('gather in the outskirts, in the same place every time, in plain sight, and leave ships at home alone', () => {
    expect(breakerMuster(7, 'alpha', 1)).toEqual(muster);
    expect(breakerMuster(7, 'alpha', 2)).not.toEqual(muster);
    expect(Math.hypot(muster.x, muster.y) - BREAKER.sight).toBeGreaterThan(HAVEN_RADIUS);
    const { field, run } = stormed(3, 1);
    expect(run(60_000)).toEqual({ lost: [], batteriesLost: 0, left: 3 });
    const seen = field.view('ada', []).units.filter((unit) => isBreaker(unit.id));
    expect(seen).toHaveLength(3);
    for (const unit of seen) expect(Math.hypot(unit.x - muster.x, unit.y - muster.y)).toBeLessThan(12);
  });

  it('can be met and beaten there', () => {
    const { field, run } = stormed(1);
    field.steer('ada', muster.x, muster.y);
    expect(run(60_000)).toEqual({ lost: [], batteriesLost: 0, left: 0 });
  });

  it('beat a ship that takes on two of them, which is a loss to the Tide', () => {
    const { field, run } = stormed(2);
    field.steer('ada', muster.x, muster.y);
    expect(run(60_000).lost).toEqual([{ id: 's0', to: 'tide', by: null }]);
  });

  it('come in for every ship and battery once they land', () => {
    const { field, run, land } = stormed(4, 1);
    land();
    const { lost, batteriesLost, left } = run(120_000);
    expect(lost.map((loss) => loss.to)).toEqual(['tide']);
    expect(batteriesLost).toBe(1);
    expect(left).toBeGreaterThan(0);
    // With nothing left to fight they sit over the main world.
    for (const unit of field.frame()) expect(Math.hypot(unit.x, unit.y)).toBeLessThan(ENTRY_RADIUS);
  });

  it('come under fire from batteries', () => {
    const { run, land } = stormed(1, 1, 0);
    land();
    expect(run(60_000)).toEqual({ lost: [], batteriesLost: 0, left: 0 });
  });
});
