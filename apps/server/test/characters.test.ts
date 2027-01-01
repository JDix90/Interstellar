import { describe, expect, it } from 'vitest';
import {
  AFTER_AMENDS, AFTER_GRUDGE, BOT_WAR_AFTER_MS, CHARACTERS, EVENING_MS, GRUDGE_LASTS_MS, GRUDGE_NOTICE_MS, KEPT_BACK_MS, LETTERS_AN_EVENING, LETTERS_FROM_MS, LETTER_GAP_MS, PROMISE_MS, RELIC_HUNT_FROM_MS, RELIC_HUNT_SHIPS,
  createRng, quietPrice, type BotKind, type CharacterId, type Letter, type Regard, type Relic, type RelicPower, type Ship, type Tide,
} from '@galaxy/shared';
import { Bots } from '../src/bots.ts';
import type { Characters } from '../src/characters.ts';
import { MemoryStore, SqliteStore, type Account, type SavedRegard, type Store } from '../src/store.ts';
import { World } from '../src/world.ts';
import { capital, galaxy, line, middle, near, outpost, told } from './line.ts';

interface Deep {
  characters: Characters;
  accounts: Map<string, Account>;
  holdings: Map<string, string>;
  relics: Map<RelicPower, Relic>;
  tide: Tide;
  ships: Map<string, Ship>;
  setRelic(relic: Relic, at: string, carrier: string | null): void;
  completeClaim(ship: Ship, t: number): void;
  denFell(system: string, den: { site: number; by: string | null; inside: number }, t: number): void;
  denAt(system: string): number | null;
  densBy(system: string): string[];
}
const KIND: Record<CharacterId, BotKind> = { halloran: 'settler', quill: 'settler', ione: 'explorer', vesper: 'explorer', tamsin: 'conqueror', marrow: 'conqueror' };

/** Ada's three systems, and a character whose capital is next to the last of them, or as near as can be. She has been playing for a while. */
function with_(who: CharacterId, store: Store = new MemoryStore(), roll: () => number = () => 0.5) {
  const game = line(store, roll, false, false, false, null, {}, true);
  const { world, clock, ada, give } = game;
  const deep = world as unknown as Deep;
  const letters: Letter[] = [];
  const regards: Regard[] = [];
  world.onLetter = (to, letter) => to === ada && letters.push({ ...letter });
  world.onRegard = (to, regard) => to === ada && regards.push(regard);
  // Two of each kind: the second comes only after the first.
  while (!world.bots().some(({ character }) => character === who)) expect(world.addBot(KIND[who])).toEqual({ ok: true });
  const id = world.bots().find(({ character }) => character === who)!.id;
  for (const other of world.bots()) if (other.id !== id) world.remove(other.id);
  for (const ship of game.ships(id)) deep.ships.delete(ship.id);
  for (const [system, holder] of [...deep.holdings]) if (holder === id) deep.holdings.delete(system);
  const free = [...new Set([outpost, middle, capital].flatMap(near).flatMap((system) => [system, ...near(system)]))].filter((system) => !deep.holdings.has(system));
  const [home, other] = free;
  give(id, home!, other!);
  deep.accounts.get(id)!.capital = home!;
  clock.now += BOT_WAR_AFTER_MS;
  world.tick();
  /** Lets time go by, a few seconds at once. */
  const pass = (ms: number, step = 5000) => {
    for (const until = clock.now + ms; clock.now < until; ) {
      clock.now += step;
      world.tick();
    }
  };
  const feels = () => world.regardsFor(ada).find(({ from }) => from === id)!;
  const value = (to = 0) => {
    const { regards } = deep.characters as unknown as { regards: Map<string, SavedRegard> };
    const regard = regards.get(`${id}|${ada}`);
    if (regard) regard.value = to;
    else regards.set(`${id}|${ada}`, { player: id, pilot: ada, value: to, memories: [], grudge: null, amends: 0, pact: null });
  };
  const offend = (times = 1, deed: 'system' | 'paid' | 'broke' | 'relic' = 'system') => {
    for (let i = 0; i < times; i++) deep.characters.did(deed, ada, id, clock.now, other!);
  };
  return { ...game, deep, letters, regards, id, home: home!, other: other!, free, pass, feels, value, offend };
}

