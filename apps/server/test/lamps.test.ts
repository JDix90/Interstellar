import { describe, expect, it } from 'vitest';
import { ALLY_TRUST, GIFT_COST, LEFT_TRUST, PLAY_RHYTHM, darkCity, hides, type Hidden, type Voice } from '@galaxy/shared';
import { SqliteStore } from '../src/store.ts';
import { World } from '../src/world.ts';
import { capital, detail, galaxy, told } from './line.ts';
import { coming, placed } from './tided.ts';

// The worlds that hide from the Tide: see lamps.ts.

function hiding(more: Parameters<typeof coming>[0] = {}) {
  const game = coming({ rhythm: PLAY_RHYTHM, ...more });
  const { world, ada, tide } = game;
  const heard: Voice[] = [];
  world.onVoice = (player, voice) => void (player === ada && heard.push(voice));
  const hidden = (system?: string) => (tide().hidden ?? []).filter((one) => system === undefined || one.system === system);
  const trust = (system: string) => world.trustIn(ada).find((one) => one.system === system)?.trust;
  const [first] = hidden() as [Hidden];
  return { ...game, heard, hidden, trust, first, name: placed(first.system).name };
}

describe('worlds that hide from the Tide', () => {
  it('put out their lamps one after another, and are left alone', () => {
    const { hidden, worlds, wild, to, clock, tide, world } = hiding();
    const all = hidden();
    expect(all.length).toBeGreaterThan(1);
    expect(all.every(({ system, state }) => hides(galaxy.seed, system) && state === null)).toBe(true);
    expect(worlds().every(({ system }) => !hides(galaxy.seed, system))).toBe(true);
    // Which they are is for pilots to find out.
    for (const { system } of all) expect(world.snapshot().chronicle.at(-1)!.text).not.toContain(placed(system).name);
    for (const one of all) {
      to(one.outAt - 1);
      expect(hidden(one.system)[0]!.state).toBeNull();
      to(one.outAt);
      expect(hidden(one.system)[0]!.state).toBe('out');
    }
    for (const one of [...all].sort((a, b) => a.passesAt - b.passesAt)) {
      if (clock.now < one.passesAt) to(one.passesAt);
      expect(['past', undefined]).toContain(hidden(one.system)[0]?.state);
    }
    to(tide().startAt + PLAY_RHYTHM.spread + PLAY_RHYTHM.gather + 70_000);
    expect(tide()).toMatchObject({ n: 2 });
    expect(tide().hidden).toBeUndefined();
    for (const { system } of all) expect(wild(system)).toBeUndefined();
  });

  it('ask whoever is there to go, once, and remember it if they do', () => {
    const { first, name, hidden, place, ada, to, heard, trust, news, inside, world, deep, clock } = hiding();
    deep.setTrust(ada, first.system, 0, clock.now);
    const id = place(ada, first.system);
    to(first.outAt);
    expect(heard).toHaveLength(1);
    expect(heard[0]).toMatchObject({ system: first.system, from: `${name}, in the dark` });
    expect(heard[0]!.text).toMatch(/go|somewhere else|Please/i);
    // They are not to be talked to now.
    expect(world.gift(ada, first.system)).toMatchObject({ ok: false });
    expect(inside.accounts.get(ada)!.credits).toBeGreaterThan(GIFT_COST);
    inside.ships.get(id)!.at = capital;
    to(first.passesAt);
    expect(hidden(first.system)[0]!.state).toBe('past');
    expect(trust(first.system) ?? 0).toBe(0);
    to(first.litAt);
    expect(hidden(first.system)).toEqual([]);
    expect(trust(first.system)).toBe(LEFT_TRUST);
    expect(told(news, ada, new RegExp(`^The lamps are lit again at ${name}\\. They saw you go\\.`))).toBe(true);
    expect(heard).toHaveLength(1);
  });

  it('are asked of whoever comes while they are dark, too', () => {
    const { first, inside, ada, to, heard, clock, world, place } = hiding();
    to(first.outAt + 1000);
    const from = place(ada, first.system);
    expect(heard).toHaveLength(0);
    const ship = inside.ships.get(from)!;
    (world as unknown as { arrive(convoy: unknown[], t: number): void }).arrive([Object.assign(ship, { at: null, journey: { stops: [{ id: first.system, at: clock.now }] } })], clock.now);
    world.tick();
    expect(heard).toHaveLength(1);
  });

  it('are given away by ships that stay, and fall unless somebody stops it', () => {
    const { first, name, hidden, worlds, wild, place, ada, to, news, world, inside, me } = hiding();
    const id = place(ada, first.system);
    const { renown } = me();
    to(first.passesAt);
    expect(hidden(first.system)[0]!.state).toBe('seen');
    const strike = worlds().find(({ system }) => system === first.system)!;
    expect(strike).toMatchObject({ breakers: null, outcome: null });
    expect(strike.gathersAt).toBeGreaterThan(first.passesAt);
    expect(strike.landsAt - strike.gathersAt).toBe(PLAY_RHYTHM.gather);
    expect(told(news, ada, new RegExp(`^The Tide was going by ${name}\\. Then it saw your ships\\.$`))).toBe(true);
    expect(world.snapshot().chronicle.at(-1)!.text).toBe(`Every lamp at ${name} was out, but Ada had ships there. The Tide has turned toward it.`);
    to(strike.landsAt);
    expect(wild(first.system)).toMatchObject({ taken: false });
    expect(hidden(first.system)).toEqual([]);
    // It is their loss, and none of hers.
    expect(inside.ships.has(id)).toBe(true);
    expect(me().renown).toBe(renown);
    expect(news.some(({ text }) => text.includes('They saw you go'))).toBe(false);
  });

  it('are not any that somebody has begun to win over or to take, nor taken from them by way of their ships', () => {
    const { first } = hiding();
    const with3 = hiding({ before: ({ deep, ada, clock }) => deep.setTrust(ada, first.system, 3, clock.now) });
    expect(with3.hidden(first.system)).toEqual([]);
    const game = hiding();
    game.place(game.ada, first.system);
    game.to(first.passesAt - 1000);
    game.inside.changeOutskirts(first.system, { downed: [0] });
    game.to(first.passesAt);
    expect(game.hidden(first.system)[0]!.state).toBe('past');
    const friend = hiding();
    friend.place(friend.ada, first.system);
    friend.to(first.outAt);
    friend.deep.setTrust(friend.ada, first.system, ALLY_TRUST, friend.clock.now);
    friend.to(first.passesAt);
    expect(friend.hidden(first.system)[0]!.state).toBe('past');
  });

  it('can be looked at by a Cutter, as often as anyone likes, and only while they are dark', () => {
    const { first, world, ada, place, to, run, heard, deep, clock } = hiding();
    deep.setTrust(ada, first.system, 0, clock.now);
    place(ada, first.system);
    const index = detail(first.system).bodies.findIndex((body) => body.main);
    expect(world.scan(ada, first.system, index)).toEqual({ ok: true });
    run(8000);
    expect(heard).toHaveLength(0);
    to(first.outAt);
    heard.length = 0;
    for (let n = 1; n <= 2; n++) {
      expect(world.scan(ada, first.system, index)).toEqual({ ok: true });
      run(8000);
      expect(heard).toHaveLength(n);
      expect(heard.at(-1)).toMatchObject({ from: 'What the Cutter saw', text: darkCity(galaxy.seed, first.system) });
    }
    expect(world.scansOf(ada).find(({ system }) => system === first.system)!.bodies.filter((one) => one === index)).toHaveLength(1);
  });

  it('wait with the rest of it while nobody plays, and are remembered over a restart', () => {
    const store = new SqliteStore(':memory:');
    const { first, hidden, place, ada, to, world, clock, tide } = hiding({ store });
    place(ada, first.system);
    to(first.outAt + 1000);
    world.leave(ada);
    clock.now += 5 * 3_600_000;
    world.tick();
    expect(hidden(first.system)[0]).toMatchObject({ passesAt: first.passesAt, state: 'out' });
    const again = new World(galaxy, store, () => clock.now, () => 0.22, 1, PLAY_RHYTHM, false, true);
    expect((tide() as unknown as { asked?: unknown }).asked).toBeUndefined();
    again.join(undefined, 'Bob');
    const waited = clock.now - (first.outAt + 1000);
    expect(again.snapshot().tide.hidden!.find(({ system }) => system === first.system)).toMatchObject({ passesAt: first.passesAt + waited, litAt: first.litAt + waited, state: 'out' });
    expect((again as unknown as { tide: { asked: Record<string, string[]> } }).tide.asked[first.system]).toEqual([ada]);
    store.close();
  });

  it('light up again when the Tide is turned off', () => {
    const { first, hidden, to, world } = hiding();
    to(first.outAt);
    world.tuneTide(null, 1);
    expect(hidden()).toEqual([]);
  });
});
