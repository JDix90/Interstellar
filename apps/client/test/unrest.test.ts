import { describe, expect, it } from 'vitest';
import { DEFAULT_LIVERY, ORBIT, RISEN_HULL, generateGalaxy, systemDetail, type Player, type ServerMessage, type Ship, type Unrest, type Work } from '@galaxy/shared';
import { alertsOf } from '../src/hud.ts';
import { missionOf } from '../src/mission.ts';
import { GameStore } from '../src/store.ts';
import { yardStep } from '../src/building.ts';
import { YARD, worldFacts } from '../src/world.ts';

const galaxy = generateGalaxy(7, 200);
const [home, place] = galaxy.systems.filter((system) => systemDetail(7, system).bodies.length > 2) as [(typeof galaxy.systems)[number], (typeof galaxy.systems)[number]];
const detail = systemDetail(7, place);
const main = detail.bodies.findIndex((body) => body.main);
const pilot = (id: string, name: string): Player => ({ id, name, color: '#fff', livery: { ...DEFAULT_LIVERY }, online: true, credits: 500, income: 5, stock: { ore: 200, fuel: 200, food: 200 }, output: { ore: 0, fuel: 0, food: 0 }, asOf: 0, capital: home.id, watch: 0, renown: 0, tideRenown: 0, allies: [], offers: [] });
const ship: Ship = { id: 's1', owner: 'p1', at: place.id, journey: null, claim: null, order: { kind: 'guard' }, fit: 'cutter' };
const welcome: Extract<ServerMessage, { type: 'welcome' }> = { type: 'welcome', paused: false, login: null, admin: 'no', map: 0, season: null, found: [], you: 'p1', token: 't', now: 0, pace: 1, players: [pilot('p1', 'Ada')], ships: [ship], builds: [], holdings: [], rifts: [], relics: [], chronicle: [], natives: true, dangers: true, works: [], greats: [], riggers: [], freighters: [], piles: [], signals: [], governors: [], readings: [], scans: [], dispatches: false, prototypes: false, foresight: null, pleas: [], log: [], left: null, piracy: { offer: null, mine: null, known: [] }, wardens: [], raiders: [], unrest: [], wild: [], trust: [], tide: { n: 1, origin: null, tremorAt: 50_000_000, startAt: 70_000_000, strikes: [], last: null } };
const mine = [home.id, place.id].map((system) => ({ system, owner: 'p1', defence: 0, darkAt: null }));
const work = (body: number, kind: Work['kind'], more: Partial<Work> = {}): Work => ({ body, kind, level: 1, doneAt: null, hurt: false, mendsAt: null, ...more });
const built = (...works: Work[]) => [{ system: place.id, works, guards: 0, returnsAt: null }];
const risen: Unrest = { system: place.id, level: 0, risesAt: null, worlds: [{ body: main, hull: 250.4, max: RISEN_HULL }] };

function storeOf(more: Partial<typeof welcome>, raiders = 0): GameStore {
  const store = new GameStore();
  store.apply({ ...welcome, now: Date.now(), ...more });
  store.supplyOf = () => 'supplied';
  store.wardensAt = () => 0;
  store.raidersOf = (id) => ({ system: id, left: raiders, den: false });
  store.peopleAt = () => null;
  return store;
}
const friendly = (owner: string) => owner === 'p1';
const facts = (store: GameStore, index: number) => worldFacts(store, 7, place, detail, index);

