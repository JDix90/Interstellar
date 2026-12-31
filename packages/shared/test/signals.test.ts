import { describe, expect, it } from 'vitest';
import {
  Field, FIELD_RADIUS, HAVEN_RADIUS, ORBIT, POPULATIONS, SIGNAL_INFO, SIGNAL_KINDS, buildRouteGraph, detour, detourShare, fadeSooner, generateGalaxy, guardedBy, isSignal, isStronghold, joinPrice, lostFit, mostSignals, parseClientMessage,
  populationOf, redirectJourney, signalAhead, signalAt, signalHeart, signalPlan, starvers, warlordsFortress, type Journey,
} from '../src/index.ts';

const galaxy = generateGalaxy(20261223, 800);
const graph = buildRouteGraph(galaxy);

describe('what is at a signal', () => {
  it('is the same for everyone, out in the dark, and unlike the next', () => {
    for (const kind of SIGNAL_KINDS) {
      const plan = signalPlan(galaxy.seed, 'x_one', kind);
      expect(plan).toEqual(signalPlan(galaxy.seed, 'x_one', kind));
      expect(SIGNAL_INFO[kind].text.length).toBeGreaterThan(20);
      for (const site of plan.sites) {
        const off = Math.hypot(site.x, site.y);
        expect(off, kind).toBeGreaterThan(HAVEN_RADIUS);
        expect(off, kind).toBeLessThanOrEqual(FIELD_RADIUS);
      }
    }
    expect(signalHeart(galaxy.seed, 'x_one')).not.toEqual(signalHeart(galaxy.seed, 'x_two'));
    expect(signalPlan(galaxy.seed, 'x_one', 'graves').sites.length).toBeGreaterThan(3);
    expect(new Set(Array.from({ length: 60 }, (_, i) => lostFit(galaxy.seed, `x_${i}`))).size).toBeGreaterThan(3);
    // Never a flagship: those are only ever built.
    expect(Array.from({ length: 200 }, (_, i) => lostFit(galaxy.seed, `x_${i}`))).not.toContain('flagship');
  });

  it('is out of sight of a ship that arrives, wherever it comes in, but always heard, from roughly the right side', () => {
    for (const kind of SIGNAL_KINDS.filter((other) => other !== 'remnant' && other !== 'courier')) {
      for (let n = 0; n < 20; n++) {
        const plan = signalPlan(galaxy.seed, `x_${n}`, kind);
        const { x, y } = signalHeart(galaxy.seed, `x_${n}`);
        for (const round of [0.38, 0.5, 0.62, 0]) {
          const field = new Field([], 0, plan);
          field.add('s1', 'ada', 65, Math.atan2(y, x) / (Math.PI * 2) + 1 + round);
          const { sites, echo, units } = field.view('ada', []);
          const ship = units.find(({ id }) => id === 's1')!;
          expect(sites).toEqual([]);
          expect(echo, `${kind} ${n}, coming in at ${round}`).toMatchObject({ ship: 's1' });
          expect(echo!.strength).toBeGreaterThan(0);
          const off = Math.min(...plan.sites.map((site) => Math.abs(Math.atan2(Math.sin(echo!.bearing - Math.atan2(site.y - ship.y, site.x - ship.x)), Math.cos(echo!.bearing - Math.atan2(site.y - ship.y, site.x - ship.x))))));
          expect(off).toBeLessThanOrEqual(Math.PI / 16 + 0.02);
        }
      }
    }
    // In a system's outskirts an echo still only carries so far.
    const { sites, raiders } = signalPlan(galaxy.seed, 'x_1', 'vault');
    const field = new Field([], 0, { sites, raiders });
    field.add('s1', 'ada', 65, Math.atan2(sites[0]!.y, sites[0]!.x) / (Math.PI * 2) + 1.5);
    expect(field.view('ada', []).echo).toBeNull();
  });

  it('never passes for a system, and there are only ever a few', () => {
    expect(isSignal('x_1')).toBe(true);
    expect(galaxy.systems.some(({ id }) => isSignal(id))).toBe(false);
    expect([0, 1, 3, 6, 100].map(mostSignals)).toEqual([1, 1, 2, 3, 4]);
  });
});

