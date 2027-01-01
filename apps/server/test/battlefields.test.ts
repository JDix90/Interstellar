import { describe, expect, it } from 'vitest';
import { BATTLE_OVER_MS, GREAT_BATTLE, HAVEN_RADIUS, RAIDERS_EASE, generateGalaxy, groundOf, placesOf, signalPlaces, type Battlefield, type Cover, type Field, type Fit } from '@galaxy/shared';
import { MemoryStore, SqliteStore, type Store } from '../src/store.ts';
import { World } from '../src/world.ts';
import { capital, galaxy, line, middle, outpost, told } from './line.ts';
import { signalled } from './signalled.ts';
import { coming, placed } from './tided.ts';

interface Deep {
  fields: Map<string, Field>;
  camps: Map<string, Field>;
  lairs: Map<string, string>;
  battlefields: Map<string, Battlefield>;
  tolls: Map<string, unknown>;
  tally(system: string, fell: { of: unknown; x: number; y: number }[], t: number): void;
  setBattlefield(system: string, left: Battlefield['left']): void;
}
const cutters = (n: number) => Array<Fit>(n).fill('cutter');
const placesIn = (system: string): Cover[] => placesOf(galaxy.seed, placed(system));

describe('World: places to fight in', () => {
  it('has them where the map says, in systems and at signals', () => {
    const { world, ada, run } = line();
    const deep = world as unknown as Deep;
    world.view(ada, capital);
    run(200);
    const field = deep.fields.get(capital)!;
    expect(field.places).toEqual(placesIn(capital));
    expect({ sun: field.sun, belt: field.belt }).toEqual({ sun: groundOf(galaxy.seed, placed(capital)).sun, belt: groundOf(galaxy.seed, placed(capital)).belt });
    const game = signalled('graves');
    game.arrive();
    const camp = (game.world as unknown as Deep).camps.get(game.id)!;
    expect(camp.places.map(({ kind }) => kind)).toEqual(['wreck', 'wreck']);
    expect(signalPlaces(galaxy.seed, game.id, 'graves')).toEqual(camp.places);
  });

  it('lets raiders use them only against those with enough systems of their own, and friends see each other', () => {
    const { world, ada, run, rival, inside } = line();
    const deep = world as unknown as Deep;
    const { bob } = rival(capital, 'cutter');
    world.view(ada, capital);
    run(200);
    const field = deep.fields.get(capital)!;
    expect(RAIDERS_EASE).toBe(3);
    expect(field.wily(ada)).toBe(true);
    inside.holdings.delete(outpost);
    expect(field.wily(ada)).toBe(false);
    expect(field.friends(ada, bob)).toBe(false);
    world.ally(ada, bob);
    world.ally(bob, ada);
    expect(field.friends(ada, bob)).toBe(true);
  });
});

