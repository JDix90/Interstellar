import { describe, expect, it } from 'vitest';
import { DEFAULT_LIVERY, FIELD_SCALE, breakerMuster, buildRouteGraph, generateGalaxy, tideRegion, type Hidden, type Player, type ServerMessage, type Strike, type Tide } from '@galaxy/shared';
import { HORN_AHEAD_MS, HornWatch, clicksOf, dimmed, duskAt, hornSound, lampsOut, musterAt, nearing, waveAt } from '../src/omens.ts';
import { GameStore } from '../src/store.ts';
import { tideNews, tideStatus } from '../src/tide.ts';
import { tideView } from '../src/tidePanel.ts';
import { alertsOf, tideChip } from '../src/hud.ts';

const galaxy = generateGalaxy(7, 200);
const graph = buildRouteGraph(galaxy);
const [origin, home, other] = tideRegion(graph, galaxy.systems[0]!.id).map(({ system }) => system) as [string, string, string];
const T = 5_000_000;
const calm: Tide = { n: 2, origin: null, tremorAt: T + 600_000, startAt: T + 1_800_000, strikes: [], last: null, byPlay: true };
const strike = (system: string, more: Partial<Strike> = {}): Strike => ({ system, gathersAt: T + 1_800_000, landsAt: T + 1_980_000, breakers: null, outcome: null, ...more });
const friendly = (player: string) => player === 'ada';

const pilot = (id: string, name: string, more: Partial<Player> = {}): Player => ({ id, name, color: '#fff', livery: { ...DEFAULT_LIVERY }, online: true, credits: 10, income: 5, stock: { ore: 0, fuel: 0, food: 0 }, output: { ore: 0, fuel: 0, food: 0 }, asOf: 0, capital: 'alpha', watch: 0, renown: 0, tideRenown: 0, allies: [], offers: [], ...more });
const welcome: Extract<ServerMessage, { type: 'welcome' }> = { type: 'welcome', paused: false, login: null, admin: 'no', map: 0, season: null, found: [], you: 'p1', token: 't', now: 0, pace: 1, players: [pilot('p1', 'Ada'), pilot('p2', 'Bob', { capital: 'beta' })], ships: [], builds: [], holdings: [{ system: 'alpha', owner: 'p1', defence: 0, darkAt: null }], rifts: [], relics: [], chronicle: [], natives: true, dangers: false, works: [],
  greats: [], riggers: [], freighters: [],
  piles: [],
  signals: [],
  governors: [],
  readings: [], scans: [], dispatches: false, prototypes: false, foresight: null, pleas: [], log: [], left: null, piracy: { offer: null, mine: null, known: [] }, wardens: [], raiders: [], unrest: [], wild: [], trust: [], tide: { n: 1, origin: null, tremorAt: 50_000, startAt: 70_000, strikes: [], last: null } };

function storeOf(tide: Tide): GameStore {
  const store = new GameStore();
  store.apply({ ...welcome, paused: true, now: T, you: 'ada', players: [pilot('ada', 'Ada', { capital: home })], holdings: [{ system: home, owner: 'ada' }, { system: other, owner: 'ada' }] as never, wild: [], tide }, T);
  store.link = 'online';
  store.nameOfSystem = (id) => id;
  return store;
}
/** Has the clock say something else. */
const stop = (store: GameStore, now: number) => store.apply({ type: 'pause', paused: true, now }, now);

describe('the horn', () => {
  const at = (store: GameStore, tide: Partial<Tide>, now = T) => {
    store.tide = { ...store.tide!, ...tide };
    stop(store, now);
  };

  it('sounds before a tremor, at it, and as breakers gather, once each, and closer each time', () => {
    const store = storeOf(calm);
    const watch = new HornWatch();
    expect(watch.hear(store)).toEqual([]);
    at(store, {}, calm.tremorAt - HORN_AHEAD_MS + 1);
    expect(watch.hear(store)).toEqual([{ kind: 'far', from: null }]);
    expect(watch.hear(store)).toEqual([]);
    at(store, { origin, strikes: [strike(home), strike('nowhere')] }, calm.tremorAt);
    expect(watch.hear(store)).toEqual([{ kind: 'tremor', from: origin }]);
    at(store, { strikes: [strike(home), strike('nowhere', { breakers: 3 })] });
    expect(watch.hear(store)).toEqual([]);
    at(store, { strikes: [strike(home, { breakers: 2 }), strike('nowhere', { breakers: 3 })] });
    expect(watch.hear(store)).toEqual([{ kind: 'near', from: home }]);
    expect(watch.hear(store)).toEqual([]);
    const [far, tremor, near] = (['far', 'tremor', 'near'] as const).map((kind) => hornSound({ kind, from: null }, 1));
    expect(far!.gain).toBeLessThan(tremor!.gain);
    expect(tremor!.gain).toBeLessThan(near!.gain);
    // The first says nothing of where it is.
    expect([far!.pan, tremor!.pan > 0]).toEqual([0, true]);
  });

  it('is not sounded late for whoever opens the page after it, nor while the clock stands still', () => {
    expect(new HornWatch().hear(storeOf({ ...calm, origin, tremorAt: T - 1, strikes: [strike(home, { breakers: 2 })] }))).toEqual([]);
    const store = storeOf({ ...calm, still: T });
    const watch = new HornWatch();
    watch.hear(store);
    at(store, {}, calm.tremorAt);
    expect(watch.hear(store)).toEqual([]);
    expect(store.tideNow()).toBe(T);
  });

  it('sounds for a lone breaker only to whom it comes for', () => {
    const store = storeOf(calm);
    const watch = new HornWatch();
    watch.hear(store);
    at(store, { strikes: [strike('nowhere', { from: origin })] });
    expect(watch.hear(store)).toEqual([]);
    at(store, { strikes: [strike(home, { from: origin })] });
    expect(watch.hear(store)).toEqual([{ kind: 'lone', from: origin }]);
  });
});

