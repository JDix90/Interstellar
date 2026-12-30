import { describe, expect, it } from 'vitest';
import { DEFAULT_LIVERY, ORBIT, type Player, type ServerMessage, type Ship, type Stop } from '@galaxy/shared';
import { alertsOf, groupsOf, pickOne, tideChip } from '../src/hud.ts';
import { GameStore } from '../src/store.ts';

const pilot = (id: string, name: string, more: Partial<Player> = {}): Player => ({ id, name, color: '#fff', livery: { ...DEFAULT_LIVERY }, online: true, credits: 10, income: 5, stock: { ore: 0, fuel: 0, food: 0 }, output: { ore: 0, fuel: 0, food: 0 }, asOf: 0, capital: 'alpha', watch: 0, renown: 0, tideRenown: 0, allies: [], offers: [], ...more });
const ship = (id: string, owner: string, at: string, more: Partial<Ship> = {}): Ship => ({ id, owner, at, journey: null, claim: null, order: { kind: 'guard' }, fit: 'cutter', ...more });
const stops: Stop[] = [{ id: 'alpha', at: 0, lane: null }, { id: 'gamma', at: 9000, lane: null }];
const welcome: Extract<ServerMessage, { type: 'welcome' }> = { type: 'welcome', paused: false, login: null, admin: 'no', map: 0, season: null, found: [], you: 'p1', token: 't', now: 0, pace: 1, players: [pilot('p1', 'Ada'), pilot('p2', 'Bob', { capital: 'beta' })], ships: [ship('s1', 'p1', 'alpha')], builds: [], holdings: [{ system: 'alpha', owner: 'p1', defence: 0, darkAt: null }], rifts: [], relics: [], chronicle: [], natives: false, dangers: false, works: [],
  greats: [], riggers: [], freighters: [],
  piles: [],
  signals: [],
  governors: [],
  readings: [], scans: [], dispatches: false, prototypes: false, foresight: null, pleas: [], log: [], left: null, piracy: { offer: null, mine: null, known: [] }, wardens: [], raiders: [], unrest: [], wild: [], trust: [], tide: { n: 1, origin: null, tremorAt: 50_000, startAt: 70_000, strikes: [], last: null } };
const storeOf = (more: Partial<typeof welcome> = {}): GameStore => {
  const store = new GameStore();
  store.apply({ ...welcome, now: Date.now(), ...more });
  store.nameOfSystem = (id) => id;
  return store;
};
const friendly = (owner: string) => owner === 'p1';

describe('the dock', () => {
  it('puts ships together by where they are, and by the journey they are on', () => {
    const store = storeOf({
      ships: [ship('s1', 'p1', 'alpha'), ship('s2', 'p1', 'beta'), ship('s3', 'p1', 'alpha'), ship('x1', 'p2', 'alpha'), ship('f1', 'p1', 'alpha', { journey: { stops, convoy: 'c1' } }), ship('f2', 'p1', 'alpha', { journey: { stops, convoy: 'c1' } }), ship('f3', 'p1', 'alpha', { journey: { stops } })],
      builds: [{ id: 'b1', owner: 'p1', at: 'delta', fit: 'lance', paid: 50, locked: false, startedAt: 0, doneAt: 10 }],
    });
    expect(groupsOf(store).map((g) => [g.at, g.ships.map((s) => s.id), g.builds.length])).toEqual([[null, ['f1', 'f2'], 0], [null, ['f3'], 0], ['alpha', ['s1', 's3'], 0], ['beta', ['s2'], 0], ['delta', [], 1]]);
  });

  it('counts down ships queued at one system in turn, and keeps them waiting behind one that is held', () => {
    const now = Date.now();
    const build = (id: string, startedAt: number, doneAt: number, owner = 'p1') => ({ id, owner, at: 'alpha', fit: 'cutter' as const, paid: 50, locked: false, startedAt: now + startedAt, doneAt: now + doneAt });
    const store = storeOf({ builds: [build('b2', 8000, 16_000), build('b1', 0, 8000), build('x1', 0, 9000, 'p2')] });
    const states = () => store.queueOf('p1', 'alpha').map((b) => [b.id, Math.round(store.buildState(b).left / 1000), store.buildState(b).queued, store.buildState(b).held]);
    expect(states()).toEqual([['b1', 8, false, null], ['b2', 16, true, null]]);
    // Four seconds past done and still there: the next has its whole eight seconds to go.
    store.now = () => now + 12_000;
    expect(states()).toEqual([['b1', 0, false, 'enemy'], ['b2', 8, true, null]]);
  });

  it('chooses one ship, then adds and leaves out those beside it, and never leaves none', () => {
    const here = ['a', 'b', 'c'];
    expect([...pickOne(new Set(['z']), here, 'a', false)]).toEqual(['a']);
    expect([...pickOne(new Set(['a']), here, 'b', false)]).toEqual(['a', 'b']);
    expect([...pickOne(new Set(['a', 'b']), here, 'a', false)]).toEqual(['b']);
    expect([...pickOne(new Set(['b']), here, 'b', false)]).toEqual(['b']);
    // With Shift, ships elsewhere stay chosen.
    expect([...pickOne(new Set(['z']), here, 'a', true)]).toEqual(['z', 'a']);
  });
});

