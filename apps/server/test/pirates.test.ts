import { describe, expect, it } from 'vitest';
import {
  DEN_BOUNTY, DEN_BUILD_MS, PIRATE_FLEET, SORTIE_HOPS, SORTIE_MS, bountyAfter, noStock, outskirtsOf, shipPrice, stockAt, totalOf,
  type Build, type Piracy, type Ship,
} from '@galaxy/shared';
import { SqliteStore, type Account, type Store } from '../src/store.ts';
import { World } from '../src/world.ts';
import { capital, galaxy, line, middle, near, told } from './line.ts';

const denOf = (system: string) => outskirtsOf(galaxy.seed, system).sites.find((site) => site.kind === 'den');

/** Ada's line, and Bob, who has just lost the last system he had, near it. */
function fallen({ store, ships = 0 }: { store?: Store; ships?: number } = {}) {
  const game = line(store);
  const { world, inside, clock, place } = game;
  const deep = world as unknown as {
    accounts: Map<string, Account>; lairs: Map<string, string>; builds: Map<string, Build>;
    completeClaim(ship: Ship, t: number): void; denFell(system: string, den: { site: number; by: string | null; inside: number }, t: number): void;
    densNear(from: string): string[]; blockadesAgainst(player: string): Set<string>; raidersAt(system: string): number; fields: Map<string, { atPeace(owner: string): boolean; denOwner: string | null }>;
  };
  const private_ = new Map<string, Piracy>();
  world.onPiracy = (to, piracy) => private_.set(to, piracy);
  const bob = world.join(undefined, 'Bob').playerId;
  world.tick();
  const last = [...inside.holdings].find(([, holder]) => holder === bob)![0];
  // He lives beside Ada's line, rather than as far off as could be.
  const home = near(middle).find((id) => !inside.holdings.has(id))!;
  inside.setWardens(home, 0);
  inside.holdings.set(home, bob);
  inside.holdings.delete(last);
  deep.accounts.get(bob)!.capital = home;
  for (const ship of game.ships(bob)) inside.destroy(inside.ships.get(ship.id)!);
  inside.setDefence(home, []);
  const kept = Array.from({ length: ships }, () => place(bob, home));
  inside.reprice(bob, clock.now);
  world.tick();
  const conquer = (player: string, system: string) => {
    const ship = inside.ships.get(place(player, system))!;
    deep.completeClaim(ship, clock.now);
    world.tick();
    return ship.id;
  };
  const conqueror = conquer(game.ada, home);
  const account = () => deep.accounts.get(bob)!;
  /** Bob turns pirate, at the nearest den or the one given. */
  const turn = (at = deep.densNear(home)[0]!) => {
    expect(world.takeDen(bob, at)).toEqual({ ok: true });
    world.tick();
    return at;
  };
  const known = (viewer: string | null) => {
    const { ships: all, builds } = world.seenBy(world.snapshot(), viewer);
    return { ships: all.filter((s) => s.owner === bob), builds: builds.filter((b) => b.owner === bob) };
  };
  const dig = (system: string, by: string | null) => deep.denFell(system, { site: denOf(system)!.id, by, inside: 0 }, clock.now);
  return { ...game, deep, bob, home, kept, conquer, conqueror, account, turn, known, dig, piracy: private_ };
}

describe('losing everything', () => {
  it('offers the three nearest dens beside a fresh start, to that player alone', () => {
    const { world, piracy, ada, bob, ships, inside, deep, home } = fallen();
    const { offer, mine } = piracy.get(bob)!;
    expect(mine).toBeNull();
    expect(offer!.dens).toEqual(deep.densNear(home));
    expect(offer!.dens).toHaveLength(3);
    for (const den of offer!.dens) expect(denOf(den)).toBeDefined();
    expect(offer!.start).toBe(ships(bob)[0]!.at);
    expect(inside.holdings.get(offer!.start!)).toBe(bob);
    expect(world.piracyOf(ada)).toEqual({ offer: null, mine: null, known: [] });
  });

  it('can be turned down, and is gone once another system is taken', () => {
    const { world, bob, conquer, piracy } = fallen();
    expect(world.restart(bob).ok).toBe(true);
    expect(piracy.get(bob)!.offer).toBeNull();
    const other = fallen();
    other.conquer(other.bob, near(capital).find((id) => !other.inside.holdings.has(id))!);
    expect(other.world.piracyOf(other.bob).offer).toBeNull();
    expect(other.world.takeDen(other.bob, other.deep.densNear(other.home)[0]!)).toMatchObject({ ok: false, code: 'piracy' });
    void conquer;
  });

  it('is offered only to someone who has lost it all', () => {
    const { world, ada, deep, home } = fallen();
    expect(world.takeDen(ada, deep.densNear(home)[0]!)).toMatchObject({ ok: false, code: 'piracy' });
  });

  it('keeps the ships that are left, which fly to the den', () => {
    const { bob, kept, turn, ships, piracy, until } = fallen({ ships: 2 });
    expect(piracy.get(bob)!.offer!.start).toBeNull();
    const den = turn();
    expect(ships(bob).map((s) => s.id).sort()).toEqual([...kept].sort());
    until(() => ships(bob).every((s) => !s.journey));
    expect(ships(bob).every((s) => s.at === den)).toBe(true);
  });
});

