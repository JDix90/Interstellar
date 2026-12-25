import { describe, expect, it } from 'vitest';
import { BATTERY, ENTRY_RADIUS, FIELD_STEP_MS, FITS, Field, MAX_DEFENCE, batteryPosts, repairCost, type FieldEvents } from '../src/index.ts';

const posts = batteryPosts(7, 'alpha', MAX_DEFENCE);
const enemies = (a: string, b: string) => a !== b;
const unit = (field: Field, id: string) => field.frame().find((u) => u.id === id);

/** A field with Ada's batteries, and a ship of Bob's for each fit, waiting where ships arrive. */
function defended(batteries: number, ...fits: (keyof typeof FITS)[]) {
  const field = new Field([], 0);
  field.arm('ada', Array(batteries).fill(BATTERY.hull), posts);
  fits.forEach((fit, i) => field.add(`s${i}`, 'bob', FITS[fit].hull, 0, enemies, fit));
  let t = 0;
  const run = (ms: number, then?: (events: FieldEvents) => void) => {
    for (const end = t + ms; t < end; ) {
      t += FIELD_STEP_MS;
      field.attend('bob', t);
      const events = field.step(t, enemies);
      then?.(events);
    }
  };
  return { field, run, now: () => t };
}

describe('batteries', () => {
  it('stand in the same places every time, out of reach of each other\u2019s attackers', () => {
    expect(posts).toEqual(batteryPosts(7, 'alpha', MAX_DEFENCE));
    // A ship attacking one from outside, at a cutter's standoff, is out of range of the others.
    const [first, ...others] = posts;
    const k = (Math.hypot(first!.x, first!.y) + FITS.cutter.standoff) / Math.hypot(first!.x, first!.y);
    for (const other of others) expect(Math.hypot(first!.x * k - other.x, first!.y * k - other.y)).toBeGreaterThan(BATTERY.range);
  });

  it('leave ships alone that wait at the edge', () => {
    const { field, run } = defended(3, 'cutter', 'lance');
    run(60_000, (events) => expect([events.struck, events.lostShips]).toEqual([false, []]));
    expect(unit(field, 's0')!.hull).toBe(FITS.cutter.hull);
    expect(field.guns.map((gun) => gun.hull)).toEqual([BATTERY.hull, BATTERY.hull, BATTERY.hull]);
  });

  it('stay where they are, fire on ships that come in range, and do not mend', () => {
    const { field, run, now } = defended(1, 'cutter');
    field.steer('bob', posts[0]!.x, posts[0]!.y);
    const lost: unknown[] = [];
    run(40_000, (events) => lost.push(...events.lostShips));
    expect(lost).toEqual([{ id: 's0', to: 'defences', by: 'ada' }]);
    const [gun] = field.guns;
    expect(gun!.hull).toBeLessThan(BATTERY.hull);
    expect(field.underFire(now(), 60_000)).toBe(true);
    run(60_000);
    expect(field.guns).toEqual([gun]);
    expect(unit(field, 'b0')).toMatchObject({ owner: 'ada', x: Math.round(posts[0]!.x * 10) / 10 });
    field.repair();
    expect(field.guns[0]!.hull).toBe(BATTERY.hull);
  });

  it('can be taken one at a time by a group flown in by hand', () => {
    const { field, run } = defended(3, 'cutter', 'cutter', 'cutter', 'cutter');
    const fallen: (string | null)[] = [];
    for (const post of posts) {
      const k = 3;
      field.steer('bob', post.x * k, post.y * k);
      run(25_000, (events) => fallen.push(...events.lostBatteries));
      field.steer('bob', post.x, post.y);
      run(25_000, (events) => fallen.push(...events.lostBatteries));
    }
    // Left to themselves these four would have been turned back: see battle.test.ts.
    expect(fallen).toEqual(['bob', 'bob', 'bob']);
    expect(field.shipCount).toBeGreaterThan(2);
  });

  it('do not fire on their holder\u2019s friends', () => {
    const field = new Field([], 0);
    field.arm('ada', [BATTERY.hull], posts);
    field.add('s0', 'bob', 100, 0);
    field.steer('bob', posts[0]!.x, posts[0]!.y);
    for (let t = FIELD_STEP_MS; t < 30_000; t += FIELD_STEP_MS) expect(field.step(t)).toMatchObject({ struck: false, lostShips: [] });
  });

  it('keep their hull and places while others are added, and go with their holder', () => {
    const field = new Field([], 0);
    field.arm('ada', [50, 60], posts);
    field.settle('batteries', new Map([['b1', 40]]));
    field.arm('ada', [40, 120], posts);
    expect(field.guns).toEqual([{ id: 'b1', hull: 40 }, { id: 'b0', hull: 120 }]);
    field.arm('bob', [], posts);
    expect(field.guns).toEqual([]);
  });

  it('puts ships that broke off back at the edge', () => {
    const { field, run } = defended(1, 'cutter', 'cutter');
    field.steer('bob', posts[0]!.x, posts[0]!.y);
    run(10_000);
    field.withdraw('bob');
    for (const id of ['s0', 's1']) expect(Math.hypot(unit(field, id)!.x, unit(field, id)!.y)).toBeCloseTo(ENTRY_RADIUS, 0);
  });

  it('cost as much to mend as they are damaged', () => {
    expect(repairCost([BATTERY.hull, BATTERY.hull])).toBe(0);
    expect(repairCost([BATTERY.hull / 2, BATTERY.hull])).toBe(15);
    expect(repairCost([40, 120])).toBe(20);
    expect(repairCost([1, 1, 1])).toBe(90);
    expect(repairCost([BATTERY.hull / 2], { Manufacturing: 1 })).toBe(14);
  });
});
