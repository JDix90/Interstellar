import { describe, expect, it } from 'vitest';
import { DEFAULT_LIVERY, QUIET_MS, SEND_PRICE, quietPrice, type Deal, type Player, type Raiders, type RouteGraph, type ServerMessage, type Ship, type Stance } from '@galaxy/shared';
import { denDeal, hungerGoal, hungerLine } from '../src/deals.ts';
import { GameStore } from '../src/store.ts';

const pilot = (id: string, name: string, more: Partial<Player> = {}): Player => ({ id, name, color: '#fff', livery: { ...DEFAULT_LIVERY }, online: true, credits: 1000, income: 5, stock: { ore: 0, fuel: 0, food: 0 }, output: { ore: 0, fuel: 0, food: 0 }, asOf: 0, capital: null, allies: [], offers: [], renown: {}, ...more }) as unknown as Player;
const ship = (id: string, owner: string, at: string): Ship => ({ id, owner, at, journey: null, claim: null, order: { kind: 'guard' }, fit: 'cutter' });
const holding = (system: string, owner: string) => ({ system, owner, defence: 0, darkAt: null });
// A den at alpha, next to beta and gamma. Delta is out of its reach.
const graph = { ids: ['alpha', 'beta', 'gamma', 'delta'], index: new Map([['alpha', 0], ['beta', 1], ['gamma', 2], ['delta', 3]]), edges: [[{ to: 1 }, { to: 2 }], [{ to: 0 }], [{ to: 0 }, { to: 3 }], [{ to: 2 }]] } as unknown as RouteGraph;

function storeOf({ deals = [], holdings = [holding('beta', 'p1'), holding('delta', 'p1')], players = [pilot('p1', 'Ada'), pilot('p2', 'Bob')], raiders = { left: 3, den: true }, stance = 'neutral' }: { deals?: Deal[]; holdings?: ReturnType<typeof holding>[]; players?: Player[]; raiders?: Partial<Raiders>; stance?: Stance | null } = {}): GameStore {
  const store = new GameStore();
  store.apply({
    type: 'welcome', paused: false, login: null, admin: 'no', map: 0, season: null, found: [], you: 'p1', token: 't', now: Date.now(), pace: 1, players, ships: [ship('s1', 'p1', 'alpha')], builds: [], holdings, rifts: [], relics: [], chronicle: [], works: [],
    greats: [], riggers: [], freighters: [], piles: [], signals: [], governors: [], readings: [], scans: [], deals, dispatches: false, prototypes: false, foresight: null, pleas: [], log: [], left: null, piracy: { offer: null, mine: null, known: [] }, wardens: [], raiders: [], unrest: [], wild: [], trust: [],
    tide: { n: 1, origin: null, strikes: [], tremorAt: 9e15, endsAt: 9e15, last: null },
  } as unknown as Extract<ServerMessage, { type: 'welcome' }>);
  store.raidersOf = (system) => ({ system, left: 3, den: true, ...raiders });
  store.raidersHold = () => false;
  store.peopleAt = () => (stance ? { craft: 'traders', trust: 0, stance } : null) as ReturnType<GameStore['peopleAt']>;
  return store;
}
const paid = (more: Partial<Deal> = {}): Deal => ({ system: 'alpha', until: Date.now() + QUIET_MS, times: 1, ...more });

