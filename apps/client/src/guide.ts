import {
  HAVEN_RADIUS, HOME_RAIDERS, fleetText, ORBIT, REACHES, RESOURCES, WORK_INFO, WORK_YIELDS, cityAt, isBeginners, roomTaken, isKnown, unscanned, hasGreatCity, inWords, isLaden, mostLevels, planJourney, resourcesAt, roomAt, shipCost, shortOf,
  systemDetail, workKindsAt, workPrice, workersOf, workersUsed, type Resource, type RouteGraph, type StarSystem, type WorkKind, isRising, rigLimit, RIGGER_CREDITS, type Work, CRAFT_GIFT, GIFT_COST, GIFT_TRUST, ALLY_TRUST, MS_PER_TRAVEL_HOUR, fortifyCost, hopHours } from '@galaxy/shared';
import { openingSteps, SCAN_GOAL, workTime } from './building.ts';
import { about, lasts, runsLow } from './dangers.ts';
import { formatCountdown } from './format.ts';
import { myGreat } from './greatworks.ts';
import type { Goal, Mission } from './mission.ts';
import type { GameStore } from './store.ts';

// The first steps of a new pilot, and after them the one thing to do next:
// worked out from the store and the map alone.

/** The map, as the guide needs it. */
export interface Atlas {
  seed: number;
  systems: readonly StarSystem[];
  find(id: string): StarSystem | undefined;
  graph(): RouteGraph;
}

/** What is remembered of the first steps between visits. */
export interface Progress {
  /** The steps done, by id. */
  done: string[];
  /** The system chosen to be taken first. */
  target: string | null;
  /** Whether they are all behind the player, or not wanted. */
  over: boolean;
}

export const fresh = (): Progress => ({ done: [], target: null, over: false });

/** Where the button of a step, or of a goal, leads. */
export type Lead = { label: string } & ({ kind: 'account' } | { kind: 'enter'; system: string } | { kind: 'show'; system: string; /** Whether the player's ships are to go there, so that those docked are chosen. */ send?: boolean } | { kind: 'freighter'; id: string } | { kind: 'signal'; id: string });

/** One thing to do, as the card on the map says it. */
export interface Pointer {
  id: string;
  title: string;
  text: string;
  lead: Lead | null;
  /** The control to press, while the system it is about is selected. */
  spot?: { selector: string; system: string };
  /** Something going wrong, or something that has nothing to do with the game. Anything else is simply the next step. */
  weight?: 'urgent' | 'optional';
}
/** The suggestion to give the pilot a name and password. */
export const SAVE = 'save';

/** The different things there are to do with an empire. None is asked for: they are there to choose between. */
export type Way = 'explore' | 'take' | 'befriend' | 'protect' | 'build' | 'fight';
const WAY_OF: Record<string, Way> = { signal: 'explore', take: 'take', people: 'befriend', guard: 'protect', plea: 'protect', hunt: 'fight' };
/** Which of them a goal belongs to. */
export const wayOf = (id: string): Way => WAY_OF[id.split('|')[0]!] ?? 'build';

export const STEP_IDS = ['fly', 'fight', 'ship', 'take', 'work', 'freight'] as const;
export type StepId = (typeof STEP_IDS)[number];
/** The first steps come in three pairs, each with a name for what the pilot is by then. */
const ACTS = ['Become a captain', 'Find a foothold', 'Begin an empire'];
export const actOf = (number: number): string => `${ACTS[Math.floor((number - 1) / 2)]} · ${number} of ${STEP_IDS.length}`;

const heldBy = (store: GameStore): string[] => [...store.holdings].filter(([, owner]) => owner === store.you).map(([system]) => system);
const docked = (store: GameStore, system: string) => store.myShips.filter((ship) => !ship.journey && ship.at === system);

/** How long ships take from one system to another, in a quick game, or null if there is no way. */
export function trip(atlas: Atlas, from: string, to: string): number | null {
  return planJourney(atlas.graph(), from, to, 0)?.stops.at(-1)!.at ?? null;
}

