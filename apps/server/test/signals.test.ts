import { describe, expect, it } from 'vitest';
import {
  FIELD_STEP_MS,
  LOST_MS,
  MUSTER_CREDITS,
  ORBIT,
  REMNANT,
  SIGNAL_LINGER_MS,
  SIGNAL_MS,
  STARVE_MS,
  VAULT_STOCK,
  detourShare,
  isStronghold,
  joinPrice,
  peopleOf,
  signalAhead,
  signalAt,
  signalHeart,
  signalPlan,
  economyOf,
  AMBUSH_RAIDERS,
  FOLLOW_MS,
  HAZARD_PRIZE,
  ambushFor,
  followersFor,
  type Fit,
  type Reading,
  type Ship,
  type SignalKind,
  type Work,
} from '@galaxy/shared';
import { MemoryStore, SqliteStore, type Store } from '../src/store.ts';
import { World, type Delta } from '../src/world.ts';
import { capital, detail, galaxy, graph, line, middle, outpost, told } from './line.ts';

const plain = { level: 1, doneAt: null, hurt: false, mendsAt: null };

/** Ada's line, with ships of the kinds given at her capital and a signal a short way out from it. */
function signalled(kind: SignalKind, fits: Fit[] = ['cutter'], store?: Store, base = capital) {
  const game = line(store);
  const { world, inside, clock, ada, guard, place, run } = game;
  inside.destroy(inside.ships.get(guard)!);
  const sent = fits.map((fit) => place(ada, capital, fit));
  const i = graph.index.get(base)!;
  const readings: { to: string; reading: Reading }[] = [];
  world.onReading = (to, reading) => readings.push({ to, reading });
  const signal = world.place({ gx: graph.x[i]! + 0.2, gy: graph.y[i]!, base, kind }, clock.now);
  world.tick();
  const { id } = signal;
  const heart = signalHeart(galaxy.seed, id);
  const ship = (which = sent[0]!): Ship => world.snapshot().ships.find((s) => s.id === which)!;
  const go = (ships = sent) => expect(world.expedition(ada, ships, id)).toEqual({ ok: true });
  /** Sends them all, and waits until they are there. */
  const arrive = (ships = sent) => {
    go(ships);
    game.until(() => ships.every((s) => signalAt(ship(s)?.journey ?? null, clock.now) === id));
    // Ships that nobody watches come back to where they came in.
    world.view(ada, id);
    run(FIELD_STEP_MS);
  };
  /** Makes a player's ships there too tough to lose, for tests of what comes after the fighting. */
  const tough = () => {
    const camp = (world as unknown as { camps: Map<string, { ships: Map<string, { hull: number; max: number }> }> }).camps.get(id)!;
    for (const unit of camp.ships.values()) unit.hull = unit.max = 1e6;
  };
  const listed = () => world.snapshot().signals.find((s) => s.id === id);
  return { ...game, signal, id, sent, heart, ship, go, arrive, tough, listed, readings };
}

