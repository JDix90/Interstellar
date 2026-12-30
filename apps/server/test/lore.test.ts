import { describe, expect, it } from 'vitest';
import {
  CROSSING_MS, ECHO, LORE_RENOWN, LORE_TRIM, NAMES, RELICS, RELIC_AWAKE_MS, RELIC_REST_MS, STUDY_MS, markPost, relicPost, stanceAt,
  type Lore, type Relic, type RelicPower,
} from '@galaxy/shared';
import { MemoryStore, SqliteStore, type Store } from '../src/store.ts';
import { World } from '../src/world.ts';
import { capital, galaxy, line, middle, outpost, told } from './line.ts';

const systemOf = (id: string) => galaxy.systems.find((system) => system.id === id)!;
interface Deep {
  relics: Map<RelicPower, Relic>;
  lore: Map<string, number[]>;
  setRelic(relic: Relic, at: string, carrier: string | null): void;
  overhear(player: string, source: 'world' | 'signal' | 'people'): void;
  setTrust(player: string, system: string, trust: number, t: number): void;
}

/** Ada's line of three systems, with a relic brought to the middle one, where she has a ship. */
function withRelic(power: RelicPower, store: Store = new MemoryStore(), roll: () => number = () => 0, tides = false) {
  const game = line(store, roll, false, false, tides, null, {}, true);
  const deep = game.world as unknown as Deep;
  const lore: { to: string; lore: Lore }[] = [];
  game.world.onLore = (to, now) => lore.push({ to, lore: now });
  deep.setRelic(deep.relics.get(power)!, middle, null);
  game.quiet(middle);
  game.run(200);
  const relic = () => game.world.snapshot().relics.find(({ id }) => id === power)!;
  const known = (player: string) => game.world.loreFor(player).find((one) => one.relic === power)?.parts ?? [];
  const learn = (player: string, parts = [0, 1, 2, 3, 4]) => deep.lore.set(`${player}|${power}`, parts);
  const spot = (part: number) => markPost(power, relicPost(galaxy.seed, systemOf(middle)), part)!;
  return { ...game, deep, lore, relic, known, learn, spot };
}

