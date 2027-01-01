import {
  DEFAULT_LIVERY, HOME_RAIDERS, buildRouteGraph, unscanned, isBeginners, generateGalaxy, guardedBy, isStronghold, noStock, outskirtsOf, resourcesAt, systemDetail, workKindsAt,
  type Freighter, type Player, type ServerMessage, type Ship, type StarSystem, type Work, type WorkKind, OPEN_SPACE, type FieldUnit, type Ground,
} from '@galaxy/shared';
import { describe, expect, it } from 'vitest';
import { scanStep, spareGoals, workRows } from '../src/building.ts';
import { readMemory } from '../src/coach.ts';
import { STEP_IDS, actOf, advance, firstTarget, fresh, isOut, nextGoal, openWork, prizes, stepMission, stepNow, storySoFar, wayOf, waysOn, type Atlas, type Progress } from '../src/guide.ts';
import { GameStore } from '../src/store.ts';
import { GROUPS, TOPICS, metAlready, nextTopic, topicsOf } from '../src/topics.ts';

const galaxy = generateGalaxy(20261223);
const byId = new Map(galaxy.systems.map((system) => [system.id, system]));
const graph = buildRouteGraph(galaxy);
const atlas: Atlas = { seed: galaxy.seed, systems: galaxy.systems, find: (id) => byId.get(id), graph: () => graph };
const easy = (system: StarSystem) => isBeginners(galaxy.seed, system) && outskirtsOf(galaxy.seed, system.id).sites.every(({ kind }) => kind !== 'den');
const small = (system: StarSystem) => guardedBy(galaxy.seed, system).wardens === 1 && !isStronghold(galaxy.seed, system);
/** A home with all that a first game needs near it: worlds for a farm and a mine, and a system to take a lane away. */
const lanes = (id: string) => graph.edges[graph.index.get(id)!]!.map((edge) => byId.get(graph.ids[edge.to]!)!);
const home = galaxy.systems.find((system) => small(system) && resourcesAt(galaxy.seed, system).includes('food') && resourcesAt(galaxy.seed, system).includes('ore') && lanes(system.id).some(easy))!;
const target = lanes(home.id).find(easy)!;

const pilot = (id: string, more: Partial<Player> = {}): Player => ({ id, name: id, color: '#fff', livery: { ...DEFAULT_LIVERY }, online: true, credits: 0, income: 1, stock: noStock(), output: noStock(), asOf: Date.now(), capital: home.id, watch: 0, renown: 0, tideRenown: 0, allies: [], offers: [], ...more });
const ship = (id: string, at = home.id, more: Partial<Ship> = {}): Ship => ({ id, owner: 'p1', at, journey: null, claim: null, order: { kind: 'guard' }, fit: 'cutter', ...more });
const work = (kind: WorkKind, body: number, more: Partial<Work> = {}): Work => ({ body, kind, level: 1, doneAt: null, hurt: false, mendsAt: null, ...more });
const main = systemDetail(galaxy.seed, home).bodies.findIndex((body) => body.main);

type Welcome = Extract<ServerMessage, { type: 'welcome' }>;
interface Scene extends Partial<Omit<Welcome, 'works' | 'holdings'>> { me?: Partial<Player>; held?: string[]; works?: Record<string, Work[]> }

