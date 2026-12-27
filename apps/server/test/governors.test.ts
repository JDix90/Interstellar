import { describe, expect, it } from 'vitest';
import {
  APPOINT_COST, BATTERY, DILEMMA_MS, DILEMMAS, FIELD_STEP_MS, GUARD_MS, LAST_WARNING_MS, LOYALTY, MARSHAL_TIME, MEND_MS, MENDER_TIME, RANSOM, REWARD_LOYALTY, SPARE, START_LOYALTY,
  candidatesAt, courtTurn, joinPrice, moodAfter, populationOf, workMs, type DilemmaKind, type Governor, type GovernorStrength, type Role, type Tide, type Works,
} from '@galaxy/shared';
import { SqliteStore, type Store } from '../src/store.ts';
import { World } from '../src/world.ts';
import { capital, detail, galaxy, line, middle, mineAt, outpost, told } from './line.ts';

/** Ada's line of three systems, with a governor of the strength given at the far end, or wherever is asked. */
function governed(strength: GovernorStrength = 'envoy', { at = outpost, store, roll }: { at?: string; store?: Store; roll?: () => number } = {}) {
  const game = line(store, roll);
  const { world, inside, clock, ada } = game;
  const deep = world as unknown as { governors: Map<string, Governor>; connections: Map<string, number>; works: Map<string, Works>; holdings: Map<string, string>; defences: Map<string, number[]>; sway(g: Governor, by: number, t: number): void; completeClaim(ship: unknown, t: number): void; free(system: string, t: number): void; goDark(system: string, t: number): void; tide: Tide };
  const main = (system: string) => detail(system).bodies.findIndex((b) => b.main);
  const city = (system: string) => inside.changeWorks(system, { works: [...(deep.works.get(system)?.works ?? []).filter((w) => w.kind !== 'city'), { body: main(system), kind: 'city', level: 2, doneAt: null, hurt: false, mendsAt: null }] }, clock.now);
  city(capital);
  city(outpost);
  const rich = (credits = 3000) => {
    const account = inside.accounts.get(ada)!;
    Object.assign(account, { credits, stock: { ore: 900, fuel: 900, food: 900 }, asOf: clock.now });
    inside.reprice(ada, clock.now);
  };
  rich();
  const id = 'g_1';
  deep.governors.set(id, { id, name: 'Ilse Varga', owner: ada, at, strength, creed: 'people', loyalty: START_LOYALTY, captor: null, dilemma: null, leavesAt: null });
  const governor = (which = id): Governor | undefined => world.snapshot().governors.find((g) => g.id === which);
  const ask = (kind: DilemmaKind) => world.ask(deep.governors.get(id)!, kind, clock.now);
  const works = (system: string) => deep.works.get(system)!;
  /** Has a player take a system from whoever holds it. */
  const take = (player: string, system: string) => {
    const ship = inside.ships.get(game.place(player, system))!;
    deep.completeClaim(ship, clock.now);
    world.tick();
  };
  return { ...game, deep, rich, id, governor, ask, works, city, take, main };
}

describe('appointing governors', () => {
  it('takes three systems for each, a city, someone on offer and a fee', () => {
    const { world, ada, deep, clock, credits, governor, rich } = governed();
    const offer = (at: string) => candidatesAt(galaxy.seed, ada, at, courtTurn(clock.now, 1))[0]!.name;
    expect(world.appoint(ada, capital, offer(capital))).toMatchObject({ ok: false, code: 'no-governor' });
    deep.governors.clear();
    expect(world.appoint(ada, middle, offer(middle))).toMatchObject({ code: 'no-work' });
    expect(world.appoint(ada, 'nowhere', 'x')).toMatchObject({ code: 'not-yours' });
    expect(world.appoint(ada, outpost, 'Nobody Known')).toMatchObject({ code: 'no-governor' });
    rich(50);
    expect(world.appoint(ada, outpost, offer(outpost))).toMatchObject({ code: 'too-poor' });
    rich(500);
    expect(world.appoint(ada, outpost, offer(outpost))).toEqual({ ok: true });
    expect(credits()).toBeCloseTo(500 - APPOINT_COST, 0);
    const { id } = world.snapshot().governors[0]!;
    expect(governor(id)).toMatchObject({ at: outpost, loyalty: START_LOYALTY, owner: ada });
    expect(world.appoint(ada, outpost, offer(outpost))).toMatchObject({ code: 'no-governor' });
    expect(world.post(ada, id, capital)).toEqual({ ok: true });
    expect(governor(id)!.at).toBe(capital);
    expect(world.post(ada, id, middle)).toMatchObject({ code: 'no-work' });
  });

  it('is undone by dismissing them, and they are more loyal for a reward', () => {
    const { world, ada, governor, id, rival } = governed();
    const { bob } = rival(capital);
    expect(world.govern(bob, id, 'dismiss')).toMatchObject({ code: 'no-governor' });
    expect(world.govern(ada, id, 'release')).toMatchObject({ code: 'no-governor' });
    expect(world.govern(ada, id, 'reward')).toEqual({ ok: true });
    expect(governor()!.loyalty).toBe(START_LOYALTY + REWARD_LOYALTY);
    expect(world.govern(ada, id, 'dismiss')).toEqual({ ok: true });
    expect(governor()).toBeUndefined();
  });
});

