import {
  DRIVEN_HUNGER,
  DRIVEN_YIELD,
  ORBIT,
  MOST_CREW,
  crewSpeed,
  depotId,
  isRising,
  peopleBusy,
  peopleSpeed,
  rigPost,
  siteShare,
  workPost,
  worldPost,
  type Rigger,
  hasGreatCity,
  isKnown,
  isRich,
  unscanned,
  RICH_YIELD,
  inWords,
  STATION_KINDS,
  PART_KINDS,
  PART_FIT,
  PART_SOURCE,
  isKin,
  isPart,
  oneOf,
  partRoom,
  partsTaken,
  priceAt,
  isStation,
  mostLevels,
  RESOURCES,
  paceWhen,
  usesOf,
  WORK_INFO,
  WORK_YIELDS,
  YIELD,
  canSettle,
  cityAt,
  hasSettlers,
  inAction,
  paced,
  priceText,
  roomAt,
  roomTaken,
  takesRoom,
  hasPort,
  shortOf,
  stockWords,
  totalOf,
  systemDetail,
  workKindsAt,
  workMs,
  BUILDER_TIME,
  SPARE,
  fortifyCost,
  nextForRole,
  repairCost,
  wantsBattery,
  type Role,
  workPrice,
  workersOf,
  workersUsed,
  type Resource,
  type StarSystem,
  type Stock,
  type Work,
  type WorkKind,
} from '@galaxy/shared';
import { about, lasts, shortNote, usesNote } from './dangers.ts';
import { formatCountdown, formatRate } from './format.ts';
import { myGreat } from './greatworks.ts';
import type { GameStore } from './store.ts';

// What can be built on the worlds of a system, and what has been, in words:
// for the card of a world and for the goals. The server has the last say.

/** What a button says, whether it can be pressed, and why not. Null hides it. */
export interface Offer {
  label: string;
  enabled: boolean;
  why: string;
}

/** One line of a world's card: something that is, or could be, built there. */
export interface WorkRow {
  kind: WorkKind;
  /** The world it is on, or ORBIT. */
  body: number;
  name: string;
  /** Its level, or null if it is not there. */
  level: number | null;
  /** What it does, or would. */
  text: string;
  /** What building the next level of it would come to, for everything this player has. Empty where there is no telling, or nothing to tell. */
  effect: string;
  /** Whether something would run out before long because of it. */
  drains: boolean;
  /** What is happening to it, or what the next level costs. */
  note: string;
  tone: 'plain' | 'busy' | 'hurt';
  offer: Offer | null;
  /** What pressing it does: orders this built, or sends another Rigger to it. */
  deed: 'raise' | 'rig';
  /** Whether this player could clear it away. */
  mine: boolean;
}

const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** How long until a Rigger is where it is going, in words. */
const arrival = (store: GameStore, { journey }: Rigger): string => formatCountdown(Math.max(0, journey!.stops.at(-1)!.at - store.now()));

/** How long something being built still takes, in words, with `lead` before a time, or what it waits for. */
export function workTime(store: GameStore, system: string, work: Work, lead = ''): string {
  if (isRising(work)) return `${lead}${formatCountdown(Math.max(0, work.doneAt! - store.now()))}`;
  return store.crewOf(system, work).coming.length > 0 ? 'Rigger on its way' : 'waiting for a Rigger';
}

/** Everything being built in a system, for the scene: where it goes up, how far on it is, and who is at it. A place on a world is on the side its Riggers are. */
export interface Rising {
  id: string;
  body: number;
  kind: WorkKind;
  /** Where it is, or the middle of the world it is on, in the field. */
  x: number;
  y: number;
  /** Which way Riggers are from there. */
  angle: number;
  share: number;
  going: boolean;
  /** The Riggers at work on it. */
  crew: string[];
}