describe('the story of a relic', () => {
  it('begins for whoever has a ship where it rests, and goes on where it is written, for those who stay beside it', () => {
    const { world, ada, place, run, until, known, spot, lore, news } = withRelic('compass');
    expect(known(ada)).toEqual([]);
    const ship = place(ada, middle);
    world.view(ada, middle);
    run(400);
    expect(known(ada)).toEqual([0]);
    const first = spot(1);
    expect(world.steer(ada, middle, first.x, first.y, [ship])).toEqual({ ok: true });
    until(() => lore.at(-1)?.lore.reading?.part === 1, 120_000);
    // Leaving too soon is no good, and it has to be begun again.
    world.steer(ada, middle, 0, 0, [ship]);
    run(STUDY_MS);
    expect(known(ada)).toEqual([0]);
    expect(lore.at(-1)!.lore.reading).toBeNull();
    world.steer(ada, middle, first.x, first.y, [ship]);
    until(() => known(ada).includes(1), 120_000);
    // It is shown to whoever reads it, and needs no news as well.
    expect(told(news, ada, /Compass/)).toBe(false);
    // What is in the middle of it is for those who know the rest.
    const names = spot(NAMES);
    world.steer(ada, middle, names.x, names.y, [ship]);
    run(60_000);
    expect(known(ada)).toEqual([0, 1]);
  });

  it('ends with the names of those who had it, and with Renown, once', () => {
    const { world, ada, place, run, until, known, learn, spot, me, news, relic } = withRelic('crown');
    learn(ada, [0, 1, 2, ECHO]);
    const ship = place(ada, middle);
    world.view(ada, middle);
    run(300);
    const names = spot(NAMES);
    world.steer(ada, middle, names.x, names.y, [ship]);
    until(() => known(ada).length === 5, 120_000);
    expect(me().renown).toBe(LORE_RENOWN);
    expect(told(news, ada, /You know the whole story of the Crown/)).toBe(true);
    expect(relic().keepers.at(-1)).toMatchObject({ name: 'Ada', until: null });
    run(STUDY_MS * 3);
    expect(me().renown).toBe(LORE_RENOWN);
    expect(me().trims ?? []).not.toContain(LORE_TRIM);
  });

  it('gives a trim to whoever knows all five', () => {
    const { world, ada, place, run, until, deep, learn, spot, me, news } = withRelic('anchor');
    for (const { power } of RELICS) if (power !== 'anchor') deep.lore.set(`${ada}|${power}`, [0, 1, 2, 3, 4]);
    learn(ada, [0, 1, 2, ECHO]);
    const ship = place(ada, middle);
    world.view(ada, middle);
    run(300);
    world.steer(ada, middle, spot(NAMES).x, spot(NAMES).y, [ship]);
    until(() => me().renown > 0, 120_000);
    expect(me().trims).toContain(LORE_TRIM);
    expect(told(news, ada, /That is all five/)).toBe(true);
  });

  it('can be read by allies of whoever holds the system, and by nobody else', () => {
    const { world, ada, run, rival, known, spot } = withRelic('compass');
    const { bob, sent } = rival(middle, 'runner');
    world.view(bob, middle);
    run(300);
    expect(known(bob)).toEqual([0]);
    world.steer(bob, middle, spot(1).x, spot(1).y, sent);
    run(90_000);
    // It was there for long enough, but Ada holds the place and is no friend of theirs.
    expect(known(bob)).toEqual([0]);
    world.ally(bob, ada);
    world.ally(ada, bob);
    run(STUDY_MS + 500);
    expect(known(bob)).toEqual([0, 1]);
  });

  it('has a part that is told elsewhere: on a world, at a signal or by a people, sooner to those who have seen it', () => {
    let luck = 0;
    const { deep, ada, known, learn, news, run } = withRelic('compass', undefined, () => luck);
    luck = 0.4;
    deep.overhear(ada, 'signal');
    expect(known(ada)).toEqual([]);
    learn(ada, [0]);
    deep.overhear(ada, 'world');
    deep.overhear(ada, 'people');
    expect(known(ada)).toEqual([0]);
    deep.overhear(ada, 'signal');
    expect(known(ada)).toEqual([0, ECHO]);
    run(200);
    expect(told(news, ada, /You have heard something of the Compass, which rests at /)).toBe(true);
  });

  it('is told by a people who trust a pilot, and forgotten with the pilot', () => {
    const { world, deep, ada, inside, place, run } = withRelic('crown');
    inside.accounts.get(ada)!.credits = 5000;
    // The first people met who take a gift are friends after it, and this is what they talk of.
    const free = galaxy.systems.map(({ id }) => id).find((id) => !inside.holdings.has(id) && place(ada, id) && world.gift(ada, id).ok)!;
    expect(stanceAt(world.trustIn(ada).find(({ system }) => system === free)!.trust)).not.toBe('enemy');
    expect(world.loreFor(ada)).toEqual([{ relic: 'crown', parts: [ECHO], reading: null }]);
    run(100);
    world.remove(ada);
    expect(deep.lore.size).toBe(0);
  });
});

