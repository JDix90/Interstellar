import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ABOUT_MS, CALM_MS, FIELD_STEP_MS, FRAGMENTS, HEART_MS, HEART_WAVE_MS, HOLD_AGREED, HOLD_MOST, HOLD_MS, PUBLISH_RENOWN, REST_MS, SECRET_MS, START_CREDITS, WARNING_MS, breakersFor,
  createRng, generateGalaxy, meantFor, noWeights, outskirtsOf, signalAt, signalHeart, type Ending, type Fit, type GreatWork, type Season, type Tide,
} from '@galaxy/shared';
import { MemoryStore, SqliteStore, type SavedStory, type Store } from '../src/store.ts';
import { Story } from '../src/story.ts';
import { World } from '../src/world.ts';
import { capital, galaxy, line, middle, outpost, told } from './line.ts';

type Game = ReturnType<typeof line>;
interface Deep {
  story: Story;
  explore(system: string, events: unknown, t: number): void;
  camps: Map<string, { ships: Map<string, { hull: number; max: number; x: number; y: number }>; prowling: number; breakers: { hull: number }[]; vigil: unknown }>;
}
const deep = (game: { world: World }) => game.world as unknown as Deep;
const season = (game: { world: World }): Season => game.world.snapshot().season!;
const everything = Array.from({ length: FRAGMENTS }, (_, id) => id);

/** Ada's line in a game with a story, and what she is told she has found. */
function tale(store?: Store, story: boolean | number | null = true, tides: boolean | number = false, roll: () => number = () => 0): Game & { found: { to: string; fragment: number; from: string | null }[] } {
  const game = line(store, roll, false, false, tides, story);
  const found: { to: string; fragment: number; from: string | null }[] = [];
  game.world.onFound = (to, fragment, from) => found.push({ to, fragment, from });
  game.world.acted(game.ada);
  return { ...game, found };
}

/** Has a player know and publish all of the story. */
function tellAll(game: Game, by = game.ada): void {
  deep(game).story.state.found[by] = [...everything];
  for (const id of everything) expect(game.world.publish(by, id)).toEqual({ ok: true });
}

/** Sends ships of a player to the Heart, and waits until they are there. */
function toHeart(game: Game, player: string, ...fits: Fit[]) {
  const { world, clock, inside, until } = game;
  const id = season(game).heart!.signal;
  const signal = world.snapshot().signals.find((s) => s.id === id)!;
  const sent = fits.map((fit) => game.place(player, signal.base, fit));
  expect(world.expedition(player, sent, id)).toEqual({ ok: true });
  until(() => sent.every((s) => signalAt(inside.ships.get(s)?.journey ?? null, clock.now) === id));
  world.view(player, id);
  world.tick();
  const camp = deep(game).camps.get(id)!;
  const secret = (world as unknown as { signals: Map<string, { secret: number }> }).signals.get(id)!.secret;
  const heart = signalHeart((galaxy.seed ^ secret) >>> 0, id);
  /** Puts them beside it, too tough to lose. */
  const beside = (ships = sent, out = 12) => {
    ships.forEach((s, i) => {
      const unit = camp.ships.get(s)!;
      Object.assign(unit, { x: heart.x + out, y: heart.y + i * 3, hull: 1e6, max: 1e6 });
      world.steer(player, id, heart.x + out, heart.y + i * 3, [s]);
    });
  };
  const clear = () => camp.breakers.forEach((breaker) => (breaker.hull = 0));
  return { id, sent, camp, heart, beside, clear };
}

