import { describe, expect, it } from 'vitest';
import {
  CAPTURE_MS,
  CLAIM_MS,
  INCOME_BY_TIER,
  MAX_DEFENCE,
  RELOCATE_COST,
  STOCKPILE_MS,
  creditsAt,
  fortifyCost,
  generateGalaxy,
  journeyProgress,
  parseClientMessage,
  shipCost,
  buildRouteGraph,
  travelHoursFrom,
  type GalaxyData,
  type Ship,
} from '@galaxy/shared';
import { MemoryStore, SqliteStore, type Store } from '../src/store.ts';
import { World, type Delta } from '../src/world.ts';

const galaxy = generateGalaxy(7, 200);
const tierOf = (id: string) => galaxy.systems.find((s) => s.id === id)!.tier;

function setup(store: Store = new MemoryStore(), map: GalaxyData = galaxy) {
  const clock = { now: 1_000_000 };
  // Always taking the first candidate makes spawn points predictable.
  const world = new World(map, store, () => clock.now, () => 0);
  const deltas: Delta[] = [];
  world.onDelta = (delta) => deltas.push(structuredClone(delta));
  const view = {
    ships: (playerId: string): Ship[] => world.snapshot().ships.filter((s) => s.owner === playerId),
    ship: (playerId: string): Ship => world.snapshot().ships.find((s) => s.owner === playerId)!,
    player: (playerId: string) => world.snapshot().players.find((p) => p.id === playerId)!,
    holder: (system: string) => world.snapshot().holdings.find((h) => h.system === system)?.owner,
    defence: (system: string) => world.snapshot().holdings.find((h) => h.system === system)?.defence,
    /** Moves the clock on and lets the world catch up. */
    wait(ms: number) {
      clock.now += ms;
      world.tick();
    },
    /** Sends a ship and waits for it to arrive. */
    fly(playerId: string, to: string) {
      const ship = view.ship(playerId);
      expect(world.move(playerId, ship.id, to)).toEqual({ ok: true });
      view.wait(view.ship(playerId).journey!.stops.at(-1)!.at - clock.now);
    },
  };
  return { world, store, clock, deltas, ...view };
}

/** A free system other than the ones given. */
const elsewhere = (n: number, ...not: string[]) => galaxy.systems.filter((s) => !not.includes(s.id))[n]!.id;

describe('World: joining', () => {
  it('gives a new player a ship that claims a prominent free system', () => {
    const { world, deltas, ship, player, holder, wait } = setup();
    const { playerId, token } = world.join(undefined, '  Ada   Lovelace <script> ');
    expect(player(playerId)).toMatchObject({ name: 'Ada Lovelace script', online: true, credits: 0, income: 0 });
    expect(token.length).toBeGreaterThan(20);
    const home = ship(playerId).at;
    expect(tierOf(home)).toBe(1);
    expect(ship(playerId).claim).toMatchObject({ doneAt: 1_000_000 + CLAIM_MS });
    expect(deltas).toHaveLength(1);
    expect(deltas[0]!.players?.[0]?.id).toBe(playerId);
    expect(deltas[0]!.ships?.[0]?.owner).toBe(playerId);

    wait(CLAIM_MS - 1);
    expect(holder(home)).toBeUndefined();
    wait(1);
    expect(holder(home)).toBe(playerId);
    expect(ship(playerId).claim).toBeNull();
    expect(player(playerId).income).toBe(INCOME_BY_TIER[1]);
    expect(deltas.at(-1)!.holdings).toEqual([{ system: home, owner: playerId, defence: 0, darkAt: null }]);
  });

  it('starts a second player somewhere else', () => {
    const { world, ship, wait } = setup();
    const ada = world.join(undefined, 'Ada');
    wait(CLAIM_MS);
    const bob = world.join(undefined, 'Bob');
    expect(ship(bob.playerId).at).not.toBe(ship(ada.playerId).at);
    expect(ship(bob.playerId).claim).not.toBeNull();
  });

  it('resumes the same player from a token, and ignores an unknown one', () => {
    const { world } = setup();
    const first = world.join(undefined, 'Ada');
    world.leave(first.playerId);
    const again = world.join(first.token, 'Someone Else');
    expect(again).toEqual(first);
    expect(world.snapshot().players).toHaveLength(1);
    expect(world.snapshot().players[0]!.name).toBe('Ada');

    const stranger = world.join('not-a-real-token', undefined);
    expect(stranger.playerId).not.toBe(first.playerId);
    expect(stranger.token).not.toBe('not-a-real-token');
  });

  it('never stores the token itself', () => {
    const store = new MemoryStore();
    const { world } = setup(store);
    const { token } = world.join(undefined, 'Ada');
    expect(JSON.stringify([...store.accounts.values()])).not.toContain(token);
  });

  it('shows a player as online until their last connection closes', () => {
    const { world, deltas } = setup();
    const { playerId, token } = world.join(undefined, 'Ada');
    world.join(token, undefined);
    deltas.length = 0;
    world.leave(playerId);
    expect(deltas).toHaveLength(0);
    world.leave(playerId);
    expect(deltas).toEqual([{ players: [expect.objectContaining({ id: playerId, online: false })] }]);
  });
});

