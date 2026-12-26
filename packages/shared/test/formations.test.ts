import { describe, expect, it } from 'vitest';
import { FIELD_STEP_MS, FITS, FORMATION_IDS, Field, SHELL_RADIUS, SPACING, WARDENS, formUp, formationOf, formationsFor, parseClientMessage, placesIn, type Fit } from '../src/index.ts';

/** Ships of ada's, put where they are wanted, with a clock. */
function squadron(ships: [id: string, fit: Fit, x: number, y: number][], posts: { x: number; y: number }[] = []) {
  const field = new Field(posts, posts.length);
  for (const [id, fit, x, y] of ships) {
    field.add(id, 'ada', FITS[fit].hull, 0, () => false, fit);
    Object.assign((field as unknown as { ships: Map<string, object> }).ships.get(id)!, { x, y, vx: 0, vy: 0 });
  }
  for (const [id, , x, y] of ships) field.steer('ada', x, y, [id]);
  let t = 0;
  const run = (ms: number) => {
    for (const end = t + ms; t < end; ) {
      t += FIELD_STEP_MS;
      field.attend('ada', t);
      field.step(t);
    }
  };
  const at = (id: string) => field.frame().find((unit) => unit.id === id)!;
  return { field, run, at, now: () => t };
}
const gap = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

describe('formations', () => {
  it('are offered by how many ships there are', () => {
    expect([1, 2, 3, 4, 5, 10].map((n) => formationsFor(n).length)).toEqual([0, 2, 3, 4, 5, 5]);
    expect(formationsFor(2)).toEqual(['line', 'column']);
    // One that has lost ships flies the nearest thing to what it was.
    expect([formationOf('circle', 4), formationOf('shield', 3), formationOf('wedge', 2), formationOf('column', 2)]).toEqual(['wedge', 'wedge', 'line', 'column']);
  });

  it('have a place for every ship, round the middle, with room between them', () => {
    expect(SPACING).toBeGreaterThan(SHELL_RADIUS);
    for (const id of FORMATION_IDS) {
      for (let n = 0; n <= 10; n++) {
        for (let inside = 0; inside <= n; inside++) {
          const places = placesIn(id, n, inside).map(({ ahead, side }) => ({ x: ahead, y: side }));
          expect(places).toHaveLength(n);
          expect(Math.abs(places.reduce((sum, { x }) => sum + x, 0))).toBeLessThan(0.001);
          // An odd ship out leaves an arrow or a second row a little to one side.
          expect(Math.abs(places.reduce((sum, { y }) => sum + y, 0) / (n || 1))).toBeLessThan(SPACING / 2);
          for (const [i, a] of places.entries()) for (const b of places.slice(i + 1)) expect(gap(a, b)).toBeGreaterThanOrEqual(SPACING - 0.001);
        }
      }
    }
  });

  it('put the tough in front and tenders at the back', () => {
    const ships = (['tender', 'lance', 'cutter', 'bulwark'] as const).map((fit, i) => ({ fit, x: i, y: 0 }));
    const order = (id: 'column' | 'shield' | 'wedge') => [...formUp(ships, id, 0)].sort(([, a], [, b]) => b.x - a.x).map(([ship]) => ship.fit);
    expect(order('column')).toEqual(['bulwark', 'cutter', 'lance', 'tender']);
    expect(new Set(order('shield').slice(0, 2))).toEqual(new Set(['bulwark', 'cutter']));
    expect(order('wedge')[0]).toBe('bulwark');
    // In a ring, a tender goes inside.
    const ring = formUp([...ships, { fit: 'cutter' as const, x: 9, y: 9 }], 'circle', 1);
    expect(ring.get(ships[0]!)).toEqual({ x: expect.closeTo(0), y: expect.closeTo(0) });
  });

  it('keep ships from crossing each other when they are already in place', () => {
    const ships = [{ fit: 'cutter' as const, x: 0, y: -SPACING }, { fit: 'cutter' as const, x: 0, y: 0 }, { fit: 'cutter' as const, x: 0, y: SPACING }];
    for (const [ship, place] of formUp(ships, 'line', 0)) expect(gap(ship, place)).toBeCloseTo(0);
  });
});

