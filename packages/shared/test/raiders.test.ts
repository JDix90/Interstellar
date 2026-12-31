import { describe, expect, it } from 'vitest';
import {
  AMBUSH_RAIDERS, CAPTAIN_FROM, FIELD_STEP_MS, Field, MOST_SACKERS, RAIDERS, RAIDER_KINDS, REACHES, SIGNAL_KINDS, ambushFor, bandBounty, bandOf, bandWorth, boldness, createRng, fleetText, followersFor, gatherBand, hazardOf, craftOf, craftOfRaider, isRaider, levelsUp, hardened, packOf, raised, sackStrength, topLevel, settleBattle, type Fighter, type RaiderKind, type Work,
} from '../src/index.ts';

const mine = (body: number, level: number): Work => ({ body, kind: 'mine', level, doneAt: null, hurt: false, mendsAt: null });

describe('bands of raiders', () => {
  it('bring more kinds the more their prey holds, and a captain only for the largest', () => {
    const rng = createRng(5);
    const seen = (worth: number, systems: number) => new Set(Array.from({ length: 200 }, () => gatherBand(worth, systems, () => rng.next())).flat().map((craft) => RAIDERS[craft].kind));
    expect(seen(6, 2)).toEqual(new Set(['raider']));
    expect(seen(6, 3)).toEqual(new Set(['raider', 'darter']));
    expect(seen(6, 8)).toEqual(new Set(['raider', 'darter', 'sniper', 'brute']));
    expect(seen(CAPTAIN_FROM - 1, 30).has('captain')).toBe(false);
    for (let i = 0; i < 200; i++) {
      const band = gatherBand(12, 12, () => rng.next());
      expect(band.filter((craft) => RAIDERS[craft].kind === 'captain')).toHaveLength(1);
      expect(Math.abs(bandWorth(band) - 12)).toBeLessThanOrEqual(1);
    }
    const quick = Array.from({ length: 100 }, () => gatherBand(5, 6, () => rng.next(), { quick: true })).flat();
    expect(quick.filter((craft) => RAIDERS[craft].kind === 'darter').length).toBeGreaterThan(quick.length / 2);
  });

  it('are larger for a large empire with dens about, but not for a place with little in it', () => {
    expect(sackStrength([mine(1, 1)], 0, 2, 1)).toBe(2);
    expect(sackStrength([mine(1, 1)], 0, 40, 6)).toBe(4);
    const rich = [mine(1, 3), mine(2, 3), mine(3, 3), mine(4, 3)];
    expect(sackStrength(rich, 0, 2, 1)).toBe(5);
    expect(sackStrength(rich, 0, 8, 2)).toBe(8);
    expect(sackStrength(Array(9).fill(rich).flat(), 3, 60, 9)).toBe(MOST_SACKERS);
    expect([2, 6, 10, 90].map(boldness)).toEqual([0, 1, 2, 4]);
  });

  it('are counted, priced and named by what they fly, and those in an older save are plain', () => {
    const band: RaiderKind[] = ['raider', 'brute', 'raider', 'captain'];
    expect(bandOf({ left: 4, band })).toBe(band);
    expect(bandOf({ left: 2 })).toEqual(['raider', 'raider']);
    expect(bandBounty(band)).toBe(2 * RAIDERS.raider.bounty + RAIDERS.brute.bounty + RAIDERS.captain.bounty);
    expect(fleetText(band)).toBe('1 Captain, 1 Brute and 2 Raiders');
  });

  it('come in higher levels, and fewer of them, the more their prey holds', () => {
    expect([1, 3, 4, 7, 10, 13, 90].map(topLevel)).toEqual([1, 1, 2, 3, 4, 5, 5]);
    const rng = createRng(9);
    const gathered = (systems: number, further = 0) => Array.from({ length: 200 }, () => gatherBand(8, systems, () => rng.next(), { further }));
    const most = (systems: number, further = 0) => Math.max(...gathered(systems, further).flat().map((craft) => RAIDERS[craft].level));
    expect([2, 5, 8, 14].map((systems) => most(systems))).toEqual([1, 2, 3, 5]);
    expect(most(5, 2)).toBe(4);
    const size = (systems: number) => gathered(systems).flat().length / 200;
    expect(size(14)).toBeLessThan(size(2) * 0.6);
    for (const band of gathered(14)) expect(bandWorth(band)).toBeGreaterThan(7);
    expect(fleetText(['raider', 'brute-3', 'raider-2'])).toBe('1 Brute and 2 Raiders (up to level 3)');
    expect(fleetText(['sniper-4'])).toBe('1 Sniper (level 4)');
  });

  it('are what they are by their number and their system, and levels up far from home', () => {
    const packs = Array.from({ length: 300 }, (_, i) => packOf(7, `s${i}`));
    const flown = (from: number, count: number) => packs.flatMap((pack) => Array.from({ length: count }, (_, i) => RAIDERS[craftOfRaider(from + i, pack)]));
    const mean = (of: { level: number }[]) => of.reduce((sum, { level }) => sum + level, 0) / of.length;
    const rovers = flown(0, 5);
    expect(new Set(rovers.map(({ kind }) => kind))).toEqual(new Set(['raider', 'darter', 'sniper']));
    expect(new Set(rovers.map(({ level }) => level))).toEqual(new Set([1, 2, 3, 4]));
    expect(flown(100, 5).some(({ kind }) => kind === 'brute')).toBe(true);
    // Those who come for a large squadron are better, and the last of them the best.
    expect(mean(flown(200, 3))).toBeGreaterThan(mean(rovers) + 0.8);
    expect(mean(flown(208, 3))).toBeGreaterThan(mean(flown(200, 3)) + 1);
    expect(craftOfRaider(3, packs[0])).toBe(craftOfRaider(3, packs[0]));
    expect([raised('raider', 2), raised('brute-3', 9), raised('brute-3', -9)]).toEqual(['raider-3', 'brute-5', 'brute']);
    expect([levelsUp(0, 1), levelsUp(0, 3), levelsUp(3, 3)]).toEqual([-1, 0, 3]);
    expect([isRaider('brute-3'), isRaider('brute-6'), isRaider('cutter')]).toEqual([true, false, false]);
    const [far] = hardened<Fighter>([{ id: 'r0', fit: 'raider-2', hull: RAIDERS['raider-2'].hull }], 1);
    expect(far!.as).toBe('raider-3');
    expect(far!.hull * far!.tough!.hull).toBeCloseTo(RAIDERS['raider-3'].hull);
  });

  it('are shown to each pilot at the level they are for them, and hit as hard', () => {
    const field = new Field([], 0, { sites: [], raiders: [[{ x: 30, y: 0 }, { x: 31, y: 0 }]], pack: packs() });
    const [raw] = field.frame();
    field.levels = (player) => (player === 'far' ? 2 : 0);
    field.open(true, 0);
    for (const [owner, x] of [['near', 0.02], ['far', 0.06]] as const) field.add(owner, owner, 100, x);
    const [near, far] = ['near', 'far'].map((owner) => field.view(owner, []).units.find(({ id }) => id === 'r0')!);
    expect(near!.craft ?? 'raider').toBe(raw!.craft ?? 'raider');
    expect(far!.craft).toBe(raised(raw!.craft ?? 'raider', 2));
    expect([near!.max, far!.max]).toEqual([RAIDERS[near!.craft ?? 'raider'].hull, RAIDERS[far!.craft!].hull]);
    function packs(): number {
      return packOf(7, 'somewhere');
    }
  });

  it('are worth in a battle about what is said of them', () => {
    for (const kind of RAIDER_KINDS.flatMap((kind) => [1, 2, 3, 4, 5].map((level) => craftOf(kind, level)))) {
      const { hull, worth } = RAIDERS[kind];
      // As many of one kind as make six plain raiders, against more and fewer of those.
      const side = Array.from({ length: Math.round(12 / worth) }, (_, i) => ({ id: `x${i}`, fit: kind, hull }));
      const plain = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `r${i}`, fit: 'raider' as const, hull: RAIDERS.raider.hull }));
      const wins = (n: number) => settleBattle(side, plain(n), 'both').b.lost.length === n;
      expect([kind, wins(6), wins(24)]).toEqual([kind, true, false]);
    }
  });

  it('fly and fire as they should, in a field', () => {
    const field = new Field([], 0);
    field.waylay(['darter', 'sniper', 'brute'], { x: 20, y: 0 });
    expect(field.waylaying.map(({ hull }) => hull)).toEqual(['darter', 'sniper', 'brute'].map((kind) => RAIDERS[kind as RaiderKind].hull));
    expect(field.frame().map(({ craft }) => craft)).toEqual(['darter', 'sniper', 'brute']);
    let t = 0;
    for (; t < 2000; t += FIELD_STEP_MS) field.step(t);
    const [darter, , brute] = field.frame();
    // All came from about as far away.
    expect(Math.hypot(darter!.x - 20, darter!.y)).toBeLessThan(Math.hypot(brute!.x - 20, brute!.y));
    field.waylay(['darter', 'sniper', 'brute'], { x: 20, y: 0 });
    expect(field.waylaying).toHaveLength(3);
  });
});

