import { describe, expect, it } from 'vitest';
import { DEFAULT_LIVERY, OWN_NAME, callsYou, generateGalaxy, logWriter, hasLog, nameInStatic, outskirtsOf, relicPost, type FieldUnit, type FieldView, type Player, type ServerMessage } from '@galaxy/shared';
import { HEARS_NAMES, NAME_EVERY_MS, OWN_AFTER, OWN_APART_MS, StaticEar, type Calls, aroundOf, farOff, levelsFor, soundOfName, type Around, type Mood } from '../src/ambience.ts';
import { countFrom } from '../src/tidePanel.ts';
import { LAYERS, type Layer } from '../src/sounds.ts';
import { GameStore } from '../src/store.ts';

const galaxy = generateGalaxy(7, 200);
const pilot = (id: string, name: string): Player => ({ id, name, color: '#fff', livery: { ...DEFAULT_LIVERY }, online: true, credits: 10, income: 5, stock: { ore: 0, fuel: 0, food: 0 }, output: { ore: 0, fuel: 0, food: 0 }, asOf: 0, capital: null }) as unknown as Player;
const welcome = {
  type: 'welcome', paused: true, login: null, admin: 'no', map: 0, season: null, found: [], you: 'p1', token: 't', now: 0, pace: 1, players: [pilot('p1', 'Ada')], ships: [],
  builds: [], holdings: [], rifts: [], chronicle: [], natives: true, dangers: false, supplied: [], works: [], greats: [], riggers: [], freighters: [], piles: [], signals: [], governors: [], relics: [], readings: [], scans: [], dispatches: false, prototypes: false,
  foresight: null, pleas: [], log: [], left: null, piracy: { offer: null, mine: null, known: [] }, wardens: [], raiders: [], unrest: [], wild: [], trust: [], tide: { n: 1, origin: null, tremorAt: 5e9, startAt: 6e9, strikes: [], last: null },
} as unknown as Extract<ServerMessage, { type: 'welcome' }>;
function opened(): GameStore {
  const store = new GameStore();
  store.apply(welcome);
  store.link = 'online';
  return store;
}

const calm: Around = { mood: 'home', old: 0, fight: false, tide: 0 };
const sum = (around: Around) => LAYERS.reduce((total, layer) => total + levelsFor(around)[layer], 0);

describe('the background', () => {
  it('is another one everywhere, and never loud', () => {
    const moods: Mood[] = ['map', 'home', 'free', 'edge', 'signal', 'fallen'];
    expect(new Set(moods.map((mood) => JSON.stringify(levelsFor({ ...calm, mood })))).size).toBe(moods.length);
    for (const mood of moods) for (const layer of LAYERS) expect(levelsFor({ ...calm, mood, old: 1 })[layer]).toBeLessThanOrEqual(1);
    // It is warm only where people live, and where the Tide has been there is only wind.
    expect(moods.filter((mood) => levelsFor({ ...calm, mood }).warm > 0)).toEqual(['home', 'free']);
    expect(LAYERS.filter((layer) => levelsFor({ ...calm, mood: 'fallen' })[layer] > 0)).toEqual(['air']);
  });

  it('steps back from a fight, and makes room for something very old', () => {
    expect(sum({ ...calm, fight: true })).toBeLessThan(sum(calm) / 2);
    const beside = levelsFor({ ...calm, mood: 'edge', old: 1 });
    expect(beside.old).toBeGreaterThan(Math.max(beside.deep, beside.air, beside.lone));
  });

  it('stops one layer after another as a Tide comes near, until there is nothing', () => {
    const last = new Map<Layer, number>();
    for (let tide = 0; tide <= 1; tide += 0.01) {
      for (const mood of ['home', 'signal', 'edge'] as const) for (const layer of LAYERS) if (levelsFor({ ...calm, mood, old: 1, tide })[layer] > 0) last.set(layer, tide);
    }
    expect([...last].sort((a, b) => a[1] - b[1]).map(([layer]) => layer)).toEqual(['warm', 'lone', 'old', 'air', 'deep']);
    expect(sum({ ...calm, tide: 0.95 })).toBe(0);
  });

  it('has something call from far off now and then, but not in a fight or once a Tide is near', () => {
    expect(farOff({ ...calm, tide: 0.5 }, 0.5)).toBeNull();
    expect(farOff({ ...calm, fight: true }, 0.5)).toBeNull();
    expect(farOff({ ...calm, mood: 'fallen' }, 0.5)).toBeNull();
    const home = farOff(calm, 0.5)!;
    const out = farOff({ ...calm, mood: 'edge' }, 0.5)!;
    expect(home.in).toBeGreaterThan(out.in);
    expect(out.in).toBeGreaterThan(20);
  });
});

