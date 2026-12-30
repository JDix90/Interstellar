import { describe, expect, it } from 'vitest';
import { DEFAULT_LIVERY, POPULATIONS, usesOf, type Player, type ServerMessage, type Ship, type StarSystem } from '@galaxy/shared';
import { about, lasts, lowText, patrolText, reachNote, runsLow, sackText, shipUpkeepText, shortNote, upkeepText, usesNote } from '../src/dangers.ts';
import { effectText, totalsWith } from '../src/building.ts';
import { formatRate } from '../src/format.ts';
import { alertsOf } from '../src/hud.ts';
import { missionOf } from '../src/mission.ts';
import { GameStore } from '../src/store.ts';

const system = { id: 'alpha', name: 'Alpha', economy: 'mining', position: { x: 0, y: 0 } } as unknown as StarSystem;
const ada: Player = { id: 'p1', name: 'Ada', color: '#fff', livery: { ...DEFAULT_LIVERY }, online: true, credits: 100, income: 0, stock: { ore: 0, fuel: 0, food: 0 }, output: { ore: 0, fuel: 0, food: 0 }, asOf: Date.now(), capital: 'home', watch: 0, renown: 0, tideRenown: 0, allies: [], offers: [] };
const ship = (id: string, at = 'alpha'): Ship => ({ id, owner: 'p1', at, journey: null, claim: null, order: { kind: 'guard' }, fit: 'cutter' });
const friendly = (owner: string) => owner === 'p1';

function storeOf(me: Partial<Player> = {}, ships: Ship[] = [ship('s1')], more: Partial<Extract<ServerMessage, { type: 'welcome' }>> = {}): GameStore {
  const store = new GameStore();
  store.apply({ type: 'welcome', paused: false, login: null, admin: 'no', map: 0, season: null, found: [], you: 'p1', token: 't', now: Date.now(), pace: 1, players: [{ ...ada, ...me }], ships, builds: [], holdings: [], rifts: [], relics: [], chronicle: [], natives: true, dangers: true, works: [], greats: [], riggers: [], freighters: [], piles: [], signals: [], governors: [], readings: [], scans: [], dispatches: false, prototypes: false, foresight: null, pleas: [], log: [], left: null, piracy: { offer: null, mine: null, known: [] }, wardens: [], raiders: [], unrest: [], wild: [], trust: [], tide: { n: 1, origin: null, tremorAt: 50_000_000_000_000, startAt: 70_000_000_000_000, strikes: [], last: null }, ...more });
  store.placeOf = (id) => ({ home: { gx: 0, gy: 0 }, alpha: { gx: 1, gy: 0 }, far: { gx: 20, gy: 0 } })[id] ?? null;
  store.peopleAt = () => null;
  return store;
}
const patrol = { owner: 'p1', system: 'alpha', region: 'rim', left: 3, size: 4, toll: 60, until: Date.now() + 40_000, fighting: false };

describe('a patrol', () => {
  it('offers its toll, a fight or the way back, until one is chosen', () => {
    const store = storeOf({ patrol });
    const [alert] = alertsOf(store, friendly);
    expect(alert).toMatchObject({ tone: 'danger', toll: 'Pay 60 credits', payable: true, system: 'alpha' });
    expect(alert!.enter).toBeUndefined();
    expect(alertsOf(storeOf({ patrol, credits: 20 }), friendly)[0]!.payable).toBe(false);
    expect(missionOf(store, system, friendly).goals).toEqual([]);

    const fighting = storeOf({ patrol: { ...patrol, fighting: true } });
    expect(patrolText(fighting)).toMatchObject({ toll: '' });
    expect(alertsOf(fighting, friendly)[0]).toMatchObject({ enter: true });
    expect(missionOf(fighting, system, friendly).goals).toEqual([{ text: 'Destroy the patrol', value: '3 left', state: 'now' }]);
  });
});

describe('raiders after what is built', () => {
  const raid = { system: 'alpha', from: 'den', target: 'p0-mine', left: 2, comesAt: Date.now() + 30_000, until: Date.now() + 75_000 };

  it('are a warning on their way, and an alarm once they are there', () => {
    const store = storeOf({ raid });
    expect(sackText(store, raid).title).toBe('Raiders are coming for your mine');
    expect(alertsOf(store, friendly)[0]).toMatchObject({ tone: 'warn', enter: true });
    const here = { ...raid, here: true };
    expect(alertsOf(storeOf({ raid: here }, []), friendly)[0]).toMatchObject({ tone: 'danger', enter: false, title: 'Raiders are breaking into your mine' });
  });
});

