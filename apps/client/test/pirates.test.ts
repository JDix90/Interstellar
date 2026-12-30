import { describe, expect, it } from 'vitest';
import { DEFAULT_LIVERY, DEN_BOUNTY, PIRATE_FLEET, type Freighter, type Piracy, type Player, type ServerMessage, type Ship, type StarSystem, type Stock } from '@galaxy/shared';
import { freightCard, raidText } from '../src/freight.ts';
import { alertsOf } from '../src/hud.ts';
import { missionOf } from '../src/mission.ts';
import { pirateChoice, sortie } from '../src/pirates.ts';
import { GameStore } from '../src/store.ts';

const system = (id: string) => ({ id, name: id, economy: 'mining', position: { x: 0, y: 0 } }) as unknown as StarSystem;
const none: Stock = { ore: 0, fuel: 0, food: 0 };
const pilot = (id: string, name: string, more: Partial<Player> = {}): Player => ({ id, name, color: '#fff', livery: { ...DEFAULT_LIVERY }, online: true, credits: 500, income: 0, stock: none, output: none, asOf: 0, capital: null, watch: 0, renown: 0, tideRenown: 0, allies: [], offers: [], ...more });
const ship = (id: string, owner: string, at: string): Ship => ({ id, owner, at, journey: null, claim: null, order: { kind: 'guard' }, fit: 'cutter' });
type Welcome = Extract<ServerMessage, { type: 'welcome' }>;
const base: Welcome = { type: 'welcome', paused: false, login: null, admin: 'no', map: 0, season: null, found: [], you: 'p1', token: 't', now: 0, pace: 1, players: [], ships: [], builds: [], holdings: [], rifts: [], relics: [], chronicle: [], natives: true, dangers: false, works: [], greats: [], riggers: [], freighters: [], piles: [], signals: [], governors: [], readings: [], scans: [], dispatches: false, prototypes: false, foresight: null, pleas: [], log: [], left: null, wardens: [], raiders: [], unrest: [], wild: [], trust: [], piracy: { offer: null, mine: null, known: [] }, tide: { n: 1, origin: null, tremorAt: 50_000_000, startAt: 70_000_000, strikes: [], last: null } };
const LINE = ['den', 'mid', 'edge', 'far'];

/** Ada, a pirate with a den, and Bob, who holds everything else on a line of systems, unless told otherwise. */
function storeOf(mine: Partial<NonNullable<Piracy['mine']>> | null, more: Partial<Welcome> = {}, dens: Record<string, number> = { den: 3 }): GameStore {
  const store = new GameStore();
  const holdings = ['mid', 'edge', 'far'].map((id) => ({ system: id, owner: 'p2', defence: 0, darkAt: null }));
  const piracy: Piracy = { offer: null, mine: mine && { den: 'den', settling: null, prey: null, readyAt: 0, ...mine }, known: [] };
  store.apply({ ...base, now: Date.now(), players: [pilot('p1', 'Ada', mine ? { pirate: { plunder: 40, bounty: 20 } } : {}), pilot('p2', 'Bob')], holdings, piracy, ...more });
  store.wardensAt = () => 0;
  store.raidersOf = (id) => ({ system: id, left: dens[id] ?? 0, den: id in dens });
  store.near = (id) => LINE.filter((_, i) => Math.abs(i - LINE.indexOf(id)) === 1);
  return store;
}
const friendly = (owner: string) => owner === 'p1';
const laden = (stops: string[], raid: Freighter['raid'] = null): Freighter => {
  const at = Date.now();
  return { id: 'f1', owner: 'p2', home: 'far', at: stops[0]!, cargo: { ...none, ore: 12 }, back: false, since: at, until: at + 20_000, raid, journey: raid ? null : { stops: stops.map((id, i) => ({ id, at: at + (i - 0.5) * 10_000, lane: null })) } } as unknown as Freighter;
};