export function risingAt(store: GameStore, seed: number, system: StarSystem): Rising[] {
  const works = store.worksAt(system.id).filter((work) => work.doneAt !== null);
  if (works.length === 0) return [];
  const detail = systemDetail(seed, system);
  return works.map((work) => {
    const { body, kind } = work;
    const post = rigPost(seed, system, detail, work, 0);
    // In the belt there is no world, so it goes up a little way from whoever builds it.
    const at = body === ORBIT ? workPost(seed, system, work) : detail.bodies[body] ? worldPost(detail, body) : { x: post.x + Math.cos(post.facing) * 5, y: post.y + Math.sin(post.facing) * 5 };
    return { id: depotId(work), body, kind, ...at, angle: Math.atan2(post.y - at.y, post.x - at.x), share: siteShare(work, store.now()), going: isRising(work), crew: store.crewOf(system.id, work).here.map(({ id }) => id) };
  });
}

/** What a level of something gives, with every worker it needs. */
function gives(kind: WorkKind, level: number, pace: number, driven = 1): string {
  const resource = WORK_YIELDS[kind];
  if (resource) return `${formatRate((level * YIELD * driven) / pace)} ${resource}`;
  const { pays, workers, wardens } = cityAt(level);
  return `${workers} workers, ${formatRate(pays / pace)} credits, ${level} more ${level === 1 ? 'ship' : 'ships'}${wardens > 0 ? `, ${wardens} ${wardens === 1 ? 'warden' : 'wardens'}` : ''}`;
}

/** How many workers are free in a system. */
const idleAt = (store: GameStore, system: string): number => workersOf(store.populationAt(system), store.worksAt(system)) - workersUsed(store.worksAt(system));

/** What a player would make and use of everything a second, all told, with the next level of something built. */
export function totalsWith(store: GameStore, kind: WorkKind, level: number, system = '', lode = 1): { credits: number } & Stock {
  const driven = store.runs(system, 'taskmaster');
  const now = { credits: store.me?.income ?? 0, ...store.myMaking };
  const [uses, before] = [usesOf(kind, level), usesOf(kind, level - 1)];
  for (const what of ['credits', ...RESOURCES] as const) now[what] -= (((uses[what] ?? 0) - (before[what] ?? 0)) * (driven && kind === 'city' ? DRIVEN_HUNGER : 1)) / 60 / store.pace;
  const made = WORK_YIELDS[kind];
  if (made) now[made] += (YIELD * paceWhen(store.me?.short ?? [], kind) * (driven ? DRIVEN_YIELD : 1) * lode) / store.pace;
  if (kind === 'city') now.credits += (cityAt(level).pays - (level > 1 ? cityAt(level - 1).pays : 0)) / store.pace;
  return now;
}

/** What building something would come to, in words: who works there, how what it makes gets home, and what the player would then have coming in or going out of all it touches. */
export function effectText(store: GameStore, system: string, kind: WorkKind, level: number, lode = 1): { text: string; drains: boolean } {
  if (!store.me) return { text: '', drains: false };
  const made = WORK_YIELDS[kind];
  const idle = idleAt(store, system);
  const parts: string[] = [];
  if (made) {
    if (idle > 0) parts.push(`Takes 1 of ${idle} free ${idle === 1 ? 'worker' : 'workers'}.`);
    if (store.me.capital !== system) parts.push('A freighter carries it home.');
  }
  const then = totalsWith(store, kind, level, system, lode);
  const now = { credits: store.me.income, ...store.myMaking };
  const touched = (['credits', ...RESOURCES] as const).filter((what) => Math.abs(then[what] - now[what]) > 1e-9);
  if (touched.length > 0) parts.push(`Total after: ${touched.map((what) => `${what} ${formatRate(then[what])}`).join(', ')}.`);
  // Only what this brings nearer: what is running out anyway has an alert of its own.
  const dry = RESOURCES.filter((what) => then[what] < now[what] - 1e-9).map((what) => ({ what, ms: lasts(store.myStock[what], then[what]) })).filter((one): one is { what: Resource; ms: number } => one.ms !== null && one.ms < paced(WARN_MS, store.pace)).sort((a, b) => a.ms - b.ms)[0];
  if (dry) parts.push(`${capital(dry.what)} would run out in ${about(dry.ms)}.`);
  return { text: parts.join(' '), drains: dry !== undefined };
}
/** Running out of something later than this is not worth a warning. */
const WARN_MS = 60 * 60_000;

