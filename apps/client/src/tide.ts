import { BREAKER, BATTERY, FITS, BOARD_MS, RECOVER_MS, breakersFor, overrunOn, fleetText, holdAgainst, inWords, strikeOn, tidePhase, type Fighter, type WardenKind, WARDENS, type Ship, type Strike, type Wild } from '@galaxy/shared';
import { formatCountdown } from './format.ts';
import type { GameStore } from './store.ts';

// What the Tide means for this player, in words: worked out from the store,
// for the pilot card, the details panel, the system view and the choice card.

/** Tells whether a player's ships are friends at a system. */
export type Friendly = (playerId: string, system: string) => boolean;

export interface Threat {
  strike: Strike;
  /** 'coming' until breakers gather, 'gathering' until they come in, and then 'in'. */
  stage: 'coming' | 'gathering' | 'in';
  /** How many breakers there are, or will be if its holder still has as many systems. */
  breakers: number;
  /** The ships and batteries that would meet them, and whether they would win if nobody flew them. */
  ships: Ship[];
  batteries: number;
  /** Whether there is a fortress. */
  fort: boolean;
  /** Wardens of its cities, by kind. */
  guards: WardenKind[];
  wouldHold: boolean;
  /** Time until what comes next: breakers gathering, or coming in. */
  left: number;
}

/** What there is at a held system to meet the Tide with, as far as can be seen from here. */
interface Stand extends Pick<Threat, 'ships' | 'batteries' | 'fort' | 'guards'> {
  /** Whether it would beat so many breakers if nobody flew it. */
  against(breakers: number): boolean;
}

function standAt(store: GameStore, system: string, holder: string, friendly: Friendly): Stand {
  // An enemy's system is defended by whoever is a friend of theirs, which only they can be sure of.
  const defends = (ship: Ship) => (friendly(holder, system) ? friendly(ship.owner, system) : ship.owner === holder);
  const ships = [...store.ships.values()].filter((ship) => !ship.journey && ship.at === system && defends(ship));
  const hullOf = (ship: Ship) => (store.field?.system === system ? store.field.units.get(ship.id)?.hull : undefined) ?? FITS[ship.fit].hull;
  const batteries = store.supplyOf(system) === 'dark' ? 0 : store.defences.get(system) ?? 0;
  const guns = Array.from({ length: batteries }, (_, i): Fighter => ({ id: `b${i}`, fit: 'battery', hull: store.batteryHulls.get(system)?.[i] ?? BATTERY.hull }));
  const guards = Array<WardenKind>(store.guardsAt(system)).fill(store.wardenKindAt(system));
  const fort = store.stationAt(system, 'fortress');
  const defenders: Fighter[] = [...(fort ? [{ id: 'fort', fit: 'fortress' as const, hull: store.fortHull(system) }] : []), ...ships.map((ship): Fighter => ({ id: ship.id, fit: ship.fit, hull: hullOf(ship) })), ...guns, ...guards.map((fit, i): Fighter => ({ id: `c${i}`, fit, hull: WARDENS[fit].hull }))];
  return { ships, batteries, fort, guards, against: (breakers) => defenders.length > 0 && holdAgainst(defenders, Array.from({ length: breakers }, (_, i): Fighter => ({ id: `t${i}`, fit: 'breaker', hull: BREAKER.hull }))).held };
}

/** How many breakers would come for a system of a player's, by how many they hold now. */
const breakersAgainst = (store: GameStore, holder: string): number => breakersFor(store.systemsOf(holder), store.relicsOf(holder).some((relic) => relic.id === 'anchor'), store.season?.after === 'leave', store.tide?.strength);

/** The strike on a held system that is still to be settled, and how it looks from here. Null if there is none. */
export function threatTo(store: GameStore, system: string, friendly: Friendly): Threat | null {
  const strike = strikeOn(store.tide, system);
  const holder = store.holdings.get(system);
  if (!strike || holder === undefined) return null;
  const now = store.tideNow();
  const breakers = strike.breakers ?? (strike.from ? 1 : breakersAgainst(store, holder));
  const { ships, batteries, fort, guards, against } = standAt(store, system, holder, friendly);
  const stage = strike.breakers === null ? 'coming' : now < strike.landsAt ? 'gathering' : 'in';
  return { strike, stage, breakers, ships, batteries, fort, guards, wouldHold: against(breakers), left: Math.max(0, (stage === 'coming' ? strike.gathersAt : strike.landsAt) - now) };
}