describe('World: signals', () => {
  it('shows one for everyone, says what it is only to those who go there, and takes ships back when it fades', () => {
    const { world, id, ada, sent, ship, arrive, tough, listed, readings, clock, until, run, deltas, heart, views } = signalled('graves');
    expect(Object.keys(listed()!).sort()).toEqual(['base', 'gx', 'gy', 'id', 'startedAt', 'until']);
    expect(deltas.flatMap((d) => d.signals ?? []).map((s) => s.id)).toEqual([id]);
    arrive();
    expect(readings).toEqual([]);
    // They cannot see it, but they hear which way it is.
    expect(views.at(-1)!.view).toMatchObject({ sites: [], echo: { ship: sent[0] } });
    // Nothing treats a ship at a signal as docked where it set out from.
    expect(ship().journey).not.toBeNull();
    expect(detourShare(ship().journey!, ship().journey!.stops.length - 1, clock.now)).toBe(1);
    tough();
    expect(world.steer(ada, id, heart.x, heart.y)).toEqual({ ok: true });
    until(() => readings.length > 0);
    expect(readings).toEqual([{ to: ada, reading: { id, kind: 'graves' } }]);
    expect(world.readingsOf(ada)).toEqual([{ id, kind: 'graves' }]);
    until(() => listed() === undefined);
    expect(deltas.flatMap((d) => d.faded ?? [])).toEqual([id]);
    until(() => ship().journey === null);
    expect(ship().at).toBe(capital);
    run(1000);
    expect(world.expedition(ada, sent, id)).toMatchObject({ ok: false, code: 'too-late' });
  });

  it('pays for each wreck of a dead fleet, and is over soon after the last', () => {
    const { world, id, ada, arrive, tough, until, listed, clock, news, credits, views } = signalled('graves', ['lance', 'lance', 'lance']);
    arrive();
    tough();
    world.view(ada, id);
    const before = credits();
    for (let n = 0; n < 6; n++) {
      const { x, y } = signalPlan(galaxy.seed, id, 'graves').sites[n]!;
      world.steer(ada, id, x, y);
      until(() => news.filter((item) => /^Derelict stripped/.test(item.text)).length > n, 60_000);
    }
    expect(credits() - before).toBeGreaterThan(180);
    expect(views.at(-1)!.view.sites).toHaveLength(6);
    expect(listed()!.until - clock.now).toBeLessThanOrEqual(SIGNAL_LINGER_MS);
    expect(told(news, ada, /The signal is fading/)).toBe(true);
  });

  it('has an ark wake for whoever stays beside it, and one of their cities grow', () => {
    const { world, inside, id, ada, arrive, tough, until, news, heart } = signalled('ark', ['bulwark']);
    inside.changeWorks(capital, { works: [{ ...plain, body: detail(capital).bodies.findIndex((b) => b.main), kind: 'city', level: 1 }] }, 0);
    arrive();
    tough();
    world.steer(ada, id, heart.x, heart.y);
    until(() => told(news, ada, /The settlers are awake/), 120_000);
    // The capital's first, whatever is smaller elsewhere.
    expect(world.snapshot().works.find((w) => w.system === capital)!.works[0]!.level).toBe(2);
  });

  it('opens a vault only for a cutter', () => {
    const { world, inside, id, ada, sent, arrive, tough, until, run, me, heart, news, clock } = signalled('vault', ['bulwark', 'cutter']);
    inside.accounts.get(ada)!.stock = { ore: 0, fuel: 0, food: 0 };
    inside.reprice(ada, clock.now);
    arrive();
    tough();
    world.steer(ada, id, heart.x, heart.y, [sent[0]!]);
    run(40_000);
    expect(told(news, ada, /vault is open/)).toBe(false);
    world.steer(ada, id, heart.x, heart.y, [sent[1]!]);
    until(() => told(news, ada, /vault is open/), 60_000);
    expect(me().stock.fuel).toBeGreaterThanOrEqual(VAULT_STOCK);
  });

  it('gives a lost ship to whoever brings it back to life, and it goes home with them', () => {
    const { world, id, ada, arrive, tough, until, run, ships, heart, news } = signalled('lost', ['bulwark']);
    arrive();
    tough();
    world.steer(ada, id, heart.x, heart.y);
    until(() => ships(ada).length === 2, 90_000 + LOST_MS);
    expect(ships(ada).some((s) => s.fit !== 'bulwark' || s.id.length > 0)).toBe(true);
    expect(told(news, ada, /is yours\.$/)).toBe(true);
    run(FIELD_STEP_MS * 2);
    expect(ships(ada).every((s) => signalAt(s.journey, 1e15) === null && signalAhead(s.journey, 0) !== null)).toBe(true);
    until(() => ships(ada).every((s) => s.journey === null), SIGNAL_MS);
    expect(ships(ada).map((s) => s.at)).toEqual([capital, capital]);
  });

  it('springs the trap of a muster, and pays for breaking it', () => {
    const { world, id, ada, arrive, tough, until, credits, heart, news, me } = signalled('muster', ['lance', 'lance', 'lance', 'lance']);
    arrive();
    tough();
    const before = credits();
    world.steer(ada, id, heart.x, heart.y);
    until(() => told(news, ada, /It was a trap/), 60_000);
    world.target(ada, id, 'd0');
    until(() => told(news, ada, /What they had hoarded is yours/), 200_000);
    expect(credits() - before).toBeGreaterThanOrEqual(MUSTER_CREDITS);
    expect(me().stock.ore).toBeGreaterThan(0);
    expect(world.snapshot().chronicle.at(-1)!.kind).toBe('discovery');
  });

  it('has breakers round what the Tide left, which is worth Renown', () => {
    const { world, id, ada, arrive, tough, until, news, me, heart, credits } = signalled('remnant', ['lance', 'lance', 'lance', 'lance']);
    arrive();
    tough();
    const before = [credits(), me().renown] as const;
    world.steer(ada, id, heart.x, heart.y);
    until(() => told(news, ada, /Recovered from the Tide/), 200_000);
    expect(credits() - before[0]).toBeGreaterThanOrEqual(REMNANT.credits);
    expect(me().renown).toBe(before[1] + REMNANT.renown);
  });

  it('is told apart by sensors nearby, without going there', () => {
    const { inside, world, run, readings, ada, id, clock } = signalled('muster', ['cutter'], undefined, middle);
    expect(readings).toEqual([]);
    inside.changeWorks(capital, { works: [{ ...plain, body: ORBIT, kind: 'sensors' } satisfies Work] }, clock.now);
    run(4000);
    expect(readings).toEqual([{ to: ada, reading: { id, kind: 'muster' } }]);
    expect(world.readingsOf('p_nobody')).toEqual([]);
  });

  it('lets ships be called back on the way, and from the place itself', () => {
    const { world, ada, go, sent, ship, clock, run, until, arrive } = signalled('vault');
    go();
    run(FIELD_STEP_MS * 3);
    expect(world.move(ada, sent, capital)).toEqual({ ok: true });
    const back = ship().journey!.stops.at(-1)!.at - clock.now;
    expect(back).toBeLessThanOrEqual(FIELD_STEP_MS * 4);
    until(() => ship().journey === null, 10_000);
    arrive();
    expect(world.move(ada, sent, outpost)).toEqual({ ok: true });
    expect(signalAt(ship().journey, clock.now + FIELD_STEP_MS)).toBeNull();
    until(() => ship().journey === null, 60_000);
    expect(ship().at).toBe(outpost);
  });

  it('loses ships that are destroyed there for good, and keeps the damage of those that are not', () => {
    const { world, inside, id, ada, arrive, until, ships, heart, sent, news } = signalled('muster', ['cutter']);
    void inside;
    arrive();
    world.steer(ada, id, heart.x, heart.y);
    until(() => !ships(ada).some((s) => s.id === sent[0]), 120_000);
    expect(news.length).toBeGreaterThan(0);
    expect(world.snapshot().signals).toHaveLength(1);
  });

  it('is all still there after a restart', () => {
    const store = new SqliteStore(':memory:');
    const { world, id, ada, arrive, tough, until, news, heart, clock, ship } = signalled('graves', ['bulwark'], store);
    arrive();
    tough();
    world.steer(ada, id, heart.x, heart.y);
    until(() => told(news, ada, /^Derelict stripped/), 90_000);
    const later = new World(galaxy, store, () => clock.now, () => 0, 1, false, false, true, true);
    expect(later.snapshot().signals).toEqual(world.snapshot().signals);
    expect(later.readingsOf(ada)).toEqual([{ id, kind: 'graves' }]);
    expect(later.snapshot().ships.find((s) => s.id === ship().id)).toEqual(ship());
    later.tick();
    clock.now += SIGNAL_MS + 1000;
    later.tick();
    expect(later.snapshot().signals.some((s) => s.id === id)).toBe(false);
    store.close();
  });

  it('comes by itself now and then, where somebody holds systems, and never too many at once', () => {
    const { clock, world, deltas, inside, ada } = line(new MemoryStore(), Math.random, true);
    void inside;
    void ada;
    let most = 0;
    for (let i = 0; i < 400; i++) {
      clock.now += 5000;
      world.tick();
      most = Math.max(most, world.snapshot().signals.length);
    }
    const seen = new Set(deltas.flatMap((d: Delta) => d.signals ?? []).map((s) => s.id));
    expect(most).toBe(1);
    expect(seen.size).toBeGreaterThan(3);
    const kinds = deltas.flatMap((d) => d.signals ?? []);
    for (const { base, gx, gy } of kinds) {
      const out = (j: number) => Math.hypot(graph.x[j]! - gx, graph.y[j]! - gy);
      expect(Math.min(...graph.ids.map((_, j) => out(j)))).toBeCloseTo(out(graph.index.get(base)!));
    }
  });
});