/** The system next to a player's capital that is right to take first, as things are now: one whose people would fight anyway before one that could be won over, and then the nearest. */
export function firstTarget(store: GameStore, atlas: Atlas): string | null {
  const home = store.me?.capital;
  if (!home) return null;
  const graph = atlas.graph();
  const near = [...new Set((graph.edges[graph.index.get(home) ?? -1] ?? []).map((edge) => graph.ids[edge.to]!))];
  const open = near.filter((id) => id !== home && isBeginners(atlas.seed, atlas.find(id)!) && stillFree(store, id) && !store.raidersOf(id).den && store.relicAt(id) === null);
  const friends = (id: string) => (store.peopleAt(id)?.stance === 'neutral' ? 1 : 0);
  return open.map((id) => ({ id, ms: trip(atlas, home, id) ?? Infinity })).sort((a, b) => friends(a.id) - friends(b.id) || a.ms - b.ms)[0]?.id ?? null;
}

const stillFree = (store: GameStore, id: string): boolean => !store.holdings.has(id) && !store.isWild(id) && !store.enemiesAt(id) && store.peopleAt(id)?.stance !== 'ally';

/** What a system could make that is not being made there, with the world for it: the first there is room and hands for, those that have been scanned before the rest. */
export function openWork(store: GameStore, atlas: Atlas, id: string, of?: Resource): { kind: WorkKind; body: number; name: string; known: boolean } | null {
  const system = atlas.find(id);
  if (!system || store.holdings.get(id) !== store.you) return null;
  const works = store.worksAt(id);
  if (works.some((work) => work.doneAt !== null) || workersOf(store.populationAt(id), works) <= workersUsed(works)) return null;
  const detail = systemDetail(atlas.seed, system);
  const scanned = store.scans.get(id)?.bodies;
  const order = Array.from({ length: detail.bodies.length + 1 }, (_, body) => body).sort((a, b) => Number(isKnown(detail, b, scanned)) - Number(isKnown(detail, a, scanned)) || a - b);
  for (const body of order) {
    if (roomTaken(works, body) >= roomAt(detail, body, works)) continue;
    const kind = workKindsAt(atlas.seed, system, body).find((other) => WORK_YIELDS[other] !== null && (of === undefined || WORK_YIELDS[other] === of) && !works.some((work) => work.body === body && work.kind === other));
    if (kind) return { kind, body, name: detail.bodies[body] ? `on ${detail.bodies[body]!.name}` : 'in the belt', known: isKnown(detail, body, scanned) };
  }
  return null;
}

/** What a player could do with more of, whatever runs out first before all else. */
const wanted = (store: GameStore): Resource[] => {
  const left = (resource: Resource) => lasts(store.myStock[resource], store.myMaking[resource]) ?? Infinity;
  return [...RESOURCES].sort((a, b) => left(a) - left(b));
};

/** What to build first at a system: something that makes what is running out, if it can. */
function firstWork(store: GameStore, atlas: Atlas, id: string): ReturnType<typeof openWork> {
  for (const resource of wanted(store)) {
    const site = openWork(store, atlas, id, resource);
    if (site) return site;
  }
  return null;
}

/** Why that, if there is a reason. */
const because = (store: GameStore, kind: WorkKind): string => {
  const resource = WORK_YIELDS[kind];
  return resource && runsLow(store.myStock[resource], store.myMaking[resource], store.pace) ? ` Your ${resource} runs out in ${about(lasts(store.myStock[resource], store.myMaking[resource])!)}.` : '';
};

const nameOf = (kind: WorkKind): string => WORK_INFO[kind].name.toLowerCase();

/** What a player has built outside their capital that makes something, wherever they hold it. */
function outworks(store: GameStore): { system: string; work: Work }[] {
  return heldBy(store).filter((system) => system !== store.me?.capital).flatMap((system) => store.worksAt(system).filter((work) => WORK_YIELDS[work.kind] !== null).map((work) => ({ system, work })));
}

/** Whether a step has been done, as far as the store can tell. The first and the last are only seen as they happen: see watch(). */
function isDone(step: StepId, store: GameStore): boolean {
  const home = store.me!.capital;
  switch (step) {
    case 'fly': return heldBy(store).length >= 2;
    case 'fight': return heldBy(store).length >= 2 || (home !== null && store.raidersOf(home).left < HOME_RAIDERS);
    case 'ship': return store.myShips.length >= 2;
    case 'take': return heldBy(store).length >= 2;
    case 'work': return outworks(store).some(({ work: { level } }) => level > 0);
    case 'freight': return false;
  }
}

