import { describe, expect, it } from 'vitest';
import { DILEMMAS, DILEMMA_KINDS, noStock, type Governor, type Player, type ServerMessage, type Ship, type Works } from '@galaxy/shared';
import { choiceNote, courtFull, lacking, standing } from '../src/court.ts';
import { alertsOf } from '../src/hud.ts';
import { GameStore } from '../src/store.ts';

const T = Date.now();
const pilot = (id: string, name: string, credits = 500): Player => ({ id, name, color: '#fff', livery: { hull: 'ash', trim: 'pilot', mark: 'bands', fins: 'standard' }, online: true, credits, income: 0, stock: noStock(), output: noStock(), asOf: T, capital: 'alpha', watch: 0, renown: 0, tideRenown: 0, allies: [], offers: [] });
const governor = (more: Partial<Governor> = {}): Governor => ({ id: 'g1', name: 'Ilse Varga', owner: 'p1', at: 'beta', strength: 'builder', creed: 'people', loyalty: 55, captor: null, dilemma: null, leavesAt: null, startsAt: 0, ...more });
function storeOf(governors: Governor[], more: Partial<Extract<ServerMessage, { type: 'welcome' }>> = {}): GameStore {
  const store = new GameStore((id) => id);
  store.apply({ type: 'welcome', paused: false, login: null, admin: 'no', map: 0, season: null, found: [], you: 'p1', token: 't', now: T, pace: 1, players: [pilot('p1', 'Ada'), pilot('p2', 'Bob')], ships: [], builds: [], holdings: ['alpha', 'beta', 'gamma'].map((system) => ({ system, owner: 'p1', defence: 0, darkAt: null })), rifts: [], relics: [], chronicle: [], natives: true, dangers: false, works: [], greats: [], riggers: [], freighters: [], piles: [], signals: [], governors, readings: [], scans: [], dispatches: false, prototypes: false, foresight: null, pleas: [], log: [], left: null, piracy: { offer: null, mine: null, known: [] }, wardens: [], raiders: [], unrest: [], wild: [], trust: [], tide: { n: 1, origin: null, tremorAt: T + 5e7, startAt: T + 7e7, strikes: [], last: null }, ...more });
  store.now = () => T;
  return store;
}
const alerts = (store: GameStore, seen: string[] = []) => alertsOf(store, (id) => id === 'p1', (id) => seen.includes(id)).filter((alert) => alert.governor);

describe('governors in the interface', () => {
  it('are one for every three systems', () => {
    expect(courtFull(storeOf([]))).toBeNull();
    expect(courtFull(storeOf([governor()]))).toContain('takes 6');
    // One held captive leaves room for another.
    expect(courtFull(storeOf([governor({ at: null, captor: 'p2' })]))).toBeNull();
  });

  it('raise an alert when they want a decision, and a sharper one when they are leaving', () => {
    expect(alerts(storeOf([governor()]))).toEqual([]);
    const [ask] = alerts(storeOf([governor({ dilemma: { kind: 'strike', until: T + 60_000 } })]));
    expect(ask).toMatchObject({ tone: 'warn', title: DILEMMAS.strike.title, governor: 'g1', see: 'Decide' });
    expect(ask!.text).toContain('1:00');
    expect(alerts(storeOf([governor({ loyalty: 0, leavesAt: T + 60_000 })]))[0]).toMatchObject({ tone: 'danger', title: 'beta is about to break away' });
    expect(alerts(storeOf([governor({ at: 'alpha', loyalty: 0, leavesAt: T + 60_000 })]))[0]!.title).toContain('resign');
    // Somebody else's are nobody's business.
    expect(alerts(storeOf([governor({ owner: 'p2', dilemma: { kind: 'strike', until: T + 60_000 } })]))).toEqual([]);
  });

  it('tell of captives until they have been looked at', () => {
    const mine = storeOf([governor({ owner: 'p2', at: null, captor: 'p1' })]);
    expect(alerts(mine)[0]!.title).toContain('You hold Ilse Varga captive');
    expect(alerts(mine, ['g1|p1'])).toEqual([]);
    expect(alerts(mine, ['g1|null']).length).toBe(1);
    expect(standing(mine, mine.governors.get('g1')!)).toBe('Your captive · served Bob');
  });

  it('say what each choice costs, and what they think of it', () => {
    for (const kind of DILEMMA_KINDS) for (const choice of DILEMMAS[kind].choices) {
      const note = choiceNote(choice, choice.pleases, 'Ilse Varga');
      expect(note).toMatch(/Ilse would do this\.$/);
      expect(note.includes('Costs')).toBe(choice.costs !== undefined);
      expect(note).not.toMatch(/undefined|\b0 credits/);
    }
    expect(lacking(storeOf([]), { credits: 501 })).toContain('credit');
    expect(lacking(storeOf([]), { credits: 500 })).toBeNull();
    expect(lacking(storeOf([]), undefined)).toBeNull();
  });
});

it('warns of enemies on their way to a watch post, and only there', () => {
  const works: Works[] = [{ system: 'beta', works: [], guards: 0, returnsAt: null, role: 'watch' }];
  const foe = (to: string): Ship => ({ id: 's', owner: 'p2', at: 'far', journey: { stops: [{ id: 'far', at: T - 1000, lane: null }, { id: to, at: T + 9000, lane: null }] }, claim: null, order: { kind: 'guard' }, fit: 'lance' });
  const about = (to: string) => alertsOf(storeOf([], { works, ships: [foe(to)] }), (id) => id === 'p1').filter((alert) => alert.key.startsWith('inbound'));
  expect(about('beta')[0]!.text).toContain("Your watch post sees Bob's 1 Lance");
  expect(about('gamma')).toEqual([]);
});
