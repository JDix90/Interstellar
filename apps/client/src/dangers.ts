import { HUSH_WORDS, RESISTANCE_FROM, unrestWord, RESOURCES, fleetText, bandOf, FREE_SHIPS, NEEDS, REACHES, SHIP_USES, SHORT_MEANS, friendsOf, inWords, paced, priceText, readDepot, runningCost, usesOf, usesText, WORK_INFO, type Costs, type Player, type Raid, type Resource, type RouteGraph, type WorkKind } from '@galaxy/shared';
import { formatCountdown, formatRate, formatSpan } from './format.ts';
import type { GameStore } from './store.ts';

// What a player has to reckon with, in words: how far from home a place is,
// who would come to its help, patrols, raiders after what is built, and what
// everything uses up.

/** What each reach means for whoever goes there, worst first said. Nothing for home. */
const REACH_NOTE = ['', 'foes a little tougher', 'tough foes and patrols', 'the toughest foes, many patrols'];

/** How far from home a place is and what that means, or null at home. */
export function reachNote(store: GameStore, place: string): { name: string; text: string; far: boolean } | null {
  const reach = store.reachOf(place);
  if (reach === 0) return null;
  const { name } = REACHES[reach]!;
  return { name, text: `${name}: ${REACH_NOTE[reach]!}`, far: reach > 1 };
}

/** The neighbours whose peoples would send help if this one were attacked, by name. */
export function friendsNote(store: GameStore, graph: RouteGraph, system: string): string | null {
  const names = friendsOf(graph, system).filter((friend) => (store.peopleAt(friend)?.stance ?? 'ally') !== 'ally').map((friend) => store.nameOfSystem(friend));
  return names.length === 0 ? null : `${inWords(names)} would send help`;
}

const nameOfTarget = (target: string): string => {
  const depot = readDepot(target);
  return depot ? WORK_INFO[depot.kind].name.toLowerCase() : 'works';
};

/** How the people of a system this player holds feel about it, in a few words, or null if there is nothing to say. */
export function feeling(store: GameStore, system: string): { text: string; tone: 'danger' | 'warn' } | null {
  const unrest = store.unrest.get(system);
  if (!unrest || unrest.worlds) return null;
  if (unrest.hushed !== undefined) return { text: `held down by their governor: ${HUSH_WORDS[unrest.hushed]!.toLowerCase()}`, tone: 'warn' };
  const word = unrestWord(unrest.level).toLowerCase();
  if (unrest.risesAt !== null) return { text: `rises against you in ${formatCountdown(Math.max(0, unrest.risesAt - store.now()))}`, tone: 'danger' };
  if (store.rulerAt(system)) return { text: `${word}: they hate their governor`, tone: unrest.level >= RESISTANCE_FROM / 2 ? 'danger' : 'warn' };
  return { text: unrest.eases ? `${word}, but calming down` : `${word}: build here to win its people over`, tone: 'warn' };
}

/** Raiders on their way to something this player has built, or breaking into it, or ships come to help its people against them. */
export function sackText(store: GameStore, raid: Raid): { title: string; text: string } {
  const what = nameOfTarget(raid.target);
  const now = store.now();
  const place = store.nameOfSystem(raid.system);
  if (raid.rebels) {
    const ships = `${raid.left} ${raid.left === 1 ? 'ship' : 'ships'}`;
    const ruler = store.rulerAt(raid.system);
    const way = ruler ? (ruler.owner === store.you ? `Dismiss ${ruler.name} before then and they turn back.` : '') : 'Beat them, or the system breaks away.';
    if (!raid.here) return { title: `A resistance has formed at ${place}`, text: `${ships} from ${store.nameOfSystem(raid.from)} ${raid.left === 1 ? 'comes' : 'come'} to help it in ${formatCountdown(Math.max(0, raid.comesAt - now))}. ${way}`.trim() };
    return { title: `They are fighting to free ${place}`, text: `${ships} ${raid.left === 1 ? 'fires' : 'fire'} on the city. If it falls, the system breaks away.` };
  }
  if (!raid.here) return { title: `Raiders are coming for your ${what}`, text: `${fleetText(bandOf(raid))} ${raid.left === 1 ? 'reaches' : 'reach'} ${place} in ${formatCountdown(Math.max(0, raid.comesAt - now))}. Ships and batteries there fight them off.` };
  return { title: `Raiders are breaking into your ${what}`, text: `${fleetText(bandOf(raid))} at ${place}. ${raid.until - now > 1500 ? `They are done in ${formatCountdown(raid.until - now)} unless something stops them.` : 'Destroy them to save it.'}` };
}