describe('the dark', () => {
  const out = { ...calm, origin, tremorAt: T, startAt: T + 1_200_000 };

  const world = (system: string, more: Partial<Hidden> = {}): Hidden => ({ system, outAt: T, passesAt: T + 600_000, litAt: T + 780_000, state: 'out', ...more });

  it('puts out the lamps of the peoples who hide, and of nobody else', () => {
    const store = storeOf({ ...out, hidden: [world('a', { state: null }), world('b'), world('c', { state: 'past' }), world('d', { state: 'seen' }), world(home)] });
    expect([...lampsOut(store).out]).toEqual(['b', 'c', 'd']);
    expect(['a', 'b', home].map((system) => dimmed(store, system)?.state ?? null)).toEqual([null, 'out', null]);
    stop(store, T + 300_000);
    expect(lampsOut(store).spread).toBe(0.5);
    store.tide = calm;
    expect(lampsOut(store)).toEqual({ out: new Set(), spread: 0 });
  });

  it('is deepest over a world that hides as it goes by, and can be heard there', () => {
    const store = storeOf({ ...out, hidden: [world('b')] });
    const at = (now: number, state: 'out' | 'past' = 'out') => {
      store.tide!.hidden = [world('b', { state })];
      stop(store, now);
      return { dark: duskAt(store, 'b', new Set(['b'])).dark, near: nearing(store, 7, 'b')?.near ?? 0 };
    };
    const [far, close, over, after, gone] = [at(T), at(T + 540_000), at(T + 600_000, 'past'), at(T + 690_000, 'past'), at(T + 780_000, 'past')];
    expect([far.near, over.near, gone.near]).toEqual([0, 1, 0]);
    expect([close.near, after.near]).toEqual([0.5, 0.5]);
    expect([far.dark < close.dark, close.dark < over.dark, over.dark > after.dark, over.dark < 1]).toEqual([true, true, true, true]);
    // Nothing gathers there.
    expect([musterAt(store, 7, 'b'), waveAt(store, 7, 'b')]).toEqual([null, null]);
  });

  it('deepens at what is struck until they come in, and is lifted when it holds', () => {
    const store = storeOf({ ...out, strikes: [strike(home, { gathersAt: T + 1_200_000, landsAt: T + 1_380_000 })] });
    const dark = (now: number) => {
      stop(store, now);
      return duskAt(store, home, new Set()).dark;
    };
    const coming = [dark(T), dark(T + 600_000), dark(T + 1_200_000)];
    store.tide!.strikes[0]!.breakers = 2;
    const here = [dark(T + 1_200_001), dark(T + 1_380_000)];
    expect([...coming, ...here]).toEqual([...coming, ...here].sort((a, b) => a - b));
    expect(here[1]).toBe(1);
    store.tide!.strikes[0]!.outcome = 'held';
    expect(dark(T + 1_400_000)).toBe(0);
    expect(duskAt(store, 'elsewhere', new Set(['elsewhere'])).dark).toBeGreaterThan(0);
    store.wild.set('elsewhere', { system: 'elsewhere', tide: 1, worth: 0, breakers: 0, taken: false });
    expect(duskAt(store, 'elsewhere', new Set()).dark).toBeGreaterThan(0);
  });
});