describe('the characters', () => {
  it('are the first the computer plays, and anyone can see who they are', () => {
    const { world } = line();
    for (const kind of ['settler', 'settler', 'settler', 'conqueror'] as const) expect(world.addBot(kind)).toEqual({ ok: true });
    expect(world.bots().map(({ character }) => character)).toEqual(['halloran', 'quill', null, 'tamsin']);
    const halloran = world.snapshot().players.find(({ character }) => character === 'halloran')!;
    expect(halloran).toMatchObject({ name: 'Halloran', bot: 'settler', color: CHARACTERS.halloran.color, livery: CHARACTERS.halloran.livery });
    // One who leaves can come back.
    world.remove(halloran.id);
    world.addBot('settler');
    expect(world.bots().at(-1)!.character).toBe('halloran');
  });

  it('change nothing in a galaxy without them, down to its dice', () => {
    let rolled = 0;
    const { world, clock } = line(new MemoryStore(), () => (rolled++, 0.5));
    world.addBot('settler');
    const halloran = world.bots()[0]!.id;
    const rolls = () => {
      const before = rolled;
      for (let i = 0; i < 2000; i++) {
        clock.now += 5000;
        world.tick();
      }
      return rolled - before;
    };
    rolls();
    const there = rolls();
    world.remove(halloran);
    rolls();
    expect(there - rolls()).toBeGreaterThan(1000);
  });

  it('become who they are called in a save from before, and keep what they have', () => {
    const store = new MemoryStore();
    const before = line(store);
    before.world.addBot('conqueror');
    before.world.addBot('settler');
    const [one, two] = before.world.bots().map(({ id }) => store.accounts.get(id)!);
    before.world.rest();
    store.saveAccount({ ...one!, name: 'Vesper', character: null });
    store.saveAccount({ ...two!, name: 'Sable', character: null });
    const again = new World(galaxy, store, () => before.clock.now + 1000, () => 0, 1, false, true, true, true);
    expect(again.bots()).toMatchObject([{ id: one!.id, kind: 'explorer', character: 'vesper' }, { id: two!.id, kind: 'settler', character: null }]);
    expect(again.sight(one!.id).ships).toHaveLength(before.ships(one!.id).length);
  });
});