/** What there is and could be on one world, or in the belt. */
export function workRows(store: GameStore, seed: number, system: StarSystem, index: number): WorkRow[] {
  if (!store.natives) return [];
  const detail = systemDetail(seed, system);
  const works = store.worksAt(system.id);
  const here = works.filter((work) => work.body === index);
  const mine = store.you !== null && store.holdings.get(system.id) === store.you;
  const body = detail.bodies[index];
  const full = roomTaken(works, index) >= roomAt(detail, index, works);
  const goods = store.goodsAt(system.id);
  // A capital has a shipyard of its own already.
  const hasYard = store.players.get(store.holdings.get(system.id) ?? '')?.capital === system.id;
  const idle = idleAt(store, system.id);
  const lode = body && isRich(seed, system, index) ? RICH_YIELD : 1;
  const driven = (store.runs(system.id, 'taskmaster') ? DRIVEN_YIELD : 1) * lode;
  const known = isKnown(detail, index, store.scans.get(system.id)?.bodies);
  const ruler = store.rulerAt(system.id);
  const rows: WorkRow[] = [];
  for (const kind of workKindsAt(seed, system, index)) {
    const work = here.find((other) => other.kind === kind);
    if (!work && (!mine || (full && takesRoom({ kind })) || (kind === 'shipyard' && (hasYard || !hasPort(detail, works))))) continue;
    // What can be added to a shipyard is offered while it has room for it.
    if (!work && isPart(kind) && (!store.shipyardAt(system.id) || partsTaken(works) >= partRoom(detail, works))) continue;
    const { name, text } = WORK_INFO[kind];
    const level = work?.level ?? 0;
    const row: WorkRow = { kind, body: index, name, level: work ? level : null, text: `${level > 0 && !isStation(kind) ? `${gives(kind, level, store.pace, driven)}.` : `${text}${work || (WORK_YIELDS[kind] === null && kind !== 'city') ? '' : ` ${kind === 'city' ? 'Gives' : 'Makes'} ${gives(kind, 1, store.pace, driven)}.`}`} ${usesNote(kind, level, store.pace)}`.trim(), effect: '', drains: false, note: '', tone: 'plain', offer: null, deed: 'raise', mine: mine && work !== undefined };
    rows.push(row);
    if (work?.hurt) {
      row.tone = 'hurt';
      row.note = work.mendsAt === null ? 'Out of action.' : `Out of action, mends in ${formatCountdown(Math.max(0, work.mendsAt - store.now()))}${store.enemiesAt(system.id) && mine ? ', once the enemies are gone' : ''}.`;
      continue;
    }
    if (work?.doneAt != null) {
      row.tone = 'busy';
      const crew = store.crewOf(system.id, work);
      const { here, coming } = crew;
      const by = work.site?.by === 'riggers' ? ` by ${here.length === 1 ? 'a Rigger' : `${here.length} Riggers`}` : '';
      const doing = level === 0 ? 'Being built' : `Growing to level ${level + 1}`;
      if (isRising(work)) row.note = `${doing}${by}, done in ${formatCountdown(Math.max(0, work.doneAt - store.now()))}.${coming.length > 0 ? ` Another is on its way, there in ${arrival(store, coming[0]!)}.` : ''}`;
      else if (coming.length > 0) row.note = `A Rigger is on its way, there in ${arrival(store, coming[0]!)}.`;
      else row.note = !mine ? 'Waiting for a Rigger.' : store.myRiggers.length === 0 ? 'Waiting for a Rigger, and you have none. Build one at a shipyard.' : 'Waiting for a Rigger. Yours are all busy.';
      if (mine && work.site?.by === 'riggers' && here.length + coming.length > 0 && here.length + coming.length < MOST_CREW) {
        const free = store.freeRiggers;
        if (free > 0) row.note += ` You have ${free} more free.`;
        row.offer = { label: 'Add a Rigger', enabled: free > 0 && store.link === 'online', why: free > 0 ? '' : 'You have none free. Build one at a shipyard.' };
        row.deed = 'rig';
      }
      continue;
    }
    if (!mine) continue;
    const slow = level > 0 ? shortNote(store.me?.short ?? [], kind, isStation(kind)) : '';
    if (slow) row.tone = 'hurt';
    if (level >= mostLevels(kind)) {
      row.note = slow || (isStation(kind) ? 'Working.' : 'As large as it can be.');
      continue;
    }
    const effect = effectText(store, system.id, kind, level + 1, lode);
    row.effect = effect.text;
    row.drains = effect.drains;
    const price = priceAt(kind, level + 1, goods);
    const speed = peopleSpeed(detail, works, index, kind);
    const ridden = speed === null && store.myRiggers.length === 0 && !store.myBuilds.some((build) => build.fit === 'rigger');
    const cheap = !isPart(kind) ? '' : isKin(goods, PART_FIT[kind]) ? ' Half price, from what your systems live by.' : ` Half price with ${PART_SOURCE[kind]} on your supply line.`;
    row.note = `${slow}${slow && ' '}${level > 0 ? `Level ${level + 1} gives ${gives(kind, level + 1, store.pace, driven)}. ` : ''}${capital(priceText(price))}. Takes ${formatCountdown((paced(workMs(level + 1, kind), store.myPace) * (store.runs(system.id, 'builder') ? BUILDER_TIME : 1)) / (speed ?? crewSpeed(1)))}${speed === null ? ' with one Rigger, less with more' : ''}.${cheap}`;
    const missing = shortOf(price, store.myCredits, store.myStock);
    const settling = !work && kind === 'city' && !body!.main;
    const why = !work && !known ? 'Scan this world first.'
      : settling && !hasSettlers(system, works) ? 'Too few people live here to settle another world. It takes millions, or a city of level 2.'
      : store.supplyOf(system.id) === 'dark' ? 'This system has gone dark. Link it to your capital first.'
      : kind === 'city' && ruler?.strength === 'pressganger' ? `No city grows here while ${ruler.name} takes its people for crews.`
      : store.enemiesAt(system.id) ? 'Nothing can be built while there are enemies here.'
      : store.tide?.strikes.some((strike) => strike.system === system.id && strike.outcome === null && store.tideNow() >= strike.landsAt) ? 'Nothing can be built while the Tide is attacking.'
      : speed !== null && peopleBusy(detail, works, index, kind) ? 'The people here are building something already.'
      : ridden ? 'It takes a Rigger to build here. Build one at a shipyard.'
      : WORK_YIELDS[kind] !== null && idle < 1 ? 'There are no workers to spare here. A larger city brings more.'
      : missing.length > 0 ? `You still need ${inWords(missing)}.`
      : '';
    row.offer = { label: level === 0 ? 'Build' : 'Upgrade', enabled: why === '' && store.link === 'online', why };
  }
  return rows;
}