describe('a system that has risen', () => {
  it('has its worlds to besiege first, and then any raiders', () => {
    const mission = missionOf(storeOf({ unrest: [risen] }, 2), place, friendly, 7);
    expect([mission.title, mission.tone]).toEqual([`${place.name} has risen`, 'danger']);
    expect(mission.goals.slice(0, 2).map(({ text, value, state }) => [text, value, state])).toEqual([[`Besiege ${detail.bodies[main]!.name}`, '251 left', 'now'], ['Then beat the raiders who come', '2 left', 'next']]);
    expect(missionOf(storeOf({ unrest: [risen], ships: [] }), place, friendly, 7).line).toContain('Send ships here');
  });

  it('says so on the card of each such world, and nobody holds it', () => {
    const store = storeOf({ unrest: [risen] }, 2);
    expect(facts(store, main).verdict).toMatch(/risen.*sues for peace/);
    expect([store.risenAt(place.id)?.length, store.raidersHold(place.id)]).toEqual([1, false]);
  });
});

describe('a restless system', () => {
  it('warns before it rises, and asks for something to be built', () => {
    const now = Date.now();
    const store = storeOf({ holdings: mine, unrest: [{ system: place.id, level: 60, risesAt: now + 40_000, worlds: null }] });
    expect(missionOf(store, place, friendly, 7).title).toBe('Its people are about to rise');
    const alert = alertsOf(store, friendly, () => false).find(({ key }) => key === `unrest|${place.id}`)!;
    expect([alert.tone, alert.system, alert.enter]).toEqual(['danger', place.id, true]);
  });

  it('is only one more thing to do until then, and nothing once it is calm', () => {
    const store = storeOf({ holdings: mine, unrest: [{ system: place.id, level: 45, risesAt: null, worlds: null }] });
    const goals = () => missionOf(store, place, friendly, 7).goals.filter(({ text }) => text.startsWith('Win its people over'));
    expect(goals().map(({ value }) => value)).toEqual(['restless']);
    expect(alertsOf(store, friendly, () => false).some(({ key }) => key.startsWith('unrest'))).toBe(false);
    store.apply({ type: 'delta', now: Date.now(), unrest: [{ system: place.id, level: 0, risesAt: null, worlds: null }] } as ServerMessage);
    expect([goals().length, store.unrest.size]).toEqual([0, 0]);
  });
});

describe('where ships are built', () => {
  it('is at a capital, or a shipyard that works', () => {
    const yards = (works: Work[]) => storeOf({ holdings: mine, works: built(...works) }).buildsShipsAt(place.id);
    const city = work(main, 'city');
    expect(storeOf({ holdings: mine }).buildsShipsAt(home.id)).toBe(true);
    expect([yards([]), yards([city]), yards([city, work(ORBIT, 'shipyard')])]).toEqual([false, false, true]);
    expect(yards([city, work(ORBIT, 'shipyard', { hurt: true })])).toBe(false);
    expect(yards([city, work(ORBIT, 'shipyard', { level: 0, doneAt: Date.now() + 9000 })])).toBe(false);
  });

  it('is reached from the card for the orbit, which says what is missing', () => {
    expect(facts(storeOf({ holdings: mine }), ORBIT)).toMatchObject({ verdict: expect.stringMatching(/city on the main world.*shipyard/) });
    const store = storeOf({ holdings: mine, works: built(work(main, 'city'), work(ORBIT, 'shipyard')) });
    expect([facts(store, ORBIT).slip, facts(store, YARD).slip]).toEqual(['button', 'here']);
    expect(facts(store, YARD).works.map(({ kind }) => kind)).toEqual(['shipyard']);
  });
});

