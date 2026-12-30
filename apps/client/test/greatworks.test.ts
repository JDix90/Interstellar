import { describe, expect, it } from 'vitest';
import { DEFAULT_LIVERY, PART_CREDITS, PART_STOCK, SHARE_FROM, newGreatWork, type GreatWork, type Player, type ServerMessage, type Work } from '@galaxy/shared';
import { freightCard } from '../src/freight.ts';
import { greatAlerts, greatNote, greatPanel, letsMeThrough } from '../src/greatworks.ts';
import { GameStore } from '../src/store.ts';

const none = { ore: 0, fuel: 0, food: 0 };
const pilot = (id: string, name: string, more: Partial<Player> = {}): Player => ({ id, name, color: '#fff', livery: { ...DEFAULT_LIVERY }, online: true, credits: 1000, income: 0, stock: none, output: none, asOf: 0, capital: 'home', watch: 0, renown: 0, tideRenown: 0, allies: [], offers: [], ...more });
const holding = (system: string, owner: string) => ({ system, owner, defence: 0, darkAt: null });
const city = (level: number): Work => ({ body: 0, kind: 'city', level, doneAt: null, hurt: false, mendsAt: null });
const welcome: Extract<ServerMessage, { type: 'welcome' }> = { type: 'welcome', paused: false, login: null, admin: 'no', map: 0, season: null, found: [], you: 'p1', token: 't', now: 0, pace: 1, players: [pilot('p1', 'Ada'), pilot('p2', 'Bob', { capital: 'theirs' })], ships: [], builds: [], holdings: [holding('home', 'p1'), holding('far', 'p1'), holding('theirs', 'p2')], rifts: [], relics: [], chronicle: [], natives: true, dangers: false, works: [{ system: 'home', works: [city(3)], guards: 0, returnsAt: null }, { system: 'far', works: [city(2)], guards: 0, returnsAt: null }], greats: [], riggers: [], freighters: [], piles: [], signals: [], governors: [], readings: [], scans: [], dispatches: false, prototypes: false, foresight: null, pleas: [], log: [], left: null, piracy: { offer: null, mine: null, known: [] }, wardens: [], raiders: [], unrest: [], wild: [], trust: [], tide: { n: 1, origin: null, tremorAt: 5e12, startAt: 6e12, strikes: [], last: null } };
const storeOf = (greats: GreatWork[] = [], more: Partial<typeof welcome> = {}): GameStore => {
  const store = new GameStore();
  store.apply({ ...welcome, now: Date.now(), greats, ...more });
  store.nameOfSystem = (id) => id;
  return store;
};
const friendly = (owner: string) => owner === 'p1';
const great = (more: Partial<GreatWork> = {}, system = 'home'): GreatWork => ({ ...newGreatWork(system, 'gate', 'p1', 'Ada'), ...more });
const labels = (store: GameStore, system: string) => greatPanel(store, system, friendly)?.buttons.map(({ label }) => label);

