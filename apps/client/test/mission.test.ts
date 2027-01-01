import { describe, expect, it } from 'vitest';
import { DEFAULT_LIVERY, ORBIT, generateGalaxy, resourcesAt, systemDetail, workKindsAt, type Work, type WorkKind, type Player, type ServerMessage, type Ship, type StarSystem, type Stance } from '@galaxy/shared';
import { missionOf } from '../src/mission.ts';
import { GameStore } from '../src/store.ts';

const system = { id: 'alpha', name: 'Alpha', economy: 'mining', position: { x: 0, y: 0 } } as unknown as StarSystem;
const pilot = (id: string, name: string): Player => ({ id, name, color: '#fff', livery: { ...DEFAULT_LIVERY }, online: true, credits: 10, income: 5, stock: { ore: 0, fuel: 0, food: 0 }, output: { ore: 0, fuel: 0, food: 0 }, asOf: 0, capital: 'home', watch: 0, renown: 0, tideRenown: 0, allies: [], offers: [] });
const ship = (id: string, owner: string, at = 'alpha', more: Partial<Ship> = {}): Ship => ({ id, owner, at, journey: null, claim: null, order: { kind: 'guard' }, fit: 'cutter', ...more });
const welcome: Extract<ServerMessage, { type: 'welcome' }> = { type: 'welcome', paused: false, login: null, admin: 'no', map: 0, season: null, found: [], you: 'p1', token: 't', now: 0, pace: 1, players: [pilot('p1', 'Ada'), pilot('p2', 'Bob')], ships: [ship('s1', 'p1')], builds: [], holdings: [], rifts: [], relics: [], chronicle: [], natives: true, dangers: false, works: [],
  greats: [], riggers: [], freighters: [],
  piles: [],
  signals: [],
  governors: [],
  readings: [], scans: [], dispatches: false, prototypes: false, foresight: null, pleas: [], log: [], left: null, piracy: { offer: null, mine: null, known: [] }, wardens: [], raiders: [], unrest: [], wild: [], trust: [], tide: { n: 1, origin: null, tremorAt: 50_000_000, startAt: 70_000_000, strikes: [], last: null } };

/** A store with what is at the system set out plainly. */
function storeOf({ wardens = 0, raiders = 0, den = false, stance = null as Stance | null, trust = 0, ...more }: Partial<Omit<typeof welcome, 'wardens' | 'raiders' | 'trust'>> & { wardens?: number; raiders?: number; den?: boolean; stance?: Stance | null; trust?: number }): GameStore {
  const store = new GameStore();
  store.apply({ ...welcome, now: Date.now(), ...more });
  const held = store.holdings.has('alpha');
  store.wardensAt = () => (held ? 0 : wardens);
  store.raidersOf = (id) => ({ system: id, left: raiders, den });
  store.peopleAt = () => (stance ? { craft: 'traders', trust, stance } : null) as ReturnType<GameStore['peopleAt']>;
  return store;
}
const friendly = (owner: string) => owner === 'p1';
const look = (store: GameStore) => missionOf(store, system, friendly);
const steps = (store: GameStore) => look(store).goals.map((goal) => [goal.text, goal.value, goal.state]);
const holding = (owner: string, defence = 0) => [{ system: 'alpha', owner, defence, darkAt: null }];

describe('taking a hostile system', () => {
  it('goes from its wardens to the raiders to their den, ticking each off', () => {
    const first = steps(storeOf({ wardens: 2, raiders: 4, den: true, stance: 'enemy' }));
    expect(first.map(([, , state]) => state)).toEqual(['now', 'next', 'next', 'extra']);
    expect(first[0]![1]).toMatch(/^2 /);

    const second = storeOf({ raiders: 3, den: true });
    expect(steps(second)).toEqual([['Destroy the wardens', '', 'done'], ['Beat the raiders', '3 left', 'now'], ['Destroy their den', 'has guns', 'next']]);
    expect(look(second).line).toContain('raiders want it');

    expect(steps(storeOf({ den: true })).map(([, , state]) => state)).toEqual(['done', 'done', 'now']);
    expect(look(storeOf({})).tone).toBe('good');
  });

  it('puts enemy ships first, as nobody takes a system they share', () => {
    const store = storeOf({ wardens: 1, raiders: 2, stance: 'enemy', ships: [ship('s1', 'p1'), ship('x1', 'p2')] });
    expect(look(store).title).toBe('Fight Bob');
    expect(steps(store)).toEqual([['Beat the ships here', '1 Cutter', 'now']]);
  });

  it('says what is needed when no ships are there', () => {
    const store = storeOf({ raiders: 3, den: true, ships: [] });
    expect(look(store).title).toBe('Raiders hold this system');
    expect(look(store).line).toContain('Send ships here');
  });
});