/** A patrol that has stopped this player's ships, in words, and what can be done about it. */
export function patrolText(store: GameStore): { title: string; text: string; toll: string; payable: boolean } | null {
  const patrol = store.me?.patrol;
  if (!patrol) return null;
  const place = store.nameOfSystem(patrol.system);
  const ships = `${patrol.left} ${patrol.left === 1 ? 'ship' : 'ships'}`;
  if (patrol.fighting) return { title: 'You are fighting a patrol', text: `At ${place}. It has ${ships} left.`, toll: '', payable: false };
  return { title: 'A patrol has stopped your ships', text: `At ${place}, with ${ships}. It turns yours back in ${formatCountdown(Math.max(0, patrol.until - store.now()))} unless you choose.`, toll: `Pay ${patrol.toll} credits`, payable: store.myCredits >= patrol.toll };
}

const scaled = (uses: Partial<Costs>, pace: number): Partial<Costs> => Object.fromEntries(Object.entries(uses).map(([what, amount]) => [what, (amount / pace) * (pace < 120 ? 1 : 60)]));
const per = (pace: number): string => (pace < 120 ? 'a minute' : 'an hour');

/** "Uses 3 credits and 4 fuel a minute." for something of a kind and level. */
export function usesNote(kind: WorkKind, level: number, pace: number): string {
  const uses = usesText(scaled(usesOf(kind, Math.max(1, level)), pace));
  return uses === '' ? '' : `Uses ${uses} ${per(pace)}.`;
}

/** What everything a player has uses up. */
export function upkeepText(store: GameStore): string {
  const { credits, ore, fuel, food } = store.myUpkeep;
  const uses = usesText(scaled({ credits: credits * 60, ore: ore * 60, fuel: fuel * 60, food: food * 60 }, 1));
  const systems = [...store.holdings].filter(([system, owner]) => owner === store.you && store.supplyOf(system) !== 'dark').length;
  const running = store.me?.pirate ? 0 : runningCost(systems);
  return uses === '' ? '' : `Upkeep: ${uses} a minute, already taken off what you see above.${running > 0 ? ` ${running} of the credits go on running ${systems} systems.` : ''}`;
}

/** What one more ship costs to keep, for those past the first few. */
export const shipUpkeepText = (ships: number, pace: number): string => (ships < FREE_SHIPS ? '' : `Keeping one more takes ${priceText(scaled(SHIP_USES, pace) as { credits: number })} ${per(pace)}.`);

/** Why something works slower than it could, or nothing. */
export function shortNote(short: readonly Resource[], kind: WorkKind, station: boolean): string {
  if (kind === 'fortress' || !short.includes(NEEDS[kind])) return '';
  return station ? `Shut down: you are out of ${NEEDS[kind]}.` : `At half its pace: you are out of ${NEEDS[kind]}.`;
}

/** What this player has run out of, what that slows and whether it is getting any better, or null. */
export function shortText(me: Player): { title: string; text: string } | null {
  const { short = [], output } = me;
  if (short.length === 0) return null;
  const worse = short.filter((resource) => output[resource] < 0);
  const outlook = worse.length === 0 ? 'It is coming back up.' : `You use more ${inWords(worse)} than you make.`;
  return { title: `You are out of ${inWords([...short])}`, text: [...short.map((resource) => SHORT_MEANS[resource]), outlook].join(' ') };
}

/** How long a store lasts at the rate it is going, in milliseconds, or null if it is not going down. */
export const lasts = (amount: number, rate: number): number | null => (rate < -1e-9 ? (Math.max(0, amount) / -rate) * 1000 : null);
/** Whether a store runs dry before long at the rate it is going. */
export const runsLow = (amount: number, rate: number, pace: number): boolean => (lasts(amount, rate) ?? Infinity) < paced(LOW_MS, pace);
const LOW_MS = 6 * 60_000;

/** A length of time as near as anyone needs it: "about 4 minutes". */
export const about = (ms: number): string => (ms < 90_000 ? 'about a minute' : `about ${formatSpan(ms < 90 * 60_000 ? Math.round(ms / 60_000) * 60_000 : ms)}`);

/** What this player is about to run out of and when, the soonest first, or null. What is out already is told by shortText(). */
export function lowText(store: GameStore): { title: string; text: string } | null {
  const [stock, making] = [store.myStock, store.myMaking];
  const low = RESOURCES.filter((resource) => !store.me?.short?.includes(resource) && runsLow(stock[resource], making[resource], store.pace)).sort((a, b) => lasts(stock[a], making[a])! - lasts(stock[b], making[b])!);
  const [first] = low;
  if (!first) return null;
  return {
    title: `${inWords(low).replace(/^./, (c) => c.toUpperCase())} ${low.length === 1 ? 'runs' : 'run'} out in ${about(lasts(stock[first], making[first])!)}`,
    text: `You use more than you make: ${low.map((resource) => `${resource} ${formatRate(making[resource])}`).join(', ')}.`,
  };
}
