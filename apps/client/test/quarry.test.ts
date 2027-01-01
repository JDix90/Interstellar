import { FITS, OPEN_SPACE, SPECIALS, type Dust, type Ground, type GreatWreck, type FieldUnit, type FieldView, type Ship } from '@galaxy/shared';
import { describe, expect, it } from 'vitest';
import { isMoment, quarryOf, specialState, type Quarry } from '../src/quarry.ts';
import { GameStore } from '../src/store.ts';

const unit = (id: string, x: number, more: Partial<FieldUnit> = {}): FieldUnit => ({ id, owner: id.startsWith('s') ? 'p1' : null, x, y: 0, hull: 50, max: 100, aim: null, heading: 0, burn: false, mends: null, special: false, wait: 0, target: null, ...more });
const cutter: Ship = { id: 's1', owner: 'p1', at: 'alpha', journey: null, claim: null, order: { kind: 'guard' }, fit: 'cutter' };

/** A field with what is in it now, and what was a tenth of a second ago. */
function seen(units: FieldUnit[], before = units): GameStore {
  const store = new GameStore();
  store.ships.set('s1', cutter);
  const of = (list: FieldUnit[]) => new Map(list.map((one) => [one.id, one]));
  store.field = { system: 'alpha', at: 1100, prevAt: 1000, units: of(units), prev: of(before), shells: [], sites: [] as FieldView['sites'], roused: false, truce: false, hidden: 0, echo: null, over: null } as GameStore['field'];
  return store;
}
const look = (store: GameStore, ground: Ground = OPEN_SPACE, last: Quarry | null = null) => quarryOf(store, [...store.field!.units.values()].filter(({ owner }) => owner === null).map(({ id, x, y }) => ({ id, at: { x, y } })), new Set(['s1']), 'longeye', ground, last);

describe('what the ships are up against', () => {
  const { range } = FITS.cutter;

  it('is the nearest enemy, by name, with what it has left', () => {
    const store = seen([unit('s1', 0), unit('w1', 60), unit('r2', 90, { craft: 'brute' })]);
    expect(look(store)).toMatchObject({ id: 'w1', name: 'Longeye', hull: 50, max: 100, state: 'far', text: 'Out of range' });
    expect(look(seen([unit('s1', 0)]))).toBeNull();
  });

  it('is what they were sent after, or are firing at, before anything nearer', () => {
    expect(look(seen([unit('s1', 0, { target: 'r2' }), unit('w1', 60), unit('r2', 90, { craft: 'brute' })]))).toMatchObject({ id: 'r2', name: 'Brute' });
    expect(look(seen([unit('s1', 0, { aim: 'r2' }), unit('w1', 10), unit('r2', 20)]))).toMatchObject({ name: 'Raider', state: 'firing', text: 'Firing' });
  });

  it('says how long until it is in range, when they are closing in', () => {
    // A unit nearer in a tenth of a second: ten units a second.
    const closing = seen([unit('s1', 1), unit('w1', 1 + range + 30)], [unit('s1', 0), unit('w1', 1 + range + 30)]);
    expect(look(closing)).toMatchObject({ state: 'closing', text: 'In range in 3 s' });
    const leaving = seen([unit('s1', 0), unit('w1', range + 30)], [unit('s1', 1), unit('w1', range + 30)]);
    expect(look(leaving)).toMatchObject({ state: 'far', seconds: null });
    expect(look(seen([unit('s1', 0), unit('w1', range - 1)]))).toMatchObject({ state: 'near', text: 'In range' });
  });
});

describe('the places there are to fight in', () => {
  const { range } = FITS.cutter;
  const wreck = (x: number): GreatWreck => ({ kind: 'wreck', x, y: 0, heading: Math.PI / 2, r: 15 });
  const dust = (x: number): Dust => ({ kind: 'dust', x, y: 0, r: 18, puffs: [{ x, y: 0, r: 18 }] });

  it('says when a wreck is in the way of what is in range', () => {
    const store = seen([unit('s1', 0), unit('r2', range - 4)]);
    expect(look(store, { ...OPEN_SPACE, places: [wreck(8)] })).toMatchObject({ state: 'far', text: 'No clear shot' });
    expect(look(store, { ...OPEN_SPACE, places: [wreck(-8)] })).toMatchObject({ state: 'near', text: 'In range' });
  });

  it('says when ships in hiding are holding their fire', () => {
    expect(look(seen([unit('s1', 0, { hidden: true }), unit('r2', range - 4)]))).toMatchObject({ state: 'far', text: 'Holding fire' });
    expect(look(seen([unit('s1', 0, { hidden: true, target: 'r2' }), unit('r2', range - 4)]))).toMatchObject({ state: 'near', text: 'In range' });
  });

  it('says where something they were sent after has gone, and what it was', () => {
    const before = look(seen([unit('s1', 0, { target: 'r2' }), unit('r2', 50, { craft: 'darter' })]))!;
    const gone = seen([unit('s1', 0, { target: 'r2' }), unit('w1', 90)]);
    expect(look(gone, { ...OPEN_SPACE, places: [dust(72)] }, before)).toMatchObject({ id: 'r2', name: 'Darter', text: 'Lost in the dust' });
    expect(look(gone, OPEN_SPACE, before)).toMatchObject({ id: 'r2', text: 'Out of sight' });
    // Once they give up, it is whatever else there is.
    expect(look(seen([unit('s1', 0), unit('w1', 90)]), OPEN_SPACE, before)).toMatchObject({ id: 'w1' });
  });

  it('says when raiders would be looking into the sun', () => {
    const ground = { ...OPEN_SPACE, sun: { x: -100, y: 0 } };
    // Out in the outskirts, with the ship between the raider and the sun.
    const at = (raider: Partial<FieldUnit>, x = 130) => seen([unit('s1', x), unit('r2', 180, { craft: 'raider', ...raider })]);
    expect(look(at({}), ground)).toMatchObject({ state: 'far', text: 'Sun behind you' });
    expect(look(at({ aim: 's1' }), ground)).toMatchObject({ text: 'Out of range' });
    expect(look(at({ heading: Math.PI, burn: true }), ground)).toMatchObject({ text: 'Out of range' });
    expect(look(at({}), { ...ground, sun: { x: 0, y: 400 } })).toMatchObject({ text: 'Out of range' });
  });
});

describe('a special', () => {
  it('is at work, then has to wait, then is ready', () => {
    const { waitMs, lastsMs } = SPECIALS.cutter;
    expect(specialState('cutter', waitMs / 1000)).toEqual({ state: 'active', seconds: lastsMs / 1000 });
    expect(specialState('cutter', (waitMs - lastsMs) / 1000)).toMatchObject({ state: 'waiting' });
    expect(specialState('cutter', 0)).toEqual({ state: 'ready', seconds: 0 });
  });

  it('is worth using with something in range, or for a Bulwark when it is hit', () => {
    const near = look(seen([unit('s1', 0), unit('w1', 5)]));
    const far = look(seen([unit('s1', 0), unit('w1', 80)]));
    expect([isMoment('cutter', near, false, false), isMoment('cutter', far, false, false), isMoment('cutter', null, false, false)]).toEqual([true, false, false]);
    expect([isMoment('bulwark', near, false, false), isMoment('bulwark', near, true, false), isMoment('tender', null, false, true)]).toEqual([false, true, true]);
  });
});