/** How a system of this player's would do if the Tide came for it as things are, with nobody flying. */
export interface Readiness {
  system: string;
  holds: boolean;
  /** Whether nothing at all is there. */
  bare: boolean;
}

/** Every system this player holds, those that would fall first. It is only a reckoning: what comes, and what is there by then, may differ. */
export function readiness(store: GameStore, friendly: Friendly): Readiness[] {
  const { you } = store;
  if (you === null) return [];
  const breakers = breakersAgainst(store, you);
  return [...store.holdings]
    .filter(([, owner]) => owner === you)
    .map(([system]) => {
      const { ships, batteries, fort, guards, against } = standAt(store, system, you, friendly);
      return { system, holds: against(breakers), bare: ships.length + batteries + guards.length + Number(fort) === 0 };
    })
    .sort((a, b) => Number(a.holds) - Number(b.holds) || Number(b.bare) - Number(a.bare) || Number(b.system === store.me?.capital) - Number(a.system === store.me?.capital) || a.system.localeCompare(b.system));
}

/** Who says when the Tide comes, in a season after one that gave the Heart a master. */
export function callerOf(store: GameStore): string | null {
  const home = store.season?.home;
  return home && store.supplyOf(home) !== 'dark' ? store.holdings.get(home) ?? null : null;
}

export const breakersText = (count: number): string => fleetText(Array(count).fill('breaker'));

/** What there is to meet it, in words, or null if there is nothing. */
export const defendersText = ({ ships, batteries, fort, guards }: Threat): string | null =>
  ships.length + batteries + guards.length + Number(fort) === 0 ? null : fleetText([...(fort ? ['fortress' as const] : []), ...ships.map((ship) => ship.fit), ...Array<'battery'>(batteries).fill('battery'), ...guards]);

/** The strikes on this player's own systems that are still to be settled, the first first. */
export function threatsToMe(store: GameStore, friendly: Friendly): Threat[] {
  return (store.tide?.strikes ?? [])
    .filter((strike) => store.holdings.get(strike.system) === store.you)
    .map((strike) => threatTo(store, strike.system, friendly))
    .filter((threat) => threat !== null)
    .sort((a, b) => a.strike.landsAt - b.strike.landsAt);
}

/** A system's part in the Tide, as a note for the details panel. */
export function threatNote(threat: Threat): string {
  const { strike, stage, breakers, left, wouldHold } = threat;
  const what = stage === 'coming' ? strike.from ? `a Breaker gets here in ${formatCountdown(left)}` : `the Tide strikes here in ${formatCountdown(left)} with ${breakersText(breakers)}` : stage === 'gathering' ? `${breakersText(breakers)} gathering, to attack in ${formatCountdown(left)}` : `${breakersText(breakers)} attacking`;
  return `${what}, and what is here now ${defendersText(threat) === null ? 'is nothing' : wouldHold ? 'would hold' : 'would not hold'}`;
}