describe('World: what battles leave behind', () => {
  /** Ada and Bob fight over the middle of her line, which costs each of them some ships. */
  function fought(store: Store = new MemoryStore(), hers = 8, his = 8) {
    const game = line(store);
    const deep = game.world as unknown as Deep;
    for (let i = 0; i < hers; i++) game.place(game.ada, middle);
    const { bob } = game.rival(middle, ...cutters(his));
    game.run(300);
    expect(game.world.autofight(bob, middle)).toEqual({ ok: true });
    const { attacker, defender } = game.deltas.flatMap((delta) => delta.battles ?? []).at(-1)!.forces!;
    return { ...game, deep, bob, lost: attacker.lost.length + defender.lost.length };
  }

  it('is a wreck in its outskirts, with when it was and who was there, once it is over', () => {
    const { world, lost, run, deltas, clock, deep, news, ada, bob } = fought();
    expect(lost).toBeGreaterThanOrEqual(6);
    const at = clock.now;
    run(BATTLE_OVER_MS - 5000);
    expect(world.snapshot().battlefields).toEqual([]);
    run(6000);
    const [field] = world.snapshot().battlefields;
    expect(field).toMatchObject({ system: middle, left: [{ system: middle, lost }] });
    const [wreck] = field!.left;
    expect([...wreck!.who].sort()).toEqual(['Ada', 'Bob']);
    expect(Math.abs(wreck!.at - at)).toBeLessThan(1000);
    expect(Math.hypot(wreck!.x, wreck!.y)).toBeGreaterThan(HAVEN_RADIUS);
    expect(deltas.flatMap((delta) => delta.battlefields ?? [])).toEqual([field]);
    expect(told(news, ada, /drifted together/) && told(news, bob, /drifted together/)).toBe(true);
    expect(deltas.flatMap((delta) => delta.chronicle ?? []).some(({ text }) => text.includes('drifted together'))).toBe(false);
    expect(deep.tolls.size).toBe(0);
  });

  it('is there to fight behind, in a system that somebody is watching', () => {
    const { world, ada, run, deep } = fought();
    world.view(ada, middle);
    run(500);
    const before = deep.fields.get(middle)!.places.length;
    expect(before).toBe(placesIn(middle).length);
    run(BATTLE_OVER_MS);
    const field = deep.fields.get(middle)!;
    expect(field.places.slice(before)).toMatchObject([{ kind: 'wreck', r: 15 }]);
  });

  it('is nothing after a smaller battle, or one that cost pilots next to nothing', () => {
    const small = fought(undefined, 2, 2);
    expect(small.lost).toBeLessThan(6);
    small.run(BATTLE_OVER_MS + 2000);
    expect(small.world.snapshot().battlefields).toEqual([]);
    for (const [pilots, raiders, left] of [[1, 12, 0], [2, 3, 0], [2, 4, 1]] as const) {
      const { world, run, ada, clock } = line();
      const deep = world as unknown as Deep;
      deep.tally(middle, [...Array.from({ length: pilots }, () => ({ of: { player: ada }, x: 120, y: 0 })), ...Array.from({ length: raiders }, () => ({ of: 'raiders', x: 130, y: 10 }))], clock.now);
      run(BATTLE_OVER_MS + 1000);
      expect(world.snapshot().battlefields.length).toBe(left);
      if (left) expect(world.snapshot().battlefields[0]!.left[0]!.who).toEqual(['Ada', 'raiders']);
    }
  });

  it('comes of one battle however long that goes on, near where it was', () => {
    const { world, run, ada, clock } = line();
    const deep = world as unknown as Deep;
    for (let i = 0; i < 6; i++) {
      deep.tally(middle, [{ of: { player: ada }, x: 150, y: -40 + i }], clock.now);
      run(BATTLE_OVER_MS - 5000);
      expect(world.snapshot().battlefields).toEqual([]);
    }
    run(6000);
    const [{ x, y, lost }] = world.snapshot().battlefields[0]!.left as [Battlefield['left'][number]];
    expect(lost).toBe(6);
    expect(Math.hypot(x - 150, y + 38)).toBeLessThan(80);
  });

  it('is talked of everywhere if it cost enough', () => {
    const { world, run, ada, clock, deltas } = line();
    (world as unknown as Deep).tally(middle, Array.from({ length: GREAT_BATTLE }, () => ({ of: { player: ada }, x: 150, y: 0 })), clock.now);
    run(BATTLE_OVER_MS + 1000);
    expect(deltas.flatMap((delta) => delta.chronicle ?? []).filter(({ text }) => text.startsWith('20 ships were lost') && text.includes('drifted together')).map(({ system }) => system)).toEqual([middle]);
  });

  it('is two to a system at most, the oldest going first', () => {
    const { world, run, ada, clock } = line();
    const deep = world as unknown as Deep;
    const costs = [6, 7, 8];
    for (const n of costs) {
      deep.tally(middle, Array.from({ length: n }, () => ({ of: { player: ada }, x: 150, y: 0 })), clock.now);
      run(BATTLE_OVER_MS + 1000);
    }
    const { left } = world.snapshot().battlefields[0]!;
    expect(left.map(({ lost }) => lost)).toEqual([7, 8]);
    expect(Math.hypot(left[0]!.x - left[1]!.x, left[0]!.y - left[1]!.y)).toBeGreaterThan(30);
  });

  it('does not give away where a pirate hides', () => {
    const { world, run, ada, clock } = line();
    const deep = world as unknown as Deep;
    deep.lairs.set(middle, 'somebody');
    deep.tally(middle, Array.from({ length: 9 }, () => ({ of: { player: ada }, x: 150, y: 0 })), clock.now);
    run(BATTLE_OVER_MS + 1000);
    expect(world.snapshot().battlefields).toEqual([]);
  });

  it('is swept up by the Tide with everything else, when that takes the system', () => {
    const game = coming();
    const deep = game.world as unknown as Deep;
    deep.setBattlefield(outpost, [{ system: outpost, x: 120, y: 0, heading: 0, at: 1, lost: 6, who: ['Ada'] }]);
    for (const strike of game.tide().strikes) if (strike.system === outpost) expect(strike.outcome).toBeNull();
    (game.world as unknown as { fall(strike: object, t: number): void }).fall({ system: outpost, at: game.clock.now, breakers: 3, outcome: null }, game.clock.now);
    expect(deep.battlefields.get(outpost)!.left).toEqual([]);
  });

  it.each([['memory', () => new MemoryStore()], ['a file', () => new SqliteStore(':memory:')]])('is kept across a restart, and gone in a new galaxy (%s)', (_, make) => {
    const store = make();
    const { world, run, clock } = fought(store);
    run(BATTLE_OVER_MS + 1000);
    const { battlefields } = world.snapshot();
    expect(battlefields).toHaveLength(1);
    world.rest();
    const later = new World(galaxy, store, () => clock.now + 1000, () => 0, 1, false, false, true);
    expect(later.snapshot().battlefields).toEqual(battlefields);
    store.turn({ galaxy: generateGalaxy(8, 200), past: null, story: null, accounts: [], chronicle: { id: 1, at: 1, kind: 'battle', text: 'It begins again.', system: null, who: null } } as unknown as Parameters<Store['turn']>[0]);
    expect(store.load().battlefields).toEqual([]);
  });
});