/** The game as a pilot sees it: at first with one ship at home, one raider round it, and a town there. */
function scene({ me, held = [home.id], works = {}, ...more }: Scene = {}): GameStore {
  const store = new GameStore((id) => byId.get(id)?.name ?? id);
  store.seed = galaxy.seed;
  store.near = (id) => lanes(id).map((system) => system.id);
  store.placeOf = (id) => byId.get(id) ?? null;
  store.populationAt = (id) => guardedBy(galaxy.seed, byId.get(id)!);
  store.strongholdAt = (id) => isStronghold(galaxy.seed, byId.get(id)!);
  store.offHome = ({ gx, gy }) => Math.hypot(home.gx - gx, home.gy - gy);
  const all: Record<string, Work[]> = { [home.id]: [work('city', main)], ...works };
  store.apply({
    type: 'welcome', paused: false, login: 'Ada', admin: 'no', map: galaxy.seed, season: null, found: [], you: 'p1', token: 't', now: Date.now(), pace: 1, players: [pilot('p1', me)], ships: [ship('s1')], builds: [],
    holdings: held.map((system) => ({ system, owner: 'p1', defence: 0, darkAt: null })), rifts: [], relics: [], chronicle: [], natives: true, dangers: true,
    works: Object.entries(all).map(([system, list]) => ({ system, works: list, guards: 0, returnsAt: null })), greats: [], riggers: [{ id: 'k_1', owner: 'p1', at: home.id, journey: null, job: null }], freighters: [], piles: [], signals: [], governors: [], readings: [], scans: [], dispatches: false, prototypes: false, foresight: null, pleas: [], log: [], left: null,
    piracy: { offer: null, mine: null, known: [] }, wardens: [], raiders: [{ system: home.id, left: HOME_RAIDERS, den: false }], unrest: [], wild: [], trust: [],
    tide: { n: 1, origin: null, tremorAt: 5e13, startAt: 6e13, strikes: [], last: null }, ...more,
  });
  store.link = 'online';
  return store;
}
const at = (...done: Progress['done']): Progress => ({ ...fresh(), done });
const site = openWork(scene({ held: [home.id, target.id] }), atlas, target.id)!;
const haul = (more: Partial<Freighter> = {}): Freighter => ({ id: 'f1', owner: 'p1', home: target.id, at: target.id, journey: null, cargo: noStock(), back: false, since: 0, until: 1, raid: null, ...more });

describe('what comes after the first steps', () => {
  it('names each pair of steps for what the pilot is becoming', () => {
    expect(STEP_IDS.map((_, i) => actOf(i + 1))).toEqual(['Become a captain · 1 of 6', 'Become a captain · 2 of 6', 'Find a foothold · 3 of 6', 'Find a foothold · 4 of 6', 'Begin an empire · 5 of 6', 'Begin an empire · 6 of 6']);
  });

  it('says what there is to show for them, as it is', () => {
    const kind = site.kind;
    const store = scene({ held: [home.id, target.id], ships: [ship('s1'), ship('s2')], works: { [target.id]: [work(kind, site.body)] } });
    expect(storySoFar(store)).toMatch(new RegExp(`^You hold 2 systems, fly 2 ships, and a freighter brings (ore|fuel|food) home from ${target.name}\\.`));
    expect(storySoFar(scene())).toMatch(/^You hold one system, fly one ship\./);
  });

  it('offers different things to do, one of each kind, and never to save the pilot', () => {
    const store = scene({ me: { credits: 500, stock: { ore: 99, fuel: 99, food: 99 } }, login: null, held: [home.id, target.id], ships: Array.from({ length: 6 }, (_, n) => ship(`s${n}`)), signals: [{ id: 'x_1', gx: home.gx + 1, gy: home.gy, base: home.id, startedAt: Date.now(), until: Date.now() + 240_000 }] });
    const ways = waysOn(store, atlas, 9);
    expect(ways[0]!.id).toBe('signal|x_1');
    expect(new Set(ways.map(({ id }) => wayOf(id))).size).toBe(ways.length);
    expect(ways.length).toBeGreaterThanOrEqual(3);
    expect(ways.map(({ id }) => id)).not.toContain('save');
    expect(waysOn(store, atlas)).toHaveLength(3);
  });

  it('builds what is running out first', () => {
    const makes = resourcesAt(galaxy.seed, target);
    for (const resource of makes) {
      const output = { ore: 0, fuel: 0, food: 0, [resource]: -4 / 60 };
      const store = scene({ me: { stock: { ore: 9, fuel: 9, food: 9 }, output }, held: [home.id, target.id] });
      const step = stepNow(at('fly', 'fight', 'ship', 'take'), store, atlas)!;
      expect(step.text).toContain({ ore: 'build a mine', fuel: 'build a skimmer', food: 'build a farm' }[resource]);
      expect(step.text).toContain(`Your ${resource} runs out in`);
    }
  });
});

