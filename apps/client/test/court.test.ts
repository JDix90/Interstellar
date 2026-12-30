import { describe, expect, it } from 'vitest';
import { DILEMMAS, DILEMMA_KINDS, isCruel, noStock, type Governor, type Player, type Raid, type ServerMessage, type Unrest, type Ship, type Works } from '@galaxy/shared';
import { choiceNote, courtFull, governorText, lacking, offersAt, ruleLines, standing } from '../src/court.ts';
import { feeling } from '../src/dangers.ts';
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

describe('governors who rule by fear', () => {
  const angry = (level: number, more: Partial<Unrest> = {}): { unrest: Unrest[] } => ({ unrest: [{ system: 'beta', level, risesAt: null, worlds: null, ...more }] });
  const beaten = (raid: Partial<Raid> = {}) => ({ players: [{ ...pilot('p1', 'Ada'), capital: 'alpha', raid: { system: 'beta', from: 'far', target: 'k0city', left: 5, comesAt: T + 90_000, until: T + 135_000, rebels: true as const, ...raid } }] });

  it('are one of those on offer, marked as such, anywhere but at a capital', () => {
    const store = storeOf([], { players: [{ ...pilot('p1', 'Ada'), capital: 'alpha' }] });
    expect(offersAt(store, 'beta').map(({ strength }) => isCruel(strength))).toEqual([false, false, false, true]);
    expect(offersAt(store, 'alpha').some(({ strength }) => isCruel(strength))).toBe(false);
    expect(governorText('taskmaster')).toMatch(/twice as much\. Its cities eat twice as much/);
    expect(governorText('builder')).not.toContain('hate');
  });

  it('say how their people feel, and of an enforcer only a hint', () => {
    const cruel = governor({ strength: 'taskmaster' });
    expect(feeling(storeOf([]), 'beta')).toBeNull();
    expect(feeling(storeOf([cruel], angry(20, { eases: true })), 'beta')).toMatchObject({ text: expect.stringContaining('they hate their governor'), tone: 'warn' });
    expect(feeling(storeOf([cruel], angry(50, { eases: true })), 'beta')!.tone).toBe('danger');
    expect(feeling(storeOf([], angry(20, { eases: true })), 'beta')!.text).toContain('calming down');
    expect(feeling(storeOf([], angry(20)), 'beta')!.text).toContain('build here to win its people over');
    const store = storeOf([governor({ strength: 'enforcer' })], angry(0, { hushed: 2 }));
    expect(feeling(store, 'beta')!.text).toBe('held down by their governor: nobody looks up');
    expect(ruleLines(store, store.governors.get('g1')!)).toEqual(['Its people are held down by their governor: nobody looks up.']);
    // It stays known when it is sent again, though its level is nothing.
    store.apply({ type: 'delta', now: T, ...angry(0, { hushed: 0 }) } as ServerMessage);
    expect(feeling(store, 'beta')!.text).toContain('quiet');
  });

  it('say when the next crew comes', () => {
    const lines = (pressed: number) => { const store = storeOf([governor({ strength: 'pressganger', pressed })]); return ruleLines(store, store.governors.get('g1')!); };
    expect(lines(2)[0]).toMatch(/^Another Cutter in about 3 min/);
    expect(lines(5)[0]).toBe('Your fleet has no room for another crew.');
    // One who is not there yet does nothing.
    const store = storeOf([governor({ strength: 'pressganger', startsAt: T + 1000 })]);
    expect(ruleLines(store, store.governors.get('g1')!)).toEqual([]);
  });

  it('are what to do about a resistance until its friends are there', () => {
    const sack = (store: GameStore) => alertsOf(store, (id) => id === 'p1').find(({ key }) => key.startsWith('sack'))!;
    const coming = sack(storeOf([governor({ strength: 'taskmaster' })], beaten()));
    expect(coming).toMatchObject({ tone: 'danger', title: 'A resistance has formed at beta', governor: 'g1', see: 'Dismiss' });
    expect(coming.text).toBe('5 ships from far come to help it in 1:30. Dismiss Ilse Varga before then and they turn back.');
    expect(sack(storeOf([], beaten())).text).toContain('Beat them, or the system breaks away.');
    const here = storeOf([governor({ strength: 'taskmaster' })], beaten({ here: true }));
    expect(sack(here)).toMatchObject({ title: 'They are fighting to free beta' });
    expect(sack(here).governor).toBeUndefined();
    expect([here.rebelsAt('beta'), here.rebelsAt('alpha'), here.rebelsAt(null)]).toEqual([true, false, false]);
  });

  it('are what to do about a rising too', () => {
    const rising = angry(70, { eases: true, risesAt: T + 60_000 });
    const alert = alertsOf(storeOf([governor({ strength: 'pressganger' })], rising), (id) => id === 'p1').find(({ key }) => key === 'unrest|beta')!;
    expect(alert).toMatchObject({ text: 'In 1:00, unless you dismiss Ilse Varga.', governor: 'g1', see: 'Dismiss' });
  });
});

it('warns of enemies on their way to a watch post, and only there', () => {
  const works: Works[] = [{ system: 'beta', works: [], guards: 0, returnsAt: null, role: 'watch' }];
  const foe = (to: string): Ship => ({ id: 's', owner: 'p2', at: 'far', journey: { stops: [{ id: 'far', at: T - 1000, lane: null }, { id: to, at: T + 9000, lane: null }] }, claim: null, order: { kind: 'guard' }, fit: 'lance' });
  const about = (to: string) => alertsOf(storeOf([], { works, ships: [foe(to)] }), (id) => id === 'p1').filter((alert) => alert.key.startsWith('inbound'));
  expect(about('beta')[0]!.text).toContain("Your watch post sees Bob's 1 Lance");
  expect(about('gamma')).toEqual([]);
});
