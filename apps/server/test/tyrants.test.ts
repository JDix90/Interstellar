// Governors who rule by fear, and the resistance to them: see governors.ts and unrest.ts in packages/shared.
import { describe, expect, it } from 'vitest';
import {
  ALLY_TRUST, CRUEL_GROWS, CRUEL_TRUST, GOVERNOR_GONE, POSTING_MS, PRESS_TURNS, RESISTANCE_BROKEN, RESISTANCE_FROM, RESISTANCE_WARNING_MS, RISING_MS, START_LOYALTY, UNREST_EASES, UNREST_EVERY_MS, UNREST_GROWS, UNREST_TAKEN, WORK_CALMS,
  courtTurn, friendsOf, helpersFor, isCruel, tyrantAt, usesOf, type CruelStrength, type Governor, type Player, type Unrest, type Works,
} from '@galaxy/shared';
import { MemoryStore, SqliteStore, type SavedUnrest, type Store } from '../src/store.ts';
import { World } from '../src/world.ts';
import { capital, detail, galaxy, graph, line, middle, near, outpost, told } from './line.ts';

interface Peek {
  governors: Map<string, Governor>;
  unrest: Map<string, SavedUnrest>;
  works: Map<string, Works>;
  output: Map<string, { ore: number; food: number }>;
  piles: Map<string, { output: { ore: number } }>;
  income: Map<string, number>;
  trust: Map<string, Map<string, number>>;
  unrestDue: number;
  setTrust(player: string, system: string, trust: number, t: number): void;
  calm(system: string, by: number): void;
  changeUnrest(unrest: SavedUnrest): void;
  upkeepOf(owner: string): { food: number };
  stance(player: string, system: string): string;
}
const main = (id: string) => detail(id).bodies.findIndex((body) => body.main);

/** Ada's line, with a cruel governor at the far end of it, where there is a city and a mine of level 3. Its people have been restless since it was taken, if `taken`. */
function ruled(strength: CruelStrength | null, { store = new MemoryStore(), taken = false, roll = () => 0.99 }: { store?: Store; taken?: boolean; roll?: () => number } = {}) {
  const game = line(store, roll, false, true);
  const { inside, world, clock, ada } = game;
  const peek = inside as unknown as Peek;
  Object.assign(inside.accounts.get(ada)!, { credits: 3000, stock: { ore: 900, fuel: 900, food: 900 } });
  inside.accounts.get(ada)!.troubles.sackDue = Infinity;
  const rest = (level: number, more: Partial<SavedUnrest> = {}) => peek.changeUnrest({ system: outpost, level, risesAt: null, worlds: null, hands: 0, up: 0, foughtAt: null, ...more });
  if (taken) rest(UNREST_TAKEN);
  const id = 'g_1';
  if (strength) peek.governors.set(id, { id, name: 'Ilse Varga', owner: ada, at: outpost, strength, creed: 'strength', loyalty: START_LOYALTY, captor: null, dilemma: null, leavesAt: null, startsAt: 0 });
  if (strength) store.saveGovernor(peek.governors.get(id)!);
  /** Lets so many reckonings of unrest pass. */
  const turns = (n: number) => {
    for (let i = 0; i < n; i++) {
      clock.now = Math.max(peek.unrestDue, clock.now);
      world.tick();
    }
  };
  world.tick();
  turns(1);
  const level = () => peek.unrest.get(outpost)?.level;
  const shown = (): Unrest | undefined => world.snapshot().unrest.find((one) => one.system === outpost);
  /** What is written in her log. */
  const wrote = (text: RegExp) => world.logFor(ada).log.some((entry) => text.test(entry.text));
  const holder = () => world.snapshot().holdings.find((one) => one.system === outpost)?.owner;
  const raid = (id = ada) => world.snapshot().players.find((p: Player) => p.id === id)!.raid;
  const helpers = friendsOf(graph, outpost).filter((friend) => peek.stance(ada, friend) !== 'ally' && world.snapshot().holdings.every((one) => one.system !== friend));
  return { ...game, peek, id, rest, turns, level, shown, holder, raid, helpers, wrote };
}