describe('the first steps', () => {
  it('go from the first flight to the first freighter, each done when it has been', () => {
    const begin = scene();
    expect(stepNow(fresh(), begin, atlas)).toMatchObject({ id: 'fly', number: 1, lead: { kind: 'enter', system: home.id } });
    expect(advance(fresh(), begin, atlas).done).toEqual([]);

    // The fight is won once the raider at home is gone.
    expect(advance(at('fly'), begin, atlas).done).toEqual(['fly']);
    const clear = scene({ raiders: [{ system: home.id, left: 0, den: false }] });
    expect(advance(at('fly'), clear, atlas).done).toEqual(['fly', 'fight']);

    // The ship is done once it has been built, and until then its button is pointed out.
    const step = stepNow(at('fly', 'fight'), clear, atlas)!;
    expect(step).toMatchObject({ id: 'ship', lead: { kind: 'show', system: home.id }, spot: { selector: '#pBuild', system: home.id } });
    const two = scene({ ships: [ship('s1'), ship('s2')] });
    expect(advance(at('fly', 'fight', 'ship'), clear, atlas).done).toHaveLength(3);
    expect(advance(at('fly', 'fight'), two, atlas).done).toHaveLength(3);

    const three = at('fly', 'fight', 'ship');
    const took = scene({ held: [home.id, target.id], ships: [ship('s1', target.id), ship('s2', target.id)] });
    expect(advance(three, took, atlas).done.at(-1)).toBe('take');

    const four = at('fly', 'fight', 'ship', 'take');
    expect(stepNow(four, took, atlas)).toMatchObject({ id: 'work', lead: { kind: 'enter', system: target.id } });
    const building = scene({ held: [home.id, target.id], works: { [target.id]: [work(site.kind, site.body, { level: 0, doneAt: Date.now() + 30_000 })] } });
    expect(stepNow(four, building, atlas)).toMatchObject({ lead: null });
    expect(advance(four, building, atlas).done).toHaveLength(4);
    const built = scene({ held: [home.id, target.id], works: { [target.id]: [work(site.kind, site.body)] }, freighters: [haul()] });
    expect(advance(four, built, atlas).done.at(-1)).toBe('work');
    expect(stepNow(at('fly', 'fight', 'ship', 'take', 'work'), built, atlas)).toMatchObject({ id: 'freight', lead: { kind: 'freighter', id: 'f1' } });
  });

  it('chooses a system one can take with two ships, and another if it is taken first', () => {
    const first = firstTarget(scene(), atlas)!;
    // Next to home, so that it is supplied from the start.
    expect(lanes(home.id).filter(easy).map(({ id }) => id)).toContain(first);
    const progress = advance(at('fly', 'fight', 'ship'), scene(), atlas);
    expect(progress.target).toBe(first);
    expect(stepNow(progress, scene(), atlas)).toMatchObject({ title: `Take ${byId.get(first)!.name}`, lead: { kind: 'show', system: first }, spot: { selector: '#pSend', system: first } });
    // Going back to the same store changes nothing, so nothing is saved again and again.
    expect(advance(progress, scene(), atlas)).toBe(progress);

    // With it gone, another next to home, or none.
    const taken = scene();
    taken.holdings.set(first, 'p2');
    expect(advance(progress, taken, atlas).target).toBe(firstTarget(taken, atlas));
    expect(firstTarget(taken, atlas)).not.toBe(first);
    expect(stepNow({ ...progress, target: null }, taken, atlas)).toMatchObject({ id: 'take', lead: null });
    // Never one with a den, which two ships would not have.
    const den = scene({ raiders: lanes(home.id).map(({ id }) => ({ system: id, left: 3, den: true })) });
    expect(firstTarget(den, atlas)).toBeNull();
    const there = scene({ ships: [ship('s1', first), ship('s2', first)] });
    expect(stepNow(progress, there, atlas)).toMatchObject({ lead: { kind: 'enter', system: first } });
  });

  it('sees a ship leave the ring', () => {
    const store = scene();
    expect(isOut(store)).toBe(false);
    const unit = { id: 's1', owner: 'p1', x: 10, y: 0 };
    store.field = { system: home.id, units: new Map([['s1', unit]]) } as unknown as GameStore['field'];
    expect(isOut(store)).toBe(false);
    unit.x = 90;
    expect(isOut(store)).toBe(true);
  });

  it('speak through the card in a system only where they have something to say', () => {
    const store = scene();
    const flying = stepMission(fresh(), store, atlas, home.id, false)!;
    expect(flying.goals.map(({ state }) => state)).toEqual(['now', 'next']);
    expect(stepMission(fresh(), store, atlas, home.id, true)!.line).toContain('tap');
    expect(stepMission(at('fly'), store, atlas, home.id, false)!.goals.map(({ state }) => state)).toEqual(['done', 'now']);
    expect(stepMission(fresh(), store, atlas, target.id, false)).toBeNull();
    expect(stepMission({ ...fresh(), over: true }, store, atlas, home.id, false)).toBeNull();
    const took = scene({ held: [home.id, target.id] });
    const work = stepMission(at('fly', 'fight', 'ship', 'take'), took, atlas, target.id, false)!;
    expect(work.goals.at(-1)!.text).toContain('Build a');
    // Its worlds have to be scanned before that, but for the main one.
    expect(work.goals.map(({ state }) => state)).toEqual(['done', 'extra', 'now']);
    const there = scene({ held: [home.id, target.id], ships: [ship('s1', target.id)] });
    expect(stepMission(at('fly', 'fight', 'ship', 'take'), there, atlas, target.id, false)!.goals.map(({ state }) => state)).toEqual(['done', 'now', 'next']);
    const others = unscanned(systemDetail(galaxy.seed, target));
    const seen = scene({ held: [home.id, target.id], scans: [{ system: target.id, bodies: others, scanning: null }] });
    expect(stepMission(at('fly', 'fight', 'ship', 'take'), seen, atlas, target.id, false)!.goals.map(({ state }) => state)).toEqual(['done', 'done', 'now']);
  });

  it('are over once all are done', () => {
    const all = advance({ ...at(...STEP_IDS) }, scene(), atlas);
    expect(all.over).toBe(true);
    expect(stepNow(all, scene(), atlas)).toBeNull();
  });
});