describe('a pirate and their den', () => {
  it('is at home there, and can have eight ships', () => {
    const store = storeOf({}, { ships: [ship('s1', 'p1', 'den')] });
    expect(store.lairAt('den')).toBe('p1');
    expect(store.fleetCapOf('p1')).toBe(PIRATE_FLEET);
    expect(store.raidersAtPeace('den')).toBe(true);
    const mission = missionOf(store, system('den'), friendly);
    expect(mission.title).toBe('Your den');
    expect(mission.goals).toContainEqual({ text: 'Build ships', value: '1 of 8', state: 'extra' });
  });

  it('hears of it when someone comes for it', () => {
    const store = storeOf({}, { ships: [ship('s1', 'p1', 'den'), ship('s2', 'p2', 'den')] });
    expect(alertsOf(store, friendly)[0]).toMatchObject({ title: 'Bob is at your den', system: 'den', enter: true });
    expect(missionOf(store, system('den'), friendly).title).toBe('Defend your den');
  });

  it('can settle anywhere else, and think better of it', () => {
    expect(pirateChoice(storeOf({}), 'mid')?.act).toEqual({ kind: 'settle', label: 'Settle here', enabled: true });
    const store = storeOf({ settling: 'mid' });
    expect(pirateChoice(store, 'mid')?.act?.kind).toBe('unsettle');
    // Then it is taken as it is by anyone.
    expect(missionOf(storeOf({ settling: 'mid' }, { ships: [ship('s1', 'p1', 'mid')] }), system('mid'), friendly).title).toBe('Take it from Bob');
    expect(store.raidersAtPeace('mid')).toBe(false);
  });

  it('robs and gets away anywhere else', () => {
    const store = storeOf({}, { ships: [ship('s1', 'p1', 'mid')], freighters: [{ ...laden(['mid']), journey: null }] });
    const { title, goals } = missionOf(store, system('mid'), friendly);
    expect(title).toBe('Bob holds this system');
    expect(goals.map(({ text }) => text)).toEqual(['Rob the freighter here']);
  });

  it('takes over another den by beating its raiders', () => {
    const with2 = storeOf({ den: null }, { holdings: [], ships: [ship('s1', 'p1', 'far')] }, { far: 2 });
    expect(pirateChoice(with2, 'far')?.act).toMatchObject({ kind: 'den', enabled: false });
    expect(missionOf(with2, system('far'), friendly).goals.map(({ state }) => state)).toEqual(['now', 'next']);
    const beaten = storeOf({ den: null }, { holdings: [], ships: [ship('s1', 'p1', 'far')] }, { far: 0 });
    expect(pirateChoice(beaten, 'far')?.act).toEqual({ kind: 'den', label: 'Take over this den', enabled: true });
    // Not from afar.
    expect(pirateChoice(storeOf({ den: null }, { holdings: [] }, { far: 0 }), 'far')?.act?.enabled).toBe(false);
  });
});

describe('sending raiders after a freighter', () => {
  it('is possible where it stops within two hops of the den, on this trip or the next', () => {
    expect(sortie(storeOf({}), laden(['far', 'edge', 'mid']))).toMatchObject({ enabled: true, why: 'They stop it at edge and bring you its cargo.' });
    // It has left the last system in reach, but will be back.
    expect(sortie(storeOf({}), laden(['edge', 'far']))).toMatchObject({ enabled: true, why: expect.stringContaining('next comes by') });
    expect(sortie(storeOf({}), { ...laden(['far', 'far']), home: 'far', at: 'far' })).toMatchObject({ enabled: false, why: expect.stringContaining('nowhere') });
  });

  it('has to wait until they are rested, back and there', () => {
    const freighter = laden(['far', 'edge', 'mid']);
    expect(sortie(storeOf({ readyAt: Date.now() + 60_000 }), freighter)).toMatchObject({ enabled: false, why: expect.stringContaining('ready again in') });
    expect(sortie(storeOf({ prey: 'f1' }), freighter)?.label).toBe('Your raiders are after it');
    // They can be sent after another while they wait, but not from the middle of a raid.
    const second = (raid?: object) => storeOf({ prey: 'f2' }, { freighters: [{ ...laden(['mid'], raid as never), id: 'f2' }] });
    expect(sortie(second(), freighter)?.enabled).toBe(true);
    expect(sortie(second({ from: 'mid', left: 2, by: 'p1' }), freighter)?.enabled).toBe(false);
    expect(sortie(storeOf({}, {}, { den: 0 }), freighter)?.enabled).toBe(false);
    expect(sortie(storeOf({ den: null }), freighter)).toBeNull();
    expect(sortie(storeOf(null), freighter)).toBeNull();
  });

  it('says whose they are, to each side', () => {
    const raid = laden(['mid'], { from: 'mid', left: 2, by: 'p1' });
    const store = storeOf({ prey: 'f1' }, { freighters: [raid] });
    expect(alertsOf(store, friendly)).toMatchObject([{ tone: 'info', title: "Your raiders have stopped Bob's freighter" }]);
    const bobs = storeOf(null, { you: 'p2', freighters: [raid] });
    expect(raidText(bobs, raid)).toMatch(/^2 Raiders flying for Ada take its 12 ore/);
    expect(alertsOf(bobs, (owner) => owner === 'p2')[0]).toMatchObject({ tone: 'danger', title: 'Raiders have stopped your freighter' });
  });

  it('keeps all a pirate robs by hand, where others keep half', () => {
    const chosen = [ship('s1', 'p1', 'mid')];
    expect(freightCard(storeOf({}), laden(['far', 'edge']), chosen, friendly).action?.why).toContain('You keep all of');
    expect(freightCard(storeOf(null), laden(['far', 'edge']), chosen, friendly).action?.why).toContain('You keep half of');
  });
});

