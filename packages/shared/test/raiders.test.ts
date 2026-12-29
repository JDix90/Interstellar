import { describe, expect, it } from 'vitest';
import {
  AMBUSH_RAIDERS, CAPTAIN_FROM, FIELD_STEP_MS, Field, MOST_SACKERS, RAIDERS, RAIDER_KINDS, REACHES, SIGNAL_KINDS, ambushFor, bandBounty, bandOf, bandWorth, boldness, createRng, fleetText, followersFor, gatherBand, hazardOf, kindOfRaider, sackStrength, settleBattle, type RaiderKind, type Work,
} from '../src/index.ts';

const mine = (body: number, level: number): Work => ({ body, kind: 'mine', level, doneAt: null, hurt: false, mendsAt: null });

describe('bands of raiders', () => {
  it('bring more kinds the more their prey holds, and a captain only for the largest', () => {
    const rng = createRng(5);
    const seen = (worth: number, systems: number) => new Set(Array.from({ length: 200 }, () => gatherBand(worth, systems, () => rng.next())).flat());
    expect(seen(6, 2)).toEqual(new Set(['raider']));
    expect(seen(6, 3)).toEqual(new Set(['raider', 'darter']));
    expect(seen(6, 8)).toEqual(new Set(['raider', 'darter', 'sniper', 'brute']));
    expect(seen(CAPTAIN_FROM - 1, 30).has('captain')).toBe(false);
    for (let i = 0; i < 200; i++) {
      const band = gatherBand(12, 12, () => rng.next());
      expect(band.filter((kind) => kind === 'captain')).toHaveLength(1);
      expect(Math.abs(bandWorth(band) - 12)).toBeLessThanOrEqual(1);
    }
    const quick = Array.from({ length: 100 }, () => gatherBand(5, 6, () => rng.next(), true)).flat();
    expect(quick.filter((kind) => kind === 'darter').length).toBeGreaterThan(quick.length / 2);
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

  it('are worth in a battle about what is said of them', () => {
    for (const kind of RAIDER_KINDS) {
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
    expect([1, 8, 40].map((ships) => followersFor(ships, 0))).toEqual([4, 6, 8]);
    expect(ambushFor(10)).toBeGreaterThan(10);
  });

  it('has one captain at most, and what each flies can be told from its number', () => {
    const flown = Array.from({ length: 20 }, (_, i) => kindOfRaider(AMBUSH_RAIDERS + i));
    expect(flown.filter((kind) => kind === 'captain')).toHaveLength(1);
    expect(new Set(flown)).toEqual(new Set(RAIDER_KINDS));
    expect([0, 150, 210].map(kindOfRaider)).toEqual(['raider', 'raider', 'raider']);
  });

  it('is a match for whoever it catches: they mostly win if they fight on, and not for nothing', () => {
    const outcomes = [3, 6, 10].map((ships) => {
      let [won, lost] = [0, 0];
      for (let game = 0; game < 6; game++) {
        const rng = createRng(ships * 100 + game);
        const field = new Field([], 0, { sites: [], raiders: [] }, [], [], () => rng.next());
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