describe('World: movement', () => {
  it('moves a ship along a route, docks it, and claims where it lands', () => {
    const { world, clock, ship, holder, wait } = setup();
    const { playerId } = world.join(undefined, 'Ada');
    const start = ship(playerId).at;
    const target = elsewhere(40, start);

    expect(world.move(playerId, ship(playerId).id, target)).toEqual({ ok: true });
    const journey = ship(playerId).journey!;
    expect(journey.stops[0]).toMatchObject({ id: start, at: clock.now });
    expect(journey.stops.at(-1)!.id).toBe(target);
    // Leaving before the claim finished gave it up.
    expect(ship(playerId).claim).toBeNull();

    wait(journey.stops.at(-1)!.at - clock.now - 1);
    expect(ship(playerId).journey).not.toBeNull();
    wait(1);
    expect(ship(playerId)).toMatchObject({ at: target, journey: null });
    wait(CLAIM_MS);
    expect(holder(target)).toBe(playerId);
    expect(holder(start)).toBeUndefined();
  });

  it('refuses bad orders', () => {
    const { world, ship } = setup();
    const ada = world.join(undefined, 'Ada');
    const bob = world.join(undefined, 'Bob');
    const mine = ship(ada.playerId);
    expect(world.move(ada.playerId, mine.id, 'no-such-system')).toMatchObject({ ok: false, code: 'unknown-system' });
    expect(world.move(ada.playerId, mine.id, mine.at)).toMatchObject({ ok: false, code: 'already-there' });
    expect(world.move(ada.playerId, 's_nothing', elsewhere(0))).toMatchObject({ ok: false, code: 'unknown-ship' });
    // Another player's ship cannot be commanded.
    expect(world.move(ada.playerId, ship(bob.playerId).id, elsewhere(0))).toMatchObject({ ok: false, code: 'unknown-ship' });
    expect(world.move('p_nobody', mine.id, elsewhere(0))).toMatchObject({ ok: false, code: 'not-joined' });
    expect(world.rename(ada.playerId, '<<<>>>')).toMatchObject({ ok: false, code: 'bad-name' });
    expect(ship(ada.playerId).journey).toBeNull();
    expect(ship(bob.playerId).journey).toBeNull();
  });

  it('redirects a ship under way from its next stop, without jumping', () => {
    const { world, clock, ship } = setup();
    const { playerId } = world.join(undefined, 'Ada');
    const start = ship(playerId).at;
    world.move(playerId, ship(playerId).id, elsewhere(120, start));
    const before = structuredClone(ship(playerId).journey!);
    expect(before.stops.length).toBeGreaterThan(2);

    // Part-way along the second hop, change destination.
    clock.now = (before.stops[1]!.at + before.stops[2]!.at) / 2;
    const target = elsewhere(5, start);
    expect(world.move(playerId, ship(playerId).id, target)).toEqual({ ok: true });
    const after = ship(playerId).journey!;
    expect(after.stops.slice(0, 2)).toEqual(before.stops.slice(1, 3));
    expect(after.stops.at(-1)!.id).toBe(target);
    expect(journeyProgress(after, clock.now)).toMatchObject({ hop: 0, arrived: false });
    for (let i = 1; i < after.stops.length; i++) expect(after.stops[i]!.at).toBeGreaterThan(after.stops[i - 1]!.at);
  });
});

describe('World: economy', () => {
  it('earns credits from held systems and spends them on ships', () => {
    const { world, clock, ship, ships, player, wait } = setup();
    const { playerId } = world.join(undefined, 'Ada');
    const home = ship(playerId).at;
    const first = ship(playerId).id;
    wait(CLAIM_MS);

    expect(world.build(playerId, home)).toMatchObject({ ok: false, code: 'too-poor' });
    expect(world.build(playerId, elsewhere(3, home))).toMatchObject({ ok: false, code: 'not-yours' });

    // The first extra ship costs shipCost(1); wait exactly long enough to afford it.
    const cost = shipCost(1);
    wait((cost / INCOME_BY_TIER[1]!) * 1000);
    expect(creditsAt(player(playerId), clock.now)).toBeCloseTo(cost);
    expect(world.build(playerId, home)).toEqual({ ok: true });
    expect(ships(playerId)).toHaveLength(2);
    // Sorting by id lists the fleet oldest first, which is how the client numbers ships.
    expect(ships(playerId).map((s) => s.id).sort()[0]).toBe(first);
    expect(ships(playerId).every((s) => s.at === home && !s.journey && !s.claim)).toBe(true);
    expect(creditsAt(player(playerId), clock.now)).toBeCloseTo(0);
    // The next one costs more.
    wait((cost / INCOME_BY_TIER[1]!) * 1000);
    expect(world.build(playerId, home)).toMatchObject({ ok: false, code: 'too-poor' });
  });
});

/** Two players, each holding a home system with one ship docked at it. */
function twoPlayers(store?: Store, map?: GalaxyData) {
  const game = setup(store, map);
  const ada = game.world.join(undefined, 'Ada').playerId;
  const bob = game.world.join(undefined, 'Bob').playerId;
  game.wait(CLAIM_MS);
  const adaHome = game.ship(ada).at;
  const bobHome = game.ship(bob).at;
  expect(game.holder(adaHome)).toBe(ada);
  expect(game.holder(bobHome)).toBe(bob);
  return { ...game, ada, bob, adaHome, bobHome };
}