describe('what they think of others', () => {
  it('goes by what is done to them, and whoever did it is told why', () => {
    const game = with_('ione');
    const { world, deep, ada, id, place, other, clock, regards, feels } = game;
    expect(feels()).toEqual({ from: id, feeling: 'neutral', why: null });
    deep.holdings.set(other, id);
    deep.completeClaim(deep.ships.get(place(ada, other))!, clock.now);
    expect(feels()).toEqual({ from: id, feeling: 'wary', why: `You took ${world.sight(id) && galaxy.systems.find((system) => system.id === other)!.name} from them.` });
    world.tick();
    expect(regards.at(-1)).toEqual(feels());
  });

  it('is worse for ships destroyed, but not for those who only defend what is theirs', () => {
    const { world, ada, id, place, middle: mine, deep } = { ...with_('tamsin'), middle };
    for (let i = 0; i < 6; i++) place(ada, mine, 'lance');
    place(id, mine);
    place(id, mine);
    expect(world.autofight(ada, mine)).toEqual({ ok: true });
    expect(deep.characters.value(id, ada)).toBe(10);
    expect(world.regardsFor(ada)[0]!.why).toBeNull();
  });

  it('is told apart between friends, whom they offer an alliance, and others', () => {
    const { world, ada, id, value, pass, letters, me } = with_('vesper', undefined, () => 0);
    pass(40 * 60_000);
    const before = letters.length;
    expect(letters.every(({ topic }) => topic !== 'alliance')).toBe(true);
    value(60);
    pass(EVENING_MS);
    const offer = letters.slice(before).find(({ topic }) => topic === 'alliance')!;
    expect(offer).toMatchObject({ from: id, name: 'Vesper', answer: null });
    expect(me(id).offers).toContain(ada);
    expect(world.answerLetter(ada, offer.id, 0)).toEqual({ ok: true });
    expect(me().allies).toEqual([id]);
    expect(world.lettersFor(ada).find((letter) => letter.id === offer.id)).toMatchObject({ answer: 0, read: true });
    expect(world.lettersFor(ada).find((letter) => letter.id === offer.id)!.reply).toBeTruthy();
    // There is no answering it twice.
    expect(world.answerLetter(ada, offer.id, 1)).toMatchObject({ ok: false });
  });

  it('leaves an offer that is turned down at that', () => {
    const { world, ada, id, value, pass, letters, me } = with_('halloran', undefined, () => 0);
    value(60);
    pass(60 * 60_000);
    const offer = letters.find(({ topic }) => topic === 'alliance')!;
    expect(world.answerLetter(ada, offer.id, 1)).toEqual({ ok: true });
    expect(me(id).offers).toEqual([]);
    expect(world.regardsFor(ada)[0]!.feeling).toBe('friend');
  });

  it('counts an offer that is taken up or turned down in the list as an answer to the letter', () => {
    for (const how of ['ally', 'unally'] as const) {
      const { world, ada, id, value, pass, letters } = with_('vesper', undefined, () => 0);
      value(60);
      pass(60 * 60_000);
      const offer = letters.find(({ topic }) => topic === 'alliance')!;
      expect(world[how](ada, id)).toEqual({ ok: true });
      expect(world.lettersFor(ada).find((letter) => letter.id === offer.id)).toMatchObject({ answer: how === 'ally' ? 0 : 1, read: true });
      expect(world.answerLetter(ada, offer.id, 0)).toMatchObject({ ok: false });
    }
  });

  it('has Marrow for an ally only until the next Tide, without hard feelings', () => {
    const { world, deep, ada, id, clock, me, pass, letters } = with_('marrow');
    world.ally(ada, id);
    world.ally(id, ada);
    expect(me().allies).toEqual([id]);
    deep.characters.tideOver(clock.now);
    world.tick();
    expect(me().allies).toEqual([]);
    expect(world.regardsFor(ada)[0]!.feeling).toBe('neutral');
    // It takes a while to be over everywhere.
    expect(world.snapshot().rifts).toHaveLength(1);
    pass(60_000);
    expect(letters.at(-1)).toMatchObject({ topic: 'lapsed', until: null });
  });
});