describe('who offers to rule by fear', () => {
  it('is one more for each system and turn, the same on both sides, and an enforcer only where people are restless', () => {
    const all = Array.from({ length: 200 }, (_, turn) => [tyrantAt(7, 'p1', outpost, turn, false), tyrantAt(7, 'p1', outpost, turn, true)]).flat();
    expect(all.every(({ strength, creed }) => isCruel(strength) && creed !== 'people')).toBe(true);
    const calm = all.filter((_, i) => i % 2 === 0).map(({ strength }) => strength);
    const restless = all.filter((_, i) => i % 2 === 1).map(({ strength }) => strength);
    expect(new Set(calm)).toEqual(new Set(['taskmaster', 'pressganger']));
    expect(new Set(restless)).toEqual(new Set(['taskmaster', 'pressganger', 'enforcer']));
    expect(tyrantAt(7, 'p1', outpost, 3, true)).toEqual(tyrantAt(7, 'p1', outpost, 3, true));
  });

  it('can be appointed anywhere but at a capital, and free peoples nearby think less of it', () => {
    const { world, ada, clock, peek, inside, news } = ruled(null);
    const offer = (at: string) => tyrantAt(galaxy.seed, ada, at, courtTurn(clock.now, 1), false);
    inside.changeWorks(capital, { works: [{ body: main(capital), kind: 'city', level: 1, doneAt: null, hurt: false, mendsAt: null }] }, clock.now);
    expect(world.appoint(ada, capital, offer(capital).name)).toMatchObject({ ok: false, code: 'no-governor', message: 'Your capital would never stand for them.' });
    const [friend, stranger, foe] = [...new Set([...near(outpost), ...near(outpost).flatMap(near)])].filter((id) => ![capital, middle, outpost].includes(id));
    peek.setTrust(ada, friend!, ALLY_TRUST + 2, clock.now);
    peek.setTrust(ada, stranger!, 3, clock.now);
    peek.setTrust(ada, foe!, -4, clock.now);
    expect(world.appoint(ada, outpost, offer(outpost).name)).toEqual({ ok: true });
    const trust = peek.trust.get(ada)!;
    expect([friend, stranger, foe].map((id) => trust.get(id!))).toEqual([ALLY_TRUST, 0, -4]);
    expect([...trust.values()].every((one) => one >= -12)).toBe(true);
    expect(CRUEL_TRUST).toBeGreaterThan(3);
    expect(told(news, ada, /trust you a little less/)).toBe(true);
    const { id } = world.snapshot().governors.find((one) => one.at === outpost)!;
    expect(world.post(ada, id, capital)).toMatchObject({ ok: false, code: 'no-governor' });
    // And if the capital moves to them, they go.
    expect(world.setCapital(ada, outpost)).toEqual({ ok: true });
    expect(world.snapshot().governors.find((one) => one.id === id)!.at).toBeNull();
  });
});