describe('what is remembered', () => {
  it('starts afresh for somebody new, and not for those who had the old tutorial', () => {
    expect(readMemory(null, false)).toMatchObject({ progress: { over: false }, seen: [], topics: true, goals: true });
    expect(readMemory(null, true)).toMatchObject({ progress: { over: true }, seen: null });
  });

  it('comes back as it was, and does without what makes no sense', () => {
    const memory = { progress: { done: ['fly'], target: 'x', over: false }, seen: ['tide'], topics: false, goals: true, finished: true, savedAsked: 1234 };
    expect(readMemory(JSON.stringify(memory), false)).toEqual(memory);
    // One kept before it was noted when saving was last suggested.
    expect(readMemory(JSON.stringify({ ...memory, savedAsked: undefined }), false)).toEqual({ ...memory, savedAsked: 0 });
    expect(readMemory(JSON.stringify({ ...memory, finished: undefined }), false)).toEqual({ ...memory, finished: false });
    for (const junk of ['', '{', '7', '"x"', '{"progress":{"done":7},"seen":[1]}']) expect(readMemory(junk, false)).toMatchObject({ progress: { done: [], over: false }, seen: [] });
  });
});

describe('what comes up for the first time', () => {
  it('has something to read for each thing, and a card only where it can tell that it has come up', () => {
    expect(new Set(TOPICS.map(({ id }) => id)).size).toBe(TOPICS.length);
    for (const topic of TOPICS) {
      expect(GROUPS).toContain(topic.group);
      expect(topic.text(1, null).length, topic.id).toBeGreaterThan(80);
      expect(topic.card === undefined, topic.id).toBe(topic.met === undefined);
      expect(topic.card === undefined, topic.id).toBe(topic.view === undefined);
      // Short enough to be read.
      if (topic.card) expect(topic.card.length, topic.id).toBeLessThanOrEqual(200);
    }
  });

  it('words durations for the pace of the game', () => {
    const supply = TOPICS.find(({ id }) => id === 'supply')!;
    expect(supply.text(1, null)).toContain('20 seconds');
    expect(supply.text(600, null)).toContain('3.3 hours');
  });

  it('says each thing once, what cannot wait first', () => {
    const store = scene({ me: { short: ['fuel'], raid: { system: home.id, at: Date.now() + 60_000 } as unknown as Player['raid'] } });
    const sight = { store, selected: null, inside: null };
    expect(nextTopic(sight, new Set())!.id).toBe('raids');
    expect(nextTopic(sight, new Set(['raids']))!.id).toBe('upkeep');
    expect(nextTopic(sight, new Set(['raids']), true)).toBeNull();
    expect(nextTopic(sight, new Set(['raids', 'upkeep']))).toBeNull();
    // Somebody who has played before is told of none of it again.
    expect(metAlready(sight).sort()).toEqual(['raids', 'upkeep']);
  });

  it('says what each place to fight in is for, once ships are near one', () => {
    const at = (x: number, more: object[] = []) => {
      const store = scene();
      const ship = { id: 's1', owner: store.you!, at: home.id, journey: null, claim: null, order: { kind: 'guard' as const }, fit: 'cutter' as const };
      store.ships.set('s1', ship);
      const units = [{ id: 's1', owner: store.you, x, y: 0, aim: null }, ...more] as unknown as FieldUnit[];
      store.field = { system: home.id, units: new Map(units.map((unit) => [unit.id, unit])), sites: [], hidden: 0, over: null } as unknown as GameStore['field'];
      return store;
    };
    const ground: Ground = { ...OPEN_SPACE, places: [{ kind: 'dust', x: 150, y: 0, r: 20, puffs: [{ x: 150, y: 0, r: 20 }] }, { kind: 'wreck', x: -150, y: 0, heading: 0, r: 15 }], belt: { x: 0, y: 0, radius: 215 }, sun: { x: -60, y: 0 } };
    const met = (store: GameStore) => metAlready({ store, selected: null, inside: home.id, ground }).filter((id) => ['dust', 'wrecks', 'sun', 'rocks'].includes(id));
    expect(met(at(40))).toEqual([]);
    expect(met(at(110))).toEqual(['dust']);
    expect(met(at(-110))).toEqual(['wrecks']);
    expect(met(at(215))).toEqual(['rocks']);
    expect(met(at(85, [{ id: 'r1', owner: null, craft: 'raider', x: 130, y: 0, aim: null }]))).toEqual(['sun']);
    expect(met(at(85, [{ id: 'r1', owner: null, craft: 'raider', x: 130, y: 0, aim: 's1' }]))).toEqual([]);
  });

  it('says nothing to somebody who has only just begun', () => {
    expect(nextTopic({ store: scene(), selected: null, inside: null }, new Set())).toBeNull();
    expect(nextTopic({ store: scene(), selected: home.id, inside: null }, new Set())).toBeNull();
  });

  it('keeps the story out of a game without seasons', () => {
    expect(topicsOf(scene()).some(({ id }) => id === 'story')).toBe(false);
  });
});

