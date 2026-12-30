import { describe, expect, it } from 'vitest';
import { DEFAULT_LIVERY, type Freighter, type Player, type ServerMessage, type Ship, type StarSystem } from '@galaxy/shared';
import { freightCard } from '../src/freight.ts';
import { alertsOf, escortable } from '../src/hud.ts';
import { missionOf } from '../src/mission.ts';
import { GameStore } from '../src/store.ts';

const none = { ore: 0, fuel: 0, food: 0 };
const pilot = (id: string, name: string): Player => ({ id, name, color: '#fff', livery: { ...DEFAULT_LIVERY }, online: true, credits: 10, income: 5, stock: none, output: { ore: 1, fuel: 0, food: 0 }, asOf: 0, capital: 'home', watch: 0, renown: 0, tideRenown: 0, allies: [], offers: [] });
const ship = (id: string, at: string, more: Partial<Ship> = {}): Ship => ({ id, owner: 'p1', at, journey: null, claim: null, order: { kind: 'guard' }, fit: 'cutter', ...more });
const freighter = (more: Partial<Freighter> = {}): Freighter => ({ id: 'f_1', owner: 'p1', home: 'mine', at: 'mine', journey: null, cargo: none, back: false, since: Date.now(), until: Date.now() + 30_000, raid: null, ...more });
const holding = (system: string, owner: string) => ({ system, owner, defence: 0, darkAt: null });
const welcome: Extract<ServerMessage, { type: 'welcome' }> = { type: 'welcome', paused: false, login: null, admin: 'no', map: 0, season: null, found: [], you: 'p1', token: 't', now: 0, pace: 1, players: [pilot('p1', 'Ada'), pilot('p2', 'Bob')], ships: [], builds: [], holdings: [holding('home', 'p1'), holding('mine', 'p1'), holding('theirs', 'p2')], rifts: [], relics: [], chronicle: [], natives: true, dangers: false, works: [], greats: [], riggers: [], freighters: [], piles: [],
  signals: [],
  governors: [],
  readings: [], scans: [], dispatches: false, prototypes: false, foresight: null, pleas: [], log: [], left: null, piracy: { offer: null, mine: null, known: [] }, wardens: [], raiders: [], unrest: [], wild: [], trust: [], tide: { n: 1, origin: null, tremorAt: 5e12, startAt: 6e12, strikes: [], last: null } };
const storeOf = (more: Partial<typeof welcome> = {}): GameStore => {
  const store = new GameStore();
  store.apply({ ...welcome, now: Date.now(), ...more });
  store.nameOfSystem = (id) => id;
  return store;
};
const friendly = (owner: string) => owner === 'p1';
const cargo = { ore: 40, fuel: 12, food: 0 };
const way = (from: string, to: string) => ({ stops: [{ id: from, at: Date.now() - 1000, lane: null }, { id: to, at: Date.now() + 9000, lane: null }] });
const raided = freighter({ cargo, raid: { from: 'den', left: 2 }, until: Date.now() + 32_000 });

describe('the store', () => {
  it('follows freighters and what waits for them', () => {
    const store = storeOf({ freighters: [freighter()], piles: [{ system: 'mine', stock: { ore: 5, fuel: 0, food: 0 }, output: { ore: 2, fuel: 0, food: 1 }, asOf: Date.now() }, { system: 'theirs', stock: cargo, output: { ore: 9, fuel: 0, food: 0 }, asOf: 0 }] });
    expect(store.freighterOf('mine')?.id).toBe('f_1');
    expect(store.freighterOf('home')).toBeNull();
    expect(Math.floor(store.waitingAt('mine').ore)).toBe(5);
    expect(store.waitingAt('home')).toEqual(none);
    // What her other system makes is hers too; what Bob's makes is not.
    expect(store.myMaking).toEqual({ ore: 3, fuel: 0, food: 1 });
    store.apply({ type: 'delta', now: Date.now(), freighters: [freighter({ cargo, journey: way('mine', 'home') })], piles: [{ system: 'mine', stock: none, output: none, asOf: Date.now() }] } as unknown as ServerMessage);
    expect(store.myFreight).toEqual({ waiting: none, aboard: cargo });
    expect(store.freightersAt('mine')).toEqual([]);
    store.apply({ type: 'delta', now: Date.now(), retired: ['f_1'] } as unknown as ServerMessage);
    expect(store.freighters.size).toBe(0);
  });
});

