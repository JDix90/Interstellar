import { FITS, SPECIALS, type FieldUnit, type FieldView, type Ship } from '@galaxy/shared';
import { describe, expect, it } from 'vitest';
import { isMoment, quarryOf, specialState } from '../src/quarry.ts';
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
const look = (store: GameStore) => quarryOf(store, [...store.field!.units.values()].filter(({ owner }) => owner === null).map(({ id, x, y }) => ({ id, at: { x, y } })), new Set(['s1']), 'longeye');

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
