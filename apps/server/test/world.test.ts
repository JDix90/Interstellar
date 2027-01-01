import { describe, expect, it } from 'vitest';
import {
  EXPECTED,
  type PartKind,
  isStronghold,
  type Stock,
  GUARD_MS,
  SCAN_MS,
  canSettle,
  BASE_FLEET,
  DEPOT_HULL,
  MEND_MS,
  MOST_FLEET,
  RAID_STOCK,
  START_CREDITS,
  START_STOCK,
  cityAt,
  depotPost,
  isPost,
  resourcesAt,
  workKindsAt,
  workMs,
  drawnBy,
  isRaider,
  upkeepAt,
  workPrice,
  YIELD,
  type Work,
  type WorkKind,
  type Works,
  hasSettlers,
  ORBIT,
  systemDetail,
  type Scans,
  DEFAULT_LIVERY,
  FITS,
  REFIT_COST,
  ANVIL_SHIPS,
  ENTRY_RADIUS,
  FIELD_STEP_MS,
  SHIP_HULL,
  populationOf,
  planJourney,
  wardenPosts,
  WARDENS,
  Field,
  RAIDER_ORBIT,
  RAIDER_RETURN_MS,
  wardenKindOf,
  type FieldUnit,
  type FieldView,
  ALLY_TRUST,
  GIFT_COST,
  TRADE_SHARE,
  peopleOf,
  economyOf,
  shipPrice,
  type Craft,
  type Trust,
  type SiteKind,
  outskirtsOf,
  COMPASS_TIME,
  MAX_FLEET,
  RELICS,
  BATTERY,
  batteryPosts,
  repairCost,
  CLAIM_MS,
  MAX_DEFENCE,
  RELOCATE_COST,
  SPACING,
  RENOWN_BY_TIER,
  STOCKPILE_MS,
  CALM_MS,
  GATHER_MS,
  LANDFALL_LIMIT_MS,
  WARNING_MS,
  breakerMuster,
  isBreaker,
  MAX_STAYING,
  WILD_DAMAGE,
  WILD_HULL,
  wreckWorth,
  type WardenKind,
  type Wild,
  WATCH_CYCLE_MS,
  WATCH_WINDOW_MS,
  siegeEndsAt,
  creditsAt,
  stockAt,
  fortifyCost,
  generateGalaxy,
  journeyProgress,
  parseClientMessage,
  shipCost,
  buildRouteGraph,
  travelHoursFrom,
  type Economy,
  type Fit,
  type GalaxyData,
  type Relic,
  type RelicPower,
  type Ship,
  type StarSystem,
  runningCost,
} from '@galaxy/shared';
import { MemoryStore, SqliteStore, type Store } from '../src/store.ts';
import { IDLER_MS, World, type Delta } from '../src/world.ts';

/** The map most of these tests are played on. No system has an economy, a terrain or a population, so that prices, pay and wardens are the plain ones for its tier; those that need one put it there. */
const galaxy: GalaxyData = (() => {
  const map = generateGalaxy(7, 200);
  return { ...map, systems: map.systems.map((s) => ({ ...s, facts: { ...s.facts!, economy: '', terrain: '', population: '' } })) };
})();
const tierOf = (id: string) => galaxy.systems.find((s) => s.id === id)!.tier;
/** What a system of each tier (index 1 to 4) pays, if nothing says how many live there. */
const INCOME_BY_TIER = [0, 1, 2, 3, 4].map((tier) => populationOf({ tier } as StarSystem).pays);
const buildMs = (id: string) => populationOf(galaxy.systems.find((s) => s.id === id) ?? ({ tier: 1 } as StarSystem)).buildMs;
/** How long a docked ship would take to a system. */
const travelMs = (ship: Ship, to: string) => planJourney(buildRouteGraph(galaxy), ship.at, to, 0)!.stops.at(-1)!.at;
/** Gives a player credits, for tests that are not about earning them. */
const fund = (world: World, playerId: string, credits = 1000) => {
  const account = (world as unknown as { accounts: Map<string, { credits: number; stock: Stock }> }).accounts.get(playerId)!;
  account.credits += credits;
  account.stock = { ore: 500, fuel: 500, food: 500 };
};
/** The time a world's clock shows. */
/** Puts a shipyard at a system, with the city it is part of. */
const giveYard = (world: World, map: GalaxyData, at: string) => {
  const main = systemDetail(map.seed, map.systems.find((s) => s.id === at)!).bodies.findIndex((body) => body.main);
  const plain = { level: 1, doneAt: null, hurt: false, mendsAt: null };
  (world as unknown as { changeWorks(system: string, change: { works: Work[] }, t: number): void }).changeWorks(at, { works: [{ ...plain, body: main, kind: 'city' }, { ...plain, body: ORBIT, kind: 'shipyard' }] }, clock0(world));
};
const clock0 = (world: World) => (world as unknown as { now: () => number }).now();

function setup(store: Store = new MemoryStore(), map: GalaxyData = galaxy, tides = false) {
  const clock = { now: 1_000_000 };
  // Always taking the first candidate makes spawn points predictable.
  const world = new World(map, store, () => clock.now, () => 0, 1, tides);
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
    /** Has a ship built, and waits for it. */
    raise(playerId: string, at: string, fit?: Fit) {
      fund(world, playerId);
      expect(world.build(playerId, at, fit)).toEqual({ ok: true });
      view.wait(buildMs(at));
    },
    /** Waits for a player's ship to finish the claim or siege it is on. */
    sit(playerId: string) {
      view.wait(view.ship(playerId).claim!.doneAt - clock.now);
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

  it('paints a pilot\'s ships for everyone to see, keeps it, and holds back what is not earned', () => {
    const store = new SqliteStore(':memory:');
    const { world, clock } = setup(store);
    const ada = world.join(undefined, 'Ada').playerId;
    const bob = world.join(undefined, 'Bob').playerId;
    const liveryOf = (of: World, id: string) => of.snapshot().players.find((p) => p.id === id)!.livery;
    expect(liveryOf(world, ada)).toEqual(DEFAULT_LIVERY);
    const seen: Delta[] = [];
    world.onDelta = (delta) => seen.push(delta);
    const livery = { hull: 'plum', trim: 'lime', mark: 'checks', fins: 'crest' };
    expect(world.paint(ada, livery)).toEqual({ ok: true });
    expect(seen.flatMap((delta) => delta.players ?? []).map((p) => [p.id, p.livery])).toEqual([[ada, livery]]);
    expect(world.paint(ada, { ...livery, trim: 'tideglass' })).toMatchObject({ ok: false, code: 'not-earned' });
    expect(world.paint('p_nobody', livery)).toMatchObject({ ok: false, code: 'not-joined' });
    const again = new World(galaxy, store, () => clock.now, () => 0, 1, false);
    expect(liveryOf(again, ada)).toEqual(livery);
    expect(liveryOf(again, bob)).toEqual(DEFAULT_LIVERY);
    store.close();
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
    expect(creditsAt(player(playerId), clock.now)).toBeCloseTo(0);
    wait(buildMs(home));
    expect(ships(playerId)).toHaveLength(2);
    // Sorting by id lists the fleet oldest first, which is how the client numbers ships.
    expect(ships(playerId).map((s) => s.id).sort()[0]).toBe(first);
    expect(ships(playerId).every((s) => s.at === home && !s.journey && !s.claim)).toBe(true);
    // The next one costs more.
    wait((cost / INCOME_BY_TIER[1]!) * 1000);
    expect(world.build(playerId, home)).toMatchObject({ ok: false, code: 'too-poor' });
  });
});

/** Two players, each holding a home system with one ship docked at it. */
function twoPlayers(store?: Store, map?: GalaxyData, tides = false) {
  const game = setup(store, map, tides);
  const ada = game.world.join(undefined, 'Ada').playerId;
  const bob = game.world.join(undefined, 'Bob').playerId;
  game.wait(CLAIM_MS);
  const adaHome = game.ship(ada).at;
  const bobHome = game.ship(bob).at;
  expect(game.holder(adaHome)).toBe(ada);
  expect(game.holder(bobHome)).toBe(bob);
  return { ...game, ada, bob, adaHome, bobHome };
}

/** The same map with a population given to some systems. */
const peopled = (given: Record<string, string>): GalaxyData => ({ ...galaxy, systems: galaxy.systems.map((s) => (given[s.id] ? { ...s, facts: { ...s.facts!, population: given[s.id]! } } : s)) });

describe('World: population and building', () => {
  it('takes time to build a ship, counting it towards the fleet and its price', () => {
    const { world, clock, deltas, ships, player, wait, ada, adaHome } = twoPlayers();
    const news: string[] = [];
    world.onNews = (_to, text) => news.push(text);
    fund(world, ada);
    deltas.length = 0;
    const credits = () => creditsAt(player(ada), clock.now);
    const had = credits();
    expect(world.build(ada, adaHome)).toEqual({ ok: true });
    expect(credits()).toBeCloseTo(had - shipCost(1));
    const [build] = world.snapshot().builds;
    expect(build).toMatchObject({ owner: ada, at: adaHome, fit: 'cutter', startedAt: clock.now, doneAt: clock.now + buildMs(adaHome) });
    expect(deltas.at(-1)!.builds).toEqual([build]);

    wait(buildMs(adaHome) - 1);
    expect(ships(ada)).toHaveLength(1);
    wait(1);
    expect(ships(ada)).toHaveLength(2);
    expect(ships(ada).find((s) => s.id === build!.id)).toMatchObject({ at: adaHome, fit: 'cutter', journey: null, claim: null });
    expect(world.snapshot().builds).toEqual([]);
    expect(deltas.at(-1)!.unbuilt).toEqual([build!.id]);
    expect(news.at(-1)).toMatch(/^Your new Cutter is ready at /);
  });

  it('queues more ships at a system, each paid for at once and begun when the one before it is done', () => {
    const store = new SqliteStore(':memory:');
    const { world, clock, ships, player, wait, ada, bob, adaHome, bobHome } = twoPlayers(store);
    const each = buildMs(adaHome);
    fund(world, ada);
    const had = creditsAt(player(ada), clock.now);
    for (let i = 0; i < 3; i++) expect(world.build(ada, adaHome)).toEqual({ ok: true });
    expect(creditsAt(player(ada), clock.now)).toBeCloseTo(had - shipCost(1) - shipCost(2) - shipCost(3));
    const start = clock.now;
    expect(world.snapshot().builds.map((b) => [b.startedAt - start, b.doneAt - start])).toEqual([[0, each], [each, each * 2], [each * 2, each * 3]]);
    // Another pilot's yard is their own, and a restart keeps the queue.
    fund(world, bob);
    expect(world.build(bob, bobHome)).toEqual({ ok: true });
    expect(world.snapshot().builds.at(-1)!.startedAt).toBe(start);
    expect(new World(galaxy, store, () => clock.now, () => 0, 1, false).snapshot().builds.filter((b) => b.owner === ada)).toEqual(world.snapshot().builds.filter((b) => b.owner === ada));
    wait(each);
    expect(ships(ada)).toHaveLength(2);
    // However long the server sleeps, the rest are done in their turn.
    wait(each * 10);
    expect(ships(ada)).toHaveLength(4);
    store.close();
  });

  it('counts queued ships towards the most a fleet can have', () => {
    const { world, ada, adaHome } = twoPlayers();
    fund(world, ada, 4000);
    for (let i = 1; i < MAX_FLEET; i++) expect(world.build(ada, adaHome)).toEqual({ ok: true });
    expect(world.build(ada, adaHome)).toMatchObject({ ok: false, code: 'fleet-full' });
  });

  it('keeps a queue waiting behind a ship that is held, and loses all of it with the system', () => {
    const { world, clock, ship, ships, wait, sit, ada, bob, adaHome, bobHome } = twoPlayers();
    const news: string[] = [];
    world.onNews = (to, text) => to === ada && news.push(text);
    const each = buildMs(adaHome);
    fund(world, ada);
    world.move(ada, ship(ada).id, elsewhere(150, adaHome));
    const come = () => {
      const arrival = travelMs(ship(bob), adaHome);
      world.move(bob, ship(bob).id, adaHome);
      wait(arrival - 1000);
      for (let i = 0; i < 3; i++) expect(world.build(ada, adaHome)).toEqual({ ok: true });
      wait(1000);
    };
    come();
    wait(each * 2 + 500);
    expect(ships(ada)).toHaveLength(1);
    // He goes, the first is done at once, and the next takes its full time from then.
    world.move(bob, ship(bob).id, bobHome);
    world.tick();
    expect(ships(ada)).toHaveLength(2);
    expect(world.snapshot().builds.map((b) => b.doneAt - clock.now)).toEqual([each, each * 2]);
    wait(each * 2);
    expect(ships(ada)).toHaveLength(4);

    for (const { id } of ships(ada)) world.move(ada, id, elsewhere(150, adaHome));
    wait(ship(bob).journey ? ship(bob).journey!.stops.at(-1)!.at - clock.now : 0);
    come();
    sit(bob);
    expect(world.snapshot().builds).toEqual([]);
    expect(news.at(-1)).toMatch(/The 3 ships ordered there are lost\.$/);
  });

  it('cancels a ship for three quarters of what was paid, and moves up those behind it', () => {
    const store = new SqliteStore(':memory:');
    const { world, clock, ships, player, deltas, wait, ada, bob, adaHome } = twoPlayers(store);
    const each = buildMs(adaHome);
    fund(world, ada);
    for (let i = 0; i < 4; i++) world.build(ada, adaHome);
    const [first, second, third, fourth] = world.snapshot().builds;
    expect([first, second, third, fourth].map((b) => b!.paid)).toEqual([50, 100, 150, 200]);
    const start = clock.now;
    const credits = () => creditsAt(player(ada), clock.now);
    const left = () => world.snapshot().builds.map((b) => [b.id, b.startedAt - start, b.doneAt - start]);
    expect(world.cancel(bob, first!.id)).toMatchObject({ ok: false, code: 'unknown-build' });

    // One in the middle: the one being built is not disturbed.
    wait(each / 2);
    let before = credits();
    deltas.length = 0;
    expect(world.cancel(ada, second!.id)).toEqual({ ok: true });
    expect(credits() - before).toBeCloseTo(75);
    expect(left()).toEqual([[first!.id, 0, each], [third!.id, each, each * 2], [fourth!.id, each * 2, each * 3]]);
    expect(deltas.flatMap((d) => d.unbuilt ?? [])).toEqual([second!.id]);
    expect(deltas.flatMap((d) => d.builds ?? []).map((b) => b.id)).toEqual([third!.id, fourth!.id]);
    // It cannot be cancelled twice, and leaves room for another at the lower price.
    expect(world.cancel(ada, second!.id)).toMatchObject({ ok: false, code: 'unknown-build' });

    // The one at the front: the next starts now, from the beginning.
    before = credits();
    expect(world.cancel(ada, first!.id)).toEqual({ ok: true });
    expect(credits() - before).toBeCloseTo(38);
    expect(left()).toEqual([[third!.id, each / 2, each * 1.5], [fourth!.id, each * 1.5, each * 2.5]]);
    // A restart remembers the order and what was paid.
    expect(new World(galaxy, store, () => clock.now, () => 0, 1, false).snapshot().builds).toEqual(world.snapshot().builds);
    wait(each);
    expect(ships(ada)).toHaveLength(2);
    expect(world.cancel(ada, third!.id)).toMatchObject({ ok: false, code: 'unknown-build' });
    store.close();
  });

  it('starts the next ship afresh when a finished one that is held is cancelled', () => {
    const { world, clock, ship, ships, wait, ada, bob, adaHome, bobHome } = twoPlayers();
    const each = buildMs(adaHome);
    fund(world, ada);
    world.move(ada, ship(ada).id, elsewhere(150, adaHome));
    const arrival = travelMs(ship(bob), adaHome);
    world.move(bob, ship(bob).id, adaHome);
    wait(arrival - 1000);
    for (let i = 0; i < 3; i++) world.build(ada, adaHome);
    wait(each * 1.5);
    const [held] = world.snapshot().builds;
    expect(world.cancel(ada, held!.id)).toEqual({ ok: true });
    expect(world.snapshot().builds.map((b) => [b.startedAt - clock.now, b.doneAt - clock.now])).toEqual([[0, each], [each, each * 2]]);
    world.move(bob, ship(bob).id, bobHome);
    wait(each);
    expect(ships(ada)).toHaveLength(2);
  });

  it('lets only one ship be cancelled while enemies are at the system, until they have gone', () => {
    const store = new SqliteStore(':memory:');
    const { world, clock, ship, deltas, wait, ada, bob, adaHome, bobHome } = twoPlayers(store);
    fund(world, ada, 3000);
    world.move(ada, ship(ada).id, elsewhere(150, adaHome));
    const visit = () => {
      const arrival = travelMs(ship(bob), adaHome);
      world.move(bob, ship(bob).id, adaHome);
      wait(arrival - 1000);
      while (world.snapshot().builds.length < 4) expect(world.build(ada, adaHome)).toEqual({ ok: true });
      return () => wait(1000);
    };
    const ids = () => world.snapshot().builds.map((b) => b.id);
    const locks = () => world.snapshot().builds.map((b) => b.locked);
    const arrive = visit();
    // Before he is there, as many as she likes.
    expect(world.cancel(ada, ids()[3]!)).toEqual({ ok: true });
    expect(locks()).toEqual([false, false, false]);
    arrive();
    deltas.length = 0;
    expect(world.cancel(ada, ids()[1]!)).toEqual({ ok: true });
    expect(locks()).toEqual([true, true]);
    expect(deltas.at(-1)!.builds!.map((b) => b.locked)).toEqual([true, true]);
    for (const id of ids()) expect(world.cancel(ada, id)).toMatchObject({ ok: false, code: 'locked' });
    // A restart does not give her another.
    const later = new World(galaxy, store, () => clock.now, () => 0, 1, false);
    expect(later.cancel(ada, ids()[0]!)).toMatchObject({ ok: false, code: 'locked' });

    // Once he goes she can again, and the next visit allows one more.
    world.move(bob, ship(bob).id, bobHome);
    expect(locks().every((locked) => !locked)).toBe(true);
    expect(world.cancel(ada, ids()[0]!)).toEqual({ ok: true });
    wait(ship(bob).journey!.stops.at(-1)!.at - clock.now);
    for (const s of world.snapshot().ships) if (s.owner === ada) world.move(ada, s.id, elsewhere(150, adaHome));
    visit()();
    expect(world.cancel(ada, ids()[0]!)).toEqual({ ok: true });
    expect(world.cancel(ada, ids()[0]!)).toMatchObject({ ok: false, code: 'locked' });
    store.close();
  });

  it('loses an unfinished ship with the system it is being built at', () => {
    const { world, ship, ships, holder, wait, sit, ada, bob, adaHome } = twoPlayers();
    const news: string[] = [];
    world.onNews = (to, text) => to === ada && news.push(text);
    fund(world, ada);
    world.move(ada, ship(ada).id, elsewhere(150, adaHome));
    // Bob docks just after the work begins, and besieges the system until it falls.
    const arrival = travelMs(ship(bob), adaHome);
    world.move(bob, ship(bob).id, adaHome);
    wait(arrival - 1000);
    expect(world.build(ada, adaHome)).toEqual({ ok: true });
    wait(1000);
    // Finished, it is held there while his ship is.
    wait(buildMs(adaHome) + 1000);
    expect(holder(adaHome)).toBe(ada);
    expect(world.snapshot().builds).toHaveLength(1);
    expect(ships(ada)).toHaveLength(1);
    sit(bob);
    expect(holder(adaHome)).toBe(bob);
    expect(world.snapshot().builds).toEqual([]);
    expect(news.at(-1)).toMatch(/^You can no longer build at .+\. The Cutter being built there is lost\.$/);
    expect(ships(ada)).toHaveLength(1);
  });

  it('finishes a held ship as soon as the enemy has gone', () => {
    const { world, ship, ships, wait, ada, bob, adaHome, bobHome } = twoPlayers();
    fund(world, ada);
    world.move(ada, ship(ada).id, elsewhere(150, adaHome));
    const arrival = travelMs(ship(bob), adaHome);
    world.move(bob, ship(bob).id, adaHome);
    wait(arrival - 1000);
    world.build(ada, adaHome);
    wait(1000 + buildMs(adaHome));
    expect(ships(ada)).toHaveLength(1);
    world.move(bob, ship(bob).id, bobHome);
    world.tick();
    expect(ships(ada)).toHaveLength(2);
  });

  it('loses an unfinished ship at an ally\'s system when they part there, and keeps one across a restart', () => {
    const store = new SqliteStore(':memory:');
    const { world, clock, ships, wait, ada, bob, adaHome, bobHome } = twoPlayers(store);
    fund(world, ada);
    world.ally(ada, bob);
    world.ally(bob, ada);
    expect(world.build(ada, bobHome)).toEqual({ ok: true });
    wait(1000);
    expect(world.build(ada, adaHome)).toEqual({ ok: true });
    const before = world.snapshot().builds;
    expect(before).toHaveLength(2);
    expect(new World(galaxy, store, () => clock.now, () => 0, 1, false).snapshot().builds).toEqual(before);
    world.unally(bob, ada, bobHome);
    expect(world.snapshot().builds.map((build) => build.at)).toEqual([adaHome]);
    wait(buildMs(adaHome));
    expect(ships(ada).map((s) => s.at)).toEqual([adaHome, adaHome]);
    store.close();
  });

  it('starts everyone at billions while there are such systems, not at the few with more or at a relic', () => {
    const [first, ...rest] = galaxy.systems.filter((s) => s.tier === 1).map((s) => s.id);
    const map = peopled({ [first!]: 'Tens of billions' });
    const game = setup(undefined, map);
    const pilots = Array.from({ length: rest.length + 3 }, (_, i) => game.world.join(undefined, `P${i}`).playerId);
    game.wait(CLAIM_MS);
    const homes = pilots.map((id) => game.player(id).capital!);
    expect(homes).not.toContain(first);
    expect(homes.slice(0, rest.length).sort()).toEqual([...rest].sort());
    expect(new Set(pilots.slice(0, rest.length).map((id) => game.player(id).income))).toEqual(new Set([1]));
    const relics = game.world.snapshot().relics.map((relic) => relic.at);
    expect(relics.length).toBeGreaterThan(0);
    for (const home of homes) expect(relics).not.toContain(home);
  });

  it('pays, guards and builds by population, and trims saved wardens to what there can be', () => {
    const [outpost, city] = galaxy.systems.filter((s) => s.tier === 4).map((s) => s.id) as [string, string];
    const map = peopled({ [outpost]: 'A few outposts', [city]: 'Tens of billions' });
    const store = new MemoryStore();
    store.saveWardens(outpost, 5);
    store.saveWardens(city, 5);
    const clock = { now: 1_000_000 };
    const world = new World(map, store, () => clock.now, () => 0, 1, false, false, true);
    expect(world.snapshot().wardens).toEqual([{ system: outpost, left: 1 }, { system: city, left: 5 }]);
    const ada = world.join(undefined, 'Ada').playerId;
    world.tick();
    const inside = world as unknown as { holdings: Map<string, string>; reprice(owner: string, t: number): void };
    const me = () => world.snapshot().players.find((p) => p.id === ada)!;
    const before = me().income;
    inside.holdings.set(outpost, ada).set(city, ada);
    inside.reprice(ada, clock.now);
    expect(me().income).toBeCloseTo(before + 0.0625 + 1.5);
    fund(world, ada);
    // Ships are built at a shipyard, which needs a city on the main world. A capital has one already.
    expect(world.build(ada, city)).toMatchObject({ ok: false, code: 'no-work' });
    for (const at of [city, outpost]) giveYard(world, map, at);
    expect(world.build(ada, city)).toMatchObject({ ok: true });
    expect(world.build(ada, outpost)).toMatchObject({ ok: true });
    const took = Object.fromEntries(world.snapshot().builds.map((b) => [b.at, b.doneAt - b.startedAt]));
    expect(took).toEqual({ [city]: 6000, [outpost]: 40_000 });
  });
});