describe('great works in the details of a system', () => {
  it('can be begun where the city is large enough, by a pilot who has none', () => {
    expect(labels(storeOf(), 'home')).toEqual(['Gate', 'Lighthouse', 'Great yard']);
    expect(greatPanel(storeOf(), 'far', friendly)).toBeNull();
    expect(greatPanel(storeOf([great({}, 'far')]), 'home', friendly)?.buttons.some(({ act }) => act.do === 'begin')).toBe(false);
  });

  it('offer an observatory only while it is being tried out, and say who shares its view', () => {
    expect(labels(storeOf([], { prototypes: true }), 'home')).toEqual(['Gate', 'Lighthouse', 'Great yard', 'Observatory']);
    const theirs = { ...newGreatWork('theirs', 'observatory', 'p2', 'Bob'), parts: 2, givers: ['p1'], shares: { p1: SHARE_FROM - 50 } };
    const text = (work: GreatWork) => greatPanel(storeOf([work]), 'theirs', () => true)!.text;
    expect(text(theirs)).toContain('You share its view once you have sent 50 more of anything.');
    expect(text({ ...theirs, shares: { p1: SHARE_FROM } })).toContain('You share its view.');
    const mine = great({ kind: 'observatory', parts: 5 });
    expect(greatPanel(storeOf([mine], { foresight: 'far', tide: { n: 4 } as never }), 'home', friendly)!.text).toContain('It sees Tide 4 coming from far.');
  });

  it('say what the next part needs, and offer to send it', () => {
    const waiting = greatPanel(storeOf([great({ parts: 1, givers: [], stock: { ore: 120, fuel: PART_STOCK.fuel, food: 0 } })]), 'home', friendly)!;
    expect(waiting.text).toContain(`Part 2 needs materials: 120 of ${PART_STOCK.ore} ore, 0 of ${PART_STOCK.food} food. Nobody is sending any.`);
    expect(waiting.bar).toMatchObject({ parts: 1 });
    expect(waiting.buttons[0]).toMatchObject({ label: 'Send materials', act: { do: 'aid', on: true } });
    expect(labels(storeOf([great({ givers: ['p1'] })]), 'home')![0]).toBe('Stop sending materials');
    // A rival sees it, and can do nothing from here.
    const theirs = greatPanel(storeOf([great({}, 'theirs')]), 'theirs', friendly)!;
    expect(theirs.title).toBe('Unfinished gate');
    expect(theirs.buttons).toEqual([]);
  });

  it('point a gate at a system of the pilot\'s, and open it', () => {
    const gate = great({ parts: 5, to: undefined });
    expect(labels(storeOf([gate]), 'far')).toEqual(['Point your gate here']);
    expect(labels(storeOf([gate]), 'theirs')).toBeUndefined();
    expect(labels(storeOf([gate]), 'home')).toEqual(['Open it to everyone', 'Take it down']);
    expect(greatAlerts(storeOf([gate]))).toMatchObject([{ title: 'Your gate leads nowhere yet' }]);
    const open = great({ parts: 5, to: { system: 'far', opensAt: null } });
    expect(greatPanel(storeOf([open]), 'far', friendly)).toMatchObject({ title: 'The ring of the gate at home', text: 'Ships cross in moments.' });
    expect(greatAlerts(storeOf([open]))).toEqual([]);
  });

  it('let a pilot through their own gate and an open one, not a closed one', () => {
    const mine = great({ parts: 5, to: { system: 'far', opensAt: null } });
    expect(letsMeThrough(storeOf([mine]), mine, friendly)).toBe(true);
    expect(letsMeThrough(storeOf([mine]), { ...mine, hurt: true }, friendly)).toBe(false);
    const theirs = { ...mine, system: 'theirs' };
    const store = storeOf([theirs], { holdings: [holding('home', 'p1'), holding('theirs', 'p2'), holding('far', 'p2')] });
    expect(letsMeThrough(store, theirs, friendly)).toBe(false);
    expect(letsMeThrough(store, { ...theirs, open: true }, friendly)).toBe(true);
  });

  it('raise an alert when credits are all that is missing, or it is out of action', () => {
    const ready = great({ stock: { ...PART_STOCK } });
    expect(greatAlerts(storeOf([ready]))).toEqual([]);
    expect(greatAlerts(storeOf([ready], { players: [pilot('p1', 'Ada', { credits: PART_CREDITS - 1 })] }))).toMatchObject([{ title: 'Your gate waits for credits' }]);
    const hurt = great({ hurt: true, mendsAt: Date.now() + 60_000 });
    expect(greatAlerts(storeOf([hurt]))).toMatchObject([{ title: 'Your gate is out of action' }]);
    expect(greatNote(storeOf([hurt]), 'home')).toBe('a gate being built, 0 of 5 parts, out of action');
  });

  it('go when they are taken down', () => {
    const store = storeOf([great()]);
    store.apply({ type: 'delta', now: Date.now(), dismantled: ['home'] } as unknown as ServerMessage);
    expect(store.greats.size).toBe(0);
  });
});

describe('a freighter with materials', () => {
  it('says which great work it takes them to, and is not taken for the one that carries for its system', () => {
    const laden = { id: 'f_9', owner: 'p1', home: 'home', at: 'home', to: 'far', journey: { stops: [{ id: 'home', at: Date.now() - 1000, lane: null }, { id: 'far', at: Date.now() + 9000, lane: null }] }, cargo: { ore: 60, fuel: 0, food: 0 }, back: false, since: 0, until: 0, raid: null };
    const store = storeOf([great({ kind: 'lighthouse' }, 'far')], { freighters: [laden] });
    expect(freightCard(store, laden, [], friendly).text).toMatch(/^Taking 60 ore from home to the lighthouse being built at far\. There in 0:0\d\.$/);
    expect(store.freighterOf('home')).toBeNull();
    expect(store.freighterOf('home', true)?.id).toBe('f_9');
  });
});
