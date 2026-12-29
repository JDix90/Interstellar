import { describe, expect, it } from 'vitest';
import { DEFAULT_LIVERY, usesOf, type Player, type ServerMessage, type Ship, type StarSystem } from '@galaxy/shared';
import { patrolText, reachNote, runsLow, sackText, shipUpkeepText, shortNote, upkeepText, usesNote } from '../src/dangers.ts';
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
  store.apply({ type: 'welcome', paused: false, login: null, admin: 'no', map: 0, season: null, found: [], you: 'p1', token: 't', now: Date.now(), pace: 1, players: [{ ...ada, ...me }], ships, builds: [], holdings: [], rifts: [], relics: [], chronicle: [], natives: true, dangers: true, works: [], greats: [], riggers: [], freighters: [], piles: [], signals: [], governors: [], readings: [], scans: [], missed: [], piracy: { offer: null, mine: null, known: [] }, wardens: [], raiders: [], unrest: [], wild: [], trust: [], tide: { n: 1, origin: null, tremorAt: 50_000_000_000_000, startAt: 70_000_000_000_000, strikes: [], last: null }, ...more });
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