/** The Tide for the pilot card: a line or two, the one clock that matters most for a phone, and whether it is close. */
export function tideStatus(store: GameStore, friendly: Friendly): { text: string; clock: string; near: boolean } {
  const { tide } = store;
  if (!tide || tide.tremorAt >= Number.MAX_SAFE_INTEGER) return { text: '', clock: '', near: false };
  const now = store.tideNow();
  const caller = callerOf(store);
  const threats = threatsToMe(store, friendly);
  const [first] = threats;
  const clock = !first ? '' : first.stage === 'in' ? ' · Tide attacking' : ` · Tide ${first.stage === 'coming' ? 'reaches you' : 'attacks'} in ${formatCountdown(first.left)}`;
  const near = threats.some((threat) => threat.stage !== 'coming');
  const line = (threat: Threat) => {
    const { strike, stage, breakers, left, wouldHold } = threat;
    const state = defendersText(threat) === null ? 'undefended' : wouldHold ? 'would hold' : 'would not hold';
    return `${store.nameOfSystem(strike.system)}: ${breakersText(breakers)} ${stage === 'coming' ? `in ${formatCountdown(left)}` : stage === 'gathering' ? `gathering, to attack in ${formatCountdown(left)}` : 'attacking'}, ${state}.`;
  };
  if (first?.strike.from) return { text: `Something has come out of the dark at ${store.nameOfSystem(first.strike.from)}, by itself. ${line(first)}`, clock, near };
  if (tide.origin === null && caller !== null) {
    const rests = tide.tremorAt > now;
    return { text: `${caller === store.you ? 'You hold' : `${store.players.get(caller)?.name ?? 'Another pilot'} holds`} the Heart, so the Tide comes when ${caller === store.you ? 'you call it: select a system that somebody holds' : 'they call it'}.${rests ? ` It has to rest for ${formatCountdown(tide.tremorAt - now)} first.` : ''}`, clock: '', near: false };
  }
  if (tidePhase(tide, now) === 'calm' || tide.origin === null) return { text: `Calm. A tremor will show what Tide ${tide.n} is coming for in ${formatCountdown(tide.tremorAt - now)}.`, clock: ` · tremor in ${formatCountdown(tide.tremorAt - now)}`, near: false };
  const from = `Tide ${tide.n} comes from ${store.nameOfSystem(tide.origin)}.`;
  if (threats.length === 0) {
    const struck = tide.strikes.some((strike) => store.holdings.get(strike.system) === store.you);
    return { text: `${from} ${struck ? 'It has done with you.' : 'It is not coming for you.'}`, clock: '', near: false };
  }
  return { text: `${from} ${threats.map(line).join(' ')}`, clock, near };
}

/** The free world that the Tide takes next, or undefined. */
export const nextToFall = (tide: GameStore['tide']): Strike | undefined => tide?.overrun?.filter(({ outcome }) => outcome === null).sort((a, b) => a.landsAt - b.landsAt)[0];

/** A free world the Tide is coming for, or null: how long until it falls, and how many Breakers are there. */
export function doomAt(store: GameStore, system: string): { left: number; breakers: number | null } | null {
  const strike = store.holdings.has(system) ? null : overrunOn(store.tide, system);
  return strike && { left: Math.max(0, strike.landsAt - store.tideNow()), breakers: strike.breakers };
}

/** The same as a note for the details panel. */
export const doomNote = ({ left, breakers }: { left: number; breakers: number | null }): string => `${breakers === null ? 'in the way of the Tide' : `${breakersText(breakers)} here`}: it falls in ${formatCountdown(left)}`;

/** The same in the system view, for whoever has ships there, or could send some. */
export function doomText({ left, breakers }: { left: number; breakers: number | null }, there: boolean, fly: string): string {
  const time = formatCountdown(left);
  if (breakers === null) return `The Tide takes this world in ${time}, unless somebody destroys its Breakers once they gather here.${there ? '' : ' Send ships here to do that.'}`;
  const one = breakers === 1;
  return `${breakersText(breakers)} ${one ? 'has' : 'have'} gathered in the outskirts, and ${one ? 'takes' : 'take'} this world in ${time}. ${there ? `${fly} ${one ? 'It leaves' : 'They leave'} your ships alone outside the blue ring. Destroy ${one ? 'it' : 'them all'} in time, and its people will trust you more.` : 'Send ships here to save it.'}`;
}

/** What is wild about a system, as a note for the details panel, or null if nothing is. */
export function wildNote({ tide, taken, worth, breakers, survivors }: Wild): string | null {
  const wreck = worth > 0 ? `a wreck worth ${worth} credits in its outskirts${breakers > 0 ? `, guarded by ${breakersText(breakers)}` : ''}` : null;
  return [taken ? null : `wild since Tide ${tide} took it`, inWords([wreck, survivors ? 'survivors waiting to be fetched' : null].filter((part) => part !== null))].filter(Boolean).join(', with ') || null;
}

/** The same in the system view, as sentences: what there is to recover, and how. */
export function wreckText(wild: Wild | undefined): string {
  const people = wild?.survivors ? ` People got away from here, and wait in the outskirts: keep a ship beside them for ${BOARD_MS / 1000} seconds to take them to a city of yours.` : '';
  if (!wild || wild.worth === 0) return people;
  const guard = wild.breakers > 0 ? ` ${breakersText(wild.breakers)} ${wild.breakers === 1 ? 'guards' : 'guard'} it, and ${wild.breakers === 1 ? 'goes' : 'go'} for ships inside the blue ring.` : ' Nothing guards it.';
  return ` The wreck in the outskirts is what the Tide carried off: hold a ship beside it for ${RECOVER_MS / 1000} seconds to recover ${wild.worth} credits.${guard}${people}`;
}