describe('strengths', () => {
  it('halve the time to build, and only where they are', () => {
    const { world, ada, works, clock, main } = governed('builder');
    for (const at of [outpost, capital]) expect(world.raise(ada, at, main(at), 'city')).toEqual({ ok: true });
    const left = (at: string) => works(at).works.find((w) => w.doneAt !== null)!.doneAt! - clock.now;
    expect(left(outpost)).toBeCloseTo(workMs(3, 'city') / 2);
    expect(left(capital)).toBeCloseTo(workMs(3, 'city'));
  });

  it('bring wardens back sooner, and mend batteries', () => {
    const { inside, deep, works, clock, run } = governed('marshal');
    inside.changeWorks(outpost, { guards: 0, returnsAt: null as unknown as undefined }, clock.now);
    expect(works(outpost).returnsAt! - clock.now).toBeCloseTo(GUARD_MS * MARSHAL_TIME);
    inside.setDefence(outpost, [10, BATTERY.hull]);
    run(FIELD_STEP_MS);
    expect(deep.defences.get(outpost)).toEqual([BATTERY.hull, BATTERY.hull]);
  });

  it('halve what allied peoples ask, wherever they are', () => {
    const { world, inside, ada, credits, quiet, rich, id } = governed('envoy');
    const target = galaxy.systems.find((s) => !inside.holdings.has(s.id) && populationOf(s).wardens > 0)!;
    quiet(target.id);
    (world as unknown as { setTrust(p: string, s: string, n: number, t: number): void }).setTrust(ada, target.id, 100, 0);
    inside.changed({ id: 's_envoy', owner: ada, at: target.id, journey: null, claim: null, order: { kind: 'guard' }, fit: 'cutter' });
    rich(3000);
    expect(world.invite(ada, target.id)).toEqual({ ok: true });
    expect(credits()).toBeCloseTo(3000 - Math.ceil(joinPrice(populationOf(target), false) / 2), -1);
    expect(id).toBe('g_1');
  });

  it('mend what is damaged sooner', () => {
    const { world, ada, works, clock, ask, id } = governed('mender');
    ask('strike');
    expect(world.answer(ada, id, 1)).toEqual({ ok: true });
    const mine = works(outpost).works.find((w) => w.kind === 'mine')!;
    expect(mine.hurt).toBe(true);
    expect(mine.mendsAt! - clock.now).toBeCloseTo(MEND_MS * MENDER_TIME);
  });

  it('keep raiders off a freighter', () => {
    const { raids, run, freighter, inside, ada } = governed('pathfinder');
    raids();
    run(120_000);
    expect(freighter().raid).toBeNull();
    expect(inside.accounts.get(ada)!.raidDue).toBe(0);
  });
});

