import { describe, expect, it } from 'vitest';
import { DEFAULT_LIVERY, type Player, type ServerMessage, type Ship, type Tide } from '@galaxy/shared';
import { scenesFor } from '../src/prologue.ts';
import { GameStore } from '../src/store.ts';
import { readiness } from '../src/tide.ts';
import { tideView } from '../src/tidePanel.ts';

const T = Date.now();
const MIN = 60_000;
const pilot = (id: string, name: string, more: Partial<Player> = {}): Player => ({ id, name, color: '#fff', livery: { ...DEFAULT_LIVERY }, online: true, credits: 500, income: 5, stock: { ore: 100, fuel: 100, food: 100 }, output: { ore: 0, fuel: 0, food: 0 }, renown: 0, watch: 0, allies: [], offers: [], pirate: null, capital: 'home', asOf: T, ...more }) as unknown as Player;
const calm: Tide = { n: 1, origin: null, tremorAt: T + 80 * MIN, startAt: T + 110 * MIN, strikes: [], last: null } as unknown as Tide;
const ship = (id: string, at: string, more: Partial<Ship> = {}): Ship => ({ id, owner: 'p1', at, journey: null, claim: null, order: { kind: 'guard' }, fit: 'cutter', ...more }) as Ship;
/** An empire of so many systems: "home", "s1", "s2" and so on, each with as many batteries as given. */
const storeOf = (guns: number[], more: Partial<Extract<ServerMessage, { type: 'welcome' }>> = {}): GameStore => {
  const store = new GameStore((id) => id.toUpperCase());
  const holdings = guns.map((defence, i) => ({ system: i === 0 ? 'home' : `s${i}`, owner: 'p1', defence, darkAt: null }));
  store.apply({ type: 'welcome', paused: false, login: null, admin: 'no', map: 0, season: null, found: [], you: 'p1', token: 't', now: T, pace: 1, players: [pilot('p1', 'Ada')], ships: [], builds: [], holdings, rifts: [], tide: calm, relics: [], chronicle: [], odds: null, dispatches: false, prototypes: false, foresight: null, pleas: [], log: [], left: null, natives: true, dangers: true, wardens: [], raiders: [], works: [], unrest: [], greats: [], freighters: [], riggers: [], piles: [], signals: [], scans: [], readings: [], wild: [], trust: [], governors: [], ...more } as unknown as ServerMessage, T);
  store.now = () => T;
  return store;
};
const friendly = (id: string) => id === 'p1';