/** Takes note of what the store shows now: which steps are done, and what there is to take. Returns the same object if nothing is new. */
export function advance(progress: Progress, store: GameStore, atlas: Atlas): Progress {
  if (progress.over || !store.me) return progress;
  const next = { ...progress };
  const now = STEP_IDS.find((step) => !next.done.includes(step));
  // One at a time, so that each is seen to be ticked off; what is done out of turn counts when its turn comes.
  if (now && isDone(now, store)) next.done = [...next.done, now];
  if (STEP_IDS.every((step) => next.done.includes(step))) next.over = true;
  if (!next.done.includes('take') && (next.target === null || !stillFree(store, next.target))) next.target = firstTarget(store, atlas);
  return next.done === progress.done && next.target === progress.target && next.over === progress.over ? progress : next;
}

/** Whether one of the player's ships is flying outside the dotted ring of their home. */
export const isOut = (store: GameStore): boolean =>
  store.field !== null && store.field.system === store.me?.capital && [...store.field.units.values()].some((unit) => unit.owner === store.you && Math.hypot(unit.x, unit.y) > HAVEN_RADIUS);

/** The step a player is at, for the card on the map, or null once they are over or while there is nothing to go by. */
export function stepNow(progress: Progress, store: GameStore, atlas: Atlas): (Pointer & { id: StepId; number: number }) | null {
  const step = progress.over ? undefined : STEP_IDS.find((id) => !progress.done.includes(id));
  const home = store.me?.capital;
  if (!step || !home || store.me?.pirate) return null;
  const at = { id: step, number: STEP_IDS.indexOf(step) + 1 };
  const here = store.nameOfSystem(home);
  const enter = (system: string): Lead => ({ label: `Enter ${store.nameOfSystem(system)}`, kind: 'enter', system });
  const show = (system: string): Lead => ({ label: `Show ${store.nameOfSystem(system)}`, kind: 'show', system });
  switch (step) {
    case 'fly': return { ...at, title: 'Fly your ship', text: `${here} is your home. Enter it, and fly your ship out past the dotted ring.${store.me!.headStart ? ' For your first hour you build and fly at a quicker pace than everyone else.' : ''}`, lead: enter(home) };
    case 'fight': return { ...at, title: 'Win your first fight', text: `A raider prowls round ${here}. Fly out and it will come for you. Your guns fire by themselves.`, lead: enter(home) };
    case 'ship': {
      const build = store.myBuilds.find(({ fit }) => fit !== 'rigger');
      if (build) return { ...at, title: 'Build a second ship', text: `It will be ready in ${formatCountdown(Math.max(0, build.doneAt - store.now()))}. Two ships do far better than one.`, lead: null };
      return { ...at, title: 'Build a second ship', text: `Two ships do far better than one. Select ${here} and press "Build".`, lead: show(home), spot: { selector: '#pBuild', system: home } };
    }
    case 'take': {
      const { target } = progress;
      if (target === null) return { ...at, title: 'Take a second system', text: 'Choose your ships in the dock, then a system near your home, and send them there.', lead: null };
      const name = store.nameOfSystem(target);
      const there = docked(store, target);
      if (there.length > 0) return { ...at, title: `Take ${name}`, text: `Your ${there.length === 1 ? 'ship is' : 'ships are'} there. Enter and fly them yourself, which is the surest way, or let them fight alone.${store.peopleAt(target)?.stance === 'neutral' ? ' Press "Attack them" first.' : ''}`, lead: enter(target) };
      const coming = store.myShips.filter((ship) => ship.journey?.stops.at(-1)!.id === target);
      if (coming.length > 0) return { ...at, title: `Take ${name}`, text: `On their way, there in ${formatCountdown(Math.max(0, Math.min(...coming.map((ship) => ship.journey!.stops.at(-1)!.at)) - store.now()))}.`, lead: null };
      return { ...at, title: `Take ${name}`, text: `It is next to your home, with one warden and no raider den. Select it and press "Send" for ${store.myShips.length === 2 ? 'both' : 'all'} your ships.`, lead: { ...show(target), send: true } as Lead, spot: { selector: '#pSend', system: target } };
    }
    case 'work': {
      const busy = outworks(store).find(({ work }) => work.doneAt !== null);
      if (busy) return { ...at, title: 'Put it to work', text: isRising(busy.work) ? `Being built at ${store.nameOfSystem(busy.system)}, ${workTime(store, busy.system, busy.work, 'done in ')}.` : `Your Rigger is on its way to ${store.nameOfSystem(busy.system)} to build it.`, lead: null };
      const site = heldBy(store).filter((system) => system !== home).map((system) => ({ system, work: firstWork(store, atlas, system) })).find(({ work }) => work !== null);
      if (!site) return { ...at, title: 'Put it to work', text: 'Take a system with worlds to build on, and build a mine, a farm or a skimmer there.', lead: null };
      return { ...at, title: 'Put it to work', text: `${site.work!.known ? `Enter ${store.nameOfSystem(site.system)}` : `Enter ${store.nameOfSystem(site.system)}, have a Cutter scan its worlds,`} and build a ${nameOf(site.work!.kind)} ${site.work!.name}.${because(store, site.work!.kind)}`, lead: enter(site.system) };
    }
    case 'freight': {
      const mine = [...store.freighters.values()].filter((freighter) => freighter.owner === store.you);
      const freighter = mine.find(isLaden) ?? mine[0];
      if (!freighter) return { ...at, title: 'Bring it home', text: 'A freighter will carry what you make to your capital by itself.', lead: null };
      return { ...at, title: 'Bring it home', text: `${isLaden(freighter) ? 'Your freighter is on its way with its first load.' : 'Your freighter is taking on its first load.'} It flies to your capital by itself. Raiders rob freighters, so keep ships near its way.`, lead: { label: 'Show the freighter', kind: 'freighter', id: freighter.id } };
    }
  }
}

