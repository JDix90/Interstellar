import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AWAY_TIDE_MS, PLAY_RHYTHM, RENOWN_BY_TIER, RIPPLE_AFTER_MS, RIPPLE_CLEAR_MS, RIPPLE_GATHER_MS, RIPPLE_WARNING_MS, TIDE_GRACE_MS, TIDE_IDLE_MS, rhythmOf, type Tide, type TideRhythm } from '@galaxy/shared';
import { MemoryStore, SqliteStore, type Store } from '../src/store.ts';
import { World } from '../src/world.ts';
import { capital, detail, galaxy, line, middle, mineAt, near, outpost, told } from './line.ts';
import { coming } from './tided.ts';

const MINUTE = 60_000;

/** Ada's three systems, with a Tide that keeps time by play. Time is let pass in long steps, in which she does something or does not. */
function tidal(rhythm: TideRhythm | number = PLAY_RHYTHM, store: Store = new MemoryStore(), roll: () => number = () => 0) {
  const game = line(store, roll, false, false, rhythm);
  const { world, clock, ada } = game;
  const deep = world as unknown as { tide: Tide };
  const tide = () => world.snapshot().tide;
  const pass = (ms: number, playing: string | null = ada) => {
    for (let left = ms; left > 0; left -= 10_000) {
      clock.now += Math.min(left, 10_000);
      if (playing) world.stir(playing);
      world.tick();
    }
  };
  /** Nobody waits for a first ripple. */
  const known = () => (deep.tide.met = { [ada]: 0 });
  const left = () => tide().tremorAt - (tide().still ?? clock.now);
  return { ...game, deep, tide, pass, known, left };
}

