import { describe, expect, it } from 'vitest';
import type { Letter, Player, Regard } from '@galaxy/shared';
import { feelingNote, letterRows } from '../src/letters.ts';
import { GameStore } from '../src/store.ts';

const MINUTE = 60_000;
const letter = (id: number, more: Partial<Letter> = {}): Letter => ({ id, from: 'p1', name: 'Halloran', at: 0, topic: 'helped', text: 'Thank you.', system: 'here', until: null, answer: null, read: true, ...more });

describe('letters as they are listed', () => {
  it('are the latest first, with who wrote them and when', () => {
    expect(letterRows([letter(1), letter(3, { at: 9 * MINUTE }), letter(2)], 10 * MINUTE).map(({ id, title }) => [id, title])).toEqual([[3, 'Halloran · 1 min ago'], [2, 'Halloran · 10 min ago'], [1, 'Halloran · 10 min ago']]);
  });

  it('have two answers while there is something to answer, and say what came of it', () => {
    const asks = letter(1, { topic: 'den', until: 5 * MINUTE, read: false });
    const row = (more: Partial<Letter>, now: number) => letterRows([{ ...asks, ...more }], now)[0]!;
    expect(row({}, 0)).toMatchObject({ answers: ['I’ll come', 'Not now'], after: null, show: null, unread: true });
    expect(row({}, 5 * MINUTE)).toMatchObject({ answers: null, after: 'You did not answer.', show: null });
    expect(row({ answer: 0, reply: 'Good.', promise: 'open' }, MINUTE)).toMatchObject({ answers: null, after: 'Good.', show: 'here' });
    expect(row({ answer: 0, reply: 'Well done.', promise: 'kept' }, MINUTE)).toMatchObject({ answers: null, after: 'Well done.', show: null });
    expect(letterRows([letter(1)], 0)[0]).toMatchObject({ answers: null, after: null, show: null });
    // Somebody’s ships on their way are worth going to for a while.
    expect(letterRows([letter(1, { topic: 'warning' })], MINUTE)[0]!.show).toBe('here');
    expect(letterRows([letter(1, { topic: 'warning' })], 60 * MINUTE)[0]!.show).toBeNull();
  });
});

describe('how a character feels', () => {
  const players = new Map([['p1', { id: 'p1', name: 'Quill', character: 'quill' } as Player], ['p2', { id: 'p2', name: 'Bob' } as Player]]);
  const note = (regard?: Regard) => feelingNote({ players, regards: new Map(regard ? [['p1', regard]] : []) }, 'p1');

  it('is who they are until there is something to say, and nothing for anybody else', () => {
    expect(feelingNote({ players, regards: new Map() }, 'p2')).toBeNull();
    expect(note()).toEqual(note({ from: 'p1', feeling: 'neutral', why: null }));
    expect(note()!.text).toMatch(/free peoples/);
    expect(note({ from: 'p1', feeling: 'wary', why: 'You broke your alliance.' })).toEqual({ text: 'Wary. You broke your alliance.', tone: 'bad' });
    expect(note({ from: 'p1', feeling: 'friend', why: null })).toEqual({ text: 'Friend.', tone: 'good' });
  });
});

describe('the store', () => {
  it('keeps what it is sent, and what has been read stays read', () => {
    const store = new GameStore();
    store.apply({ type: 'letter', letter: letter(1, { read: false }) });
    store.apply({ type: 'regard', regard: { from: 'p1', feeling: 'wary', why: null } });
    expect(store.regards.get('p1')!.feeling).toBe('wary');
    store.lettersRead();
    expect(store.letters.get(1)!.read).toBe(true);
    for (let id = 2; id < 40; id++) store.apply({ type: 'letter', letter: letter(id) });
    expect(store.letters.size).toBe(20);
    expect(store.letters.has(39) && !store.letters.has(19)).toBe(true);
  });
});