describe('a taskmaster', () => {
  it('gets twice as much out of a system, whose cities eat twice as much, but only while their pilot is there', () => {
    const plain = ruled(null);
    const { peek, world, ada } = ruled('taskmaster');
    const ore = (one: Peek) => one.piles.get(outpost)!.output.ore;
    const eaten = (one: Peek, player: string) => one.upkeepOf(player).food * 60;
    expect(ore(peek)).toBeCloseTo(2 * ore(plain.peek), 6);
    expect(eaten(peek, ada) - eaten(plain.peek, plain.ada)).toBeCloseTo(usesOf('city', 3).food!, 6);
    world.leave(ada);
    plain.world.leave(plain.ada);
    expect(ore(peek)).toBeCloseTo(ore(plain.peek), 6);
  });

  it('makes a calm system hate its holder, and a restless one more so, whatever is built', () => {
    const calm = ruled('taskmaster');
    calm.turns(3);
    expect(calm.level()).toBe(4 * CRUEL_GROWS);
    expect(calm.shown()).toMatchObject({ level: 4 * CRUEL_GROWS, eases: true });
    // Building calms them only half as much, and never for good.
    calm.rest(10, { eases: true });
    const { works } = calm.peek.works.get(outpost)!;
    const build = () => calm.inside.changeWorks(outpost, { works: works.map((work) => (work.kind === 'mine' ? { ...work, level: 1, doneAt: calm.clock.now + 5 } : work)) }, calm.clock.now);
    build();
    calm.clock.now += 5;
    calm.world.tick();
    expect(calm.level()).toBe(0);
    calm.rest(40, { eases: true });
    build();
    calm.clock.now += 5;
    calm.world.tick();
    expect(calm.level()).toBe(40 - WORK_CALMS / 2);

    const taken = ruled('taskmaster', { taken: true });
    expect(taken.level()).toBe(UNREST_TAKEN + CRUEL_GROWS + UNREST_GROWS);
  });

  it('leaves people who calm down by themselves, unless they were taken by force', () => {
    const { world, ada, id, rest, turns, level, peek, news } = ruled('taskmaster');
    rest(50, { eases: true });
    expect(world.govern(ada, id, 'dismiss')).toEqual({ ok: true });
    expect(level()).toBe(50 - GOVERNOR_GONE);
    turns(1);
    expect(level()).toBe(50 - GOVERNOR_GONE - UNREST_EASES);
    turns(5);
    expect(peek.unrest.has(outpost)).toBe(false);
    expect(told(news, ada, /have settled down/)).toBe(true);

    const taken = ruled('taskmaster', { taken: true });
    taken.world.govern(taken.ada, taken.id, 'dismiss');
    const before = taken.level()!;
    taken.turns(1);
    expect(taken.level()).toBe(before + UNREST_GROWS);
  });

  it('is of use somewhere else only once they are there, and is hated there only from then', () => {
    const { world, ada, id, peek, inside, clock, level } = ruled('taskmaster');
    inside.changeWorks(middle, { works: [{ body: main(middle), kind: 'city', level: 1, doneAt: null, hurt: false, mendsAt: null }] }, clock.now);
    const ore = peek.piles.get(outpost)!.output.ore;
    expect(world.post(ada, id, middle)).toEqual({ ok: true });
    expect(peek.piles.get(outpost)!.output.ore).toBeCloseTo(ore / 2, 6);
    expect(level()).toBeUndefined();
    clock.now += POSTING_MS - UNREST_EVERY_MS / 2;
    world.tick();
    expect(peek.unrest.has(middle)).toBe(false);
    clock.now += UNREST_EVERY_MS;
    world.tick();
    expect(peek.unrest.get(middle)).toMatchObject({ level: CRUEL_GROWS, eases: true });
  });
});

describe('a press-ganger', () => {
  it('brings a Cutter every so often while the fleet has room, and stops cities growing', () => {
    const { world, ada, turns, ships, peek, id, credits, news } = ruled('pressganger');
    const before = ships(ada).length;
    expect(world.raise(ada, outpost, main(outpost), 'city')).toMatchObject({ ok: false, message: expect.stringContaining('No city can grow there while Ilse Varga') });
    turns(PRESS_TURNS - 1);
    expect(ships(ada).length).toBe(before + 1);
    expect(ships(ada).filter((ship) => ship.at === outpost)).toHaveLength(1);
    expect(told(news, ada, /Ilse Varga has pressed another crew into service/)).toBe(true);
    expect(peek.governors.get(id)!.pressed).toBe(0);
    expect(credits()).toBeGreaterThan(2500);
    // With no room they wait, and come as soon as there is some.
    (peek as unknown as { fleetLimitOf: () => number }).fleetLimitOf = () => 0;
    peek.unrest.delete(outpost);
    turns(PRESS_TURNS + 2);
    expect(ships(ada).length).toBe(before + 1);
    delete (peek as unknown as { fleetLimitOf?: () => number }).fleetLimitOf;
    peek.unrest.delete(outpost);
    turns(1);
    expect(ships(ada).length).toBe(before + 2);
  });

  it('brings nobody, and costs nothing, while their pilot is away', () => {
    const plain = ruled(null);
    const { world, ada, turns, ships, peek, level } = ruled('pressganger');
    expect(peek.income.get(ada)!).toBeLessThan(plain.peek.income.get(plain.ada)!);
    const [had, was] = [ships(ada).length, level()];
    world.leave(ada);
    plain.world.leave(plain.ada);
    expect(peek.income.get(ada)!).toBeCloseTo(plain.peek.income.get(plain.ada)!, 6);
    turns(3 * PRESS_TURNS);
    expect([ships(ada).length, level()]).toEqual([had, was]);
  });
});