describe('a grudge', () => {
  it('is said first, can be made up for, and is over then', () => {
    const { world, deep, ada, id, clock, offend, pass, letters, credits, inside } = with_('quill');
    offend(2);
    deep.holdings.set(near(middle).find((system) => !deep.holdings.has(system))!, ada);
    expect(deep.characters.dueGrudge(id, clock.now)).toBeNull();
    pass(60_000);
    const threat = letters.at(-1)!;
    expect(threat).toMatchObject({ topic: 'attack', from: id, price: quietPrice(world.sight(ada).held.length, 0) });
    expect(deep.characters.dueGrudge(id, clock.now)).toBeNull();
    pass(GRUDGE_NOTICE_MS);
    expect(deep.characters.dueGrudge(id, clock.now)).toEqual({ pilot: ada, act: 'attack' });
    expect(world.regardsFor(ada)[0]!.feeling).toBe('grudge');

    inside.accounts.get(ada)!.credits = 10;
    expect(world.answerLetter(ada, threat.id, 0)).toMatchObject({ ok: false, code: 'too-poor' });
    inside.accounts.get(ada)!.credits = 2000;
    const had = [credits(), credits(id)];
    expect(world.answerLetter(ada, threat.id, 0)).toEqual({ ok: true });
    expect(credits()).toBeCloseTo(had[0]! - threat.price!, 0);
    expect(credits(id)).toBeCloseTo(had[1]! + threat.price!, 0);
    expect(deep.characters.dueGrudge(id, clock.now)).toBeNull();
    expect(deep.characters.value(id, ada)).toBe(AFTER_AMENDS);
  });

  it('is acted on once at the most, and runs out if it is not', () => {
    for (const how of ['acted', 'not'] as const) {
      const { world, deep, ada, id, clock, offend, pass, letters } = with_('tamsin');
      offend(2);
      deep.holdings.set(near(middle).find((system) => !deep.holdings.has(system))!, ada);
      pass(GRUDGE_NOTICE_MS + 60_000);
      expect(deep.characters.dueGrudge(id, clock.now)).toMatchObject({ pilot: ada });
      if (how === 'acted') {
        world.settledWith(id, ada);
        expect(letters.at(-1)!.reply).toBeTruthy();
      } else pass(GRUDGE_LASTS_MS);
      expect(deep.characters.dueGrudge(id, clock.now), how).toBeNull();
      expect(deep.characters.value(id, ada), how).toBeGreaterThanOrEqual(AFTER_GRUDGE);
      expect(world.regardsFor(ada)[0]!.feeling, how).toBe('wary');
    }
  });

  it('comes to nothing against somebody small or new, or who is not here to be told', () => {
    const small = with_('tamsin');
    small.offend(3);
    small.pass(60 * 60_000);
    expect(small.letters.some(({ topic }) => topic === 'attack')).toBe(false);
    expect(small.deep.characters.dueGrudge(small.id, small.clock.now)).toBeNull();

    const away = with_('tamsin');
    away.deep.holdings.set(near(middle).find((system) => !away.deep.holdings.has(system))!, away.ada);
    const bob = away.world.join(undefined, 'Bob').playerId;
    away.world.leave(away.ada);
    away.offend(3);
    away.pass(60 * 60_000);
    expect(away.letters).toEqual([]);
    expect(away.deep.characters.dueGrudge(away.id, away.clock.now)).toBeNull();
    expect(bob).toBeTruthy();
  });

  it('is for a relic if they have one that is not at home, and then not for anything else', () => {
    const { deep, world, ada, offend, pass, letters } = with_('tamsin');
    deep.holdings.set(near(middle).find((system) => !deep.holdings.has(system))!, ada);
    deep.setRelic(deep.relics.get('crown')!, outpost, null);
    offend(2);
    pass(60_000);
    expect(letters.at(-1)).toMatchObject({ topic: 'take', system: outpost });
    expect(letters.at(-1)!.text).toMatch(/the Crown/);
    expect(world.regardsFor(ada)).toHaveLength(1);
  });

  it('ends an alliance before it comes to anything', () => {
    const { deep, world, ada, id, me, offend, pass } = with_('quill');
    world.ally(id, ada);
    world.ally(ada, id);
    deep.holdings.set(near(middle).find((system) => !deep.holdings.has(system))!, ada);
    offend(2);
    pass(60_000);
    expect(me().allies).toEqual([]);
  });
});