describe('World: conflict', () => {
  it('destroys both ships when one arrives where an enemy is docked', () => {
    const { raise, world, deltas, ships, holder, fly, wait, ada, bob, adaHome, bobHome } = twoPlayers();
    const adaShip = ships(ada)[0]!.id;
    const bobShip = ships(bob)[0]!.id;
    deltas.length = 0;
    fly(bob, adaHome);

    const battle = deltas.find((d) => d.battles)!;
    expect(battle.battles).toEqual([{ at: adaHome, attacker: bob, defender: ada, by: 'ship', passing: false, forces: { attacker: { ships: ['cutter'], lost: ['cutter'], guns: 10, hull: 100, hullLeft: 0, fled: false }, defender: { ships: ['cutter'], lost: ['cutter'], guns: 10, hull: 100, hullLeft: 0, fled: false } } }]);
    expect(battle.gone?.sort()).toEqual([adaShip, bobShip].sort());
    // The system did not change hands. Lost ships stay lost: each must build another.
    expect(holder(adaHome)).toBe(ada);
    expect(world.snapshot().ships).toHaveLength(0);
    wait(20_000);
    expect(world.snapshot().ships).toHaveLength(0);
    raise(ada, adaHome);
    raise(bob, bobHome);
    expect(ships(ada)[0]).toMatchObject({ at: adaHome, claim: null });
    expect(ships(bob)[0]).toMatchObject({ at: bobHome, claim: null });
  });

  it('gives a ship only to a player with none and nowhere to build one', () => {
    const { raise, ships, holder, fly, sit, wait, ada, bob, adaHome, bobHome } = twoPlayers();
    // Bob's only ship is lost at Ada's home; hers is lost with it.
    fly(bob, adaHome);
    expect(ships(bob)).toHaveLength(0);
    // Ada builds another and takes Bob's home, the only system he holds.
    wait(20_000);
    raise(ada, adaHome);
    fly(ada, bobHome);
    sit(ada);
    expect(holder(bobHome)).toBe(ada);
    // Bob has nothing left, so he starts again somewhere else.
    expect(ships(bob)).toHaveLength(1);
    expect(ships(bob)[0]!.at).not.toBe(bobHome);
  });

  it('builds at an ally\'s system as well as your own', () => {
    const { raise, world, ships, wait, ada, bob, adaHome, bobHome } = twoPlayers();
    wait(40_000);
    expect(world.build(ada, bobHome)).toMatchObject({ ok: false, code: 'not-yours' });
    world.ally(ada, bob);
    world.ally(bob, ada);
    raise(ada, bobHome);
    expect(ships(ada).map((s) => s.at).sort()).toEqual([adaHome, bobHome].sort());
  });

  it('takes an enemy system by siege, which lasts until its holder\'s next watch is over', () => {
    const { world, clock, ship, holder, player, wait, fly, ada, bob, adaHome } = twoPlayers();
    // Ada's ship leaves home; Bob's arrives while it is away.
    expect(world.move(ada, ship(ada).id, elsewhere(150, adaHome))).toEqual({ ok: true });
    fly(bob, adaHome);
    const ends = siegeEndsAt(player(ada).watch, clock.now, 1);
    expect(ship(bob).claim).toEqual({ startedAt: clock.now, doneAt: ends });
    expect(ends - clock.now).toBeGreaterThanOrEqual(WATCH_WINDOW_MS);
    expect(ends - clock.now).toBeLessThan(WATCH_CYCLE_MS + WATCH_WINDOW_MS);
    wait(ends - clock.now - 1);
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
    expect(battle.battles).toEqual([{ at: 'm', attacker: bob, defender: ada, by: 'ship', passing: true, forces: expect.anything() }]);
    expect(battle.gone?.sort()).toEqual([adaShip, bobShip].sort());
    expect(ships(ada)).toHaveLength(0);
    expect(ships(bob)).toHaveLength(0);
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
    const { world, ship, wait, clock, bob } = twoPlayers(store, row);
    // Bob flies to M, the system next to Ada's home, through X.
    world.move(bob, ship(bob).id, 'm');
    wait(ship(bob).journey!.stops[1]!.at - clock.now);
    expect(store.ships.get(ship(bob).id)!.journey!.passed).toBe(1);
    // A restart must know X is behind him, and not send him through it again.
    const later = new World(row, store, () => clock.now + 1, () => 0, 1, false);
    later.tick();
    expect(later.snapshot().ships.filter((s) => s.owner === bob)[0]!.journey).not.toBeNull();
    expect(store.ships.get(ship(bob).id)!.journey!.passed).toBe(1);
    expect(later.snapshot().ships).toHaveLength(2);
  });
});

describe('World: defences', () => {
  it('sells defence levels for a held system, up to a limit', () => {
    const { world, player, defence, clock, ada, bob, adaHome, bobHome } = twoPlayers();
    expect(world.fortify(ada, adaHome)).toMatchObject({ ok: false, code: 'too-poor' });
    expect(world.fortify(ada, bobHome)).toMatchObject({ ok: false, code: 'not-yours' });
    fund(world, ada);
    const before = creditsAt(player(ada), clock.now);
    for (let level = 0; level < MAX_DEFENCE; level++) expect(world.fortify(ada, adaHome)).toEqual({ ok: true });
    expect(defence(adaHome)).toBe(MAX_DEFENCE);
    expect(before - creditsAt(player(ada), clock.now)).toBe(fortifyCost(0) + fortifyCost(1) + fortifyCost(2));
    expect(world.fortify(ada, adaHome)).toMatchObject({ ok: false, code: 'max-defence' });
    expect(defence(bobHome)).toBe(0);
    expect(player(bob).income).toBe(INCOME_BY_TIER[1]);
  });

  it('fights an enemy ship that arrives by strength, and keeps the damage it takes until it is repaired', () => {
    const { raise, world, clock, player, deltas, ship, ships, holder, defence, fly, ada, bob, adaHome, bobHome } = twoPlayers();
    fund(world, ada);
    expect(world.fortify(ada, adaHome)).toEqual({ ok: true });
    const adaShip = ship(ada).id;
    const bobShip = ship(bob).id;
    deltas.length = 0;
    fly(bob, adaHome);

    const battle = deltas.find((d) => d.battles)!;
    // Her battery and the ship docked there fight it together.
    expect(battle.battles).toMatchObject([{ at: adaHome, attacker: bob, defender: ada, by: 'ship', passing: false, forces: { attacker: { lost: ['cutter'] }, defender: { ships: ['cutter', 'battery'], lost: [] } } }]);
    expect(battle.gone).toEqual([bobShip]);
    expect(ship(ada)).toMatchObject({ id: adaShip, at: adaHome });
    expect(ships(bob)).toHaveLength(0);
    expect(holder(adaHome)).toBe(ada);
    expect(defence(adaHome)).toBe(1);
    expect(world.repair(ada, adaHome)).toMatchObject({ ok: false, code: 'no-damage' });
    raise(bob, bobHome);

    // Alone, the battery still beats one ship, but does not come through whole.
    world.move(ada, adaShip, elsewhere(150, adaHome));
    fly(bob, adaHome);
    const holding = () => world.snapshot().holdings.find((h) => h.system === adaHome)!;
    expect(ships(bob)).toHaveLength(0);
    expect(holding().hulls![0]).toBeLessThan(BATTERY.hull);
    expect(world.repair(bob, adaHome)).toMatchObject({ ok: false, code: 'not-yours' });
    const before = creditsAt(player(ada), clock.now);
    const cost = repairCost(holding().hulls!);
    expect(world.repair(ada, adaHome)).toEqual({ ok: true });
    expect(before - creditsAt(player(ada), clock.now)).toBeCloseTo(cost, 5);
    expect(holding().hulls).toBeUndefined();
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
    const { raise, world, deltas, ship, ships, holder, defence, wait, fly, ada, bob, adaHome } = allies();
    wait(60_000);
    world.fortify(ada, adaHome);
    deltas.length = 0;
    fly(bob, adaHome);
    expect(deltas.some((d) => d.battles)).toBe(false);
    expect(ship(bob)).toMatchObject({ at: adaHome, journey: null, claim: null });
    expect(defence(adaHome)).toBe(1);
    raise(ada, adaHome);
    expect(ships(ada)).toHaveLength(2);
    wait(WATCH_CYCLE_MS * 2);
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
    wait(WATCH_CYCLE_MS * 2);
    expect(holder(adaHome)).toBe(ada);
  });

  it('turns defences and docked ships on former allies when it ends', () => {
    const { raise, world, deltas, ship, ships, defence, wait, fly, ada, bob, adaHome, bobHome } = allies();
    wait(60_000);
    world.fortify(ada, adaHome);
    fly(bob, adaHome);
    const adaShip = ship(ada).id;
    deltas.length = 0;
    // Bob breaks the alliance where his ship sits, so it takes effect there at once.
    expect(world.unally(bob, ada, adaHome)).toEqual({ ok: true });

    // Bob's visiting ship is fought by the defences and Ada's ship together.
    const ended = deltas.at(-1)!;
    expect(ended.rifts).toEqual([{ id: expect.any(String), by: bob, with: ada, origin: adaHome, at: expect.any(Number) }]);
    expect(ended.battles).toMatchObject([{ at: adaHome, attacker: bob, defender: ada, by: 'ship', passing: false, forces: { defender: { ships: ['cutter', 'battery'] } } }]);
    expect(ended.players?.map((p) => p.allies)).toEqual([[], []]);
    expect(ship(ada).id).toBe(adaShip);
    expect(defence(adaHome)).toBe(1);
    expect(ships(bob)).toHaveLength(0);
    wait(20_000);
    raise(bob, bobHome);

    // They are enemies again: the next visit is a fight.
    fly(bob, adaHome);
    expect(deltas.at(-1)!.battles?.[0]).toMatchObject({ by: 'ship', attacker: bob });
  });

  it('starts a capture when a former ally is left alone at the other\u2019s system', () => {
    const { world, ship, holder, sit, fly, ada, bob, adaHome } = allies();
    world.move(ada, ship(ada).id, elsewhere(150, adaHome));
    fly(bob, adaHome);
    expect(ship(bob).claim).toBeNull();
    world.unally(ada, bob, adaHome);
    expect(ship(bob).claim).not.toBeNull();
    sit(bob);
    expect(holder(adaHome)).toBe(bob);
  });
});

  // Six systems in a row on one lane, too far apart to jump between except
  // along it. Ada starts at one end and Bob at the other.
  const line = {
    ...galaxy,
    systems: ['a', 'c', 'd', 'e', 'f', 'b'].map((id, i) => ({ ...galaxy.systems[0]!, id, name: id.toUpperCase(), gx: i * 3, gy: 0, tier: i === 0 || i === 5 ? 1 : 4 })),
    lanes: [{ ...galaxy.lanes[0]!, id: 'line', kind: 'major', via: ['a', 'c', 'd', 'e', 'f', 'b'] }],
  } as GalaxyData;

  function onTheLine(store?: Store, tides = false) {
    const game = twoPlayers(store, line, tides);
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
      game.raise(game.ada, 'a');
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

describe('World: supply', () => {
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
    wait(1000);
    send(bob, ship(bob).id, 'e');
    expect(world.snapshot().holdings.find((h) => h.system === 'c')!.owner).toBe(ada);
    expect(darkAt('d')).toBeNull();
  });

  it('leaves a dark system undefended and as quick to take as a free one', () => {
    const { world, clock, deltas, ship, holder, defence, wait, darkAt, send, chain, ada, bob } = onTheLine();
    chain();
    expect(world.fortify(ada, 'd')).toEqual({ ok: true });
    send(bob, ship(bob).id, 'c');
    wait(ship(bob).claim!.doneAt - clock.now);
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
    // The break starts at Ada's capital and reaches C, one hop away, a little later.
    world.unally(ada, bob, 'a');
    expect(darkAt('d')).toBeNull();
    wait(3100);
    expect(darkAt('d')).not.toBeNull();
  });

  it('charges to move a capital, and not to a system that has gone dark', () => {
    const { world, clock, player, wait, darkAt, send, reachD, ada } = onTheLine();
    const [first] = reachD();
    expect(world.setCapital(ada, 'e')).toMatchObject({ ok: false, code: 'not-yours' });
    // D is cut off but still on its reserves: only the price stands in the way.
    fund(world, ada, -creditsAt(player(ada), clock.now));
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
    const { world, clock, ship, player, holder, wait, sit, fly, ada, bob, adaHome } = twoPlayers();
    // Ada's only ship claims a far-off system while Bob takes her home.
    const outpost = elsewhere(150, adaHome);
    fly(ada, outpost);
    wait(CLAIM_MS);
    expect(holder(outpost)).toBe(ada);
    fly(bob, adaHome);
    sit(bob);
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
    const { world, ship, player, wait, sit, fly, ada, bob, adaHome } = twoPlayers();
    world.move(ada, ship(ada).id, elsewhere(150, adaHome));
    fly(bob, adaHome);
    sit(bob);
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
      const state = new World(line, store, () => clock.now, () => 0, 1, false).snapshot();
      return { ...state, players: state.players.map((p) => ({ ...p, online: true })) };
    };
    expect(world.snapshot().holdings.find((h) => h.system === 'd')!.darkAt).toBeGreaterThan(clock.now);
    expect(restarted()).toEqual(world.snapshot());
    wait(STOCKPILE_MS);
    expect(world.snapshot().players[0]!.income).toBe(INCOME_BY_TIER[1]!);
    expect(restarted()).toEqual(world.snapshot());
    store.close();
  });

  it('does not plant a new capital for a player who lost theirs, when it restarts', () => {
    const store = new MemoryStore();
    const { world, clock, ada } = onTheLine(store);
    world.tick();
    store.accounts.get(ada)!.capital = null;
    const later = new World(line, store, () => clock.now, () => 0, 1, false);
    expect(later.snapshot().players.find((p) => p.id === ada)!.capital).toBeNull();
  });
});

