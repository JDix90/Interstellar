import { describe, expect, it } from 'vitest';
import { FIELD_STEP_MS, HUNGER_MS, HUNGER_TRUST, MOST_QUIET, QUIET_MS, RAID_WARNING_MS, SEND_PRICE, outskirtsOf, quietPrice, raidersIn, starvers, type Deal } from '@galaxy/shared';
import { MemoryStore, SqliteStore, type Store } from '../src/store.ts';
import { World } from '../src/world.ts';
import { capital, galaxy, graph, line, middle, near, outpost, told } from './line.ts';

/** What these tests look at that nobody else can see. */
interface Deep {
  densBy(system: string): string[];
  denAt(system: string): number | null;
  raidersAt(system: string): number;
  peopleAt(system: string): unknown;
  wardensAt(system: string): number;
  stance(player: string, system: string): string;
  trustOf(player: string, system: string, people: unknown): number;
  outskirts: Map<string, { rescuer: string | null }>;
  fields: Map<string, { atPeace(owner: string): boolean; pursue(owner: string, id: string, ids?: readonly string[], charted?: boolean): boolean }>;
}

const hasDen = (id: string) => outskirtsOf(galaxy.seed, id).sites.some((site) => site.kind === 'den');

describe('Dealing with raiders', () => {
  /** Ada's line, with raids on it, and somebody with ships at a den next to it. */
  function besides(store: Store = new MemoryStore()) {
    const game = line(store, () => 0, false, true);
    const { world, inside, ada } = game;
    const deep = world as unknown as Deep;
    // The mine at the far end is something for them to go for.
    const den = [outpost, middle, capital].flatMap((system) => deep.densBy(system)).find((id) => !inside.holdings.has(id) && deep.wardensAt(id) > 0)!;
    const deals: Record<string, Deal[]> = {};
    world.onDeals = (to, list) => (deals[to] = list);
    const rich = (id: string, credits = 5000) => {
      inside.accounts.get(id)!.credits = credits;
      inside.reprice(id, game.clock.now);
    };
    rich(ada);
    return { ...game, deep, den, deals, rich };
  }

  it('asks more the more somebody holds, and each time, up to a point', () => {
    expect(quietPrice(1, 0)).toBe(140);
    expect(quietPrice(5, 0)).toBeGreaterThan(quietPrice(2, 0));
    expect(quietPrice(2, 1)).toBeGreaterThan(quietPrice(2, 0) * 1.4);
    expect(quietPrice(30, 20)).toBe(MOST_QUIET);
  });

  it('is for whoever has a ship there, and the credits, and only once at a time', () => {
    const { world, ada, den, place, rich, credits, deals, clock, run } = besides();
    expect(world.payOff(ada, den)).toMatchObject({ ok: false, code: 'no-ships' });
    place(ada, den);
    rich(ada, 10);
    expect(world.payOff(ada, den)).toMatchObject({ ok: false, code: 'too-poor' });
    rich(ada);
    const had = credits();
    expect(world.payOff(ada, den)).toEqual({ ok: true });
    expect(had - credits()).toBeCloseTo(quietPrice(3, 0), 0);
    expect(deals[ada]).toEqual([{ system: den, until: clock.now + QUIET_MS, times: 1 }]);
    run(400);
    expect(world.payOff(ada, den)).toMatchObject({ ok: false, code: 'not-welcome' });
    const none = graph.ids.find((id) => !hasDen(id))!;
    place(ada, none);
    expect(world.payOff(ada, none)).toMatchObject({ ok: false, code: 'no-enemy' });
  });

  it('keeps those raiders off what the payer has, and off their ships there, until the time is up', () => {
    const { world, inside, deep, ada, den, place, run, clock, me, news, deals } = besides();
    place(ada, den);
    run(400);
    expect(deep.fields.get(den)!.atPeace(ada)).toBe(false);
    expect(world.payOff(ada, den)).toEqual({ ok: true });
    run(400);
    expect(deep.fields.get(den)!.atPeace(ada)).toBe(true);
    // Every one of their dens has been paid, so that whichever a raid would come from, it does not.
    for (const other of new Set([capital, middle, outpost].flatMap((system) => deep.densBy(system)))) {
      if (other === den) continue;
      place(ada, other);
      world.payOff(ada, other);
    }
    const unpaid = [capital, middle, outpost].flatMap((system) => deep.densBy(system)).filter((id) => !deals[ada]!.some(({ system }) => system === id));
    expect(unpaid).toEqual([]);
    for (let i = 0; i < 5; i++) {
      inside.accounts.get(ada)!.troubles.sackDue = clock.now;
      run(400);
      expect(me().raid).toBeFalsy();
    }
    expect(told(news, ada, /^Raiders from .+ have let .+ be, as agreed\.$/)).toBe(true);
    clock.now += QUIET_MS;
    run(400);
    expect(told(news, ada, /want paying again/)).toBe(true);
    expect(deals[ada]!.every(({ until, times }) => until === 0 && times === 1)).toBe(true);
    expect(deep.fields.get(den)!.atPeace(ada)).toBe(false);
  });

  it('calls back raiders who are on their way', () => {
    const { world, inside, ada, place, run, until, clock, me, news } = besides();
    until(() => {
      if (!me().raid && inside.accounts.get(ada)!.troubles.sackDue > clock.now + 1000) inside.accounts.get(ada)!.troubles.sackDue = clock.now;
      return !!me().raid;
    }, 60_000);
    const { from } = me().raid!;
    place(ada, from);
    expect(world.payOff(ada, from)).toEqual({ ok: true });
    run(400);
    expect(me().raid).toBeFalsy();
    expect(told(news, ada, /have turned back/)).toBe(true);
  });

  it('is over as soon as the payer goes for them', () => {
    const { world, deep, ada, den, place, run, news, deals } = besides();
    place(ada, den);
    run(400);
    world.payOff(ada, den);
    run(400);
    const site = outskirtsOf(galaxy.seed, den).sites.find(({ kind }) => kind === 'den')!;
    expect(deep.fields.get(den)!.pursue(ada, `d${site.id}`, undefined, true)).toBe(true);
    run(400);
    expect(told(news, ada, /went for them all the same/)).toBe(true);
    expect(deals[ada]![0]!.until).toBe(0);
    // They do not take money from somebody who is firing on them.
    expect(world.payOff(ada, den)).toMatchObject({ ok: false, code: 'not-welcome' });
  });

  it('is still good after a restart, for as long as it was, and is forgotten with the den', () => {
    const store = new SqliteStore(':memory:');
    const { world, inside, ada, den, place, clock } = besides(store);
    place(ada, den);
    world.payOff(ada, den);
    const [before] = world.dealsOf(ada);
    world.rest();
    const down = 5_000_000;
    const later = new World(galaxy, store, () => clock.now + down, () => 0, 1, false, false, true, false, true);
    expect(later.dealsOf(ada)).toEqual([{ ...before!, until: before!.until + down }]);
    (later as unknown as { denFell(system: string, lost: object, t: number): void }).denFell(den, { site: outskirtsOf(galaxy.seed, den).sites.find(({ kind }) => kind === 'den')!.id, by: null, inside: 0 }, clock.now + down);
    expect(later.dealsOf(ada)).toEqual([]);
    expect(store.load().deals).toEqual([]);
    expect(inside.accounts.has(ada)).toBe(true);
    store.close();
  });

  /** Bob, who has paid the den next to Ada. */
  function hired(store?: Store) {
    const game = besides(store);
    const { world, run, rival, den, rich } = game;
    const { bob } = rival(den, 'cutter');
    rich(bob);
    expect(world.hire(bob, den, game.ada)).toMatchObject({ ok: false, code: 'not-welcome' });
    expect(world.payOff(bob, den)).toEqual({ ok: true });
    run(400);
    return { ...game, bob };
  }

  it('can be had to send them at a rival next door, once, who is warned but not told by whom', () => {
    const { world, ada, bob, den, credits, me, run, news, clock, deltas } = hired();
    const had = credits(bob);
    expect(world.hire(bob, den, ada)).toEqual({ ok: true });
    expect(had - credits(bob)).toBeCloseTo(SEND_PRICE, 0);
    run(400);
    expect(me().raid).toMatchObject({ from: den });
    expect(me().raid!.comesAt - clock.now).toBeGreaterThan(RAID_WARNING_MS - 1000);
    // Nobody can find it out from what the server sends.
    expect(JSON.stringify([world.snapshot(), deltas])).not.toContain('"paid"');
    expect(world.hire(bob, den, ada)).toMatchObject({ ok: false, code: 'not-welcome' });
    run(RAID_WARNING_MS + 46_000);
    expect(told(news, ada, /had paid them/)).toBe(false);
    expect(told(news, bob, /^The raiders you sent broke into /)).toBe(true);
  });

  it('comes out if the raid is beaten', () => {
    const { world, ada, bob, den, place, me, run, news } = hired();
    world.hire(bob, den, ada);
    run(400);
    for (const fit of ['lance', 'lance', 'bulwark'] as const) place(ada, me().raid!.system, fit);
    run(RAID_WARNING_MS + 60_000);
    expect(me().raid).toBeFalsy();
    expect(told(news, ada, /talked: Bob had paid them to come/)).toBe(true);
    expect(told(news, bob, /Ada knows who paid them/)).toBe(true);
    expect(world.snapshot().chronicle.some(({ text }) => /talked: Bob had paid them to go for Ada/.test(text))).toBe(true);
  });

  it('is not done to allies, to whoever is away, to whoever has next to nothing, or to nobody', () => {
    const { world, inside, ada, bob, den, credits } = hired();
    const had = credits(bob);
    expect(world.hire(bob, den, bob)).toMatchObject({ ok: false });
    expect(world.hire(bob, den, 'nobody')).toMatchObject({ ok: false });
    const pact = inside.accounts.get(bob)! as unknown as { allies: string[] };
    pact.allies = [ada];
    expect(world.hire(bob, den, ada)).toMatchObject({ ok: false, code: 'not-welcome' });
    pact.allies = [];
    world.leave(ada);
    expect(world.hire(bob, den, ada)).toMatchObject({ ok: false, code: 'not-welcome', message: expect.stringMatching(/is away/) });
    expect(had - credits(bob)).toBeLessThan(1);
  });

  it('cannot be had for what is well guarded', () => {
    const { world, inside, ada, bob, den, credits } = hired();
    for (const system of [capital, middle, outpost]) inside.setDefence(system, [60, 60, 60, 60, 60, 60, 60, 60]);
    const had = credits(bob);
    expect(world.hire(bob, den, ada)).toMatchObject({ ok: false, code: 'not-welcome' });
    expect(had - credits(bob)).toBeLessThan(1);
  });
});