/** How much more there is room and hands for on a world, in words. Empty where nothing can ever be built. */
export function roomText(store: GameStore, seed: number, system: StarSystem, index: number): string {
  if (!store.natives || workKindsAt(seed, system, index).length === 0) return '';
  const works = store.worksAt(system.id);
  const room = roomAt(systemDetail(seed, system), index, works);
  if (store.holdings.get(system.id) !== store.you || store.you === null) return '';
  if (index === ORBIT) return room === 0 ? 'A city here makes room for a station: one for each level of the largest.' : `Room for ${room} ${room === 1 ? 'station' : 'stations'}: one for each level of the largest city here.`;
  const workers = workersOf(store.populationAt(system.id), works);
  const used = workersUsed(works);
  // Only while a city is out of action can there be fewer than are needed.
  return `Room for ${room} here. ${used > workers ? `This system needs ${used} workers and has ${workers}, so everything goes slower.` : `${used} of ${workers} workers in this system are busy.`}`;
}

/** What there is to do, where worlds are left to scan. */
export const SCAN_GOAL = 'Scan its worlds';

/** The way to have a Cutter go round every world of a system that nothing can be built on before it is scanned, as one button. Null where there is none left, or no Cutter to do it. */
export function scanStep(store: GameStore, seed: number, system: StarSystem): { label: string; enabled: boolean } | null {
  if (!store.natives || store.you === null) return null;
  const scans = store.scans.get(system.id);
  const left = unscanned(systemDetail(seed, system), scans?.bodies).length;
  if (left === 0 || !store.myShips.some((ship) => store.isAt(ship, system.id) && ship.fit === 'cutter')) return null;
  if (scans?.scanning?.on) return { label: `Scanning, ${left} left`, enabled: false };
  return { label: left === 1 ? 'Scan 1 world' : `Scan ${left} worlds`, enabled: store.link === 'online' };
}

