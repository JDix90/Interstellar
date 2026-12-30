import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DEFAULT_LIVERY, FRAGMENTS, detour, noWeights, type Ending, type Player, type Season, type ServerMessage, type Ship, type Signal, type Tide } from '@galaxy/shared';
import { alertsOf, tideChip } from '../src/hud.ts';
import { signalCard, signalMission } from '../src/signals.ts';
import { GameStore } from '../src/store.ts';
import { callState, heartChip, holdingText, openHeart, ruleText, storyAlerts, weightsNow } from '../src/story.ts';
import { tideStatus } from '../src/tide.ts';

const T = Date.now();
const pilot = (id: string, name: string, renown = 0): Player => ({ id, name, color: '#fff', livery: { ...DEFAULT_LIVERY }, online: true, credits: 10, income: 5, stock: { ore: 0, fuel: 0, food: 0 }, output: { ore: 0, fuel: 0, food: 0 }, asOf: 0, capital: 'home', watch: 0, renown, tideRenown: 0, allies: [], offers: [] } as unknown as Player);
const heart: Signal = { id: 'x_9', gx: 0, gy: 0, base: 'alpha', startedAt: T - 60_000, until: T + 240_000 };
const season = (more: Partial<Season> = {}): Season => ({ n: 1, after: null, startedAt: 0, endsAt: null, published: [], heart: null, over: null, home: null, ...more });
const tide: Tide = { n: 2, origin: null, tremorAt: T + 60_000, startAt: T + 90_000, endsAt: T + 90_000, strikes: [], last: null } as unknown as Tide;
const open = (backed: Record<string, Ending> = {}, holding: Ending | null = null) => season({ heart: { signal: 'x_9', backed, held: { ...noWeights(), leave: 2 }, holding } });
const storeOf = (now: Season | null, more: Partial<Extract<ServerMessage, { type: 'welcome' }>> = {}): GameStore => {
  const store = new GameStore((id) => id);
  store.apply({ type: 'welcome', paused: false, login: null, admin: 'no', map: 0, season: now, found: [], you: 'p1', token: 't', now: T, pace: 1, players: [pilot('p1', 'Ada', 25), pilot('p2', 'Bob')], ships: [], builds: [], holdings: [], rifts: [], relics: [], chronicle: [], natives: true, dangers: false, works: [], greats: [], riggers: [], freighters: [], piles: [], signals: now?.heart ? [heart] : [], readings: [], governors: [], dispatches: false, prototypes: false, foresight: null, pleas: [], log: [], left: null, scans: [], wild: [], trust: [], wardens: [], raiders: [], unrest: [], piracy: { offer: false, mine: null, known: [] }, tide, ...more } as unknown as Extract<ServerMessage, { type: 'welcome' }>);
  store.now = () => T;
  return store;
};
const friendly = (a: string) => a === 'p1';

describe('the story on the page', () => {
  it('keeps what this player has found until it is public', () => {
    const store = storeOf(season(), { found: [3] });
    store.apply({ type: 'found', fragment: 7, from: null });
    expect([...store.found]).toEqual([3, 7]);
    expect(store.freshFind).toBe(7);
    store.apply({ type: 'delta', now: T, season: season({ published: [{ fragment: 3, by: 'p1', name: 'Ada', at: T }] }) });
    expect([...store.found]).toEqual([7]);
    store.apply({ type: 'delta', now: T, chronicle: [] });
    expect(store.season!.published).toHaveLength(1);
  });

  it('says what the last season has left behind', () => {
    expect(ruleText(season(), (id) => id)).toBeNull();
    expect(ruleText(season({ after: 'break' }), (id) => id)).toContain('no Tide');
    expect(ruleText(season({ after: 'harness', home: 'mid' }), (id) => id)).toContain('lies at mid');
    expect(ruleText(season({ after: 'leave' }), (id) => id)).toContain('twice the Renown');
  });
});