describe('paying raiders off', () => {
  it('is offered where their den can get at something of yours, with a ship of yours there', () => {
    const store = storeOf();
    expect(denDeal(store, graph, 'alpha', 1)!.act).toEqual({ kind: 'pay', label: `Pay raiders ${quietPrice(2, 0)}`, enabled: true });
    expect(denDeal(store, graph, 'alpha', 1)!.note).toBe('They then leave you alone for 60 minutes.');
    expect(denDeal(store, graph, 'alpha', 0)).toBeNull();
    // Out of reach of everything of hers, with next to nothing to take, and where there is no den.
    expect(denDeal(storeOf({ holdings: [holding('delta', 'p1'), holding('zeta', 'p1')] }), graph, 'alpha', 1)).toBeNull();
    expect(denDeal(storeOf({ holdings: [holding('beta', 'p1')] }), graph, 'alpha', 1)).toBeNull();
    expect(denDeal(storeOf({ raiders: { den: false } }), graph, 'alpha', 1)).toBeNull();
  });

  it('asks more of whoever has paid before, and cannot be pressed without the credits', () => {
    const store = storeOf({ deals: [paid({ until: 0, times: 2 })], players: [pilot('p1', 'Ada', { credits: 20, income: 0 })] });
    expect(denDeal(store, graph, 'alpha', 1)!.act).toEqual({ kind: 'pay', label: `Pay raiders ${quietPrice(2, 2)}`, enabled: false });
  });

  it('then only says how long it lasts, unless there is somebody to send them at', () => {
    const alone = denDeal(storeOf({ deals: [paid()] }), graph, 'alpha', 1)!;
    expect(alone.act).toBeNull();
    expect(alone.note).toMatch(/^They leave you alone for .+, unless you fire on them\.$/);
    const holdings = [holding('beta', 'p1'), holding('gamma', 'p2'), holding('zeta', 'p2')];
    const rival = denDeal(storeOf({ deals: [paid()], holdings }), graph, 'alpha', 1)!;
    expect(rival.act).toEqual({ kind: 'send', label: `Send them at Bob ${SEND_PRICE}`, enabled: true, on: 'p2' });
    expect(rival.note).toContain('If they are beaten, Bob hears who sent them.');
    const none = [
      storeOf({ deals: [paid({ sent: true })], holdings }),
      storeOf({ deals: [paid()], holdings, players: [pilot('p1', 'Ada', { allies: ['p2'] }), pilot('p2', 'Bob')] }),
      storeOf({ deals: [paid()], holdings, players: [pilot('p1', 'Ada'), pilot('p2', 'Bob', { online: false })] }),
      storeOf({ deals: [paid()], holdings: [holding('beta', 'p1'), holding('gamma', 'p2')] }),
    ];
    for (const store of none) expect(denDeal(store, graph, 'alpha', 1)!.act).toBeNull();
  });

  it('has raiders leave you be on screen as well', () => {
    expect(storeOf().raidersAtPeace('alpha')).toBe(false);
    expect(storeOf({ deals: [paid()] }).raidersAtPeace('alpha')).toBe(true);
    expect(storeOf({ deals: [paid({ until: 0 })] }).raidersAtPeace('alpha')).toBe(false);
  });
});

describe('starving raiders out', () => {
  it('says how many ships it takes, and then when the next of them goes', () => {
    expect(hungerGoal(storeOf(), 'alpha', 2)).toEqual({ text: 'Or starve them out from here', value: 'takes 3 ships', state: 'extra' });
    const hungry = (left: number) => storeOf({ raiders: { left, leavesAt: Date.now() + 65_000 } });
    expect(hungerLine(storeOf(), 'alpha')).toBeNull();
    expect(hungerLine(hungry(3), 'alpha')).toMatch(/^The raiders here are going hungry: one of them leaves in 1:0\d\.$/);
    expect(hungerLine(hungry(1), 'alpha')).toContain('the last leaves in');
    expect(hungerLine(hungry(0), 'alpha')).toContain('they give up their den in');
    // Nothing more has to be done then, nor is there any sense in paying them.
    expect(hungerGoal(hungry(3), 'alpha', 3)).toBeNull();
    expect(denDeal(hungry(3), graph, 'alpha', 3)).toBeNull();
  });

  it('is not for where they have been paid, where the people are hostile, or what somebody holds', () => {
    expect(hungerGoal(storeOf({ deals: [paid()] }), 'alpha', 1)).toBeNull();
    expect(hungerGoal(storeOf({ stance: 'enemy' }), 'alpha', 1)).toBeNull();
    expect(hungerGoal(storeOf({ holdings: [holding('alpha', 'p1')] }), 'alpha', 1)).toBeNull();
    expect(hungerGoal(storeOf(), 'alpha', 0)).toBeNull();
  });
});