describe("another pilot's system", () => {
  it('has its batteries to destroy, and then a siege to sit out', () => {
    expect(steps(storeOf({ holdings: holding('p2', 2) }))).toEqual([['Destroy the batteries', '2 left', 'now'], ['Hold on until the siege is won', '', 'next']]);
    const orbit = (...kinds: WorkKind[]) => [{ system: 'alpha', works: kinds.map((kind): Work => ({ body: ORBIT, kind, level: 1, doneAt: null, hurt: false, mendsAt: null })), guards: 0, returnsAt: null }];
    expect(steps(storeOf({ holdings: holding('p2'), works: orbit('fortress', 'relay') }))).toEqual([['Destroy the fortress', '800 hull left', 'now'], ['Hold on until the siege is won', '', 'next'], ['Rob its depots and stations', 'click one', 'extra']]);
    const now = Date.now();
    const siege = storeOf({ holdings: holding('p2'), ships: [ship('s1', 'p1', 'alpha', { claim: { startedAt: now, doneAt: now + 60_000 } })] });
    expect(steps(siege)[0]!.slice(1)).toEqual(['1:00', 'now']);
  });
});

describe('a system with nobody to fight', () => {
  it('offers what can be done in it, without calling for it', () => {
    const real = generateGalaxy(7, 200).systems[3]!;
    const store = storeOf({ holdings: [{ system: real.id, owner: 'p1', defence: 0, darkAt: null }], ships: [ship('s1', 'p1', real.id)], raiders: 2 });
    const mine = missionOf(store, real, friendly, 7);
    expect(mine.tone).toBe('good');
    expect(mine.goals.map((goal) => goal.text)).toContain('Clear out the raiders');
    expect(mine.goals.every((goal) => goal.state === 'extra')).toBe(true);
  });

  it('starts a new pilot off building up their capital, a step at a time', () => {
    const galaxy = generateGalaxy(7, 200);
    const home = galaxy.systems.find((s) => resourcesAt(galaxy.seed, s).length === 3)!;
    const detail = systemDetail(galaxy.seed, home);
    const main = detail.bodies.findIndex((body) => body.main);
    const place = (kind: 'farm' | 'mine') => [...detail.bodies, null].findIndex((_, i) => workKindsAt(galaxy.seed, home, i).includes(kind));
    const work = (body: number, kind: WorkKind, level: number, doneAt: number | null = null): Work => ({ body, kind, level, doneAt, hurt: false, mendsAt: null });
    const at = (works: Work[]) => {
      const store = storeOf({ players: [{ ...pilot('p1', 'Ada'), capital: home.id }], ships: [ship('s1', 'p1', home.id)], holdings: [{ system: home.id, owner: 'p1', defence: 0, darkAt: null }], works: [{ system: home.id, works, guards: 0, returnsAt: null }] });
      const mission = missionOf(store, home, friendly, galaxy.seed);
      return { title: mission.title, goals: mission.goals.map((goal) => `${goal.text}: ${goal.state}`) };
    };
    const city = work(main, 'city', 1);
    expect(at([city])).toMatchObject({ title: 'Build up your home', goals: ['Build a farm: now', 'Build a mine: next', 'Grow your city to level 2: next', 'Take another system: next'] });
    expect(at([city, work(place('farm'), 'farm', 1)]).goals.slice(0, 2)).toEqual(['Build a farm: done', 'Build a mine: now']);
    expect(at([work(main, 'city', 2), work(place('farm'), 'farm', 1), work(place('mine'), 'mine', 1)]).goals.at(-1)).toBe('Take another system: now');
  });

  it('tells neutral peoples from allied ones', () => {
    expect(look(storeOf({ wardens: 1, stance: 'neutral' })).title).toBe('The traders are neutral');
    expect(look(storeOf({ wardens: 1, stance: 'ally' })).tone).toBe('good');
  });

  it('has nobody answer where every lamp is out, and does not say why', () => {
    const hidden = (state: 'out' | 'past' | 'seen' | null) => ({ tide: { n: 2, origin: 'beta', tremorAt: 0, startAt: 1e15, strikes: [], last: null, count: 1, hidden: [{ system: 'alpha', outAt: 0, passesAt: 1e15, litAt: 2e15, state }] } });
    const store = storeOf({ wardens: 1, stance: 'neutral', ...hidden('out') });
    expect(look(store)).toMatchObject({ title: 'Nobody answers', line: 'Every lamp at Alpha is out.', tone: 'calm' });
    expect(steps(store)).toEqual([['Look closer', 'scan the main world', 'extra']]);
    expect(look(storeOf({ wardens: 1, stance: 'neutral', ...hidden(null) })).title).toBe('The traders are neutral');
    expect(look(storeOf({ wardens: 1, stance: 'neutral', ...hidden('out'), ships: [ship('s1', 'p1'), ship('x1', 'p2')] })).title).not.toBe('Nobody answers');
    // One that somebody gave away is on its way to falling, and can be saved.
    const seen = hidden('seen');
    const given = storeOf({ wardens: 1, stance: 'neutral', tide: { ...seen.tide, overrun: [{ system: 'alpha', gathersAt: 1e15, landsAt: 2e15, breakers: null, outcome: null }] } });
    expect(steps(given).map(([text]) => text)).toEqual(['Look closer', 'Save it from the Tide']);
    // Whoever takes it puts them on again.
    expect(look(storeOf({ holdings: holding('p2'), ...hidden('out') })).title).not.toBe('Nobody answers');
  });

  it('turns to defence when an enemy comes', () => {
    const store = storeOf({ holdings: holding('p1'), ships: [ship('s1', 'p1'), ship('x1', 'p2')] });
    expect(look(store).title).toBe('Defend your system');
    expect(look(store).tone).toBe('danger');
  });
});