describe('the panel about the Tide', () => {
  it('says in the calm what is known, what is not, and what would hold if it came now', () => {
    const view = tideView(storeOf([3, 3, 0, 3]), friendly)!;
    expect(view).toMatchObject({ step: 0, title: 'Calm for 1:20:00', rowsTitle: 'If it came now, 3 of 4 should hold' });
    expect(view.text).toContain('30 minutes ahead');
    expect(view.text).toContain('Until then nobody knows');
    expect(view.text).toContain('at most 2 of your 4 systems');
    expect(view.rows).toEqual([{ system: 's2', text: 'Nothing is there to defend it.', state: 'Undefended' }]);
    expect(view.deeds[0]).toMatchObject({ system: 's2', text: expect.stringMatching(/^Add a battery at S2, for \d+ credits\.$/) });
  });

  it('says what an observatory has seen, and is sure only of where', () => {
    const view = tideView(storeOf([3, 3], { foresight: 'far' }), friendly)!;
    expect(view.title).toBe('Calm for 1:20:00');
    expect(view.text).toMatch(/^The observatory has seen that Tide 1 will come from FAR\. Which systems it strikes shows at the tremor/);
    expect(view.deeds).toEqual([{ text: 'Look at FAR, where it will come from.', system: 'far' }]);
  });

  it('puts people who got away before what was carried off', () => {
    const store = storeOf([3], { wild: [{ system: 'a', tide: 1, worth: 90, breakers: 0, taken: false }, { system: 'b', tide: 1, worth: 40, breakers: 2, taken: false, survivors: true }] });
    expect(tideView(store, friendly)!.wrecks.map(({ text }) => text)).toEqual([
      'People who got away from B wait to be fetched until the next tremor. A wreck there holds 40 credits, guarded by 2 Breakers.',
      'A wreck at A: 90 credits.',
    ]);
  });

  it('has nothing to ask of someone who is ready', () => {
    const view = tideView(storeOf([3, 3]), friendly)!;
    expect(view.rowsTitle).toBe('If it came now, all of 2 should hold');
    expect(view.rows).toEqual([]);
    expect(view.deeds).toEqual([]);
  });

  it('names each system in its path once that is known, and what is there to meet it', () => {
    const strikes = [
      { system: 's1', gathersAt: T + 5 * MIN, landsAt: T + 7 * MIN, breakers: null, outcome: null },
      { system: 's2', gathersAt: T - MIN, landsAt: T + MIN, breakers: 5, outcome: null },
    ];
    const view = tideView(storeOf([3, 3, 1], { tide: { ...calm, origin: 'far', tremorAt: T - 25 * MIN, startAt: T - MIN, strikes } as Tide }), friendly)!;
    expect(view.rowsTitle).toBe('In its path');
    expect(view.rows.map(({ system, state }) => [system, state])).toEqual(expect.arrayContaining([['s1', 'Should hold'], ['s2', 'Likely to fall']]));
    expect(view.rows.find(({ system }) => system === 's2')!.text).toBe('5 Breakers gathering. They attack in 1:00. There: 1 Battery.');
    expect(view.text).toContain('kept whole and earns you Renown');
    expect(view.deeds.some(({ text, system }) => system === 's2' && text.startsWith('Send ships to S2'))).toBe(true);
  });

  it('tells of orders only when nothing would come to help by itself', () => {
    const orders = (kind: 'guard' | 'relieve') => tideView(storeOf([3, 0], { ships: [ship('a', 'home', { order: { kind } } as Partial<Ship>)] }), friendly)!.deeds.filter(({ text }) => text.includes('Relieve')).length;
    expect(orders('guard')).toBe(1);
    expect(orders('relieve')).toBe(0);
  });

  it('says what the last one left behind, and shows nothing where there is no Tide', () => {
    const last = { n: 1, winner: 'p1', renown: 6, held: 3, fell: 1 };
    const store = storeOf([3], { tide: { ...calm, n: 2, last } as Tide, wild: [{ system: 'lost', breakers: 2, worth: 220 }] as never });
    const view = tideView(store, friendly)!;
    expect(view.last).toBe('Tide 1: 3 held and 1 fell. You earned the most, 6 Renown.');
    expect(view.wrecks).toEqual([{ system: 'lost', text: 'A wreck at LOST: 220 credits, guarded by 2 Breakers.' }]);
    expect(tideView(storeOf([3], { tide: null as never }), friendly)).toBeNull();
    expect(tideView(storeOf([3], { tide: { ...calm, tremorAt: Number.MAX_SAFE_INTEGER } as Tide }), friendly)).toBeNull();
  });

  it('puts what would fall first, and counts ships that are there', () => {
    const store = storeOf([0, 0, 3], { ships: ['a', 'b', 'c', 'd'].map((id) => ship(id, 'home', { fit: 'lance' })) });
    expect(readiness(store, friendly).map(({ system, holds, bare }) => [system, holds, bare])).toEqual([['s1', false, true], ['home', true, false], ['s2', true, false]]);
  });
});

describe('the opening', () => {
  it('goes from the whole galaxy to what is left of others, to the Tide, and home', () => {
    const store = storeOf([0], { relics: [{ id: 'lantern', at: 'old', carrier: null }] as never });
    const scenes = scenesFor(store, ['home', 'old', 'far']);
    expect(scenes.map(({ at, cold }) => [at, cold === true])).toEqual([[null, false], ['old', false], [null, true], ['home', false]]);
    expect(scenes.at(-1)!.text).toContain('This is HOME');
    expect(scenes.at(-1)!.aims).toHaveLength(3);
    // It turns no page by itself at the end, and is over in half a minute if left alone.
    expect(scenes.at(-1)!.ms).toBe(Infinity);
    expect(scenes.slice(0, -1).reduce((sum, { ms }) => sum + ms, 0)).toBeLessThan(30_000);
  });

  it('says nothing of a Tide that does not come', () => {
    const scenes = scenesFor(storeOf([0], { tide: { ...calm, tremorAt: Number.MAX_SAFE_INTEGER } as Tide }), ['home']);
    expect(JSON.stringify(scenes)).not.toContain('Tide');
  });
});
