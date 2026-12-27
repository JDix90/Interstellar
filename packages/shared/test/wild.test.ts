import { describe, expect, it } from 'vitest';
import { FIELD_STEP_MS, FITS, Field, RECOVER_MS, WARDENS, WARDEN_KINDS, WILD_HULL, WRECK_SITE, breakerMuster, isBreaker, settleBattle, wildWarden, wreckWorth, type FieldEvents, type Fit } from '../src/index.ts';

const post = { x: 20, y: 0 };
const muster = breakerMuster(7, 'alpha', 1);

/** A field with one sentry, wild or not, and some ships of Ada's. */
function field(wild: boolean, ...fits: Fit[]) {
  const field = new Field([post], 1, undefined, [], [], undefined, 'sentry', wild);
  fits.forEach((fit, i) => field.add(`s${i}`, 'ada', FITS[fit].hull, 0, undefined, fit));
  let t = 0;
  const run = (ms: number) => {
    const seen: FieldEvents[] = [];
    for (const end = t + ms; t < end; ) {
      t += FIELD_STEP_MS;
      field.attend('ada', t);
      seen.push(field.step(t));
    }
    return { lost: seen.flatMap((e) => e.lostShips.map((loss) => loss.to)), wardens: seen.reduce((n, e) => n + e.lostWardens, 0), breakers: seen.reduce((n, e) => n + e.lostBreakers, 0), stripped: seen.flatMap((e) => e.stripped), sighted: seen.flatMap((e) => e.sighted) };
  };
  return { field, run };
}

describe('wild wardens', () => {
  it('beat a cutter that would beat any ordinary one, and lose to two', () => {
    const tame = field(false, 'cutter');
    tame.field.steer('ada', post.x, post.y);
    expect(tame.run(60_000)).toMatchObject({ lost: [], wardens: 1 });
    const wild = field(true, 'cutter');
    expect(wild.field.guards).toEqual([{ id: 'w0', hull: WARDENS.sentry.hull * WILD_HULL }]);
    wild.field.steer('ada', post.x, post.y);
    expect(wild.run(60_000)).toMatchObject({ lost: ['wardens'], wardens: 0 });
    const pair = field(true, 'cutter', 'cutter');
    pair.field.steer('ada', post.x, post.y);
    expect(pair.run(60_000)).toMatchObject({ wardens: 1 });
  });

  it('do so too when nobody flies, whatever their kind', () => {
    const cutters = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `s${i}`, fit: 'cutter' as const, hull: FITS.cutter.hull }));
    for (const kind of WARDEN_KINDS) {
      const meet = (n: number, wild: boolean) => settleBattle(cutters(n), [{ id: 'w0', fit: kind, hull: (wild ? wildWarden(WARDENS[kind]) : WARDENS[kind]).hull, wild }], 'b');
      expect(meet(1, false).b.lost).toEqual([kind]);
      expect(meet(1, true).a.lost).toEqual(['cutter']);
      expect(meet(2, true).b.lost).toEqual([kind]);
    }
  });
});

describe('the wreck', () => {
  it('is worth more from a system that pays more or had more batteries', () => {
    expect([wreckWorth(0.0625, 0), wreckWorth(1, 0), wreckWorth(1, 2), wreckWorth(1.5, 3)]).toEqual([44, 100, 150, 205]);
  });

  it('is in plain sight, guarded, and recovered by holding a ship beside it once', () => {
    const { field: here, run } = field(true, 'cutter', 'cutter', 'tender');
    here.strew(muster);
    here.storm(1, muster, false);
    expect(here.view('ada', []).sites).toMatchObject([{ id: WRECK_SITE, kind: 'wreck', spent: false }]);
    here.steer('ada', muster.x, muster.y);
    const { lost, breakers, stripped, sighted } = run(60_000);
    expect([lost, breakers, sighted]).toEqual([[], 1, []]);
    expect(stripped).toEqual([{ site: WRECK_SITE, by: 'ada', tended: true }]);
    expect(here.view('ada', []).sites).toEqual([]);
  });

  it('takes a while to recover', () => {
    const { field: here, run } = field(true, 'runner');
    here.strew(muster);
    here.steer('ada', muster.x, muster.y);
    let progress = 0;
    for (let i = 0; i < 300 && progress === 0; i++) {
      run(FIELD_STEP_MS);
      progress = here.view('ada', []).sites[0]!.progress;
    }
    expect(run(RECOVER_MS - 3 * FIELD_STEP_MS).stripped).toEqual([]);
    expect(run(1000).stripped).toHaveLength(1);
  });

  it('has its guards give way to those of the next Tide', () => {
    const { field: here } = field(false, 'cutter');
    here.storm(2, muster, false);
    const next = breakerMuster(7, 'alpha', 2);
    here.storm(3, next, false);
    const units = here.frame().filter((unit) => isBreaker(unit.id));
    expect(units).toHaveLength(3);
    for (const unit of units) expect(Math.hypot(unit.x - next.x, unit.y - next.y)).toBeLessThan(12);
  });
});