describe('World: wardens and flying a system by hand', () => {
  /** A world where free systems are guarded. Time moves in the steps the field is played in. */
  function guarded(store: Store = new MemoryStore(), map: GalaxyData = galaxy, tides = false) {
    const clock = { now: 1_000_000 };
    const world = new World(map, store, () => clock.now, () => 0, 1, tides, false, true);
    const deltas: Delta[] = [];
    world.onDelta = (delta) => deltas.push(structuredClone(delta));
    const frames: { system: string; units: FieldUnit[]; watcher: string; view: FieldView }[] = [];
    const news: { to: string; text: string }[] = [];
    world.onNews = (to, text) => news.push({ to, text });
    world.onField = (system, view, watcher) => frames.push({ system, units: view.units, watcher, view });
    const run = (ms: number) => {
      for (let done = 0; done < ms; done += FIELD_STEP_MS) {
        clock.now += FIELD_STEP_MS;
        world.tick();
      }
    };
    const ships = (playerId: string) => world.snapshot().ships.filter((s) => s.owner === playerId);
    const holder = (system: string) => world.snapshot().holdings.find((h) => h.system === system)?.owner;
    const left = (system: string) => world.snapshot().wardens.find((w) => w.system === system)?.left ?? populationOf(galaxy.systems.find((s) => s.id === system)!).wardens;
    const fly = (playerId: string, shipId: string, to: string) => {
      expect(world.move(playerId, shipId, to)).toEqual({ ok: true });
      run(world.snapshot().ships.find((s) => s.id === shipId)!.journey!.stops.at(-1)!.at - clock.now + FIELD_STEP_MS);
    };
    /** Has a ship built, and waits for it. */
    const raise = (playerId: string, at: string, fit?: Fit) => {
      fund(world, playerId);
      expect(world.build(playerId, at, fit)).toEqual({ ok: true });
      run(buildMs(at));
    };
    /** Destroys a system's raiders, all but so many, and their den, so that they are not there to come for it. */
    const quiet = (system: string, but = 0) => {
      const inside = world as unknown as { changeOutskirts(system: string, change: { gone?: number; downed: number[]; downedAt: number }): void };
      const plan = outskirtsOf(galaxy.seed, system);
      inside.changeOutskirts(system, { gone: plan.sites.find((site) => site.kind === 'den')?.id, downed: plan.raiders.map((_, n) => n).slice(but), downedAt: clock.now });
    };
    const { playerId: ada, token } = world.join(undefined, 'Ada');
    world.tick();
    const home = ships(ada)[0]!.at;
    /** A free system of a tier whose people are of the temper asked for: by default, hostile. */
    const free = (tier: number, trust = -6, craft?: Craft) => galaxy.systems.find((s) => s.tier === tier && s.id !== home && peopleOf(galaxy.seed, s.id, economyOf(s)).trust === trust && (!craft || peopleOf(galaxy.seed, s.id, economyOf(s)).craft === craft))!.id;
    const trusts: Trust[] = [];
    world.onTrust = (_to, trust) => trusts.push(trust);
    return { world, store, clock, deltas, frames, news, trusts, run, raise, quiet, ships, holder, left, fly, ada, token, home, free };
  }

  describe('the other worlds of a system', () => {
    /** The same map with its terrain and its people, which decide what can be built where, but still no economies. */
    const galaxy: GalaxyData = (() => {
      const map = generateGalaxy(7, 200);
      return { ...map, systems: map.systems.map((s) => ({ ...s, facts: { ...s.facts!, economy: '' } })) };
    })();
    const big = galaxy.systems.filter((s) => hasSettlers(s));
    const settling = (id: string) => systemDetail(galaxy.seed, galaxy.systems.find((s) => s.id === id)!).bodies.flatMap((_, i) => (canSettle(galaxy.seed, galaxy.systems.find((s) => s.id === id)!, i) ? [i] : []));
    const systemAt = (id: string) => galaxy.systems.find((s) => s.id === id)!;
    const mainOf = (id: string) => systemDetail(galaxy.seed, systemAt(id)).bodies.findIndex((body) => body.main);
    /** The first of a system's worlds, or its belt, where something can be built, leaving out some. */
    const placeFor = (id: string, kind: WorkKind, not: number[] = []) => Array.from({ length: 30 }, (_, i) => i).find((i) => !not.includes(i) && workKindsAt(galaxy.seed, systemAt(id), i).includes(kind))!;
    const built = (body: number, kind: WorkKind, level: number, more: Partial<Work> = {}): Work => ({ body, kind, level, doneAt: null, hurt: false, mendsAt: null, ...more });
    /** Ada with her capital in a system with so many worlds people could live on, with a cutter there, and enough of everything. */
    function settler(store: Store = new MemoryStore(), worlds = 3) {
      const g = guarded(store, galaxy);
      const at = big.find((s) => s.id !== g.home && settling(s.id).length >= worlds && resourcesAt(galaxy.seed, s).length === 3)!.id;
      const inside = g.world as unknown as { holdings: Map<string, string>; ships: Map<string, Ship>; accounts: Map<string, { credits: number; stock: Stock; capital: string | null }>; supplyStale: boolean; setWardens(system: string, left: number): void; setDefence(system: string, hulls: number[]): void; reprice(owner: string, t: number): void; changeWorks(system: string, change: Partial<Works>, t: number): void };
      inside.holdings.set(at, g.ada);
      inside.setWardens(at, 0);
      inside.setDefence(at, []);
      const account = inside.accounts.get(g.ada)!;
      account.capital = at;
      const rich = () => {
        account.credits = 1000;
        account.stock = { ore: 500, fuel: 500, food: 500 };
      };
      rich();
      const ship = [...inside.ships.values()].find((s) => s.owner === g.ada)!;
      ship.at = at;
      for (const rigger of (g.world as unknown as { riggers: Map<string, { at: string; journey: null }> }).riggers.values()) Object.assign(rigger, { at, journey: null });
      inside.supplyStale = true;
      inside.reprice(g.ada, g.clock.now);
      g.run(200);
      const scans: Scans[] = [];
      g.world.onScans = (_to, scan) => scans.push(scan);
      const scan = (body: number) => {
        expect(g.world.scan(g.ada, at, body)).toEqual({ ok: true });
        g.run(SCAN_MS + 200);
      };
      const works = () => g.world.snapshot().works.find((c) => c.system === at);
      /** Has things there already. */
      const put = (...list: Work[]) => {
        inside.changeWorks(at, { works: list }, g.clock.now);
        inside.reprice(g.ada, g.clock.now);
        g.run(200);
      };
      const me = () => g.world.snapshot().players.find((p) => p.id === g.ada)!;
      /** Bob with ships docked there, as if he had just come in. */
      const raid = (count: number) => {
        const bob = g.world.join(undefined, 'Bob').playerId;
        const [first] = g.ships(bob);
        for (let i = 0; i < count; i++) (g.world as unknown as { changed(s: Ship): void }).changed({ ...first!, id: `bob${i}`, at, claim: null });
        g.run(FIELD_STEP_MS);
        return bob;
      };
      return { ...g, at, main: mainOf(at), fit: settling(at), inside, account, rich, ship, scans, scan, works, put, me, raid };
    }

    it('gives a new pilot a small city, in a system that can provide everything', () => {
      const { world, ada, home } = guarded(undefined, galaxy);
      expect(resourcesAt(galaxy.seed, systemAt(home))).toEqual(['ore', 'fuel', 'food']);
      expect(world.snapshot().works.find(({ system }) => system === home)).toEqual({ system: home, works: [built(mainOf(home), 'city', 1)], guards: 0, returnsAt: null });
      // Beside it there are only the warlords' fortresses.
      expect(world.snapshot().works.filter(({ system }) => system !== home).every(({ system, works }) => isStronghold(galaxy.seed, systemAt(system)) && works.length === 1 && works[0]!.kind === 'fortress')).toBe(true);
      expect(world.snapshot().players.find((p) => p.id === ada)).toMatchObject({ credits: START_CREDITS, stock: START_STOCK, output: { ore: 0, fuel: 0, food: -upkeepAt([built(mainOf(home), 'city', 1)], 0, []).food } });
      // What they start with is enough for a farm and a mine at once.
      expect(workPrice('farm', 1).credits + workPrice('mine', 1).credits).toBeLessThanOrEqual(START_CREDITS);
    });

    it('scans one with a cutter that stays, and remembers it across a restart', () => {
      const store = new SqliteStore(':memory:');
      const { world, clock, run, ada, at, scans, scan, ship, news } = settler(store);
      scan(0);
      expect(scans).toEqual([{ system: at, bodies: [], scanning: { body: 0, doneAt: clock.now - 200 } }, { system: at, bodies: [0], scanning: null }]);
      expect(world.scan(ada, at, 1)).toEqual({ ok: true });
      ship.fit = 'lance';
      run(200);
      expect(scans.at(-1)).toEqual({ system: at, bodies: [0], scanning: null });
      expect(news.at(-1)!.text).toMatch(/^The scan at .+ was broken off/);
      expect(world.scan(ada, at, 1)).toMatchObject({ ok: false, code: 'no-cutter' });
      expect(world.scan(ada, at, 60)).toMatchObject({ ok: false, code: 'no-world' });
      expect(new World(galaxy, store, () => clock.now, () => 0, 1, false, false, true).scansOf(ada)).toEqual([{ system: at, bodies: [0], scanning: null }]);
      store.close();
    });

    it('builds farms and mines, which take workers and bring in what they make', () => {
      const store = new SqliteStore(':memory:');
      const { world, token, clock, run, ada, at, main, works, put, me, rich, account } = settler(store);
      put(built(main, 'city', 1));
      rich();
      const farm = placeFor(at, 'farm');
      const before = account.credits;
      expect(world.raise(ada, at, farm, 'farm')).toEqual({ ok: true });
      expect(account.credits).toBeCloseTo(before - workPrice('farm', 1).credits, 0);
      expect(works()!.works[1]).toEqual(built(farm, 'farm', 0, { doneAt: clock.now + workMs(1), site: { left: workMs(1), whole: workMs(1), since: clock.now, speed: 1, by: 'people' } }));
      // The city here, and the one she started with.
      const eaten = 2 * upkeepAt([built(main, 'city', 1)], 0, []).food;
      expect(me().output.food).toBeCloseTo(-eaten);
      expect(world.raise(ada, at, farm, 'farm')).toMatchObject({ ok: false, code: 'busy' });
      run(workMs(1) + 200);
      expect(works()!.works[1]).toEqual(built(farm, 'farm', 1));
      // By now the system she started with has gone dark, cut off from here, and the city there takes nothing.
      expect(me().output).toEqual({ ore: expect.closeTo(-upkeepAt([built(farm, 'farm', 1)], 0, []).ore), fuel: expect.closeTo(0), food: expect.closeTo(YIELD - eaten / 2) });
      const food = stockAt(me(), clock.now).food;
      run(10_000);
      expect(stockAt(me(), clock.now).food).toBeCloseTo(food + 10 * (YIELD - eaten / 2), 1);
      // It goes on making what it did while its next level goes up.
      expect(world.raise(ada, at, farm, 'farm')).toEqual({ ok: true });
      expect(me().output.food).toBeCloseTo(YIELD - eaten / 2);
      run(workMs(2) + 200);
      expect(me().output.food).toBeCloseTo(2 * YIELD - eaten / 2);
      world.rest();
      const later = new World(galaxy, store, () => clock.now, () => 0, 1, false, false, true);
      const bySystem = (w: World) => w.snapshot().works.sort((a, b) => a.system.localeCompare(b.system));
      expect(bySystem(later)).toEqual(bySystem(world));
      // Nobody is there until they join.
      later.join(token, undefined);
      expect(later.snapshot().players[0]).toMatchObject({ output: me().output });
      expect(later.snapshot().players[0]!.stock.food).toBeCloseTo(me().stock.food);
      // Cleared away, it is gone for good.
      expect(world.raze(ada, at, farm, 'farm')).toEqual({ ok: true });
      expect(works()!.works.length).toBe(1);
      expect(me().output.food).toBeCloseTo(-eaten / 2);
      expect(world.raze(ada, at, farm, 'farm')).toMatchObject({ ok: false, code: 'no-work' });
      store.close();
    });

    it('lets nothing be built where it does not belong, without room, workers, credits or resources, or by anyone else', () => {
      const { world, ada, at, main, fit, scan, put, inside, account, rich } = settler();
      const why = (body: number, kind: WorkKind, by = ada) => {
        const outcome = world.raise(by, at, body, kind);
        return outcome.ok ? 'ok' : outcome.code;
      };
      const farm = placeFor(at, 'farm');
      const skimmer = placeFor(at, 'skimmer');
      expect([why(60, 'mine'), why(skimmer, 'farm'), why(skimmer, 'city'), why(main, 'mine', 'nobody')]).toEqual(['no-world', 'no-work', 'no-work', 'not-joined']);
      expect(why(fit[0]!, 'city')).toBe('not-scanned');
      scan(fit[0]!);
      account.credits = 10;
      expect(why(fit[0]!, 'city')).toBe('too-poor');
      rich();
      account.stock.food = 0;
      expect(world.raise(ada, at, fit[0]!, 'city')).toEqual({ ok: false, code: 'too-poor', message: 'You still need 30 food.' });
      rich();
      put(built(farm, 'farm', 3), built(skimmer, 'skimmer', 3));
      const dig = placeFor(at, 'mine', [farm, skimmer]);
      // Nothing new goes up on a world nobody has been over.
      expect(why(dig, 'mine')).toBe('not-scanned');
      scan(dig);
      expect(why(dig, 'mine')).toBe('no-workers');
      expect(why(farm, 'farm')).toBe('no-work');
      put(built(main, 'city', 3), built(farm, 'farm', 1, { hurt: true, mendsAt: null }));
      expect(why(farm, 'farm')).toBe('no-work');
      put(...Array.from({ length: 3 }, (_, i) => built(farm, (['mine', 'city', 'skimmer'] as const)[i]!, 1)));
      expect(world.raise(ada, at, farm, 'farm')).toEqual({ ok: false, code: 'no-work', message: 'There is no room left on that world.' });
      inside.holdings.delete(at);
      expect(why(main, 'mine')).toBe('not-yours');
    });

    it('settles another world of a small system only from a city of level 2', () => {
      const { world, ada, inside, clock, rich } = settler();
      const small = galaxy.systems.find((s) => !hasSettlers(s) && settling(s.id).length > 0)!.id;
      inside.holdings.set(small, ada);
      const [body] = settling(small);
      (world as unknown as { surveys: Map<string, number[]> }).surveys.set(`${ada}|${small}`, [body!]);
      inside.changeWorks(small, { works: [built(mainOf(small), 'city', 1)] }, clock.now);
      rich();
      expect(world.raise(ada, small, body!, 'city')).toMatchObject({ ok: false, message: expect.stringMatching(/^Too few people/) });
      inside.changeWorks(small, { works: [built(mainOf(small), 'city', 2)] }, clock.now);
      expect(world.raise(ada, small, body!, 'city')).toEqual({ ok: true });
    });

    it('has cities pay, make room for ships and put up wardens as they grow', () => {
      const { world, run, ada, at, main, fit, works, put, me, rich, ships } = settler();
      const before = me().income;
      put(built(main, 'city', 1), built(fit[0]!, 'city', 1));
      expect(me().income).toBeCloseTo(before + 2 * cityAt(1).pays);
      expect(works()).toMatchObject({ guards: 0, returnsAt: null });
      rich();
      expect(world.raise(ada, at, main, 'city')).toEqual({ ok: true });
      run(workMs(2) + 200);
      // By now the system she started in, which nothing links to this one, has gone dark.
      expect(me().income).toBeCloseTo(populationOf(systemAt(at)).pays + cityAt(1).pays + cityAt(2).pays);
      expect(works()!.returnsAt).not.toBeNull();
      run(GUARD_MS + 200);
      expect(works()).toMatchObject({ guards: 1, returnsAt: null });
      // Three levels here, and the city she started with.
      const more = () => {
        rich();
        return world.build(ada, at);
      };
      for (let i = ships(ada).length; i < BASE_FLEET + 4; i++) expect(more()).toEqual({ ok: true });
      expect(more()).toMatchObject({ ok: false, code: 'fleet-full' });
      put(...Array.from({ length: 7 }, (_, i) => built(i, 'city', 3)));
      for (let i = BASE_FLEET + 4; i < MOST_FLEET; i++) expect(more()).toEqual({ ok: true });
      expect(more()).toMatchObject({ ok: false, code: 'fleet-full' });
    });

    it('asks for ore and fuel for all ships but cutters, and gives most of it back for one cancelled', () => {
      const { world, ada, at, account, rich } = settler();
      (world as unknown as { possible: (...args: unknown[]) => boolean }).possible = () => true;
      rich();
      account.stock = { ore: 0, fuel: 0, food: 0 };
      expect(world.build(ada, at)).toEqual({ ok: true });
      const fit = (['runner', 'lance', 'bulwark', 'tender'] as const).find((kind) => {
        const outcome = world.build(ada, at, kind);
        return !outcome.ok && outcome.code !== 'no-industry';
      });
      if (!fit) return;
      expect(world.build(ada, at, fit)).toMatchObject({ ok: false, code: 'too-poor' });
    });

    it('has a system that has gone dark bring in nothing', () => {
      const { run, main, at, put, me, inside, account, works } = settler();
      const farm = placeFor(at, 'farm');
      put(built(main, 'city', 1), built(farm, 'farm', 2));
      expect(me().output.food).toBeCloseTo(2 * YIELD - 2 * upkeepAt([built(main, 'city', 1)], 0, []).food);
      account.capital = null;
      inside.supplyStale = true;
      run(STOCKPILE_MS * 2);
      expect(me().output.food).toBe(0);
      expect(works()!.works).toHaveLength(2);
    });

    it('lets raiders of a system destroy a depot for what is in it, which puts what it belongs to out of action until it mends', () => {
      const { world, run, ada, at, main, put, works, me, raid, news, clock, frames, ships } = settler();
      const farm = placeFor(at, 'farm');
      put(built(main, 'city', 1), built(farm, 'farm', 2));
      world.move(ada, ships(ada)[0]!.id, big.find((s) => s.id !== at)!.id);
      // Her watch has just closed, so that a siege will take a while.
      run(20_000);
      const bob = raid(3);
      world.view(bob, at);
      run(200);
      const id = `p${farm}-farm`;
      const post = depotPost(galaxy.seed, at, { body: farm, kind: 'farm' });
      expect(frames.at(-1)!.units.find((unit) => unit.id === id)).toMatchObject({ x: expect.closeTo(post.x, 1), y: expect.closeTo(post.y, 1), hull: DEPOT_HULL, max: DEPOT_HULL, owner: ada });
      // Beside it, but with no orders to fire on it, they leave it be.
      world.steer(bob, at, post.x + 6, post.y);
      run(15_000);
      expect(works()!.works[1]!.hurt).toBe(false);
      expect(world.target(bob, at, id)).toEqual({ ok: true });
      const ore = world.snapshot().players.find((p) => p.id === bob)!.stock.food;
      for (let i = 0; i < 300 && !works()!.works[1]!.hurt; i++) run(100);
      expect(works()!.works[1]).toMatchObject({ level: 2, hurt: true, mendsAt: expect.any(Number) });
      expect(me().output.food).toBeLessThanOrEqual(0);
      // His own city has eaten a little meanwhile.
      const got = world.snapshot().players.find((p) => p.id === bob)!.stock.food - ore;
      expect(got).toBeGreaterThan(2 * RAID_STOCK - 5);
      expect(got).toBeLessThanOrEqual(2 * RAID_STOCK);
      expect(news.some((item) => item.to === ada && /^Bob destroyed the granary of the farm on .+ out of action until it mends\.$/.test(item.text))).toBe(true);
      expect(news.some((item) => item.to === bob && item.text.endsWith(`carried off ${2 * RAID_STOCK} food.`))).toBe(true);
      run(200);
      expect(frames.at(-1)!.units.some((unit) => unit.id === id)).toBe(false);
      // It does not mend while he is there.
      const inside = world as unknown as { destroy(ship: Ship): void; ships: Map<string, Ship>; holdings: Map<string, string> };
      if (clock.now < works()!.works[1]!.mendsAt!) run(1000);
      for (const ship of ships(bob).filter((s) => s.at === at)) inside.destroy(inside.ships.get(ship.id)!);
      inside.holdings.set(at, ada);
      run(MEND_MS + 1000);
      expect(works()!.works[1]).toEqual(built(farm, 'farm', 2));
    });

    it('has the wardens of cities hold off a siege and fight, and everything built serve whoever takes it, once mended', () => {
      const { world, run, at, main, ada, put, works, raid, ships, holder, news } = settler();
      const farm = placeFor(at, 'farm');
      put(built(main, 'city', 2), built(farm, 'farm', 1), built(placeFor(at, 'mine', [main, farm]), 'mine', 0, { doneAt: 1e12 }));
      run(GUARD_MS + 200);
      expect(works()!.guards).toBe(1);
      expect(world.move(ada, ships(ada)[0]!.id, big.find((s) => s.id !== at)!.id)).toEqual({ ok: true });
      const bob = raid(4);
      run(5000);
      // They wait at the edge, and nothing can be built while they do.
      expect(ships(bob).some((ship) => ship.claim)).toBe(false);
      expect(world.raise(ada, at, farm, 'farm')).toMatchObject({ ok: false });
      world.view(bob, at);
      world.steer(bob, at, 0, 0);
      for (let i = 0; i < 1500 && works()!.guards > 0; i++) run(100);
      expect(works()!.guards).toBe(0);
      (world as unknown as { accounts: Map<string, { stock: { food: number } }> }).accounts.get(bob)!.stock.food = 400;
      expect(news.some((item) => item.to === bob && /^You destroyed a warden of/.test(item.text))).toBe(true);
      expect(news.some((item) => item.to === ada && /^Bob destroyed a warden of/.test(item.text))).toBe(true);
      for (let i = 0; i < 3000 && holder(at) !== bob; i++) run(100);
      expect(holder(at)).toBe(bob);
      // What was not finished is lost, and the rest is out of action for now.
      expect(works()!.works).toMatchObject([{ kind: 'city', level: 2, hurt: true }, { kind: 'farm', level: 1, hurt: true }]);
      run(MEND_MS + GUARD_MS + 1000);
      expect(works()!.works).toEqual([built(main, 'city', 2), built(farm, 'farm', 1)]);
      expect(works()!.guards).toBe(1);
    });

    it('counts their wardens when ships are left to fight by themselves', () => {
      const { world, run, at, main, ada, put, works, raid, deltas } = settler();
      put(built(main, 'city', 2));
      run(GUARD_MS + 200);
      const bob = raid(5);
      expect(world.autofight(bob, at)).toEqual({ ok: true });
      const fights = deltas.flatMap((d) => d.battles ?? []).filter((battle) => battle.forces);
      expect(fights.some((battle) => battle.defender === ada && battle.forces!.defender.ships.some((kind) => kind.startsWith('warden') || !['cutter', 'battery'].includes(kind)))).toBe(true);
      expect(works()!.guards).toBe(0);
    });

    it('leaves what was built standing, but out of action, when the system is lost to the Tide', () => {
      const { world, run, at, main, put, works, clock } = settler();
      put(built(main, 'city', 3));
      run(GUARD_MS + 200);
      (world as unknown as { fall(strike: object, t: number): void }).fall({ system: at, breakers: 1, outcome: null, gathersAt: 0, landsAt: 0 }, clock.now);
      expect(works()).toEqual({ system: at, works: [built(main, 'city', 3, { hurt: true })], guards: 0, returnsAt: null });
      // Nobody is there to mend it.
      run(MEND_MS + 1000);
      expect(works()!.works[0]!.hurt).toBe(true);
    });

    it('turns the colonies of an older save into cities', () => {
      const store = new SqliteStore(':memory:');
      const { world, clock, at, fit } = settler(store);
      world.tick();
      const { db } = store as unknown as { db: { prepare(sql: string): { run(...values: unknown[]): void } } };
      store.commit();
      db.prepare('INSERT OR REPLACE INTO colonies (system, worlds, guards, returns_at) VALUES (?, ?, 1, NULL)').run(at, JSON.stringify([{ body: fit[0], size: 0, growsAt: 5 }, { body: fit[1], size: 2, growsAt: null }]));
      const later = new World(galaxy, store, () => clock.now, () => 0, 1, false, false, true);
      expect(later.snapshot().works.find((works) => works.system === at)!.works).toEqual([built(fit[0]!, 'city', 1), built(fit[1]!, 'city', 2)]);
      expect(later.snapshot().works.find((works) => works.system === at)!.guards).toBe(1);
      store.close();
    });

    it('tells a pilot once when they can no longer see into a system', () => {
      const { world, run, at, ada, ship, inside, frames } = settler();
      const unseen: string[] = [];
      world.onUnseen = (player, system) => unseen.push(`${player}|${system}`);
      world.view(ada, at);
      inside.holdings.delete(at);
      run(500);
      expect(frames.length).toBeGreaterThan(0);
      expect(unseen).toEqual([]);
      (world as unknown as { destroy(ship: Ship, at: string): void }).destroy(ship, at);
      frames.length = 0;
      run(500);
      expect(unseen).toEqual([`${ada}|${at}`]);
      expect(frames).toEqual([]);
    });
  });

  /** Where a first player always starts, and the systems one step from it. */
  const HOME = (() => {
    const { home } = guarded();
    const graph = buildRouteGraph(galaxy);
    return { id: home, near: [...new Set(graph.edges[graph.index.get(home)!]!.map((edge) => graph.ids[edge.to]!))] };
  })();
  /** What holding on to it against the Tide earns. */
  const HOME_RENOWN = RENOWN_BY_TIER[tierOf(HOME.id)]!;
  /** The same map with economies given to some systems. */
  const withEconomies = (given: Record<string, Economy>): GalaxyData => ({ ...galaxy, systems: galaxy.systems.map((s) => (given[s.id] ? { ...s, facts: { ...s.facts!, economy: given[s.id]! } } : s)) });
  /** A guarded world whose first player also holds a system next to home for each economy named. */
  function industrial(...economies: Economy[]) {
    const near = HOME.near.slice(0, economies.length);
    expect(near).toHaveLength(economies.length);
    const game = guarded(new MemoryStore(), withEconomies(Object.fromEntries(near.map((id, i) => [id, economies[i]!]))));
    const inside = game.world as unknown as { holdings: Map<string, string>; supplyStale: boolean; reprice(owner: string, t: number): void };
    /** Hands a system to someone, or to nobody, as conquest would. */
    const hand = (system: string, owner: string | null) => {
      if (owner) inside.holdings.set(system, owner);
      else inside.holdings.delete(system);
      inside.supplyStale = true;
      inside.reprice(game.ada, game.clock.now);
      game.run(FIELD_STEP_MS);
    };
    for (const id of near) hand(id, game.ada);
    return { ...game, near, hand };
  }

  /** Has what is listed added to the shipyard of a system, finished. */
  const equip = (world: World, at: string, ...kinds: PartKind[]) => {
    const inside = world as unknown as { worksAt(system: string): Work[]; changeWorks(system: string, change: object, t: number): void; now(): number };
    inside.changeWorks(at, { works: [...inside.worksAt(at), ...kinds.map((kind) => ({ body: ORBIT, kind, level: 1, doneAt: null, hurt: false, mendsAt: null }))] }, inside.now());
  };

  it('builds and refits special fits only where the shipyard has what they need, and cutters and runners at any', () => {
    const { raise, world, run, ships, ada, home } = industrial('Ore mining');
    run(120_000);
    fund(world, ada);
    expect(world.build(ada, home, 'lance')).toEqual({ ok: false, code: 'no-industry', message: 'A Lance needs an armory there, as part of the shipyard.' });
    expect(world.refit(ada, ships(ada)[0]!.id, 'lance')).toMatchObject({ ok: false, code: 'no-industry' });
    equip(world, home, 'foundry');
    raise(ada, home, 'bulwark');
    expect(world.build(ada, home, 'lance')).toMatchObject({ ok: false, code: 'no-industry' });
    raise(ada, home, 'runner');
    expect(ships(ada).map((s) => s.fit).sort()).toEqual(['bulwark', 'cutter', 'runner']);
  });

  it('makes a fit cheaper with the right economy, until that is lost', () => {
    const { world, clock, news, run, ada, home, near, hand } = industrial('Ore mining');
    expect(news).toContainEqual({ to: ada, text: 'Bulwarks now cost you a quarter less.' });
    run(120_000);
    fund(world, ada);
    equip(world, home, 'foundry');
    const spent = () => {
      const had = creditsAt(world.snapshot().players.find((p) => p.id === ada)!, clock.now);
      expect(world.build(ada, home, 'bulwark')).toEqual({ ok: true });
      return had - creditsAt(world.snapshot().players.find((p) => p.id === ada)!, clock.now);
    };
    expect(spent()).toBeCloseTo(38);
    hand(near[0]!, null);
    expect(news.at(-1)!.text).toBe('Bulwarks cost you full price again: your supply line has lost the system that made them cheaper.');
    expect(spent()).toBeCloseTo(100);
  });

  it('has allied peoples build what they live by, and stops when they are betrayed', () => {
    const source = HOME.near.find((id) => peopleOf(galaxy.seed, id, 'Salvage').trust === 7)!;
    const { raise, world, run, ships, fly, ada } = guarded(new MemoryStore(), withEconomies({ [source]: 'Salvage' }));
    fly(ada, ships(ada)[0]!.id, source);
    run(120_000);
    fund(world, ada);
    expect(world.build(ada, source, 'tender')).toMatchObject({ ok: false, code: 'not-yours' });
    expect(world.gift(ada, source)).toEqual({ ok: true });
    expect(world.build(ada, source, 'lance')).toMatchObject({ ok: false, message: 'The people there cannot build a Lance.' });
    raise(ada, source, 'tender');
    world.attack(ada, source);
    expect(world.build(ada, source, 'tender')).toMatchObject({ ok: false, code: 'not-yours' });
  });

  it('makes ships, refits and defences cheaper, earnings higher and reserves longer', () => {
    const { world, clock, run, ships, ada, home, near, hand } = industrial('Shipyards', 'Manufacturing', 'Banking', 'Agriculture', 'Ore mining');
    fund(world, ada);
    const me = () => world.snapshot().players.find((p) => p.id === ada)!;
    // With the small city she starts with.
    const plain = [home, ...near].reduce((sum, id) => sum + INCOME_BY_TIER[tierOf(id)]!, 0) + cityAt(1).pays;
    const running = runningCost(near.length + 1) / 60;
    expect(me().income).toBeCloseTo(plain * 1.05 - running);
    run(120_000);
    const spent = (act: () => unknown) => {
      const had = creditsAt(me(), clock.now);
      expect(act()).toEqual({ ok: true });
      return had - creditsAt(me(), clock.now);
    };
    expect(spent(() => world.build(ada, home))).toBeCloseTo(45);
    expect(spent(() => world.fortify(ada, home))).toBeCloseTo(27);
    equip(world, home, 'foundry');
    expect(spent(() => world.refit(ada, ships(ada)[0]!.id, 'bulwark'))).toBeCloseTo(Math.round(REFIT_COST * 0.9 * 0.75));
    // Losing the capital cuts everything off, with the stores laid in while it was linked.
    hand(home, null);
    const cut = world.snapshot().holdings.find((h) => h.system === near[0])!.darkAt!;
    expect(cut - clock.now).toBe(STOCKPILE_MS * 1.5);
    expect(me().income).toBeLessThan(plain);
  });

  it('works out the same supply line after a restart', () => {
    const store = new MemoryStore();
    const map = generateGalaxy(7, 200);
    const { world, clock, run, ada, token } = guarded(store, map);
    run(5000);
    const before = world.snapshot().players.find((p) => p.id === ada)!;
    world.rest();
    const later = new World(map, store, () => clock.now, () => 0, 1, false, false, true);
    later.join(token, undefined);
    const again = later.snapshot().players.find((p) => p.id === ada)!;
    expect(again.income).toBe(before.income);
    expect(creditsAt(again, clock.now)).toBeCloseTo(creditsAt(before, clock.now));
  });

  it('starts a new player at a system with no wardens, theirs at once', () => {
    const { world, holder, left, ada, home } = guarded();
    expect(world.snapshot().natives).toBe(true);
    expect(holder(home)).toBe(ada);
    expect(left(home)).toBe(0);
  });

  it('leaves a ship that arrives at a guarded system waiting at the edge, claiming nothing', () => {
    const { world, frames, run, ships, holder, left, fly, ada, free } = guarded();
    const target = free(4);
    fly(ada, ships(ada)[0]!.id, target);
    expect(ships(ada)[0]).toMatchObject({ at: target, journey: null, claim: null });
    // Nothing is sent to someone who is not watching.
    expect(frames).toEqual([]);
    expect(world.view(ada, target)).toEqual({ ok: true });
    run(30_000);
    expect(holder(target)).toBeUndefined();
    expect(left(target)).toBe(1);
    const last = frames.at(-1)!;
    expect(last).toMatchObject({ system: target, watcher: ada });
    const ship = last.units.find((u) => u.owner === ada)!;
    expect(Math.hypot(ship.x, ship.y)).toBeCloseTo(ENTRY_RADIUS, 0);
    expect(ship.hull).toBe(SHIP_HULL);
    expect(last.units.filter((u) => u.owner === null)).toHaveLength(1);
  });

  it('guards a system with what its world suggests, and shows hidden wardens only to those who find them', () => {
    const target = guarded().free(4);
    const map = { ...galaxy, systems: galaxy.systems.map((s) => (s.id === target ? { ...s, facts: { ...s.facts!, terrain: 'Rainforest' } } : s)) };
    const { world, frames, run, ships, fly, ada, holder, quiet } = guarded(new MemoryStore(), map);
    quiet(target);
    fly(ada, ships(ada)[0]!.id, target);
    world.view(ada, target);
    run(2000);
    // Somebody is known to be there, but not where.
    const wardens = () => frames.at(-1)!.units.filter((u) => u.owner === null);
    expect(wardens()).toEqual([]);
    const [post] = wardenPosts(galaxy.seed, target, 1);
    world.steer(ada, target, post!.x, post!.y);
    for (let i = 0; i < 100 && wardens().length === 0; i++) run(100);
    expect(wardens()).toMatchObject([{ max: WARDENS.lurker.hull }]);
    run(20_000);
    expect(holder(target)).toBe(ada);
  });

  it('sends ships after a warden by name, and sets off their specials when told', () => {
    const { world, frames, run, ships, holder, fly, ada, free, quiet } = guarded();
    const target = free(4);
    quiet(target);
    const shipId = ships(ada)[0]!.id;
    expect(world.target(ada, target, 'w0')).toMatchObject({ ok: false, code: 'no-ships' });
    expect(world.special(ada, target)).toMatchObject({ ok: false, code: 'no-ships' });
    fly(ada, shipId, target);
    world.view(ada, target);
    run(200);
    const mine = () => frames.at(-1)!.units.find((u) => u.id === shipId)!;
    // What is not there is let pass: it may only just have been destroyed.
    expect(world.target(ada, target, 'w9')).toEqual({ ok: true });
    expect(world.target(ada, target, 'w0', [shipId])).toEqual({ ok: true });
    for (let i = 0; i < 200 && !mine()?.aim; i++) run(100);
    expect(mine()).toMatchObject({ aim: 'w0', target: 'w0', special: false, wait: 0 });
    expect(world.special(ada, target)).toEqual({ ok: true });
    run(200);
    expect(mine().special).toBe(true);
    expect(mine().wait).toBeGreaterThan(19);
    run(20_000);
    expect(holder(target)).toBe(ada);
    expect(mine().target).toBeNull();
    expect(world.target('p_nobody', target, 'w0')).toMatchObject({ ok: false, code: 'not-joined' });
  });

  it('takes a system at once when its wardens are destroyed and it has no raiders left', () => {
    const { world, deltas, frames, run, ships, holder, left, fly, ada, free, quiet } = guarded();
    const target = free(4);
    quiet(target);
    const shipId = ships(ada)[0]!.id;
    fly(ada, shipId, target);
    world.view(ada, target);
    const [post] = wardenPosts(galaxy.seed, target, 1);
    deltas.length = 0;
    expect(world.steer(ada, target, post!.x, post!.y)).toEqual({ ok: true });
    run(20_000);
    expect(left(target)).toBe(0);
    expect(holder(target)).toBe(ada);
    expect(deltas.flatMap((d) => d.wardens ?? [])).toEqual([{ system: target, left: 0 }]);
    // The ship came through it damaged, and is where it was sent.
    const ship = frames.at(-1)!.units.find((u) => u.id === shipId)!;
    expect(Math.hypot(ship.x - post!.x, ship.y - post!.y)).toBeLessThan(1);
    expect(frames.some((f) => f.units.find((u) => u.id === shipId)!.hull < SHIP_HULL)).toBe(true);
    expect(frames.some((f) => f.units.some((u) => u.aim === shipId))).toBe(true);
    expect(ships(ada)).toHaveLength(1);
    // Her first conquest is written down, and is still there for her when a hundred other things have been since.
    const text = `Ada took ${galaxy.systems.find((s) => s.id === target)!.name}, their first beyond home.`;
    expect(world.snapshot().chronicle.at(-1)).toMatchObject({ kind: 'conquest', text, system: target, who: ada });
    for (let i = 0; i < 100; i++) (world as unknown as { record(kind: string, text: string, system: null, who: null): void }).record('tide', 'Something else.', null, null);
    const bob = world.join(undefined, 'Bob').playerId;
    expect(world.chronicleOf(ada).some((entry) => entry.text === text)).toBe(true);
    expect(world.chronicleOf(bob).some((entry) => entry.text === text)).toBe(false);
  });

  it('loses a ship for good to wardens it cannot beat, and keeps their losses over a restart', () => {
    const store = new SqliteStore(':memory:');
    const { raise, world, clock, deltas, run, ships, holder, left, fly, ada, home, free, quiet } = guarded(store);
    const target = free(1);
    const shipId = ships(ada)[0]!.id;
    fly(ada, shipId, target);
    deltas.length = 0;
    world.steer(ada, target, 0, 0);
    run(40_000);
    expect(ships(ada)).toEqual([]);
    expect(deltas.flatMap((d) => d.battles ?? [])).toEqual([{ at: target, attacker: ada, defender: '', by: 'wardens', passing: false }]);
    expect(deltas.flatMap((d) => d.gone ?? [])).toEqual([shipId]);
    expect(holder(target)).toBeUndefined();
    // Four wardens were too many. No ship is handed out: Ada still holds her home, and builds there.
    expect(left(target)).toBe(4);
    raise(ada, home);
    // A second ship clears a lesser system, and that is still so after a restart.
    const lesser = free(4);
    quiet(lesser);
    fly(ada, ships(ada)[0]!.id, lesser);
    world.steer(ada, lesser, 0, 0);
    run(30_000);
    expect(holder(lesser)).toBe(ada);
    const later = new World(galaxy, store, () => clock.now, () => 0, 1, false, false, true);
    expect(later.snapshot().wardens).toEqual(world.snapshot().wardens);
    expect(later.snapshot().wardens).toContainEqual({ system: lesser, left: 0 });
    store.close();
  });

  it('commands every ship a player has at a system as one group', () => {
    const { raise, world, frames, run, ships, holder, fly, ada, home, free, quiet } = guarded();
    const target = free(3);
    quiet(target);
    run(40_000);
    raise(ada, home);
    for (const ship of ships(ada)) expect(world.move(ada, ship.id, target)).toEqual({ ok: true });
    run(ships(ada)[0]!.journey!.stops.at(-1)!.at - clock0(world) + FIELD_STEP_MS);
    world.view(ada, target);
    world.steer(ada, target, 0, 0);
    run(30_000);
    // Two ships beat two wardens, and both come through.
    expect(holder(target)).toBe(ada);
    expect(ships(ada)).toHaveLength(2);
    const mine = frames.at(-1)!.units.filter((u) => u.owner === ada);
    expect(mine).toHaveLength(2);
    expect(Math.hypot(mine[0]!.x - mine[1]!.x, mine[0]!.y - mine[1]!.y)).toBeGreaterThan(1);
    void fly;
  });

  /** Bob's ship flies to Ada's home, where hers is docked. */
  function meeting() {
    const g = guarded();
    const bob = g.world.join(undefined, 'Bob').playerId;
    g.world.tick();
    const [bobs] = g.ships(bob);
    g.fly(bob, bobs!.id, g.home);
    g.world.view(g.ada, g.home);
    g.world.view(bob, g.home);
    g.run(200);
    const place = (id: string) => g.frames.at(-1)!.units.find((u) => u.id === id)!;
    return { ...g, bob, bobsShip: bobs!.id, adasShip: g.ships(g.ada)[0]!.id, place };
  }

  it('lets enemies share a system, out of range of each other, with nobody taking it', () => {
    const { frames, run, ships, holder, ada, bob, home, world } = meeting();
    run(60_000);
    expect(ships(ada)).toMatchObject([{ at: home, journey: null, claim: null }]);
    expect(ships(bob)).toMatchObject([{ at: home, journey: null, claim: null }]);
    expect(holder(home)).toBe(ada);
    // Both see both ships, and her own ship keeps her capital supplied.
    for (const pilot of [ada, bob]) {
      expect(frames.filter((f) => f.watcher === pilot).at(-1)!.units.filter((u) => !isPost(u.id)).map((u) => u.owner).sort()).toEqual([ada, bob].sort());
    }
    expect(world.snapshot().holdings.find((h) => h.system === home)!.darkAt).toBeNull();
    expect(world.build(ada, home)).toMatchObject({ ok: false, code: 'contested' });
  });

  it('has them fire by themselves in range; lost ships stay lost, and are reported', () => {
    const { deltas, world, run, ships, ada, bob, home, bobsShip, adasShip, place } = meeting();
    deltas.length = 0;
    const at = place(adasShip);
    world.steer(bob, home, at.x, at.y);
    run(30_000);
    // Evenly matched, one ship each: both go down, and neither is replaced while its owner can build.
    expect(ships(ada)).toEqual([]);
    expect(ships(bob)).toEqual([]);
    const battles = deltas.flatMap((d) => d.battles ?? []);
    expect(battles).toHaveLength(2);
    expect(battles).toContainEqual({ at: home, attacker: bob, defender: ada, by: 'guns', passing: false });
    expect(battles).toContainEqual({ at: home, attacker: ada, defender: bob, by: 'guns', passing: false });
    expect(deltas.flatMap((d) => d.gone ?? []).sort()).toEqual([bobsShip, adasShip].sort());
  });

  it('starts the siege once the defender has gone, and stops it when one comes back', () => {
    const { world, run, ships, holder, fly, ada, bob, home, adasShip, free } = meeting();
    const away = free(4);
    fly(ada, adasShip, away);
    expect(ships(bob)[0]!.claim).not.toBeNull();
    fly(ada, adasShip, home);
    run(200);
    expect(ships(bob)[0]!.claim).toBeNull();
    expect(holder(home)).toBe(ada);
    world.move(ada, adasShip, away);
    run(400_000);
    expect(holder(home)).toBe(bob);
  });

  describe('against the Tide', () => {
    const tremorAt = 1_000_000 + CALM_MS;
    const startAt = tremorAt + WARNING_MS;
    const landsAt = startAt + GATHER_MS;

    /** Ada at home with the ships given and as many batteries, and so many breakers gathering there. */
    function struck(fits: Fit[], batteries: number, breakers: number, store?: Store) {
      const g = guarded(store, galaxy, true);
      const inside = g.world as unknown as { ships: Map<string, Ship>; tide: { strikes: { breakers: number }[] }; destroy(ship: Ship): void; changed(ship: Ship): void };
      const [first] = g.ships(g.ada);
      const ids = fits.map((fit, i) => {
        inside.changed({ id: `ada${i}`, owner: g.ada, at: g.home, journey: null, claim: null, order: { kind: 'guard' }, fit });
        return `ada${i}`;
      });
      inside.destroy(inside.ships.get(first!.id)!);
      g.clock.now += 100_000;
      g.world.tick();
      for (let i = 0; i < batteries; i++) expect(g.world.fortify(g.ada, g.home)).toEqual({ ok: true });
      const until = (t: number) => {
        // Nothing is flown before then, so there is no need to go step by step.
        g.clock.now = t - FIELD_STEP_MS;
        g.world.tick();
        g.run(FIELD_STEP_MS);
      };
      until(startAt);
      inside.tide.strikes[0]!.breakers = breakers;
      const player = (id = g.ada) => g.world.snapshot().players.find((p) => p.id === id)!;
      const holding = () => g.world.snapshot().holdings.find((h) => h.system === g.home);
      const battles = () => g.deltas.flatMap((d) => d.battles ?? []);
      g.deltas.length = 0;
      return { ...g, inside, ids, until, player, holding, battles };
    }

    it('keeps what it will strike to itself until the tremor, then names it to everyone', () => {
      const { world, clock, deltas, home } = guarded(undefined, galaxy, true);
      clock.now = tremorAt - 1;
      world.tick();
      expect(world.snapshot().tide).toEqual({ n: 1, origin: null, tremorAt, startAt, strikes: [], last: null, count: EXPECTED });
      deltas.length = 0;
      clock.now = tremorAt;
      world.tick();
      const tide = { n: 1, origin: home, tremorAt, startAt, strikes: [{ system: home, gathersAt: startAt, landsAt, breakers: null, outcome: null }], last: null, count: EXPECTED };
      const { overrun = [], hidden = [], ...rest } = deltas.at(-1)!.tide!;
      expect(rest).toEqual(tide);
      // So is what it takes on its way, all of it before it gets to her, and what hides from it.
      expect(overrun.length + hidden.length).toBeGreaterThan(0);
      expect(overrun.every((world) => world.system !== home && world.landsAt <= startAt)).toBe(true);
      clock.now = startAt;
      world.tick();
      expect(world.snapshot().tide.strikes[0]).toMatchObject({ breakers: 1, outcome: null });
    });

    it('is fought by whatever is there when nobody is flying: held, the system is kept as it was and earns Renown', () => {
      const { ada, home, until, player, holding, battles, world, ships } = struck(['cutter'], 1, 1);
      until(landsAt - 1000);
      expect(battles()).toEqual([]);
      until(landsAt);
      expect(battles()).toMatchObject([{ at: home, attacker: '', defender: ada, by: 'tide', forces: { attacker: { ships: ['breaker'], lost: ['breaker'] }, defender: { lost: [] } } }]);
      expect(holding()).toEqual({ system: home, owner: ada, defence: 1, darkAt: null });
      expect(ships(ada)).toHaveLength(1);
      expect(player()).toMatchObject({ renown: HOME_RENOWN, tideRenown: 0, capital: home });
      // It was the only strike, so that Tide is over and the calm before the next has begun.
      expect(world.snapshot().tide).toMatchObject({ n: 2, origin: null, strikes: [], tremorAt: landsAt + CALM_MS, last: { n: 1, winner: ada, renown: HOME_RENOWN, held: 1, fell: 0 } });
    });

    it('puts back batteries it destroyed, if the system holds', () => {
      const { until, holding, battles } = struck(['cutter', 'cutter'], 2, 6);
      until(landsAt);
      expect(battles()[0]!.forces!.defender.lost).toContain('battery');
      expect(holding()).toMatchObject({ defence: 2 });
      expect(holding()).not.toHaveProperty('hulls');
    });

    it('takes a system nothing defends: it is free, its wardens are back, and it can be won back', () => {
      const { world, run, ada, home, ids, until, player, holder, left, fly, free, quiet, ships, holding } = struck(['cutter', 'cutter', 'cutter'], 0, 2);
      const away = free(4);
      expect(world.move(ada, ids, away)).toEqual({ ok: true });
      until(landsAt);
      expect(holding()).toBeUndefined();
      expect(player()).toMatchObject({ capital: null, renown: 0 });
      const wardens = left(home);
      expect(wardens).toBeGreaterThan(0);
      expect(world.snapshot().tide.last).toMatchObject({ winner: null, held: 0, fell: 1 });
      expect(world.snapshot().chronicle.map((entry) => entry.text)).toContainEqual(expect.stringMatching(/^The Tide took .+, Ada's capital\.$/));
      run(200_000);
      expect(ships(ada)).toHaveLength(3);
      for (const id of ids) fly(ada, id, home);
      run(1000);
      // Not simply taken back: someone guards it again.
      expect(holder(home)).toBeUndefined();
      const inside = world as unknown as { wardensFell(system: string, left: number, by: string[], t: number): void };
      quiet(home);
      inside.wardensFell(home, 0, [ada], 0);
      run(FIELD_STEP_MS);
      expect(holder(home)).toBe(ada);
    });

    it('has that many fewer to expect once it is over: every system and every ship it had', () => {
      const store = new SqliteStore(':memory:');
      const { world, run, until, deltas, clock } = struck(['cutter', 'cutter'], 1, 9, store);
      until(landsAt - 1000);
      expect(world.snapshot().tide).toMatchObject({ n: 1, count: EXPECTED });
      for (let i = 0; i < 200 && world.snapshot().tide.n === 1; i++) run(1000);
      const lost = deltas.flatMap((delta) => delta.gone ?? []).length;
      expect(lost).toBeGreaterThan(0);
      const { count, last } = world.snapshot().tide;
      expect(last!.fell).toBeGreaterThan(0);
      expect(EXPECTED - count!).toBe(last!.fell + (last!.dark ?? 0) + lost);
      // How many it has had so far is not told while it goes on.
      expect(deltas.some((delta) => delta.tide && 'taken' in delta.tide)).toBe(false);
      store.commit();
      const again = new World(galaxy, store, () => clock.now, () => 0, 1, true, false, true);
      expect(again.snapshot().tide.count).toBe(count);
      store.close();
    });

    it('leaves a system it takes wild: tougher wardens who answer to nobody, and something to recover', () => {
      const store = new SqliteStore(':memory:');
      const { world, run, ada, home, ids, until, player, holder, fly, free, holding, deltas, clock, news, ships, quiet } = struck(['cutter', 'cutter', 'cutter'], 0, 5, store);
      expect(world.move(ada, ids, free(4))).toEqual({ ok: true });
      until(landsAt);
      expect(holding()).toBeUndefined();
      const { pays, wardens } = populationOf(galaxy.systems.find((s) => s.id === home)!);
      const wild = { system: home, tide: 1, worth: wreckWorth(pays, 0), breakers: MAX_STAYING, taken: false };
      const wilds = (on: World) => on.snapshot().wild.filter(({ system }) => system === home);
      expect(wilds(world)).toEqual([wild]);
      expect(deltas.flatMap((d) => d.wild ?? [])).toContainEqual(wild);
      expect(wilds(new World(galaxy, store, () => clock.now, () => 0, 1, true, false, true))).toEqual([wild]);
      // New pilots are not started there, nor is anyone's trust to be had.
      expect(world.snapshot().ships.find((s) => s.owner === world.join(undefined, 'Cy').playerId)?.at).not.toBe(home);
      for (const id of ids) fly(ada, id, home);
      expect(world.gift(ada, home)).toMatchObject({ ok: false, code: 'no-people' });

      // Her cutters see off one of those guarding the wreck, and then the others, and recover it.
      const inside = world as unknown as { changeWild(wild: Wild): void };
      inside.changeWild({ ...wild, breakers: 1 });
      // There is a limit to what a pilot can have, so she starts from nothing.
      const { accounts } = world as unknown as { accounts: Map<string, { credits: number; asOf: number }> };
      Object.assign(accounts.get(ada)!, { credits: 0, asOf: clock.now });
      const { income } = player();
      const from = clock.now;
      const muster = breakerMuster(galaxy.seed, home, 1);
      world.view(ada, home);
      world.steer(ada, home, muster.x, muster.y);
      run(60_000);
      expect(ships(ada)).toHaveLength(3);
      expect(news.map((item) => item.text)).toContainEqual(expect.stringMatching(new RegExp(`^Tidewreck recovered at .+: ${wild.worth} credits\\.$`)));
      expect(creditsAt(player(), clock.now) - (income * (clock.now - from)) / 1000).toBeGreaterThanOrEqual(wild.worth);
      expect(wilds(world)).toEqual([{ ...wild, worth: 0, breakers: 0 }]);
      expect(holder(home)).toBeUndefined();

      // With its wardens gone the system is hers, and there is nothing wild about it.
      const { wardensFell } = world as unknown as { wardensFell(system: string, left: number, by: string[], t: number): void };
      quiet(home);
      wardensFell.call(world, home, 0, [ada], clock.now);
      world.steer(ada, home, 0, 0);
      run(30_000);
      expect(holder(home)).toBe(ada);
      expect(wilds(world)).toEqual([]);
      expect(deltas.flatMap((d) => d.tamed ?? [])).toEqual([home]);
      expect(world.snapshot().chronicle.at(-1)!.text).toMatch(/^Ada won .+ back from the wild\.$/);
      expect(wardens).toBeGreaterThan(0);
      store.close();
    });

    it('lets ships be left to fight wild wardens, who are harder to beat than others', () => {
      const { world, ada, home, ids, until, fly, free, battles, deltas } = struck(['cutter'], 0, 1);
      expect(world.move(ada, ids, free(4))).toEqual({ ok: true });
      until(landsAt);
      fly(ada, ids[0]!, home);
      deltas.length = 0;
      expect(world.autofight(ada, home)).toEqual({ ok: true });
      const { attacker, defender } = battles()[0]!.forces!;
      const [kind] = defender.ships;
      expect(defender.guns).toBeCloseTo(defender.ships.length * WARDENS[kind as WardenKind].damage * WILD_DAMAGE, 0);
      expect(defender.hull).toBe(Math.round(defender.ships.length * WARDENS[kind as WardenKind].hull * WILD_HULL));
      expect(attacker.lost).toEqual(['cutter']);
    });

    it('lets ships that cannot win break off at half strength, though the system is lost', () => {
      const { world, clock, run, ada, home, ids, until, ships, holding, frames } = struck(['cutter', 'cutter', 'cutter', 'cutter'], 0, 6);
      until(landsAt);
      expect(holding()).toBeUndefined();
      expect(ships(ada).map((ship) => ship.id)).toHaveLength(2);
      expect(ships(ada).every((ship) => ids.includes(ship.id) && ship.at === home && !ship.claim)).toBe(true);
      // They wait at the edge, clear of the wardens that are back.
      world.view(ada, home);
      frames.length = 0;
      run(5000);
      expect(ships(ada)).toHaveLength(2);
      const units = frames.at(-1)!.units;
      // Three of the breakers have gone back to where they gathered, and leave them alone.
      const muster = breakerMuster(galaxy.seed, home, 1);
      const stayed = units.filter((unit) => isBreaker(unit.id));
      expect(stayed).toHaveLength(MAX_STAYING);
      for (const unit of stayed) expect(Math.hypot(unit.x - muster.x, unit.y - muster.y)).toBeLessThan(12);
      expect(units.filter((unit) => unit.id.startsWith('w')).length).toBeGreaterThan(0);
      expect(clock.now).toBeGreaterThan(landsAt);
    });

    it('can be met before it comes in: beat the breakers where they gather and the system is held at once', () => {
      const { world, clock, run, ada, home, holding, player, battles } = struck(['cutter', 'cutter'], 0, 1);
      world.view(ada, home);
      const muster = breakerMuster(galaxy.seed, home, 1);
      expect(world.steer(ada, home, muster.x, muster.y)).toEqual({ ok: true });
      run(25_000);
      expect(clock.now).toBeLessThan(landsAt);
      expect(holding()?.owner).toBe(ada);
      expect(player().renown).toBe(HOME_RENOWN);
      expect(battles()).toEqual([]);
    });

    it('is fought out live when its holder is watching, and won there', () => {
      const { world, run, ada, home, until, holding, player, battles, frames } = struck(['cutter', 'cutter'], 1, 1);
      world.view(ada, home);
      until(landsAt);
      run(2000);
      expect(world.snapshot().tide.strikes[0]).toMatchObject({ breakers: 1, outcome: null });
      expect(frames.at(-1)!.units.some((unit) => isBreaker(unit.id))).toBe(true);
      run(30_000);
      expect(world.snapshot().tide.n).toBe(2);
      expect(holding()).toMatchObject({ owner: ada, defence: 1 });
      expect(player().renown).toBe(HOME_RENOWN);
      // Nobody settled it for her.
      expect(battles()).toEqual([]);
    });

    it('takes a system in front of its holder once nothing is left to defend it', () => {
      const { world, run, ada, home, until, holding, battles, news } = struck(['cutter'], 1, 5);
      world.view(ada, home);
      until(landsAt);
      expect(holding()?.owner).toBe(ada);
      run(LANDFALL_LIMIT_MS - 1000);
      // With no ship or system left she starts again, as anyone would, but what she had built is gone.
      expect(world.snapshot().tide.last).toMatchObject({ held: 0, fell: 1, winner: null });
      expect(holding()?.defence ?? 0).toBe(0);
      expect(battles()).toMatchObject([{ attacker: ada, defender: '', by: 'tide' }]);
      expect(news.map((item) => item.text)).toContainEqual(expect.stringMatching(/^The Tide destroyed a battery of yours/));
    });

    it('is settled at once when its holder looks away, and after a minute if they only run', () => {
      const away = struck(['cutter', 'cutter'], 0, 1);
      away.world.view(away.ada, away.home);
      away.until(landsAt);
      away.world.view(away.ada, null);
      away.run(FIELD_STEP_MS);
      expect(away.battles()).toMatchObject([{ by: 'tide', attacker: '' }]);
      expect(away.world.snapshot().tide.n).toBe(2);

      // A runner that keeps out of reach does not put it off for ever.
      const g = struck(['runner'], 0, 2);
      g.world.view(g.ada, g.home);
      g.until(landsAt);
      let turn = 0;
      while (g.clock.now < landsAt + LANDFALL_LIMIT_MS - 1000 && g.world.snapshot().tide.n === 1) {
        turn += 0.35;
        g.world.steer(g.ada, g.home, Math.cos(turn) * 74, Math.sin(turn) * 74);
        g.run(1000);
      }
      g.run(2000);
      expect(g.world.snapshot().tide.n).toBe(2);
    });

    it('is fought by allies there too, who are told how it went', () => {
      const { world, clock, ada, home, inside, until, holding, news } = struck([], 0, 1);
      const bob = world.join(undefined, 'Bob').playerId;
      world.ally(ada, bob);
      world.ally(bob, ada);
      inside.changed({ id: 'bob0', owner: bob, at: home, journey: null, claim: null, order: { kind: 'guard' }, fit: 'cutter' });
      expect(clock.now).toBeLessThan(landsAt);
      until(landsAt);
      expect(holding()?.owner).toBe(ada);
      expect(news.filter((item) => item.to === bob).at(-1)!.text).toMatch(/^Your ships fought the Tide at .+, which held\. You lost none, and earned 1 Renown\.$/);
    });

    it('rewards allies who help to hold a system, even those who lose the ship they did it with', () => {
      const { world, run, ada, home, inside, player, holding, news } = struck(['cutter', 'cutter'], 0, 1);
      const [bob, cy, di] = ['Bob', 'Cy', 'Di'].map((name) => world.join(undefined, name).playerId) as [string, string, string];
      for (const ally of [bob, cy]) {
        world.ally(ada, ally);
        world.ally(ally, ada);
      }
      inside.changed({ id: 'bob0', owner: bob, at: home, journey: null, claim: null, order: { kind: 'guard' }, fit: 'cutter' });
      const { fallen } = world as unknown as { fallen: Map<string, Set<string>> };
      fallen.set(home, new Set([cy]));
      world.view(ada, home);
      const muster = breakerMuster(galaxy.seed, home, 1);
      world.steer(ada, home, muster.x, muster.y);
      run(25_000);
      expect(holding()?.owner).toBe(ada);
      expect([ada, bob, cy, di].map((id) => player(id).renown)).toEqual([HOME_RENOWN, HOME_RENOWN / 2, HOME_RENOWN / 2, 0]);
      for (const ally of [bob, cy]) expect(news.filter((item) => item.to === ally).map((item) => item.text)).toContainEqual(expect.stringMatching(/^You helped hold .+ against the Tide, and earned 1 Renown\.$/));
      expect(news.some((item) => item.to === di && item.text.includes('helped hold'))).toBe(false);
    });

    it('calls up ships with orders to relieve sieges', () => {
      const g = guarded(undefined, galaxy, true);
      const inside = g.world as unknown as { changed(ship: Ship): void };
      const [first] = g.ships(g.ada);
      inside.changed({ ...first!, id: 'spare', at: HOME.near[0]!, claim: null, order: { kind: 'relieve' } });
      expect(g.world.move(g.ada, first!.id, g.free(4))).toEqual({ ok: true });
      g.clock.now = startAt - 1;
      g.world.tick();
      expect(g.ships(g.ada).find((ship) => ship.id === 'spare')!.journey).toBeNull();
      g.clock.now = startAt;
      g.world.tick();
      expect(g.ships(g.ada).find((ship) => ship.id === 'spare')!.journey!.stops.at(-1)!.id).toBe(g.home);
    });

    it('passes a system nobody holds by the time it gets there', () => {
      const g = guarded(undefined, galaxy, true);
      g.clock.now = tremorAt;
      g.world.tick();
      const inside = g.world as unknown as { holdings: Map<string, string> };
      inside.holdings.delete(g.home);
      g.clock.now = startAt;
      g.world.tick();
      expect(g.world.snapshot().tide).toMatchObject({ n: 2, last: { held: 0, fell: 0, winner: null } });
    });

    it('is as it was after a restart, and waits while the server is down', () => {
      const store = new SqliteStore(':memory:');
      const { world, clock, home } = struck(['cutter'], 0, 1, store);
      const again = (at: number) => new World(galaxy, store, () => at, () => 0, 1, true, false, true);
      expect(again(clock.now).snapshot().tide).toEqual(world.snapshot().tide);
      // Two days later it has not come in: there is time to look first.
      const back = clock.now + 2 * 86_400_000;
      const later = again(back);
      const { strikes, hidden = [] } = later.snapshot().tide;
      expect(Math.min(strikes[0]!.landsAt, ...hidden.map(({ passesAt, litAt, state }) => (state === 'past' ? litAt : passesAt)))).toBe(back + GATHER_MS);
      later.tick();
      expect(later.snapshot().holdings.map((holding) => holding.system)).toEqual([home]);
      store.close();
    });

    it('puts back batteries it destroyed in a fight that a restart cut short, and remembers who lost ships there', () => {
      const store = new SqliteStore(':memory:');
      const { world, clock, run, ada, home, until, holding } = struck(['cutter'], 2, 6, store);
      const bob = world.join(undefined, 'Bob').playerId;
      world.ally(ada, bob);
      world.ally(bob, ada);
      world.view(ada, home);
      until(landsAt);
      for (let i = 0; i < 60 && holding()!.defence === 2; i++) run(500);
      expect(holding()!.defence).toBe(1);
      const before = world as unknown as { fallen: Map<string, Set<string>>; saveTide(): void };
      before.fallen.set(home, new Set([bob]));
      before.saveTide();
      store.commit();

      // The server stops dead, and the fight waits for people to come back.
      const again = new World(galaxy, store, () => clock.now, () => 0, 1, true, false, true);
      const after = () => again.snapshot().holdings.find((h) => h.system === home);
      expect(Object.keys(again.snapshot().tide)).not.toContain('fights');
      again.tick();
      expect(after()!.defence).toBe(1);
      const inside = again as unknown as { tide: { strikes: { breakers: number }[] }; changed(ship: Ship): void };
      inside.tide.strikes[0]!.breakers = 1;
      for (let i = 0; i < 6; i++) inside.changed({ id: `late${i}`, owner: ada, at: home, journey: null, claim: null, order: { kind: 'guard' }, fit: 'cutter' });
      clock.now = again.snapshot().tide.strikes[0]!.landsAt;
      again.tick();
      expect(again.snapshot().tide.last).toMatchObject({ held: 1, fell: 0 });
      expect(after()).toMatchObject({ owner: ada, defence: 2 });
      expect(again.snapshot().players.find((p) => p.id === bob)!.renown).toBe(HOME_RENOWN / 2);
      store.close();
    });

    it('starts afresh from a save with the Tide as it used to be', () => {
      const store = new MemoryStore();
      const old = { n: 7, origin: null, tremorAt: 5, startAt: 9, last: { n: 6, winner: null, renown: 0 }, done: 0 };
      store.tide = old as unknown as NonNullable<MemoryStore['tide']>;
      const { world } = guarded(store, galaxy, true);
      expect(world.snapshot().tide).toEqual({ n: 7, origin: null, tremorAt, startAt, strikes: [], last: null, count: EXPECTED });
    });

    it('can keep a slower pace than the rest of the game', () => {
      const { tide } = new World(galaxy, new MemoryStore(), () => 0, () => 0, 1, 360).snapshot();
      expect(tide).toMatchObject({ tremorAt: CALM_MS * 360, startAt: (CALM_MS + WARNING_MS) * 360 });
    });
  });

  /** Bob brings the ships given to Ada's home, which has batteries and no ships of hers. */
  function assault(batteries: number, fits: Fit[], store?: Store) {
    const g = guarded(store);
    const bob = g.world.join(undefined, 'Bob').playerId;
    g.world.tick();
    fund(g.world, g.ada);
    g.run(90_000);
    for (let i = 0; i < batteries; i++) expect(g.world.fortify(g.ada, g.home)).toEqual({ ok: true });
    const inside = g.world as unknown as { ships: Map<string, Ship>; destroy(ship: Ship): void; changed(ship: Ship): void };
    const bobHome = g.ships(bob)[0]!.at;
    for (const { id } of g.ships(bob)) inside.destroy(inside.ships.get(id)!);
    const bobs = fits.map((fit, i) => {
      inside.changed({ id: `bob${i}`, owner: bob, at: bobHome, journey: null, claim: null, order: { kind: 'guard' }, fit });
      return `bob${i}`;
    });
    const adas = g.ships(g.ada)[0]!.id;
    g.fly(g.ada, adas, g.free(4, 0));
    expect(g.world.move(bob, bobs, g.home)).toEqual({ ok: true });
    g.run(g.ships(bob)[0]!.journey!.stops.at(-1)!.at - g.clock.now + FIELD_STEP_MS);
    const holding = () => g.world.snapshot().holdings.find((h) => h.system === g.home)!;
    const battles = () => g.deltas.flatMap((d) => d.battles ?? []);
    g.deltas.length = 0;
    return { ...g, bob, bobs, bobHome, adas, holding, battles };
  }

  it('has arriving ships wait unharmed while batteries stand, without a siege, a blockade or a halt to building', () => {
    const { world, run, ships, holding, battles, raise, ada, bob, home } = assault(2, ['cutter', 'cutter', 'cutter']);
    run(120_000);
    expect(battles()).toEqual([]);
    expect(ships(bob)).toHaveLength(3);
    expect(ships(bob).every((ship) => ship.claim === null)).toBe(true);
    expect(holding()).toEqual({ system: home, owner: ada, defence: 2, darkAt: null });
    raise(ada, home);
    expect(ships(ada)).toHaveLength(2);
    expect(world.fortify(ada, home)).toEqual({ ok: true });
    // They are at the system all the same, so she can cancel one ship and no more, also of those ordered since.
    fund(world, ada);
    for (let i = 0; i < 3; i++) expect(world.build(ada, home)).toEqual({ ok: true });
    const [first, second] = world.snapshot().builds;
    expect(world.cancel(ada, first!.id)).toEqual({ ok: true });
    expect(world.build(ada, home)).toEqual({ ok: true });
    for (const { id } of [second!, world.snapshot().builds.at(-1)!]) expect(world.cancel(ada, id)).toMatchObject({ ok: false, code: 'locked' });
  });

  it('lets a pilot fly in and take the batteries one at a time, after which the siege begins', () => {
    const { world, run, ships, holding, battles, news, ada, bob, home } = assault(2, ['cutter', 'cutter', 'cutter', 'cutter']);
    world.view(bob, home);
    const hulls = () => holding().hulls?.reduce((sum, hull) => sum + hull, 0) ?? holding().defence * BATTERY.hull;
    let struck = 0;
    const fight = (ms: number) => {
      for (let t = 0; t < ms; t += 100) {
        const before = hulls();
        run(100);
        if (hulls() >= before || holding().defence === 0) continue;
        // Its holder can do nothing for it while it is being fired on.
        expect(world.fortify(ada, home)).toMatchObject({ ok: false, code: 'contested' });
        struck++;
      }
    };
    for (const post of batteryPosts(galaxy.seed, home, MAX_DEFENCE).slice(0, 2)) {
      world.steer(bob, home, post.x * 3, post.y * 3);
      fight(20_000);
      world.steer(bob, home, post.x, post.y);
      fight(20_000);
    }
    expect(struck).toBeGreaterThan(0);
    expect(holding().defence).toBe(0);
    expect(battles().some((battle) => battle.forces)).toBe(false);
    expect(ships(bob).length).toBeGreaterThan(2);
    expect(ships(bob).some((ship) => ship.claim)).toBe(true);
    expect(news.filter((n) => n.to === bob).at(-1)!.text).toMatch(/^Battery destroyed at .* a siege can begin\.$/);
    expect(news.filter((n) => n.to === ada).at(-1)!.text).toMatch(/^Bob destroyed a battery of yours/);
  });

  it('settles the fight by strength only when the pilot leaves it to their ships', () => {
    const { world, ships, holding, battles, bob, home } = assault(1, ['bulwark', 'lance', 'lance']);
    expect(battles()).toEqual([]);
    expect(world.autofight(bob, home)).toEqual({ ok: true });
    expect(battles()).toMatchObject([{ at: home, attacker: bob, by: 'ship', passing: false, forces: { attacker: { lost: [], fled: false }, defender: { ships: ['battery'], lost: ['battery'] } } }]);
    expect(holding().defence).toBe(0);
    expect(ships(bob)).toHaveLength(3);
    expect(ships(bob).filter((ship) => ship.claim)).toHaveLength(1);
    expect(world.autofight(bob, home)).toMatchObject({ ok: false, code: 'no-enemy' });
  });

  it('turns a weak force back at half strength, only to the edge if it holds no other system, and leaves the batteries damaged', () => {
    const { world, run, frames, ships, holding, bob, home } = assault(3, ['cutter', 'cutter', 'cutter', 'cutter']);
    const { holdings } = world as unknown as { holdings: Map<string, string> };
    for (const [system, owner] of [...holdings]) if (owner === bob) holdings.delete(system);
    expect(world.autofight(bob, home)).toEqual({ ok: true });
    expect(ships(bob)).toHaveLength(2);
    expect(holding().hulls?.some((hull) => hull < BATTERY.hull) || holding().defence < 3).toBe(true);
    const { hulls, defence } = holding();
    world.view(bob, home);
    run(60_000);
    // They wait out of range, and nothing mends by itself.
    for (const u of frames.at(-1)!.units.filter((u) => u.owner === bob)) expect(Math.hypot(u.x, u.y)).toBeGreaterThan(ENTRY_RADIUS - 5);
    expect(ships(bob)).toHaveLength(2);
    expect(holding()).toMatchObject({ defence, hulls });
  });

  it('will not settle a fight against someone who is flying their ships there', () => {
    const { world, run, ships, fly, ada, bob, adas, home } = assault(1, ['cutter', 'cutter']);
    fly(ada, adas, home);
    world.view(ada, home);
    run(200);
    expect(world.autofight(bob, home)).toMatchObject({ ok: false, code: 'contested' });
    world.view(ada, null);
    expect(world.autofight(bob, home)).toEqual({ ok: true });
    // Her ship and battery fought beside each other.
    expect(ships(ada).length + ships(bob).length).toBeLessThan(3);
  });

  it('keeps damaged batteries across a restart, and has them hold ships off again', () => {
    const store = new SqliteStore(':memory:');
    const { world, holding, clock, bob, home } = assault(3, ['cutter', 'cutter', 'cutter', 'cutter'], store);
    world.autofight(bob, home);
    const before = holding();
    expect(before.hulls).toBeDefined();
    const again = new World(galaxy, store, () => clock.now, () => 0, 1, false, false, true);
    again.tick();
    expect(again.snapshot().holdings.find((h) => h.system === home)).toEqual(before);
    expect(again.snapshot().ships.filter((ship) => ship.owner === bob && ship.claim)).toEqual([]);
    store.close();
  });

  it('keeps the damage ships have over a restart, even one nobody planned', () => {
    const store = new SqliteStore(':memory:');
    const { world, clock, ships, run, bob, home } = assault(0, ['cutter', 'bulwark'], store);
    type Hulls = { hullAt(ship: Ship, t: number): number; setHull(ship: Ship, hull: number, t: number): void; shaken: Map<string, number> };
    const inside = world as unknown as Hulls;
    const hulls = (of: World) => Object.fromEntries(of.snapshot().ships.filter((ship) => ship.owner === bob).map((ship) => [ship.id, Math.round((of as unknown as Hulls).hullAt(ship, clock.now))]));
    const restarted = () => new World(galaxy, store, () => clock.now, () => 0, 1, false, false, true);
    for (const ship of ships(bob)) inside.setHull(ship, 30, clock.now);
    inside.shaken.set('bob0', clock.now + 60_000);
    // Stopped properly, nothing at all is lost.
    world.rest();
    expect(hulls(restarted())).toEqual({ bob0: 30, bob1: 30 });
    expect((restarted() as unknown as Hulls).shaken.get('bob0')).toBe(clock.now + 60_000);

    // On the way a ship does not mend, whether the server is up or not. Cut off, it has lost no more than a moment.
    expect(world.move(bob, ['bob0'], elsewhere(40, home))).toEqual({ ok: true });
    run(3000);
    const flying = hulls(world).bob0!;
    expect(flying).toBeLessThan(40);
    expect(hulls(restarted()).bob0).toBe(flying);
    // The one that stayed mends, and once it is whole there is nothing left to save.
    run(120_000);
    expect(hulls(world).bob1).toBe(FITS.bulwark.hull);
    expect(store.load().damage.map((damage) => damage.ship)).not.toContain('bob1');
    // A ship that is destroyed leaves nothing behind.
    const { destroy, ships: all } = world as unknown as { destroy(ship: Ship): void; ships: Map<string, Ship> };
    destroy.call(world, all.get('bob0')!);
    expect(store.load().damage).toEqual([]);
    store.close();
  });

  it('settles a fight with hostile wardens too, and takes the system if they are beaten', () => {
    const { world, deltas, ships, holder, left, fly, ada, free, quiet } = guarded();
    const target = free(4);
    quiet(target);
    fly(ada, ships(ada)[0]!.id, target);
    expect(left(target)).toBe(1);
    expect(world.autofight(ada, target)).toEqual({ ok: true });
    expect(deltas.flatMap((d) => d.battles ?? [])).toMatchObject([{ at: target, attacker: ada, defender: '', by: 'wardens', forces: { attacker: { ships: ['cutter'], lost: [] }, defender: { ships: ['sentry'], lost: ['sentry'] } } }]);
    expect(holder(target)).toBe(ada);
  });

  describe('raiders who come for a system', () => {
    /** The number of a system's den, if it has one. */
    const denOf = (system: string) => outskirtsOf(galaxy.seed, system).sites.find((site) => site.kind === 'den')?.id ?? null;

    /** Ada's ships, so many, at a hostile system with one warden and at least three raiders, with a den or without. */
    function raided(count: number, store: Store = new MemoryStore(), den = false) {
      const g = guarded(store);
      const target = galaxy.systems.find((s) => s.tier === 4 && s.id !== g.home && peopleOf(galaxy.seed, s.id, economyOf(s)).trust < 0 && populationOf(s).wardens === 1 && wardenKindOf(s) === 'sentry' && outskirtsOf(galaxy.seed, s.id).raiders.length >= 3 && (denOf(s.id) !== null) === den)!.id;
      const raiders = outskirtsOf(galaxy.seed, target).raiders.length;
      const { ships: all } = g.world as unknown as { ships: Map<string, Ship> };
      const [first] = all.values();
      for (let i = 1; i < count; i++) all.set(`more${i}`, { ...first!, id: `more${i}` });
      const ids = [...all.keys()];
      const send = (which = ids) => {
        expect(g.world.move(g.ada, which, target)).toEqual({ ok: true });
        g.run(all.get(which[0]!)!.journey!.stops.at(-1)!.at - g.clock.now + FIELD_STEP_MS);
      };
      const { wardensFell, flush } = g.world as unknown as { wardensFell(system: string, left: number, by: string[], t: number): void; flush(): void };
      /** Has the wardens gone, as if her ships had just destroyed them. */
      const clear = () => {
        const { fields } = g.world as unknown as { fields: Map<string, Field> };
        fields.get(target)?.settle('wardens', new Map());
        wardensFell.call(g.world, target, 0, [g.ada], g.clock.now);
        flush.call(g.world);
      };
      const rovers = (world = g.world) => world.snapshot().raiders.find((r) => r.system === target)?.left ?? raiders;
      return { ...g, target, raiders, ids, send, clear, rovers, all };
    }

    it('does not give a system to ships that destroy its wardens and are then destroyed by raiders', () => {
      const store = new SqliteStore(':memory:');
      const { world, clock, run, ada, target, send, clear, holder, left, ships, news, raiders, deltas } = raided(1, store);
      send();
      world.view(ada, target);
      clear();
      expect(news.at(-1)).toEqual({ to: ada, text: expect.stringMatching(new RegExp(`^The wardens of .+ are gone, and ${raiders} raiders are coming in to take it\\.`)) });
      world.steer(ada, target, 0, 0);
      for (let i = 0; i < 1200 && ships(ada).length > 0; i++) {
        run(100);
        expect(holder(target)).toBeUndefined();
      }
      // One ship is not enough for them all.
      expect(ships(ada).filter((ship) => ship.at === target)).toEqual([]);
      expect(deltas.flatMap((d) => d.battles ?? []).at(-1)).toMatchObject({ at: target, attacker: ada, by: 'raiders' });
      run(20_000);
      expect(holder(target)).toBeUndefined();
      expect(left(target)).toBe(0);
      const later = new World(galaxy, store, () => clock.now, () => 0, 1, false, false, true);
      expect(later.snapshot().holdings.some((h) => h.system === target)).toBe(false);
      expect(later.snapshot().raiders).toEqual(world.snapshot().raiders);
      store.close();
    });

    it('gives it to ships that destroy the raiders too', () => {
      const { world, run, ada, target, send, clear, holder, ships, rovers, news } = raided(4);
      send();
      world.view(ada, target);
      clear();
      world.steer(ada, target, 0, 0);
      let before = rovers();
      for (let i = 0; i < 1200 && rovers() > 0; i++) {
        expect(holder(target)).toBeUndefined();
        before = rovers();
        run(100);
      }
      run(200);
      expect(before).toBeGreaterThan(0);
      expect(rovers()).toBe(0);
      expect(holder(target)).toBe(ada);
      expect(ships(ada)).toHaveLength(4);
      expect(news.some((item) => /^Raider destroyed: 14 credits\. (A raider|\d raiders) still stands? between you and /.test(item.text))).toBe(true);
    });

    it('leaves raiders out of it if they were all destroyed first', () => {
      const { run, ada, target, send, clear, holder, quiet } = raided(1);
      send();
      quiet(target);
      clear();
      run(200);
      expect(holder(target)).toBe(ada);
    });

    it('lets ships that come later wait at the edge, and choose', () => {
      const { world, run, ada, home, target, ids, send, clear, holder, ships, rovers, frames, raiders } = raided(6);
      send([ids[0]!]);
      clear();
      // The first leaves it to the raiders.
      expect(world.move(ada, ids[0]!, home)).toEqual({ ok: true });
      run(60_000);
      expect(holder(target)).toBeUndefined();
      send(ids.slice(1));
      world.view(ada, target);
      run(30_000);
      const units = frames.at(-1)!.units;
      const mine = units.filter((unit) => unit.owner === ada);
      expect(mine).toHaveLength(5);
      for (const ship of mine) expect(ship).toMatchObject({ hull: SHIP_HULL, aim: null });
      const holding = units.filter((unit) => unit.id.startsWith('r'));
      expect(holding).toHaveLength(raiders);
      for (const raider of holding) expect(Math.hypot(raider.x, raider.y)).toBeCloseTo(RAIDER_ORBIT, -1);
      expect(holder(target)).toBeUndefined();
      expect(rovers()).toBe(raiders);
      // Left to fight, they take on the raiders, and with them gone have the system.
      expect(world.autofight(ada, target)).toEqual({ ok: true });
      run(200);
      expect(rovers()).toBe(0);
      expect(holder(target)).toBe(ada);
      expect(ships(ada)).toHaveLength(6);
    });

    it('has them destroy the den too, whose raiders come out to defend it', () => {
      const { world, run, ada, target, send, clear, holder, rovers, news, frames, store } = raided(8, undefined, true);
      const den = denOf(target)!;
      send();
      world.view(ada, target);
      clear();
      const said = news.map((item) => item.text);
      expect(said.some((text) => /^The wardens of .+ coming in to take it\. Destroy them all, and the den they come from, and the system is yours\. The den is on your radar\.$/.test(text))).toBe(true);
      // Eight ships bring more of them in.
      expect(said.at(-1)).toMatch(new RegExp(`^So many ships at .+: a pack of ${drawnBy(8)} more raiders is coming in\\.$`));
      run(200);
      // It is on the chart, wherever the ships are.
      expect(frames.at(-1)!.view.sites).toMatchObject([{ id: den, kind: 'den', spent: false, aim: null }]);
      // With the raiders gone the system is still not theirs. Her ships are made to last, so that they get that far.
      const { fields } = world as unknown as { fields: Map<string, { ships: Map<string, { hull: number; max: number }> }> };
      for (const unit of fields.get(target)!.ships.values()) unit.hull = unit.max = 1e6;
      world.steer(ada, target, 0, 0);
      for (let i = 0; i < 1200 && rovers() > 0; i++) run(100);
      run(200);
      expect(rovers()).toBe(0);
      expect(world.snapshot().raiders).toContainEqual({ system: target, left: 0, den: true });
      expect(holder(target)).toBeUndefined();
      expect(news.some((item) => /^(Level \d )?(Raider|Darter|Sniper|Brute) destroyed: \d+ credits\. The raiders' den still stands between you and /.test(item.text))).toBe(true);
      // Its guns fire first, and the first hit on it brings out who is inside.
      // Named from the main world, out of sight, they go all the way to it.
      expect(world.target(ada, target, `d${den}`)).toEqual({ ok: true });
      let most = 0;
      for (let i = 0; i < 1200 && holder(target) === undefined; i++) {
        run(100);
        most = Math.max(most, rovers());
        // Whatever has come out is saved as it happens.
        const saved = (store as MemoryStore).outskirts.get(target)!;
        expect(world.snapshot().raiders.find((r) => r.system === target)!.left).toBe(saved.out.length);
      }
      expect(news.some((item) => /^The den at .+ is awake\. /.test(item.text))).toBe(true);
      expect(most).toBeGreaterThan(0);
      expect(news.some((item) => /^Raider den destroyed: 120 credits\./.test(item.text))).toBe(true);
      expect(world.snapshot().raiders).toContainEqual({ system: target, left: 0, den: false, rescuer: ada });
      expect(holder(target)).toBe(ada);
    });

    it('does not man a den again for whoever leaves and comes back, until raiders have had time to', () => {
      const store = new SqliteStore(':memory:');
      const { world, clock, run, ada, home, target, ids, send, clear, holder } = raided(3, store, true);
      send();
      world.view(ada, target);
      clear();
      const inside = world as unknown as { fields: Map<string, Field>; changeOutskirts(system: string, change: object): void; outskirts: Map<string, { crew: number | null; out: number[]; downed: number[] }> };
      inside.changeOutskirts(target, { crew: 4, out: [100, 101], downedAt: clock.now });
      expect(world.move(ada, ids, home)).toEqual({ ok: true });
      run(30_000);
      expect(inside.fields.has(target)).toBe(false);
      send();
      const field = inside.fields.get(target)!;
      expect(field.crew).toBe(4);
      expect(field.sorties).toEqual([100, 101]);
      // So it is after a restart.
      store.commit();
      const later = new World(galaxy, store, () => clock.now, () => 0, 1, false, false, true);
      expect(later.snapshot().raiders).toEqual(world.snapshot().raiders);
      expect((later as unknown as typeof inside).outskirts.get(target)).toMatchObject({ crew: 4, out: [100, 101] });
      // Left alone for long enough, those who came out go back in and the den is as it was.
      for (let i = 0; i < 1200 && inside.outskirts.get(target)!.crew !== null; i++) run(500);
      expect(inside.outskirts.get(target)).toMatchObject({ crew: null, out: [], downed: [] });
      expect(field.sorties).toEqual([]);
      expect(holder(target)).toBeUndefined();
      store.close();
    });

    it('has ships left to fight take on the den last, all of it', () => {
      const { world, ada, target, send, holder, ships, deltas, raiders, news, ids, all } = raided(10, undefined, true);
      ids.forEach((id, i) => (all.get(id)!.fit = i < 6 ? 'lance' : i < 9 ? 'bulwark' : 'tender'));
      send();
      deltas.length = 0;
      expect(world.autofight(ada, target)).toEqual({ ok: true });
      const battles = deltas.flatMap((d) => d.battles ?? []);
      expect(battles.map((battle) => battle.by)).toEqual(['wardens', 'raiders', 'raiders']);
      expect(battles[1]!.forces!.defender.ships).toHaveLength(raiders + drawnBy(10));
      expect(battles[1]!.forces!.defender.ships.every(isRaider)).toBe(true);
      expect(battles[2]!.forces!.defender.ships[0]).toBe('den');
      expect(battles[2]!.forces!.defender.lost).toEqual(battles[2]!.forces!.defender.ships);
      expect(holder(target)).toBe(ada);
      expect(world.snapshot().raiders).toContainEqual({ system: target, left: 0, den: false, rescuer: ada });
      expect(ships(ada).length).toBeGreaterThan(5);
      expect(news.some((item) => /^Raider den destroyed: 120 credits\./.test(item.text))).toBe(true);
    });

    it('has ships left to fight take on the wardens and then the raiders', () => {
      const { world, ada, target, send, holder, ships, deltas, raiders } = raided(1);
      send();
      deltas.length = 0;
      expect(world.autofight(ada, target)).toEqual({ ok: true });
      const battles = deltas.flatMap((d) => d.battles ?? []);
      expect(battles.map((battle) => battle.by)).toEqual(['wardens', 'raiders']);
      expect(battles[1]!.forces!.defender.ships).toHaveLength(raiders);
      expect(battles[1]!.forces!.defender.ships.every(isRaider)).toBe(true);
      expect(ships(ada).filter((ship) => ship.at === target)).toEqual([]);
      expect(holder(target)).toBeUndefined();
      expect(world.snapshot().chronicle.at(-1)!.text).toMatch(/^Ada's 1 Cutter attacked the .*\d (Raider|Darter|Sniper)s?.* at .+\. Ada lost it; The raiders lost /);
    });

    it('makes up the losses of raiders who hold a system, but only after a while', () => {
      const { world, run, ada, home, target, send, clear, quiet, rovers, raiders, clock } = raided(1);
      send();
      quiet(target, 1);
      clear();
      expect(world.move(ada, world.snapshot().ships[0]!.id, home)).toEqual({ ok: true });
      run(1000);
      expect(rovers()).toBe(1);
      clock.now += RAIDER_RETURN_MS - 2000;
      run(200);
      expect(rovers()).toBe(1);
      run(2000);
      expect(rovers()).toBe(raiders);
    });

    it('starts nobody at a system raiders hold', () => {
      const { world, run, ada, home, ids, send, clear, target } = raided(1);
      send(ids);
      clear();
      run(100);
      const { starts } = world as unknown as { starts: string[][] };
      starts.unshift([target]);
      expect(world.move(ada, ids, home)).toEqual({ ok: true });
      run(60_000);
      const bob = world.join(undefined, 'Bob').playerId;
      run(100);
      const { at } = world.snapshot().ships.find((ship) => ship.owner === bob)!;
      expect(at).not.toBe(target);
      // Wherever they do start is theirs, whatever raiders it has.
      expect(world.snapshot().holdings).toContainEqual(expect.objectContaining({ system: at, owner: bob }));
    });
  });

  it('will not settle a fight with people who are not enemies', () => {
    const { world, ships, fly, left, ada, free } = guarded();
    const target = free(4, 0);
    expect(world.autofight(ada, target)).toMatchObject({ ok: false, code: 'no-ships' });
    fly(ada, ships(ada)[0]!.id, target);
    expect(world.autofight(ada, target)).toMatchObject({ ok: false, code: 'no-enemy' });
    expect(left(target)).toBe(1);
  });

  it('refuses orders for a system the player has no ships at, and shows them nothing of it', () => {
    const { world, frames, run, ada, free } = guarded();
    const target = free(4);
    expect(world.steer(ada, target, 0, 0)).toMatchObject({ ok: false, code: 'no-ships' });
    expect(world.view(ada, target)).toEqual({ ok: true });
    run(1000);
    expect(frames).toEqual([]);
    expect(world.view(ada, 'nowhere')).toMatchObject({ ok: false, code: 'unknown-system' });
  });

  /** Ada at home, watching it, and a structure there of the kind asked for. */
  function exploring(kind: SiteKind, store?: Store) {
    const g = guarded(store);
    const plan = outskirtsOf(galaxy.seed, g.home);
    const target = plan.sites.find((site) => site.kind === kind);
    g.world.view(g.ada, g.home);
    return { ...g, target };
  }

  it('pays for a derelict once, tells its finder, and remembers both over a restart', () => {
    const store = new SqliteStore(':memory:');
    const { world, clock, news, frames, run, ada, home, target } = exploring('derelict', store);
    run(500);
    expect(frames.at(-1)!.view.sites).toEqual([]);
    const paid: number[] = [];
    let last = world.snapshot().players[0]!;
    world.onDelta = (delta) => {
      for (const p of delta.players ?? []) {
        // What came in beyond what her systems earned.
        const extra = p.credits - creditsAt(last, p.asOf);
        if (extra > 1) paid.push(Math.round(extra));
        last = structuredClone(p);
      }
    };
    world.steer(ada, home, target!.x, target!.y);
    run(40_000);
    expect(news.map((n) => n.text)).toContain(`Derelict stripped: ${target!.worth} credits.`);
    expect(news.every((n) => n.to === ada)).toBe(true);
    expect(news[0]!.text).toMatch(/^Found in the outskirts of /);
    expect(paid.filter((n) => n === target!.worth)).toHaveLength(1);
    expect(frames.at(-1)!.view.sites.find((s) => s.id === target!.id)).toMatchObject({ kind: 'derelict', spent: true });

    const later = new World(galaxy, store, () => clock.now, () => 0, 1, false, false, true);
    const seen: FieldView[] = [];
    later.onField = (_system, view) => seen.push(view);
    later.onNews = (_to, text) => expect(text).not.toContain('stripped');
    later.join(undefined, 'Bob');
    const bob = later.snapshot().players.find((p) => p.name === 'Bob')!.id;
    expect(bob).not.toBe(ada);
    expect(store.load().outskirts.find(({ system }) => system === home)!.gone).toContain(target!.id);
    expect(store.load().charts.find((c) => c.player === ada && c.system === home)!.found).toContain(target!.id);
    store.close();
  });

  it('counts a ship off in the outskirts as neither holding a system nor taking it', () => {
    const { raise, world, run, ships, holder, ada, bob, home } = meeting();
    // While both are in the haven, nobody can besiege it. Ada's ship goes off exploring, so Bob's can.
    expect(ships(bob)[0]!.claim).toBeNull();
    world.steer(ada, home, 0, 100);
    run(20_000);
    expect(ships(bob)[0]!.claim).not.toBeNull();
    expect(holder(home)).toBe(ada);
    // Back she comes, and it stops.
    world.steer(ada, home, 0, 70);
    run(5000);
    expect(ships(bob)[0]!.claim).toBeNull();
    // With Bob's off exploring instead, he besieges nothing, and she can build there.
    world.steer(bob, home, 0, -100);
    run(20_000);
    expect(ships(bob)[0]!.claim).toBeNull();
    raise(ada, home);
  });

  it('gathers ships into formation, where a pilot has any', () => {
    const { raise, world, frames, run, ships, free, ada, home } = guarded();
    run(40_000);
    raise(ada, home);
    world.view(ada, home);
    run(4000);
    const [first, second] = ships(ada).map((s) => s.id);
    const gap = () => {
      const [a, b] = [first, second].map((id) => frames.at(-1)!.units.find((u) => u.id === id)!);
      return Math.hypot(a!.x - b!.x, a!.y - b!.y);
    };
    world.steer(ada, home, 0, 0, [second!]);
    run(8000);
    expect(gap()).toBeGreaterThan(30);
    expect(world.form(ada, free(4), 'line')).toMatchObject({ ok: false, code: 'no-ships' });
    expect(world.form(ada, home, 'line')).toEqual({ ok: true });
    run(15_000);
    expect(gap()).toBeCloseTo(SPACING, 0);
  });

  it('flies only the ships named, by hand or to a point', () => {
    const { raise, world, frames, run, ships, ada, home } = guarded();
    run(40_000);
    raise(ada, home);
    world.view(ada, home);
    // They make room for each other first.
    run(4000);
    const [first, second] = ships(ada).map((s) => s.id);
    const place = (id: string) => {
      const { x, y } = frames.at(-1)!.units.find((u) => u.id === id)!;
      return { x, y };
    };
    const before = [place(first!), place(second!)];
    expect(world.helm(ada, home, 0, 1, [second!])).toEqual({ ok: true });
    run(1000);
    expect(place(first!)).toEqual(before[0]);
    expect(place(second!).y).toBeGreaterThan(before[1]!.y + 2);
    expect(world.steer(ada, home, 0, 0, ['not-hers'])).toMatchObject({ ok: false, code: 'no-ships' });
    expect(world.helm(ada, home, 0, 0, [second!])).toEqual({ ok: true });
  });

  it('makes allies of a warm people with a gift: they build, and are lost if someone destroys their wardens', () => {
    const store = new SqliteStore(':memory:');
    const { raise, world, clock, deltas, news, trusts, run, ships, holder, fly, ada, free, quiet } = guarded(store);
    const target = free(4, 7);
    quiet(target);
    expect(world.gift(ada, target)).toMatchObject({ ok: false, code: 'no-ships' });
    expect(world.build(ada, target)).toMatchObject({ ok: false, code: 'not-yours' });
    fly(ada, ships(ada)[0]!.id, target);
    run(30_000);
    // Docked among neutrals, it takes nothing and is let alone.
    expect(holder(target)).toBeUndefined();
    fund(world, ada, 100);
    const credits = () => creditsAt(world.snapshot().players.find((p) => p.id === ada)!, clock.now);
    const before = credits();
    expect(world.gift(ada, target)).toEqual({ ok: true });
    expect(credits()).toBeCloseTo(before - GIFT_COST);
    expect(trusts).toEqual([{ system: target, trust: ALLY_TRUST }]);
    expect(news.at(-1)!.text).toMatch(/^Gift accepted\. The \w+ of .+ are now your allies\./);
    expect(deltas.flatMap((d) => d.chronicle ?? []).at(-1)!.text).toMatch(/^Ada and the \w+ of .+ became allies\.$/);
    expect(world.gift(ada, target)).toMatchObject({ ok: false, code: 'not-welcome' });
    run(60_000);
    raise(ada, target);
    expect(ships(ada).filter((ship) => ship.at === target)).toHaveLength(2);

    // It is remembered over a restart.
    const later = new World(galaxy, store, () => clock.now, () => 0, 1, false, false, true);
    expect(later.trustIn(ada)).toEqual([{ system: target, trust: ALLY_TRUST }]);
    // Bob attacks them and destroys their warden, with Ada's ships gone home.
    for (const ship of ships(ada)) fly(ada, ship.id, world.snapshot().players.find((p) => p.id === ada)!.capital!);
    const bob = world.join(undefined, 'Bob').playerId;
    fly(bob, ships(bob)[0]!.id, target);
    expect(world.attack(bob, target)).toEqual({ ok: true });
    const [spot] = wardenPosts(galaxy.seed, target, 1);
    world.view(bob, target);
    world.steer(bob, target, spot!.x, spot!.y);
    run(25_000);
    expect(holder(target)).toBe(bob);
    expect(news.filter((n) => n.to === ada).at(-1)!.text).toMatch(/^Bob destroyed the wardens of .+ were your allies\.$/);
    expect(world.build(ada, target)).toMatchObject({ ok: false, code: 'not-yours' });
    store.close();
  });

  it('pays allies of traders, builds cheaper with shipwrights, and shows wayfarers\u2019 charts', () => {
    const { world, store, clock, run, ships, fly, ada, free } = guarded();
    const income = () => world.snapshot().players.find((p) => p.id === ada)!.income;
    const befriend = (craft: Craft) => {
      const target = free(4, 7, craft);
      fly(ada, ships(ada)[0]!.id, target);
      run(60_000);
      expect(world.gift(ada, target)).toEqual({ ok: true });
      return target;
    };
    const before = income();
    const traders = befriend('traders');
    expect(income()).toBeCloseTo(before + INCOME_BY_TIER[4]! * TRADE_SHARE);
    // Turning on them ends it.
    world.attack(ada, traders);
    expect(income()).toBeCloseTo(before);
    expect(world.snapshot().chronicle.at(-1)).toMatchObject({ kind: 'betrayal', system: traders });

    const wayfarers = befriend('wayfarers');
    const charted = store.load().charts.filter((chart) => chart.player === ada);
    expect(charted.find((chart) => chart.system === wayfarers)!.found).toHaveLength(outskirtsOf(galaxy.seed, wayfarers).sites.length);
    expect(charted.length).toBeGreaterThan(1);

    const shipwrights = befriend('shipwrights');
    run(60_000);
    const credits = () => creditsAt(world.snapshot().players.find((p) => p.id === ada)!, clock.now);
    const price = shipPrice(ships(ada).length, 'shipwrights', {});
    expect(price).toBeLessThan(shipPrice(ships(ada).length, null, {}));
    const had = credits();
    expect(world.build(ada, shipwrights)).toEqual({ ok: true });
    expect(credits()).toBeCloseTo(had - price);
  });

  it('builds ships with the fit asked for, and refits docked ones for a fee where it could build', () => {
    const { raise, world, store, clock, run, ships, fly, ada, home, free } = industrial();
    equip(world, home, 'foundry', 'armory');
    run(60_000);
    fund(world, ada);
    expect(ships(ada)[0]!.fit).toBe('cutter');
    raise(ada, home, 'runner');
    const runner = ships(ada).find((s) => s.fit === 'runner')!;
    const cutter = ships(ada).find((s) => s.fit === 'cutter')!;
    const credits = () => creditsAt(world.snapshot().players.find((p) => p.id === ada)!, clock.now);

    const had = credits();
    expect(world.refit(ada, cutter.id, 'cutter')).toEqual({ ok: true });
    expect(credits()).toBe(had);
    expect(world.refit(ada, cutter.id, 'bulwark')).toEqual({ ok: true });
    expect(credits()).toBeCloseTo(had - REFIT_COST);
    expect(store.load().ships.find((s) => s.id === cutter.id)!.fit).toBe('bulwark');
    expect(world.refit('nobody', cutter.id, 'lance')).toMatchObject({ ok: false, code: 'not-joined' });
    expect(world.refit(ada, 'nothing', 'lance')).toMatchObject({ ok: false, code: 'unknown-ship' });

    // The same trip, three ways.
    const target = free(4);
    const length = (id: string) => {
      const { stops } = ships(ada).find((s) => s.id === id)!.journey!;
      return stops.at(-1)!.at - stops[0]!.at;
    };
    world.move(ada, runner.id, target);
    world.move(ada, cutter.id, target);
    expect(length(runner.id) / length(cutter.id)).toBeCloseTo(FITS.runner.travel / FITS.bulwark.travel, 2);
    expect(world.refit(ada, runner.id, 'lance')).toMatchObject({ ok: false, code: 'no-presence' });
    run(length(cutter.id) + 1000);
    // Docked, but at a system that is not theirs.
    expect(world.refit(ada, runner.id, 'lance')).toMatchObject({ ok: false, code: 'not-yours' });
    fly(ada, runner.id, home);
    expect(world.refit(ada, runner.id, 'lance')).toEqual({ ok: true });
  });

  it('carries damage through a refit, in view or not, and will not refit a ship in the outskirts', () => {
    const { world, clock, frames, run, ships, ada, home } = industrial();
    equip(world, home, 'foundry', 'armory');
    run(60_000);
    fund(world, ada);
    const id = ships(ada)[0]!.id;
    const hull = () => frames.at(-1)!.units.find((u) => u.id === id)!;
    const { hulls } = world as unknown as { hulls: Map<string, { hull: number; at: number }> };
    hulls.set(id, { hull: 50, at: clock.now });
    expect(world.refit(ada, id, 'bulwark')).toEqual({ ok: true });
    world.view(ada, home);
    run(200);
    // Half of what it can take, and a moment's mending.
    expect(hull().max).toBe(200);
    expect(hull().hull).toBeGreaterThanOrEqual(100);
    expect(hull().hull).toBeLessThanOrEqual(102);
    expect(world.refit(ada, id, 'lance')).toEqual({ ok: true });
    run(100);
    expect(hull().max).toBe(60);
    expect(hull().hull).toBeLessThanOrEqual(32);
    world.steer(ada, home, 150, 0);
    run(15_000);
    expect(world.refit(ada, id, 'cutter')).toMatchObject({ ok: false, code: 'no-presence' });
  });

  it('takes no gifts from an enemy, but a hostile people can be won over by destroying raiders', () => {
    const { world, news, run, ships, fly, ada, home } = guarded();
    const target = galaxy.systems.find((g) => g.tier === 4 && g.id !== home && peopleOf(galaxy.seed, g.id, economyOf(g)).trust === -6 && !isStronghold(galaxy.seed, g) && !outskirtsOf(galaxy.seed, g.id).sites.some((site) => site.kind === 'den'))!.id;
    fly(ada, ships(ada)[0]!.id, target);
    run(60_000);
    expect(world.gift(ada, target)).toMatchObject({ ok: false, code: 'not-welcome' });
    world.view(ada, target);
    // Go looking along the raiders' beats until three are down.
    const beats = outskirtsOf(galaxy.seed, target).raiders;
    for (let i = 0; i < 400 && (world.trustIn(ada)[0]?.trust ?? -6) < 0; i++) {
      const beat = beats[i % beats.length]!;
      const { x, y } = beat[i % beat.length]!;
      if (ships(ada)[0]!.at !== target) break;
      world.steer(ada, target, x, y);
      for (let s = 0; s < 15 && (world.trustIn(ada)[0]?.trust ?? -6) < 0; s++) run(1000);
    }
    expect(world.trustIn(ada)).toEqual([{ system: target, trust: expect.toSatisfy((trust: number) => trust >= 0) }]);
    expect(news.some((n) => /noticed, but are still your enemies\.$/.test(n.text))).toBe(true);
    expect(news.some((n) => /are no longer your enemies\.$/.test(n.text))).toBe(true);
    expect(world.gift(ada, target)).toEqual({ ok: true });
  });

  it('reads orders about the field', () => {
    expect(parseClientMessage('{"type":"gift","at":"a"}')).toEqual({ type: 'gift', at: 'a' });
    expect(parseClientMessage('{"type":"attack","at":"a"}')).toEqual({ type: 'attack', at: 'a' });
    expect(parseClientMessage('{"type":"attack"}')).toBeNull();
    expect(parseClientMessage('{"type":"helm","system":"a","x":0.7,"y":-0.7,"ships":["s1","s2"]}')).toEqual({ type: 'helm', system: 'a', x: 0.7, y: -0.7, ships: ['s1', 's2'] });
    expect(parseClientMessage('{"type":"helm","system":"a","x":5,"y":0}')).toBeNull();
    expect(parseClientMessage('{"type":"steer","system":"a","x":5,"y":0,"ships":[]}')).toBeNull();
    expect(parseClientMessage('{"type":"steer","system":"a","x":5,"y":0,"ships":[1]}')).toBeNull();
    expect(parseClientMessage('{"type":"view","system":"a"}')).toEqual({ type: 'view', system: 'a' });
    expect(parseClientMessage('{"type":"view","system":null}')).toEqual({ type: 'view', system: null });
    expect(parseClientMessage('{"type":"steer","system":"a","x":1.5,"y":-20}')).toEqual({ type: 'steer', system: 'a', x: 1.5, y: -20 });
    expect(parseClientMessage('{"type":"steer","system":"a","x":"1","y":0}')).toBeNull();
    expect(parseClientMessage('{"type":"steer","system":"a","x":1e9,"y":0}')).toBeNull();
  });
});

describe('World: pace', () => {
  it('stretches every duration and slows income by the same factor', () => {
    const clock = { now: 1_000_000 };
    const world = new World(galaxy, new MemoryStore(), () => clock.now, () => 0, 10, false);
    const quick = new World(galaxy, new MemoryStore(), () => clock.now, () => 0, 1, false);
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

describe('World: sieges', () => {
  it('ends a siege at the watch its holder had when it began, wherever the watch moves to', () => {
    const { world, clock, ship, holder, player, wait, send, chain, ada, bob } = onTheLine();
    chain();
    expect(world.setWatch(ada, clock.now + 30_000)).toEqual({ ok: true });
    expect(player(ada).watch).toBe((clock.now + 30_000) % WATCH_CYCLE_MS);
    // Bob reaches D before that watch begins, so the siege ends when it closes.
    const ends = clock.now + 30_000 + WATCH_WINDOW_MS;
    send(bob, ship(bob).id, 'd');
    expect(ship(bob).claim!.doneAt).toBe(ends);
    world.setWatch(ada, clock.now + 100_000);
    expect(ship(bob).claim!.doneAt).toBe(ends);
    wait(ends - clock.now - 1);
    expect(holder('d')).toBe(ada);
    wait(1);
    expect(holder('d')).toBe(bob);
  });

  it('makes a siege that begins during a watch wait for the next one', () => {
    const { world, clock, ship, send, chain, ada, bob } = onTheLine();
    chain();
    world.setWatch(ada, clock.now + 8_000);
    send(bob, ship(bob).id, 'd');
    // Bob docks a little after the watch began.
    expect(ship(bob).claim!.doneAt).toBe(clock.now - 1300 + WATCH_CYCLE_MS + WATCH_WINDOW_MS);
  });

  it('is no slower than claiming a free system once the system goes dark', () => {
    const { world, clock, ship, ships, holder, wait, darkAt, reachD, ada, bob } = onTheLine();
    const [, second] = reachD();
    // Ada's ship leaves D, which is cut off; Bob besieges it before its reserves run out.
    world.move(ada, second, 'a');
    world.move(bob, ship(bob).id, 'd');
    wait(ship(bob).journey!.stops.at(-1)!.at - clock.now);
    const dark = darkAt('d')!;
    expect(dark).toBeGreaterThan(clock.now);
    expect(ship(bob).claim!.doneAt).toBeGreaterThan(dark + CLAIM_MS);
    wait(dark - clock.now);
    expect(ship(bob).claim!.doneAt).toBe(dark + CLAIM_MS);
    wait(CLAIM_MS);
    expect(holder('d')).toBe(bob);
    expect(ships(ada)).toHaveLength(2);
  });
});

describe('World: standing orders', () => {
  it('sends a ship ordered to relieve to break a siege', () => {
    const { world, deltas, ship, ships, holder, wait, send, chain, ada, bob } = onTheLine();
    const [first, second] = chain();
    expect(world.setOrder(ada, first, 'relieve')).toEqual({ ok: true });
    deltas.length = 0;
    send(bob, ship(bob).id, 'd');
    // The relieving ship sets out by itself; the one on guard stays.
    const fleet = () => new Map(ships(ada).map((s) => [s.id, s]));
    expect(fleet().get(first)!.journey!.stops.at(-1)!.id).toBe('d');
    expect(fleet().get(second)).toMatchObject({ at: 'a', journey: null });
    wait(10_000);
    expect(deltas.flatMap((d) => d.battles ?? [])).toEqual([{ at: 'd', attacker: ada, defender: bob, by: 'ship', passing: false, forces: expect.anything() }]);
    expect(holder('d')).toBe(ada);
    wait(WATCH_CYCLE_MS * 2);
    expect(holder('d')).toBe(ada);
  });

  it("relieves an ally's siege too", () => {
    const { world, ship, ships, wait, send, reachD, ada, bob } = onTheLine();
    reachD();
    const carol = world.join(undefined, 'Carol').playerId;
    world.ally(ada, bob);
    world.ally(bob, ada);
    world.setOrder(bob, ship(bob).id, 'relieve');
    // Carol starts at a free system in the middle and besieges D, which is Ada's.
    for (const s of ships(ada)) world.move(ada, s.id, 'a');
    wait(7000);
    send(carol, ship(carol).id, 'd');
    expect(ship(bob).journey!.stops.at(-1)!.id).toBe('d');
  });

  it('shuttles a patrolling ship between two systems until it is told otherwise', () => {
    const { world, clock, ships, wait, chain, ada } = onTheLine();
    const [first] = chain();
    const one = () => ships(ada).find((s) => s.id === first)!;
    expect(world.setOrder(ada, first, 'patrol', 'a')).toMatchObject({ ok: false, code: 'bad-order' });
    expect(world.setOrder(ada, first, 'patrol', 'nowhere')).toMatchObject({ ok: false, code: 'unknown-system' });
    expect(world.setOrder(ada, first, 'patrol', 'c')).toEqual({ ok: true });
    expect(one()).toMatchObject({ order: { kind: 'patrol', between: ['a', 'c'] } });
    for (const end of ['c', 'a', 'c']) {
      expect(one().journey!.stops.at(-1)!.id).toBe(end);
      wait(one().journey!.stops.at(-1)!.at - clock.now);
    }
    expect(one().journey!.stops.map((s) => s.id)).toEqual(['c', 'a']);
    // An order given by hand ends the patrol.
    world.move(ada, first, 'd');
    expect(one().order).toEqual({ kind: 'guard' });
    wait(20_000);
    expect(one()).toMatchObject({ at: 'd', journey: null });
  });

  it('ends a patrol that finds something to claim', () => {
    const { world, clock, ships, wait, chain, ada } = onTheLine();
    const [first] = chain();
    world.setOrder(ada, first, 'patrol', 'e');
    wait(ships(ada).find((s) => s.id === first)!.journey!.stops.at(-1)!.at - clock.now);
    expect(ships(ada).find((s) => s.id === first)).toMatchObject({ at: 'e', journey: null, order: { kind: 'guard' }, claim: expect.anything() });
  });

  it('keeps orders across a restart', () => {
    const store = new SqliteStore(':memory:');
    const { world, clock, chain, ada } = onTheLine(store);
    const [first, second] = chain();
    world.setOrder(ada, first, 'relieve');
    world.setOrder(ada, second, 'patrol', 'c');
    const later = new World(line, store, () => clock.now, () => 0, 1, false).snapshot();
    expect(later.ships.sort((x, y) => x.id.localeCompare(y.id))).toEqual(world.snapshot().ships.sort((x, y) => x.id.localeCompare(y.id)));
    expect(later.ships.map((s) => s.order.kind).sort()).toContain('patrol');
    store.close();
  });
});

describe('World: ships crossing', () => {
  it('destroys both when enemies meet flying the same hop in opposite directions', () => {
    const { world, deltas, ship, ships, wait, clock, ada, bob } = onTheLine();
    const [adaShip, bobShip] = [ship(ada).id, ship(bob).id];
    world.move(ada, adaShip, 'b');
    world.move(bob, bobShip, 'a');
    // They set out together from opposite ends, so they meet half way, between D and E.
    const half = (ship(ada).journey!.stops.at(-1)!.at - clock.now) / 2;
    deltas.length = 0;
    wait(half - 1);
    expect(deltas.some((d) => d.battles)).toBe(false);
    wait(1);
    const met = deltas.find((d) => d.battles)!;
    expect(met.battles).toEqual([{ at: 'd', attacker: bob, defender: ada, by: 'ship', passing: true, between: ['e', 'd'], forces: expect.anything() }]);
    expect(met.gone?.sort()).toEqual([adaShip, bobShip].sort());
    // Neither is given another: each still holds a system to build at.
    expect([ships(ada), ships(bob)]).toEqual([[], []]);
  });

  it('lets allies pass each other', () => {
    const { world, ship, wait, ada, bob } = onTheLine();
    world.ally(ada, bob);
    world.ally(bob, ada);
    world.move(ada, ship(ada).id, 'b');
    world.move(bob, ship(bob).id, 'a');
    wait(30_000);
    expect([ship(ada).at, ship(bob).at]).toEqual(['b', 'a']);
  });

  it('does nothing to ships flying the same way', () => {
    const { world, ship, ships, wait, send, ada, bob } = onTheLine();
    send(bob, ship(bob).id, 'e');
    world.move(ada, ship(ada).id, 'd');
    world.move(bob, ship(bob).id, 'f');
    wait(30_000);
    expect([ships(ada).length, ships(bob).length]).toEqual([1, 1]);
    expect([ship(ada).at, ship(bob).at]).toEqual(['d', 'f']);
  });
});

describe('World: convoys', () => {
  /** Ada at A and Bob at B, with the ships given and no others, all docked at home. */
  function fleets(adas: Fit[], bobs: Fit[], store?: Store) {
    const game = onTheLine(store);
    const inside = game.world as unknown as { ships: Map<string, Ship>; destroy(ship: Ship): void; hullAt(ship: Ship, t: number): number; setHull(ship: Ship, hull: number, t: number): void };
    const muster = (owner: string, at: string, fits: Fit[]) => {
      for (const ship of game.ships(owner)) inside.destroy(inside.ships.get(ship.id)!);
      return fits.map((fit, i) => {
        const id = `${owner === game.ada ? 'ada' : 'bob'}${i}`;
        inside.ships.set(id, { id, owner, at, journey: null, claim: null, order: { kind: 'guard' }, fit });
        return id;
      });
    };
    const [mine, theirs] = [muster(game.ada, 'a', adas), muster(game.bob, 'b', bobs)];
    const get = (id: string) => inside.ships.get(id);
    const lastStop = (id: string) => get(id)!.journey!.stops.at(-1)!;
    const hull = (id: string) => inside.hullAt(get(id)!, game.clock.now);
    const battles = () => game.deltas.flatMap((d) => d.battles ?? []);
    game.deltas.length = 0;
    return { ...game, inside, mine, theirs, get, lastStop, hull, battles };
  }

  it('flies ships sent together at the pace of the slowest, and docks them together', () => {
    const { world, mine, get, lastStop, wait, clock, ada } = fleets(['runner', 'bulwark', 'cutter'], ['cutter']);
    expect(world.move(ada, mine, 'd')).toEqual({ ok: true });
    const convoy = get(mine[0]!)!.journey!.convoy;
    expect(convoy).toBeDefined();
    for (const id of mine) expect(get(id)!.journey).toEqual(get(mine[1]!)!.journey);
    const together = lastStop(mine[0]!).at - clock.now;
    wait(together - 1);
    expect(mine.map((id) => get(id)!.journey === null)).toEqual([false, false, false]);
    wait(1);
    expect(mine.map((id) => get(id)!.at)).toEqual(['d', 'd', 'd']);
    // Alone, the runner is quicker.
    world.move(ada, mine[0]!, 'a');
    expect(lastStop(mine[0]!).at - clock.now).toBeLessThan(together);
    expect(get(mine[0]!)!.journey!.convoy).toBeUndefined();
    expect(world.move(ada, [mine[1]!, mine[2]!], 'd')).toMatchObject({ ok: false, code: 'already-there' });
    expect(world.move(ada, [mine[1]!, 'bob0'], 'a')).toMatchObject({ ok: false, code: 'unknown-ship' });
  });

  it('keeps a convoy together when it is redirected, and lets part of it leave', () => {
    const { world, mine, get, wait, clock, ada } = fleets(['runner', 'bulwark', 'cutter'], ['cutter']);
    world.move(ada, mine, 'd');
    wait(1000);
    world.move(ada, mine, 'e');
    expect(new Set(mine.map((id) => JSON.stringify(get(id)!.journey))).size).toBe(1);
    // The runner is sent home: it finishes the hop with the others, then turns back at its own speed.
    world.move(ada, mine[0]!, 'a');
    expect(get(mine[0]!)!.journey!.stops[1]).toEqual(get(mine[1]!)!.journey!.stops[1]);
    expect(get(mine[1]!)!.journey!.convoy).toBe(get(mine[2]!)!.journey!.convoy);
    wait(get(mine[1]!)!.journey!.stops.at(-1)!.at - clock.now);
    expect(mine.map((id) => get(id)!.at)).toEqual(['a', 'e', 'e']);
  });

  it('turns the losers of a fight in flight back to where they came from, and lets the winners fly on, damaged', () => {
    const { world, mine, theirs, get, lastStop, hull, battles, wait, clock, ada, bob } = fleets(['cutter', 'cutter', 'cutter', 'cutter', 'cutter'], ['cutter', 'cutter', 'cutter', 'cutter']);
    world.move(ada, mine, 'b');
    world.move(bob, theirs, 'a');
    const half = (lastStop(mine[0]!).at - clock.now) / 2;
    const due = lastStop(mine[0]!).at;
    wait(half - 1);
    expect(battles()).toEqual([]);
    wait(1);
    expect(battles()).toEqual([expect.objectContaining({ attacker: bob, defender: ada, by: 'ship', between: ['e', 'd'] })]);
    const { attacker, defender } = battles()[0]!.forces!;
    expect([attacker.lost.length, attacker.fled, defender.lost.length, defender.fled]).toEqual([2, true, 1, false]);
    const [won, lost] = [mine.filter((id) => get(id)), theirs.filter((id) => get(id))];
    expect([won.length, lost.length]).toEqual([4, 2]);
    // Bob's go back to E, together, in the time they took to get this far. Ada's are not held up.
    for (const id of lost) expect(get(id)!.journey).toMatchObject({ stops: [{ id: 'd' }, { id: 'e' }], turnedAt: clock.now });
    expect(new Set(lost.map((id) => get(id)!.journey!.convoy)).size).toBe(1);
    expect(lastStop(won[0]!)).toMatchObject({ id: 'b', at: due });
    // Damage does not mend on the way.
    const worn = won.map(hull);
    expect(Math.min(...worn)).toBeLessThan(100);
    // Ada passes through E, where the losers dock, without another fight, and mends once she has docked.
    wait(due - clock.now - 1);
    expect(battles()).toHaveLength(1);
    expect(lost.map((id) => get(id)!.at)).toEqual(['e', 'e']);
    expect(won.map(hull)).toEqual(worn);
    expect(world.snapshot().chronicle.at(-1)).toMatchObject({ kind: 'battle', who: ada, text: "Bob's 4 Cutters met Ada's 5 Cutters between E and D. Bob lost 2 Cutters and broke off; Ada lost 1 Cutter." });
  });

  it('fights on with the damage from the last battle', () => {
    const { world, inside, mine, theirs, get, battles, wait, clock, ada, bob } = fleets(['cutter', 'cutter'], ['cutter', 'cutter']);
    for (const id of mine) inside.setHull(get(id)!, 45, clock.now);
    world.move(ada, mine, 'b');
    world.move(bob, theirs, 'a');
    wait(9000);
    const { attacker, defender } = battles()[0]!.forces!;
    expect([attacker.hull, defender.hull]).toEqual([200, 90]);
    expect([attacker.lost.length, defender.lost.length]).toEqual([0, 1]);
  });

  it('breaks through a blockade weaker than it, and is turned back by a stronger one', () => {
    const strong = fleets(['tender'], ['cutter', 'cutter', 'cutter']);
    strong.send(strong.ada, strong.mine[0]!, 'c');
    // Bob set out before he knew of it, so his route runs through C.
    const past = (game: ReturnType<typeof fleets>, to: string) => {
      const world = game.world as unknown as { blockadesAgainst(id: string): Set<string> };
      const real = world.blockadesAgainst;
      world.blockadesAgainst = () => new Set();
      game.world.move(game.bob, game.theirs, to);
      world.blockadesAgainst = real;
    };
    past(strong, 'a');
    strong.wait(strong.lastStop(strong.theirs[0]!).at - strong.clock.now - 1);
    expect(strong.battles()).toEqual([expect.objectContaining({ at: 'c', attacker: strong.bob, passing: true })]);
    expect(strong.battles()[0]!.forces).toMatchObject({ attacker: { lost: [] }, defender: { lost: ['tender'] } });
    expect(strong.lastStop(strong.theirs[0]!).id).toBe('a');

    const weak = fleets(['cutter', 'cutter', 'cutter'], ['tender', 'tender']);
    weak.world.move(weak.ada, weak.mine, 'c');
    weak.wait(weak.lastStop(weak.mine[0]!).at - weak.clock.now);
    past(weak, 'a');
    weak.wait(weak.get(weak.theirs[0]!)!.journey!.stops.find((s) => s.id === 'c')!.at - weak.clock.now);
    expect(weak.battles().at(-1)!.forces).toMatchObject({ attacker: { lost: ['tender'], fled: true }, defender: { lost: [], fled: false } });
    const survivor = weak.theirs.find((id) => weak.get(id))!;
    expect(weak.get(survivor)!.journey!.stops.map((s) => s.id)).toEqual(['c', 'd']);
    expect(weak.mine.map((id) => weak.get(id)!.at)).toEqual(['c', 'c', 'c']);
  });

  it('lets a blockade that breaks off stay where it is, and the convoy through', () => {
    const { world, mine, theirs, get, lastStop, battles, wait, clock, ada, bob } = fleets(['tender', 'tender'], ['cutter', 'cutter', 'cutter']);
    world.move(bob, theirs, 'a');
    // Ada's pair gets to C first.
    world.move(ada, mine, 'c');
    wait(lastStop(theirs[0]!).at - clock.now - 1);
    expect(battles()).toHaveLength(1);
    expect(battles()[0]!.forces).toMatchObject({ attacker: { fled: false }, defender: { lost: ['tender'], fled: true } });
    expect(mine.filter((id) => get(id)).map((id) => get(id)!.at)).toEqual(['c']);
    expect(lastStop(theirs[0]!).id).toBe('a');
  });

  it('lets runners slip past a convoy with none, but not past one that has some', () => {
    for (const [escort, fights] of [['cutter', 0], ['runner', 1]] as const) {
      const { world, mine, theirs, battles, get, wait, ada, bob } = fleets(['runner', 'runner'], ['cutter', escort]);
      world.move(ada, mine, 'b');
      world.move(bob, theirs, 'a');
      wait(9500);
      expect(battles()).toHaveLength(fights);
      if (!fights) expect([...mine, ...theirs].filter((id) => get(id))).toHaveLength(4);
      wait(20_000);
    }
  });

  it('sends relief from one place as a convoy', () => {
    const { world, chain, ships, clock, ada, bob } = onTheLine();
    const mine = chain();
    const get = (id: string) => ships(ada).find((s) => s.id === id)!;
    for (const id of mine) world.setOrder(ada, id, 'relieve');
    const inside = world as unknown as { changed(ship: Ship): void; beginClaim(ship: Ship, t: number): void };
    const besiegers = ['x1', 'x2'].map((id): Ship => ({ id, owner: bob, at: 'd', journey: null, claim: null, order: { kind: 'guard' }, fit: 'cutter' }));
    for (const ship of besiegers) inside.changed(ship);
    inside.beginClaim(besiegers[0]!, clock.now);
    besiegers[1]!.claim = { ...besiegers[0]!.claim! };
    world.tick();
    const journeys = mine.map((id) => get(id).journey!);
    expect(journeys[0]!.stops.at(-1)!.id).toBe('d');
    expect(journeys[0]!.convoy).toBeDefined();
    expect(journeys[1]).toEqual(journeys[0]);
  });

  it('keeps a convoy, and one on its way back, across a restart', () => {
    const store = new SqliteStore(':memory:');
    const { world, mine, theirs, get, wait, clock, ada, bob } = fleets(['cutter', 'cutter', 'cutter'], ['cutter', 'cutter'], store);
    world.move(ada, mine, 'b');
    world.move(bob, theirs, 'a');
    wait(9000);
    const flying = [...mine, ...theirs].filter((id) => get(id));
    expect(flying.some((id) => get(id)!.journey!.turnedAt)).toBe(true);
    const later = new World(line, store, () => clock.now, () => 0, 1, false);
    later.tick();
    const byId = new Map(later.snapshot().ships.map((s) => [s.id, s]));
    for (const id of flying) expect(byId.get(id)!.journey).toEqual(get(id)!.journey);
    store.close();
  });
});

describe('World: breaking an alliance', () => {
  /** Ada and Bob allied on the line, with Bob's ship docked beside Ada's at her home, A. */
  function visiting(store?: Store) {
    const game = onTheLine(store);
    game.world.ally(game.ada, game.bob);
    game.world.ally(game.bob, game.ada);
    game.send(game.bob, game.ship(game.bob).id, 'a');
    return game;
  }
  // The break starts at Bob's home, B, five hops of 3.1 hours from A.
  const reachesA = 5 * 3100;

  it('needs a system the breaker holds or has a ship at to start from', () => {
    const { world, player, ada, bob } = visiting();
    expect(world.unally(bob, ada)).toMatchObject({ ok: false, code: 'no-presence' });
    expect(world.unally(bob, ada, 'e')).toMatchObject({ ok: false, code: 'no-presence' });
    expect(world.unally(ada, bob, 'b')).toMatchObject({ ok: false, code: 'no-presence' });
    expect(player(ada).allies).toEqual([bob]);
  });

  it('spreads from where it starts at ship speed, and only then turns ships on each other', () => {
    const { world, deltas, ships, player, wait, ada, bob } = visiting();
    deltas.length = 0;
    expect(world.unally(bob, ada, 'b')).toEqual({ ok: true });
    expect(player(ada).allies).toEqual([]);
    expect(world.snapshot().rifts).toEqual([{ id: expect.any(String), by: bob, with: ada, origin: 'b', at: expect.any(Number) }]);
    // Nobody can patch it up while it spreads.
    expect(world.ally(ada, bob)).toMatchObject({ ok: false, code: 'rift' });

    // At A, the far end, they are still at peace: the two ships sit side by side.
    wait(reachesA - 1);
    expect(deltas.some((d) => d.battles)).toBe(false);
    expect([ships(ada)[0]!.at, ships(bob)[0]!.at]).toEqual(['a', 'a']);
    expect(ships(bob)[0]!.claim).toBeNull();

    wait(1);
    const arrived = deltas.find((d) => d.battles)!;
    expect(arrived.battles).toEqual([{ at: 'a', attacker: bob, defender: ada, by: 'ship', passing: false, forces: expect.anything() }]);
    // A was the last system it had to reach, so the rift is over.
    expect(arrived.healed).toHaveLength(1);
    expect(world.snapshot().rifts).toEqual([]);
    expect(world.ally(ada, bob)).toEqual({ ok: true });
  });

  it('lets supply run through the old ally until the break gets there', () => {
    const { world, ship, wait, darkAt, send, reachD, ada, bob } = onTheLine();
    // Bob holds C, between Ada's capital and her system at D.
    send(bob, ship(bob).id, 'c');
    wait(CLAIM_MS);
    send(bob, ship(bob).id, 'b');
    reachD();
    world.ally(ada, bob);
    world.ally(bob, ada);
    expect(darkAt('d')).toBeNull();
    world.unally(bob, ada, 'b');
    // C is four hops from B.
    wait(4 * 3100 - 1);
    expect(darkAt('d')).toBeNull();
    wait(1);
    expect(darkAt('d')).not.toBeNull();
  });

  it('carries on spreading after a restart', () => {
    const store = new SqliteStore(':memory:');
    const { world, clock, wait, ada, bob } = visiting(store);
    world.unally(bob, ada, 'b');
    wait(reachesA / 2);
    const restarted = new World(line, store, () => clock.now, () => 0, 1, false);
    const online = (state: ReturnType<World['snapshot']>) => ({ ...state, players: state.players.map((p) => ({ ...p, online: true })) });
    expect(online(restarted.snapshot())).toEqual(world.snapshot());
    clock.now += reachesA / 2;
    restarted.tick();
    world.tick();
    expect(online(restarted.snapshot()).rifts).toEqual([]);
    // In both, the two ships at A fought when it arrived, and both were lost.
    expect(restarted.snapshot().ships).toEqual([]);
    expect(world.snapshot().ships).toEqual([]);
    store.close();
  });
});

describe('World: relics', () => {
  /** Where the first pilot to join starts, with the test's fixed dice. */
  const firstHome = (() => {
    const { world, ship } = setup();
    return ship(world.join(undefined, 'Ada').playerId).at;
  })();
  /** A game in which a relic has been brought to the first pilot's home, which she holds. */
  function wielding(power: RelicPower, tides = false) {
    const game = setup(undefined, galaxy, tides);
    const ada = game.world.join(undefined, 'Ada').playerId;
    expect(game.ship(ada).at).toBe(firstHome);
    game.wait(CLAIM_MS);
    const inside = game.world as unknown as { relics: Map<RelicPower, Relic>; setRelic(relic: Relic, at: string, carrier: null): void };
    inside.setRelic(inside.relics.get(power)!, firstHome, null);
    game.wait(0);
    return { ...game, ada };
  }
  const relic = (world: World, power: RelicPower) => world.snapshot().relics.find((r) => r.id === power)!;

  it('rest at five systems of the second rank, far apart, the same every time; a tiny map has none', () => {
    const { world } = setup();
    const relics = world.snapshot().relics;
    expect(relics.map((r) => r.id)).toEqual(RELICS.map((kind) => kind.power));
    expect(new Set(relics.map((r) => r.at)).size).toBe(5);
    for (const r of relics) {
      expect(tierOf(r.at)).toBe(2);
      expect(r.carrier).toBeNull();
    }
    expect(setup().world.snapshot().relics).toEqual(relics);
    const tiny: GalaxyData = { ...galaxy, systems: galaxy.systems.slice(0, 12), lanes: [] };
    expect(setup(new MemoryStore(), tiny).world.snapshot().relics).toEqual([]);
    expect(new World(galaxy, new MemoryStore(), () => 0, () => 0, 1, false, false).snapshot().relics).toEqual([]);
  });

  it('is taken aboard only by a ship docked where it rests, at a system its owner holds, and set down wherever that ship docks', () => {
    const { world, deltas, ship, fly, sit, holder, store } = setup();
    const ada = world.join(undefined, 'Ada').playerId;
    sit(ada);
    const home = ship(ada).at;
    const site = relic(world, 'anvil').at;
    expect(world.moveRelic(ada, ship(ada).id, 'load')).toMatchObject({ ok: false, code: 'no-relic' });
    fly(ada, site);
    // Docked there, but the claim is not finished: it is not hers yet.
    expect(world.moveRelic(ada, ship(ada).id, 'load')).toMatchObject({ ok: false, code: 'not-yours' });
    expect(world.moveRelic(ada, ship(ada).id, 'unload')).toMatchObject({ ok: false, code: 'no-relic' });
    sit(ada);
    expect(holder(site)).toBe(ada);
    deltas.length = 0;
    expect(world.moveRelic(ada, ship(ada).id, 'load')).toEqual({ ok: true });
    expect(deltas.at(-1)!.relics).toMatchObject([{ id: 'anvil', at: site, carrier: ship(ada).id }]);
    expect(world.moveRelic(ada, ship(ada).id, 'load')).toMatchObject({ ok: false, code: 'no-relic' });
    world.move(ada, ship(ada).id, home);
    expect(world.moveRelic(ada, ship(ada).id, 'unload')).toMatchObject({ ok: false, code: 'no-relic' });
    // A restart in mid-flight keeps it aboard.
    expect(new World(galaxy, store, () => 1_000_000, () => 0, 1, false).snapshot().relics.find((r) => r.id === 'anvil')).toMatchObject({ id: 'anvil', at: site, carrier: ship(ada).id });
    fly(ada, home);
    expect(world.moveRelic(ada, ship(ada).id, 'unload')).toEqual({ ok: true });
    expect(relic(world, 'anvil')).toMatchObject({ id: 'anvil', at: home, carrier: null });
  });

  it('falls where the ship carrying it is lost, to whoever holds that system', () => {
    const { world, ship, fly, sit, wait } = setup();
    const ada = world.join(undefined, 'Ada').playerId;
    const bob = world.join(undefined, 'Bob').playerId;
    wait(CLAIM_MS);
    const site = relic(world, 'crown').at;
    fly(ada, site);
    sit(ada);
    world.moveRelic(ada, ship(ada).id, 'load');
    const bobHome = ship(bob).at;
    fly(ada, bobHome);
    // Both ships are lost, and the Crown lies at Bob's home.
    expect(relic(world, 'crown')).toMatchObject({ id: 'crown', at: bobHome, carrier: null });
  });

  it('the Anvil lets its wielder build more ships, while they hold it', () => {
    const { raise, world, ada, ships, wait } = wielding('anvil');
    const home = firstHome;
    for (let i = 1; i < MAX_FLEET + ANVIL_SHIPS; i++) {
      wait(400_000);
      raise(ada, home);
    }
    expect(ships(ada)).toHaveLength(MAX_FLEET + ANVIL_SHIPS);
    wait(400_000);
    expect(world.build(ada, home)).toMatchObject({ ok: false, code: 'fleet-full' });
    // Carried off, it does nothing: the fleet is over the ordinary limit and stays there, but cannot grow.
    world.moveRelic(ada, ships(ada)[0]!.id, 'load');
    expect(world.build(ada, home)).toMatchObject({ ok: false, code: 'fleet-full' });
  });

  it('the Compass shortens every journey its wielder plans', () => {
    const plain = setup();
    const p = plain.world.join(undefined, 'Ada').playerId;
    plain.wait(CLAIM_MS);
    const to = elsewhere(40, firstHome);
    plain.world.move(p, plain.ship(p).id, to);
    const slow = plain.ship(p).journey!.stops;
    const { world, ada, ship } = wielding('compass');
    world.move(ada, ship(ada).id, to);
    const quick = ship(ada).journey!.stops;
    expect(quick.map((stop) => stop.id)).toEqual(slow.map((stop) => stop.id));
    expect(quick.at(-1)!.at - quick[0]!.at).toBeCloseTo((slow.at(-1)!.at - slow[0]!.at) * COMPASS_TIME, -1);
  });

  it('the Lantern supplies from where it rests, and keeps that system lit', () => {
    const { world, ship, fly, sit, wait } = setup();
    const ada = world.join(undefined, 'Ada').playerId;
    sit(ada);
    const site = relic(world, 'lantern').at;
    fly(ada, site);
    sit(ada);
    // Far from her capital, but the Lantern rests here: it is supplied.
    const held = () => world.snapshot().holdings.find((h) => h.system === site)!;
    expect(held().darkAt).toBeNull();
    world.moveRelic(ada, ship(ada).id, 'load');
    expect(held().darkAt).not.toBeNull();
    world.moveRelic(ada, ship(ada).id, 'unload');
    expect(held().darkAt).toBeNull();
    wait(STOCKPILE_MS * 3);
    expect(held().darkAt).toBeNull();
  });

  describe('and the Tide', () => {
    const lands = 1_000_000 + CALM_MS + WARNING_MS + GATHER_MS;

    it('earns an ordinary home its ordinary worth', () => {
      const { ada, clock, wait, holder, player } = wielding('compass', true);
      wait(lands - clock.now);
      expect(holder(firstHome)).toBe(ada);
      expect(player(ada).renown).toBe(RENOWN_BY_TIER[1]);
    });

    it("earns the Crown's wielder half as much again", () => {
      const { ada, clock, wait, holder, player } = wielding('crown', true);
      wait(lands - clock.now);
      expect(holder(firstHome)).toBe(ada);
      expect(player(ada).renown).toBe(RENOWN_BY_TIER[1]! * 1.5);
    });

    it('passes over the system the Anchor rests at, however weak', () => {
      const { ada, clock, wait, fly, holder, player } = wielding('anchor', true);
      fly(ada, elsewhere(40, firstHome));
      wait(lands - clock.now + 1000);
      expect(holder(firstHome)).toBe(ada);
      expect(player(ada)).toMatchObject({ renown: 0, capital: firstHome });
    });
  });

});

describe('World: the chronicle', () => {
  const texts = (world: World) => world.snapshot().chronicle.map((entry) => entry.text);

  it('records arrivals, alliances and betrayals, in order, and sends each once', () => {
    const { world, deltas, ship, wait } = setup();
    const ada = world.join(undefined, 'Ada').playerId;
    const bob = world.join(undefined, 'Bob').playerId;
    wait(CLAIM_MS);
    const adaHome = ship(ada).at;
    const name = (id: string) => galaxy.systems.find((s) => s.id === id)!.name;
    expect(texts(world)).toEqual(['Ada entered the galaxy.', 'Bob entered the galaxy.']);
    expect(world.snapshot().chronicle.map((entry) => entry.id)).toEqual([1, 2]);

    world.ally(ada, bob);
    world.ally(bob, ada);
    deltas.length = 0;
    world.unally(ada, bob, adaHome);
    expect(texts(world).slice(2)).toEqual(['Ada and Bob made an alliance.', `Ada broke with Bob at ${name(adaHome)}. The break is spreading from there.`]);
    expect(deltas.flatMap((delta) => delta.chronicle ?? [])).toMatchObject([{ id: 4, kind: 'betrayal', system: adaHome, who: ada }]);

  });

  it('records a capital taken by siege', () => {
    const { world, ship, fly, sit, wait } = setup();
    const ada = world.join(undefined, 'Ada').playerId;
    const bob = world.join(undefined, 'Bob').playerId;
    wait(CLAIM_MS);
    const [adaHome, bobHome] = [ship(ada).at, ship(bob).at];
    const name = (id: string) => galaxy.systems.find((s) => s.id === id)!.name;
    // Bob leaves home, and Ada takes his capital.
    fly(bob, elsewhere(30, adaHome, bobHome));
    fly(ada, bobHome);
    sit(ada);
    expect(texts(world).at(-1)).toBe(`Ada took ${name(bobHome)}, Bob's capital.`);
    expect(world.snapshot().chronicle.at(-1)).toMatchObject({ kind: 'capital', system: bobHome, who: ada });
  });

  it('records what becomes of relics', () => {
    const { world, ship, fly, sit } = setup();
    const ada = world.join(undefined, 'Ada').playerId;
    sit(ada);
    const home = ship(ada).at;
    const site = world.snapshot().relics.find((r) => r.id === 'anvil')!.at;
    const name = (id: string) => galaxy.systems.find((s) => s.id === id)!.name;
    fly(ada, site);
    sit(ada);
    world.moveRelic(ada, ship(ada).id, 'load');
    fly(ada, home);
    world.moveRelic(ada, ship(ada).id, 'unload');
    expect(texts(world).slice(1)).toEqual([
      `Ada took ${name(site)}, where The Anvil rests.`,
      `Ada carried The Anvil off from ${name(site)}.`,
      `Ada set The Anvil down at ${name(home)}.`,
    ]);
  });

  it('records how each Tide ends, and keeps the history across a restart', () => {
    const store = new SqliteStore(':memory:');
    const { world, clock, wait } = setup(store, galaxy, true);
    const ada = world.join(undefined, 'Ada').playerId;
    wait(CALM_MS + WARNING_MS + GATHER_MS + 1000);
    const told = texts(world);
    expect(told[0]).toBe('Ada entered the galaxy.');
    expect(told[1]).toMatch(/^A tremor at .+: Tide 1 gathers there, and will strike .+\.$/);
    expect(told[2]).toBe(`Tide 1 is over: 1 held against it and 0 fell. Ada earned the most, ${RENOWN_BY_TIER[1]} Renown.`);
    expect(world.snapshot().chronicle[2]).toMatchObject({ kind: 'tide', who: ada, system: null });
    const later = new World(galaxy, store, () => clock.now, () => 0, 1, true);
    expect(later.snapshot().chronicle).toEqual(world.snapshot().chronicle);
    // New entries carry on counting from where the old ones stopped.
    later.join(undefined, 'Cy');
    expect(later.snapshot().chronicle.at(-1)).toMatchObject({ id: told.length + 1, text: 'Cy entered the galaxy.' });
  });
});

describe('World: saving', () => {
  it('keeps players, journeys, holdings and credits across a restart', () => {
    const store = new SqliteStore(':memory:');
    const first = setup(store);
    const { playerId, token } = first.world.join(undefined, 'Ada');
    const home = first.ship(playerId).at;
    first.wait(CLAIM_MS + 20_000);
    first.raise(playerId, home);
    first.world.move(playerId, first.ships(playerId)[0]!.id, elsewhere(60, home));
    const before = first.world.snapshot();

    const second = new World(galaxy, store, () => first.clock.now + 500, Math.random, 1, false);
    expect(second.join(token, undefined).playerId).toBe(playerId);
    const after = second.snapshot();
    expect(after.holdings).toEqual(before.holdings);
    expect(after.ships.sort((a, b) => a.id.localeCompare(b.id))).toEqual(before.ships.sort((a, b) => a.id.localeCompare(b.id)));
    expect(after.players[0]).toMatchObject({ name: 'Ada', online: true, income: INCOME_BY_TIER[1] });
    expect(creditsAt(after.players[0]!, first.clock.now)).toBeCloseTo(creditsAt(before.players[0]!, first.clock.now + 500), 0);
    store.close();
  });

  it('keeps defences and alliances across a restart', () => {
    const store = new SqliteStore(':memory:');
    const first = twoPlayers(store);
    const carol = first.world.join(undefined, 'Carol').playerId;
    fund(first.world, first.ada);
    first.world.fortify(first.ada, first.adaHome);
    first.world.fortify(first.ada, first.adaHome);
    first.world.ally(first.ada, first.bob);
    first.world.ally(first.bob, first.ada);
    first.world.ally(carol, first.ada);

    const second = new World(galaxy, store, () => first.clock.now, Math.random, 1, false);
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
    expect(parseClientMessage('{"type":"move","ships":["s_1","s_2"],"to":"abc","extra":1}')).toEqual({ type: 'move', ships: ['s_1', 's_2'], to: 'abc' });
    expect(parseClientMessage('{"type":"build","at":"abc","fit":"lance"}')).toEqual({ type: 'build', at: 'abc', fit: 'lance' });
    expect(parseClientMessage('{"type":"build","at":"abc"}')).toBeNull();
    expect(parseClientMessage('{"type":"build","at":"abc","fit":"toString"}')).toBeNull();
    expect(parseClientMessage('{"type":"refit","ship":"s1","fit":"tender"}')).toEqual({ type: 'refit', ship: 's1', fit: 'tender' });
    expect(parseClientMessage('{"type":"refit","ship":"s1","fit":"yacht"}')).toBeNull();
    expect(parseClientMessage('{"type":"cancel","build":"b1","refund":900}')).toEqual({ type: 'cancel', build: 'b1' });
    expect(parseClientMessage('{"type":"cancel"}')).toBeNull();
    expect(parseClientMessage('{"type":"fortify","at":"abc","level":3}')).toEqual({ type: 'fortify', at: 'abc' });
    expect(parseClientMessage('{"type":"capital","at":"abc"}')).toEqual({ type: 'capital', at: 'abc' });
    expect(parseClientMessage('{"type":"ally","with":"p_1"}')).toEqual({ type: 'ally', with: 'p_1' });
    expect(parseClientMessage('{"type":"unally","with":"p_1"}')).toEqual({ type: 'unally', with: 'p_1' });
    expect(parseClientMessage('{"type":"unally","with":"p_1","at":"abc"}')).toEqual({ type: 'unally', with: 'p_1', at: 'abc' });
    expect(parseClientMessage('{"type":"order","ship":"s_1","order":"relieve","to":"x"}')).toEqual({ type: 'order', ship: 's_1', order: 'relieve' });
    expect(parseClientMessage('{"type":"order","ship":"s_1","order":"patrol","to":"abc"}')).toEqual({ type: 'order', ship: 's_1', order: 'patrol', to: 'abc' });
    expect(parseClientMessage('{"type":"watch","at":1234}')).toEqual({ type: 'watch', at: 1234 });
    expect(parseClientMessage('{"type":"hello","version":1}')).toEqual({ type: 'hello', version: 1, token: undefined, name: undefined });
  });

  it('reads orders about relics', () => {
    expect(parseClientMessage('{"type":"relic","ship":"s_1","action":"load","x":1}')).toEqual({ type: 'relic', ship: 's_1', action: 'load' });
    expect(parseClientMessage('{"type":"relic","ship":"s_1","action":"unload"}')).toEqual({ type: 'relic', ship: 's_1', action: 'unload' });
    expect(parseClientMessage('{"type":"relic","ship":"s_1","action":"steal"}')).toBeNull();
    expect(parseClientMessage('{"type":"relic","action":"load"}')).toBeNull();
  });

  it('rejects anything malformed', () => {
    for (const raw of ['', 'nope', '[]', 'null', '{"type":"move"}', '{"type":"move","to":"abc"}', '{"type":"move","ships":["s"],"to":5}', '{"type":"move","ship":"s","to":"abc"}', '{"type":"move","ships":[],"to":"abc"}', '{"type":"move","ships":[7],"to":"abc"}', '{"type":"build"}', '{"type":"fortify","at":7}', '{"type":"ally"}', '{"type":"unally","with":""}', '{"type":"unally","with":"p","at":5}', '{"type":"order","ship":"s","order":"patrol"}', '{"type":"order","ship":"s","order":"flee"}', '{"type":"watch","at":"noon"}', '{"type":"watch","at":-1}', '{"type":"hello"}', '{"type":"teleport","to":"abc"}', `{"type":"move","ship":"s","to":"${'x'.repeat(2000)}"}`]) {
      expect(parseClientMessage(raw)).toBeNull();
    }
  });
});

describe('World: pilots who leave', () => {
  const DAY = 86_400_000;

  it('frees all a removed pilot held, ends their alliances, and tells everyone', () => {
    const store = new SqliteStore(':memory:');
    const { world, clock, deltas, wait, holder } = setup(store);
    const ada = world.join(undefined, 'Ada');
    const bob = world.join(undefined, 'Bob');
    wait(CLAIM_MS);
    world.ally(ada.playerId, bob.playerId);
    world.ally(bob.playerId, ada.playerId);
    world.acted(ada.playerId);
    const [home] = world.snapshot().holdings.filter((h) => h.owner === ada.playerId).map((h) => h.system);
    const removed: string[] = [];
    world.onRemoved = (id) => removed.push(id);
    deltas.length = 0;
    expect(world.remove(ada.playerId)).toEqual({ ok: true });
    expect(holder(home!)).toBeUndefined();
    expect(removed).toEqual([ada.playerId]);
    expect(deltas).toHaveLength(1);
    expect(deltas[0]).toMatchObject({ left: [ada.playerId], freed: [home] });
    expect(world.snapshot().players).toMatchObject([{ id: bob.playerId, allies: [] }]);
    expect(world.snapshot().ships.every((ship) => ship.owner === bob.playerId)).toBe(true);
    expect(world.snapshot().chronicle.at(-1)).toMatchObject({ kind: 'departure', text: 'Ada was removed from the galaxy. The system they held is free.', system: home });
    // What their connection still sends is refused, and their token is worth nothing.
    expect(world.build(ada.playerId, home!)).toMatchObject({ ok: false });
    world.leave(ada.playerId);
    expect(world.knows(ada.token)).toBe(false);
    expect(world.knows(bob.token)).toBe(true);
    expect(world.remove(ada.playerId)).toMatchObject({ ok: false, code: 'unknown-player' });
    // It is as true after a restart.
    const again = new World(galaxy, store, () => clock.now, () => 0, 1, false);
    expect(again.snapshot().players.map((player) => player.name)).toEqual(['Bob']);
    expect(again.knows(ada.token)).toBe(false);
    store.close();
  });

  it('clears out pilots who have been away too long, sooner if they never did anything', () => {
    const { world, clock, wait } = setup();
    world.keepFor = 14 * DAY;
    const [ada, bob, cy] = ['Ada', 'Bob', 'Cy'].map((name) => world.join(undefined, name).playerId) as [string, string, string];
    world.acted(ada);
    world.acted(cy);
    wait(CLAIM_MS);
    world.leave(ada);
    world.leave(bob);
    const names = () => world.snapshot().players.map((player) => player.name);
    wait(IDLER_MS - 60_000);
    expect(names()).toEqual(['Ada', 'Bob', 'Cy']);
    wait(120_000);
    expect(names()).toEqual(['Ada', 'Cy']);
    // Someone who only looked in leaves no mark on the galaxy's history.
    expect(world.snapshot().chronicle.some((entry) => entry.kind === 'departure')).toBe(false);
    wait(12 * DAY);
    // Whoever has the page open is not away, however long that is.
    expect(names()).toEqual(['Cy']);
    expect(world.snapshot().chronicle.at(-1)!.text).toMatch(/^Ada has not been seen for a long time, and has left the galaxy\./);
    expect(clock.now).toBeGreaterThan(14 * DAY);
  });

  it('keeps everyone unless told how long to', () => {
    const { world, wait } = setup();
    world.leave(world.join(undefined, 'Ada').playerId);
    wait(1000 * DAY);
    expect(world.snapshot().players).toHaveLength(1);
  });

  it('does not count the time the server was down', () => {
    for (const properly of [true, false]) {
      const store = new SqliteStore(':memory:');
      const { world, clock, wait } = setup(store);
      const ada = world.join(undefined, 'Ada').playerId;
      world.acted(ada);
      world.leave(ada);
      wait(5 * DAY);
      if (properly) world.rest();
      // Three weeks on holiday, with the computer off.
      clock.now += 21 * DAY;
      // Started twice, as the first start must not forget how long it was.
      const first = new World(galaxy, store, () => clock.now, () => 0, 1, false);
      first.keepFor = 14 * DAY;
      first.tick();
      const again = new World(galaxy, store, () => clock.now, () => 0, 1, false);
      again.keepFor = 14 * DAY;
      again.tick();
      expect(again.snapshot().players).toHaveLength(1);
      clock.now += 8 * DAY;
      again.tick();
      expect(again.snapshot().players).toHaveLength(1);
      clock.now += 2 * DAY;
      again.tick();
      expect(again.snapshot().players).toHaveLength(0);
      store.close();
    }
  });
});