describe('what comes with a signal', () => {
  it('is worse further from home, never comes to a new pilot, and leaves fights as they are', () => {
    const share = (reach: number, hazard: 'trap' | 'followed' | null) => Array.from({ length: 1000 }, (_, i) => hazardOf('vault', (i + 0.5) / 1000, reach, 5)).filter((other) => other === hazard).length / 1000;
    expect(share(0, null)).toBeGreaterThan(0.5);
    for (let reach = 1; reach < REACHES.length; reach++) {
      expect(share(reach, 'trap')).toBeGreaterThan(share(reach - 1, 'trap'));
      expect(share(reach, null)).toBeLessThan(share(reach - 1, null));
    }
    for (const kind of SIGNAL_KINDS) expect(hazardOf(kind, 0, 3, 1)).toBeNull();
    expect([hazardOf('muster', 0, 3, 9), hazardOf('remnant', 0, 3, 9), hazardOf('graves', 0, 0, 2)]).toEqual([null, null, 'trap']);
    expect([1, 8, 40].map((ships) => followersFor(ships, 0))).toEqual([3, 5, 7]);
    expect(ambushFor(10)).toBeGreaterThan(10);
  });

  it('has one captain at most, and what each flies can be told from its number', () => {
    const flown = Array.from({ length: 20 }, (_, i) => craftOfRaider(AMBUSH_RAIDERS + i));
    expect(flown.filter((kind) => kind === 'captain')).toHaveLength(1);
    expect(new Set(flown)).toEqual(new Set(RAIDER_KINDS));
    expect([0, 150, 210].map((n) => craftOfRaider(n))).toEqual(['raider', 'raider', 'raider']);
  });

  it('is a match for whoever it catches: they mostly win if they fight on, and not for nothing', () => {
    const outcomes = [3, 6, 10].map((ships) => {
      let [won, lost] = [0, 0];
      for (let game = 0; game < 6; game++) {
        const rng = createRng(ships * 100 + game);
        const field = new Field([], 0, { sites: [], raiders: [], pack: ships * 1000 + game, carries: true }, [], [], () => rng.next());
        for (let i = 0; i < ships; i++) field.add(`s${i}`, 'ada', 100, 0.1, () => false, i % 4 === 3 ? 'bulwark' : 'cutter');
        const at = field.placeOf('s0')!;
        const size = ambushFor(ships);
        field.spring(size, AMBUSH_RAIDERS + Number(size < CAPTAIN_FROM), at);
        let t = 0;
        for (; t < 180_000 && field.shipCount > 0 && field.countFrom(AMBUSH_RAIDERS) > 0; t += FIELD_STEP_MS) {
          field.attend('ada', t);
          field.step(t);
        }
        if (field.countFrom(AMBUSH_RAIDERS) === 0) won++;
        lost += ships - field.shipCount;
      }
      return { ships, won, lost: lost / 6 };
    });
    expect(outcomes[2]!.lost).toBeGreaterThan(2);
    for (const { won, lost } of outcomes) {
      expect(won).toBeGreaterThan(1);
      expect(lost).toBeGreaterThan(0);
    }
  });
});