describe('the Heart on the page', () => {
  it('asks for a choice, and does not go on asking once there is one', () => {
    const store = storeOf(open());
    expect(openHeart(store)).toMatchObject({ mine: null, left: 240_000 });
    expect(heartChip(store)).toBe('Heart · 4:00');
    const [alert] = storyAlerts(store, () => true);
    expect(alert).toMatchObject({ story: 'heart', see: 'Choose', tone: 'warn', enter: false });
    // It is no unknown signal, and is told of once.
    expect(alertsOf(store, friendly).filter((a) => a.signal)).toHaveLength(1);
    const chosen = storeOf(open({ p1: 'leave' }));
    expect(storyAlerts(chosen, () => true)).toEqual([]);
    expect(storyAlerts(chosen, () => false)[0]).toMatchObject({ see: 'See', tone: 'info' });
  });

  it('counts what each ending has behind it as the server does', () => {
    const store = storeOf(open({ p1: 'break', p2: 'leave' }, 'leave'));
    expect(weightsNow(store)).toEqual({ break: 3, harness: 0, leave: 3 });
    expect(holdingText(store)).toBe('Those who would leave it be hold it, which has added 2 of at most 20.');
    expect(holdingText(storeOf(open({ p1: 'leave' }, 'leave')))).toContain('Your side holds it');
    const card = signalCard(store, heart, []);
    expect(card.title).toBe('The Heart of the Tide');
    expect(card.text).toMatch(/3 to break it, 3 to leave it be, 0 to harness it\. .*It is settled in 4:00\./);
  });

  it('gives those who are there something to do in order', () => {
    const ship = { id: 's1', owner: 'p1', at: 'alpha', journey: detour({ stops: [{ id: 'alpha', at: T - 9000, lane: null }] }, { ...heart }, 2000), claim: null, order: { kind: 'guard' }, fit: 'lance' } as Ship;
    const states = (store: GameStore, units: string[] = []) => {
      store.field = { system: 'x_9', sites: [], units: new Map(units.map((id) => [id, { id }])) } as unknown as GameStore['field'];
      return signalMission(store, heart).goals.map((goal) => goal.state);
    };
    expect(states(storeOf(open(), { ships: [ship] }), ['t1', 's1'])).toEqual(['now', 'now', 'next']);
    expect(states(storeOf(open({ p1: 'leave' }), { ships: [ship] }), ['t1'])).toEqual(['done', 'now', 'next']);
    expect(states(storeOf(open({ p1: 'leave' }, 'leave'), { ships: [ship] }))).toEqual(['done', 'done', 'now']);
    expect(signalMission(storeOf(open()), heart).goals).toEqual([]);
  });

  it('is over once it is settled, with something to look back on', () => {
    const over = { ending: 'leave' as const, weights: noWeights(), at: T, nextAt: T + 9e6, ready: [] as string[], standings: [] };
    const store = storeOf({ ...open(), over });
    expect(openHeart(store)).toBeNull();
    expect(heartChip(store)).toBeNull();
    expect(storyAlerts(store, () => false)).toMatchObject([{ story: 'season', see: 'Look back' }]);
    expect(storyAlerts(storeOf({ ...open(), over: { ...over, ready: ['p1'] } }), () => false)).toEqual([]);
  });
});

describe('calling the Tide', () => {
  const held = [{ system: 'mid', owner: 'p1', defence: 0, darkAt: null }, { system: 'far', owner: 'p2', defence: 0, darkAt: null }];
  const after = season({ n: 2, after: 'harness', home: 'mid' });
  it('is for whoever holds the Heart, once it has rested', () => {
    const store = storeOf(after, { holdings: held });
    expect(callState(store, 'far')).toMatchObject({ enabled: false, why: 'It has to rest for 1:00 more.' });
    expect(tideChip(store, friendly)).toBe('Tide rests · 1:00');
    store.now = () => T + 61_000;
    expect(callState(store, 'far')).toMatchObject({ enabled: true });
    expect(callState(store, 'mid')!.why).toContain('yours');
    expect(callState(store, 'nowhere')).toBeNull();
    expect(tideChip(store, friendly)).toBe('Tide: yours to call');
    expect(tideStatus(store, friendly).text).toContain('You hold the Heart');
    const theirs = storeOf(after, { holdings: [{ system: 'mid', owner: 'p2', defence: 0, darkAt: null }] as never });
    theirs.now = () => T + 61_000;
    expect(callState(theirs, 'mid')).toBeNull();
    expect(tideChip(theirs, friendly)).toBe('Tide: Bob’s to call');
  });
  it('is not there in any other season', () => {
    expect(callState(storeOf(season(), { holdings: held }), 'far')).toBeNull();
  });
});

it('has every part of the page that the story needs', () => {
  const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const code = readFileSync(new URL('../src/story.ts', import.meta.url), 'utf8');
  const ids = [...code.matchAll(/el(?:<\w+>)?\('(\w+)'\)/g)].map((match) => match[1]!);
  expect(ids.length).toBeGreaterThan(15);
  for (const id of ids) expect(page).toContain(`id="${id}"`);
  expect(FRAGMENTS).toBe(24);
});