describe('dilemmas', () => {
  it('come every few minutes, one at a time, only to a pilot who is here', () => {
    const { world, governor, run, ada, deep, inside } = governed('envoy', { roll: () => 0.5 });
    inside.accounts.get(ada)!.raidDue = Infinity;
    deep.connections.set(ada, 1);
    expect(governor()!.dilemma).toBeNull();
    run(4 * 60_000 + 1000);
    const { kind, until } = governor()!.dilemma!;
    expect(DILEMMAS[kind]).toBeDefined();
    run(DILEMMA_MS);
    expect(until).toBeGreaterThan(0);
    expect(governor()!.dilemma).toBeNull();
    expect(governor()!.loyalty).toBe(START_LOYALTY + LOYALTY.ignored);
    deep.connections.delete(ada);
    run(10 * 60_000);
    expect(governor()!.dilemma).toBeNull();
    expect(governor()!.loyalty).toBe(START_LOYALTY + LOYALTY.ignored);
    void world;
  });

  it('cost and bring what they say, and please by creed', () => {
    for (const kind of Object.keys(DILEMMAS) as DilemmaKind[]) {
      for (const which of [0, 1] as const) {
        const { world, ada, governor, ask, id, me, clock, rich, ships, deep } = governed('envoy', { roll: () => 0.9 });
        const choice = DILEMMAS[kind].choices[which];
        rich(1000);
        ask(kind);
        const before = { ...me(), fleet: ships(ada).length };
        expect(world.answer(ada, id, which)).toEqual({ ok: true });
        const after = me();
        expect(after.credits - before.credits).toBeCloseTo((choice.brings?.credits ?? 0) - (choice.costs?.credits ?? 0));
        const won = choice.upshot === 'wager' ? 100 : 0;
        expect(after.stock.ore).toBeCloseTo(Math.min(1000, before.stock.ore - (choice.costs?.ore ?? 0) + won));
        expect(after.stock.food).toBeCloseTo(Math.min(1000, before.stock.food - (choice.costs?.food ?? 0) + (choice.brings?.food ?? 0)));
        expect(governor()).toMatchObject({ dilemma: null, loyalty: START_LOYALTY + moodAfter(choice, 'people') });
        if (choice.upshot === 'cutter') expect(ships(ada).length).toBe(before.fleet + 1);
        if (choice.upshot === 'battery') expect(deep.defences.get(outpost)).toEqual([BATTERY.hull]);
        expect(world.answer(ada, id, which)).toMatchObject({ code: 'no-governor' });
        expect(clock.now).toBeGreaterThan(0);
      }
    }
  });

  it('cannot be answered with what a pilot does not have, and wait meanwhile', () => {
    const { world, ada, ask, id, governor, rich } = governed();
    rich(10);
    ask('strike');
    expect(world.answer(ada, id, 0)).toMatchObject({ code: 'too-poor' });
    expect(governor()!.dilemma).not.toBeNull();
  });
});

describe('losing a governor', () => {
  it('has the captor hold them, until ransomed', () => {
    const { world, ada, rival, governor, id, take, news, credits, rich } = governed();
    const { bob } = rival(middle);
    take(bob, outpost);
    expect(governor()).toMatchObject({ at: null, captor: bob, owner: ada });
    expect(told(news, ada, /holds Ilse Varga/) && told(news, bob, /You have captured Ilse Varga/)).toBe(true);
    expect(world.post(ada, id, capital)).toMatchObject({ code: 'no-governor' });
    expect(world.govern(bob, id, 'turn')).toMatchObject({ code: 'no-governor' });
    rich(1000);
    const his = credits(bob);
    expect(world.govern(ada, id, 'ransom')).toEqual({ ok: true });
    expect(credits()).toBeCloseTo(1000 - RANSOM, 0);
    expect(credits(bob) - his).toBeCloseTo(RANSOM, 0);
    expect(governor()).toMatchObject({ captor: null, loyalty: START_LOYALTY + LOYALTY.ransomed });
    expect(world.post(ada, id, capital)).toEqual({ ok: true });
  });

  it('or lets them go, or wins them over if they were wavering', () => {
    const { world, ada, rival, governor, id, take, deep, give } = governed();
    const { bob } = rival(middle);
    take(bob, outpost);
    deep.governors.get(id)!.loyalty = 20;
    expect(world.govern(bob, id, 'turn')).toMatchObject({ ok: false });
    give(bob, ...galaxy.systems.filter((s) => ![capital, middle, outpost].includes(s.id)).slice(0, 3).map((s) => s.id));
    expect(world.govern(bob, id, 'turn')).toEqual({ ok: true });
    expect(governor()).toMatchObject({ owner: bob, captor: null, loyalty: START_LOYALTY });
    deep.governors.get(id)!.captor = ada;
    expect(world.govern(ada, id, 'release')).toEqual({ ok: true });
    expect(governor()).toMatchObject({ owner: bob, captor: null });
  });

  it('has them get away if the Tide or their own pilot is why the system is gone', () => {
    const { world, deep, governor, clock, ada, main } = governed();
    expect(world.raze(ada, outpost, main(outpost), 'city')).toEqual({ ok: true });
    expect(governor()).toMatchObject({ at: null, captor: null, owner: ada });
    deep.governors.get('g_1')!.at = capital;
    deep.free(capital, clock.now);
    expect(governor()).toMatchObject({ at: null, captor: null, owner: ada });
  });

  it('starts with a warning, and ends with the system free, unless something changes', () => {
    const { world, deep, governor, clock, ada, run, news, inside, id, rich } = governed();
    deep.sway(deep.governors.get(id)!, -100, clock.now);
    expect(told(news, ada, /will declare .* free/)).toBe(true);
    run(1000);
    expect(world.govern(ada, id, 'reward')).toEqual({ ok: true });
    expect(governor()!.leavesAt).toBeNull();
    rich();
    deep.sway(deep.governors.get(id)!, -100, clock.now);
    run(LAST_WARNING_MS + 1000);
    expect(governor()).toBeUndefined();
    expect(inside.holdings.has(outpost)).toBe(false);
    expect(world.snapshot().chronicle.at(-1)).toMatchObject({ kind: 'governor', system: outpost });
    expect(world.snapshot().freighters.some((f) => f.home === outpost && f.owner === ada && f.journey === null)).toBe(false);
  });

  it('never costs a capital', () => {
    const { deep, governor, clock, ada, run, inside, id } = governed('envoy', { at: capital });
    deep.sway(deep.governors.get(id)!, -100, clock.now);
    run(LAST_WARNING_MS + 1000);
    expect(governor()).toBeUndefined();
    expect(inside.holdings.get(capital)).toBe(ada);
  });

  it('lowers their loyalty when their system goes dark', () => {
    const { deep, governor, clock } = governed();
    deep.goDark(outpost, clock.now);
    expect(governor()!.loyalty).toBe(START_LOYALTY + LOYALTY.dark);
  });
});