describe("somebody else's den", () => {
  const known = { offer: null, mine: null, known: [{ system: 'den', owner: 'p3' }] };
  const players = [pilot('p1', 'Ada'), pilot('p2', 'Bob'), pilot('p3', 'Cat', { pirate: { plunder: 200, bounty: 100 } })];

  it('is worth its bounty to whoever has found it', () => {
    const store = storeOf(null, { players, piracy: known, ships: [ship('s1', 'p1', 'den')] });
    expect(pirateChoice(store, 'den')).toMatchObject({ title: "Cat's den", act: null });
    expect(missionOf(store, system('den'), friendly).goals).toEqual([{ text: 'Destroy the den', value: `${DEN_BOUNTY + 100} credits`, state: 'now' }]);
    expect(store.raidersAtPeace('den')).toBe(false);
  });

  it('is a den like any other to those who have not', () => {
    const store = storeOf(null, { players });
    expect(pirateChoice(store, 'den')).toBeNull();
    expect(missionOf(store, system('den'), friendly).title).toBe('Raiders hold this system');
  });

  it('has ships that go out of sight', () => {
    const store = storeOf(null, { players, ships: [ship('s3', 'p3', 'mid')] });
    store.apply({ type: 'delta', now: Date.now(), hidden: ['s3'] });
    expect(store.ships.size).toBe(0);
  });
});

describe('losing everything', () => {
  it('leaves a choice to make, which is not one of capitals', () => {
    const holdings = [{ system: 'mid', owner: 'p1', defence: 0, darkAt: null }];
    const store = storeOf(null, { players: [pilot('p1', 'Ada', { capital: 'mid' }), pilot('p2', 'Bob')], holdings });
    store.apply({ type: 'delta', now: Date.now(), players: [pilot('p1', 'Ada')], holdings: [{ ...holdings[0]!, owner: 'p2' }] });
    expect(store.notice).toBeNull();
    store.apply({ type: 'piracy', offer: { dens: ['den'], start: null }, mine: null, known: [] });
    expect(alertsOf(store, friendly)[0]).toMatchObject({ title: 'Your last system has fallen', fallen: true });
  });

  it('still says so of a capital while there are other systems', () => {
    const holdings = ['mid', 'far'].map((id) => ({ system: id, owner: 'p1', defence: 0, darkAt: null }));
    const store = storeOf(null, { players: [pilot('p1', 'Ada', { capital: 'mid' }), pilot('p2', 'Bob')], holdings });
    store.apply({ type: 'delta', now: Date.now(), players: [pilot('p1', 'Ada')], holdings: [{ ...holdings[0]!, owner: 'p2' }] });
    expect(store.notice).toContain('Your capital has fallen');
  });
});