describe('flying in formation', () => {
  it('faces the way it was sent, and keeps its shape', () => {
    const { field, run, at } = squadron([['a', 'cutter', 60, 0], ['b', 'cutter', 60, 7], ['c', 'bulwark', 60, 14]]);
    field.steer('ada', -20, 7, undefined, 'column');
    run(20_000);
    expect(at('c').x).toBeLessThan(at('a').x);
    expect(at('c').x).toBeLessThan(at('b').x);
    for (const id of ['a', 'b', 'c']) expect(at(id).y).toBeCloseTo(7, 0);
    // Moved a little, it does not wheel about, and it remembers the shape.
    field.steer('ada', -20, 12);
    run(8000);
    for (const id of ['a', 'b', 'c']) expect(at(id).y).toBeCloseTo(12, 0);
  });

  it('forms up where most ships are', () => {
    const { field, run, at } = squadron([['a', 'cutter', 0, 0], ['b', 'cutter', 8, 0], ['far', 'cutter', 60, 40]]);
    expect(field.form('ada', 'wedge')).toBe(true);
    run(15_000);
    for (const id of ['a', 'b', 'far']) expect(gap(at(id), { x: 4, y: 0 })).toBeLessThan(14);
    expect(gap(at('far'), at('a'))).toBeLessThan(SPACING * 2);
    expect(field.form('bob', 'wedge')).toBe(false);
  });

  it('brings back the one of two that was sent off, however it was sent', () => {
    for (const [stays, goes] of [['a', 'b'], ['b', 'a']] as const) {
      const { field, run, at, now } = squadron([['a', 'cutter', 0, 0], ['b', 'cutter', 0, 7]]);
      const home = at(stays);
      field.steer('ada', 50, 30, [goes]);
      run(6000);
      field.helm('ada', 1, 0, now(), [goes]);
      run(1000);
      expect(gap(at(goes), home)).toBeGreaterThan(30);
      field.form('ada', 'line');
      run(15_000);
      expect(gap(at(stays), home)).toBeLessThan(SPACING);
      expect(gap(at(goes), at(stays))).toBeCloseTo(SPACING, 0);
    }
  });

  it('forms up only the ships named', () => {
    const { field, run, at } = squadron([['a', 'cutter', 0, 0], ['b', 'cutter', 30, 0], ['c', 'cutter', 60, 0]]);
    field.form('ada', 'column', ['a', 'b']);
    run(12_000);
    expect(gap(at('a'), at('b'))).toBeCloseTo(SPACING, 0);
    expect(at('c')).toMatchObject({ x: 60, y: 0 });
  });

  it('has ships after one enemy hold off at their own distance, clear of each other', () => {
    const { field, run, at } = squadron([['a', 'cutter', 60, 0], ['b', 'cutter', 67, 0], ['c', 'cutter', 74, 0]], [{ x: 0, y: 0 }]);
    field.pursue('ada', 'w0');
    let settled = 0;
    while (field.wardens.length > 0) {
      field.settle('wardens', new Map([['w0', WARDENS.sentry.hull]]));
      for (const id of ['a', 'b', 'c']) field.setHull(id, 100);
      run(FIELD_STEP_MS);
      if (++settled > 200) break;
    }
    const foe = at('w0');
    for (const id of ['a', 'b', 'c']) expect(Math.abs(gap(at(id), foe) - FITS.cutter.standoff)).toBeLessThan(2);
    expect(gap(at('a'), at('b'))).toBeGreaterThan(SPACING * 0.7);
    expect(gap(at('b'), at('c'))).toBeGreaterThan(SPACING * 0.7);
    expect(gap(at('a'), at('c'))).toBeGreaterThan(SPACING * 0.7);
  });
});

describe('messages about formations', () => {
  it('are taken only when they make sense', () => {
    const parse = (message: object) => parseClientMessage(JSON.stringify(message));
    expect(parse({ type: 'form', system: 's', formation: 'wedge', ships: ['a'] })).toEqual({ type: 'form', system: 's', formation: 'wedge', ships: ['a'] });
    expect(parse({ type: 'form', system: 's', formation: 'toString' })).toBeNull();
    expect(parse({ type: 'form', system: 's' })).toBeNull();
    expect(parse({ type: 'steer', system: 's', x: 1, y: 2, formation: 'circle' })).toEqual({ type: 'steer', system: 's', x: 1, y: 2, formation: 'circle' });
    expect(parse({ type: 'steer', system: 's', x: 1, y: 2, formation: 'blob' })).toBeNull();
    expect(parse({ type: 'helm', system: 's', x: 1, y: 0, formation: 'line' })).toEqual({ type: 'helm', system: 's', x: 1, y: 0 });
  });
});
