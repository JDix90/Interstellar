import { describe, expect, it } from 'vitest';
import { FITS, FIELD_STEP_MS, FIT_IDS, Field, REFIT_COST, REPAIR_RATE, TENDER_RATE, WARDENS, isFit, refitPrice, type Fit, type Outskirts } from '../src/index.ts';

const hostile = (a: string, b: string) => a !== b;
const unit = (field: Field, id: string) => field.frame().find((u) => u.id === id)!;
const run = (field: Field, from: number, ms: number, enemies = hostile) => {
  for (let t = from + FIELD_STEP_MS; t <= from + ms; t += FIELD_STEP_MS) field.step(t, enemies);
};

/** Two squadrons fly at each other. Returns the ships and hull each has left. */
function battle(ada: Fit[], bob: Fit[]) {
  const field = new Field([], 0);
  ada.forEach((fit, i) => field.add(`a${i}`, 'ada', FITS[fit].hull, 0, hostile, fit));
  bob.forEach((fit, i) => field.add(`b${i}`, 'bob', FITS[fit].hull, 0.5, hostile, fit));
  field.steer('ada', 0, 0);
  field.steer('bob', 0, 0);
  run(field, 0, 90_000);
  const left = (owner: string) => field.frame().filter((u) => u.owner === owner);
  const hull = (owner: string) => left(owner).reduce((sum, u) => sum + u.hull / u.max, 0);
  return { ada: left('ada').length, bob: left('bob').length, lead: hull('ada') - hull('bob') };
}