const goal = (text: string, value: string, state: Goal['state']): Goal => ({ text, value, state });

/** What the card in a system's view says while the first steps have something to do there, or null for what it says anyway. */
export function stepMission(progress: Progress, store: GameStore, atlas: Atlas, system: string, touch: boolean): Mission | null {
  const step = progress.over ? undefined : STEP_IDS.find((id) => !progress.done.includes(id));
  // Raiders at the door come before any lesson.
  if (!step || !store.me || store.enemiesAt(system) || store.me.raid?.system === system || store.wokenAt(system) > 0) return null;
  if (system === store.me.capital && (step === 'fly' || step === 'fight')) {
    if (docked(store, system).length === 0) return null;
    const out = step === 'fight';
    return {
      title: out ? 'Win your first fight' : 'Fly your ship',
      line: out ? 'It comes for you once you are outside the ring. Your guns fire by themselves when it is close.' : touch ? 'Push the round control, or tap where to go.' : 'Hold W A S D, or click where to go.',
      tone: out ? 'danger' : 'calm',
      goals: [goal('Fly out past the dotted ring', '', out ? 'done' : 'now'), goal('Beat the raider out there', out ? `${store.raidersOf(system).left} left` : '', out ? 'now' : 'next')],
    };
  }
  if (system === store.me.capital && step === 'ship') {
    return { title: 'Well flown', line: 'Your ship mends inside the ring. One that is destroyed is gone for good, so build a second, at your shipyard.', tone: 'good', goals: [goal('Fly out past the dotted ring', '', 'done'), goal('Beat the raider out there', '', 'done'), goal('Build a second ship', store.myFleetSize > store.myShips.length ? 'on its way' : 'press Build ships', 'now')] };
  }
  if (step === 'take' && system === progress.target && docked(store, system).length > 0 && store.peopleAt(system)?.stance === 'neutral') {
    return {
      title: `Take ${store.nameOfSystem(system)}`,
      line: 'Its people are neutral, and leave you alone until you attack.',
      tone: 'calm',
      goals: [goal('Press "Attack them"', 'twice', 'now'), goal('Destroy the warden', '', 'next'), goal('Beat the raiders', `${store.raidersOf(system).left} left`, 'next')],
    };
  }
  if (step === 'work' && system !== store.me.capital && store.holdings.get(system) === store.you && store.unrest.get(system)?.risesAt == null) {
    const busy = store.worksAt(system).find((work) => work.doneAt !== null);
    const work = firstWork(store, atlas, system);
    if (!busy && !work) return null;
    const unseen = unscanned(systemDetail(atlas.seed, atlas.find(system)!), store.scans.get(system)?.bodies).length;
    const blind = !busy && unseen > 0 && docked(store, system).some(({ fit }) => fit === 'cutter');
    return {
      title: 'Put it to work',
      line: blind ? 'Have your Cutter look over its worlds first. Nothing can be built on one it has not scanned, and some hide something.' : busy ? 'You can go back to the map: it goes on by itself.' : `${store.nameOfSystem(system)} is yours, and joined to your home. ${touch ? 'Tap' : 'Click'} the world, and press "Build".`,
      tone: 'good',
      goals: [goal('Take the system', '', 'done'), goal(SCAN_GOAL, unseen > 0 ? `${unseen} left` : '', unseen === 0 ? 'done' : blind ? 'now' : 'extra'), goal(`Build a ${nameOf(busy?.kind ?? work!.kind)}`, busy ? workTime(store, system, busy) : work!.name, blind ? 'next' : 'now')],
    };
  }
  return null;
}

