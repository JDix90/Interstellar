import { describe, expect, it } from 'vitest';
import { UNMANNED, type Rigger, type Work } from '@galaxy/shared';
import { rigNote, rigsAt } from '../src/rigs.ts';
import { GameStore } from '../src/store.ts';

const rigger = (id: string, more: Partial<Rigger> = {}): Rigger => ({ id, owner: 'p1', at: 'alpha', journey: null, job: null, ...more });
const job = { system: 'alpha', body: 2, kind: 'mine' as const };
const mine = (doneAt: number): Work => ({ body: 2, kind: 'mine', level: 0, doneAt, hurt: false, mendsAt: null, site: { left: 60_000, whole: 60_000, since: Date.now(), speed: doneAt === UNMANNED ? 0 : 0.5, by: 'riggers' } });

/** A pilot with these Riggers, and something being built at Alpha. */
function having(riggers: Rigger[], works: Work[] = []): GameStore {
  const store = new GameStore();
  store.you = 'p1';
  for (const one of riggers) store.riggers.set(one.id, one);
  if (works.length > 0) store.works.set('alpha', { system: 'alpha', works, guards: 0, returnsAt: null });
  return store;
}

describe('Riggers in a system', () => {
  it('are this pilot\'s own that are there, the free ones first', () => {
    const under = { from: 'beta', startedAt: 0, stops: [{ id: 'alpha', at: 9e15 }] } as unknown as Rigger['journey'];
    const store = having([rigger('k_1', { job }), rigger('k_3'), rigger('k_2'), rigger('k_4', { at: 'beta' }), rigger('k_5', { owner: 'p2' }), rigger('k_6', { journey: under })]);
    expect(rigsAt(store, 'alpha').map(({ id }) => id)).toEqual(['k_2', 'k_3', 'k_1']);
  });

  it('say what they are doing, and where to look for it', () => {
    const busy = rigger('k_1', { job });
    const store = having([busy], [mine(Date.now() + 89_500)]);
    expect(rigNote(store, busy, 'Click')).toEqual({ text: 'Building a mine, 1:30 left.', body: 2 });
    expect(rigNote(having([busy], [mine(UNMANNED)]), busy, 'Click')).toEqual({ text: 'Building a mine.', body: 2 });
    expect(rigNote(store, rigger('k_2'), 'Tap')).toEqual({ text: 'Free. Tap a world to build there.', body: null });
  });

  it('tell whoever tries to fly one that it flies itself', () => {
    expect(rigNote(having([]), rigger('k_2'), 'Click', true).text).toBe('Riggers fly themselves. Click a world to build there.');
    expect(rigNote(having([]), rigger('k_1', { job }), 'Click', true).text).toBe('Riggers fly themselves. Building a mine.');
  });
});