describe('World: conflict', () => {
  it('destroys both ships when one arrives where an enemy is docked', () => {
    const { world, deltas, ships, holder, fly, ada, bob, adaHome, bobHome } = twoPlayers();
    const adaShip = ships(ada)[0]!.id;
    const bobShip = ships(bob)[0]!.id;
    deltas.length = 0;
    fly(bob, adaHome);

    const battle = deltas.find((d) => d.battles)!;
    expect(battle.battles).toEqual([{ at: adaHome, attacker: bob, defender: ada, by: 'ship', passing: false }]);
    expect(battle.gone?.sort()).toEqual([adaShip, bobShip].sort());
    // The system did not change hands, and neither player is left without a ship.
    expect(holder(adaHome)).toBe(ada);
    expect(ships(ada)).toHaveLength(1);
    expect(ships(bob)).toHaveLength(1);
    expect(ships(ada)[0]).toMatchObject({ at: adaHome, claim: null });
    expect(ships(bob)[0]).toMatchObject({ at: bobHome, claim: null });
    expect(world.snapshot().ships).toHaveLength(2);
  });

  it('lets a ship take an undefended enemy system, which takes longer', () => {
    const { world, ship, holder, player, wait, fly, ada, bob, adaHome } = twoPlayers();
    // Ada's ship leaves home; Bob's arrives while it is away.
    expect(world.move(ada, ship(ada).id, elsewhere(150, adaHome))).toEqual({ ok: true });
    fly(bob, adaHome);
    expect(ship(bob).claim).toMatchObject({ doneAt: ship(bob).claim!.startedAt + CAPTURE_MS });
    wait(CAPTURE_MS - 1);
    expect(holder(adaHome)).toBe(ada);
    wait(1);
    expect(holder(adaHome)).toBe(bob);
    expect(player(bob).income).toBe(INCOME_BY_TIER[1]! * 2);
    // Ada has lost her home's income; her ship may have claimed something small where it went.
    expect(player(ada).income).toBeLessThan(INCOME_BY_TIER[1]!);
  });

  it('refuses to build at a system with an enemy docked at it', () => {
    const { world, ship, wait, fly, ada, bob, adaHome } = twoPlayers();
    wait(60_000);
    world.move(ada, ship(ada).id, elsewhere(150, adaHome));
    fly(bob, adaHome);
    expect(world.build(ada, adaHome)).toMatchObject({ ok: false, code: 'contested' });
  });

  it('plays out a long gap in order, whatever the tick rate', () => {
    // Bob flies to Ada's empty home; a single late tick must still dock him, then finish the capture.
    const { world, clock, ship, holder, ada, bob, adaHome } = twoPlayers();
    world.move(ada, ship(ada).id, elsewhere(150, adaHome));
    world.move(bob, ship(bob).id, adaHome);
    clock.now += 10 * 60_000;
    world.tick();
    expect(holder(adaHome)).toBe(bob);
    expect(ship(bob)).toMatchObject({ at: adaHome, journey: null, claim: null });
  });
});

describe('World: blockades', () => {
  // Four systems in a row on one lane: Ada starts at one end, Bob at the other.
  const row = {
    ...galaxy,
    systems: ['a', 'm', 'x', 'b'].map((id, i) => ({ ...galaxy.systems[0]!, id, name: id.toUpperCase(), gx: i, gy: 0, tier: i === 0 || i === 3 ? 1 : 4 })),
    lanes: [{ ...galaxy.lanes[0]!, id: 'row', kind: 'major', via: ['a', 'm', 'x', 'b'] }],
  } as GalaxyData;

  it('stops a ship that flies through a system where an enemy is docked', () => {
    const { world, deltas, ship, ships, wait, clock, ada, bob } = twoPlayers(undefined, row);
    expect([ship(ada).at, ship(bob).at]).toEqual(['a', 'b']);
    // Bob sets out for Ada's home through M and X; Ada reaches M first and waits there.
    world.move(bob, ship(bob).id, 'a');
    world.move(ada, ship(ada).id, 'm');
    expect(ship(bob).journey!.stops.map((s) => s.id)).toEqual(['b', 'x', 'm', 'a']);
    const [adaShip, bobShip] = [ship(ada).id, ship(bob).id];
    const reachesM = ship(bob).journey!.stops[2]!.at;
    expect(ship(ada).journey!.stops[1]!.at).toBeLessThan(reachesM);

    deltas.length = 0;
    wait(reachesM - clock.now - 1);
    expect(deltas.some((d) => d.battles)).toBe(false);
    expect(ship(ada)).toMatchObject({ at: 'm', journey: null });
    wait(1);
    const battle = deltas.find((d) => d.battles)!;
    expect(battle.battles).toEqual([{ at: 'm', attacker: bob, defender: ada, by: 'ship', passing: true }]);
    expect(battle.gone?.sort()).toEqual([adaShip, bobShip].sort());
    expect(ships(ada)).toHaveLength(1);
    expect(ships(bob)).toHaveLength(1);
  });

  it('routes ships round a blockade they know about', () => {
    const { world, ship, fly, ada, bob } = twoPlayers(undefined, row);
    fly(ada, 'm');
    expect(world.move(bob, ship(bob).id, 'a')).toEqual({ ok: true });
    const stops = ship(bob).journey!.stops.map((s) => s.id);
    expect(stops).not.toContain('m');
    expect(stops.at(-1)).toBe('a');
    // The blockaded system can still be the destination: that is an attack.
    expect(world.move(bob, ship(bob).id, 'm')).toEqual({ ok: true });
    expect(ship(bob).journey!.stops.at(-1)!.id).toBe('m');
  });

  it('passes a stop only once, even after a restart', () => {
    const store = new MemoryStore();
    const { world, ship, wait, clock, ada, bob } = twoPlayers(store, row);
    world.move(bob, ship(bob).id, 'a');
    world.move(ada, ship(ada).id, 'x');
    // Ada is still on her way to X when Bob flies through it; the two do not meet.
    wait(ship(bob).journey!.stops[1]!.at - clock.now);
    expect(store.ships.get(ship(bob).id)!.journey!.passed).toBe(1);
    // Ada then docks at X, behind Bob. A restart must not send him through it again.
    wait(ship(bob).journey!.stops[2]!.at - clock.now);
    expect(ship(ada)).toMatchObject({ at: 'x', journey: null });
    expect(store.ships.get(ship(bob).id)!.journey!.passed).toBe(2);
    const later = new World(row, store, () => clock.now + 1, () => 0);
    later.tick();
    expect(later.snapshot().ships.filter((s) => s.owner === bob)[0]!.journey).not.toBeNull();
    expect(later.snapshot().ships).toHaveLength(2);
  });
});

