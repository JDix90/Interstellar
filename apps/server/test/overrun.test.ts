import { describe, expect, it } from 'vitest';
import { ALLY_TRUST, FITS, GATHER_MS, HELPER_RENOWN, PLAY_RHYTHM, RENOWN_BY_TIER, WARNING_MS, WILD_SHARE, breakerMuster, breakersForWorld, isBeginners, wreckWorth, type Strike, type Tide, type TideRhythm, type Wild } from '@galaxy/shared';
import { MemoryStore, SqliteStore, type Store } from '../src/store.ts';
import { World } from '../src/world.ts';
import { capital, galaxy, line, middle, outpost, told } from './line.ts';

// The free worlds a Tide takes on its way to what pilots hold.

interface Deep {
  tide: Tide;
  population: Map<string, { pays: number; wardens: number }>;
  relics: Map<string, { at: string }>;
  changeWild(wild: Wild): void;
  setTrust(player: string, system: string, trust: number, t: number): void;
  wardensAt(system: string): number;
  wardensFell(system: string, left: number, by: string[], t: number): void;
}

/** Ada's three systems, and a Tide on its way to them, whose tremor has just been felt. */
function coming({ rhythm = true, store = new MemoryStore(), before = () => {}, relics = false }: { rhythm?: boolean | TideRhythm; store?: Store; before?: (game: ReturnType<typeof line> & { deep: Deep }) => void; relics?: boolean } = {}) {
  const game = line(store, () => 0, false, false, rhythm, false, {}, relics);
  const deep = game.world as unknown as Deep;
  game.quiet(capital, middle, outpost);
  before({ ...game, deep });
  const { world, clock, ada } = game;
  const tide = () => world.snapshot().tide;
  const worlds = () => tide().overrun ?? [];
  const wild = (system: string) => world.snapshot().wild.find((one) => one.system === system);
  /** Goes straight to a time, a stretch at a time. */
  const to = (at: number) => {
    while (clock.now < at) {
      clock.now = Math.min(at, clock.now + 5000);
      world.stir(ada);
      world.tick();
    }
  };
  if (typeof rhythm === 'object') deep.tide.met = { [ada]: 0 };
  to(tide().tremorAt);
  return { ...game, deep, tide, worlds, wild, to };
}

const placed = (system: string) => galaxy.systems.find(({ id }) => id === system)!;

