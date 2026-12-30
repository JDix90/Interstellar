import { describe, expect, it } from 'vitest';
import { DEFAULT_LIVERY, detour, type FieldUnit, type Player, type ServerMessage, type Ship, type Signal, type Site, type SignalKind, type Work } from '@galaxy/shared';
import { alertsOf, groupsOf } from '../src/hud.ts';
import { signalCard, signalMission } from '../src/signals.ts';
import { GameStore } from '../src/store.ts';

const pilot = (id: string, name: string): Player => ({ id, name, color: '#fff', livery: { ...DEFAULT_LIVERY }, online: true, credits: 10, income: 5, stock: { ore: 0, fuel: 0, food: 0 }, output: { ore: 0, fuel: 0, food: 0 }, asOf: 0, capital: 'home', watch: 0, renown: 0, tideRenown: 0, allies: [], offers: [] });
const T = Date.now();
const signal = (id: string, gx = 0): Signal => ({ id, gx, gy: 0, base: 'alpha', startedAt: T - 60_000, until: T + 240_000 });
const at = (id: string): Ship['journey'] => detour({ stops: [{ id: 'alpha', at: T - 9000, lane: null }] }, { ...signal(id) }, 2000);
const ship = (id: string, journey: Ship['journey'] = null): Ship => ({ id, owner: 'p1', at: 'alpha', journey, claim: null, order: { kind: 'guard' }, fit: 'lance' });
const storeOf = (ships: Ship[], signals: Signal[], readings: { id: string; kind: SignalKind }[] = [], more: Partial<Extract<ServerMessage, { type: 'welcome' }>> = {}): GameStore => {
  const store = new GameStore((id) => id);
  store.apply({ type: 'welcome', paused: false, login: null, admin: 'no', map: 0, season: null, found: [], you: 'p1', token: 't', now: T, pace: 1, players: [pilot('p1', 'Ada')], ships, builds: [], holdings: [], rifts: [], relics: [], chronicle: [], natives: true, dangers: false, works: [], greats: [], riggers: [], freighters: [], piles: [], signals, governors: [], readings, scans: [], dispatches: false, prototypes: false, foresight: null, pleas: [], log: [], left: null, piracy: { offer: null, mine: null, known: [] }, wardens: [], raiders: [], unrest: [], wild: [], trust: [], tide: { n: 1, origin: null, tremorAt: T + 5e7, startAt: T + 7e7, strikes: [], last: null }, ...more });
  store.now = () => T;
  return store;
};
const friendly = () => false;
const see = (store: GameStore, sites: Partial<Site>[], units: string[] = []) => {
  store.field = { system: 'x_1', sites, units: new Map(units.map((id) => [id, { id } as FieldUnit])) } as unknown as GameStore['field'];
};