describe('upkeep', () => {
  it('says what a thing uses, by the pace of the game', () => {
    expect(usesNote('mine', 2, 1)).toBe(`Uses ${usesOf('mine', 2).credits} credits and ${usesOf('mine', 2).fuel} fuel a minute.`);
    expect(usesNote('mine', 2, 600)).toMatch(/ an hour\.$/);
    expect(shipUpkeepText(2, 1)).toBe('');
    expect(shipUpkeepText(3, 1)).toBe('Keeping one more takes 5 credits, 2 food a minute.');
  });

  it('adds up what a player has', () => {
    expect(upkeepText(storeOf())).toBe('');
    expect(upkeepText(storeOf({}, ['a', 'b', 'c', 'd', 'e'].map((id) => ship(id))))).toMatch(/^Upkeep: 10 credits and 4 food a minute/);
  });

  it('warns of what has run out, and what that slows', () => {
    const alert = (output: number) => alertsOf(storeOf({ short: ['fuel', 'food'], output: { ore: 0, fuel: 1, food: output } }), friendly).find(({ key }) => key.startsWith('short'));
    expect(alert(-1)).toMatchObject({ tone: 'warn', title: 'You are out of fuel and food', text: expect.stringMatching(/You use more food than you make\.$/) });
    expect(alert(1)!.text).toMatch(/It is coming back up\.$/);
    expect(shortNote(['fuel'], 'mine', false)).toContain('half its pace');
    expect(shortNote(['fuel'], 'farm', false)).toBe('');
    expect(runsLow(10, -0.1, 1)).toBe(true);
    expect(runsLow(1000, -0.1, 1)).toBe(false);
    expect(runsLow(0, 0.1, 1)).toBe(false);
  });

  it('shows a loss as one', () => {
    expect([formatRate(-0.2), formatRate(0.2), formatRate(0), formatRate(-0.001)]).toEqual(['−12/min', '+12/min', '+0/min', '−3.6/h']);
  });
});

describe('distance from home', () => {
  it('is named beyond home space, and only where it matters', () => {
    expect(reachNote(storeOf(), 'alpha')).toBeNull();
    expect(reachNote(storeOf(), 'far')).toMatchObject({ name: 'The far reaches', far: true });
    expect(reachNote(storeOf({}, [], { dangers: false }), 'far')).toBeNull();
  });
});

describe('what building something would come to', () => {
  const rates = { income: 20 / 60, stock: { ore: 20, fuel: 20, food: 20 }, output: { ore: 0, fuel: 0, food: 0 } };
  const holding = { system: 'alpha', owner: 'p1', defence: 0, darkAt: null };

  it('is what it makes less what it uses, on top of all there is already', () => {
    const store = storeOf(rates);
    const uses = usesOf('mine', 1);
    const after = totalsWith(store, 'mine', 1);
    expect(after.ore * 60).toBeCloseTo(9);
    expect(after.fuel * 60).toBeCloseTo(-uses.fuel!);
    expect(after.credits * 60).toBeCloseTo(20 - uses.credits!);
    // A level more only adds what that level adds.
    expect(totalsWith(store, 'mine', 2).fuel * 60).toBeCloseTo(-(usesOf('mine', 2).fuel! - uses.fuel!));
  });

  it('says who works there, how it gets home, and what would run out because of it', () => {
    const store = storeOf(rates, [], { holdings: [holding] });
    store.populationAt = () => POPULATIONS.at(-1)!;
    const { text, drains } = effectText(store, 'alpha', 'mine', 1);
    expect(text).toMatch(/^Takes 1 of \d+ free workers?\. A freighter carries it home\. Total after: /);
    expect(text).toContain('ore +9/min');
    expect(text).toContain('fuel −2/min');
    expect(text).toContain('Fuel would run out in about 10 minutes.');
    expect(drains).toBe(true);
    // Nothing has to be carried where the stores are, and what is coming in faster than it is used does not run out.
    const rich = storeOf({ ...rates, capital: 'alpha', output: { ore: 0, fuel: 1, food: 0 } }, [], { holdings: [holding] });
    rich.populationAt = () => POPULATIONS.at(-1)!;
    expect(effectText(rich, 'alpha', 'mine', 1)).toMatchObject({ drains: false });
    expect(effectText(rich, 'alpha', 'mine', 1).text).not.toMatch(/freighter|run out/);
  });

  it('is told in minutes, in an alert, once something is about to run out', () => {
    expect(lasts(20, -2 / 60)).toBeCloseTo(600_000);
    expect(lasts(20, 0)).toBeNull();
    expect(about(600_000)).toBe('about 10 minutes');
    expect(lowText(storeOf(rates))).toBeNull();
    const store = storeOf({ ...rates, output: { ore: 0, fuel: 0, food: -5 / 60 } });
    expect(lowText(store)).toMatchObject({ title: 'Food runs out in about 4 minutes' });
    expect(alertsOf(store, friendly).some(({ title }) => title === 'Food runs out in about 4 minutes')).toBe(true);
  });
});