describe('free worlds in the way of the Tide', () => {
  it('go dark one after another, are named to everyone at the tremor, and cost nobody anything', () => {
    const { worlds, wild, to, tide, ships, world, ada, me, clock, deep, deltas } = coming({ rhythm: PLAY_RHYTHM });
    const due = worlds();
    expect(due.length).toBeGreaterThan(1);
    expect(deltas.at(-1)!.tide!.overrun).toEqual(due);
    const names = due.map(({ system }) => placed(system).name);
    const tremor = world.snapshot().chronicle.at(-1)!.text;
    for (const name of names) expect(tremor).toContain(name);
    expect(tremor).toMatch(/lies? in its way\./);
    const [fleet, { renown }] = [ships(ada).length, me()];
    for (const { system, gathersAt, landsAt } of due) {
      to(gathersAt);
      expect(worlds().find((strike) => strike.system === system)).toMatchObject({ breakers: breakersForWorld(placed(system).tier), outcome: null });
      expect(wild(system)).toBeUndefined();
      to(landsAt);
      const { pays, wardens } = deep.population.get(system)!;
      expect(wild(system)).toEqual({ system, tide: 1, worth: wreckWorth(pays, 0), breakers: breakersForWorld(placed(system).tier), taken: false });
      expect(deep.wardensAt(system)).toBe(wardens);
      expect(world.snapshot().chronicle.at(-1)).toMatchObject({ kind: 'tide', system, text: `${placed(system).name} has gone dark: the Tide took it on its way.` });
    }
    // All of it before it gets to her.
    expect(clock.now).toBeLessThanOrEqual(tide().startAt);
    expect([...world.snapshot().holdings].map(({ owner }) => owner)).toEqual([ada, ada, ada]);
    expect([ships(ada).length, me().renown]).toEqual([fleet, renown]);
    // They stay as they are when it has gone, and how many is remembered.
    to(tide().startAt + PLAY_RHYTHM.spread + PLAY_RHYTHM.gather + 70_000);
    expect(tide()).toMatchObject({ n: 2, origin: null, last: { n: 1, dark: due.length } });
    expect(tide().overrun).toBeUndefined();
    expect(world.snapshot().chronicle.at(-1)!.text).toContain(`${due.length} free worlds went dark on its way.`);
    for (const { system } of due) expect(wild(system)).toMatchObject({ taken: false });
  });

  it('are never what somebody holds, is friends with, has ships at or has begun to win over, nor a relic, nor easy enough for a beginner', () => {
    const free = coming().worlds().map(({ system }) => system);
    for (const system of free) expect(isBeginners(galaxy.seed, placed(system))).toBe(false);
    const left = (before: (game: ReturnType<typeof line> & { deep: Deep }) => void) => coming({ before }).worlds().map(({ system }) => system);
    const [first] = free as [string];
    expect(left(({ give, ada }) => give(ada, first))).not.toContain(first);
    expect(left(({ place, ada }) => void place(ada, first))).not.toContain(first);
    expect(left(({ deep, ada, clock }) => deep.setTrust(ada, first, 3, clock.now))).not.toContain(first);
    expect(left(({ inside }) => inside.setWardens(first, 1))).not.toContain(first);
    expect(left(({ deep }) => deep.changeWild({ system: first, tide: 0, worth: 5, breakers: 0, taken: false }))).not.toContain(first);
    // A grudge does not save anybody.
    expect(left(({ deep, ada, clock }) => deep.setTrust(ada, first, -12, clock.now))).toContain(first);
    const relics = coming({ relics: true, before: ({ deep }) => void ([...deep.relics.values()][0]!.at = first) });
    expect(relics.worlds().map(({ system }) => system)).not.toContain(first);
  });

  it('are left as they are if somebody takes them, or is their ally, before it has them', () => {
    const { worlds, wild, to, give, ada, deep, clock, tide } = coming({ rhythm: PLAY_RHYTHM });
    const [taken, won] = worlds() as [Strike, Strike];
    give(ada, taken.system);
    deep.setTrust(ada, won.system, ALLY_TRUST, clock.now);
    to(won.landsAt);
    expect([wild(taken.system), wild(won.system)]).toEqual([undefined, undefined]);
    expect(tide().overrun!.slice(0, 2).map(({ outcome }) => outcome)).toEqual(['passed', 'passed']);
  });

  it('are saved by whoever destroys all of its breakers in time, and do not forget it', () => {
    const { world, inside, worlds, wild, to, run, until, ada, place, clock, news, me, tide } = coming({ rhythm: PLAY_RHYTHM });
    const [{ system, gathersAt }] = worlds() as [Strike];
    inside.changeOutskirts(system, { downed: Array.from({ length: 12 }, (_, i) => i) });
    to(gathersAt);
    const ids = Array.from({ length: 8 }, () => place(ada, system));
    world.view(ada, system);
    run(1000);
    // They keep to the outskirts, and leave alone whoever does not come near them.
    run(10_000);
    expect(worlds()[0]!.breakers).toBe(breakersForWorld(placed(system).tier));
    expect(ids.every((id) => inside.ships.has(id))).toBe(true);
    const { renown } = me();
    const muster = breakerMuster(galaxy.seed, system, tide().n);
    world.steer(ada, system, muster.x, muster.y, ids);
    until(() => worlds()[0]!.outcome !== null, 100_000);
    expect(worlds()[0]).toMatchObject({ breakers: 0, outcome: 'held' });
    expect(me().renown - renown).toBe(Math.ceil(RENOWN_BY_TIER[placed(system).tier]! * HELPER_RENOWN));
    const name = placed(system).name;
    expect(told(news, ada, new RegExp(`^${name} is saved, and you earned \\d+ Renown\\.`))).toBe(true);
    expect(world.snapshot().chronicle.at(-1)!.text).toBe(`Ada saved ${name} from the Tide.`);
    expect(world.trustIn(ada).find((trust) => trust.system === system)!.trust).toBeGreaterThan(-6);
    to(clock.now + PLAY_RHYTHM.gather);
    expect(wild(system)).toBeUndefined();
  });

  it('leave ships that are there alone when they fall, and say so to whose they are', () => {
    const { world, inside, worlds, wild, to, run, ada, place, news } = coming({ rhythm: PLAY_RHYTHM });
    const [{ system, gathersAt, landsAt }] = worlds() as [Strike];
    to(gathersAt);
    const id = place(ada, system);
    world.view(ada, system);
    to(landsAt);
    expect(wild(system)).toMatchObject({ taken: false });
    expect(told(news, ada, /has taken .+\. It left your ships alone/)).toBe(true);
    run(20_000);
    expect(inside.ships.has(id)).toBe(true);
    expect((world as unknown as { fields: Map<string, { hullOf(id: string): number }> }).fields.get(system)?.hullOf(id) ?? FITS.cutter.hull).toBe(FITS.cutter.hull);
  });

  it('can be had by whoever deals with their wardens, and are not wild from then on', () => {
    const { world, inside, worlds, wild, to, run, ada, place, clock, deep, quiet } = coming();
    const [{ system, landsAt }] = worlds() as [Strike];
    to(landsAt);
    quiet(system);
    place(ada, system);
    deep.wardensFell(system, 0, [ada], clock.now);
    run(2000);
    expect(inside.holdings.get(system)).toBe(ada);
    // What it carried off is still there to be recovered.
    expect(wild(system)).toMatchObject({ taken: true });
    expect(world.snapshot().chronicle.at(-1)!.text).toMatch(/^Ada won .+ back from the wild\.$/);
    // Nobody there bears a grudge for having been freed.
    expect(world.snapshot().unrest.some((unrest) => unrest.system === system)).toBe(false);
  });

  it('are no more once so much of the map is wild', () => {
    const most = Math.floor(galaxy.systems.length * WILD_SHARE);
    const drown = (n: number) => ({ deep }: { deep: Deep }) => {
      for (const { id } of galaxy.systems.filter(({ id }) => ![capital, middle, outpost].includes(id)).slice(-n)) deep.changeWild({ system: id, tide: 0, worth: 5, breakers: 0, taken: false });
    };
    expect(coming({ before: drown(most - 1) }).worlds()).toHaveLength(1);
    const none = coming({ before: drown(most) });
    expect(none.tide().origin).not.toBeNull();
    expect(none.tide().overrun).toBeUndefined();
  });

  it('are remembered over a restart, and wait with the rest of it while nobody plays', () => {
    const store = new SqliteStore(':memory:');
    const { world, worlds, to, clock, ada, tide } = coming({ rhythm: PLAY_RHYTHM, store });
    const [first, second] = worlds() as [Strike, Strike];
    to(first.gathersAt + 1000);
    world.leave(ada);
    clock.now += 5 * 3_600_000;
    world.tick();
    expect(worlds()[0]).toMatchObject({ gathersAt: first.gathersAt, landsAt: first.landsAt, outcome: null });
    expect(tide().still).toBe(first.gathersAt + 1000);
    const again = new World(galaxy, store, () => clock.now, () => 0, 1, PLAY_RHYTHM, false, true);
    again.join(undefined, 'Bob');
    const [then, next] = again.snapshot().tide.overrun as [Strike, Strike];
    const waited = clock.now - (first.gathersAt + 1000);
    expect([then.landsAt, next.gathersAt, next.landsAt]).toEqual([first.landsAt + waited, second.gathersAt + waited, second.landsAt + waited]);
    expect(then.breakers).toBeGreaterThan(0);
    store.close();
  });

  it('are let go of if the Tide is turned off', () => {
    const { world, worlds, tide, wild } = coming();
    const due = worlds();
    world.tuneTide(null, 1);
    expect(tide().overrun).toBeUndefined();
    world.tick();
    for (const { system } of due) expect(wild(system)).toBeUndefined();
  });

  it('go in the quick game too, before it gets to anybody', () => {
    const { worlds, tide, clock, to } = coming();
    expect(tide().startAt - clock.now).toBeLessThanOrEqual(WARNING_MS);
    const due = worlds();
    expect(due.every(({ gathersAt, landsAt }) => landsAt <= tide().startAt && landsAt - gathersAt <= GATHER_MS)).toBe(true);
    to(tide().startAt);
    expect(worlds().map(({ outcome }) => outcome)).toEqual(due.map(() => 'fell'));
  });
});