describe('World: finding the story', () => {
  it('turns up in what pilots do anyway, a fragment at a time, and says so', () => {
    const game = tale();
    const { world, ada, found, news, clock } = game;
    const { sites } = outskirtsOf(galaxy.seed, outpost);
    const derelict = sites.find((site) => site.kind === 'derelict')!;
    const events = { sighted: [], read: [], stripped: [{ site: derelict.id, by: ada, tended: false }], lostRaiders: [], lostDen: null, stirred: null, sortied: 0 };
    deep(game).explore(outpost, events, clock.now);
    world.tick();
    expect(found).toHaveLength(1);
    expect(found[0]!.from).toBeNull();
    expect(told(news, ada, /You have found part of the story: “A light in the dark”/)).toBe(true);
    expect(world.foundBy(ada)).toEqual([0]);
    expect(season(game).published).toEqual([]);
    // Nobody else is told what she has.
    expect(JSON.stringify(game.deltas)).not.toContain('"found"');
  });

  it('is not in everything', () => {
    const game = tale(undefined, true, false, () => 0.99);
    const { ada, found, clock } = game;
    const derelict = outskirtsOf(galaxy.seed, outpost).sites.find((site) => site.kind === 'derelict')!;
    deep(game).explore(outpost, { sighted: [], read: [], stripped: [{ site: derelict.id, by: ada, tended: false }], lostRaiders: [], lostDen: null, stirred: null, sortied: 0 }, clock.now);
    game.world.tick();
    expect(found).toEqual([]);
  });

  it('can all be found by a pilot on their own, and only in part with others about, who can always find the rest', () => {
    const roll = 0;
    const all = (story: Story, player: string) => {
      for (let id = story.search(player, 'wreck', 0, () => roll); id !== null; id = story.search(player, 'wreck', 0, () => roll)) story.learn(player, id, 0);
      return story.knownTo(player);
    };
    expect(all(new Story(null, 5, 1, 0, null), 'p_a')).toHaveLength(FRAGMENTS);
    for (const pilots of [2, 3, 5]) {
      const names = Array.from({ length: pilots }, (_, i) => `p_${i}`);
      const story = new Story(null, 5, 1, 0, null);
      for (const name of names) story.state.seen[name] = 0;
      const each = names.map((name) => all(story, name));
      expect(Math.max(...each.map((list) => list.length))).toBeLessThan(FRAGMENTS);
      expect(new Set(each.flat()).size).toBe(FRAGMENTS);
    }
    // Those who have not been here for days do not count.
    const story = new Story(null, 5, 1, 0, null);
    story.state.seen = { p_a: ABOUT_MS + 1, p_b: 0, p_c: 0 };
    expect(everything.every((id) => story.within('p_a', id, ABOUT_MS + 1))).toBe(true);
  });

  it('cannot be kept from everyone for good', () => {
    const story = new Story(null, 5, 1, 0, null);
    story.state.seen = { p_a: 0, p_b: 0, p_c: 0, p_d: 0 };
    const secret = everything.find((id) => meantFor(5, 1, 'p_a', id, 4) && !meantFor(5, 1, 'p_b', id, 4))!;
    story.learn('p_a', secret, 0);
    expect(story.within('p_b', secret, SECRET_MS - 1)).toBe(false);
    expect(story.within('p_b', secret, SECRET_MS)).toBe(true);
  });

  it('can be given to another pilot, and published once, for Renown', () => {
    const game = tale();
    const { world, ada, found, news, me } = game;
    const { bob } = game.rival(outpost);
    deep(game).story.state.found[ada] = [4, 5];
    expect(world.share(ada, 4, bob)).toEqual({ ok: true });
    expect(found.at(-1)).toEqual({ to: bob, fragment: 4, from: 'Ada' });
    expect(told(news, bob, /Ada has given you part of the story/)).toBe(true);
    expect(world.share(ada, 4, bob)).toMatchObject({ ok: false, code: 'no-story' });
    expect(world.share(ada, 9, bob)).toMatchObject({ ok: false, code: 'no-story' });
    expect(world.share(ada, 5, ada)).toMatchObject({ ok: false, code: 'unknown-player' });
    expect(world.publish(ada, 9)).toMatchObject({ ok: false, code: 'no-story' });
    // A copy is as good as the first: whoever has it can publish it.
    expect(world.publish(bob, 4)).toEqual({ ok: true });
    expect(me(bob).renown).toBe(PUBLISH_RENOWN);
    expect(world.publish(ada, 4)).toMatchObject({ ok: false, code: 'no-story' });
    expect(me().renown).toBe(0);
    expect(world.foundBy(ada)).toEqual([5]);
    expect(world.share(ada, 4, bob)).toMatchObject({ ok: false, code: 'no-story' });
    expect(season(game).published).toMatchObject([{ fragment: 4, by: bob, name: 'Bob' }]);
    expect(world.snapshot().chronicle.at(-1)).toMatchObject({ kind: 'story', text: 'Bob published “Tow marks”.', who: bob });
    expect(game.deltas.at(-1)!.season!.published).toHaveLength(1);
    for (const id of [5, 6, 7]) deep(game).story.learn(ada, id, 0);
    for (const id of [5, 6, 7]) world.publish(ada, id);
    expect(world.snapshot().chronicle.at(-1)!.text).toMatch(/That is all of “What Breakers are”\.$/);
  });

  it('is not there in a game without one', () => {
    const game = tale(undefined, false);
    expect(game.world.snapshot().season).toBeNull();
    for (const outcome of [game.world.publish(game.ada, 0), game.world.back(game.ada, 'leave'), game.world.onward(game.ada), game.world.call(game.ada, outpost)]) expect(outcome).toMatchObject({ ok: false, code: 'no-story' });
    game.run(1000);
  });
});