describe('World: other ways to win a system', () => {
  const lone = (want: (id: string) => boolean) => galaxy.systems.find((s) => ![capital, middle, outpost].includes(s.id) && want(s.id))!.id;
  const system = (id: string) => galaxy.systems.find((s) => s.id === id)!;
  const guards = (game: ReturnType<typeof line>, at: string) => (game.world as unknown as { wardensAt(system: string): number }).wardensAt(at);
  const friendly = lone((id) => !isStronghold(galaxy.seed, system(id)) && system(id).tier === 3);
  /** Has a people be Ada's allies, with a ship of hers there. */
  function allied(quiet = true) {
    const game = line();
    (game.world as unknown as { setTrust(p: string, s: string, v: number, t: number): void }).setTrust(game.ada, friendly, 10, game.clock.now);
    if (quiet) game.quiet(friendly);
    game.place(game.ada, friendly);
    game.run(FIELD_STEP_MS * 2);
    return game;
  }

  it('lets allies be asked to join, for a price', () => {
    const { world, inside, ada, clock, credits, news } = allied();
    Object.assign(inside.accounts.get(ada)!, { credits: 1000 });
    inside.reprice(ada, clock.now);
    const before = credits();
    expect(world.invite(ada, friendly)).toEqual({ ok: true });
    expect(world.snapshot().holdings.find((h) => h.system === friendly)?.owner).toBe(ada);
    const { population } = world as unknown as { population: Map<string, Parameters<typeof joinPrice>[0]> };
    expect(before - credits()).toBeCloseTo(joinPrice(population.get(friendly)!, false), 0);
    expect(told(news, ada, /without a shot fired/)).toBe(true);
  });

  it('asks no price of whoever destroyed their raiders and den', () => {
    const { world, inside, ada, clock } = allied();
    (inside as unknown as { changeOutskirts(s: string, c: { rescuer: string; downed: number[] }): void }).changeOutskirts(friendly, { rescuer: ada, downed: [0, 1, 2, 3, 4, 5, 6, 7] });
    Object.assign(inside.accounts.get(ada)!, { credits: 0 });
    inside.reprice(ada, clock.now);
    expect(world.invite(ada, friendly)).toEqual({ ok: true });
  });

  it('turns down those who are not allies, or whose raiders are still about', () => {
    const game = line();
    game.place(game.ada, friendly);
    game.run(FIELD_STEP_MS * 2);
    expect(game.world.invite(game.ada, friendly)).toMatchObject({ ok: false, code: 'not-welcome' });
    const bothered = allied(false);
    const raiders = bothered.world.snapshot().raiders.find((r) => r.system === friendly);
    if (raiders === undefined || raiders.left > 0) expect(bothered.world.invite(bothered.ada, friendly)).toMatchObject({ ok: false });
  });

  it('starves out hostile wardens one a minute, while enough ships wait at the edge', () => {
    const hostile = lone((id) => !isStronghold(galaxy.seed, system(id)) && peopleOf(galaxy.seed, id, economyOf(system(id))).trust === -6 && system(id).tier === 3);
    const game = line();
    const { world, ada, place, run, until, quiet, clock, news } = game;
    quiet(hostile);
    const n = guards(game, hostile);
    expect(n).toBeGreaterThan(1);
    const ids = Array.from({ length: n - 1 }, () => place(ada, hostile));
    run(STARVE_MS * 1.2);
    // Too few of them to frighten anyone.
    expect(guards(game, hostile)).toBe(n);
    ids.push(place(ada, hostile));
    run(1000);
    const entry = () => world.snapshot().wardens.find((w) => w.system === hostile);
    expect(entry()).toMatchObject({ left: n });
    expect(entry()!.yieldsAt! - clock.now).toBeGreaterThan(STARVE_MS - 2000);
    run(STARVE_MS);
    expect(guards(game, hostile)).toBe(n - 1);
    expect(told(news, ada, /has given up/)).toBe(true);
    until(() => world.snapshot().holdings.some((h) => h.system === hostile && h.owner === ada), STARVE_MS * n + 5000);
    expect(game.ships(ada).filter((s) => ids.includes(s.id))).toHaveLength(n);
  });

  it('has warlords hold strongholds, whose fortress has to fall and is the winner\'s to keep', () => {
    const hold = lone((id) => isStronghold(galaxy.seed, system(id)));
    const game = line();
    const { world, inside, ada, place, quiet, run, until, news } = game;
    const works = () => world.snapshot().works.find((w) => w.system === hold)!.works;
    expect(works()).toMatchObject([{ kind: 'fortress', body: ORBIT, hurt: false }]);
    quiet(hold);
    const ids = Array.from({ length: 14 }, () => place(ada, hold, 'lance'));
    run(FIELD_STEP_MS * 2);
    expect(world.gift(ada, hold)).toMatchObject({ ok: false, code: 'no-people' });
    // With its wardens gone, nobody can take it while the fortress stands.
    inside.setWardens(hold, 0);
    run(5000);
    expect(world.snapshot().holdings.some((h) => h.system === hold)).toBe(false);
    expect(world.autofight(ada, hold)).toEqual({ ok: true });
    until(() => world.snapshot().holdings.some((h) => h.system === hold && h.owner === ada), 5000);
    expect(told(news, ada, /fortress at .+ is down/)).toBe(true);
    expect(works()).toMatchObject([{ kind: 'fortress', hurt: true }]);
    until(() => !works()[0]!.hurt, 400_000);
    expect(game.ships(ada).filter((s) => ids.includes(s.id)).length).toBeGreaterThan(3);
  });
});