describe('roles', () => {
  const settled = (role: Role, at = outpost) => {
    const game = governed();
    const outcome = game.world.setRole(game.ada, at, role);
    return { ...game, outcome };
  };

  it('have a system build what they call for, from what there is to spare', () => {
    const { world, outcome, works, run, rich, ada, news, credits } = settled('mining');
    expect(outcome).toEqual({ ok: true });
    const levels = () => works(outpost).works.reduce((sum, w) => sum + w.level + Number(w.doneAt !== null), 0);
    const before = levels();
    rich(SPARE.credits);
    run(3000);
    expect(levels()).toBe(before);
    rich(3000);
    run(1100);
    expect(levels()).toBe(before + 1);
    expect(works(outpost).works.filter((w) => w.doneAt !== null).length).toBe(1);
    for (let n = 0; n < 60; n++) {
      rich(3000);
      run(10_000);
    }
    expect(levels()).toBeGreaterThan(before + 2);
    expect(credits()).toBeGreaterThan(SPARE.credits);
    expect(told(news, ada, /mine on .* is finished/i)).toBe(false);
    expect(world.setRole(ada, outpost, null)).toEqual({ ok: true });
    expect(works(outpost).role).toBeUndefined();
  });

  it('are not for a capital, or a system that has no world for them', () => {
    expect(settled('watch', capital).outcome).toMatchObject({ code: 'no-work' });
    expect(settled('watch', 'nowhere').outcome).toMatchObject({ code: 'unknown-system' });
  });

  it('have a watch post put up and mend batteries, and warn once of who is coming', () => {
    const { world, deep, inside, rich, run, rival, news, ada } = settled('watch', middle);
    for (let n = 0; n < 4; n++) {
      rich();
      run(1100);
    }
    expect(deep.defences.get(middle)).toEqual([BATTERY.hull, BATTERY.hull, BATTERY.hull]);
    inside.setDefence(middle, [5, BATTERY.hull, BATTERY.hull]);
    run(1100);
    expect(deep.defences.get(middle)![0]).toBe(BATTERY.hull);
    const { bob, sent } = rival(outpost, 'lance', 'lance');
    expect(world.move(bob, sent, middle)).toEqual({ ok: true });
    run(2500);
    const warnings = news.filter((item) => item.to === ada && /has sighted Bob .* with 2 Lances/.test(item.text));
    expect(warnings.length).toBe(1);
  });

  it('end when the system changes hands', () => {
    const { rival, take, works } = settled('mining');
    const { bob } = rival(middle);
    take(bob, outpost);
    expect(works(outpost).role).toBeUndefined();
  });
});

it('are all there after a restart', () => {
  const store = new SqliteStore(':memory:');
  const { world, clock, ada, ask, id, deep } = governed('envoy', { store });
  ask('strike');
  world.setRole(ada, outpost, 'mining');
  world.setRole(ada, middle, 'watch');
  store.saveGovernor(deep.governors.get(id)!);
  world.rest?.();
  const again = new World(galaxy, store, () => clock.now, () => 0, 1, false, false, true);
  expect(again.snapshot().governors).toEqual(world.snapshot().governors);
  expect(again.snapshot().works.find((w) => w.system === middle)!.role).toBe('watch');
  expect(again.snapshot().works.find((w) => w.system === outpost)!.role).toBe('mining');
  expect(mineAt(outpost)).toBeGreaterThanOrEqual(0);
});
