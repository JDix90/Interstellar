import { describe, expect, it } from 'vitest';
import { DEFAULT_LIVERY, type Player, type ServerMessage, type Ship, type StarSystem, type Stance } from '@galaxy/shared';
import { missionOf } from '../src/mission.ts';
import { GameStore } from '../src/store.ts';

const system = { id: 'alpha', name: 'Alpha', economy: 'mining', position: { x: 0, y: 0 } } as unknown as StarSystem;
const pilot = (id: string, name: string): Player => ({ id, name, color: '#fff', livery: { ...DEFAULT_LIVERY }, online: true, credits: 10, income: 5, asOf: 0, capital: 'home', watch: 0, renown: 0, tideRenown: 0, allies: [], offers: [] });
const ship = (id: string, owner: string, at = 'alpha', more: Partial<Ship> = {}): Ship => ({ id, owner, at, journey: null, claim: null, order: { kind: 'guard' }, fit: 'cutter', ...more });
const welcome: Extract<ServerMessage, { type: 'welcome' }> = { type: 'welcome', you: 'p1', token: 't', now: 0, pace: 1, players: [pilot('p1', 'Ada'), pilot('p2', 'Bob')], ships: [ship('s1', 'p1')], builds: [], holdings: [], rifts: [], relics: [], chronicle: [], natives: true, colonies: [], scans: [], wardens: [], raiders: [], wild: [], trust: [], tide: { n: 1, origin: null, tremorAt: 50_000_000, startAt: 70_000_000, strikes: [], last: null } };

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
const look = (store: GameStore, room = 0) => missionOf(store, system, friendly, room);
const steps = (store: GameStore) => look(store).goals.map((goal) => [goal.text, goal.value, goal.state]);
const holding = (owner: string, defence = 0) => [{ system: 'alpha', owner, defence, darkAt: null }];

describe('taking a hostile system', () => {
  it('goes from its wardens to the raiders to their den, ticking each off', () => {
    const first = steps(storeOf({ wardens: 2, raiders: 4, den: true, stance: 'enemy' }));
    expect(first.map(([, , state]) => state)).toEqual(['now', 'next', 'next']);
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
    const now = Date.now();
    const siege = storeOf({ holdings: holding('p2'), ships: [ship('s1', 'p1', 'alpha', { claim: { startedAt: now, doneAt: now + 60_000 } })] });
    expect(steps(siege)[0]!.slice(1)).toEqual(['1:00', 'now']);
  });
});

describe('a system with nobody to fight', () => {
  it('offers what can be done in it, without calling for it', () => {
    const mine = look(storeOf({ holdings: holding('p1'), raiders: 2 }), 1);
    expect(mine.tone).toBe('good');
    expect(mine.goals.map((goal) => goal.text)).toEqual(['Settle one of its worlds', 'Clear out the raiders']);
    expect(mine.goals.every((goal) => goal.state === 'extra')).toBe(true);
  });

  it('tells neutral peoples from allied ones', () => {
    expect(look(storeOf({ wardens: 1, stance: 'neutral' })).title).toBe('The traders are neutral');
    expect(look(storeOf({ wardens: 1, stance: 'ally' })).tone).toBe('good');
  });

  it('turns to defence when an enemy comes', () => {
    const store = storeOf({ holdings: holding('p1'), ships: [ship('s1', 'p1'), ship('x1', 'p2')] });
    expect(look(store).title).toBe('Defend your system');
    expect(look(store).tone).toBe('danger');
  });
});