/** The way to ships from a system that cannot build any yet, as one button: what it says, and what pressing it does. */
export interface YardStep {
  label: string;
  enabled: boolean;
  /** Why it cannot be pressed, or what it is for. */
  why: string;
  /** Where to go, if it takes something else first. Otherwise it orders the shipyard. */
  visit: number | null;
}

/** What it takes to have a shipyard in a system this player holds, one step at a time. Null where there is one that works, or nothing to be done. */
export function yardStep(store: GameStore, seed: number, system: StarSystem): YardStep | null {
  if (!store.natives || store.you === null || store.holdings.get(system.id) !== store.you || store.me?.capital === system.id || store.shipyardAt(system.id)) return null;
  const detail = systemDetail(seed, system);
  const works = store.worksAt(system.id);
  const wait = (label: string, why = ''): YardStep => ({ label, enabled: false, why, visit: null });
  const yard = works.find((work) => work.kind === 'shipyard');
  if (yard?.doneAt != null) return wait(`Shipyard ${workTime(store, system.id, yard, 'ready in ')}`);
  if (yard?.hurt) return wait('Shipyard out of action', yard.mendsAt === null ? '' : `It mends in ${formatCountdown(Math.max(0, yard.mendsAt - store.now()))}.`);
  if (yard) return wait('Shipyard not working', store.supplyOf(system.id) === 'dark' ? 'This system has gone dark. Link it to your capital first.' : 'It has no fuel.');
  if (hasPort(detail, works)) {
    const { offer } = workRows(store, seed, system, ORBIT).find(({ kind }) => kind === 'shipyard')!;
    return { label: `Build shipyard · ${priceText(priceAt('shipyard', 1, store.goodsAt(system.id)))}`, enabled: offer?.enabled ?? false, why: offer?.why ?? '', visit: null };
  }
  const main = detail.bodies.findIndex((body) => body.main);
  const city = works.find((work) => work.kind === 'city' && work.body === main);
  if (city) return isRising(city) ? wait(`City ${workTime(store, system.id, city, 'ready in ')}`, 'Then you can build a shipyard.') : wait('City ordered', `${capital(workTime(store, system.id, city))}. Then you can build a shipyard.`);
  return { label: 'Build a city first', enabled: true, why: 'A shipyard is fixed to a spaceport, which comes with a city.', visit: main };
}

/** What a shipyard has room to have added to it, in words. Empty for whoever cannot build there. */
export function yardText(store: GameStore, seed: number, system: StarSystem): string {
  if (!store.natives || store.you === null || store.holdings.get(system.id) !== store.you || !store.shipyardAt(system.id)) return '';
  const works = store.worksAt(system.id);
  const taken = partsTaken(works);
  const room = partRoom(systemDetail(seed, system), works);
  if (taken < room) return `Room to add ${room - taken === 1 ? 'one' : 'two'}, each for a new kind of ship.`;
  return room >= PART_KINDS.length - 1 ? '' : `At level ${room + 2} of the city on the main world you can add ${room === 0 ? 'an armory, a foundry or a repair works, each for a new kind of ship' : 'another'}.`;
}

/** The stations of a system in a few words, or just how many where there are more than `most`. */
export function orbitNote(works: readonly Work[], most = Infinity): string {
  const stations = works.filter((work) => work.body === ORBIT && !isPart(work.kind));
  if (stations.length > most) return `${stations.length} stations`;
  return stations.map((work) => `${WORK_INFO[work.kind].name.toLowerCase()}${work.hurt ? ' down' : work.level === 0 ? '…' : ''}`).join(', ');
}