describe('the wave behind the breakers', () => {
  it('is there from when they gather until it is settled, and let go when they come in', () => {
    const store = storeOf({ ...calm, origin, strikes: [strike(home, { gathersAt: T, landsAt: T + 40_000 })] });
    expect([musterAt(store, 7, home), waveAt(store, 7, home)]).toEqual([null, null]);
    store.tide!.strikes[0]!.breakers = 3;
    const { x, y } = breakerMuster(7, home, store.tide!.n);
    const muster = { x: x * FIELD_SCALE, z: y * FIELD_SCALE };
    expect(waveAt(store, 7, home)).toEqual({ muster, gathered: 0, loose: false });
    stop(store, T + 20_000);
    expect(waveAt(store, 7, home)).toMatchObject({ gathered: 0.5, loose: false });
    stop(store, T + 40_000);
    expect(waveAt(store, 7, home)).toMatchObject({ gathered: 1, loose: true });
    expect(waveAt(store, 7, other)).toBeNull();
    store.tide!.strikes[0]!.outcome = 'fell';
    expect(waveAt(store, 7, home)).toBeNull();
  });

  it('is not sent with one that comes alone, nor there with those that stay behind', () => {
    const store = storeOf({ ...calm, strikes: [strike(home, { from: origin, gathersAt: T, landsAt: T + 40_000, breakers: 1 })] });
    expect(musterAt(store, 7, home)).not.toBeNull();
    expect(waveAt(store, 7, home)).toBeNull();
    // Those that stayed are where the Tide that brought them gathered.
    store.wild.set('elsewhere', { system: 'elsewhere', tide: 1, worth: 0, breakers: 2, taken: false });
    const { x, y } = breakerMuster(7, 'elsewhere', 1);
    expect(musterAt(store, 7, 'elsewhere')).toEqual({ x: x * FIELD_SCALE, z: y * FIELD_SCALE });
    expect(waveAt(store, 7, 'elsewhere')).toBeNull();
  });
});

describe('a free world the Tide takes', () => {
  const free = 'elsewhere';
  const doomed = (more: Partial<Strike> = {}) => storeOf({ ...calm, origin, tremorAt: T, startAt: T + 1_800_000, strikes: [strike(home)], overrun: [strike(free, { gathersAt: T + 600_000, landsAt: T + 690_000, ...more })] });

  it('darkens and is heard like any other it comes for, and has its wave let go before it falls', () => {
    const store = doomed();
    stop(store, T + 540_000);
    expect(duskAt(store, free, new Set()).dark).toBeGreaterThan(0.3);
    expect(nearing(store, 7, free)!.near).toBeCloseTo(0.5);
    store.tide!.overrun![0]!.breakers = 2;
    stop(store, T + 630_000);
    expect(nearing(store, 7, free)).toBeNull();
    expect(musterAt(store, 7, free)).not.toBeNull();
    expect(waveAt(store, 7, free)).toMatchObject({ loose: false });
    stop(store, T + 670_000);
    expect(waveAt(store, 7, free)).toMatchObject({ gathered: 1, loose: true });
    // Where somebody could hold them back it waits for the breakers.
    expect(waveAt(storeOf({ ...calm, origin, strikes: [strike(home, { gathersAt: T - 80_000, landsAt: T + 5000, breakers: 2 })] }), 7, home)).toMatchObject({ loose: false });
  });

  it('has its lamps go out as they gather, and stay out until somebody takes it', () => {
    const store = doomed({ breakers: 2 });
    stop(store, T);
    expect(lampsOut(store).out).toContain(free);
    store.tide = calm;
    expect(lampsOut(store).out.size).toBe(0);
    store.wild.set(free, { system: free, tide: 2, worth: 70, breakers: 2, taken: false });
    expect([...lampsOut(store).out]).toEqual([free]);
    store.wild.set(free, { system: free, tide: 2, worth: 70, breakers: 2, taken: true });
    expect(lampsOut(store).out.size).toBe(0);
  });

  it('is in the news as it falls, and in what the Tide card lists', () => {
    const store = doomed({ breakers: 2 });
    stop(store, T + 660_000);
    expect(tideView(store, friendly)!.worlds).toEqual([{ system: free, text: '2 Breakers there. It falls in 0:30.', state: 'In its way' }]);
    const before = structuredClone(store.tide);
    store.tide!.overrun![0]!.outcome = 'fell';
    expect(tideNews(store, before, () => false, [], 0)).toMatch(/ has gone dark\.$/);
    expect(tideNews(store, store.tide, () => false, [], 0)).toBeNull();
    expect(tideView(store, friendly)!.worlds).toEqual([]);
    expect(tideView(store, friendly)!.gone).toMatch(/ has gone dark\.$/);
    store.tide!.overrun![0]!.outcome = 'held';
    expect(tideView(store, friendly)!.gone).toMatch(/ was saved\.$/);
    store.tide = { ...calm, n: 3, last: { n: 2, winner: null, renown: 0, held: 1, fell: 0, dark: 3 } };
    expect(tideView(store, friendly)!.last).toBe('Tide 2: 1 held and 0 fell, and 3 free worlds went dark.');
  });
});