// --- The next goal ----------------------------------------------------------

/** How many ships of ordinary skill it takes to have a system without losing any, going by what fights for it. */
export const shipsFor = (wardens: number, den: boolean): number => wardens + 1 + (den ? 2 : 0);

export interface Prize {
  system: StarSystem;
  ships: number;
  wardens: number;
}

/** The free systems to grow into: those a lane away from what a player holds and not far from home, the easiest first. */
export function prizes(store: GameStore, atlas: Atlas): Prize[] {
  const graph = atlas.graph();
  const near = new Set(heldBy(store).flatMap((system) => (graph.edges[graph.index.get(system) ?? -1] ?? []).map((edge) => graph.ids[edge.to]!)));
  const list: (Prize & { off: number })[] = [];
  for (const id of near) {
    const system = atlas.find(id);
    if (!system || !stillFree(store, id) || store.isWarlords(id) || store.warlordsFort(id) || store.reachOf(id) >= REACHES.length - 2) continue;
    const wardens = store.wardensAt(id);
    list.push({ system, wardens, ships: Math.max(1, shipsFor(wardens, store.raidersOf(id).den) + store.reachOf(id)), off: store.offHome(system) });
  }
  return list.sort((a, b) => a.ships - b.ships || a.off - b.off);
}

const MAKERS: Record<Resource, WorkKind> = { ore: 'mine', fuel: 'skimmer', food: 'farm' };

/** The one thing most worth doing next that has not been put aside, or null if there is nothing to suggest. */
export function nextGoal(store: GameStore, atlas: Atlas, aside: (id: string) => boolean = () => false): Pointer | null {
  for (const goal of goals(store, atlas)) if (!aside(goal.id)) return goal;
  return null;
}

/** The first thing to do of each kind there is, for somebody to choose between. */
export function waysOn(store: GameStore, atlas: Atlas, most = 3): Pointer[] {
  const found = new Map<Way, Pointer>();
  for (const goal of goals(store, atlas)) if (goal.id !== SAVE && !found.has(wayOf(goal.id))) found.set(wayOf(goal.id), goal);
  // Those that lead somewhere new come before one more thing to build.
  return (['explore', 'befriend', 'take', 'protect', 'build', 'fight'] as const).flatMap((way) => found.get(way) ?? []).slice(0, most);
}

/** What a pilot has to show for the first steps, with the figures as they are. */
export function storySoFar(store: GameStore): string {
  const held = heldBy(store).length;
  const ships = store.myShips.length;
  const sent = outworks(store).find(({ work }) => work.level > 0 && !work.hurt);
  const made = sent && WORK_YIELDS[sent.work.kind];
  return `You hold ${held === 1 ? 'one system' : `${held} systems`}, fly ${ships === 1 ? 'one ship' : `${ships} ships`}${made ? `, and a freighter brings ${made} home from ${store.nameOfSystem(sent.system)}` : ''}. Raiders go for what you build and what you ship: ships and batteries keep it safe.`;
}

