import {
  DEFAULT_LIVERY, HOME_RAIDERS, PLEA_MS, PLEA_TRUST, buildRouteGraph, isBeginners, generateGalaxy, guardedBy, isStronghold, noStock, outskirtsOf, resourcesAt, systemDetail,
  type Freighter, type Player, type Plea, type ServerMessage, type Ship, type Signal, type StarSystem, type Work, type WorkKind,
} from '@galaxy/shared';
import { describe, expect, it } from 'vitest';
import { dispatchesFor } from '../src/dispatches.ts';
import { nextGoal, wayOf, waysOn, type Atlas } from '../src/guide.ts';
import { alertsOf } from '../src/hud.ts';
import { missionOf } from '../src/mission.ts';
import { GameStore } from '../src/store.ts';

const galaxy = generateGalaxy(20261223);
const byId = new Map(galaxy.systems.map((system) => [system.id, system]));
const graph = buildRouteGraph(galaxy);
const atlas: Atlas = { seed: galaxy.seed, systems: galaxy.systems, find: (id) => byId.get(id), graph: () => graph };
const easy = (system: StarSystem) => isBeginners(galaxy.seed, system) && outskirtsOf(galaxy.seed, system.id).sites.every(({ kind }) => kind !== 'den');
const small = (system: StarSystem) => guardedBy(galaxy.seed, system).wardens === 1 && !isStronghold(galaxy.seed, system);
/** A home with all that a first game needs near it: worlds for a farm and a mine, and a system to take a lane away. */
const lanes = (id: string) => graph.edges[graph.index.get(id)!]!.map((edge) => byId.get(graph.ids[edge.to]!)!);
const home = galaxy.systems.find((system) => small(system) && resourcesAt(galaxy.seed, system).includes('food') && resourcesAt(galaxy.seed, system).includes('ore') && lanes(system.id).some(easy))!;
const target = lanes(home.id).find(easy)!;

const pilot = (id: string, more: Partial<Player> = {}): Player => ({ id, name: id, color: '#fff', livery: { ...DEFAULT_LIVERY }, online: true, credits: 0, income: 1, stock: noStock(), output: noStock(), asOf: Date.now(), capital: home.id, watch: 0, renown: 0, tideRenown: 0, allies: [], offers: [], ...more });
const ship = (id: string, at = home.id, more: Partial<Ship> = {}): Ship => ({ id, owner: 'p1', at, journey: null, claim: null, order: { kind: 'guard' }, fit: 'cutter', ...more });
const work = (kind: WorkKind, body: number, more: Partial<Work> = {}): Work => ({ body, kind, level: 1, doneAt: null, hurt: false, mendsAt: null, ...more });
const main = systemDetail(galaxy.seed, home).bodies.findIndex((body) => body.main);

type Welcome = Extract<ServerMessage, { type: 'welcome' }>;
interface Scene extends Partial<Omit<Welcome, 'works' | 'holdings'>> { me?: Partial<Player>; held?: string[]; works?: Record<string, Work[]> }

/** The game as a pilot sees it: at first with one ship at home, one raider round it, and a town there. */
function scene({ me, held = [home.id], works = {}, ...more }: Scene = {}): GameStore {
  const store = new GameStore((id) => byId.get(id)?.name ?? id);
  store.seed = galaxy.seed;
  store.near = (id) => lanes(id).map((system) => system.id);
  store.placeOf = (id) => byId.get(id) ?? null;
  store.populationAt = (id) => guardedBy(galaxy.seed, byId.get(id)!);
  store.strongholdAt = (id) => isStronghold(galaxy.seed, byId.get(id)!);
  store.offHome = ({ gx, gy }) => Math.hypot(home.gx - gx, home.gy - gy);
  const all: Record<string, Work[]> = { [home.id]: [work('city', main)], ...works };
  store.apply({
    type: 'welcome', paused: false, login: 'Ada', admin: 'no', map: galaxy.seed, season: null, found: [], you: 'p1', token: 't', now: Date.now(), pace: 1, players: [pilot('p1', me)], ships: [ship('s1')], builds: [],
    holdings: held.map((system) => ({ system, owner: 'p1', defence: 0, darkAt: null })), rifts: [], relics: [], chronicle: [], natives: true, dangers: true,
    works: Object.entries(all).map(([system, list]) => ({ system, works: list, guards: 0, returnsAt: null })), greats: [], riggers: [{ id: 'k_1', owner: 'p1', at: home.id, journey: null, job: null }], freighters: [], piles: [], signals: [], governors: [], readings: [], scans: [], dispatches: false, prototypes: false, foresight: null, pleas: [], log: [], left: null,
    piracy: { offer: null, mine: null, known: [] }, wardens: [], raiders: [{ system: home.id, left: HOME_RAIDERS, den: false }], unrest: [], wild: [], trust: [],
    tide: { n: 1, origin: null, tremorAt: 5e13, startAt: 6e13, strikes: [], last: null }, ...more,
  });
  store.link = 'online';
  return store;
}

