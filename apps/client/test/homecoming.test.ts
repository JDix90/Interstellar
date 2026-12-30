import { describe, expect, it } from 'vitest';
import { noStock, type LogEntry, type Player, type ServerMessage, type Ship } from '@galaxy/shared';
import { homecoming, ownHistory } from '../src/homecoming.ts';
import { GameStore } from '../src/store.ts';

const HOUR = 3_600_000;
const entry = (id: number, change: Partial<LogEntry> = {}): LogEntry => ({ id, at: Date.now() - id * 60_000, text: `Entry ${id}.`, system: null, tone: null, times: 1, unread: true, ...change });

function store(change: Partial<Extract<ServerMessage, { type: 'welcome' }>> = {}): GameStore {
  const now = Date.now();
  const me: Player = { id: 'ada', name: 'Ada', color: '#fff', livery: null as never, online: true, credits: 900, income: 0, stock: { ore: 50, fuel: 20, food: 20 }, output: noStock(), asOf: now, watch: 0, capital: 'a', renown: 4, tideRenown: 0, allies: [], offers: [] };
  const ship: Ship = { id: 's1', owner: 'ada', at: 'a', journey: null, claim: null, order: { kind: 'guard' }, fit: 'cutter' };
  const game = new GameStore((id) => id.toUpperCase());
  game.link = 'online';
  game.apply({ type: 'welcome', you: 'ada', token: 't', login: null, admin: 'no', now, paused: false, pace: 1, players: [me], ships: [ship], builds: [], holdings: [{ system: 'a', owner: 'ada', defence: 0, darkAt: null }], rifts: [], tide: null as never, relics: [], chronicle: [], wardens: [], raiders: [], unrest: [], wild: [], works: [], greats: [], piles: [], freighters: [], riggers: [], signals: [], readings: [], governors: [], trust: [], scans: [], dispatches: false, prototypes: false, foresight: null, pleas: [], log: [], left: null, piracy: { mine: null, offer: false, dens: [] } as never, found: [], season: null, map: 1, ...change } as never);
  return game;
}
const left = (ago: number, change = {}) => ({ at: Date.now() - ago, systems: 2, ships: 3, credits: 700, renown: 1, stock: { ore: 60, fuel: 20, food: 20 }, ...change });

describe('coming back', () => {
  it('needs no page for a moment’s absence, or a short one in which nothing happened', () => {
    expect(homecoming(store())).toBeNull();
    expect(homecoming(store({ left: left(2 * 60_000), log: [entry(1), entry(2)] }))).toBeNull();
    expect(homecoming(store({ left: left(20 * 60_000) }))).toBeNull();
    expect(homecoming(store({ left: left(2 * HOUR) }))).not.toBeNull();
    expect(homecoming(store({ left: left(20 * 60_000), log: [entry(1)] }))).not.toBeNull();
  });

  it('says how long it was, what was lost and what has changed, with losses first', () => {
    const back = homecoming(store({ left: left(48 * HOUR), log: [entry(5), entry(4, { tone: 'good' }), entry(3, { tone: 'bad' }), entry(2, { unread: false })] }))!;
    expect(back.title).toBe('Welcome back, Ada');
    expect(back.text).toContain('You lost a system, and hold the rest.');
    expect(back.changes.map(({ name, text, tone }) => [name, text, tone])).toEqual([['Systems', '2 → 1', 'bad'], ['Ships', '3 → 1', 'bad'], ['Renown', '+3', 'good'], ['Credits', '+200', 'good'], ['Ore', '−10', 'bad']]);
    expect(back.news.map(({ id }) => id)).toEqual([3, 4, 5]);
  });

  it('is over once it has been read', () => {
    const game = store({ left: left(2 * HOUR), log: [entry(1)] });
    game.haveRead();
    expect(homecoming(game)).toBeNull();
    expect(game.log).toHaveLength(1);
  });
});

describe('the history of one pilot', () => {
  it('puts their log and what the chronicle says of them together, each thing once', () => {
    const at = Date.now() - 5000;
    const written = (id: number, system: string | null, who: string | null, when = at) => ({ id, at: when, kind: 'conquest' as const, text: `Chronicle ${id}.`, system, who });
    const game = store({ log: [entry(1, { at, system: 'a', text: 'It held.' })], chronicle: [written(1, 'a', 'ada', at + 100), written(2, null, 'ada', at + 200), written(3, 'z', 'bob')] });
    expect(ownHistory(game).map(({ text }) => text)).toEqual(['It held.', 'Chronicle 2.']);
  });
});