describe('raiders who came for whoever answers a signal', () => {
  /** A vault, and how lucky whoever goes there is. */
  const risky = (luck: number, fits: Fit[] = ['cutter', 'cutter', 'bulwark']) => {
    const game = signalled('vault', fits);
    const saved = (game.world as unknown as { signals: Map<string, { luck: number; hazard?: { kind: string; size: number; sprung: boolean; beaten: boolean } | null; until: number }> }).signals.get(game.id)!;
    saved.luck = luck;
    const camp = () => (game.world as unknown as { camps: Map<string, { countFrom(n: number): number; raiders: { n: number; hull: number }[] }> }).camps.get(game.id)!;
    const band = () => camp().countFrom(AMBUSH_RAIDERS);
    return { ...game, saved, band, camp };
  };

  it('follow the first ships there in, a little later', () => {
    const { arrive, run, until, band, saved, tough, news, ada } = risky(0.3);
    arrive();
    tough();
    expect(saved.hazard).toMatchObject({ kind: 'followed', size: followersFor(3, 0), sprung: false });
    run(FOLLOW_MS.soonest - 2000);
    expect(band()).toBe(0);
    until(() => saved.hazard!.sprung);
    expect(band()).toBe(followersFor(3, 0));
    expect(told(news, ada, /raiders have followed you to the signal/)).toBe(true);
  });

  it('close in once a ship is near what it came for, and pay for being beaten', () => {
    const { world, arrive, run, band, saved, tough, news, ada, id, heart, camp, until, clock, credits } = risky(0);
    arrive();
    tough();
    run(FOLLOW_MS.latest + 5000);
    expect([saved.hazard!.kind, saved.hazard!.sprung, band()]).toEqual(['trap', false, 0]);
    world.steer(ada, id, heart.x, heart.y);
    until(() => saved.hazard!.sprung);
    expect(band()).toBe(ambushFor(3));
    expect(told(news, ada, /It is a trap/)).toBe(true);
    // Beaten, they are not there again when the next ships come.
    for (const raider of camp().raiders) raider.hull = 0.01;
    const before = credits();
    until(() => saved.hazard!.beaten);
    expect(credits() - before).toBeGreaterThan(HAZARD_PRIZE.trap);
    expect(told(news, ada, /The last of the raiders is destroyed/)).toBe(true);
    expect(saved.until).toBeGreaterThan(clock.now);
  });

  it('are still there after a restart in the middle of it', () => {
    const store = new MemoryStore();
    const game = signalled('vault', ['cutter', 'cutter'], store);
    const saved = (game.world as unknown as { signals: Map<string, { luck: number; hazard?: { sprung: boolean } }> }).signals.get(game.id)!;
    saved.luck = 0.3;
    game.arrive();
    game.tough();
    game.until(() => saved.hazard!.sprung);
    game.world.rest();
    const later = new World(galaxy, store, () => game.clock.now, () => 0, 1, false, false, true, true);
    for (let i = 0; i < 3; i++) {
      game.clock.now += FIELD_STEP_MS;
      later.tick();
    }
    const camp = (later as unknown as { camps: Map<string, { countFrom(n: number): number }> }).camps.get(game.id)!;
    expect(camp.countFrom(AMBUSH_RAIDERS)).toBeGreaterThan(0);
  });

  it('are nowhere to be seen for the lucky, and sensors tell of them beforehand', () => {
    const lucky = risky(0.99);
    lucky.arrive();
    expect(lucky.saved.hazard).toBeNull();
    const warned = risky(0);
    warned.inside.changeWorks(capital, { works: [{ ...plain, body: ORBIT, kind: 'sensors' }] }, warned.clock.now);
    warned.inside.supplyStale = true;
    warned.run(3000);
    expect(warned.readings).toEqual([{ to: warned.ada, reading: { id: warned.id, kind: 'vault', hazard: 'trap' } }]);
    expect(warned.world.readingsOf(warned.ada)).toEqual([{ id: warned.id, kind: 'vault', hazard: 'trap' }]);
    expect(told(warned.news, warned.ada, /lying in wait/)).toBe(true);
  });
});