const unit = (id: string, x: number, y: number, owner: string | null = 'p1'): FieldUnit => ({ id, owner, x, y, hull: 10, max: 10, target: null, aim: null }) as unknown as FieldUnit;

/** A pilot in a system, with one ship where it says and the field as given. */
function inside(system: string, ship: { x: number; y: number }, sites: FieldView['sites'] = [], more: Partial<FieldView> = {}, others: FieldUnit[] = []): GameStore {
  const store = opened();
  store.ships.set('s1', { id: 's1', owner: 'p1', at: system, journey: null, fit: 'cutter' } as never);
  store.apply({ type: 'field', system, units: [unit('s1', ship.x, ship.y), ...others], shells: [], roused: false, truce: false, sites, hidden: 0, echo: null, ...more } as never, 0);
  return store;
}

describe('where a player is, to the ear', () => {
  const system = galaxy.systems[20]!;

  it('is the map, a system, its edge or a signal', () => {
    const store = inside(system.id, { x: 0, y: 0 });
    const mood = (at: Parameters<typeof aroundOf>[1], ships = [{ x: 0, y: 0 }]) => aroundOf(store, at, ships, 0, false, galaxy.seed).mood;
    expect(mood(null)).toBe('map');
    expect(mood({ system, signal: null })).toBe('free');
    expect(mood({ system, signal: null }, [{ x: 120, y: 0 }])).toBe('edge');
    // Some of them are still in: it is where those are.
    expect(mood({ system, signal: null }, [{ x: 120, y: 0 }, { x: 5, y: 0 }])).toBe('free');
    expect(mood({ system, signal: 'sig1' })).toBe('signal');
    store.holdings.set(system.id, 'p1');
    expect(mood({ system, signal: null })).toBe('home');
    store.wild.set(system.id, { system: system.id, tide: 1, worth: 0, breakers: 1, taken: false } as never);
    expect(mood({ system, signal: null })).toBe('fallen');
  });

  it('hears a relic from the ships beside it', () => {
    const store = inside(system.id, { x: 0, y: 0 });
    store.relicAt = () => ({ carrier: null }) as never;
    const post = relicPost(galaxy.seed, system);
    const old = (x: number, y: number) => aroundOf(store, { system, signal: null }, [{ x, y }], 0, false, galaxy.seed).old;
    expect(old(post.x, post.y)).toBe(1);
    expect(old(-post.x, -post.y)).toBe(0);
  });
});