describe('World: defences', () => {
  it('sells defence levels for a held system, up to a limit', () => {
    const { world, player, defence, wait, clock, ada, bob, adaHome, bobHome } = twoPlayers();
    expect(world.fortify(ada, adaHome)).toMatchObject({ ok: false, code: 'too-poor' });
    expect(world.fortify(ada, bobHome)).toMatchObject({ ok: false, code: 'not-yours' });
    wait(100_000);
    const before = creditsAt(player(ada), clock.now);
    for (let level = 0; level < MAX_DEFENCE; level++) expect(world.fortify(ada, adaHome)).toEqual({ ok: true });
    expect(defence(adaHome)).toBe(MAX_DEFENCE);
    expect(before - creditsAt(player(ada), clock.now)).toBe(fortifyCost(0) + fortifyCost(1) + fortifyCost(2));
    expect(world.fortify(ada, adaHome)).toMatchObject({ ok: false, code: 'max-defence' });
    expect(defence(bobHome)).toBe(0);
    expect(player(bob).income).toBe(INCOME_BY_TIER[1]);
  });

  it('shoots down an enemy ship that tries to dock, and is used up doing it', () => {
    const { world, deltas, ship, ships, holder, defence, wait, fly, ada, bob, adaHome, bobHome } = twoPlayers();
    wait(20_000);
    expect(world.fortify(ada, adaHome)).toEqual({ ok: true });
    const adaShip = ship(ada).id;
    const bobShip = ship(bob).id;
    deltas.length = 0;
    fly(bob, adaHome);

    const battle = deltas.find((d) => d.battles)!;
    expect(battle.battles).toEqual([{ at: adaHome, attacker: bob, defender: ada, by: 'defences', passing: false }]);
    expect(battle.gone).toEqual([bobShip]);
    expect(battle.holdings).toEqual([{ system: adaHome, owner: ada, defence: 0, darkAt: null }]);
    expect(ship(ada)).toMatchObject({ id: adaShip, at: adaHome });
    expect(ships(bob)[0]).toMatchObject({ at: bobHome });
    expect(holder(adaHome)).toBe(ada);
    expect(defence(adaHome)).toBe(0);

    // With the defences gone, the next ship fights the one docked there.
    fly(bob, adaHome);
    expect(deltas.at(-1)!.battles?.[0]).toMatchObject({ by: 'ship' });
  });

  it('cannot be bought while an enemy is docked there', () => {
    const { world, ship, wait, fly, ada, bob, adaHome } = twoPlayers();
    wait(60_000);
    world.move(ada, ship(ada).id, elsewhere(150, adaHome));
    fly(bob, adaHome);
    expect(world.fortify(ada, adaHome)).toMatchObject({ ok: false, code: 'contested' });
  });
});

