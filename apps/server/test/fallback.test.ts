import { describe, expect, it } from 'vitest';
import { BATTERY, FITS, depotId, type Fit, type Ship, type Work } from '@galaxy/shared';
import { capital, line, middle, near, outpost, told } from './line.ts';

describe('World: falling back from a battle that nobody flies', () => {
  /** Ada's line with Bob's ships at the middle of it, and whatever she has there. */
  function besieged(hers: Fit[], his: Fit[], batteries = 0) {
    const game = line();
    const { inside, ada, place, rival } = game;
    const ids = hers.map((fit) => place(ada, middle, fit));
    inside.setDefence(middle, Array(batteries).fill(BATTERY.hull));
    const { bob, sent } = rival(middle, ...his);
    const left = () => game.ships(ada).filter(({ id }) => ids.includes(id));
    const battle = () => game.deltas.flatMap((delta) => delta.battles ?? []).at(-1)!;
    const guns = () => (inside as unknown as { defences: Map<string, number[]> }).defences.get(middle)?.length ?? 0;
    game.run(400);
    game.deltas.length = 0;
    return { ...game, ids, bob, sent, left, battle, guns };
  }
  const bound = (ship: Ship) => ship.journey?.stops.at(-1)!.id;
  const cutters = (n: number) => Array<Fit>(n).fill('cutter');

  it('takes what is left of an attack to the nearest system of its pilot, not just to the edge', () => {
    const { world, inside, ada, place, ships, quiet, run, until } = line();
    const wild = near(outpost).find((id) => ![capital, middle, outpost].includes(id) && !inside.holdings.has(id))!;
    quiet(wild);
    inside.setWardens(wild, 12);
    const ids = cutters(4).map((fit) => place(ada, wild, fit));
    const left = () => ships(ada).filter(({ id }) => ids.includes(id));
    run(400);
    world.attack(ada, wild);
    expect(world.autofight(ada, wild)).toEqual({ ok: true });
    expect(left()).toHaveLength(2);
    for (const ship of left()) expect(bound(ship)).toBe(outpost);
    until(() => left().every((ship) => !ship.journey));
    expect(left().map(({ at }) => at)).toEqual([outpost, outpost]);
  });

  it('saves half of the ships that defend a system they cannot hold, while its batteries fight on', () => {
    const { world, inside, bob, ada, left, battle, guns, ships } = besieged(cutters(4), Array<Fit>(8).fill('lance'), 1);
    expect(world.autofight(bob, middle)).toEqual({ ok: true });
    const { defender } = battle().forces!;
    expect(defender).toMatchObject({ fled: true });
    expect([...defender.lost].sort()).toEqual(['battery', 'cutter', 'cutter']);
    expect(guns()).toBe(0);
    expect(left()).toHaveLength(2);
    for (const ship of left()) expect([capital, outpost]).toContain(bound(ship));
    // Together, and with the damage they have.
    expect(new Set(left().map(bound)).size).toBe(1);
    expect(ships(bob).length).toBeGreaterThan(4);
    // The system is still hers until he has laid siege to it.
    expect(inside.holdings.get(middle)).toBe(ada);
  });

  it('has them stay past half strength if that beats the enemy or drives them off', () => {
    const { world, bob, left, battle } = besieged(['cutter', 'cutter', 'lance'], ['cutter', 'cutter', 'cutter'], 1);
    expect(world.autofight(bob, middle)).toEqual({ ok: true });
    const { attacker, defender } = battle().forces!;
    expect(attacker.fled || attacker.lost.length === attacker.ships.length).toBe(true);
    expect(defender.fled).toBe(false);
    for (const ship of left()) expect(ship).toMatchObject({ at: middle, journey: null });
  });

  it('has a ship on its own fight on to the end', () => {
    const { world, bob, left } = besieged(['cutter'], ['lance', 'lance', 'lance']);
    expect(world.autofight(bob, middle)).toEqual({ ok: true });
    expect(left()).toEqual([]);
  });

  it('tells whoever was away where they went', () => {
    const { world, inside, ada, bob, left } = besieged(cutters(4), Array<Fit>(8).fill('lance'));
    world.leave(ada);
    expect(world.autofight(bob, middle)).toEqual({ ok: true });
    const { entries } = (inside as unknown as { logOf(id: string): { entries: { text: string }[] } }).logOf(ada);
    const name = (inside as unknown as { placeName(id: string): string }).placeName(bound(left()[0]!)!);
    expect(entries.map(({ text }) => text)).toContainEqual(expect.stringContaining(`You lost 2 Cutters; they lost`));
    expect(entries.map(({ text }) => text)).toContainEqual(expect.stringMatching(new RegExp(`What was left fell back to ${name}\\.$`)));
  });

  it('keeps clear of systems with an enemy in them, and goes to those of an ally', () => {
    const { world, inside, ada, bob, place, left, give } = besieged(cutters(4), Array<Fit>(8).fill('lance'));
    for (const system of [capital, outpost]) place(bob, system, 'lance');
    const haven = near(middle).find((id) => ![capital, middle, outpost].includes(id) && !inside.holdings.has(id))!;
    const cleo = world.join(undefined, 'Cleo').playerId;
    give(cleo, haven);
    world.ally(ada, cleo);
    world.ally(cleo, ada);
    expect(world.autofight(bob, middle)).toEqual({ ok: true });
    expect(left()).toHaveLength(2);
    for (const ship of left()) expect(bound(ship)).toBe(haven);
  });

  it('goes no further than the edge if nowhere is safe', () => {
    const { world, inside, ada, bob, left } = besieged(cutters(4), Array<Fit>(8).fill('lance'));
    for (const system of [capital, outpost]) inside.holdings.delete(system);
    inside.accounts.get(ada)!.capital = middle;
    expect(world.autofight(bob, middle)).toEqual({ ok: true });
    expect(left()).toHaveLength(2);
    for (const ship of left()) expect(ship).toMatchObject({ at: middle, journey: null });
  });

  it('leaves ships whose pilot is watching where they are, at the edge, unless leaving them to it was their choice', () => {
    const { world, inside, ada, clock, left, run } = besieged(cutters(2), ['lance']);
    world.view(ada, middle);
    run(200);
    const back = (chosen?: string) => (inside as unknown as { fallBack(ships: Ship[], at: string, t: number, chosen?: string): Map<string, string> }).fallBack(left().map(({ id }) => inside.ships.get(id)!), middle, clock.now, chosen).get(ada);
    expect(back()).toBe(' What is left fell back to the edge of the system.');
    expect(left().every((ship) => ship.at === middle && !ship.journey)).toBe(true);
    expect(back(ada)).toMatch(/^ What is left is falling back to .+\.$/);
    expect(left().every((ship) => ship.journey)).toBe(true);
  });

  it('takes the damage along, and lets it mend where they go', () => {
    const { world, inside, bob, left, until, clock } = besieged(cutters(4), Array<Fit>(8).fill('lance'));
    expect(world.autofight(bob, middle)).toEqual({ ok: true });
    const hulls = () => left().map(({ id }) => (inside as unknown as { hullAt(ship: Ship, t: number): number }).hullAt(inside.ships.get(id)!, clock.now));
    const before = hulls();
    expect(Math.min(...before)).toBeLessThan(FITS.cutter.hull);
    until(() => left().every((ship) => !ship.journey));
    until(() => hulls().every((hull) => hull === FITS.cutter.hull));
  });

  it('does not send ships that raiders have just beaten into the next battle there', () => {
    const { inside, world, ada, place, rival, ships, clock, deltas } = line(undefined, () => 0, false, true);
    const ids = cutters(4).map((fit) => place(ada, outpost, fit));
    const from = near(outpost).find((id) => !inside.holdings.has(id))!;
    const mine = (inside as unknown as { works: Map<string, { works: Work[] }> }).works.get(outpost)!.works.find(({ kind }) => kind === 'mine')!;
    inside.accounts.get(ada)!.troubles.raid = { system: outpost, from, target: depotId(mine), left: 8, band: Array(8).fill('brute'), comesAt: clock.now + 1000, until: clock.now + 46_000 };
    clock.now += 1200;
    world.tick();
    const { bob } = rival(outpost, 'lance', 'lance', 'lance');
    // Even from the system itself, for it is their pilot who leaves them to it.
    world.view(ada, outpost);
    world.tick();
    deltas.length = 0;
    expect(world.autofight(ada, outpost)).toEqual({ ok: true });
    const left = ships(ada).filter(({ id }) => ids.includes(id));
    expect(left).toHaveLength(2);
    for (const ship of left) expect(ship.journey).toBeTruthy();
    expect(ships(bob)).toHaveLength(3);
    expect(deltas.flatMap((delta) => delta.battles ?? []).filter(({ by }) => by === 'ship')).toEqual([]);
  });

  it('has nobody fly back one by one into a fleet they have fallen back from, for the sake of raiders who are there too', () => {
    for (const fleet of [true, false]) {
      const { inside, ada, place, rival, run, ships, clock } = line(undefined, () => 0, false, true);
      const ids = cutters(2).map((fit) => place(ada, capital, fit));
      for (const id of ids) inside.ships.get(id)!.order = { kind: 'relieve' };
      if (fleet) rival(outpost, ...Array<Fit>(8).fill('lance'));
      const from = near(outpost).find((id) => !inside.holdings.has(id))!;
      const mine = (inside as unknown as { works: Map<string, { works: Work[] }> }).works.get(outpost)!.works.find(({ kind }) => kind === 'mine')!;
      inside.accounts.get(ada)!.troubles.raid = { system: outpost, from, target: depotId(mine), left: 3, band: Array(3).fill('raider'), comesAt: clock.now + 20_000, until: clock.now + 65_000 };
      (inside as unknown as { reliefStale: boolean }).reliefStale = true;
      run(1000);
      const gone = ships(ada).filter(({ id, journey }) => ids.includes(id) && journey);
      expect(gone).toHaveLength(fleet ? 0 : 2);
    }
  });

  it('says so to whoever raiders beat, and leaves the ships that got away alone', () => {
    const { inside, world, ada, place, ships, news, run, clock } = line(undefined, () => 0, false, true);
    const ids = cutters(4).map((fit) => place(ada, outpost, fit));
    const { troubles } = inside.accounts.get(ada)!;
    const from = near(outpost).find((id) => !inside.holdings.has(id))!;
    const mine = (inside as unknown as { works: Map<string, { works: Work[] }> }).works.get(outpost)!.works.find(({ kind }) => kind === 'mine')!;
    troubles.raid = { system: outpost, from, target: depotId(mine), left: 8, band: Array(8).fill('brute'), comesAt: clock.now + 1000, until: clock.now + 46_000 };
    world.tick();
    run(60_000);
    expect(troubles.raid).toBeFalsy();
    const left = ships(ada).filter(({ id }) => ids.includes(id));
    expect(left).toHaveLength(2);
    expect(told(news, ada, /You lost 2 Cutters\. What is left is falling back to .+\./)).toBe(true);
    for (const ship of left) expect(ship.journey ? bound(ship) : ship.at).not.toBe(outpost);
  });
});