describe('a pirate\'s den', () => {
  it('is home: a ship waits there, nothing is held, and nobody is an ally', () => {
    const { world, inside, turn, bob, ada, ships, account, deep, run } = fallen();
    account().allies = [ada];
    deep.accounts.get(ada)!.allies = [bob];
    const den = turn();
    expect(ships(bob)).toMatchObject([{ at: den, journey: null }]);
    expect([...inside.holdings.values()]).not.toContain(bob);
    expect(deep.accounts.get(ada)!.allies).toEqual([]);
    expect(world.ally(ada, bob)).toMatchObject({ ok: false, code: 'piracy' });
    expect(world.ally(bob, ada)).toMatchObject({ ok: false, code: 'piracy' });
    expect(world.snapshot().players.find((p) => p.id === bob)).toMatchObject({ capital: null, income: 0, pirate: { plunder: 0, bounty: 0 } });
    run(20_000);
    expect(ships(bob)).toHaveLength(1);
    expect([...inside.holdings.values()]).not.toContain(bob);
  });

  it('builds every kind of ship, up to a limit, and nowhere else does', () => {
    const { world, turn, bob, account, deep, clock, run, ships, inside, home } = fallen();
    const den = turn();
    Object.assign(account(), { credits: 5000, stock: { ore: 900, fuel: 900, food: 900 } });
    expect(world.build(bob, home, 'cutter')).toMatchObject({ ok: false, code: 'piracy' });
    for (const fit of ['bulwark', 'lance', 'runner'] as const) expect(world.build(bob, den, fit)).toEqual({ ok: true });
    const [first] = [...deep.builds.values()].filter((b) => b.owner === bob);
    expect(first!.doneAt - clock.now).toBe(DEN_BUILD_MS);
    while (world.build(bob, den, 'cutter').ok);
    expect(ships(bob).length + [...deep.builds.values()].filter((b) => b.owner === bob).length).toBe(PIRATE_FLEET);
    run(DEN_BUILD_MS + 200);
    expect(ships(bob).map((s) => s.fit)).toContain('bulwark');
    void inside;
  });

  it('mends ships as a drydock does, and its raiders leave them alone', () => {
    const { turn, bob, deep, world, run } = fallen();
    const den = turn();
    world.view(bob, den);
    run(1000);
    expect(deep.fields.get(den)!.denOwner).toBe(bob);
    expect(deep.fields.get(den)!.atPeace(bob)).toBe(true);
    expect(world.target(bob, den, `d${denOf(den)!.id}`).ok).toBe(true);
    expect(deep.fields.get(den)!.atPeace(bob)).toBe(true);
  });

  it('comes with what its raiders had stolen', () => {
    const { deep, home, turn, bob, clock, inside, account } = fallen();
    const den = deep.densNear(home)[0]!;
    (inside as unknown as { changeOutskirts(system: string, change: object): void }).changeOutskirts(den, { loot: { ore: 40, fuel: 0, food: 5 } });
    const before = account().stock.ore;
    turn(den);
    expect(stockAt({ stock: account().stock, output: noStock(), asOf: account().asOf }, clock.now).ore).toBe(before + 40);
    void bob;
  });

  it('finds a pirate without a ship or the price of one another', () => {
    const { turn, bob, account, ships, inside, deep, clock } = fallen();
    const den = turn();
    const lose = () => {
      inside.destroy(inside.ships.get(ships(bob)[0]!.id)!);
      (deep as unknown as { relaunch(t: number, ...owners: string[]): void }).relaunch(clock.now, bob);
    };
    account().credits = shipPrice(0, null, {});
    lose();
    expect(ships(bob)).toHaveLength(0);
    account().credits = 5;
    (deep as unknown as { relaunch(t: number, ...owners: string[]): void }).relaunch(clock.now, bob);
    expect(ships(bob)).toMatchObject([{ at: den, fit: 'cutter' }]);
  });
});