describe('World: alliances', () => {
  function allies() {
    const game = twoPlayers();
    expect(game.world.ally(game.ada, game.bob)).toEqual({ ok: true });
    expect(game.world.ally(game.bob, game.ada)).toEqual({ ok: true });
    return game;
  }

  it('forms when an offer is accepted, and can be withdrawn or turned down before', () => {
    const { world, player, ada, bob } = twoPlayers();
    expect(world.ally(ada, ada)).toMatchObject({ ok: false, code: 'unknown-player' });
    expect(world.ally(ada, 'p_nobody')).toMatchObject({ ok: false, code: 'unknown-player' });

    world.ally(ada, bob);
    expect(player(ada)).toMatchObject({ offers: [bob], allies: [] });
    world.unally(ada, bob);
    expect(player(ada).offers).toEqual([]);

    world.ally(ada, bob);
    world.unally(bob, ada);
    expect(player(ada).offers).toEqual([]);

    world.ally(ada, bob);
    world.ally(bob, ada);
    expect(player(ada)).toMatchObject({ offers: [], allies: [bob] });
    expect(player(bob)).toMatchObject({ offers: [], allies: [ada] });
  });

  it('lets allies dock together without fighting, claiming or blocking each other', () => {
    const { world, deltas, ship, ships, holder, defence, wait, fly, ada, bob, adaHome } = allies();
    wait(60_000);
    world.fortify(ada, adaHome);
    deltas.length = 0;
    fly(bob, adaHome);
    expect(deltas.some((d) => d.battles)).toBe(false);
    expect(ship(bob)).toMatchObject({ at: adaHome, journey: null, claim: null });
    expect(defence(adaHome)).toBe(1);
    expect(world.build(ada, adaHome)).toEqual({ ok: true });
    expect(ships(ada)).toHaveLength(2);
    wait(CAPTURE_MS * 2);
    expect(holder(adaHome)).toBe(ada);
  });

  it('stops a capture that was under way when the alliance formed', () => {
    const { world, ship, holder, wait, fly, ada, bob, adaHome } = twoPlayers();
    world.move(ada, ship(ada).id, elsewhere(150, adaHome));
    fly(bob, adaHome);
    expect(ship(bob).claim).not.toBeNull();
    world.ally(ada, bob);
    world.ally(bob, ada);
    expect(ship(bob).claim).toBeNull();
    wait(CAPTURE_MS * 2);
    expect(holder(adaHome)).toBe(ada);
  });

  it('turns defences and docked ships on former allies when it ends', () => {
    const { world, deltas, ship, ships, defence, wait, fly, ada, bob, adaHome, bobHome } = allies();
    wait(60_000);
    world.fortify(ada, adaHome);
    fly(bob, adaHome);
    const adaShip = ship(ada).id;
    deltas.length = 0;
    expect(world.unally(bob, ada)).toEqual({ ok: true });

    // Bob's visiting ship is shot down by the defences before it can fight Ada's.
    const ended = deltas.at(-1)!;
    expect(ended.battles).toEqual([{ at: adaHome, attacker: bob, defender: ada, by: 'defences', passing: false }]);
    expect(ended.players?.map((p) => p.allies)).toEqual([[], []]);
    expect(ship(ada).id).toBe(adaShip);
    expect(defence(adaHome)).toBe(0);
    expect(ships(bob)[0]).toMatchObject({ at: bobHome });

    // They are enemies again: the next visit is a fight.
    fly(bob, adaHome);
    expect(deltas.at(-1)!.battles?.[0]).toMatchObject({ by: 'ship', attacker: bob });
  });

  it('starts a capture when a former ally is left alone at the other\u2019s system', () => {
    const { world, ship, holder, wait, fly, ada, bob, adaHome } = allies();
    world.move(ada, ship(ada).id, elsewhere(150, adaHome));
    fly(bob, adaHome);
    expect(ship(bob).claim).toBeNull();
    world.unally(ada, bob);
    expect(ship(bob).claim).toMatchObject({ doneAt: ship(bob).claim!.startedAt + CAPTURE_MS });
    wait(CAPTURE_MS);
    expect(holder(adaHome)).toBe(bob);
  });
});