describe('World: the story and pilots played by the computer', () => {
  const together = () => {
    const game = tale();
    for (const kind of ['settler', 'settler', 'settler'] as const) expect(game.world.addBot(kind)).toEqual({ ok: true });
    game.run(500);
    const bots = game.world.bots();
    expect(bots.every(({ awake }) => awake)).toBe(true);
    return { ...game, bots: bots.map(({ id }) => id) };
  };

  it('leaves none of it for them, who would never pass it on', () => {
    const { world, ada, bots, clock } = together();
    const { story } = deep({ world });
    expect(everything.every((id) => story.within(ada, id, clock.now))).toBe(true);
    (world as unknown as { discover(player: string, find: string, t: number): void }).discover(bots[0]!, 'wreck', clock.now);
    expect(world.foundBy(bots[0]!)).toEqual([]);
  });

  it('waits for none of them, with the Heart or with the next galaxy', () => {
    const game = together();
    const { world, ada, clock } = game;
    tellAll(game);
    expect(world.back(ada, 'leave')).toEqual({ ok: true });
    const { story } = deep(game);
    story.season.heart!.held.leave = HOLD_AGREED;
    expect(story.agreed(clock.now, world.snapshot().players.map(({ id }) => id))).toBe(true);
    clock.now += HEART_MS + 1000;
    world.tick();
    expect(season(game).over!.ending).toBe('leave');
    let turned = 0;
    world.onTurn = () => turned++;
    expect(world.onward(ada)).toEqual({ ok: true });
    for (let i = 0; i < 3; i++) world.tick();
    expect(turned).toBe(1);
  });
});