/** Everything worth doing, the most pressing first. */
function* goals(store: GameStore, atlas: Atlas): Generator<Pointer, void> {
  const { me } = store;
  if (!me || !store.natives || me.pirate || me.capital === null || store.piracy.offer) return;
  const held = heldBy(store);
  const home = me.capital;
  const fleet = store.myFleetSize;
  const name = (id: string) => store.nameOfSystem(id);
  const enter = (system: string): Lead => ({ label: `Enter ${name(system)}`, kind: 'enter', system });
  const show = (system: string): Lead => ({ label: `Show ${name(system)}`, kind: 'show', system });

  if (fleet === 0) return yield { id: 'ship', title: 'Build a ship', text: `Without one you can take nothing. ${name(home)} can build a Cutter.`, lead: show(home), spot: { selector: '#pBuild', system: home } };

  // What there is too little of comes first: everything else waits for it.
  const low = RESOURCES.filter((resource) => me.short?.includes(resource) || runsLow(store.myStock[resource], store.myMaking[resource], store.pace));
  const free = prizes(store, atlas);
  const making = (resource: Resource) => held.some((system) => store.worksAt(system).some((work) => work.kind === MAKERS[resource]));
  const supplied = held.filter((system) => store.supplyOf(system) === 'supplied' && !store.enemiesAt(system));
  const afford = (kind: WorkKind, level: number) => shortOf(workPrice(kind, level), store.myCredits, store.myStock);
  /** The way to more of something: a place to make it, or a system that has it. One too well guarded for the fleet there is counts only if it is `urgent`. */
  const maker = (resource: Resource, why: string, urgent: boolean): Pointer | null => {
    const kind = MAKERS[resource];
    if (held.some((system) => store.worksAt(system).some((work) => work.kind === kind && work.doneAt !== null))) return null;
    for (const system of supplied) {
      const site = openWork(store, atlas, system, resource);
      if (!site || afford(kind, 1).length > 0) continue;
      return { id: `make|${resource}|${system}`, title: `Build a ${nameOf(kind)}`, text: `${why} There is room for one at ${name(system)}, ${site.name}.${site.known ? '' : ' A Cutter has to scan it first.'}`, lead: enter(system) };
    }
    const there = free.find(({ system, ships }) => (urgent || ships <= fleet) && resourcesAt(atlas.seed, system).includes(resource));
    return there ? { id: `seek|${resource}|${there.system.id}`, title: `Find ${resource}`, text: `${why} ${takeText(store, there, fleet)}`, lead: show(there.system.id) } : null;
  };
  for (const resource of low) {
    const pointer = maker(resource, me.short?.includes(resource) ? `You are out of ${resource}.` : `Your ${resource} runs out in ${about(lasts(store.myStock[resource], store.myMaking[resource])!)}.`, true);
    if (pointer) yield { ...pointer, weight: 'urgent' };
  }

  // Everything a pilot has hangs on one browser until they are saved. That is no part of the game, so it waits until nothing is going wrong.
  if (store.login === null && held.length >= 2 && low.length === 0) yield { id: SAVE, weight: 'optional', title: 'Save your pilot', text: 'Only this browser can open them. With a name and password you can play them on any device. Your credits at the top open the same thing later.', lead: { label: 'Save', kind: 'account' } };

  // Whatever waits for a Rigger goes on waiting while there is none to send.
  const waits = held.some((system) => store.worksAt(system).some((work) => work.doneAt !== null && !isRising(work) && store.crewOf(system, work).coming.length === 0));
  const riggers = store.myRiggers.length;
  if ((riggers === 0 || (waits && !store.freeRigger)) && riggers < rigLimit(held.length) && !store.myBuilds.some(({ fit }) => fit === 'rigger') && store.myCredits >= RIGGER_CREDITS && store.shipyardAt(home)) {
    yield { id: `rigger|${riggers}`, title: riggers === 0 ? 'Build a Rigger' : 'Build another Rigger', text: riggers === 0 ? 'It takes one to build anything on a world where nobody lives.' : 'Something waits to be built, and yours are all busy.', lead: show(home) };
  }

  const opening = openingSteps(store, atlas.seed, atlas.find(home)!).find(({ done }) => !done);
  if (opening && opening.text !== 'Take another system' && !store.worksAt(home).some((work) => work.doneAt !== null)) {
    const kind: WorkKind = opening.text.includes('farm') ? 'farm' : opening.text.includes('mine') ? 'mine' : 'city';
    const missing = afford(kind, kind === 'city' ? 2 : 1);
    const blind = kind !== 'city' && openWork(store, atlas, home, WORK_YIELDS[kind]!)?.known === false;
    if (missing.length === 0) yield { id: kind === 'city' ? 'home|city' : `make|${WORK_YIELDS[kind]}|${home}`, title: opening.text, text: `${kind === 'farm' ? 'Cities eat, and food pays for larger ones.' : kind === 'mine' ? 'Nearly everything larger takes ore.' : `It brings ${cityAt(2).workers} workers and room for more ships.`} There is a place for it ${opening.value}.${blind ? ' A Cutter has to scan it first.' : ''}`, lead: enter(home) };
  }

  for (const resource of RESOURCES) {
    if (making(resource)) continue;
    const pointer = maker(resource, `You make no ${resource}.`, false);
    if (pointer) yield pointer;
  }

  // A great city, and nothing begun with it.
  const great = supplied.find((system) => hasGreatCity(store.worksAt(system)) && !store.greats.has(system));
  if (great && !myGreat(store)) yield { id: `great|${great}`, title: 'Begin a great work', text: `${name(great)} is large enough for one: a gate, a lighthouse, or a yard for a flagship.`, lead: show(great) };

  // Something to stand there when nobody does, once there is more to lose than one can be at.
  const bare = supplied.filter((system) => system !== home && (store.defences.get(system) ?? 0) === 0 && !store.stationAt(system, 'fortress') && store.worksAt(system).some((work) => work.level > 0) && docked(store, system).length === 0);
  const price = fortifyCost(store.defenceLevelsOf(me.id));
  const guard: Pointer | null = bare.length > 0 && store.myCredits >= price ? { id: `guard|${bare[0]}`, title: `Defend ${name(bare[0]!)}`, text: `Nothing guards what you built there. A battery fires on raiders and on the Tide by itself, even while you are away. It costs ${price} credits.`, lead: show(bare[0]!), spot: { selector: '#pFortify', system: bare[0]! } } : null;
  if (guard && bare.length >= 2) yield guard;

  // Then more room: another system, when there are ships enough for it, or more ships.
  const [best] = free;
  if (best && best.ships <= store.myShips.length) yield { id: `take|${best.system.id}`, title: `Take ${best.system.name}`, text: takeText(store, best, store.myShips.length), lead: { ...show(best.system.id), send: true } as Lead, spot: { selector: '#pSend', system: best.system.id } };
  const room = store.fleetCapOf(me.id) - store.myFleetWorth;
  if (room > 0 && store.myCredits >= shipCost(fleet) && store.myBuilds.length === 0) yield { id: 'fleet', title: 'Build another ship', text: best && best.ships > fleet ? `With ${best.ships} you could take ${best.system.name}.` : 'A larger fleet can go further.', lead: show(home), spot: { selector: '#pBuild', system: home } };

  if (guard && bare.length < 2) yield guard;
  yield* further(store, atlas, held);

  // Larger cities bring workers, credits and ships.
  for (const system of supplied) {
    const works = store.worksAt(system);
    if (works.some((work) => work.doneAt !== null)) continue;
    const city = works.filter((work) => work.kind === 'city' && !work.hurt && work.body !== ORBIT).sort((a, b) => b.level - a.level)[0];
    if (city && city.level < mostLevels('city') && afford('city', city.level + 1).length === 0) yield { id: `city|${system}|${city.level}`, title: `Grow your city at ${name(system)}`, text: `You have what level ${city.level + 1} takes. It brings more workers, credits and room for ships.`, lead: enter(system) };
  }

  // With nothing to spend, there is something to earn.
  const field = supplied.find((system) => store.raidersOf(system).left > 0 || store.raidersOf(system).den);
  if (field && store.myCredits < shipCost(fleet)) {
    const { left, den } = store.raidersOf(field);
    yield { id: `hunt|${field}`, title: 'Earn some credits', text: `${left > 0 ? `${left === 1 ? 'A raider prowls' : `${left} raiders prowl`}` : 'Raiders have a den'} round ${name(field)}${left > 0 && den ? ', and they have a den there' : ''}. Each you destroy pays, and so do the wrecks out there.`, lead: enter(field) };
  }
}