describe('a Tide that keeps time by play', () => {
  it('comes after so much of it, and stands still while nobody does anything or nobody is there', () => {
    const { world, ada, tide, pass, known, left, clock } = tidal();
    known();
    expect(PLAY_RHYTHM.calm + PLAY_RHYTHM.warning).toBe(180 * MINUTE);
    pass(30 * MINUTE);
    const then = left();
    expect(then).toBeGreaterThan(PLAY_RHYTHM.calm - 31 * MINUTE);
    expect(tide().still).toBeUndefined();
    // She leaves the page open, and goes to bed.
    pass(8 * 60 * MINUTE, null);
    expect(tide().still).toBeDefined();
    expect(left()).toBeCloseTo(then - TIDE_IDLE_MS, -4);
    pass(MINUTE);
    expect(tide().still).toBeUndefined();
    expect(left()).toBeCloseTo(then - TIDE_IDLE_MS - MINUTE, -5);
    // Closing it stops the clock at once.
    const before = left();
    world.leave(ada);
    expect(tide().still).toBe(clock.now);
    pass(3 * 60 * MINUTE, null);
    expect(left()).toBe(before);
    expect(tide().origin).toBeNull();
    // Whoever comes starts it again, whoever they are.
    const bob = world.join(undefined, 'Bob').playerId;
    expect(tide().still).toBeUndefined();
    pass(before + 20_000, bob);
    expect(tide().origin).not.toBeNull();
    expect(tide().tremorAt).toBeLessThanOrEqual(clock.now);
  });

  it('strikes few enough places at once to fly between, and warns twenty minutes ahead', () => {
    const { inside, ada, give, tide, pass, known, left, clock } = tidal();
    known();
    give(ada, ...[...new Set(near(middle).flatMap((id) => [id, ...near(id)]))].filter((id) => ![capital, middle, outpost].includes(id)).slice(0, 15));
    expect([...inside.holdings.values()].filter((owner) => owner === ada).length).toBeGreaterThan(12);
    pass(left() + 10_000);
    const strikes = tide().strikes;
    expect(strikes).toHaveLength(PLAY_RHYTHM.most!);
    expect(tide().byPlay).toBe(true);
    expect(tide().startAt - clock.now).toBeGreaterThan(PLAY_RHYTHM.warning - 20_000);
    for (const strike of strikes) expect(strike.landsAt - strike.gathersAt).toBe(PLAY_RHYTHM.gather);
  });

  it('waits with its breakers for somebody who has gone, and gives them a moment when they are back', () => {
    const { world, inside, ada, tide, pass, known, left, clock } = tidal();
    known();
    pass(left() + PLAY_RHYTHM.warning + 10_000);
    const strike = tide().strikes[0]!;
    expect(strike.breakers).toBeGreaterThan(0);
    pass(PLAY_RHYTHM.gather - 30_000);
    world.leave(ada);
    pass(24 * 60 * MINUTE, null);
    expect(inside.holdings.get(strike.system)).toBe(ada);
    expect(tide().strikes[0]!.outcome).toBeNull();
    const { token } = world.join(undefined, 'Cy');
    expect(token).toBeTruthy();
    expect(tide().strikes[0]!.landsAt - clock.now).toBe(TIDE_GRACE_MS);
  });

  it('leaves alone, for a day, whoever is not there and has had one', () => {
    const { world, inside, ada, give, deep, tide, pass, left, clock } = tidal();
    const bob = world.join(undefined, 'Bob').playerId;
    give(bob, ...near(outpost).filter((id) => id !== middle).slice(0, 2));
    deep.tide.met = { [ada]: clock.now, [bob]: 0 };
    world.leave(ada);
    pass(left() + 10_000, bob);
    expect(tide().origin).not.toBeNull();
    for (const { system } of tide().strikes) expect(inside.holdings.get(system)).toBe(bob);
    // The day is up, and she still is not there.
    pass(PLAY_RHYTHM.warning + PLAY_RHYTHM.spread + PLAY_RHYTHM.gather + 2 * MINUTE, bob);
    expect(tide()).toMatchObject({ n: 2, origin: null });
    clock.now += AWAY_TIDE_MS;
    world.stir(bob);
    pass(left() + 10_000, bob);
    expect(tide().strikes.map(({ system }) => inside.holdings.get(system))).toContain(ada);
  });

  it('comes for those who are playing, before anybody the computer plays', () => {
    let next = 0;
    const { world, inside, ada, tide, pass, known, left } = tidal(PLAY_RHYTHM, new MemoryStore(), () => (next = (next + 0.37) % 1));
    known();
    for (let i = 0; i < 4; i++) world.addBot('settler');
    pass(left() + 10_000);
    expect(tide().strikes.map(({ system }) => inside.holdings.get(system))).toContain(ada);
  });

  it('comes no later than it would now, in a save from when it came less often', () => {
    const folder = mkdtempSync(join(tmpdir(), 'tide-'));
    try {
      const store = new SqliteStore(join(folder, 'atlas.db'));
      const { clock, tide, left, ada } = tidal(360, store);
      expect(left()).toBeGreaterThan(20 * 60 * MINUTE);
      const again = new World(galaxy, store, () => clock.now, () => 0, 1, PLAY_RHYTHM, false, true);
      const now = again.snapshot().tide;
      expect(now).toMatchObject({ n: tide().n, still: clock.now, tremorAt: clock.now + PLAY_RHYTHM.calm, startAt: clock.now + PLAY_RHYTHM.calm + PLAY_RHYTHM.warning, byPlay: true });
      // One already on its way is hurried along too, and nothing of it is private to the server.
      expect(Object.keys(now)).not.toContain('met');
      again.join(undefined, 'Bob');
      const deep = again as unknown as { tide: Tide };
      Object.assign(deep.tide, { origin: middle, tremorAt: clock.now, startAt: clock.now + 9 * 60 * MINUTE, strikes: [{ system: middle, gathersAt: clock.now + 9 * 60 * MINUTE, landsAt: clock.now + 13 * 60 * MINUTE, breakers: null, outcome: null }] });
      again.leave(ada);
      store.saveTide(deep.tide);
      const later = new World(galaxy, store, () => clock.now, () => 0, 1, PLAY_RHYTHM, false, true).snapshot().tide;
      expect(later.startAt - clock.now).toBe(PLAY_RHYTHM.warning);
      expect(later.strikes[0]!.gathersAt).toBe(later.startAt);
      store.close();
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });

  it('can be set to go by the clock and back, wherever it has got to', () => {
    const { world, tide, pass, known, left, ada } = tidal();
    known();
    pass(80 * MINUTE);
    world.tuneTide(rhythmOf(360), 1);
    expect(tide().byPlay).toBeUndefined();
    expect(left()).toBeGreaterThan(11 * 60 * MINUTE);
    world.leave(ada);
    expect(tide().still).toBeUndefined();
    world.tuneTide(PLAY_RHYTHM, 1);
    expect(tide().still).toBeDefined();
    expect(left() / MINUTE).toBeCloseTo(80, 0);
    world.tuneTide(null, 1);
    expect(tide()).toMatchObject({ tremorAt: Number.MAX_SAFE_INTEGER });
    expect(tide().still).toBeUndefined();
  });
});

describe('the first ripple', () => {
  const soon = RIPPLE_AFTER_MS + 2 * MINUTE;

  it('is one breaker, for somebody who holds a second system, and is beaten by one ship', () => {
    const { ada, inside, place, tide, pass, me, news, clock } = tidal();
    for (const system of [outpost]) place(ada, system);
    pass(soon);
    const [ripple] = tide().strikes;
    expect(ripple).toMatchObject({ breakers: null, outcome: null });
    expect(ripple!.from).toBeTruthy();
    expect(ripple!.system).not.toBe(capital);
    expect(ripple!.gathersAt - clock.now).toBeGreaterThanOrEqual(RIPPLE_WARNING_MS - 2 * MINUTE);
    // The Tide itself is as far off as it was.
    expect(tide().origin).toBeNull();
    place(ada, ripple!.system);
    pass(ripple!.gathersAt - clock.now + 20_000);
    expect(tide().strikes[0]).toMatchObject({ breakers: 1 });
    pass(RIPPLE_GATHER_MS + 10_000);
    expect(tide().strikes[0]).toMatchObject({ outcome: 'held' });
    expect(inside.holdings.get(ripple!.system)).toBe(ada);
    expect(me().renown).toBe(RENOWN_BY_TIER[galaxy.systems.find(({ id }) => id === ripple!.system)!.tier]);
    // It is no part of the Tide, and wins nobody one.
    expect(me().tideRenown).toBe(0);
    expect(tide()).toMatchObject({ n: 1, origin: null, last: null });
    expect(told(news, ada, /Nothing stopped it/)).toBe(false);
    // There is only ever the one.
    pass(60 * MINUTE);
    expect(tide().strikes).toHaveLength(1);
  });

  it('takes one thing that was built where nothing stops it, and not the system', () => {
    const { ada, inside, world, tide, pass, news, clock } = tidal();
    // It is the nearest to her capital that is struck.
    const built = (kind: 'city' | 'mine', body: number) => ({ body, kind, level: 1, doneAt: null, hurt: false, mendsAt: null });
    inside.changeWorks(middle, { works: [built('city', detail(middle).bodies.findIndex((body) => body.main)), built('mine', mineAt(middle))] }, clock.now);
    const works = () => world.snapshot().works.find(({ system }) => system === middle)!.works.filter(({ level }) => level > 0).map(({ kind }) => kind);
    const strikes = () => tide().strikes;
    expect(works()).toContain('mine');
    pass(soon);
    expect(strikes()).toMatchObject([{ system: middle, outcome: null }]);
    pass(RIPPLE_WARNING_MS + RIPPLE_GATHER_MS);
    expect(strikes()[0]).toMatchObject({ outcome: 'fell' });
    expect(inside.holdings.get(middle)).toBe(ada);
    expect(works()).toEqual(['city']);
    expect(told(news, ada, /^Nothing stopped it at .+ took your mine apart/)).toBe(true);
    expect(world.snapshot().wild).toEqual([]);
  });

  it('keeps clear of a whole Tide, and is not for those who know one', () => {
    const { tide, pass, deep, clock } = tidal();
    deep.tide.tremorAt = clock.now + RIPPLE_AFTER_MS + RIPPLE_CLEAR_MS - MINUTE;
    deep.tide.startAt = deep.tide.tremorAt + PLAY_RHYTHM.warning;
    pass(RIPPLE_AFTER_MS + RIPPLE_CLEAR_MS - 3 * MINUTE);
    expect(tide().strikes).toEqual([]);
    pass(3 * MINUTE);
    expect(tide().origin).not.toBeNull();
    expect(tide().strikes.every(({ from }) => from === undefined)).toBe(true);
    // Having had that, she needs no other.
    pass(PLAY_RHYTHM.warning + PLAY_RHYTHM.spread + PLAY_RHYTHM.gather + 40 * MINUTE);
    expect(tide()).toMatchObject({ n: 2, strikes: [] });
    // Nor does anybody who has come a long way by themselves.
    const other = tidal();
    delete other.deep.tide.ripples;
    other.give(other.ada, ...[...near(middle), ...near(outpost), ...near(capital)].filter((id) => ![capital, middle, outpost].includes(id)).slice(0, 3));
    other.pass(soon + RIPPLE_WARNING_MS);
    expect(other.tide().strikes).toEqual([]);
  });
});

describe('a system the Tide takes from somebody', () => {
  it('no longer pays others who were friends of its people', () => {
    const { world, inside, deep, tide, to, ada } = coming();
    const bob = world.join(undefined, 'Bob').playerId;
    const { system, landsAt } = tide().strikes[0]!;
    expect(inside.holdings.get(system)).toBe(ada);
    // Whoever lives there trades.
    const game = world as unknown as { peoples: Map<string, object>; peopleAt(at: string): object | null; earningsOf(player: string): number };
    deep.setTrust(bob, system, 10, 0);
    game.peoples.set(system, { craft: 'traders', temper: 0, trust: 0 });
    for (const other of [capital, middle, outpost]) if (other !== system) deep.setTrust(bob, other, 0, 0);
    to(landsAt + 5000);
    expect(tide().strikes.find((strike) => strike.system === system)?.outcome ?? 'fell').toBe('fell');
    expect(inside.holdings.has(system)).toBe(false);
    expect(game.peopleAt(system)).toBeNull();
    expect(world.snapshot().players.find(({ id }) => id === bob)!.income).toBeCloseTo(game.earningsOf(bob), 9);
  });
});