describe('fits', () => {
  it('knows a fit from anything else', () => {
    expect(FIT_IDS.every(isFit)).toBe(true);
    for (const bad of ['toString', '', 'Cutter', null, 3]) expect(isFit(bad)).toBe(false);
    expect(refitPrice(null, {})).toBe(REFIT_COST);
    expect(refitPrice('shipwrights', {})).toBeLessThan(REFIT_COST);
  });

  it('has no fit that is at least as good as another at everything', () => {
    for (const a of FIT_IDS) {
      for (const b of FIT_IDS) {
        if (a === b) continue;
        const [x, y] = [FITS[a], FITS[b]];
        const better = [y.hull > x.hull, y.damage > x.damage, y.range > x.range, y.handling.speed > x.handling.speed, y.sensors > x.sensors, y.travel < x.travel, b === 'tender', b === 'bulwark'];
        expect(better.some(Boolean), `${a} makes ${b} pointless`).toBe(true);
      }
    }
  });

  it('makes a mixed squadron beat the same number of any one fit', () => {
    for (const fit of FIT_IDS) {
      expect(battle(['bulwark', 'lance', 'lance'], [fit, fit, fit]), fit).toMatchObject({ bob: 0 });
    }
  });

  it('draws fire onto a bulwark, whoever is nearer', () => {
    const field = new Field([], 0);
    field.add('b0', 'bob', 100, 0, hostile);
    field.add('a0', 'ada', 100, 0.5, hostile, 'cutter');
    field.steer('bob', 0, 0);
    field.steer('ada', -6, 0);
    run(field, 0, 9000);
    expect(unit(field, 'b0').aim).toBe('a0');
    field.add('a1', 'ada', 200, 0.5, hostile, 'bulwark');
    run(field, 9000, 500);
    expect(unit(field, 'b0').aim).toBe('a1');
  });

  it('has a tender mend the worst hurt friend beside it, under fire or not, but not itself or an enemy', () => {
    const field = new Field([], 0);
    field.add('t', 'ada', 40, 0, hostile, 'tender');
    field.add('a', 'ada', 60, 0, hostile);
    field.add('b', 'ada', 30, 0, hostile);
    run(field, 0, 1000);
    // On top of the slow mending that every ship does when left alone.
    expect(unit(field, 't')).toMatchObject({ mends: 'b', hull: 40 + REPAIR_RATE });
    expect(unit(field, 'b').hull).toBe(30 + REPAIR_RATE + TENDER_RATE);
    expect(unit(field, 'a').hull).toBe(60 + REPAIR_RATE);
    // Another pilot's ship is mended too, unless they are enemies.
    const pair = (enemies: typeof hostile) => {
      const other = new Field([], 0);
      other.add('t', 'ada', 80, 0, () => false, 'tender');
      other.add('c', 'cy', 50, 0, () => false);
      run(other, 0, 1000, enemies);
      return unit(other, 't').mends;
    };
    expect(pair(() => false)).toBe('c');
    expect(pair(hostile)).toBeNull();
  });

  it('keeps ships sent together at the pace of the slowest, and lets one sent alone go at its own', () => {
    const top = (alone: boolean) => {
      const field = new Field([], 0);
      field.add('r', 'ada', 70, 0, hostile, 'runner');
      field.add('b', 'ada', 200, 0, hostile, 'bulwark');
      field.steer('ada', -60, 0, alone ? ['r'] : undefined);
      let [fastest, last] = [0, unit(field, 'r')];
      for (let t = FIELD_STEP_MS; t <= 8000; t += FIELD_STEP_MS) {
        field.step(t);
        const now = unit(field, 'r');
        fastest = Math.max(fastest, Math.hypot(now.x - last.x, now.y - last.y) / (FIELD_STEP_MS / 1000));
        last = now;
      }
      return fastest;
    };
    expect(top(false)).toBeLessThan(FITS.bulwark.handling.speed + 1.5);
    expect(top(true)).toBeGreaterThan(FITS.runner.handling.speed - 2);
  });

  it('leaves a ship as damaged after a refit as before', () => {
    const field = new Field([], 0);
    field.add('s', 'ada', 50, 0);
    field.refit('s', 'bulwark');
    expect(unit(field, 's')).toMatchObject({ hull: 100, max: 200 });
    field.refit('s', 'lance');
    expect(unit(field, 's')).toMatchObject({ hull: 30, max: 60 });
  });

  it('has a runner see structures from further off, and a tender double what a derelict pays', () => {
    const plan: Outskirts = { sites: [{ id: 0, kind: 'derelict', x: 126, y: 0, worth: 30 }], raiders: [] };
    const sees = (fit: Fit) => {
      const field = new Field([], 0, plan);
      field.add('s', 'ada', FITS[fit].hull, 0, hostile, fit);
      return field.step(FIELD_STEP_MS).sighted.length > 0;
    };
    expect(sees('runner')).toBe(true);
    expect(sees('cutter')).toBe(false);
    for (const fit of ['tender', 'cutter'] as const) {
      const field = new Field([], 0, plan);
      field.add('s', 'ada', FITS[fit].hull, 0, hostile, fit);
      field.steer('ada', 126, 0);
      const stripped = [];
      for (let t = FIELD_STEP_MS; t <= 20_000; t += FIELD_STEP_MS) stripped.push(...field.step(t).stripped);
      expect(stripped).toEqual([{ site: 0, by: 'ada', tended: fit === 'tender' }]);
    }
  });

  it('lets a lone ship of any fighting fit beat one warden, and none beat two', () => {
    const fight = (fit: Fit, posts: { x: number; y: number }[]) => {
      const field = new Field(posts, posts.length);
      field.add('s', 'ada', FITS[fit].hull, 0, hostile, fit);
      field.steer('ada', 10, 0);
      run(field, 0, 60_000);
      return field.shipCount > 0 && field.wardens.length === 0;
    };
    expect(WARDENS.sentry.aggro).toBeGreaterThan(FITS.lance.range);
    for (const fit of FIT_IDS) {
      expect(fight(fit, [{ x: 10, y: 0 }]), fit).toBe(fit !== 'tender');
      expect(fight(fit, [{ x: 10, y: 0 }, { x: 12, y: 3 }]), fit).toBe(false);
    }
  });
});
