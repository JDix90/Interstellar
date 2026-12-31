import { describe, expect, it } from 'vitest';
import type { FieldUnit, Fit, Player, ServerMessage, Ship } from '@galaxy/shared';
import { ORBIT, BASE_FLEET, type Work, ALLY_TRUST, DEFAULT_LIVERY, peopleOf } from '@galaxy/shared';
import { tideStatus, wildNote, wreckText } from '../src/tide.ts';
import { GameStore } from '../src/store.ts';

const ada: Player = { id: 'p1', name: 'Ada', color: '#fff', livery: { ...DEFAULT_LIVERY }, online: true, credits: 10, income: 5, stock: { ore: 0, fuel: 0, food: 0 }, output: { ore: 0, fuel: 0, food: 0 }, asOf: 0, capital: null, watch: 0, renown: 0, tideRenown: 0, allies: [], offers: [] };
const bob: Player = { id: 'p2', name: 'Bob', color: '#000', livery: { ...DEFAULT_LIVERY }, online: true, credits: 0, income: 0, stock: { ore: 0, fuel: 0, food: 0 }, output: { ore: 0, fuel: 0, food: 0 }, asOf: 0, capital: null, watch: 0, renown: 0, tideRenown: 0, allies: [], offers: [] };
const adaShip: Ship = { id: 's1', owner: 'p1', at: 'alpha', journey: null, claim: null, order: { kind: 'guard' }, fit: 'cutter' };
const bobShip: Ship = { id: 's2', owner: 'p2', at: 'beta', journey: null, claim: null, order: { kind: 'guard' }, fit: 'cutter' };
const welcome: Extract<ServerMessage, { type: 'welcome' }> = { type: 'welcome', paused: false, login: null, admin: 'no', map: 0, season: null, found: [], you: 'p1', token: 't', now: 0, pace: 1, players: [ada, bob], ships: [adaShip, bobShip], builds: [], holdings: [{ system: 'alpha', owner: 'p1', defence: 2, darkAt: null }], rifts: [], relics: [], chronicle: [], natives: false, dangers: false, works: [],
  greats: [], riggers: [], freighters: [],
  piles: [],
  signals: [],
  governors: [],
  readings: [], scans: [], dispatches: false, prototypes: false, foresight: null, pleas: [], log: [], left: null, piracy: { offer: null, mine: null, known: [] }, wardens: [], raiders: [], unrest: [], wild: [], trust: [], tide: { n: 1, origin: null, tremorAt: 50_000, startAt: 70_000, strikes: [], last: null } };