describe('World: supply', () => {
  // Six systems in a row on one lane, too far apart to jump between except
  // along it. Ada starts at one end and Bob at the other.
  const line = {
    ...galaxy,
    systems: ['a', 'c', 'd', 'e', 'f', 'b'].map((id, i) => ({ ...galaxy.systems[0]!, id, name: id.toUpperCase(), gx: i * 3, gy: 0, tier: i === 0 || i === 5 ? 1 : 4 })),
    lanes: [{ ...galaxy.lanes[0]!, id: 'line', kind: 'major', via: ['a', 'c', 'd', 'e', 'f', 'b'] }],
  } as GalaxyData;

  function onTheLine(store?: Store) {
    const game = twoPlayers(store, line);
    expect([game.adaHome, game.bobHome]).toEqual(['a', 'b']);
    const darkAt = (system: string) => game.world.snapshot().holdings.find((h) => h.system === system)!.darkAt;
    /** Sends one ship and waits for it to dock. */
    const send = (playerId: string, shipId: string, to: string) => {
      expect(game.world.move(playerId, shipId, to)).toEqual({ ok: true });
      const journey = game.ships(playerId).find((s) => s.id === shipId)!.journey!;
      game.wait(journey.stops.at(-1)!.at - game.clock.now);
    };
    /** Ada builds a second ship and claims D with it, skipping C. Returns her two ships' ids. */
    const reachD = (): [string, string] => {
      game.wait((shipCost(1) / INCOME_BY_TIER[1]!) * 1000);
      expect(game.world.build(game.ada, 'a')).toEqual({ ok: true });
      const [first, second] = game.ships(game.ada).map((s) => s.id).sort() as [string, string];
      send(game.ada, second, 'd');
      game.wait(CLAIM_MS);
      expect(game.holder('d')).toBe(game.ada);
      return [first, second];
    };
    /** Then she claims C too, so A, C and D form a chain, and brings both ships home. */
    const chain = (): [string, string] => {
      const [first, second] = reachD();
      send(game.ada, first, 'c');
      game.wait(CLAIM_MS);
      send(game.ada, first, 'a');
      send(game.ada, second, 'a');
      expect([darkAt('a'), darkAt('c'), darkAt('d')]).toEqual([null, null, null]);
      return [first, second];
    };
    return { ...game, darkAt, send, reachD, chain };
  }

  it("makes a player's first system their capital", () => {
    const { player, ada, bob } = onTheLine();
    expect(player(ada).capital).toBe('a');
    expect(player(bob).capital).toBe('b');
  });

  it('runs a cut-off system on its reserves, then turns it dark until it is linked up', () => {
    const { world, clock, player, wait, darkAt, send, reachD, ada } = onTheLine();
    const [first] = reachD();
    // D is not next to anything of Ada's: it pays only until its reserves run out.
    expect(darkAt('d')).toBe(clock.now + STOCKPILE_MS);
    expect(player(ada).income).toBe(INCOME_BY_TIER[1]! + INCOME_BY_TIER[4]!);
    wait(STOCKPILE_MS - 1);
    expect(player(ada).income).toBe(INCOME_BY_TIER[1]! + INCOME_BY_TIER[4]!);
    wait(1);
    expect(player(ada).income).toBe(INCOME_BY_TIER[1]!);
    expect(world.build(ada, 'd')).toMatchObject({ ok: false, code: 'cut-off' });
    expect(world.fortify(ada, 'd')).toMatchObject({ ok: false, code: 'cut-off' });

    // Claiming C joins D to the capital, and both pay.
    send(ada, first, 'c');
    wait(CLAIM_MS);
    expect([darkAt('c'), darkAt('d')]).toEqual([null, null]);
    expect(player(ada).income).toBe(INCOME_BY_TIER[1]! + INCOME_BY_TIER[4]! * 2);
    expect(world.fortify(ada, 'd')).toEqual({ ok: true });
  });

  it('pays for exactly the time a system was supplied', () => {
    const { clock, player, wait, reachD, ada } = onTheLine();
    reachD();
    const start = creditsAt(player(ada), clock.now);
    wait(STOCKPILE_MS + 10_000);
    const earned = creditsAt(player(ada), clock.now) - start;
    expect(earned).toBeCloseTo((INCOME_BY_TIER[1]! * (STOCKPILE_MS + 10_000) + INCOME_BY_TIER[4]! * STOCKPILE_MS) / 1000);
  });

  it('lets an enemy ship docked on the chain cut off what lies beyond it', () => {
    const { world, clock, ship, wait, darkAt, send, chain, ada, bob } = onTheLine();
    chain();
    send(bob, ship(bob).id, 'c');
    // C itself is still reached from the capital, but passes nothing on to D.
    expect([darkAt('a'), darkAt('c'), darkAt('d')]).toEqual([null, null, clock.now + STOCKPILE_MS]);
    // Bob leaves before he has taken C, and the chain is whole again.
    wait(CAPTURE_MS / 2);
    send(bob, ship(bob).id, 'e');
    expect(world.snapshot().holdings.find((h) => h.system === 'c')!.owner).toBe(ada);
    expect(darkAt('d')).toBeNull();
  });

  it('leaves a dark system undefended and as quick to take as a free one', () => {
    const { world, deltas, ship, holder, defence, wait, darkAt, send, chain, ada, bob } = onTheLine();
    chain();
    expect(world.fortify(ada, 'd')).toEqual({ ok: true });
    send(bob, ship(bob).id, 'c');
    wait(CAPTURE_MS);
    expect(holder('c')).toBe(bob);
    wait(STOCKPILE_MS);
    expect(darkAt('d')).not.toBeNull();

    deltas.length = 0;
    send(bob, ship(bob).id, 'd');
    expect(deltas.some((d) => d.battles)).toBe(false);
    expect(defence('d')).toBe(1);
    expect(ship(bob).claim).toMatchObject({ doneAt: ship(bob).claim!.startedAt + CLAIM_MS });
    wait(CLAIM_MS);
    expect(holder('d')).toBe(bob);
    expect(defence('d')).toBe(0);
  });

  it('carries supply through an ally\'s systems', () => {
    const { world, ship, wait, darkAt, send, reachD, ada, bob } = onTheLine();
    // Bob takes C and goes home; Ada then claims D beyond it.
    send(bob, ship(bob).id, 'c');
    wait(CLAIM_MS);
    send(bob, ship(bob).id, 'b');
    reachD();
    expect(darkAt('d')).not.toBeNull();
    world.ally(ada, bob);
    world.ally(bob, ada);
    expect(darkAt('d')).toBeNull();
    world.unally(ada, bob);
    expect(darkAt('d')).not.toBeNull();
  });

  it('charges to move a capital, and not to a system that has gone dark', () => {
    const { world, clock, player, wait, darkAt, send, reachD, ada } = onTheLine();
    const [first] = reachD();
    expect(world.setCapital(ada, 'e')).toMatchObject({ ok: false, code: 'not-yours' });
    // D is cut off but still on its reserves: only the price stands in the way.
    expect(world.setCapital(ada, 'd')).toMatchObject({ ok: false, code: 'too-poor' });
    wait(STOCKPILE_MS);
    expect(world.setCapital(ada, 'd')).toMatchObject({ ok: false, code: 'cut-off' });
    send(ada, first, 'c');
    wait(CLAIM_MS);
    wait(((RELOCATE_COST + 50) / INCOME_BY_TIER[1]!) * 1000);
    const before = creditsAt(player(ada), clock.now);
    expect(world.setCapital(ada, 'd')).toEqual({ ok: true });
    expect(player(ada).capital).toBe('d');
    expect(creditsAt(player(ada), clock.now)).toBeCloseTo(before - RELOCATE_COST);
    expect([darkAt('a'), darkAt('c'), darkAt('d')]).toEqual([null, null, null]);
    expect(world.setCapital(ada, 'd')).toEqual({ ok: true });
    expect(creditsAt(player(ada), clock.now)).toBeCloseTo(before - RELOCATE_COST);
  });

  it('lets a player move their capital out of a blockade while reserves last', () => {
    const { world, ship, player, wait, darkAt, send, chain, ada, bob } = onTheLine();
    chain();
    wait((RELOCATE_COST / INCOME_BY_TIER[1]!) * 1000);
    // Bob docks at C, between D and the capital.
    send(bob, ship(bob).id, 'c');
    expect(darkAt('d')).not.toBeNull();
    expect(world.setCapital(ada, 'd')).toEqual({ ok: true });
    expect(player(ada).capital).toBe('d');
    // Now D is the capital, and A is what lies beyond the blockade.
    expect([darkAt('d'), darkAt('a')]).toEqual([null, expect.any(Number)]);
  });

  it('sends a player whose capital falls into exile until they plant a new one', () => {
    const { world, clock, ship, player, holder, wait, fly, ada, bob, adaHome } = twoPlayers();
    // Ada's only ship claims a far-off system while Bob takes her home.
    const outpost = elsewhere(150, adaHome);
    fly(ada, outpost);
    wait(CLAIM_MS);
    expect(holder(outpost)).toBe(ada);
    fly(bob, adaHome);
    wait(CAPTURE_MS);
    expect(holder(adaHome)).toBe(bob);
    expect(player(ada).capital).toBeNull();
    expect(world.snapshot().holdings.find((h) => h.system === outpost)!.darkAt).not.toBeNull();

    // Planting a capital after losing one costs nothing.
    const credits = creditsAt(player(ada), clock.now);
    expect(world.setCapital(ada, outpost)).toEqual({ ok: true });
    expect(player(ada).capital).toBe(outpost);
    expect(creditsAt(player(ada), clock.now)).toBeCloseTo(credits);
    expect(world.snapshot().holdings.find((h) => h.system === outpost)!.darkAt).toBeNull();
    expect(ship(ada).at).toBe(outpost);
  });

  it('makes the next system an exile claims their capital', () => {
    const { world, ship, player, wait, fly, ada, bob, adaHome } = twoPlayers();
    world.move(ada, ship(ada).id, elsewhere(150, adaHome));
    fly(bob, adaHome);
    wait(CAPTURE_MS);
    expect(player(ada).capital).toBeNull();
    const next = elsewhere(151, adaHome);
    fly(ada, next);
    wait(CLAIM_MS);
    expect(player(ada).capital).toBe(next);
  });

  it('starts each new player as far from the others as it can', () => {
    const { world, ship, ada, bob, adaHome, bobHome } = twoPlayers();
    const carol = world.join(undefined, 'Carol').playerId;
    const graph = buildRouteGraph(galaxy);
    const fields = [travelHoursFrom(graph, adaHome)!, travelHoursFrom(graph, bobHome)!];
    const nearest = (id: string) => Math.min(...fields.map((hours) => hours[graph.index.get(id)!]!));
    const free = galaxy.systems.filter((s) => s.tier === 1 && s.id !== adaHome && s.id !== bobHome);
    expect(nearest(ship(carol).at)).toBe(Math.max(...free.map((s) => nearest(s.id))));
    expect(fields[0]![graph.index.get(bobHome)!]).toBe(Math.max(...galaxy.systems.filter((s) => s.tier === 1).map((s) => fields[0]![graph.index.get(s.id)!]!)));
    expect([ada, bob]).not.toContain(carol);
  });

  it('keeps cut-off and dark systems as they were across a restart', () => {
    const store = new SqliteStore(':memory:');
    const { world, clock, wait, reachD } = onTheLine(store);
    reachD();
    wait(STOCKPILE_MS / 2);
    const restarted = () => {
      const state = new World(line, store, () => clock.now, () => 0).snapshot();
      return { ...state, players: state.players.map((p) => ({ ...p, online: true })) };
    };
    expect(world.snapshot().holdings.find((h) => h.system === 'd')!.darkAt).toBeGreaterThan(clock.now);
    expect(restarted()).toEqual(world.snapshot());
    wait(STOCKPILE_MS);
    expect(world.snapshot().players[0]!.income).toBe(INCOME_BY_TIER[1]!);
    expect(restarted()).toEqual(world.snapshot());
    store.close();
  });

  it('gives a capital to players saved before capitals existed', () => {
    const store = new MemoryStore();
    const { world, clock, ada } = onTheLine(store);
    world.tick();
    store.accounts.get(ada)!.capital = null;
    const later = new World(line, store, () => clock.now, () => 0);
    expect(later.snapshot().players.find((p) => p.id === ada)!.capital).toBe('a');
  });
});