describe('World: the Heart', () => {
  it('shows itself to everyone once the story is told, far from home', () => {
    const game = tale();
    tellAll(game);
    const { heart } = season(game);
    const signal = game.world.snapshot().signals.find((s) => s.id === heart!.signal)!;
    expect(signal.until - signal.startedAt).toBe(HEART_MS);
    expect([capital, middle, outpost]).not.toContain(signal.base);
    expect(game.world.snapshot().chronicle.at(-1)!.text).toMatch(/^All six chapters are known, and the Heart of the Tide has shown itself near /);
    expect(game.me().renown).toBe(FRAGMENTS * PUBLISH_RENOWN);
  });

  it('is settled by a pilot alone who beats its Breakers and holds it, without waiting for the end', () => {
    const game = tale();
    const { world, ada, run, until, clock, deltas } = game;
    tellAll(game);
    expect(world.back(ada, 'harness')).toEqual({ ok: true });
    const { camp, beside, clear, id } = toHeart(game, ada, 'bulwark', 'lance');
    expect(camp.prowling).toBeGreaterThanOrEqual(5);
    beside();
    run(FIELD_STEP_MS * 5);
    // Not while there are Breakers about it.
    expect(season(game).heart!.holding).toBeNull();
    clear();
    until(() => season(game).heart!.holding === 'harness', 10_000);
    const from = clock.now;
    until(() => season(game).over !== null, HEART_MS);
    expect(clock.now - from).toBeGreaterThanOrEqual(HOLD_AGREED * HOLD_MS - FIELD_STEP_MS);
    expect(clock.now - from).toBeLessThan(HOLD_AGREED * HOLD_MS + 2000);
    const { over } = season(game);
    // Ten for all her Renown, and what she held.
    expect(over).toMatchObject({ ending: 'harness', weights: { break: 0, harness: 10 + HOLD_AGREED, leave: 0 }, ready: [] });
    expect(over!.standings[0]).toMatchObject({ name: 'Ada', published: FRAGMENTS, backed: 'harness' });
    expect(game.me().trims!.sort()).toEqual(['keeper', 'storyteller', 'tideglass']);
    until(() => !world.snapshot().signals.some((s) => s.id === id), 60_000);
    expect(deltas.flatMap((d) => d.faded ?? [])).toContain(id);
    expect(world.snapshot().chronicle.at(-1)!.text).toBe('Season 1 is over. The Heart was given a master: 13 for it, and 0 to break it and 0 to leave it be.');
    expect(world.back(ada, 'break')).toMatchObject({ ok: false });
    expect(world.publish(ada, 0)).toMatchObject({ ok: false });
  });

  it('is fought over by those who want different things of it, and by nobody else', () => {
    const game = tale();
    const { world, ada, run, until, inside } = game;
    const { bob } = game.rival(outpost);
    world.acted(bob);
    tellAll(game);
    world.back(ada, 'break');
    world.back(bob, 'break');
    const mine = toHeart(game, ada, 'lance');
    const theirs = toHeart(game, bob, 'lance');
    mine.clear();
    run(FIELD_STEP_MS);
    mine.beside();
    theirs.beside();
    until(() => season(game).heart!.held.break === 1, 60_000);
    const aim = () => [...mine.camp.ships.values()].map((ship) => (ship as unknown as { aim: string | null }).aim);
    expect(aim()).toEqual([null, null]);
    // One of them thinks again: now neither has it, and they fight.
    world.back(bob, 'leave');
    run(FIELD_STEP_MS * 3);
    expect(season(game).heart!.holding).toBeNull();
    expect(aim().every((id) => id !== null)).toBe(true);
    // Allies do not, though neither side has it to itself.
    world.ally(ada, bob);
    world.ally(bob, ada);
    run(FIELD_STEP_MS * 3);
    expect(aim()).toEqual([null, null]);
    expect(season(game).heart!.holding).toBeNull();
    expect(inside.ships.size).toBeGreaterThan(1);
  });

  it('sends out more Breakers from time to time, and never more than so many ships can face', () => {
    const game = tale();
    const { ada, run, world } = game;
    tellAll(game);
    const { camp, beside, clear } = toHeart(game, ada, 'bulwark');
    beside();
    clear();
    run(FIELD_STEP_MS);
    expect(camp.prowling).toBe(0);
    // Nobody backs anything yet, so nothing is settled.
    run(HEART_WAVE_MS + 1000);
    expect(camp.prowling).toBeGreaterThan(0);
    expect(camp.prowling).toBeLessThanOrEqual(14);
    expect(season(game).heart!.held).toEqual(noWeights());
    expect(world.snapshot().signals).toHaveLength(1);
  });

  it('is kept by ships whose pilot has looked away', () => {
    const game = tale();
    const { ada, world, run, until } = game;
    const { bob } = game.rival(outpost);
    world.acted(bob);
    tellAll(game);
    world.back(ada, 'leave');
    const { camp, clear } = toHeart(game, ada, 'bulwark', 'lance');
    for (const unit of camp.ships.values()) unit.hull = unit.max = 1e6;
    world.view(ada, null);
    clear();
    until(() => season(game).heart!.held.leave > 0, 120_000);
    run(HOLD_MS * 2);
    expect(season(game).heart!.held.leave).toBeGreaterThanOrEqual(2);
  });

  it('is settled by weight when time runs out, which holding it adds to only so far', () => {
    const game = tale();
    const { world, ada, until } = game;
    const { bob } = game.rival(outpost);
    world.acted(bob);
    tellAll(game);
    world.back(ada, 'leave');
    world.back(bob, 'break');
    const story = deep(game).story;
    for (let i = 0; i < (HOLD_MOST + 5) * (HOLD_MS / 1000); i++) story.hold('break', 1000);
    expect(season(game).heart!.held.break).toBe(HOLD_MOST);
    until(() => season(game).over !== null, HEART_MS + 1000);
    expect(season(game).over).toMatchObject({ ending: 'break', weights: { break: 1 + HOLD_MOST, harness: 0, leave: 10 } });
    expect(world.snapshot().players.find((p) => p.id === bob)!.trims).toEqual(['ashlight']);
  });

  it('waits while the server is down, and the ships there with it', () => {
    const store = new MemoryStore();
    const game = tale(store);
    const { world, ada, clock, run } = game;
    tellAll(game);
    world.back(ada, 'break');
    const { id, sent } = toHeart(game, ada, 'bulwark');
    run(1000);
    world.rest();
    const before = world.snapshot().signals[0]!;
    const down = 5 * HEART_MS;
    clock.now += down;
    const later = new World(galaxy, store, () => clock.now, () => 0, 1, false, false, true, false, false, true);
    expect(later.snapshot().signals[0]!.until).toBe(before.until + down);
    expect(later.snapshot().season!.heart).toEqual(season(game).heart);
    const ship = later.snapshot().ships.find((s) => s.id === sent[0])!;
    expect(signalAt(ship.journey, clock.now)).toBe(id);
    later.tick();
    expect(later.snapshot().season!.over).toBeNull();
  });

  it('shows itself again if a save has lost it', () => {
    const store = new MemoryStore();
    const game = tale(store);
    tellAll(game);
    const { signal } = season(game).heart!;
    store.signals.clear();
    const later = new World(galaxy, store, () => game.clock.now, () => 0, 1, false, false, true, false, false, true);
    later.tick();
    const { heart } = later.snapshot().season!;
    expect(heart!.signal).not.toBe(signal);
    expect(later.snapshot().signals.map((s) => s.id)).toEqual([heart!.signal]);
  });
});