describe('signals on the map', () => {
  it('are announced once, by the nearest, until looked at or flown to', () => {
    const store = storeOf([ship('s1')], [signal('x_1', 5), signal('x_2', 2), signal('x_3', 9)]);
    store.offHome = ({ gx }) => gx;
    const about = (heeded: string[] = []) => alertsOf(store, friendly, (id) => heeded.includes(id)).filter((alert) => alert.signal);
    expect(about().map((alert) => alert.signal)).toEqual(['x_2']);
    expect(about()[0]!.text).toContain('2 more');
    expect(about(['x_2']).map((alert) => alert.signal)).toEqual(['x_1']);
    store.apply({ type: 'delta', now: T, ships: [ship('s1', at('x_2'))], faded: ['x_1'] } as unknown as ServerMessage);
    // The one with ships at it is no offer now, but says that they are there to be flown.
    expect(about().map((alert) => [alert.signal, alert.enter ?? false])).toEqual([['x_2', true], ['x_3', false]]);
    expect(about(['there|x_2']).map((alert) => alert.signal)).toEqual(['x_3']);
  });

  it('say how long ships on their way will be', () => {
    const later = detour({ stops: [{ id: 'alpha', at: T, lane: null }] }, { ...signal('x_1') }, 20_000);
    const store = storeOf([ship('s1', later)], [signal('x_1')]);
    const card = signalCard(store, store.signals.get('x_1')!, store.myShips);
    expect(card).toMatchObject({ enter: false, send: { label: 'On their way', enabled: false } });
    expect(card.text).toContain('Your ship gets there in 0:20');
  });

  it('say what they are only to those who know, and what the ships chosen can do', () => {
    const store = storeOf([ship('s1'), ship('s2', at('x_1'))], [signal('x_1')]);
    const [idle, there] = store.myShips;
    expect(signalCard(store, store.signals.get('x_1')!, [])).toMatchObject({ title: 'Unknown signal', enter: true, send: null });
    expect(signalCard(store, store.signals.get('x_1')!, [idle!, there!]).send).toMatchObject({ label: 'Send 1 Lance', enabled: true });
    // With ships there and none to add, there is nothing to do but enter it, and nobody is told to send any.
    const arrived = signalCard(store, store.signals.get('x_1')!, [there!]);
    expect([arrived.enter, arrived.send]).toEqual([true, null]);
    expect(arrived.text).toContain('Your ship is there');
    expect(arrived.text).not.toContain('Send ships');
    store.apply({ type: 'reading', id: 'x_1', kind: 'vault' });
    expect(signalCard(store, store.signals.get('x_1')!, []).title).toBe('Sealed vault');
    // Ships at a signal are at no system.
    expect(store.isAt(there!, 'x_1')).toBe(true);
    expect(store.isAt(there!, 'alpha')).toBe(false);
    expect(groupsOf(store).map((group) => group.at)).toContain(null);
  });
});

describe('what to do at a signal', () => {
  it('goes from finding out to doing it to being done', () => {
    const store = storeOf([ship('s1', at('x_1'))], [signal('x_1')]);
    const look = () => signalMission(store, store.signals.get('x_1'));
    see(store, []);
    expect(look()).toMatchObject({ title: 'Something is out here', goals: [{ state: 'now' }] });
    store.apply({ type: 'reading', id: 'x_1', kind: 'ark' });
    see(store, [{ kind: 'ark', spent: false, progress: 0.4 }], ['r0', 'r1']);
    expect(look().goals.map((goal) => [goal.value, goal.state])).toEqual([['40%', 'now'], ['2 in sight', 'extra']]);
    see(store, [{ kind: 'ark', spent: true, progress: 0 }]);
    expect(look().goals.map((goal) => goal.state)).toEqual(['done']);
    store.signals.clear();
    expect(look().goals).toEqual([]);
  });

  it('is to beat the Breakers before the wreck they are round', () => {
    const store = storeOf([ship('s1', at('x_1'))], [signal('x_1')], [{ id: 'x_1', kind: 'remnant' }]);
    see(store, [{ kind: 'wreck', spent: false, progress: 0 }], ['t0', 't1']);
    expect(signalMission(store, signal('x_1')).goals.map((goal) => goal.state)).toEqual(['now', 'next']);
    see(store, [{ kind: 'wreck', spent: false, progress: 0 }]);
    expect(signalMission(store, signal('x_1')).goals.map((goal) => goal.state)).toEqual(['done', 'now']);
  });
});

describe('a stronghold', () => {
  const fortress: Work = { body: -1, kind: 'fortress', level: 1, doneAt: null, hurt: false, mendsAt: null };
  it('has a warlord to beat and no people to deal with, until it is taken', () => {
    const store = storeOf([], [], [], { works: [{ system: 'lair', works: [fortress], guards: 0, returnsAt: null }], wardens: [{ system: 'lair', left: 5, yieldsAt: T + 30_000 }] });
    store.strongholdAt = (system) => system === 'lair';
    expect([store.isWarlords('lair'), store.warlordsFort('lair'), store.isWild('lair'), store.peopleAt('lair')]).toEqual([true, true, true, null]);
    expect(store.yields.get('lair')).toBe(T + 30_000);
    store.apply({ type: 'delta', now: T, holdings: [{ system: 'lair', owner: 'p1', defence: 0, darkAt: null }], wardens: [{ system: 'lair', left: 0 }] } as unknown as ServerMessage);
    expect([store.isWarlords('lair'), store.warlordsFort('lair'), store.yields.has('lair')]).toEqual([false, false, false]);
  });
});