describe('the clicking', () => {
  const none = { nearing: null, wave: null, lights: [], busy: false, hushed: false };
  const wave = (more: object) => ({ ...none, wave: { gathered: 1, loose: false, round: 0, left: 1, ...more } });

  it('is heard two minutes before they gather, from where they will', () => {
    const store = storeOf({ ...calm, origin, strikes: [strike(home, { gathersAt: T + 180_000 })] });
    expect(nearing(store, 7, home)).toBeNull();
    stop(store, T + 120_000);
    expect(nearing(store, 7, home)!.near).toBeCloseTo(0.5);
    expect(nearing(store, 7, other)).toBeNull();
    const { at } = nearing(store, 7, home)!;
    store.tide!.strikes[0]!.breakers = 3;
    expect(nearing(store, 7, home)).toBeNull();
    expect(musterAt(store, 7, home)).toEqual(at);
  });

  it('grows all the way until it is everywhere', () => {
    const steps = [none, { ...none, nearing: 0.1 }, { ...none, nearing: 1 }, wave({ gathered: 0.1 }), wave({}), wave({ loose: true }), wave({ loose: true, round: 0.5 }), wave({ loose: true, round: 1 })].map(clicksOf);
    expect(steps[0]).toEqual({ few: 0, many: 0, wide: 0 });
    for (let i = 1; i < steps.length; i++) {
      expect(steps[i]!.few + steps[i]!.many).toBeGreaterThan(steps[i - 1]!.few + steps[i - 1]!.many);
      expect(steps[i]!.wide).toBeGreaterThan(steps[i - 1]!.wide - 1e-9);
    }
    // While they are only on their way there are never many of them to be heard.
    expect(steps[2]!.many).toBe(0);
    expect(steps.at(-1)!.wide).toBe(1);
  });

  it('is less as fewer are left, more while they take something apart, and nothing at all once they stop', () => {
    const all = clicksOf({ ...wave({ loose: true, round: 1 }), lights: [1, 0.5] });
    expect(clicksOf({ ...wave({ loose: true, round: 1, left: 0.2 }), lights: [1] }).many).toBeLessThan(all.many);
    expect(clicksOf({ ...wave({ loose: true, round: 1 }), lights: [1, 0.5], busy: true }).many).toBeGreaterThan(all.many);
    expect(clicksOf({ ...wave({ loose: true, round: 1 }), lights: [1, 0.5], busy: true, hushed: true })).toEqual({ few: 0, many: 0, wide: 0 });
  });

  it('is there with one that comes alone, and with those that stay behind, louder close to', () => {
    const [far, close] = [clicksOf({ ...none, lights: [0.15] }), clicksOf({ ...none, lights: [1] })];
    expect(far.few).toBeGreaterThan(0.1);
    expect(close.few).toBeGreaterThan(far.few);
    expect(close.many).toBeLessThan(clicksOf(wave({ loose: true, round: 1 })).many);
  });
});

describe('a first ripple', () => {
  const ripple = strike(home, { from: origin, gathersAt: T + 170_000, landsAt: T + 245_000 });

  it('is told of as one breaker, wherever the Tide is', () => {
    const store = storeOf({ ...calm, strikes: [ripple] });
    expect(tideChip(store, friendly)).toBe('Breaker here in 2:50');
    expect(tideStatus(store, friendly).text).toContain('1 Breaker in 2:50, undefended');
    expect(alertsOf(store, friendly, () => false)).toContainEqual(expect.objectContaining({ title: `A Breaker is coming for ${home}`, system: home }));
    const view = tideView(store, friendly)!;
    expect(view).toMatchObject({ step: 1, title: `A Breaker is coming for ${home}`, rows: [{ system: home, state: 'Undefended' }] });
    expect(view.text).toContain('A whole Tide takes systems');
    store.tide!.strikes = [];
    expect(tideView(store, friendly)).toMatchObject({ step: 0, title: 'Calm for 10:00 of play' });
  });

  it('is news as it sets out, and when it is beaten', () => {
    const store = storeOf({ ...calm, strikes: [ripple] });
    const told = (before: Tide, earned = 0) => tideNews(store, before, (system) => system === home, [], earned);
    expect(told(calm)).toBe(`Something has come out of the dark at ${origin}. It is on its way to ${home}, and gets there in 2:50. Have a ship there.`);
    store.tide = { ...calm, strikes: [{ ...ripple, breakers: 0, outcome: 'held' }] };
    expect(told({ ...calm, strikes: [{ ...ripple, breakers: 1 }] }, 2)).toBe(`${home} held, and earned you 2 Renown. That was one Breaker. When the Tide comes, it brings more of them, to several systems at once.`);
    // One that got through is told of by the server.
    store.tide = { ...calm, strikes: [{ ...ripple, breakers: 1, outcome: 'fell' }] };
    expect(told({ ...calm, strikes: [{ ...ripple, breakers: 1 }] })).toBeNull();
  });
});