describe('an enforcer', () => {
  it('keeps a restless system from rising, and shows only a hint of how angry it is', () => {
    const { turns, level, shown, holder, ada } = ruled('enforcer', { taken: true, roll: () => 0 });
    expect(shown()).toEqual({ system: outpost, level: 0, risesAt: null, worlds: null, hushed: 1 });
    turns(12);
    expect(level()).toBe(100);
    expect(shown()).toMatchObject({ level: 0, hushed: 2 });
    expect(holder()).toBe(ada);
  });

  it('stops a rising that is about to happen', () => {
    const { world, ada, rest, clock, holder, peek } = ruled(null, { taken: true });
    rest(40, { risesAt: clock.now + 20_000 });
    const offers = [0, -1].map((back) => tyrantAt(galaxy.seed, ada, outpost, courtTurn(clock.now, 1) + back, true));
    const who = offers.find(({ strength }) => strength === 'enforcer');
    if (who) expect(world.appoint(ada, outpost, who.name)).toEqual({ ok: true });
    else peek.governors.set('g_2', { id: 'g_2', name: 'Bo', owner: ada, at: outpost, strength: 'enforcer', creed: 'strength', loyalty: 50, captor: null, dilemma: null, leavesAt: null, startsAt: 0 });
    clock.now += 30_000;
    world.tick();
    world.tick();
    expect([holder(), peek.unrest.get(outpost)!.risesAt]).toEqual([ada, null]);
  });

  it('leaves what they held down to come out at once', () => {
    const { world, ada, id, turns, raid, news, level, wrote } = ruled('enforcer', { taken: true });
    turns(4);
    expect(level()).toBeGreaterThan(RESISTANCE_FROM);
    expect(raid()).toBeUndefined();
    world.govern(ada, id, 'dismiss');
    expect(raid()).toMatchObject({ system: outpost, rebels: true });
    expect(wrote(/A resistance has formed .+ Fight them, or lose the system\./)).toBe(true);
    // Nobody is left to dismiss, but something being finished can still win them over.
    (world as unknown as Peek).calm(outpost, 60);
    world.tick();
    expect(raid()).toBeFalsy();
    expect(told(news, ada, /has lost heart\. The ships that were coming to help have turned back\./)).toBe(true);
  });
});