describe('the next goal', () => {
  const farm = systemDetail(galaxy.seed, home).bodies.findIndex((_, body) => workKindsAt(galaxy.seed, home, body).includes('farm'));
  const mine = systemDetail(galaxy.seed, home).bodies.findIndex((_, body) => workKindsAt(galaxy.seed, home, body).includes('mine'));

  it('is a ship for whoever has none', () => {
    expect(nextGoal(scene({ ships: [] }), atlas)).toMatchObject({ id: 'ship', spot: { selector: '#pBuild' } });
  });

  it('puts what is running out before everything else', () => {
    const store = scene({ me: { credits: 500, short: ['food'], stock: { ore: 60, fuel: 60, food: 0 } } });
    const goal = nextGoal(store, atlas)!;
    expect(goal.text).toMatch(/^You are out of food/);
    expect(goal.id).toMatch(/^(make|seek)\|food/);
  });

  it('is never something there is no money for, or that is being built already', () => {
    const poor = nextGoal(scene({ me: { credits: 0 } }), atlas)!;
    expect(poor.id).not.toMatch(/^(make|home|city|fleet)/);
    const rich = scene({ me: { credits: 500, stock: { ore: 99, fuel: 99, food: 99 } } });
    expect(nextGoal(rich, atlas)!.id).toMatch(/^(make|home)/);
    const busy = scene({ me: { credits: 500, stock: { ore: 99, fuel: 99, food: 99 } }, works: { [home.id]: [work('city', main), work('farm', farm, { level: 0, doneAt: Date.now() + 9e4 })] } });
    expect(nextGoal(busy, atlas)?.lead).not.toMatchObject({ kind: 'enter', system: home.id });
  });

  it('is to save the pilot, once there is something to lose', () => {
    const held = [home.id, target.id];
    expect(nextGoal(scene({ held, login: null }), atlas)).toMatchObject({ id: 'save', lead: { kind: 'account' } });
    expect(nextGoal(scene({ login: null }), atlas)?.id).not.toBe('save');
    expect(nextGoal(scene({ held }), atlas)?.id).not.toBe('save');
  });

  it('is to make more of what is running out, before saving the pilot', () => {
    const me = { credits: 500, stock: { ore: 90, fuel: 90, food: 9 }, output: { ore: 0, fuel: 0, food: -4 / 60 } };
    const goal = nextGoal(scene({ held: [home.id, target.id], login: null, me }), atlas)!;
    expect(goal).toMatchObject({ weight: 'urgent' });
    expect(goal.id).not.toBe('save');
    expect(goal.text).toContain('food runs out in about 2 minutes');
    // Nor is saving offered as if nothing were wrong, once that has been put off.
    expect(nextGoal(scene({ held: [home.id, target.id], login: null, me }), atlas, (id) => id === goal.id)?.id).not.toBe('save');
  });

  it('is a system to take once there are ships enough for it, and ships until then', () => {
    const works = { [home.id]: [work('city', main), work('farm', farm), work('mine', mine)], [target.id]: [work('skimmer', 0)] };
    const held = [home.id, target.id];
    const ships = Array.from({ length: 6 }, (_, n) => ship(`s${n}`));
    const goal = nextGoal(scene({ ships, works, held }), atlas)!;
    const [best] = prizes(scene({ ships, works, held }), atlas);
    expect(best).toBeDefined();
    expect(goal).toMatchObject({ id: `take|${best!.system.id}`, spot: { selector: '#pSend', system: best!.system.id } });
    for (const prize of prizes(scene(), atlas)) {
      expect(lanes(home.id)).toContain(prize.system);
      expect(isStronghold(galaxy.seed, prize.system)).toBe(false);
      if (outskirtsOf(galaxy.seed, prize.system.id).sites.some(({ kind }) => kind === 'den')) expect(prize.ships).toBeGreaterThanOrEqual(4);
    }
  });

  it('gives way to the next when it is put aside', () => {
    const store = scene({ me: { credits: 500, stock: { ore: 99, fuel: 99, food: 99 } } });
    const first = nextGoal(store, atlas)!;
    const second = nextGoal(store, atlas, (id) => id === first.id)!;
    expect(second.id).not.toBe(first.id);
    expect(nextGoal(store, atlas, () => true)).toBeNull();
  });

  it('is a signal only if ships can still get to it, and never one that is not there', () => {
    const signal = (until: number) => ({ id: 'x_1', gx: home.gx + 1, gy: home.gy, base: home.id, startedAt: Date.now(), until: Date.now() + until });
    const find = (store: GameStore) => waysOn(store, atlas, 9).find(({ id }) => wayOf(id) === 'explore');
    expect(find(scene({ signals: [signal(240_000)] }))).toMatchObject({ id: 'signal|x_1', lead: { kind: 'signal', id: 'x_1' } });
    expect(find(scene({ signals: [signal(1000)] }))).toBeUndefined();
    expect(find(scene({ ships: [], signals: [signal(240_000)] }))).toBeUndefined();
    expect(find(scene())).toBeUndefined();
  });

  it('is to put a battery where something stands undefended, once there is more than one can look after', () => {
    const works = { [home.id]: [work('city', main), work('farm', farm), work('mine', mine)], [target.id]: [work('skimmer', 0)] };
    const store = scene({ me: { credits: 500 }, works, held: [home.id, target.id] });
    const guard = (from: GameStore) => waysOn(from, atlas, 9).find(({ id }) => wayOf(id) === 'protect');
    expect(guard(store)).toMatchObject({ id: `guard|${target.id}`, spot: { selector: '#pFortify', system: target.id } });
    // Neither what has a battery nor what ships are standing by needs one more.
    expect(guard(scene({ me: { credits: 500 }, works, held: [home.id, target.id], ships: [ship('s1', target.id)] }))).toBeUndefined();
    expect(guard(scene({ me: { credits: 0 }, works, held: [home.id, target.id] }))).toBeUndefined();
  });

  it('is nothing for a pirate, or for somebody who has lost everything', () => {
    expect(nextGoal(scene({ held: [], me: { capital: null } }), atlas)).toBeNull();
  });
});