describe('names in the static', () => {
  const system = galaxy.systems[20]!.id;
  const near = () => [] as string[];
  /** Somebody who has only just been called by name, and is not again. */
  const never: Calls = { last: () => Infinity, called: () => {} };
  const beacon = { id: 3, kind: 'beacon', x: 100, y: 0, spent: false, hull: null, aim: null, progress: 0 } as FieldView['sites'][number];
  const T = 1000 * NAME_EVERY_MS;

  /** What is heard over a while, asking twice a second. */
  function heard(store: GameStore, ms: number, from = T, ear = new StaticEar(galaxy.seed, near, never)) {
    const names: { t: number; text: string }[] = [];
    for (let t = from; t < from + ms; t += 500) {
      const name = ear.hear(store, t);
      if (name) names.push({ t: t - from, text: name.text });
    }
    return names;
  }

  it('are read one at a time, with a wait after each, to a ship beside a beacon that has been read', () => {
    const names = heard(inside(system, { x: 100 - HEARS_NAMES + 1, y: 0 }, [beacon]), 60_000);
    expect(names.length).toBeGreaterThanOrEqual(5);
    expect(names[0]!.t).toBeGreaterThanOrEqual(5000);
    names.slice(1).forEach(({ t }, i) => expect(t - names[i]!.t).toBeGreaterThanOrEqual(NAME_EVERY_MS - 500));
    // Two who listen hear the same.
    expect(heard(inside(system, { x: 100, y: 5 }, [beacon]), 60_000)).toEqual(names);
  });

  it('are not heard from far off, from a beacon still to be read, or with raiders about', () => {
    expect(heard(inside(system, { x: 60, y: 0 }, [beacon]), 60_000)).toEqual([]);
    expect(heard(inside(system, { x: 100, y: 0 }, [beacon], { hidden: 2 }), 60_000)).toEqual([]);
    expect(heard(inside(system, { x: 100, y: 0 }, [beacon], {}, [unit('r1', 110, 0, null)]), 60_000)).toEqual([]);
    expect(heard(inside(system, { x: 100, y: 0 }, [{ ...beacon, kind: 'derelict' } as typeof beacon]), 60_000)).toEqual([]);
  });

  it('are now and then those of people who left a log near by', () => {
    const from = galaxy.systems.map(({ id }) => id).find((id) => outskirtsOf(galaxy.seed, id).sites.some((site) => site.kind === 'derelict' && hasLog(galaxy.seed, id, site.id)))!;
    const site = outskirtsOf(galaxy.seed, from).sites.find((other) => other.kind === 'derelict' && hasLog(galaxy.seed, from, other.id))!;
    const writer = logWriter(galaxy.seed, from, site.id);
    const names = heard(inside(system, { x: 100, y: 0 }, [beacon]), 200_000, T, new StaticEar(galaxy.seed, () => [from], never));
    expect(names.some(({ text }) => text === writer)).toBe(true);
    expect(names.some(({ text }) => text !== writer)).toBe(true);
  });

  it('are very rarely the listener\'s own, and then nothing more is read while they stay', () => {
    const slots = Array.from({ length: 50 * OWN_NAME }, (_, n) => 1000 + n).filter((n) => callsYou(galaxy.seed, 'p1', n));
    expect(slots.length / 50).toBeGreaterThan(0.6);
    expect(slots.length / 50).toBeLessThan(1.4);
    const n = slots.find((slot, i) => i > 0 && slot - slots[i - 1]! > 20)!;
    const store = inside(system, { x: 100, y: 0 }, [beacon]);
    const before = (names: number) => (n - names) * NAME_EVERY_MS - 6000;
    let last: number | null = null;
    const calls: Calls = { last: () => last, called: (at) => (last = at) };
    // Somebody who came too late to have heard enough of the others.
    const early = heard(store, 120_000, before(OWN_AFTER - 1), new StaticEar(galaxy.seed, near, calls));
    expect(early.some(({ text }) => text === 'Ada')).toBe(false);
    expect(last).toBeNull();
    // Somebody who stayed.
    const ear = new StaticEar(galaxy.seed, near, calls);
    const names = heard(store, 200_000, before(OWN_AFTER), ear).map(({ text }) => text);
    expect(names).toHaveLength(OWN_AFTER + 1);
    expect(names.indexOf('Ada')).toBe(OWN_AFTER);
    expect(Math.floor(last! / NAME_EVERY_MS)).toBe(n);
    // Not again the next time, however long they stay, until days have passed.
    const again = heard(store, 200 * NAME_EVERY_MS, last! + 3_600_000, new StaticEar(galaxy.seed, near, calls));
    expect(again.length).toBeGreaterThan(150);
    expect(again.some(({ text }) => text === 'Ada')).toBe(false);
    expect(OWN_APART_MS).toBeGreaterThan(24 * 3_600_000);
  });

  it('take as long to say as they are long', () => {
    expect(soundOfName('Bo')).toBe('said2');
    expect(soundOfName('Tamsin Orrel')).toBe('said4');
    for (let n = 0; n < 50; n++) expect(soundOfName(nameInStatic(galaxy.seed, system, n))).toMatch(/^said[2-5]$/);
  });
});

describe('the number at the foot of the Tide panel', () => {
  it('goes down from where it was last seen, a little of the way at most, and never up', () => {
    expect(countFrom(null, 3114)).toBe(3114);
    expect(countFrom(3114, 3109)).toBe(3114);
    expect(countFrom(3114, 2000)).toBe(2040);
    expect(countFrom(3000, 3114)).toBe(3114);
  });
});