describe('a den\'s secrecy', () => {
  it('hides ships and builds there from everyone, until a ship of theirs docks there', () => {
    const { world, turn, bob, ada, account, known, place, inside, piracy, deep, news, clock } = fallen();
    const den = turn();
    account().credits = 500;
    world.build(bob, den);
    for (const viewer of [ada, null]) expect(known(viewer)).toEqual({ ships: [], builds: [] });
    expect(known(bob).ships).toHaveLength(1);
    expect(known(bob).builds).toHaveLength(1);
    expect(deep.blockadesAgainst(ada).has(den)).toBe(false);
    // A ship of Ada's flies in.
    const scout = place(ada, near(den)[0]!);
    expect(world.move(ada, [scout], den)).toEqual({ ok: true });
    for (let i = 0; i < 4000 && inside.ships.get(scout)?.journey; i++) {
      clock.now += 100;
      world.tick();
    }
    expect(known(ada).ships).toHaveLength(1);
    expect(known(null).ships).toHaveLength(0);
    expect(piracy.get(ada)!.known).toEqual([{ system: den, owner: bob }]);
    expect(told(news, bob, /Ada has found your den/)).toBe(true);
    expect(world.snapshot().chronicle.every((entry) => !(entry.kind === 'pirate') || entry.system === null)).toBe(true);
  });

  it('never tells anyone else of the den in any message', () => {
    const { world, turn, bob, ada, deltas, run, account, inside, home } = fallen();
    deltas.length = 0;
    const den = turn();
    account().credits = 500;
    world.build(bob, den);
    run(30_000);
    const far = near(near(den)[0]!).find((id) => id !== den && !near(den).includes(id))!;
    const [ship] = [...inside.ships.values()].filter((s) => s.owner === bob);
    world.move(bob, [ship!.id], far);
    run(60_000);
    world.move(bob, [ship!.id], den);
    run(90_000);
    let sightings = 0;
    for (const delta of deltas) {
      // The raiders and the fight there are known of anyway, as they are everywhere.
      const { raiders: _, ...rest } = world.seenBy(delta, ada);
      const theirs = [...(rest.ships ?? []).filter((s) => s.owner === bob), ...(rest.builds ?? []).filter((b) => b.owner === bob), ...(rest.chronicle ?? []), ...(rest.players ?? [])];
      sightings += (rest.ships ?? []).filter((s) => s.owner === bob).length;
      void sightings;
      expect(JSON.stringify(theirs)).not.toContain(`"${den}"`);
    }
    void home;
  });
});