/** What there is beyond an empire's own borders: signals out in the dark, and peoples who might be friends. */
function* further(store: GameStore, atlas: Atlas, held: readonly string[]): Generator<Pointer, void> {
  const now = store.now();
  const from = [...new Set(store.myShips.filter((ship) => !ship.journey && !ship.claim).map((ship) => ship.at))];
  // Somebody who asks for help will not ask for long.
  for (const { system, band, here, comesAt, until } of store.me?.pirate ? [] : store.pleas.values()) {
    const people = store.peopleAt(system);
    const way = Math.min(Infinity, ...from.map((at) => (at === system ? 0 : trip(atlas, at, system) ?? Infinity)));
    if (!people || people.stance === 'enemy' || now + way * store.myPace * 1.2 > until) continue;
    const when = here ? 'are there now' : `get there in ${formatCountdown(Math.max(0, comesAt - now))}`;
    yield { id: `plea|${system}`, title: `Help the ${people.craft} of ${store.nameOfSystem(system)}`, text: `Raiders ${when}: ${fleetText(band)}. Drive them off and its people trust you more.`, lead: { label: `Show ${store.nameOfSystem(system)}`, kind: 'show', system, send: docked(store, system).length === 0 } };
    break;
  }
  const heart = store.season?.heart?.signal;
  const signals = [...store.signals.values()].filter(({ id }) => id !== heart).sort((a, b) => store.offHome(a) - store.offHome(b));
  for (const signal of signals) {
    const base = atlas.find(signal.base);
    if (!base || from.length === 0) break;
    const out = hopHours('open', Math.hypot(base.gx - signal.gx, base.gy - signal.gy)) * MS_PER_TRAVEL_HOUR;
    const way = Math.min(...from.map((at) => (at === signal.base ? 0 : trip(atlas, at, signal.base) ?? Infinity)));
    // Only one that can still be there when ships are, with a while to look round.
    if ((way + out) * store.myPace * 1.5 > signal.until - now) continue;
    yield { id: `signal|${signal.id}`, title: `Look into the signal near ${base.name}`, text: `It fades in ${formatCountdown(signal.until - now)}. Nobody knows what is there until somebody goes: a wreck, a sealed vault, or a trap.`, lead: { label: 'Show the signal', kind: 'signal', id: signal.id } };
    break;
  }
  const graph = atlas.graph();
  const near = [...new Set(held.flatMap((system) => (graph.edges[graph.index.get(system) ?? -1] ?? []).map((edge) => graph.ids[edge.to]!)))];
  const friends = near.filter((id) => stillFree(store, id) && !store.isWarlords(id)).map((id) => ({ id, people: store.peopleAt(id) })).filter(({ people }) => people?.stance === 'neutral').sort((a, b) => b.people!.trust - a.people!.trust || store.reachOf(a.id) - store.reachOf(b.id));
  const [first] = friends;
  if (first && store.myCredits >= GIFT_COST) {
    const gifts = Math.ceil((ALLY_TRUST - first.people!.trust) / GIFT_TRUST);
    yield { id: `people|${first.id}`, title: `Befriend the people of ${store.nameOfSystem(first.id)}`, text: `They trust those who destroy raiders near them, or who bring gifts: about ${gifts} of ${GIFT_COST} credits would do. ${CRAFT_GIFT[first.people!.craft]}`, lead: { label: `Show ${store.nameOfSystem(first.id)}`, kind: 'show', system: first.id, send: docked(store, first.id).length === 0 } };
  }
}

/** What a system is worth taking for, and what it takes. */
function takeText(store: GameStore, { system, wardens, ships }: Prize, fleet: number): string {
  const { left, den } = store.raidersOf(system.id);
  const foes = [...(wardens > 0 ? [`${wardens} ${wardens === 1 ? 'warden' : 'wardens'}`] : []), ...(wardens === 0 && left > 0 ? [`${left} ${left === 1 ? 'raider' : 'raiders'}`] : []), ...(den ? ['a raider den'] : [])];
  const people = store.peopleAt(system.id);
  const neutral = people?.stance === 'neutral' ? ' Its people are neutral, so you could win them over instead.' : '';
  if (foes.length === 0) return `${system.name} is next to you, and nothing guards it.`;
  return `${system.name} is next to you, with ${inWords(foes)}. ${ships <= fleet ? `Your ${fleet} ships should do.` : `Take ${ships} ships.`}${neutral}`;
}