/** What is on a world in a few words, for the list of them: "city 2, farm 1". */
export function worksNote(works: readonly Work[], index: number): string {
  return works.filter((work) => work.body === index).map((work) => `${work.kind}${work.hurt ? ' down' : work.level === 0 ? '…' : ` ${work.level}`}`).join(', ');
}

/** What comes in and what there is of each resource, in words. */
export function stockText(store: GameStore): string {
  const { me } = store;
  if (!me || !store.natives) return '';
  const stock = store.myStock;
  const making = store.myMaking;
  const { waiting, aboard } = store.myFreight;
  const onWay = totalOf(aboard) >= 1 ? ` Your freighters are carrying ${stockWords(aboard)}.` : '';
  const left = stockWords(waiting) !== 'nothing' ? ` Waiting for them: ${stockWords(waiting)}.` : '';
  return `In store: ${RESOURCES.map((resource) => `${Math.floor(stock[resource])} ${resource} (${formatRate(making[resource])})`).join(', ')}.${onWay}${left}`;
}

/** What a system with a role is about to do by itself, or waiting for, in words. */
export function planOf(store: GameStore, seed: number, system: StarSystem, role: Role): string {
  if (store.supplyOf(system.id) === 'dark') return 'Waiting for its link to your capital.';
  if (store.enemiesAt(system.id)) return 'Waiting for the enemies here to leave.';
  const works = store.worksAt(system.id);
  const goods = store.goodsAt(system.id);
  const when = (what: string, price: Partial<Stock> & { credits: number }) => {
    const need = { credits: price.credits + SPARE.credits } as Partial<Stock> & { credits: number };
    for (const resource of RESOURCES) if (price[resource]) need[resource] = price[resource]! + SPARE[resource];
    return shortOf(need, store.myCredits, store.myStock).length === 0 ? `Next: ${what}.` : `Next: ${what}, once you have ${priceText(need)}.`;
  };
  if (role === 'watch') {
    const hulls = store.batteryHulls.get(system.id);
    if (hulls && repairCost(hulls, goods) > 0) return when('repairs', { credits: repairCost(hulls, goods) });
    return wantsBattery(store.defences.get(system.id) ?? 0) ? when('a battery', { credits: fortifyCost(store.defenceLevelsOf(store.you!), goods) }) : 'It has all the batteries it can.';
  }
  const busy = works.find((work) => work.doneAt !== null);
  if (busy) return `Building ${oneOf(busy.kind)}, ${workTime(store, system.id, busy, 'done in ')}.`;
  const next = nextForRole(seed, system, store.populationAt(system.id), works, role, store.scans.get(system.id)?.bodies);
  if (!next) return unscanned(systemDetail(seed, system), store.scans.get(system.id)?.bodies).length > 0 ? 'Waiting for a Cutter to scan its worlds.' : 'It has built all it can.';
  return when(next.level === 1 ? oneOf(next.kind) : `level ${next.level} of its ${WORK_INFO[next.kind].name.toLowerCase()}`, workPrice(next.kind, next.level));
}

/** What a player needs besides credits for something, that they do not have. */
export const lacking = (store: GameStore, price: Partial<Stock>): string[] => (store.natives ? shortOf(price, 0, store.myStock) : []);

export interface Step {
  text: string;
  value: string;
  done: boolean;
}