const haul = (more: Partial<Freighter> = {}): Freighter => ({ id: 'f1', owner: 'p1', home: target.id, at: target.id, journey: null, cargo: { ...noStock(), ore: 12 }, back: false, since: 0, until: Date.now() + 50_000, raid: { from: home.id, kinds: ['raider', 'raider'], left: 2 } as Freighter['raid'], ...more });
const plea = (system: string, more: Partial<Plea> = {}): Plea => ({ system, from: home.id, band: ['raider', 'raider', 'brute'], comesAt: Date.now() + 90_000, until: Date.now() + 90_000 + PLEA_MS, ...more });
const signal = (more: Partial<Signal> = {}): Signal => ({ id: 'x_1', gx: home.gx + 1, gy: home.gy, base: home.id, startedAt: Date.now(), until: Date.now() + 240_000, ...more });
const nobody = () => false;
const list = (store: GameStore, friendly: (id: string) => boolean = nobody) => dispatchesFor(store, atlas, friendly);
/** A system far from anything the pilot has. */
const away = [...galaxy.systems].sort((a, b) => Math.hypot(b.gx - home.gx, b.gy - home.gy) - Math.hypot(a.gx - home.gx, a.gy - home.gy))[0]!;

describe('dispatches', () => {
  it('are there only for what is happening, and not at all where they are switched off', () => {
    expect(list(scene({ dispatches: true }))).toEqual([]);
    const all = { signals: [signal()], pleas: [plea(target.id)], freighters: [haul()] };
    expect(list(scene({ dispatches: true, held: [home.id, target.id], ...all })).map(({ kind }) => kind)).toContain('freight');
    expect(list(scene({ dispatches: false, prototypes: false, foresight: null, ...all }))).toEqual([]);
    const offline = scene({ dispatches: true, ...all });
    offline.link = 'offline';
    expect(list(offline)).toEqual([]);
  });

  it('put the pilot’s own troubles first, then others’, then what there is to find', () => {
    const store = scene({ dispatches: true, held: [home.id], signals: [signal()], pleas: [plea(target.id)], freighters: [haul({ at: home.id })] });
    const all = list(store);
    expect(all.map(({ kind }) => kind)).toEqual(['freight', 'plea', 'signal']);
    expect(all[0]).toMatchObject({ mine: true, tone: 'danger', title: 'Your freighter is being robbed', reach: 'You have ships there.', lead: { kind: 'enter', system: home.id } });
    expect(all[0]!.stake).toMatch(/^Saves 12 ore/);
    expect(all[1]).toMatchObject({ mine: false, late: false, lead: { kind: 'show', system: target.id, send: true } });
    expect(all[1]!.reach).toMatch(/^Your nearest ship gets there in/);
    expect(all[2]!.lead).toEqual({ label: 'Show', kind: 'signal', id: 'x_1' });
  });

  it('are gone with what they are about', () => {
    const store = scene({ dispatches: true, signals: [signal()], pleas: [plea(target.id)] });
    expect(list(store)).toHaveLength(2);
    store.apply({ type: 'delta', now: Date.now(), answered: [target.id], faded: ['x_1'] } as unknown as ServerMessage);
    expect(list(store)).toEqual([]);
  });

  it('leave out what nobody could reach in time, but not the pilot’s own', () => {
    const store = scene({ dispatches: true, pleas: [plea(away.id)], trust: [{ system: away.id, trust: 2 }], signals: [signal({ until: Date.now() + 500 })], ships: [ship('s1', away.id)], held: [home.id, target.id], freighters: [haul({ until: Date.now() + 1000 })] });
    expect(list(store).map(({ kind, late }) => [kind, late])).toEqual([['freight', true], ['plea', false]]);
    expect(list(scene({ dispatches: true, pleas: [plea(away.id, { comesAt: Date.now() + 1000, until: Date.now() + 9000 })], trust: [{ system: away.id, trust: 2 }] }))).toEqual([]);
  });

  it('tell of friends’ freighters, and never of strangers’ or of a pilot’s own robbery', () => {
    const more = { dispatches: true, players: [pilot('p1'), pilot('p2', { capital: null as never })], freighters: [haul({ owner: 'p2' })] };
    expect(list(scene(more))).toEqual([]);
    expect(list(scene(more), (id) => id === 'p2')[0]).toMatchObject({ kind: 'freight', mine: false, title: "P2's freighter is being robbed" });
    expect(list(scene({ dispatches: true, freighters: [haul({ raid: { ...haul().raid!, by: 'p1' } })] }))).toEqual([]);
  });

  it('say what trust there is to be had, and what is lost once they count on you', () => {
    const at = (trust: number) => list(scene({ dispatches: true, pleas: [plea(target.id)], trust: [{ system: target.id, trust }] }))[0]!;
    expect(at(2).stake).toContain(`${2 + PLEA_TRUST} of 10`);
    expect(at(2).stake).not.toContain('less');
    expect(at(10).stake).toMatch(at(10).title.includes('traders') ? /15 of 20.*/ : /^Every raider/);
    // Enemies do not ask.
    expect(list(scene({ dispatches: true, pleas: [plea(target.id)], trust: [{ system: target.id, trust: -10 }] }))).toEqual([]);
  });
});