describe('alerts', () => {
  it('is quiet while all is well', () => {
    expect(alertsOf(storeOf(), friendly)).toEqual([]);
  });

  it('tells of sieges first, then of systems cut off and offers', () => {
    const now = Date.now();
    const store = storeOf({
      players: [pilot('p1', 'Ada'), pilot('p2', 'Bob', { capital: 'beta', offers: ['p1'] })],
      ships: [ship('s1', 'p1', 'alpha'), ship('x1', 'p2', 'gamma', { claim: { startedAt: now, doneAt: now + 60_000 } })],
      holdings: [{ system: 'alpha', owner: 'p1', defence: 0, darkAt: null }, { system: 'gamma', owner: 'p1', defence: 0, darkAt: now + 30_000 }],
    });
    const alerts = alertsOf(store, friendly);
    expect(alerts.map((a) => [a.tone, a.title])).toEqual([['danger', 'gamma is under siege'], ['warn', 'gamma is cut off'], ['info', 'Bob offers an alliance']]);
    expect(alerts[0]!.text).toContain('Bob takes it in 1:00');
    expect(alerts[0]!.system).toBe('gamma');
    expect(alerts[2]!.from).toBe('p2');
  });

  it('warns of enemies on their way to what a sensor array watches', () => {
    const now = Date.now();
    const coming = { stops: [{ id: 'gamma', at: now, lane: null }, { id: 'alpha', at: now + 30_000, lane: null }] };
    const seen = (level: number) => alertsOf(storeOf({
      natives: true, dangers: false,
      ships: [ship('s1', 'p1', 'alpha'), ship('x1', 'p2', 'gamma', { journey: coming }), ship('x2', 'p2', 'gamma', { journey: coming, fit: 'lance' })],
      works: [{ system: 'alpha', works: [{ body: ORBIT, kind: 'sensors', level, doneAt: null, hurt: false, mendsAt: null }], guards: 0, returnsAt: null }],
    }), friendly);
    expect(seen(0)).toEqual([]);
    expect(seen(1)).toMatchObject([{ tone: 'warn', title: 'Enemies on their way to alpha', system: 'alpha' }]);
    expect(seen(1)[0]!.text).toMatch(/^Your sensors see Bob's 1 Cutter and 1 Lance, there in 0:(30|29)\.$/);
  });

  it('counts down two ships at once where a shipyard builds both', () => {
    const now = Date.now();
    const build = (id: string, startedAt: number, doneAt: number) => ({ id, owner: 'p1', at: 'alpha', fit: 'cutter' as const, paid: 50, locked: false, startedAt: now + startedAt, doneAt: now + doneAt });
    const store = storeOf({ builds: [build('b1', 0, 8000), build('b2', 0, 8000), build('b3', 8000, 16_000)] });
    store.now = () => now + 1000;
    expect(store.queueOf('p1', 'alpha').map((b) => [b.id, Math.round(store.buildState(b).left / 1000), store.buildState(b).queued])).toEqual([['b1', 7, false], ['b2', 7, false], ['b3', 15, true]]);
  });

  it('says when there is no capital, and when the server cannot be reached', () => {
    const store = storeOf({ players: [pilot('p1', 'Ada', { capital: null })] });
    expect(alertsOf(store, friendly).map((a) => a.title)).toEqual(['You have no capital']);
    store.link = 'offline';
    expect(alertsOf(store, friendly).map((a) => a.title)).toEqual(['Game server not reachable']);
  });
});

it('counts down to the Tide in the bar, and says nothing when there is none', () => {
  const now = Date.now();
  expect(tideChip(storeOf({ tide: { ...welcome.tide!, tremorAt: now + 60_000 } }), friendly)).toMatch(/^Calm · (1:00|0:59)$/);
  expect(tideChip(storeOf({ tide: { ...welcome.tide!, tremorAt: Number.MAX_SAFE_INTEGER } }), friendly)).toBe('');
});