describe('robbing', () => {
  it('pays a pirate all of it, and raises the bounty', () => {
    const { world, turn, bob, ada, freighter, until, inside, account, news, deep, clock } = fallen();
    turn();
    until(() => totalOf(freighter().cargo) > 0 && freighter().journey !== null);
    const cargo = totalOf(freighter().cargo);
    const before = account().stock.ore;
    (deep as unknown as { takeCargo(f: unknown, by: string, t: number): void }).takeCargo(inside.freighters.get(freighter().id), bob, clock.now);
    world.tick();
    expect(account().stock.ore - before).toBeCloseTo(cargo);
    expect(account().pirate).toMatchObject({ plunder: cargo, bounty: bountyAfter(0, cargo) });
    expect(told(news, ada, /Bob robbed your freighter .+ They came from the (north|south|east|west) of the /)).toBe(true);
  });

  /** Bob with a den near enough to Ada's line. */
  const nearby = () => {
    const game = fallen();
    const within = new Set([middle, capital]);
    for (let i = 0; i < SORTIE_HOPS; i++) for (const id of [...within]) for (const next of near(id)) within.add(next);
    const dens = game.deep.densNear(game.home).filter((id) => within.has(id));
    expect(dens.length).toBeGreaterThan(0);
    return { ...game, den: game.turn(dens[0]!) };
  };

  it('can be left to the den\'s raiders, who need a rest after', () => {
    const { world, bob, ada, until, freighter, account, den, news, run } = nearby();
    until(() => freighter().journey !== null && !freighter().back && totalOf(freighter().cargo) > 0);
    expect(world.sendRaiders(ada, freighter().id)).toMatchObject({ ok: false, code: 'piracy' });
    expect(world.sendRaiders(bob, freighter().id)).toEqual({ ok: true });
    expect(world.sendRaiders(bob, freighter().id)).toMatchObject({ ok: false, code: 'busy' });
    until(() => freighter().raid !== null);
    // Nothing public says where they came from.
    expect(freighter().raid).toMatchObject({ by: bob, from: freighter().at });
    expect(JSON.stringify(freighter())).not.toContain(`"${den}"`);
    const cargo = totalOf(freighter().cargo);
    until(() => freighter().raid === null);
    expect(account().pirate).toMatchObject({ plunder: cargo, prey: null });
    expect(told(news, bob, /Your raiders are back from .+ with/)).toBe(true);
    expect(told(news, ada, /They came from the/)).toBe(true);
    run(SORTIE_MS);
    until(() => freighter().journey !== null && !freighter().back && totalOf(freighter().cargo) > 0);
    expect(world.sendRaiders(bob, freighter().id)).toEqual({ ok: true });
  });

  it('waits for its next trip where this one has gone by, or is yet to start', () => {
    const { world, bob, until, freighter, account, inside, deep, den, clock } = nearby();
    until(() => freighter().back);
    expect(world.sendRaiders(bob, freighter().id)).toEqual({ ok: true });
    expect(account().pirate!.prey).toBe(freighter().id);
    until(() => freighter().raid !== null);
    expect(world.sendRaiders(bob, freighter().id)).toMatchObject({ ok: false, code: 'busy' });
    expect(account().pirate!.readyAt).toBeGreaterThan(clock.now);
    until(() => freighter().raid === null);
    // They are called off when the freighter is gone.
    account().pirate!.readyAt = 0;
    expect(world.sendRaiders(bob, freighter().id)).toEqual({ ok: true });
    (inside as unknown as { freighters: Map<string, unknown> }).freighters.delete(freighter().id);
    world.tick();
    expect(account().pirate!.prey).toBeNull();
    expect(deep.lairs.get(den)).toBe(bob);
  });

  it('is called off when the pirate settles down', () => {
    const { world, bob, until, freighter, deep, place, clock, inside } = nearby();
    until(() => freighter().journey !== null && !freighter().back && totalOf(freighter().cargo) > 0);
    expect(world.sendRaiders(bob, freighter().id)).toEqual({ ok: true });
    until(() => freighter().raid !== null);
    const cargo = freighter().cargo;
    const spot = galaxy.systems.map(({ id }) => id).find((id) => !inside.holdings.has(id) && !deep.lairs.has(id))!;
    const ship = inside.ships.get(place(bob, spot))!;
    expect(world.settleAt(bob, spot)).toEqual({ ok: true });
    deep.completeClaim(ship, clock.now);
    world.tick();
    // The freighter goes on its way with all it had, and nobody robs it when the time would have been up.
    expect(freighter()).toMatchObject({ raid: null, cargo });
    until(() => freighter().back);
  });

  it('comes to nothing where the raiders are beaten', () => {
    const { world, bob, ada, until, freighter, account, place, news } = nearby();
    until(() => freighter().journey !== null && !freighter().back && totalOf(freighter().cargo) > 0);
    world.sendRaiders(bob, freighter().id);
    until(() => freighter().raid !== null);
    for (let i = 0; i < 6; i++) place(ada, freighter().at, 'bulwark');
    expect(world.autofight(ada, freighter().at)).toEqual({ ok: true });
    expect(freighter().raid).toBeNull();
    expect(account().pirate).toMatchObject({ plunder: 0, prey: null });
    expect(told(news, bob, /Your raiders were beaten/)).toBe(true);
  });
});