describe('letters', () => {
  it('are never more than a few in an evening, however much happens, and never to somebody new', () => {
    const { world, deep, ada, id, clock, pass, letters, other } = with_('halloran');
    const sent = new Map<number, number>();
    world.onLetter = (_, letter) => void (sent.has(letter.id) || sent.set(letter.id, clock.now));
    for (let i = 0; i < 200; i++) {
      deep.characters.did((['helped', 'freighter', 'paid', 'broke'] as const)[i % 4]!, ada, id, clock.now, other);
      pass(3 * 60_000);
    }
    const times = [...sent.values()];
    expect(times.length).toBeGreaterThan(2);
    for (const at of times) expect(times.filter((when) => when > at - EVENING_MS && when <= at).length).toBeLessThanOrEqual(LETTERS_AN_EVENING);
    times.slice(1).forEach((at, i) => expect(at - times[i]!).toBeGreaterThanOrEqual(LETTER_GAP_MS));
    expect(letters).toEqual([]);

    const bob = world.join(undefined, 'Bob').playerId;
    deep.characters.did('system', bob, id, clock.now, other);
    pass(LETTERS_FROM_MS - 10_000);
    expect(world.lettersFor(bob)).toEqual([]);
  });

  it('keep the last of an evening for what happens, for a while', () => {
    const { deep, ada, id, clock, pass, letters, free, place, other } = with_('marrow', undefined, () => 0);
    for (const den of free.filter((system) => deep.denAt(system) !== null)) for (const system of near(den)) if (!deep.holdings.has(system)) deep.holdings.set(system, id);
    for (let i = 0; i < 4; i++) place(ada, capital);
    pass(10 * 60_000);
    const first = letters[0]!;
    expect(['den', 'cost']).toContain(first.topic);
    const since = () => letters.filter((letter) => letter.id > first.id);
    pass(KEPT_BACK_MS - 15 * 60_000);
    expect(since()).toEqual([]);
    deep.characters.did('helped', ada, id, clock.now, other);
    pass(60_000);
    expect(since()[0]!.topic).toBe('helped');
  });

  it('wait until nothing is going on', () => {
    const { deep, ada, id, clock, pass, letters, other, inside } = with_('halloran');
    deep.characters.did('helped', ada, id, clock.now, other);
    inside.accounts.get(ada)!.troubles.raid = { system: middle, from: outpost, target: '', left: 2, band: ['raider', 'raider'] as never, comesAt: clock.now + 3_600_000, until: clock.now + 7_200_000 };
    pass(5 * 60_000);
    expect(letters).toEqual([]);
    inside.accounts.get(ada)!.troubles.raid = null;
    pass(60_000);
    expect(letters).toHaveLength(1);
    expect(letters[0]).toMatchObject({ topic: 'helped', until: null });
  });

  it('can ask somebody to see to a den, and remember whether they did', () => {
    for (const how of ['kept', 'late', 'other'] as const) {
      const { world, deep, ada, id, clock, free, place, pass, letters, news } = with_('marrow', undefined, () => 0);
      const den = free.find((system) => deep.denAt(system) !== null);
      if (den === undefined) throw new Error('no den near Ada');
      // Marrow has something next to it, and Ada the ships to go.
      if (!deep.densBy([...deep.holdings].find(([, holder]) => holder === id)![0]).includes(den)) deep.holdings.set(near(den).find((system) => !deep.holdings.has(system))!, id);
      for (let i = 0; i < 4; i++) place(ada, capital);
      pass(10 * 60_000);
      const asks = letters.find(({ topic }) => topic === 'den')!;
      expect(asks.system).not.toBeNull();
      expect(world.answerLetter(ada, asks.id, 0)).toEqual({ ok: true });
      // They say where it is.
      expect(world.sight(ada).at(asks.system!).known.some(({ kind }) => kind === 'den')).toBe(true);
      const site = deep.denAt(asks.system!)!;
      if (how !== 'late') deep.denFell(asks.system!, { site, by: how === 'kept' ? ada : null, inside: 0 }, clock.now);
      pass(PROMISE_MS + 10_000);
      const after = world.lettersFor(ada).find((letter) => letter.id === asks.id)!;
      expect(after.promise).toBe({ kept: 'kept', late: 'failed', other: 'void' }[how]);
      expect(Math.sign(deep.characters.value(id, ada))).toBe({ kept: 1, late: -1, other: 0 }[how]);
      expect(told(news, ada, /has written back/)).toBe(how !== 'other');
    }
  });

  it('ask an ally, and nobody else, to come when the Tide is on its way to something of theirs', () => {
    for (const how of ['came', 'stayed away', 'no ally'] as const) {
      const { world, deep, ada, id, clock, other, pass, letters } = with_('vesper', undefined, () => 0);
      if (how !== 'no ally') {
        world.ally(id, ada);
        world.ally(ada, id);
      }
      const hour = 3_600_000;
      deep.tide = { ...deep.tide, n: 2, origin: other, tremorAt: clock.now, startAt: clock.now + 2 * hour, strikes: [{ system: other, gathersAt: clock.now + 2 * hour, landsAt: clock.now + 3 * hour, breakers: null, outcome: null }] } as Tide;
      pass(60 * 60_000);
      const asks = letters.find(({ topic }) => topic === 'tide');
      if (how === 'no ally') {
        expect(asks).toBeUndefined();
        continue;
      }
      expect(asks).toMatchObject({ system: other, until: clock.now + hour });
      expect(world.answerLetter(ada, asks!.id, 0)).toEqual({ ok: true });
      // Nothing is held against anybody before it is over.
      pass(PROMISE_MS + 60_000);
      expect(world.lettersFor(ada)[0]!.promise).toBe('open');
      deep.characters.settled('tide', other, how === 'came' ? [ada] : [], clock.now);
      pass(60_000);
      expect(world.lettersFor(ada)[0]!.promise).toBe(how === 'came' ? 'kept' : 'failed');
      expect(Math.sign(deep.characters.value(id, ada))).toBe(how === 'came' ? 1 : -1);
    }
  });

  it('warn a friend of somebody’s ships, and nobody else is told who is coming but by Tamsin', () => {
    const { world, ada, id, value, pass, letters, news } = with_('quill', undefined, () => 0);
    world.addBot('conqueror');
    const tamsin = world.bots().at(-1)!.id;
    pass(40 * 60_000);
    letters.length = 0;
    value(30);
    world.goesTo(tamsin, ada, outpost);
    expect(told(news, ada, /Tamsin says their ships are on their way/)).toBe(true);
    const plain = world.addBot('conqueror') && world.addBot('conqueror') && world.bots().at(-1)!.id;
    expect(world.bots().find((bot) => bot.id === plain)!.character).toBeNull();
    pass(60 * 60_000);
    letters.length = 0;
    world.goesTo(plain as string, ada, outpost);
    pass(60_000);
    const name = world.snapshot().players.find((player) => player.id === plain)!.name;
    expect(letters[0]).toMatchObject({ from: id, topic: 'warning', system: outpost, until: null });
    expect(letters[0]!.text).toContain(name);
  });

  it('have Ione read a relic of somebody else’s, and say what it says', () => {
    const { world, deep, ada, id, pass, letters } = with_('ione', undefined, () => 0);
    deep.setRelic(deep.relics.get('compass')!, middle, null);
    pass(10 * 60_000);
    const asks = letters.find(({ topic }) => topic === 'study')!;
    expect(asks.text).toMatch(/the Compass/);
    const knew = world.loreFor(ada)[0]?.parts.length ?? 0;
    expect(world.answerLetter(ada, asks.id, 0)).toEqual({ ok: true });
    expect(world.loreFor(ada)[0]!.parts.length).toBe(knew + 1);
    expect(world.loreFor(id)[0]!.parts.length).toBeGreaterThan(0);
    expect(world.lettersFor(ada).find((letter) => letter.id === asks.id)!.reply).toMatch(/“.+”/);
    expect(deep.characters.value(id, ada)).toBeGreaterThan(0);
  });

  it('and all there is of it come through a restart, in the middle of things', () => {
    const store = new SqliteStore(':memory:');
    const { world, deep, ada, id, clock, offend, pass } = with_('quill', store);
    offend(2);
    deep.holdings.set(near(middle).find((system) => !deep.holdings.has(system))!, ada);
    pass(60_000);
    const letters = world.lettersFor(ada);
    expect(letters).toHaveLength(1);
    world.rest();
    // The server is down for a night.
    const night = 9 * 3_600_000;
    clock.now += night;
    const again = new World(galaxy, store, () => clock.now, () => 0.5, 1, false, true, true, false);
    const inside = again as unknown as Deep;
    expect(again.regardsFor(ada)[0]!.feeling).toBe('grudge');
    expect(again.lettersFor(ada)).toEqual([{ ...letters[0]!, until: letters[0]!.until! + night }]);
    expect(inside.characters.dueGrudge(id, clock.now)).toBeNull();
    expect(inside.characters.dueGrudge(id, clock.now + GRUDGE_NOTICE_MS)).toMatchObject({ pilot: ada });
    // Whoever is gone for good is remembered by nobody.
    again.remove(ada);
    expect(store.load().letters).toEqual([]);
    expect(store.load().regards.filter(({ pilot }) => pilot === ada)).toEqual([]);
  });
});