describe('those who have had a relic', () => {
  it('are remembered with how they lost it, through a restart too', () => {
    const store = new SqliteStore(':memory:');
    const { world, deep, inside, ada, clock, run, relic, rival } = withRelic('anvil', store);
    const { bob } = rival(capital);
    expect(relic().keepers).toMatchObject([{ name: 'Ada', until: null }]);
    inside.holdings.set(middle, bob);
    run(200);
    expect(relic().keepers).toMatchObject([{ name: 'Ada', end: 'Bob took it' }, { name: 'Bob', until: null }]);
    const again = new World(galaxy, store, () => clock.now, () => 0, 1, false, true, true);
    again.tick();
    const after = again.snapshot().relics.find(({ id }) => id === 'anvil')!;
    expect(after.keepers.map(({ name }) => name)).toEqual(['Ada', 'Bob']);
    // Taking it aboard and setting it down at another place of theirs is not losing it.
    inside.holdings.set(middle, ada);
    run(200);
    const ship = [...inside.ships.values()].find((one) => one.owner === ada)!;
    deep.setRelic(deep.relics.get('anvil')!, middle, ship.id);
    run(200);
    deep.setRelic(deep.relics.get('anvil')!, outpost, null);
    run(200);
    expect(relic().keepers.map(({ name }) => name)).toEqual(['Ada', 'Bob', 'Ada']);
    expect(world.snapshot().relics).toHaveLength(5);
  });
});

describe('two relics in one place', () => {
  it('there is room for one: a second is not set down there, and one that falls there comes to rest nearby', () => {
    const { world, deep, inside, ada, place } = withRelic('anvil');
    const ship = place(ada, middle);
    deep.setRelic(deep.relics.get('crown')!, middle, ship);
    expect(world.moveRelic(ada, ship, 'unload')).toMatchObject({ ok: false, message: 'The Anvil rests here already. There is room for one.' });
    inside.destroy(inside.ships.get(ship)!);
    // At another of hers, since she holds the place it fell at.
    expect([capital, outpost]).toContain(deep.relics.get('crown')!.at);
  });

  it('the Lantern at a capital does not count what is made there twice', () => {
    const { deep, run, me } = withRelic('lantern');
    deep.setRelic(deep.relics.get('lantern')!, capital, null);
    run(400);
    // What is made where it rested has to be carried again, and nothing else has changed.
    const { ore, food } = me().output;
    deep.setRelic(deep.relics.get('lantern')!, galaxy.systems.at(-1)!.id, null);
    run(400);
    expect([ore, food]).toEqual([me().output.ore, me().output.food]);
  });
});