describe('hunting a pirate', () => {
  it('pays the bounty and the stores to whoever destroys the den, and leaves the ships', () => {
    const { world, turn, bob, ada, account, ships, dig, credits, me, news, known, clock } = fallen();
    const den = turn();
    Object.assign(account(), { stock: { ore: 70, fuel: 10, food: 0 }, credits: 400 });
    account().pirate!.bounty = 120;
    const [had, ore] = [credits(ada), stockAt(me(ada), clock.now).ore];
    dig(den, ada);
    world.tick();
    expect(credits(ada) - had).toBeCloseTo(DEN_BOUNTY + 120, 0);
    expect(stockAt(me(ada), clock.now).ore - ore).toBeCloseTo(70, 0);
    expect(account()).toMatchObject({ credits: 400, stock: noStock(), pirate: { den: null, bounty: 0 } });
    expect(ships(bob)).toHaveLength(1);
    expect(known(ada).ships).toHaveLength(1);
    expect(told(news, bob, /Ada destroyed your den/)).toBe(true);
    expect(world.snapshot().chronicle.at(-1)).toMatchObject({ kind: 'pirate', system: den, who: ada });
    expect(world.build(bob, den)).toMatchObject({ ok: false, code: 'piracy' });
  });

  it('lets them take another den once its raiders are beaten', () => {
    const { world, turn, bob, dig, deep, account, inside, run } = fallen();
    dig(turn(), null);
    const next = deep.densNear(account().pirate!.from)[0]!;
    expect(world.takeDen(bob, next)).toMatchObject({ ok: false, code: 'no-ships' });
    const [ship] = [...inside.ships.values()].filter((s) => s.owner === bob);
    ship!.at = next;
    inside.changed(ship!);
    world.tick();
    expect(world.takeDen(bob, next)).toMatchObject({ ok: false, code: 'no-presence' });
    inside.changeOutskirts(next, { downed: outskirtsOf(galaxy.seed, next).raiders.map((_, n) => n) });
    expect(world.takeDen(bob, next)).toEqual({ ok: true });
    expect(deep.raidersAt(next)).toBeGreaterThan(0);
    expect(deep.lairs.get(next)).toBe(bob);
    run(500);
  });

  it('fights another den\'s raiders, but not the den, when left to it', () => {
    const { world, turn, bob, dig, deep, account, inside, place } = fallen();
    dig(turn(), null);
    const next = deep.densNear(account().pirate!.from)[0]!;
    for (let i = 0; i < 7; i++) place(bob, next, 'bulwark');
    expect(world.autofight(bob, next)).toEqual({ ok: true });
    expect(deep.raidersAt(next)).toBe(0);
    expect(world.takeDen(bob, next)).toEqual({ ok: true });
    void inside;
  });

  it('gives a pirate with nothing left the choice again', () => {
    const { world, turn, bob, dig, inside, ships, account } = fallen();
    const den = turn();
    for (const ship of ships(bob)) inside.destroy(inside.ships.get(ship.id)!);
    dig(den, null);
    world.tick();
    expect(account().pirate).toBeNull();
    expect(ships(bob)).toHaveLength(1);
    expect(world.piracyOf(bob).offer!.dens.length).toBeGreaterThan(0);
  });
});

describe('coming back', () => {
  it('takes only the system chosen, and makes it a capital', () => {
    const { world, turn, bob, inside, account, run, deep, news } = fallen();
    const den = turn();
    const [a, b] = near(capital).filter((id) => !inside.holdings.has(id) && id !== den);
    const spot = (a ?? b)!;
    inside.setWardens(spot, 0);
    inside.changeOutskirts(spot, { gone: denOf(spot)?.id, downed: outskirtsOf(galaxy.seed, spot).raiders.map((_, n) => n) });
    const [ship] = [...inside.ships.values()].filter((s) => s.owner === bob);
    ship!.at = spot;
    inside.changed(ship!);
    run(5000);
    expect(inside.holdings.has(spot)).toBe(false);
    expect(world.settleAt(bob, den)).toMatchObject({ ok: false, code: 'piracy' });
    expect(world.settleAt(bob, spot)).toEqual({ ok: true });
    run(500);
    expect(inside.holdings.get(spot)).toBe(bob);
    expect(account()).toMatchObject({ pirate: null, capital: spot });
    expect(deep.lairs.size).toBe(0);
    expect(told(news, bob, /your pirate days are over/)).toBe(true);
    expect(world.settleAt(bob, null)).toMatchObject({ ok: false, code: 'piracy' });
  });
});

it('keeps pirates, their dens and offers across a restart', () => {
  const store = new SqliteStore(':memory:');
  const { world, turn, account, ada, bob, clock } = fallen({ store });
  const den = turn();
  account().pirate!.known = [ada];
  account().pirate!.plunder = 44;
  (world as unknown as { changePirate(a: Account, c: object): void }).changePirate(account(), {});
  world.tick();
  world.rest();
  const later = new World(galaxy, store, () => clock.now + 1000, () => 0, 1, false, false, true);
  expect(later.piracyOf(bob).mine).toMatchObject({ den });
  expect(later.piracyOf(ada).known).toEqual([{ system: den, owner: bob }]);
  expect(later.snapshot().players.find((p) => p.id === bob)!.pirate!.plunder).toBe(44);
  store.close();
  const again = new SqliteStore(':memory:');
  const other = fallen({ store: again });
  const { offer } = other.world.piracyOf(other.bob);
  other.world.rest();
  expect(new World(galaxy, again, () => other.clock.now, () => 0, 1, false, false, true).piracyOf(other.bob).offer).toEqual(offer);
  again.close();
});