describe('friends and foes', () => {
  /** Lets the game go on with its computer pilots thinking, until something is so. */
  const player = (game: ReturnType<typeof with_>, seed = 5) => {
    const rng = createRng(seed);
    const bots = new Bots(game.world, galaxy, () => rng.next());
    return (ms: number, done: () => boolean) => {
      for (const until = game.clock.now + ms; game.clock.now < until && !done(); ) {
        game.run(200);
        bots.tick(game.clock.now);
      }
      return done();
    };
  };

  it('come to the help of an ally, and go home again', () => {
    const game = with_('vesper');
    const { world, deep, ada, id, home, place, clock, ships } = game;
    world.ally(ada, id);
    world.ally(id, ada);
    for (let i = 0; i < 4; i++) place(id, home);
    expect(world.sight(id).calls).toEqual([]);
    const raid = { system: middle, from: outpost, target: 'mine', left: 2, band: ['raider', 'raider'], comesAt: clock.now + 3_600_000, until: clock.now + 7_200_000 };
    deep.accounts.get(ada)!.troubles.raid = raid as never;
    expect(world.sight(id).calls).toEqual([{ system: middle, whose: ada, tide: null }]);
    const play = player(game);
    expect(play(10 * 60_000, () => ships(id).some((ship) => !ship.journey && ship.at === middle))).toBe(true);
    deep.accounts.get(ada)!.troubles.raid = null;
    expect(play(15 * 60_000, () => ships(id).every((ship) => ship.at === home && !ship.journey))).toBe(true);
  }, 60_000);

  it('have Marrow send raiders instead of ships, paid for like anybody’s', () => {
    const game = with_('marrow', undefined, () => 0.5);
    const { deep, ada, id, home, place, clock, offend, pass, free, give, inside } = game;
    // Something worth breaking into next to a den, and not guarded.
    const den = [...free].find((system) => deep.denAt(system) !== null && system !== home && !deep.holdings.has(system))!;
    const beside = near(den).find((system) => !deep.holdings.has(system))!;
    give(ada, beside);
    inside.changeWorks(beside, { works: [{ body: 0, kind: 'mine', level: 2, doneAt: null, hurt: false, mendsAt: null }] }, clock.now);
    deep.accounts.get(id)!.credits = 5000;
    for (let i = 0; i < 3; i++) place(id, home);
    offend(2);
    pass(GRUDGE_NOTICE_MS + 60_000);
    expect(deep.characters.dueGrudge(id, clock.now)).toEqual({ pilot: ada, act: 'raiders' });
    const raid = () => deep.accounts.get(ada)!.troubles.raid;
    const play = player(game);
    expect(play(40 * 60_000, () => raid() !== null)).toBe(true);
    expect(raid()).toMatchObject({ paid: id });
    expect(deep.characters.dueGrudge(id, clock.now)).toBeNull();
  }, 60_000);

  it('do not take up an alliance with somebody they are wary of, and say so', () => {
    const game = with_('ione');
    const { world, ada, id, value, me, news } = game;
    value(-30);
    world.ally(ada, id);
    player(game)(30_000, () => false);
    expect(me().allies).toEqual([]);
    expect(me().offers).toEqual([]);
    expect(told(news, ada, /Ione has turned down/)).toBe(true);
    value(0);
    world.ally(ada, id);
    player(game)(30_000, () => false);
    expect(me().allies).toEqual([id]);
    // Those who live by taking want to be won over first.
    const other = with_('tamsin');
    other.world.ally(other.ada, other.id);
    player(other)(30_000, () => false);
    expect(other.me().allies).toEqual([]);
    other.value(20);
    player(other)(30_000, () => false);
    expect(other.me().allies).toEqual([other.id]);
  });

  it('go on with what they were about after a restart', () => {
    const store = new SqliteStore(':memory:');
    const game = with_('vesper', store);
    const { world, deep, ada, id, home, place, clock } = game;
    world.ally(ada, id);
    world.ally(id, ada);
    for (let i = 0; i < 4; i++) place(id, home);
    deep.accounts.get(ada)!.troubles.raid = { system: middle, from: outpost, target: 'mine', left: 2, band: ['raider', 'raider'], comesAt: clock.now + 3_600_000, until: clock.now + 7_200_000 } as never;
    const play = player(game);
    const mind = () => world.mindOf(id) as { venture: { to: string; kind: string } | null } | null;
    expect(play(5 * 60_000, () => mind()?.venture?.kind === 'aid')).toBe(true);
    world.rest();
    const again = new World(galaxy, store, () => clock.now + 3_600_000, () => 0.5, 1, false, true, true, false);
    expect(again.downFor).toBe(3_600_000);
    expect(again.mindOf(id)).toMatchObject({ venture: { to: middle, kind: 'aid' } });
  }, 30_000);
});