describe('GameStore', () => {
  it('takes the whole state from a welcome and tells listeners', () => {
    const store = new GameStore();
    let calls = 0;
    store.subscribe(() => calls++);
    store.apply({ ...welcome, now: 5000 }, 4000);
    expect(store.link).toBe('online');
    expect(store.me).toEqual(ada);
    expect(store.myShips).toEqual([adaShip]);
    expect(store.shipsOf('p2')).toEqual([bobShip]);
    expect(store.systemsOf('p1')).toBe(1);
    expect(store.systemsOf('p2')).toBe(0);
    expect(store.defenceLevelsOf('p1')).toBe(2);
    expect(calls).toBe(1);
    // The server clock is a second ahead of this device's.
    expect(Math.abs(store.now() - Date.now() - 1000)).toBeLessThan(50);
  });

  it('forgets players who have left, after telling of what they did', () => {
    const store = new GameStore();
    store.apply({ ...welcome, players: [{ ...ada, allies: ['p2'] }, { ...bob, allies: ['p1'] }] }, 0);
    store.apply({ type: 'delta', now: 0, players: [ada], gone: ['s2'], left: ['p2'] }, 0);
    expect(store.notice).toBe('Your alliance with Bob has ended.');
    expect([...store.players.keys()]).toEqual(['p1']);
  });

  it('knows when it is not let in, and why', () => {
    const store = new GameStore();
    store.bar('invite', 'That code is not one of ours.');
    expect([store.link, store.barred, store.shut]).toEqual(['barred', 'That code is not one of ours.', 'invite']);
    store.apply(welcome, 0);
    expect(store.link).toBe('online');
  });

  it('knows whether its pilot is saved', () => {
    const store = new GameStore();
    store.apply(welcome, 0);
    expect(store.login).toBeNull();
    store.apply({ type: 'login', name: 'Ada', recovery: null, admin: 'open' }, 0);
    expect([store.login, store.admin]).toEqual(['Ada', 'open']);
    store.apply({ ...welcome, login: 'Ada L' }, 0);
    expect(store.login).toBe('Ada L');
  });

  it('replaces only what a delta names, and removes ships that are gone', () => {
    const store = new GameStore();
    store.apply(welcome, 0);
    const moving: Ship = { ...bobShip, journey: { stops: [{ id: 'beta', at: 10, lane: null }, { id: 'gamma', at: 20, lane: null }] } };
    store.apply({ type: 'delta', now: 0, ships: [moving], players: [{ ...bob, online: false }], holdings: [{ system: 'alpha', owner: 'p2', defence: 0, darkAt: null }] }, 0);
    expect(store.shipsOf('p2')[0]?.journey?.stops).toHaveLength(2);
    expect(store.players.get('p2')?.online).toBe(false);
    expect(store.myShips).toEqual([adaShip]);
    expect(store.players.get('p1')).toEqual(ada);
    expect(store.systemsOf('p2')).toBe(1);
    expect(store.systemsOf('p1')).toBe(0);
    expect(store.defences.size).toBe(0);

    store.apply({ type: 'delta', now: 0, gone: ['s1'] }, 0);
    expect(store.myShips).toEqual([]);
    expect(store.ships.size).toBe(1);
  });

  it('knows which ships batteries hold off, and how damaged the batteries are', () => {
    const store = new GameStore((id) => id.toUpperCase());
    store.apply({ ...welcome, natives: true }, 0);
    expect(store.heldOff('p2', 'alpha')).toBe(true);
    expect(store.heldOff('p1', 'alpha')).toBe(false);
    store.apply({ type: 'delta', now: 0, ships: [{ ...bobShip, at: 'alpha' }] }, 0);
    expect(store.notice).toContain("Bob's ship has reached ALPHA");
    store.apply({ type: 'delta', now: 0, holdings: [{ system: 'alpha', owner: 'p1', defence: 2, hulls: [50, 120], darkAt: null }] }, 0);
    expect(store.batteryHulls.get('alpha')).toEqual([50, 120]);
    store.apply({ type: 'delta', now: 0, holdings: [{ system: 'alpha', owner: 'p1', defence: 2, darkAt: null }] }, 0);
    expect(store.batteryHulls.size).toBe(0);
    // Not an ally's ships, nor anyone's once the batteries are down or gone.
    store.apply({ type: 'delta', now: 0, players: [{ ...ada, allies: ['p2'] }] }, 0);
    expect(store.heldOff('p2', 'alpha')).toBe(false);
    store.apply({ type: 'delta', now: 0, players: [ada], holdings: [{ system: 'alpha', owner: 'p1', defence: 2, darkAt: 1 }] }, 0);
    expect(store.heldOff('p2', 'alpha')).toBe(false);
    store.apply({ type: 'delta', now: 0, holdings: [{ system: 'alpha', owner: 'p1', defence: 0, darkAt: null }] }, 0);
    expect(store.heldOff('p2', 'alpha')).toBe(false);
  });

  it('reports a fight ships were left to, against batteries or wardens', () => {
    const store = new GameStore((id) => id.toUpperCase());
    store.apply({ ...welcome, natives: true }, 0);
    const force = { guns: 20, hull: 200, hullLeft: 90, fled: false };
    const attacker = { ...force, ships: ['cutter' as const, 'cutter' as const], lost: ['cutter' as const], fled: true };
    store.apply({ type: 'delta', now: 0, battles: [{ at: 'beta', attacker: 'p1', defender: 'p2', by: 'ship', passing: false, forces: { attacker, defender: { ...force, ships: ['battery'], lost: [] } } }] }, 0);
    expect(store.reports.at(-1)).toMatchObject({ title: 'Bob drove you off', where: 'At BETA, with nobody flying.' });
    expect(store.notice).toMatch(/^Bob drove you off at BETA\. .*fallen back to the edge of the system, out of reach\.$/);
    // With somewhere to go, they are on their way there, which comes in the same message.
    const journey = { stops: [{ id: 'beta', at: 0, lane: null }, { id: 'delta', at: 9000, lane: null }] };
    store.apply({ type: 'delta', now: 0, ships: [{ id: 'away', owner: 'p1', at: 'beta', journey, claim: null, order: { kind: 'guard' }, fit: 'cutter' }], battles: [{ at: 'beta', attacker: 'p1', defender: 'p2', by: 'ship', passing: false, forces: { attacker, defender: { ...force, ships: ['battery'], lost: [] } } }] }, 0);
    expect(store.notice).toMatch(/^Bob drove you off at BETA\. .*What is left is falling back to DELTA\.$/);
    store.apply({ type: 'delta', now: 0, battles: [{ at: 'gamma', attacker: 'p1', defender: '', by: 'wardens', passing: false, forces: { attacker: { ...attacker, lost: [], fled: false }, defender: { ...force, ships: ['hulk'], lost: ['hulk'] } } }] }, 0);
    expect(store.reports.at(-1)!.title).toBe('You beat the wardens');
  });

  it('tells this player about their own battles by name, and not about others', () => {
    const store = new GameStore((id) => id.toUpperCase());
    store.apply(welcome, 0);
    store.apply({ type: 'delta', now: 0, battles: [{ at: 'alpha', attacker: 'p2', defender: 'p1', by: 'defences', passing: false }] }, 0);
    expect(store.notice).toBe("Your defences at ALPHA destroyed Bob's ship.");
    // Fights flown by hand lose one side's ship at a time, unless both go at once.
    const shot = { at: 'alpha', attacker: 'p2', defender: 'p1', by: 'guns', passing: false } as const;
    const lost = { ...shot, attacker: 'p1', defender: 'p2' } as const;
    store.apply({ type: 'delta', now: 0, battles: [shot] }, 0);
    expect(store.notice).toBe("Your ships destroyed one of Bob's at ALPHA.");
    store.apply({ type: 'delta', now: 0, battles: [lost] }, 0);
    expect(store.notice).toContain('Bob destroyed your ship at ALPHA.');
    store.apply({ type: 'delta', now: 0, battles: [lost, shot] }, 0);
    expect(store.notice).toContain("Your ship and Bob's destroyed each other at ALPHA.");
    store.setNotice(null);
    store.apply({ type: 'delta', now: 0, battles: [{ at: 'alpha', attacker: 'p2', defender: 'p3', by: 'ship', passing: false }] }, 0);
    expect(store.notice).toBeNull();
  });

  it('follows an alliance from offer to end, and says so', () => {
    const store = new GameStore();
    store.apply(welcome, 0);
    expect(store.relation('p2')).toBe('none');
    store.apply({ type: 'delta', now: 0, players: [{ ...bob, offers: ['p1'] }] }, 0);
    expect(store.relation('p2')).toBe('invited');
    expect(store.notice).toBe('Bob offers you an alliance.');
    store.apply({ type: 'delta', now: 0, players: [{ ...ada, allies: ['p2'] }, { ...bob, allies: ['p1'] }] }, 0);
    expect(store.relation('p2')).toBe('ally');
    expect(store.notice).toBe('You and Bob are now allies.');
    store.apply({ type: 'delta', now: 0, players: [ada, bob] }, 0);
    expect(store.relation('p2')).toBe('none');
    expect(store.notice).toBe('Your alliance with Bob has ended.');
    store.apply({ type: 'delta', now: 0, players: [{ ...ada, offers: ['p2'] }] }, 0);
    expect(store.relation('p2')).toBe('offered');
    expect(store.relation('p1')).toBe('none');
  });

  it('starts clean after reconnecting, and keeps the last refusal to show', () => {
    const store = new GameStore();
    store.apply(welcome, 0);
    store.apply({ type: 'error', code: 'already-there', message: 'That ship is already there.' });
    expect(store.notice).toBe('That ship is already there.');
    store.setLink('offline');
    store.apply({ ...welcome, players: [ada], ships: [adaShip], holdings: [] }, 0);
    expect(store.players.size).toBe(1);
    expect(store.ships.size).toBe(1);
    expect(store.holdings.size).toBe(0);
    expect(store.notice).toBeNull();
    expect(store.link).toBe('online');
  });

  it('tracks supply, and tells the player when a system is cut off or their capital falls', () => {
    const store = new GameStore((id) => id.toUpperCase());
    store.apply({ ...welcome, pace: 600, players: [{ ...ada, capital: 'alpha' }, bob] }, 0);
    expect(store.pace).toBe(600);
    expect(store.supplyOf('alpha')).toBe('supplied');

    const soon = store.now() + 60_000;
    store.apply({ type: 'delta', now: store.now(), holdings: [{ system: 'gamma', owner: 'p1', defence: 0, darkAt: soon }] });
    expect(store.notice).toBe('GAMMA is cut off from your capital.');
    expect(store.supplyOf('gamma')).toBe('cut');
    expect(store.cutOffOf('p1')).toBe(1);
    // The same news again is not repeated.
    store.setNotice(null);
    store.apply({ type: 'delta', now: store.now(), holdings: [{ system: 'gamma', owner: 'p1', defence: 1, darkAt: soon }] });
    expect(store.notice).toBeNull();

    store.apply({ type: 'delta', now: store.now(), holdings: [{ system: 'gamma', owner: 'p1', defence: 1, darkAt: store.now() - 1 }] });
    expect(store.supplyOf('gamma')).toBe('dark');
    store.setNotice('GAMMA is cut off from your capital.');
    store.apply({ type: 'delta', now: store.now(), holdings: [{ system: 'gamma', owner: 'p1', defence: 1, darkAt: null }] });
    expect(store.supplyOf('gamma')).toBe('supplied');
    expect(store.notice).toBeNull();
    expect(store.cutOffOf('p1')).toBe(0);

    store.apply({ type: 'delta', now: store.now(), players: [{ ...ada, capital: null }] });
    expect(store.notice).toMatch(/capital has fallen/);
  });

  it('tracks a breaking alliance, and reports sieges', () => {
    const store = new GameStore((id) => id.toUpperCase());
    store.apply(welcome, 0);
    const rift = { id: 'r1', by: 'p2', with: 'p1', origin: 'beta', at: 0 };
    store.apply({ type: 'delta', now: 0, rifts: [rift] }, 0);
    expect(store.riftWith('p2')).toEqual(rift);
    expect(store.notice).toBe('Bob has broken your alliance at BETA. The break is spreading from there.');

    store.apply({ type: 'delta', now: 0, ships: [{ ...bobShip, at: 'alpha', claim: { startedAt: 0, doneAt: Date.now() + 90_000 } }] }, 0);
    expect(store.notice).toMatch(/^Bob is besieging ALPHA\. It falls in 1:(30|29) unless the siege is broken\.$/);

    store.apply({ type: 'delta', now: 0, healed: ['r1'] }, 0);
    expect(store.riftWith('p2')).toBeNull();
  });

  it('knows which systems are wild, whose people then answer to nobody, until they are tamed', () => {
    const store = new GameStore((id) => id.toUpperCase());
    const wild = { system: 'gamma', tide: 3, worth: 120, breakers: 2, taken: false };
    // They were allies once, which counts for nothing now.
    store.apply({ ...welcome, natives: true, dangers: false, wild: [wild], trust: [{ system: 'gamma', trust: ALLY_TRUST }] }, 0);
    expect(store.isWild('gamma')).toBe(true);
    expect(store.wardensAt('gamma')).toBeGreaterThan(0);
    expect(store.peopleAt('gamma')).toBeNull();
    expect(store.alliedPeoples).toEqual([]);
    expect(wildNote(wild)).toBe('wild since Tide 3 took it, with a wreck worth 120 credits in its outskirts, guarded by 2 Breakers');
    expect(wreckText(wild)).toContain('for 6 seconds to recover 120 credits. 2 Breakers guard it');
    store.apply({ type: 'delta', now: 0, wild: [{ ...wild, taken: true, breakers: 0 }] }, 0);
    expect(store.isWild('gamma')).toBe(false);
    expect(wildNote(store.wild.get('gamma')!)).toBe('a wreck worth 120 credits in its outskirts');
    store.apply({ type: 'delta', now: 0, tamed: ['gamma'] }, 0);
    expect(store.wild.size).toBe(0);
    expect(wreckText(undefined)).toBe('');
  });

  it('keeps news that other news follows, and counts the same news twice', () => {
    const store = new GameStore((id) => id.toUpperCase());
    store.apply(welcome, 0);
    store.apply({ type: 'news', text: 'BETA has declared itself free.' }, 0);
    store.apply({ type: 'delta', now: 0, holdings: [{ system: 'alpha', owner: 'p1', defence: 2, darkAt: 9000 }] }, 0);
    expect(store.news.map(({ text }) => text)).toEqual(['BETA has declared itself free.', 'ALPHA is cut off from your capital.']);
    // Mended again, only that is no longer news.
    store.apply({ type: 'delta', now: 0, holdings: [{ system: 'alpha', owner: 'p1', defence: 2, darkAt: null }] }, 0);
    expect(store.news.map(({ text }) => text)).toEqual(['BETA has declared itself free.']);
    store.apply({ type: 'error', code: 'contested', message: 'Enemy ships are docked there.' }, 0);
    const first = store.news.at(-1)!.id;
    store.apply({ type: 'error', code: 'contested', message: 'Enemy ships are docked there.' }, 0);
    expect(store.news).toHaveLength(2);
    expect(store.news.at(-1)!.id).toBeGreaterThan(first);
  });

  it('knows where enemies stop work and journeys, and where they are only held off', () => {
    const store = new GameStore((id) => id);
    store.apply({ ...welcome, natives: true, dangers: false, ships: [adaShip, { ...bobShip, at: 'alpha' }] }, 0);
    // Batteries hold them at the edge: worlds cannot be built on, but ships can.
    expect([store.enemiesAt('alpha'), store.contested('alpha'), store.blockades.size]).toEqual([true, false, 0]);
    store.apply({ type: 'delta', now: 0, holdings: [{ system: 'alpha', owner: 'p1', defence: 0, darkAt: null }] }, 0);
    expect([store.enemiesAt('alpha'), store.contested('alpha'), [...store.blockades]]).toEqual([true, true, ['alpha']]);
    // Where a broken alliance has not arrived yet they are friends still.
    store.friendly = () => true;
    expect([store.enemiesAt('alpha'), store.contested('alpha'), store.blockades.size]).toEqual([false, false, 0]);
  });

  it('does not let what came of it hide the news of helping an ally against the Tide', () => {
    const store = new GameStore((id) => id.toUpperCase());
    store.apply({ ...welcome, natives: true }, 0);
    const news = 'Your ships fought the Tide at BETA, which held. You lost Cutter, and earned 4 Renown.';
    store.apply({ type: 'news', text: news }, 0);
    store.apply({ type: 'delta', now: 0, gone: ['s1'], battles: [{ at: 'beta', attacker: 'p1', defender: '', by: 'tide', passing: false }] }, 0);
    expect(store.notice).toBe(news);
    // Only the changes that came with it: what happens next is news again.
    store.apply({ type: 'news', text: 'Something else.' }, 0);
    store.apply({ type: 'delta', now: 0 }, 0);
    expect(store.notice).toBe('Something else.');
  });

  it('follows the Tide: what it is coming for, what holds, what falls and how it ends', () => {
    const store = new GameStore((id) => id.toUpperCase());
    const now = Date.now();
    const friendly = (id: string) => id === 'p1';
    store.apply({ ...welcome, now, natives: true }, now);
    const strike = { system: 'alpha', gathersAt: now + 90_000, landsAt: now + 130_000, breakers: null as number | null, outcome: null };
    const tide = { n: 1, origin: 'beta', tremorAt: now, startAt: now + 90_000, strikes: [strike], last: null };
    store.apply({ type: 'delta', now, tide }, now);
    expect(store.notice).toMatch(/^A tremor at BETA: Tide 1 is coming for ALPHA, in 1:(30|29)\.$/);
    // Two batteries would see off the one breaker that comes for a pilot with one system.
    expect(tideStatus(store, friendly)).toMatchObject({ text: expect.stringMatching(/^Tide 1 comes from BETA\. ALPHA: 1 Breaker in 1:(30|29), would hold\.$/), near: false });

    const here = now + 91_000;
    store.apply({ type: 'delta', now: here, tide: { ...tide, strikes: [{ ...strike, breakers: 6 }] } }, now);
    expect(store.notice).toMatch(/^6 Breakers are gathering at ALPHA, and will attack in 0:39\.$/);
    expect(tideStatus(store, friendly)).toMatchObject({ text: expect.stringMatching(/6 Breakers gathering, to attack in 0:39, would not hold\.$/), near: true });

    // One of two strikes is settled, and soon after it the Tide is over: both are worth knowing.
    const two = new GameStore((id) => id.toUpperCase());
    two.apply({ ...welcome, now, natives: true, dangers: false, tide: { ...tide, strikes: [{ ...strike, breakers: 6 }, { ...strike, system: 'beta' }] } }, now);
    two.apply({ type: 'delta', now, players: [{ ...ada, renown: 8 }], tide: { ...tide, strikes: [{ ...strike, breakers: 0, outcome: 'held' }, { ...strike, system: 'beta' }] } }, now);
    two.apply({ type: 'delta', now, tide: { n: 2, origin: null, tremorAt: now + 400_000, startAt: now + 500_000, strikes: [], last: { n: 1, winner: 'p1', renown: 8, held: 1, fell: 1 } } }, now);
    expect(two.notice).toBe('ALPHA held against the Tide, and earned you 8 Renown. Tide 1 is over. You earned the most in it: 8 Renown.');

    // The last strike is settled and the Tide is over in the same message.
    const next = { n: 2, origin: null, tremorAt: now + 400_000, startAt: now + 500_000, strikes: [], last: { n: 1, winner: 'p1', renown: 8, held: 1, fell: 0 } };
    store.apply({ type: 'delta', now: here, players: [{ ...ada, renown: 8 }], tide: next }, now);
    expect(store.notice).toBe('ALPHA held against the Tide, and earned you 8 Renown. Tide 1 is over. You earned the most in it: 8 Renown.');

    store.apply({ type: 'delta', now: here, tide: { ...tide, n: 2, strikes: [{ ...strike, breakers: 6 }] } }, now);
    const force = { ships: ['breaker' as const], lost: [], guns: 8, hull: 480, hullLeft: 400, fled: false };
    store.apply({ type: 'delta', now: here, players: [{ ...ada, renown: 8, capital: null }], freed: ['alpha'], battles: [{ at: 'alpha', attacker: '', defender: 'p1', by: 'tide', passing: false, forces: { attacker: force, defender: { ...force, ships: ['battery'], lost: ['battery'] } } }], tide: { ...next, n: 3, last: { n: 2, winner: null, renown: 0, held: 0, fell: 1 } } }, now);
    expect(store.notice).toBe('The Tide took ALPHA, and your capital with it. Choose a system you hold and plant a new one. Tide 2 is over.');
    expect(store.reports.at(-1)!.title).toBe('The Tide beat you');
    expect(store.systemsOf('p1')).toBe(0);
    expect(store.defenceLevelsOf('p1')).toBe(0);
  });

  it('accounts for battles settled out of sight, newest first, until they are dismissed', () => {
    const store = new GameStore((id) => id.toUpperCase());
    store.apply(welcome, 0);
    const force = (ships: Fit[], lost: Fit[], hullLeft: number, fled = false) => ({ ships, lost, guns: ships.length * 10, hull: ships.length * 100, hullLeft, fled });
    const strong = force(['cutter', 'cutter', 'cutter'], [], 210);
    const weak = force(['cutter', 'cutter'], ['cutter'], 60, true);
    const battle = { at: 'alpha', attacker: 'p1', defender: 'p2', by: 'ship', passing: true } as const;
    store.apply({ type: 'delta', now: 0, battles: [{ ...battle, between: ['beta', 'alpha'], forces: { attacker: strong, defender: weak } }] }, 0);
    expect(store.reports.at(-1)).toMatchObject({
      title: 'You drove Bob off',
      where: 'In flight between BETA and ALPHA.',
      why: 'You had more ships, heavier guns (30 damage a second to 20) and more hull (300 to 200). Damage mends once your ships dock.',
    });
    store.apply({ type: 'delta', now: 0, battles: [{ ...battle, forces: { attacker: weak, defender: strong } }] }, 0);
    expect(store.reports.at(-1)).toMatchObject({ title: 'Bob drove you off', where: 'Your ships ran into their blockade at ALPHA.' });
    expect(store.reports.at(-1)!.why).toMatch(/^They had more ships.*What is left is heading back to its last stop\.$/);
    const single = force(['cutter'], ['cutter'], 0);
    store.apply({ type: 'delta', now: 0, battles: [{ ...battle, forces: { attacker: single, defender: single } }] }, 0);
    expect(store.reports.at(-1)).toMatchObject({ title: 'You and Bob destroyed each other', why: 'The two sides were an even match. Ships lost are gone for good.' });
    store.apply({ type: 'delta', now: 0, battles: [{ ...battle, attacker: 'p3', forces: { attacker: single, defender: single } }] }, 0);
    expect(store.reports).toHaveLength(3);
    store.dismissReport();
    expect(store.reports.at(-1)!.title).toBe('Bob drove you off');
  });

  it('keeps the latest battles anywhere for the map to flash, and no more than a few', () => {
    const store = new GameStore();
    store.apply(welcome, 0);
    // A battle between two other pilots is no news for this one, but the map still shows it.
    store.apply({ type: 'delta', now: 0, battles: [{ at: 'gamma', attacker: 'p2', defender: 'p3', by: 'ship', passing: false }] }, 0);
    expect(store.notice).toBeNull();
    expect(store.battleLog).toHaveLength(1);
    expect(store.battleLog[0]!.battle.at).toBe('gamma');
    for (let i = 0; i < 40; i++) store.apply({ type: 'delta', now: 0, battles: [{ at: `s${i}`, attacker: 'p2', defender: 'p3', by: 'defences', passing: false }] }, 0);
    expect(store.battleLog).toHaveLength(24);
    expect(store.battleLog.at(-1)!.battle.at).toBe('s39');
  });

  it('follows relics: who wields them, what a ship carries, and what they change', () => {
    const store = new GameStore((id) => id.toUpperCase());
    store.apply({ ...welcome, relics: [{ id: 'anvil', at: 'alpha', carrier: null, keepers: [], awake: null, restsUntil: 0 }, { id: 'crown', at: 'beta', carrier: null, keepers: [], awake: null, restsUntil: 0 }] }, 0);
    expect(store.relicAt('alpha')?.id).toBe('anvil');
    expect(store.relicsOf('p1').map((r) => r.id)).toEqual(['anvil']);
    expect(store.fleetCapOf('p1')).toBe(13);
    expect(store.fleetCapOf('p2')).toBe(10);
    // Nobody holds beta, so nobody wields the Crown.
    expect(store.wielderOf(store.relics.get('crown')!)).toBeNull();

    // Taken aboard, it does nothing.
    store.apply({ type: 'delta', now: 0, relics: [{ id: 'anvil', at: 'alpha', carrier: 's1', keepers: [], awake: null, restsUntil: 0 }] }, 0);
    expect(store.notice).toContain('The Anvil is aboard your ship');
    expect(store.cargoOf('s1')?.id).toBe('anvil');
    expect(store.relicAt('alpha')).toBeNull();
    expect(store.fleetCapOf('p1')).toBe(10);

    // The ship is lost at Bob's system, and the relic falls there.
    store.apply({ type: 'delta', now: 0, holdings: [{ system: 'beta', owner: 'p2', defence: 0, darkAt: null }] }, 0);
    store.apply({ type: 'delta', now: 0, gone: ['s1'], relics: [{ id: 'anvil', at: 'beta', carrier: null, keepers: [], awake: null, restsUntil: 0 }] }, 0);
    expect(store.notice).toBe('The Anvil has fallen at BETA, which Bob holds.');
    expect(store.fleetCapOf('p2')).toBe(13);
    expect(store.relicsOf('p2').map((r) => r.id).sort()).toEqual(['anvil', 'crown']);

    // A relic's system that has gone dark gives its holder nothing.
    store.apply({ type: 'delta', now: 0, holdings: [{ system: 'beta', owner: 'p2', defence: 0, darkAt: 1 }] }, 0);
    expect(store.relicsOf('p2')).toEqual([]);

    // Taking a system where a relic rests is news.
    store.apply({ type: 'delta', now: 0, holdings: [{ system: 'beta', owner: 'p1', defence: 0, darkAt: null }] }, 0);
    expect(store.notice).toContain('You hold BETA, where The Anvil rests');
  });

  it('keeps the chronicle in order as entries arrive, and only the latest of it', () => {
    const store = new GameStore();
    const entry = (id: number) => ({ id, at: id * 1000, kind: 'tide' as const, text: `Entry ${id}`, system: null, who: null });
    store.apply({ ...welcome, chronicle: [entry(1), entry(2)] }, 0);
    store.apply({ type: 'delta', now: 0, chronicle: [entry(3)] }, 0);
    expect(store.chronicle.map((e) => e.id)).toEqual([1, 2, 3]);
    store.apply({ type: 'delta', now: 0, chronicle: Array.from({ length: 100 }, (_, i) => entry(4 + i)) }, 0);
    expect(store.chronicle).toHaveLength(80);
    expect(store.chronicle.at(-1)!.id).toBe(103);
    // A fresh welcome replaces it.
    store.apply({ ...welcome, chronicle: [entry(200)] }, 0);
    expect(store.chronicle.map((e) => e.id)).toEqual([200]);
  });

  it('knows what the peoples of free systems make of this player', () => {
    const store = new GameStore();
    // A system whose people start out neutral, and one whose are hostile.
    const like = (sign: number) => Array.from({ length: 200 }, (_, i) => `s${i}`).find((id) => Math.sign(peopleOf(3, id, null).trust) === sign && peopleOf(3, id, null).trust !== 7)!;
    const [wary, hostile] = [like(0), like(-1)];
    store.seed = 3;
    store.apply({ ...welcome, natives: true, dangers: false, trust: [{ system: hostile, trust: 2 }] });
    expect(store.peopleAt(wary)).toMatchObject({ trust: 0, stance: 'neutral' });
    // What the server says of this player goes before what the map seeds.
    expect(store.peopleAt(hostile)).toMatchObject({ trust: 2, stance: 'neutral' });
    expect(store.alliedPeoples).toEqual([]);
    store.apply({ type: 'trust', system: wary, trust: ALLY_TRUST });
    expect(store.peopleAt(wary)!.stance).toBe('ally');
    expect(store.alliedPeoples).toEqual([wary]);
    // Nobody is left to be an ally once their wardens are gone.
    store.apply({ type: 'delta', now: 1, wardens: [{ system: wary, left: 0 }] });
    expect(store.peopleAt(wary)).toBeNull();
    expect(store.alliedPeoples).toEqual([]);
  });
});

