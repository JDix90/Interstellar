import { describe, expect, it } from 'vitest';
import { FIELD_STEP_MS, FITS, Field, WARDENS, WARDEN_KINDS, generateGalaxy, wardenKindOf, wardenNames, type Fit, type Point, type WardenKind } from '../src/index.ts';

const POST: Point = { x: 20, y: 0 };

/** A field with wardens of a kind at the posts given, and one of ada's ships at the edge. */
function facing(kind: WardenKind, fit: Fit = 'cutter', posts: Point[] = [POST]) {
  const field = new Field(posts, posts.length, undefined, [], [], () => 0, kind);
  field.add('s', 'ada', FITS[fit].hull, 0, () => false, fit);
  let t = 0;
  const run = (ms: number, each: () => void = () => {}) => {
    for (const end = t + ms; t < end; ) {
      t += FIELD_STEP_MS;
      field.attend('ada', t);
      each();
      field.step(t);
    }
  };
  const ship = () => field.frame().find((unit) => unit.id === 's');
  const warden = () => field.frame().find((unit) => unit.id === 'w0');
  return { field, run, ship, warden, now: () => t };
}

describe('kinds of warden', () => {
  it('follow from the terrain, and all of them are on the map', () => {
    const counts = new Map<WardenKind, number>();
    for (const system of generateGalaxy(5, 800).systems) counts.set(wardenKindOf(system), (counts.get(wardenKindOf(system)) ?? 0) + 1);
    for (const kind of WARDEN_KINDS) expect(counts.get(kind)).toBeGreaterThan(40);
    const on = (terrain: string) => wardenKindOf({ facts: { climate: '', population: '', economy: '', terrain } });
    expect(['Volcanic ridges', 'Archipelagos', 'Ice shelves', 'Rainforest', 'Dune fields', 'Somewhere else'].map(on)).toEqual(['hulk', 'skimmer', 'longeye', 'lurker', 'sentry', 'sentry']);
    expect(wardenKindOf({})).toBe('sentry');
    expect(wardenNames('sentry', 2)).toBe('Sentries');
    expect(wardenNames('hulk', 1)).toBe('Hulk');
  });

  it('come one a match for no cutter, and two for any', () => {
    for (const kind of WARDEN_KINDS) {
      for (const [posts, wins] of [[[POST], true], [[POST, { x: 23, y: 4 }], false]] as const) {
        const { field, run } = facing(kind, 'cutter', [...posts]);
        field.steer('ada', POST.x, POST.y);
        run(60_000);
        expect([kind, field.wardens.length === 0 && field.shipCount === 1]).toEqual([kind, wins]);
      }
    }
  });

  it('lets a cutter outrun a hulk, but not a skimmer', () => {
    /** Hull left after waking a warden and turning straight back, as far as the edge of the haven or further. */
    const flee = (kind: WardenKind, fit: Fit, to = 78) => {
      const { field, run, ship } = facing(kind, fit);
      field.steer('ada', 50, 0);
      while (ship()!.x > 54) run(FIELD_STEP_MS);
      field.steer('ada', to, 0);
      run(12_000);
      return (ship()?.hull ?? 0) / FITS[fit].hull;
    };
    expect(flee('hulk', 'cutter')).toBe(1);
    expect(flee('skimmer', 'cutter')).toBeLessThan(0.8);
    // It follows all the way there. Further out it can still catch a cutter, but never a runner.
    expect(flee('skimmer', 'cutter', 200)).toBeLessThan(1);
    expect(flee('skimmer', 'runner', 200)).toBe(1);
  });

  it('lets a lance flown with care destroy a hulk without a scratch', () => {
    const { field, run, ship, warden, now } = facing('hulk', 'lance');
    run(60_000, () => {
      const [s, w] = [ship()!, warden()];
      if (!w) return;
      const [x, y] = [s.x - w.x, s.y - w.y];
      const d = Math.hypot(x, y);
      // Backs off sideways, so as not to run out of room.
      const way = d > 28 ? [-x, -y] : d < 25 ? [x - y, y + x] : [0, 0];
      field.helm('ada', way[0]! / d, way[1]! / d, now());
    });
    expect(warden()).toBeUndefined();
    expect(ship()!.hull).toBe(FITS.lance.hull);
  });

  it('lets longeyes hit before anything can hit back', () => {
    const { field, run, ship, warden } = facing('longeye', 'lance');
    field.steer('ada', POST.x, POST.y);
    while (field.hullOf(ship()!.id) === FITS.lance.hull) run(FIELD_STEP_MS);
    expect(warden()!.hull).toBe(WARDENS.longeye.hull);
    for (const { range } of Object.values(FITS)) expect(WARDENS.longeye.range).toBeGreaterThan(range);
  });

  it('hides lurkers from all but those who come close, their allies, and a runner before it wakes them', () => {
    const { hides, aggro } = WARDENS.lurker;
    /** How far a ship is from the lurker's post when it is first seen, and whether it was still asleep. */
    const meet = (fit: Fit) => {
      const { field, run, ship } = facing('lurker', fit);
      const seen = () => field.view('ada', []).units.find((unit) => unit.id === 'w0');
      expect(seen()).toBeUndefined();
      expect(field.view('ada', [], true).units.some((unit) => unit.id === 'w0')).toBe(true);
      field.steer('ada', POST.x, POST.y);
      while (!seen()) run(FIELD_STEP_MS);
      return Math.hypot(ship()!.x - POST.x, ship()!.y - POST.y);
    };
    expect(meet('runner')).toBeGreaterThan(aggro + 5);
    expect(FITS.runner.sensors * hides!).toBeGreaterThan(aggro);
    for (const fit of ['cutter', 'lance', 'bulwark', 'tender'] as const) expect(meet(fit)).toBeLessThanOrEqual(aggro);
  });

  it('keeps ships from firing at a lurker they have not seen, and hides it again once they are gone', () => {
    // Neutral ships do not wake it: it sees no enemy.
    const field = new Field([POST], 1, undefined, [], [], () => 0, 'lurker');
    field.add('s', 'ada', 100, 0);
    const step = (from: number, ms: number) => {
      for (let t = from + FIELD_STEP_MS; t <= from + ms; t += FIELD_STEP_MS) field.step(t, () => false, () => 'neutral');
    };
    const seen = () => field.view('ada', []).units.some((unit) => unit.id === 'w0');
    field.steer('ada', 30, 0);
    step(0, 8000);
    expect(seen()).toBe(true);
    field.steer('ada', 66, 0);
    step(8000, 8000);
    expect(seen()).toBe(false);
  });
});