describe('scanning the worlds of a system', () => {
  const wide = galaxy.systems.find((system) => system.id !== home.id && !isStronghold(galaxy.seed, system) && unscanned(systemDetail(galaxy.seed, system)).length > 3)!;
  const others = unscanned(systemDetail(galaxy.seed, wide));
  const looking = (bodies: number[], scanning: { body: number; doneAt: number | null; on?: true } | null = null, ships = [ship('s1', wide.id)]) =>
    scene({ held: [home.id, wide.id], ships, scans: [{ system: wide.id, bodies, scanning }] });

  it('is one press for all that are left, for as long as there is a Cutter to do it', () => {
    expect(scanStep(looking([]), galaxy.seed, wide)).toEqual({ label: `Scan ${others.length} worlds`, enabled: true });
    expect(scanStep(looking(others.slice(1)), galaxy.seed, wide)).toEqual({ label: 'Scan 1 world', enabled: true });
    expect(scanStep(looking(others.slice(0, 1), { body: others[1]!, doneAt: null, on: true }), galaxy.seed, wide)).toEqual({ label: `Scanning, ${others.length - 1} left`, enabled: false });
    expect(scanStep(looking(others), galaxy.seed, wide)).toBeNull();
    expect(scanStep(looking([], null, [ship('s1')]), galaxy.seed, wide)).toBeNull();
  });

  it('comes before anything new is built there', () => {
    const [body] = others.filter((i) => workKindsAt(galaxy.seed, wide, i).length > 0);
    const why = (store: GameStore) => workRows(store, galaxy.seed, wide, body!).map(({ offer }) => offer?.why);
    expect(new Set(why(looking([])))).toEqual(new Set(['Scan this world first.']));
    expect(why(looking([body!]))).not.toContain('Scan this world first.');
    expect(spareGoals(looking([]), galaxy.seed, wide)[0]).toEqual({ text: 'Scan its worlds', value: `${others.length} left` });
    expect(spareGoals(looking(others), galaxy.seed, wide).some(({ text }) => text === 'Scan its worlds')).toBe(false);
  });
});