describe('a resistance', () => {
  /** Ada's outpost, driven until its people have had enough. */
  function risen(more: Parameters<typeof ruled>[1] = {}) {
    const game = ruled('taskmaster', more);
    game.rest(RESISTANCE_FROM, { eases: true });
    game.turns(1);
    return game;
  }

  it('has free neighbours send ships, which are seen coming', () => {
    const { raid, helpers, clock, wrote, shown } = risen();
    expect(helpers.length).toBeGreaterThan(0);
    expect(raid()).toMatchObject({ system: outpost, from: helpers[0], rebels: true, target: expect.stringContaining('city'), left: helpersFor(helpers.length, 0, 0) });
    expect(raid()!.comesAt - clock.now).toBe(RESISTANCE_WARNING_MS);
    expect(wrote(/A resistance has formed at .+ ships are coming to help it from .+ Dismiss Ilse Varga before they get there and they turn back, or fight them\./)).toBe(true);
    expect(shown()!.level).toBeGreaterThanOrEqual(RESISTANCE_FROM);
  });

  it('gives up if the governor is gone before they get there', () => {
    const { world, ada, id, raid, holder, clock, run, news } = risen();
    world.govern(ada, id, 'dismiss');
    expect(raid()).toBeFalsy();
    expect(told(news, ada, /are rid of their governor\. The ships that were coming to help have turned back\./)).toBe(true);
    clock.now += RESISTANCE_WARNING_MS;
    run(500);
    expect(holder()).toBe(ada);
  });

  it('is broken for a time if they are beaten, for no reward, and is larger the next time', () => {
    const { place, ada, raid, clock, world, level, credits, news, holder, turns, rest, helpers, inside, peek } = risen();
    for (let i = 0; i < 12; i++) place(ada, outpost, 'lance');
    inside.reprice(ada, clock.now);
    const tally = () => world.snapshot().players.find((p) => p.id === ada)!.tally ?? {};
    const [had, was] = [credits(), level()!];
    clock.now = raid()!.comesAt;
    world.tick();
    expect(raid()).toMatchObject({ here: true });
    expect(world.oddsAt(ada, outpost)).toMatchObject({ wins: true });
    expect(world.autofight(ada, outpost)).toEqual({ ok: true });
    expect(raid()).toBeFalsy();
    expect(level()).toBe(was - RESISTANCE_BROKEN);
    expect(holder()).toBe(ada);
    // Nobody is paid for it: what has come in is only what comes in anyway.
    expect(credits() - had).toBeLessThan((peek.income.get(ada)! * RESISTANCE_WARNING_MS) / 1000 + 5);
    expect([tally().raider, tally().saved]).toEqual([undefined, undefined]);
    expect(told(news, ada, /The resistance at .+ is broken\. While they are ruled like this, there will be another\./)).toBe(true);
    rest(RESISTANCE_FROM, { eases: true, beaten: peek.unrest.get(outpost)!.beaten! });
    turns(1);
    expect(raid()!.left).toBe(helpersFor(helpers.length, 0, 1));
  });

  it('takes the system from whoever does not stop them, and those who came stay to fight for it', () => {
    const { raid, clock, world, holder, run, news, ada, peek } = risen();
    const { left } = raid()!;
    clock.now = raid()!.until + 1;
    world.tick();
    run(500);
    expect(holder()).toBeUndefined();
    expect(raid()).toBeFalsy();
    const unrest = peek.unrest.get(outpost)!;
    expect(unrest.worlds).not.toBeNull();
    expect(unrest.hands + unrest.up).toBeGreaterThanOrEqual(left + 2);
    expect(told(news, ada, /risen against you\. Besiege/)).toBe(true);
    // The governor gets away.
    expect(world.snapshot().governors[0]).toMatchObject({ at: null, owner: ada });
  });

  it('is fought in the system itself, where the city falling to them is the end of it', () => {
    const { raid, clock, world, holder, run, until, ada, place } = risen();
    const scout = place(ada, outpost, 'cutter');
    clock.now = raid()!.comesAt;
    world.tick();
    world.view(ada, outpost);
    world.steer(ada, outpost, -200, -200, [scout]);
    run(500);
    until(() => holder() === undefined, 200_000);
    expect(raid()).toBeFalsy();
  });

  it('turns back if the holder leaves before they are there, and forms again once they are back', () => {
    const { world, ada, raid, holder, clock, turns } = risen();
    world.leave(ada);
    world.tick();
    expect(raid()).toBeFalsy();
    clock.now += 10 * RESISTANCE_WARNING_MS;
    world.tick();
    expect(holder()).toBe(ada);
    (world as unknown as { connections: Map<string, number> }).connections.set(ada, 1);
    turns(2);
    expect(raid()?.rebels).toBe(true);
  });

  it('is an ordinary rising where nobody would help, stopped by dismissing the governor', () => {
    const allied = (dismiss: boolean) => {
      const game = ruled('taskmaster');
      for (const friend of friendsOf(graph, outpost)) game.peek.setTrust(game.ada, friend, ALLY_TRUST, game.clock.now);
      game.rest(RESISTANCE_FROM, { eases: true });
      game.turns(1);
      expect(game.raid()).toBeFalsy();
      expect(game.shown()!.risesAt! - game.clock.now).toBe(RISING_MS);
      expect(told(game.news, game.ada, /is about to rise against you\. Dismiss Ilse Varga to stop it\./)).toBe(true);
      if (dismiss) game.world.govern(game.ada, game.id, 'dismiss');
      game.clock.now += RISING_MS;
      game.world.tick();
      return game.holder();
    };
    expect(allied(true)).toMatch(/^p/);
    expect(allied(false)).toBeUndefined();
  });

  it('is all still so after a restart', () => {
    const store = new SqliteStore(':memory:');
    const { world, raid, shown, clock, ada, id } = risen({ store });
    const before = [raid()!.rebels, raid()!.left, shown()];
    world.rest();
    const later = new World(galaxy, store, () => clock.now, () => 0.9, 1, false, false, true, false, true);
    expect([later.snapshot().players.find((p) => p.id === ada)!.raid!.rebels, later.snapshot().players.find((p) => p.id === ada)!.raid!.left, later.snapshot().unrest.find((one) => one.system === outpost)]).toEqual(before);
    expect(later.snapshot().governors.find((one) => one.id === id)).toMatchObject({ strength: 'taskmaster', at: outpost });
    store.close();
  });
});