/** Tells this player what the Tide has done between two states of the game, or null if nothing that concerns them. `mine` says what they held before, and `earned` the Renown they have gained. */
export function tideNews(store: GameStore, before: GameStore['tide'], mine: (system: string) => boolean, freed: readonly string[], earned: number): string | null {
  const { tide } = store;
  if (!tide || !before) return null;
  const names = (systems: string[]) => inWords(systems.map((system) => store.nameOfSystem(system)));
  const parts: string[] = [];
  const pending = before.strikes.filter((strike) => strike.outcome === null && strike.from === undefined && mine(strike.system)).map((strike) => strike.system);
  const lone = (at: GameStore['tide']) => at!.strikes.find((strike) => strike.from !== undefined && mine(strike.system));
  const [ripple, was] = [lone(tide), lone(before)];
  const over = tide.n > before.n;
  const now = (system: string) => (over ? null : tide.strikes.find((strike) => strike.system === system) ?? null);
  const fell = pending.filter((system) => freed.includes(system));
  if (fell.length > 0) parts.push(`The Tide took ${names(fell)}${store.me?.capital === null ? ', and your capital with it. Choose a system you hold and plant a new one.' : `. It has turned wild: its wardens are tougher than they were, but it can be won back, and what the Tide carried off lies in ${fell.length === 1 ? 'its' : 'their'} outskirts.`}`);
  const held = pending.filter((system) => (over ? !fell.includes(system) && earned > 0 : now(system)?.outcome === 'held'));
  if (held.length > 0) parts.push(`${names(held)} held against the Tide${earned > 0 ? `, and earned you ${earned} Renown` : ''}.`);
  // The first of them that comes for anybody comes by itself.
  if (ripple && !was) parts.push(`Something has come out of the dark at ${store.nameOfSystem(ripple.from!)}. It is on its way to ${store.nameOfSystem(ripple.system)}, and gets there in ${formatCountdown(ripple.gathersAt - store.tideNow())}. Have a ship there.`);
  else if (ripple?.outcome === 'held' && was?.outcome === null) parts.push(`${store.nameOfSystem(ripple.system)} held${earned > 0 ? `, and earned you ${earned} Renown` : ''}. That was one Breaker. When the Tide comes, it brings more of them, to several systems at once.`);
  const dark = over ? [] : (tide.overrun ?? []).filter(({ system, outcome }) => outcome === 'fell' && before.overrun?.find((other) => other.system === system)?.outcome === null).map(({ system }) => system);
  if (dark.length > 0) parts.push(`${names(dark)} ${dark.length === 1 ? 'has' : 'have'} gone dark.`);
  for (const strike of tide.strikes) {
    if (over || strike.breakers === null || strike.outcome !== null || !mine(strike.system) || before.strikes.find((other) => other.system === strike.system)?.breakers != null) continue;
    parts.push(`${breakersText(strike.breakers)} ${strike.breakers === 1 ? 'is' : 'are'} gathering at ${store.nameOfSystem(strike.system)}, and will attack in ${formatCountdown(strike.landsAt - store.tideNow())}.`);
  }
  if (tide.origin !== null && before.origin === null) {
    const targets = tide.strikes.filter((strike) => strike.from === undefined && mine(strike.system));
    parts.push(
      targets.length === 0
        ? `A tremor at ${store.nameOfSystem(tide.origin)}: Tide ${tide.n} is coming, but not for you.`
        : `A tremor at ${store.nameOfSystem(tide.origin)}: Tide ${tide.n} is coming for ${names(targets.map((strike) => strike.system))}, ${targets.length === 1 ? 'in' : 'the first in'} ${formatCountdown(targets[0]!.gathersAt - store.tideNow())}.`,
    );
  }
  if (over && tide.last) {
    const { n, winner, renown } = tide.last;
    parts.push(`Tide ${n} is over.${winner === null ? '' : ` ${winner === store.you ? 'You' : store.players.get(winner)?.name ?? 'Another pilot'} earned the most in it: ${renown} Renown.`}`);
  }
  return parts.length > 0 ? parts.join(' ') : null;
}