describe('going after relics', () => {
  it('is for those who are strong enough, once the galaxy is a while old, and they bring it home', () => {
    const rng = createRng(5);
    const { world, deep, ada, id, clock, free, home, give, place, quiet, run } = with_('tamsin', undefined, () => rng.next());
    const bots = new Bots(world, galaxy, () => rng.next());
    const play = (ms: number, done: () => boolean) => {
      for (const until = clock.now + ms; clock.now < until && !done(); ) {
        run(200);
        bots.tick(clock.now);
      }
    };
    const places = free.filter((system) => system !== home && !deep.holdings.has(system));
    give(id, ...places.slice(0, 4));
    for (let i = 0; i < RELIC_HUNT_SHIPS + 8; i++) place(id, home, i % 2 ? 'lance' : 'bulwark');
    const target = places[5]!;
    for (const relic of deep.relics.values()) if (relic.id !== 'anvil') deep.relics.delete(relic.id);
    deep.setRelic(deep.relics.get('anvil')!, target, null);
    quiet(target);
    deep.accounts.get(id)!.capital = home;
    expect(world.sight(id).hunting).toBe(false);
    deep.accounts.get(ada)!.createdAt = clock.now - RELIC_HUNT_FROM_MS;
    expect(world.sight(id).hunting).toBe(true);
    const relic = () => deep.relics.get('anvil')!;
    play(60 * 60_000, () => relic().carrier === null && relic().at === home);
    expect(relic()).toMatchObject({ at: home, carrier: null });
    expect(world.snapshot().chronicle.some(({ text }) => /Tamsin carried The Anvil off/.test(text))).toBe(true);
  }, 90_000);

  it('never takes one from a person but over a grudge', () => {
    const { world, deep, ada, id, clock, offend, pass } = with_('marrow');
    const rng = createRng(9);
    const bots = new Bots(world, galaxy, () => rng.next()) as unknown as { prey(sight: unknown, mind: unknown, good: () => boolean, score?: { pilot: string; at?: string }): { system: string } | null };
    deep.holdings.set(near(middle).find((system) => !deep.holdings.has(system))!, ada);
    deep.setRelic(deep.relics.get('crown')!, outpost, null);
    const mind = { shunned: new Map() };
    for (let i = 0; i < 40; i++) expect(bots.prey(world.sight(id), mind, () => true)?.system).not.toBe(outpost);
    offend(2);
    pass(GRUDGE_NOTICE_MS + 60_000);
    expect(deep.characters.dueGrudge(id, clock.now)).toEqual({ pilot: ada, act: 'take' });
    expect(bots.prey(world.sight(id), mind, () => true, { pilot: ada, at: outpost })?.system).toBe(outpost);
  });
});