describe('the card of a freighter', () => {
  const card = (it: Freighter, ships: Ship[] = [ship('s1', 'home')]) => freightCard(storeOf({ freighters: [it], ships }), it, ships, friendly);

  it('says what one of hers is doing, and offers to escort it', () => {
    expect(card(freighter()).text).toBe('Loading at mine, where nothing is waiting. It sets out in 0:30.');
    expect(card(freighter({ cargo, journey: way('mine', 'home') })).text).toMatch(/^Carrying 40 ore and 12 fuel from mine to home\. There in 0:0[89]\.$/);
    expect(card(freighter({ cargo, at: 'home' })).text).toBe('Unloading 40 ore and 12 fuel at home.');
    expect(card(freighter({ back: true, at: 'home', journey: way('home', 'mine') })).text).toContain('On its way back to mine, empty.');
    expect(card(raided).text).toMatch(/2 Raiders take its 40 ore and 12 fuel in 0:3\d unless they are driven off/);
    expect(card(freighter()).action).toMatchObject({ kind: 'escort', label: 'Escort it with 1 Cutter', enabled: true });
    expect(card(freighter(), []).action).toMatchObject({ kind: 'escort', enabled: false, why: 'Choose ships first.' });
    expect(card(freighter(), [ship('s1', 'home', { order: { kind: 'escort', of: 'mine' } })]).action).toMatchObject({ label: 'Escorting it', enabled: false });
  });

  it("offers to rob a rival's only while it is on its way with something aboard", () => {
    const theirs = (more: Partial<Freighter>) => freighter({ owner: 'p2', home: 'theirs', at: 'theirs', ...more });
    const laden = theirs({ cargo, journey: way('theirs', 'capital') });
    expect(card(laden)).toMatchObject({ title: "Bob's freighter", action: { kind: 'rob', label: 'Rob it with 1 Cutter', enabled: true } });
    expect(card(laden, [ship('s1', 'home', { journey: way('home', 'mine') })]).action).toMatchObject({ enabled: false, why: 'Choose ships that are docked first.' });
    expect(card(laden, [ship('s1', 'home', { journey: { ...way('home', 'mine'), prey: 'f_1' } })]).action).toMatchObject({ enabled: false, why: '1 Cutter is on the way to meet it.' });
    expect(card(theirs({ back: true, journey: way('capital', 'theirs') })).action).toMatchObject({ enabled: false, why: 'It is empty.' });
    expect(card(theirs({})).action).toMatchObject({ enabled: false });
  });
});

describe('a raid', () => {
  it('is an alert, with a way in only when ships are there to fly', () => {
    const away = alertsOf(storeOf({ freighters: [raided], ships: [ship('s1', 'home')] }), friendly);
    expect(away).toMatchObject([{ tone: 'danger', title: 'Raiders have stopped your freighter', system: 'mine', enter: false }]);
    const there = alertsOf(storeOf({ freighters: [raided], ships: [ship('s1', 'mine')] }), friendly);
    expect(there[0]!.enter).toBe(true);
    // The alert is drawn anew when that changes.
    expect(there[0]!.key).not.toBe(away[0]!.key);
    expect(alertsOf(storeOf({ freighters: [{ ...raided, owner: 'p2' }] }), friendly)).toEqual([]);
  });

  it('is the goal in the system it happens in, whether or not ships are there', () => {
    const system = { id: 'mine', name: 'mine', economy: 'mining', position: { x: 0, y: 0 } } as unknown as StarSystem;
    const look = (ships: Ship[]) => {
      const store = storeOf({ freighters: [raided], ships });
      store.raidersOf = (id) => ({ system: id, left: 0, den: false });
      return missionOf(store, system, friendly);
    };
    expect(look([ship('s1', 'mine')])).toMatchObject({ title: 'Save your freighter', tone: 'danger', goals: [{ text: 'Destroy the raiders', value: '2 left', state: 'now' }] });
    expect(look([]).line).toContain('Send ships here');
  });
});

it('escorts the freighter of the system selected, or else of the one all the ships are at', () => {
  const store = storeOf({ freighters: [freighter()] });
  expect(escortable(store, [ship('s1', 'home')], 'mine')).toBe('mine');
  expect(escortable(store, [ship('s1', 'mine')], null)).toBe('mine');
  expect(escortable(store, [ship('s1', 'mine'), ship('s2', 'home')], null)).toBeNull();
  expect(escortable(store, [ship('s1', 'home')], 'theirs')).toBeNull();
  expect(escortable(store, [], 'mine')).toBeNull();
});