describe('Starving raiders out', () => {
  /** Ada, with as many ships as it takes, less some, at a free system with a den whose people do not mind her. */
  function waiting(short = 0) {
    const game = line();
    const { world, ada, place, run } = game;
    const deep = world as unknown as Deep;
    const at = graph.ids.find((id) => hasDen(id) && ![capital, middle, outpost].some((mine) => mine === id || near(mine).includes(id)) && deep.peopleAt(id) && deep.stance(ada, id) === 'neutral' && deep.raidersAt(id) > 0)!;
    const raiders = raidersIn(outskirtsOf(galaxy.seed, at), []);
    const ids = Array.from({ length: starvers(raiders) - short }, () => place(ada, at));
    run(FIELD_STEP_MS * 2);
    const entry = () => world.snapshot().raiders.find(({ system }) => system === at);
    return { ...game, deep, at, raiders, ids, entry };
  }

  it('has them go one by one, and then give up the den, while enough ships lie in the haven', () => {
    const { world, deep, ada, at, raiders, ids, entry, run, clock, news, ships } = waiting();
    const trust = () => deep.trustOf(ada, at, deep.peopleAt(at));
    const before = trust();
    expect(entry()!.leavesAt! - clock.now).toBeGreaterThan(HUNGER_MS - 2000);
    run(HUNGER_MS + 800);
    expect(entry()!.left).toBe(raiders - 1);
    expect(told(news, ada, /^A raider has left /)).toBe(true);
    run((HUNGER_MS + 800) * raiders);
    expect(deep.denAt(at)).toBeNull();
    expect(deep.raidersAt(at)).toBe(0);
    expect(deep.outskirts.get(at)!.rescuer).toBe(ada);
    expect(told(news, ada, /gone for good, and burned their den/)).toBe(true);
    expect(trust()).toBeCloseTo(Math.min(10, before + HUNGER_TRUST), 1);
    // Nobody was hurt, and the system is still its people's.
    expect(ships(ada).filter(({ id }) => ids.includes(id))).toHaveLength(ids.length);
    expect(world.snapshot().holdings.some(({ system }) => system === at)).toBe(false);
    // They do not come back.
    run(400_000);
    expect(deep.raidersAt(at)).toBe(0);
  });

  it('comes to nothing with too few ships, or once they leave', () => {
    const few = waiting(1);
    few.run(HUNGER_MS * 1.2);
    expect(few.deep.raidersAt(few.at)).toBe(few.raiders);
    const { inside, ids, at, entry, run, deep, raiders } = waiting();
    expect(entry()!.leavesAt).toBeDefined();
    inside.destroy(inside.ships.get(ids[0]!)!);
    run(400);
    expect(entry()?.leavesAt).toBeUndefined();
    run(HUNGER_MS * 1.2);
    expect(deep.raidersAt(at)).toBe(raiders);
  });

  it('does not go on while somebody pays them', () => {
    const { world, inside, ada, at, entry, run, clock } = waiting();
    inside.accounts.get(ada)!.credits = 5000;
    inside.reprice(ada, clock.now);
    expect(world.payOff(ada, at)).toEqual({ ok: true });
    run(400);
    expect(entry()?.leavesAt).toBeUndefined();
  });
});