describe('a journey to a signal', () => {
  const [from, base] = [graph.ids[0]!, graph.ids[graph.edges[0]![0]!.to]!];
  const hop: Journey = { stops: [{ id: from, at: 0, lane: null }, { id: base, at: 1000, lane: null }] };
  const place = { gx: graph.x[graph.index.get(base)!]! + 0.4, gy: graph.y[graph.index.get(base)!]! };
  const out = detour(hop, { id: 'x_1', ...place, until: 9000 }, 2000);

  it('goes out from the nearest system, waits until the signal fades, and comes back', () => {
    expect(out.stops.at(-1)).toMatchObject({ id: base, at: 11_000, signal: { id: 'x_1', arrives: 3000, leaves: 9000 } });
    expect([500, 1000, 2999, 3000, 8999, 9000].map((t) => signalAt(out, t))).toEqual([null, null, null, 'x_1', 'x_1', null]);
    expect([0, 8999, 9000].map((t) => signalAhead(out, t)?.id ?? null)).toEqual(['x_1', 'x_1', null]);
    expect([1000, 2000, 3000, 8000, 9000, 10_000, 11_000].map((t) => detourShare(out, 2, t))).toEqual([0, 0.5, 1, 1, 1, 0.5, 0]);
  });

  it('is cut short when the signal fades early, but not before getting there', () => {
    expect(fadeSooner(out, 'x_1', 5000).stops.at(-1)).toMatchObject({ at: 7000, signal: { leaves: 5000 } });
    expect(fadeSooner(out, 'x_1', 1500).stops.at(-1)).toMatchObject({ at: 5000, signal: { leaves: 3000 } });
    expect(fadeSooner(out, 'x_other', 1500)).toBe(out);
    // Called away and sent back, it is the visit still to end that is cut short.
    const [there] = out.stops.slice(-1);
    const twice = { ...out, stops: [...out.stops.slice(0, -1), { ...there!, at: 5500, signal: { ...there!.signal!, leaves: 3500 } }, { ...there!, at: 14_000, signal: { ...there!.signal!, arrives: 7500, leaves: 12_000 } }] };
    const cut = fadeSooner(twice, 'x_1', 9000);
    expect(cut.stops.at(-2)).toEqual(twice.stops.at(-2));
    expect(cut.stops.at(-1)).toMatchObject({ at: 11_000, signal: { arrives: 7500, leaves: 9000 } });
  });

  it('turns round where it is when called back', () => {
    const back = redirectJourney(graph, out, from, 2000);
    const turned = back!.stops.find(({ signal }) => signal)!;
    // Half-way out, so it takes as long again to get back to the system.
    expect(turned).toMatchObject({ id: base, at: 3000, signal: { arrives: 2000, leaves: 2000 } });
    expect(turned.signal!.gx - graph.x[graph.index.get(base)!]!).toBeCloseTo(0.2);
    expect(signalAt(back!, 2500)).toBe(null);
    expect(back!.stops.at(-1)!.id).toBe(from);
  });
});

describe('ways to come by a system', () => {
  it('leaves about one in 25 to a warlord, never where a pilot would start', () => {
    const lords = galaxy.systems.filter((system) => isStronghold(galaxy.seed, system));
    expect(lords.length).toBeGreaterThan(12);
    expect(lords.length).toBeLessThan(50);
    for (const system of lords) {
      expect(populationOf(system).name).not.toBe('Millions');
      expect(guardedBy(galaxy.seed, system).wardens).toBe(populationOf(system).wardens + 2);
    }
    expect(warlordsFortress()).toMatchObject({ body: ORBIT, kind: 'fortress', doneAt: null });
  });

  it('asks more of a pilot the more people there are, and nothing of a rescuer', () => {
    const prices = POPULATIONS.map((population) => joinPrice(population, false));
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
    expect(prices[0]).toBeGreaterThan(0);
    expect(POPULATIONS.map((population) => joinPrice(population, true)).every((price) => price === 0)).toBe(true);
    // One ship left parked at a system never starves anyone out.
    expect([1, 2, 5].map(starvers)).toEqual([2, 2, 5]);
  });

  it('is asked for in words the server understands', () => {
    expect(parseClientMessage(JSON.stringify({ type: 'explore', ships: ['s_1'], signal: 'x_1' }))).toEqual({ type: 'explore', ships: ['s_1'], signal: 'x_1' });
    expect(parseClientMessage(JSON.stringify({ type: 'invite', at: 'a' }))).toEqual({ type: 'invite', at: 'a' });
    expect(parseClientMessage(JSON.stringify({ type: 'explore', ships: [], signal: 'x_1' }))).toBe(null);
    expect(parseClientMessage(JSON.stringify({ type: 'fortify', at: 'a' }))).toEqual({ type: 'fortify', at: 'a' });
  });
});