describe('a people who ask for help', () => {
  const store = () => scene({ dispatches: true, pleas: [plea(target.id)] });

  it('are told of once, in a card that goes when it has been looked at', () => {
    const game = store();
    const calls = (heeded: string[] = []) => alertsOf(game, nobody, (key) => heeded.includes(key), list(game)).filter(({ dispatch }) => dispatch);
    expect(calls()).toHaveLength(1);
    expect(calls()[0]).toMatchObject({ system: target.id, title: expect.stringContaining('ask for help') });
    expect(calls([calls()[0]!.dispatch!])).toEqual([]);
  });

  it('are something to do next, for those who protect', () => {
    const game = store();
    expect(waysOn(game, atlas, 9).some(({ id }) => id.startsWith('plea|') && wayOf(id) === 'protect')).toBe(true);
    expect(nextGoal(game, atlas)).toBeDefined();
  });

  it('have it for a goal in their system', () => {
    expect(missionOf(store(), target, nobody)).toMatchObject({ title: expect.stringContaining('ask for help') });
    const here = scene({ dispatches: true, pleas: [plea(target.id, { here: true })], ships: [ship('s1', target.id)] });
    expect(missionOf(here, target, (id) => id === 'p1')).toMatchObject({ title: expect.stringMatching(/^Protect the/), goals: expect.arrayContaining([expect.objectContaining({ value: '3 left' })]) });
  });

  it('lists a free world the Tide is taking until it falls, for those who can be there', () => {
    const tide = (left: number, breakers: number | null) => ({ n: 3, origin: target.id, tremorAt: Date.now() - 1000, startAt: Date.now() + 9e6, strikes: [], last: null, overrun: [{ system: target.id, gathersAt: Date.now() + left / 2, landsAt: Date.now() + left, breakers, outcome: null }] });
    const [coming] = list(scene({ dispatches: true, tide: tide(8e6, null) }));
    expect(coming).toMatchObject({ kind: 'world', tone: 'info', system: target.id, title: `The Tide is coming for ${target.name}` });
    const [there] = list(scene({ dispatches: true, tide: tide(8e6, 2) }));
    expect(there).toMatchObject({ tone: 'warn', title: `The Tide is at ${target.name}`, stake: 'Destroy the 2 Breakers before then to save it. That earns Renown, and its people will trust you more.' });
    // It is something to do there, and in the way once they have come.
    expect(missionOf(scene({ dispatches: true, tide: tide(8e6, 2) }), target, nobody)).toMatchObject({ title: 'The Tide is taking this world', goals: expect.arrayContaining([expect.objectContaining({ value: '2 Breakers' })]) });
    expect(list(scene({ dispatches: true, tide: tide(500, null) }))).toEqual([]);
    expect(list(scene({ tide: tide(8e6, 2) }))).toEqual([]);
  });

  it('lists people who got away from the Tide until the tremor, for those who can be there', () => {
    const tide = (left: number) => ({ n: 3, origin: null, tremorAt: Date.now() + left, startAt: Date.now() + left * 2, strikes: [], last: null });
    const wild = [{ system: target.id, tide: 2, worth: 0, breakers: 1, taken: false, survivors: true as const }];
    const [rescue] = list(scene({ dispatches: true, wild, tide: tide(9e6) }));
    expect(rescue).toMatchObject({ kind: 'rescue', system: target.id, title: `Survivors at ${target.name}`, stake: 'They make a city of yours a level larger.' });
    expect(rescue!.text).toContain('A Breaker prowls there.');
    expect(list(scene({ dispatches: true, wild, tide: tide(1000) }))).toEqual([]);
    expect(list(scene({ dispatches: true, wild: [{ ...wild[0]!, survivors: undefined }], tide: tide(9e6) }))).toEqual([]);
  });
});