describe('waking a relic', () => {
  it('takes wielding it and knowing its whole story, and then it rests', () => {
    const { world, ada, learn, relic, run, rival, inside } = withRelic('lantern');
    const { bob } = rival(capital);
    expect(world.wake(ada, 'lantern')).toMatchObject({ ok: false, message: 'Learn the whole story of the Lantern first.' });
    learn(ada);
    learn(bob);
    expect(world.wake(bob, 'lantern')).toMatchObject({ ok: false, message: 'Only whoever wields the Lantern can wake it.' });
    expect(world.wake(ada, 'lantern')).toEqual({ ok: true });
    expect(relic().awake).toMatchObject({ by: ada });
    expect(world.wake(ada, 'lantern')).toMatchObject({ ok: false });
    run(RELIC_AWAKE_MS + 200);
    expect(relic().awake).toBeNull();
    // It rests for whoever has it next, too.
    inside.holdings.set(middle, bob);
    run(200);
    expect(world.wake(bob, 'lantern')).toMatchObject({ ok: false, message: 'It is still resting.' });
    expect(relic().restsUntil).toBeGreaterThan(RELIC_REST_MS);
  });

  it('goes back to sleep if whoever woke it loses it', () => {
    const { world, ada, learn, relic, run, rival, inside } = withRelic('compass');
    const { bob } = rival(capital);
    learn(ada);
    world.wake(ada, 'compass');
    inside.holdings.set(middle, bob);
    run(200);
    expect(relic().awake).toBeNull();
  });

  it('the Compass: the next ships sent far are there in a moment, all of them, and only once', () => {
    const { world, ada, guard, learn, relic, run, place, ships, clock } = withRelic('compass');
    learn(ada);
    const other = place(ada, outpost);
    const far = galaxy.systems.map(({ id }) => id).filter((id) => ![capital, middle, outpost].includes(id)).at(-1)!;
    world.wake(ada, 'compass');
    expect(world.move(ada, [guard, other], far)).toEqual({ ok: true });
    for (const ship of ships(ada).filter(({ id }) => id === guard || id === other)) {
      expect(ship.journey!.stops).toHaveLength(2);
      expect(ship.journey!.stops[1]).toMatchObject({ id: far, at: clock.now + CROSSING_MS });
    }
    expect(relic().awake).toBeNull();
    run(CROSSING_MS + 300);
    expect(ships(ada).filter(({ id }) => id === guard || id === other).every(({ at, journey }) => at === far && journey === null)).toBe(true);
    // The way back is as long as it ever was.
    world.move(ada, [guard], capital);
    expect(ships(ada).find(({ id }) => id === guard)!.journey!.stops.at(-1)!.at - clock.now).toBeGreaterThan(CROSSING_MS * 2);
  });

  it('the Anvil: every ship being built is finished at once, in every yard', () => {
    const { world, inside, ada, learn, relic, ships, run } = withRelic('anvil');
    learn(ada);
    expect(world.wake(ada, 'anvil')).toMatchObject({ ok: false });
    expect(relic().restsUntil).toBe(0);
    Object.assign(inside.accounts.get(ada)!, { credits: 5000 });
    for (let i = 0; i < 3; i++) expect(world.build(ada, capital, 'cutter')).toEqual({ ok: true });
    const before = ships(ada).length;
    expect(world.wake(ada, 'anvil')).toEqual({ ok: true });
    run(200);
    expect(ships(ada)).toHaveLength(before + 3);
  });

  it('the Crown: the next people who are asked join for nothing, and never refuse', () => {
    const { world, inside, deep, ada, clock, learn, relic, place, quiet, news } = withRelic('crown');
    learn(ada);
    const free = galaxy.systems.map(({ id }) => id).find((id) => !inside.holdings.has(id) && world.trustIn(ada).every(({ system }) => system !== id))!;
    deep.setTrust(ada, free, 20, clock.now);
    place(ada, free);
    quiet(free);
    inside.accounts.get(ada)!.credits = 3;
    expect(world.invite(ada, free)).toMatchObject({ ok: false, code: 'too-poor' });
    world.wake(ada, 'crown');
    expect(world.invite(ada, free)).toEqual({ ok: true });
    expect(inside.holdings.get(free)).toBe(ada);
    expect(relic().awake).toBeNull();
    expect(told(news, ada, /without a shot fired/)).toBe(true);
  });

  it('the Anchor: the next Tide passes by the system that was chosen', () => {
    const { world, ada, learn, relic, until, clock, rival } = withRelic('anchor', undefined, () => 0, true);
    learn(ada);
    const { bob } = rival(capital);
    expect(world.wake(ada, 'anchor')).toMatchObject({ ok: false, code: 'not-yours' });
    expect(world.wake(ada, 'anchor', galaxy.systems.at(-1)!.id)).toMatchObject({ ok: false, code: 'not-yours' });
    until(() => world.snapshot().tide.strikes.some(({ system }) => [capital, outpost].includes(system)), 3_600_000 * 3);
    const { strikes, n } = world.snapshot().tide;
    const at = strikes.find(({ system }) => [capital, outpost].includes(system))!.system;
    expect(world.wake(ada, 'anchor', at)).toEqual({ ok: true });
    expect(relic().awake).toMatchObject({ at, tide: n, until: null });
    until(() => world.snapshot().tide.n > n || world.snapshot().tide.strikes.find(({ system }) => system === at)?.outcome != null, 3_600_000);
    expect(world.snapshot().holdings.find(({ system }) => system === at)?.owner).toBe(ada);
    until(() => world.snapshot().tide.n > n, 3_600_000);
    expect(relic().awake).toBeNull();
    expect(bob).toBeTruthy();
    expect(clock.now).toBeGreaterThan(0);
  });
});
