import { describe, expect, it } from 'vitest';
import { CHRONICLE_OWN, CHRONICLE_SENT, chronicleFor, concerns, type ChronicleEntry, type Reader } from '../src/chronicle.ts';

const entry = (id: number, more: Partial<ChronicleEntry> = {}): ChronicleEntry => ({ id, at: id, kind: 'conquest', text: 'Somebody did something.', system: null, who: null, ...more });
const ann: Reader = { id: 'p1', name: 'Ann', allies: ['p2'], holds: (system) => system === 'vega' };

describe('the chronicle as one player reads it', () => {
  it('has what they and their allies did, what happened where they hold the system, and what names them', () => {
    expect(concerns(entry(1, { who: 'p1' }), ann)).toBe(true);
    expect(concerns(entry(1, { who: 'p2' }), ann)).toBe(true);
    expect(concerns(entry(1, { who: 'p3' }), ann)).toBe(false);
    expect(concerns(entry(1, { system: 'vega' }), ann)).toBe(true);
    expect(concerns(entry(1, { who: 'p3', text: "Bob took Lyra, Ann's capital." }), ann)).toBe(true);
    // Not somebody whose name only begins like theirs.
    expect(concerns(entry(1, { who: 'p3', text: 'Annabel took Lyra.' }), ann)).toBe(false);
  });

  it('is the latest of everything, and older entries only if they are about them', () => {
    const all = Array.from({ length: 300 }, (_, i) => entry(i + 1, { who: i % 2 === 0 ? 'p1' : 'p3' }));
    const theirs = chronicleFor(all, ann);
    expect(theirs).toHaveLength(CHRONICLE_SENT + CHRONICLE_OWN);
    expect(theirs.slice(0, CHRONICLE_OWN).every(({ who }) => who === 'p1')).toBe(true);
    expect(theirs.map(({ id }) => id)).toEqual(theirs.map(({ id }) => id).sort((a, b) => a - b));
    expect(chronicleFor(all, null)).toEqual(all.slice(-CHRONICLE_SENT));
    // One more pushes out the oldest, and no other of their own.
    expect(chronicleFor([...theirs, entry(301)], ann).filter(({ who }) => who === 'p1')).toHaveLength(CHRONICLE_OWN + CHRONICLE_SENT / 2 - 1);
  });
});