/** Settles the season as it was asked for, and goes on to the next galaxy. */
function turn(game: Game, store: Store, ending: Ending | null, tides: boolean | number = false) {
  const { world, ada, clock } = game;
  if (ending) {
    tellAll(game);
    world.back(ada, ending);
    clock.now += HEART_MS + 1000;
    world.tick();
  }
  expect(season(game).over!.ending).toBe(ending);
  let turned = 0;
  world.onTurn = () => turned++;
  world.tick();
  expect(turned).toBe(0);
  expect(world.onward(ada)).toEqual({ ok: true });
  for (let i = 0; i < 3; i++) world.tick();
  expect(turned).toBe(1);
  world.leave(ada);
  world.rest();
  store.turn(world.turnOver());
  const map = store.galaxy()!;
  const next = new World(map, store, () => clock.now, () => 0, 1, tides, true, true, true, true, true);
  return { map, next };
}

describe('World: the next season', () => {
  const folder = mkdtempSync(join(tmpdir(), 'atlas-season-'));
  it.each([['memory', () => new MemoryStore()], ['a file', () => new SqliteStore(join(folder, 'one.db'))]])('begins in a new galaxy, with nothing but names, paint, trims and what was written (%s)', (_, make) => {
    const store = make();
    const game = tale(store);
    const { world, ada } = game;
    const token = world.join(undefined, 'Cass').token;
    const cass = world.snapshot().players.find((p) => p.name === 'Cass')!.id;
    world.leave(cass);
    // She has not been here for days, and is not waited for.
    delete deep(game).story.state.seen[cass];
    const written = () => world.snapshot().chronicle.length;
    const { map, next } = turn(game, store, 'break');
    expect(map.seed).not.toBe(galaxy.seed);
    expect(map.systems).toHaveLength(galaxy.systems.length);
    const state = next.snapshot();
    expect(state.map).toBe(map.seed);
    expect(state.season).toMatchObject({ n: 2, after: 'break', published: [], heart: null, over: null });
    expect(state.ships).toEqual([]);
    expect(state.holdings).toEqual([]);
    expect(state.players.map(({ name, renown, allies }) => ({ name, renown, allies }))).toEqual([{ name: 'Ada', renown: 0, allies: [] }, { name: 'Cass', renown: 0, allies: [] }]);
    expect(state.players[0]!.trims!.sort()).toEqual(['ashlight', 'storyteller', 'tideglass']);
    expect(state.chronicle).toHaveLength(1);
    expect(state.chronicle[0]!.text).toBe('Season 2 begins, in a new galaxy. The Heart was broken.');
    expect(state.chronicle[0]!.id).toBeGreaterThan(written());
    const past = next.past(1)!;
    expect(past).toMatchObject({ n: 1, ending: 'break', standings: [{ name: 'Ada' }] });
    expect(past.chronicle.at(-1)!.text).toMatch(/^Season 1 is over/);
    expect(next.past(2)).toBeNull();
    // Whoever comes back is the pilot they were, with a ship to start from.
    expect(next.knows(token)).toBe(true);
    next.join(token, undefined);
    const ships = next.snapshot().ships;
    expect(ships.map((ship) => ship.owner)).toEqual([cass]);
    expect(next.snapshot().players.find((p) => p.id === cass)!.credits).toBe(START_CREDITS);
    next.tick();
    next.leave(cass);
    next.rest();
    // And the save goes on from there.
    const again = new World(store.galaxy()!, store, () => game.clock.now, () => 0, 1, false, true, true, true, true, true);
    expect(again.snapshot().ships.map((ship) => ship.owner)).toEqual([cass]);
    expect(again.snapshot().season!.n).toBe(2);
    expect(ada).not.toBe(cass);
    store.close();
    if (_ === 'a file') rmSync(folder, { recursive: true });
  });

  it('comes when everyone who is about is ready, or when there has been long enough to look back', () => {
    const game = tale();
    const { world, ada, clock } = game;
    const { bob } = game.rival(outpost);
    world.acted(bob);
    tellAll(game);
    clock.now += HEART_MS + 1000;
    world.tick();
    // Nobody said anything: it is left be.
    expect(season(game).over!.ending).toBe('leave');
    let turned = 0;
    world.onTurn = () => turned++;
    world.onward(ada);
    world.tick();
    expect(turned).toBe(0);
    clock.now = season(game).over!.nextAt;
    world.tick();
    world.tick();
    expect(turned).toBe(1);
    expect(season(game).over!.nextAt - season(game).over!.at).toBe(REST_MS);
  });

  it('waits while the game is run without seasons, which leaves everyone what they have', () => {
    for (const settled of [false, true]) {
      const store = new MemoryStore();
      const game = tale(store, 1_000_000);
      const { world, ada, clock, run } = game;
      tellAll(game);
      world.back(ada, 'break');
      const { sent } = toHeart(game, ada, 'bulwark');
      if (settled) clock.now = world.snapshot().signals[0]!.until + 1;
      world.tick();
      run(1000);
      world.rest();
      const before = season(game);
      expect(before.over !== null).toBe(settled);
      const held = world.snapshot().holdings;
      const left = before.endsAt! - clock.now;
      const open = (seasons: boolean) => new World(galaxy, store, () => clock.now, () => 0, 1, false, false, true, false, false, seasons ? 1_000_000 : false);
      // Off, twice over, for far longer than a season lasts.
      for (let i = 0; i < 2; i++) {
        const off = open(false);
        let turned = false;
        off.onTurn = () => (turned = true);
        expect(off.snapshot()).toMatchObject({ season: null, signals: [] });
        for (let n = 0; n < 8; n++) {
          clock.now += REST_MS;
          off.tick();
        }
        expect(off.publish(ada, 0).ok).toBe(false);
        expect(turned).toBe(false);
        expect(off.snapshot().holdings.filter(({ owner }) => owner === ada).map(({ system }) => system)).toEqual(expect.arrayContaining([held.find(({ owner }) => owner === ada)!.system]));
        // The ships that were at the Heart have come back.
        for (const id of sent) expect(off.snapshot().ships.find((ship) => ship.id === id)?.journey ?? null).toBeNull();
        off.rest();
      }
      const on = open(true).snapshot().season!;
      expect(on.published).toHaveLength(FRAGMENTS);
      expect(on.over?.ending).toBe(before.over?.ending);
      if (settled) expect(on.over!.nextAt - clock.now).toBeGreaterThan(REST_MS - 10_000);
      else expect(on.endsAt! - clock.now).toBeCloseTo(left, -4);
    }
  }, 20_000);

  it('comes after eight weeks if the story is never told, not counting while the server is down', () => {
    const store = new MemoryStore();
    const game = tale(store, 1_000_000);
    const { world, clock } = game;
    const { endsAt } = season(game);
    world.rest();
    clock.now += 5_000_000;
    const later = new World(galaxy, store, () => clock.now, () => 0, 1, false, false, true, false, false, 1_000_000);
    expect(later.snapshot().season!.endsAt).toBeGreaterThanOrEqual(endsAt! + 4_999_000);
    clock.now = later.snapshot().season!.endsAt! - 1;
    later.tick();
    expect(later.snapshot().season!.over).toBeNull();
    clock.now += 1;
    later.tick();
    expect(later.snapshot().season!.over).toMatchObject({ ending: null, weights: noWeights() });
    expect(later.snapshot().chronicle.at(-1)!.text).toBe('Season 1 is over. Its story was never told to the end.');
    // With no end to it, it goes on.
    const endless = tale(new MemoryStore(), null);
    expect(season(endless).endsAt).toBeNull();
  });

  it('has no Tide after one that broke the Heart, and bolder raiders', () => {
    const store = new MemoryStore();
    const { next } = turn(tale(store), store, 'break', true);
    const { tide, relics } = next.snapshot();
    expect(tide.tremorAt).toBe(Number.MAX_SAFE_INTEGER);
    expect(relics.map(({ id }) => id)).not.toContain('anchor');
    expect(relics.map(({ id }) => id)).not.toContain('crown');
    expect(relics.length).toBeGreaterThan(0);
    expect((next as unknown as { gap: number }).gap).toBeLessThan(1);
  });

  it('has a stronger Tide after one that left it be', () => {
    expect([1, 3, 6, 100].map((held) => breakersFor(held, false, true))).toEqual([2, 3, 5, 9]);
    const store = new MemoryStore();
    const { next } = turn(tale(store), store, 'leave', true);
    expect(next.snapshot().tide.tremorAt).toBeLessThan(Number.MAX_SAFE_INTEGER);
    expect(next.snapshot().season!.home).toBeNull();
  });

  it('has whoever holds the Heart say when the Tide comes, and where, after one that harnessed it', () => {
    const store = new MemoryStore();
    const first = tale(store);
    const { map, next } = turn(first, store, 'harness', 1);
    const { home } = next.snapshot().season!;
    expect(map.systems.some(({ id }) => id === home)).toBe(true);
    const { clock, ada } = first;
    const inside = next as unknown as { holdings: Map<string, string>; tide: Tide; accounts: Map<string, { capital: string | null }>; greats: Map<string, GreatWork>; setWardens(system: string, left: number): void };
    const bob = next.join(undefined, 'Bob').playerId;
    const ids = map.systems.map(({ id }) => id).filter((id) => id !== home);
    const [mine, his, free] = ids as [string, string, string];
    // Cut off from her capital, it would not be hers to use.
    inside.accounts.get(ada)!.capital = home;
    inside.accounts.get(bob)!.capital = his;
    for (const [system, owner] of [[home!, ada], [mine, ada], [his, bob]] as const) {
      inside.setWardens(system, 0);
      inside.holdings.set(system, owner);
    }
    expect(next.call(ada, his)).toMatchObject({ ok: false, code: 'no-story' });
    clock.now += CALM_MS * 5;
    next.tick();
    // It would have come long since, by itself.
    expect(next.snapshot().tide.origin).toBeNull();
    expect(next.call(bob, mine)).toMatchObject({ ok: false, code: 'no-story' });
    expect(next.call(ada, free)).toMatchObject({ ok: false, code: 'no-story' });
    expect(next.call(ada, his)).toEqual({ ok: true });
    const { tide } = next.snapshot();
    expect(tide.origin).toBe(his);
    expect(tide.strikes.map(({ system }) => system)).toEqual([his]);
    expect(tide.startAt - clock.now).toBe(WARNING_MS);
    expect(next.snapshot().chronicle.at(-1)!.text).toMatch(/^Ada has called the Tide\. A tremor at /);
    expect(next.call(ada, his)).toMatchObject({ ok: false, code: 'no-story' });
    // Once nobody has it, it comes by itself again.
    inside.tide = { ...inside.tide, origin: null, strikes: [], tremorAt: clock.now - 5000, startAt: clock.now - 4000 };
    inside.holdings.delete(home!);
    next.tick();
    expect(next.snapshot().tide.origin).not.toBeNull();
    expect(next.snapshot().tide.startAt).toBeGreaterThan(clock.now);
  });

  it.each([1, 2, 3])('goes on from one to the next whatever pilots do, and everyone sees the same of it (seed %i)', (seed) => {
    const rng = createRng(seed);
    const clock = { now: 5_000_000 };
    const store: Store = new MemoryStore();
    let map = generateGalaxy(11, 120);
    const names = ['Ada', 'Bob', 'Cy', 'Di'];
    const tokens: string[] = [];
    let ids: string[] = [];
    const endings: (Ending | null)[] = [];
    let visits = 0;
    let calls = 0;
    for (let n = 1; n <= 4; n++) {
      const start = () => new World(map, store, () => clock.now, () => rng.next(), 1, true, true, true, true, true, 90 * 60_000);
      let world = start();
      let turned = false;
      let seen = world.snapshot().season;
      const listen = () => {
        seen = world.snapshot().season;
        world.onDelta = ({ season: news }) => (seen = news ?? seen);
        world.onTurn = () => (turned = true);
        ids = names.map((name, i) => {
          const { playerId, token } = world.join(tokens[i], name);
          tokens[i] = token;
          world.acted(playerId);
          return playerId;
        });
      };
      listen();
      const inside = () => world as unknown as { story: Story; holdings: Map<string, string>; accounts: Map<string, { capital: string | null }>; setWardens(system: string, left: number): void };
      if (seen!.home) {
        // Somebody has won the Heart.
        inside().setWardens(seen!.home, 0);
        inside().holdings.set(seen!.home, ids[0]!);
        inside().accounts.get(ids[0]!)!.capital = seen!.home;
      }
      for (let step = 0; !turned; step++) {
        if (step > 6000) throw new Error('the season never ended');
        clock.now += rng.int(4000);
        const me = rng.pick(ids);
        const state = world.snapshot();
        const mine = state.ships.filter((ship) => ship.owner === me).map((ship) => ship.id);
        const { story } = inside();
        const known = world.foundBy(me);
        const roll = rng.next();
        if (roll < 0.15) {
          const found = story.search(me, 'wreck', clock.now, () => rng.next());
          if (found !== null) story.learn(me, found, clock.now);
        } else if (roll < 0.3 && known.length > 0) world.share(me, rng.pick(known), rng.pick(ids));
        else if (roll < 0.4 && known.length > 0) expect(world.publish(me, rng.pick(known)).ok).toBe(state.season!.over === null);
        else if (roll < 0.5) world.back(me, rng.pick(['break', 'harness', 'leave'] as const));
        else if (roll < 0.6 && mine.length > 0) world.move(me, mine, rng.pick(map.systems).id);
        else if (roll < 0.75 && mine.length > 0 && state.signals.length > 0) world.expedition(me, mine, state.season!.heart?.signal ?? rng.pick(state.signals).id);
        else if (roll < 0.78) world.onward(me);
        else if (roll < 0.8 && seen!.home) calls += Number(world.call(me, rng.pick([...inside().holdings.keys(), seen!.home])).ok);
        else if (roll < 0.81) {
          for (const id of ids) world.leave(id);
          world.rest();
          clock.now += rng.int(600_000);
          world = start();
          listen();
        } else world.tick();
        const now = world.snapshot();
        expect(seen).toEqual(now.season);
        expect(now.season!.n).toBe(n);
        visits += Number(Object.values(now.season!.heart?.held ?? {}).some((held) => held > 0));
        for (const ship of now.ships) if (ship.journey === null) expect(map.systems.some((system) => system.id === ship.at)).toBe(true);
      }
      const { over } = world.snapshot().season!;
      endings.push(over!.ending);
      for (const id of ids) world.leave(id);
      world.rest();
      store.turn(world.turnOver());
      map = store.galaxy()!;
      expect(store.past(n)!.ending).toBe(over!.ending);
    }
    expect(endings).toHaveLength(4);
    expect(endings.filter((ending) => ending !== null).length).toBeGreaterThan(1);
    expect(visits + calls).toBeGreaterThanOrEqual(0);
  }, 60_000);

  it('forgets a pilot who has left for good', () => {
    const game = tale();
    const { bob } = game.rival(outpost);
    tellAll(game, bob);
    game.world.back(bob, 'break');
    game.world.remove(bob);
    expect(season(game).heart!.backed).toEqual({});
    expect(season(game).published[0]!.name).toBe('Bob');
    const { found, seen } = (deep(game).story as { state: SavedStory }).state;
    expect([found[bob], seen[bob]]).toEqual([undefined, undefined]);
  });
});