/** The first things to do with a capital, until they have all been done once. */
export function openingSteps(store: GameStore, seed: number, system: StarSystem): Step[] {
  if (!store.natives || store.you === null || store.me?.capital !== system.id) return [];
  const detail = systemDetail(seed, system);
  const own = [...store.works.values()].filter((works) => store.holdings.get(works.system) === store.you).flatMap(({ works }) => works);
  const here = store.worksAt(system.id);
  const scanned = store.scans.get(system.id)?.bodies;
  const left = (work: Work | undefined) => (work?.doneAt != null ? workTime(store, system.id, work) : '');
  const step = (kind: WorkKind, text: string): Step[] => {
    // Somewhere with room for it: a world with nothing on it yet for choice.
    const spots = [...detail.bodies, null].flatMap((_, i) => (workKindsAt(seed, system, i).includes(kind) && roomTaken(here, i) < roomAt(detail, i) ? [i] : [])).sort((a, b) => Number(isKnown(detail, b, scanned)) - Number(isKnown(detail, a, scanned)) || a - b);
    const spot = spots.find((i) => !here.some((work) => work.body === i) && !detail.bodies[i]?.main) ?? spots[0];
    const done = own.some((work) => work.kind === kind && work.level > 0);
    if (!done && spot === undefined && !here.some((work) => work.kind === kind)) return [];
    const at = spot === undefined ? '' : detail.bodies[spot] ? `on ${detail.bodies[spot]!.name}` : 'in the belt';
    return [{ text, value: left(here.find((work) => work.kind === kind && work.level === 0)) || at, done }];
  };
  const main = detail.bodies.findIndex((body) => body.main);
  const city = here.find((work) => work.kind === 'city' && work.body === main);
  const steps = [
    ...step('farm', 'Build a farm'),
    ...step('mine', 'Build a mine'),
    { text: 'Grow your city to level 2', value: left(city) || `on ${detail.bodies[main]!.name}`, done: own.some((work) => work.kind === 'city' && work.level >= 2) },
    { text: 'Take another system', value: 'from the galaxy map', done: store.systemsOf(store.you) >= 2 },
  ];
  return steps.every(({ done }) => done) ? [] : steps;
}

/** What else could be done with the worlds of a system this player holds, in the words of the goals. */
export function spareGoals(store: GameStore, seed: number, system: StarSystem): { text: string; value: string }[] {
  if (!store.natives || store.holdings.get(system.id) !== store.you || store.you === null) return [];
  const detail = systemDetail(seed, system);
  const works = store.worksAt(system.id);
  const goals: { text: string; value: string }[] = [];
  const hurt = works.filter((work) => work.hurt).length;
  if (hurt > 0) goals.push({ text: 'Wait for the damage to mend', value: `${hurt} out of action` });
  const scanned = store.scans.get(system.id)?.bodies;
  const unseen = unscanned(detail, scanned).length;
  if (unseen > 0) goals.push({ text: SCAN_GOAL, value: store.myShips.some((ship) => store.isAt(ship, system.id) && ship.fit === 'cutter') ? `${unseen} left` : 'takes a Cutter' });
  const room = (i: number) => isKnown(detail, i, scanned) && roomTaken(works, i) < roomAt(detail, i);
  const idle = workersOf(store.populationAt(system.id), works) - workersUsed(works);
  const open = [...detail.bodies, null].some((_, i) => room(i) && workKindsAt(seed, system, i).some((kind) => kind !== 'city' && !works.some((work) => work.body === i && work.kind === kind)));
  const larger = works.some((work) => work.kind !== 'city' && inAction(work) && work.level < mostLevels(work.kind));
  if (idle > 0 && (open || larger) && !works.some((work) => work.doneAt !== null)) goals.push({ text: 'Build on its worlds', value: `${idle} ${idle === 1 ? 'worker' : 'workers'} free` });
  if (hasSettlers(system, works) && detail.bodies.some((_, i) => canSettle(seed, system, i) && room(i) && !works.some((work) => work.body === i && work.kind === 'city'))) goals.push({ text: 'Settle one of its other worlds', value: 'people could live there' });
  // Orbit is for systems that have grown: a first city is no reason to say so yet.
  const orbit = roomAt(detail, ORBIT, works);
  const stations = roomTaken(works, ORBIT);
  if (orbit >= 2 && stations < Math.min(orbit, STATION_KINDS.length - 1)) goals.push({ text: 'Build a station in orbit', value: `room for ${orbit - stations}` });
  const parts = store.shipyardAt(system.id) ? partRoom(detail, works) - partsTaken(works) : 0;
  if (hasPort(detail, works) && yardStep(store, seed, system)?.enabled) goals.push({ text: 'Build a shipyard', value: 'to build ships here' });
  if (parts > 0) goals.push({ text: 'Add to the shipyard', value: 'for new kinds of ship' });
  if (hasGreatCity(works) && !store.greats.has(system.id) && !myGreat(store)) goals.push({ text: 'Begin a great work', value: 'from the galaxy map' });
  return goals;
}