describe('World: pace', () => {
  it('stretches every duration and slows income by the same factor', () => {
    const clock = { now: 1_000_000 };
    const world = new World(galaxy, new MemoryStore(), () => clock.now, () => 0, 10);
    const quick = new World(galaxy, new MemoryStore(), () => clock.now, () => 0);
    const [slowId, quickId] = [world.join(undefined, 'Ada').playerId, quick.join(undefined, 'Ada').playerId];
    const slowShip = world.snapshot().ships[0]!;
    const quickShip = quick.snapshot().ships[0]!;
    expect(slowShip.at).toBe(quickShip.at);
    expect(slowShip.claim).toMatchObject({ doneAt: clock.now + CLAIM_MS * 10 });

    clock.now += CLAIM_MS * 10;
    world.tick();
    quick.tick();
    expect(world.snapshot().players[0]!.income).toBe(INCOME_BY_TIER[1]! / 10);
    const to = elsewhere(40, slowShip.at);
    world.move(slowId, slowShip.id, to);
    quick.move(quickId, quickShip.id, to);
    const span = (w: World) => w.snapshot().ships[0]!.journey!.stops.at(-1)!.at - clock.now;
    expect(span(world) / span(quick)).toBeCloseTo(10, 2);
  });
});

describe('World: saving', () => {
  it('keeps players, journeys, holdings and credits across a restart', () => {
    const store = new SqliteStore(':memory:');
    const first = setup(store);
    const { playerId, token } = first.world.join(undefined, 'Ada');
    const home = first.ship(playerId).at;
    first.wait(CLAIM_MS + 20_000);
    expect(first.world.build(playerId, home)).toEqual({ ok: true });
    first.world.move(playerId, first.ships(playerId)[0]!.id, elsewhere(60, home));
    const before = first.world.snapshot();

    const second = new World(galaxy, store, () => first.clock.now + 500);
    expect(second.join(token, undefined).playerId).toBe(playerId);
    const after = second.snapshot();
    expect(after.holdings).toEqual(before.holdings);
    expect(after.ships.sort((a, b) => a.id.localeCompare(b.id))).toEqual(before.ships.sort((a, b) => a.id.localeCompare(b.id)));
    expect(after.players[0]).toMatchObject({ name: 'Ada', online: true, income: INCOME_BY_TIER[1], credits: before.players[0]!.credits, asOf: before.players[0]!.asOf });
    store.close();
  });

  it('keeps defences and alliances across a restart', () => {
    const store = new SqliteStore(':memory:');
    const first = twoPlayers(store);
    const carol = first.world.join(undefined, 'Carol').playerId;
    first.wait(60_000);
    first.world.fortify(first.ada, first.adaHome);
    first.world.fortify(first.ada, first.adaHome);
    first.world.ally(first.ada, first.bob);
    first.world.ally(first.bob, first.ada);
    first.world.ally(carol, first.ada);

    const second = new World(galaxy, store, () => first.clock.now);
    const after = second.snapshot();
    expect(after.holdings.find((h) => h.system === first.adaHome)).toEqual({ system: first.adaHome, owner: first.ada, defence: 2, darkAt: null });
    expect(after.players.find((p) => p.id === first.ada)).toMatchObject({ allies: [first.bob], offers: [] });
    expect(after.players.find((p) => p.id === first.bob)).toMatchObject({ allies: [first.ada], offers: [] });
    expect(after.players.find((p) => p.id === carol)).toMatchObject({ allies: [], offers: [first.ada] });
    store.close();
  });
});