describe('GameStore: worlds, cities and what is out of sight', () => {
  const unit = (id: string, owner: string | null) => ({ id, owner, x: 0, y: 0, heading: 0, hull: 50, max: 100, aim: 's2', special: false }) as unknown as FieldUnit;
  const frame = (units: FieldUnit[]): ServerMessage => ({ type: 'field', system: 'alpha', units, shells: [], roused: true, sites: [], hidden: 2, echo: null }) as unknown as ServerMessage;

  it('keeps a last look without its lost ships, in which nobody fires, and then takes the next frame as usual', () => {
    const store = new GameStore();
    store.apply(welcome, 0);
    store.apply(frame([unit('s1', 'p1'), unit('c0', 'p1'), unit('r0', null)]), 100);
    store.apply({ type: 'unseen', system: 'beta' }, 200);
    expect(store.field).toMatchObject({ over: null });
    store.apply({ type: 'unseen', system: 'alpha' }, 300);
    expect([...store.field!.units.keys()]).toEqual(['c0', 'r0']);
    expect(store.field).toMatchObject({ over: 300, roused: false, shells: [] });
    expect([...store.field!.units.values()].every((u) => u.aim === null)).toBe(true);
    store.apply(frame([unit('s1', 'p1')]), 5000);
    expect(store.field).toMatchObject({ over: null });
    expect(store.field!.units.has('s1')).toBe(true);
  });

  it('knows of cities and their wardens, which hold off a siege even where the batteries are down', () => {
    const store = new GameStore();
    const city: Work = { body: 1, kind: 'city', level: 2, doneAt: null, hurt: false, mendsAt: null };
    store.apply({ ...welcome, natives: true, dangers: false, works: [{ system: 'alpha', works: [city], guards: 1, returnsAt: null }], scans: [{ system: 'alpha', bodies: [1], scanning: null }] }, 0);
    // Each level lets its holder have one more ship.
    expect([store.guardsAt('alpha'), store.fleetCapOf('p1'), store.fleetCapOf('p2'), store.heldOff('p2', 'alpha'), store.heldOff('p1', 'alpha')]).toEqual([1, BASE_FLEET + 2, BASE_FLEET, true, false]);
    store.apply({ type: 'delta', now: 0, holdings: [{ system: 'alpha', owner: 'p1', defence: 2, darkAt: 1 }] }, 0);
    expect(store.heldOff('p2', 'alpha')).toBe(true);
    store.apply({ type: 'delta', now: 0, works: [{ system: 'alpha', works: [{ ...city, hurt: true, mendsAt: 9 }], guards: 0, returnsAt: 5 }] }, 0);
    expect([store.heldOff('p2', 'alpha'), store.fleetCapOf('p1')]).toEqual([false, BASE_FLEET]);
    store.apply({ type: 'scans', system: 'alpha', bodies: [1], scanning: { body: 2, doneAt: 50 } }, 0);
    expect(store.scans.get('alpha')).toEqual({ system: 'alpha', bodies: [1], scanning: { body: 2, doneAt: 50 } });
  });

  it('knows what stations are for: whose they are, and that they do nothing out of action or in the dark', () => {
    const store = new GameStore();
    const of = (kind: Work['kind'], more: Partial<Work> = {}): Work => ({ body: ORBIT, kind, level: 1, doneAt: null, hurt: false, mendsAt: null, ...more });
    const have = (...works: Work[]) => store.apply({ type: 'delta', now: 0, works: [{ system: 'alpha', works, guards: 0, returnsAt: null }] }, 0);
    store.near = (id) => (id === 'alpha' ? ['beta', 'gamma'] : ['alpha']);
    store.apply({ ...welcome, natives: true, dangers: false, holdings: [{ system: 'alpha', owner: 'p1', defence: 0, darkAt: null }, { system: 'beta', owner: 'p1', defence: 0, darkAt: null }] }, 0);
    expect([store.heldOff('p2', 'alpha'), store.watched.size]).toEqual([false, 0]);
    have(of('fortress'), of('sensors'));
    expect([store.heldOff('p2', 'alpha'), store.hasUse('alpha', 'fortress'), store.hasUse('alpha', 'relay')]).toEqual([true, true, false]);
    expect([...store.watched].sort()).toEqual(['alpha', 'beta']);
    have(of('fortress', { hurt: true, mendsAt: 9 }), of('sensors'));
    expect(store.heldOff('p2', 'alpha')).toBe(false);
    have(of('fortress'), of('sensors'));
    store.apply({ type: 'delta', now: 0, holdings: [{ system: 'alpha', owner: 'p1', defence: 0, darkAt: 1 }] }, 0);
    expect([store.heldOff('p2', 'alpha'), store.watched.size]).toEqual([false, 0]);
    // An enemy's is no use to this player, and an ally's is.
    store.apply({ type: 'delta', now: 0, holdings: [{ system: 'alpha', owner: 'p2', defence: 0, darkAt: null }] }, 0);
    expect(store.hasUse('alpha', 'fortress')).toBe(false);
    store.apply({ type: 'delta', now: 0, players: [{ ...ada, allies: ['p2'] }, { ...bob, allies: ['p1'] }] }, 0);
    expect(store.hasUse('alpha', 'fortress')).toBe(true);
  });
});