describe('the way to a shipyard', () => {
  it('comes first on the card for whoever pressed the spaceport, until there is one', () => {
    const kinds = (port: boolean, ...works: Work[]) => worldFacts(storeOf({ holdings: mine, works: built(...works) }), 7, place, detail, main, port).works.map(({ kind }) => kind);
    const city = work(main, 'city');
    const rest = kinds(false, city).filter((kind) => kind !== 'shipyard');
    expect(kinds(false, city)).toEqual([...rest, 'shipyard']);
    expect(kinds(true, city)).toEqual(['shipyard', ...rest]);
    expect(kinds(true, city, work(ORBIT, 'shipyard', { level: 0, doneAt: Date.now() + 9000 }))).toEqual(['shipyard', ...rest]);
    expect(kinds(true, city, work(ORBIT, 'shipyard'))).toEqual(rest);
  });

  const step = (more: Partial<typeof welcome>) => yardStep(storeOf({ holdings: mine, ...more }), 7, place);
  const city = work(main, 'city');

  it('begins with a city where there is no spaceport, and goes to where that is built', () => {
    expect(step({})).toEqual({ label: 'Build a city first', enabled: true, why: expect.stringContaining('spaceport'), visit: main });
    expect(step({ works: built({ ...city, level: 0, doneAt: Date.now() + 9_500, site: { left: 0, whole: 1, since: 0, speed: 1, by: 'people' } }) })).toMatchObject({ label: expect.stringMatching(/^City ready in 0:/), enabled: false });
  });

  it('is one button with its price once there is one, and says what is missing', () => {
    const store = storeOf({ holdings: mine, works: built(city) });
    expect(yardStep(store, 7, place)).toEqual({ label: 'Build shipyard · 120 credits, 60 ore, 20 fuel', enabled: true, why: '', visit: null });
    store.players.get('p1')!.stock!.ore = 0;
    expect(yardStep(store, 7, place)).toMatchObject({ enabled: false, why: 'You still need 60 ore.' });
  });

  it('follows it while it goes up, and is over once it works', () => {
    const going = { site: { left: 0, whole: 1, since: 0, speed: 1, by: 'people' as const } };
    expect(step({ works: built(city, work(ORBIT, 'shipyard', { level: 0, doneAt: Date.now() + 9_500, ...going })) })).toMatchObject({ label: expect.stringMatching(/^Shipyard ready in 0:/), enabled: false });
    expect(step({ works: built(city, work(ORBIT, 'shipyard', { hurt: true })) })).toMatchObject({ label: 'Shipyard out of action', enabled: false });
    expect(step({ works: built(city, work(ORBIT, 'shipyard')) })).toBeNull();
    expect(yardStep(storeOf({ holdings: mine }), 7, home)).toBeNull();
    expect(yardStep(storeOf({ holdings: [{ system: place.id, owner: 'p2', defence: 0, darkAt: null }] }), 7, place)).toBeNull();
  });

  it('is on the card of the main world too, under its spaceport', () => {
    const row = facts(storeOf({ holdings: mine, works: built(city) }), main).works.find(({ kind }) => kind === 'shipyard');
    expect([row?.body, row?.offer?.label]).toEqual([ORBIT, 'Build']);
    expect(facts(storeOf({ holdings: mine }), main).works.some(({ kind }) => kind === 'shipyard')).toBe(false);
    const done = facts(storeOf({ holdings: mine, works: built(city, work(ORBIT, 'shipyard')) }), main);
    expect([done.slip, done.works.some(({ kind }) => kind === 'shipyard')]).toEqual(['button', false]);
  });
});

describe('a world whose lamps are all out', () => {
  const hidden = { system: place.id, outAt: 0, passesAt: 1e15, litAt: 2e15, state: 'out' as const };
  const tide = { n: 2, origin: home.id, tremorAt: 0, startAt: 1e15, strikes: [], last: null, count: 1, hidden: [hidden] };
  const scans = [{ system: place.id, bodies: detail.bodies.map((_, i) => i), scanning: null }];

  it('can be looked at again, though it has been scanned, and only its main one', () => {
    const store = storeOf({ holdings: [], tide, scans });
    expect(facts(store, main)).toMatchObject({ verdict: 'Every lamp down there is out.', scan: { label: 'Scan', enabled: true } });
    const other = detail.bodies.findIndex((body) => !body.main);
    expect(facts(store, other).scan).toBeNull();
    const lit = storeOf({ holdings: [], tide: { ...tide, hidden: [{ ...hidden, state: null }] }, scans });
    expect(facts(lit, main).scan).toBeNull();
  });
});