describe('parseClientMessage', () => {
  it('accepts well-formed messages and drops unknown fields', () => {
    expect(parseClientMessage('{"type":"move","ship":"s_1","to":"abc","extra":1}')).toEqual({ type: 'move', ship: 's_1', to: 'abc' });
    expect(parseClientMessage('{"type":"build","at":"abc"}')).toEqual({ type: 'build', at: 'abc' });
    expect(parseClientMessage('{"type":"fortify","at":"abc","level":3}')).toEqual({ type: 'fortify', at: 'abc' });
    expect(parseClientMessage('{"type":"capital","at":"abc"}')).toEqual({ type: 'capital', at: 'abc' });
    expect(parseClientMessage('{"type":"ally","with":"p_1"}')).toEqual({ type: 'ally', with: 'p_1' });
    expect(parseClientMessage('{"type":"unally","with":"p_1"}')).toEqual({ type: 'unally', with: 'p_1' });
    expect(parseClientMessage('{"type":"hello","version":1}')).toEqual({ type: 'hello', version: 1, token: undefined, name: undefined });
  });

  it('rejects anything malformed', () => {
    for (const raw of ['', 'nope', '[]', 'null', '{"type":"move"}', '{"type":"move","to":"abc"}', '{"type":"move","ship":"s","to":5}', '{"type":"build"}', '{"type":"fortify","at":7}', '{"type":"ally"}', '{"type":"unally","with":""}', '{"type":"hello"}', '{"type":"teleport","to":"abc"}', `{"type":"move","ship":"s","to":"${'x'.repeat(2000)}"}`]) {
      expect(parseClientMessage(raw)).toBeNull();
    }
  });
});
