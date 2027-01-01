import {
  FITS,
  NAME_MAX_LENGTH,
  WATCH_CYCLE_MS,
  WATCH_WINDOW_MS,
  RANKS,
  RESOURCES,
  callingName,
  callingsOf,
  deedsSince,
  knownFor,
  type Calling,
  DILEMMAS,
  ROLE_INFO,
  STRENGTH_INFO,
  fleetText,
  goodsText,
  governorsFor,
  nextWatch,
  paced,
  relicKind,
  signalAhead,
  signalAt,
  type Build,
  type GalaxyData,
  type Ship,
  type Signal, type PatrolAct, type Resource } from '@galaxy/shared';
import { stockText } from './building.ts';
import { freightCard, raidText, whoseFreighter } from './freight.ts';
import type { OrderKind } from './net.ts';
import { about, lasts, lowText, patrolText, runsLow, sackText, shortText, upkeepText } from './dangers.ts';
import { formatCountdown, formatRate } from './format.ts';
import { greatAlerts } from './greatworks.ts';
import { seenAs, standing } from './court.ts';
import type { Dispatch } from './dispatches.ts';
import { NEWS_MS, type BattleReport, type GameStore } from './store.ts';
import { sortie } from './pirates.ts';
import { signalCard, signalName } from './signals.ts';
import { heartChip, openHeart, storyAlerts } from './story.ts';
import { callerOf, breakersText, defendersText, threatsToMe, type Friendly } from './tide.ts';
import { feelingNote } from './letters.ts';
import { fitIcon, keyedList, plural } from './ui.ts';

// What surrounds the galaxy map: the bar along the top with what this pilot
// has, the alerts on the left that come and go, and the dock along the bottom
// with their ships. The details of a system, on the right, are in ui.ts.

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

/** Sets text only where it differs, so that nothing is read out or redrawn for no reason. */
const say = (target: Element, text: string) => {
  if (target.textContent !== text) target.textContent = text;
};

// --- What there is to show ------------------------------------------------------

/** Ships that are in one place: docked at a system, or on one journey. */
export interface Group {
  key: string;
  /** The system they are docked at, or null while they fly. */
  at: string | null;
  ships: Ship[];
  builds: Build[];
}

/** This player's ships by where they are, always in the same order, with what is being built at each place. */
export function groupsOf(store: GameStore): Group[] {
  const groups = new Map<string, Group>();
  const group = (key: string, at: string | null) => {
    if (!groups.has(key)) groups.set(key, { key, at, ships: [], builds: [] });
    return groups.get(key)!;
  };
  for (const ship of store.myShips) {
    if (ship.journey) group(`to|${ship.journey.convoy ?? ship.id}`, null).ships.push(ship);
    else group(`at|${ship.at}`, ship.at).ships.push(ship);
  }
  for (const build of store.myBuilds) group(`at|${build.at}`, build.at).builds.push(build);
  return [...groups.values()];
}

/**
 * The ships chosen after one in the dock is pressed. Where others of its group
 * are chosen it joins them or leaves them; otherwise it is chosen by itself.
 * `add` keeps the ships of other groups too. There is always one left.
 */
export function pickOne(chosen: ReadonlySet<string>, group: readonly string[], id: string, add: boolean): Set<string> {
  if (!add && !group.some((other) => chosen.has(other))) return new Set([id]);
  const next = new Set(chosen);
  if (!next.delete(id)) next.add(id);
  return next.size > 0 ? next : new Set([id]);
}

/** Something this player should know of now, and where it is or what can be answered. */
export interface Alert {
  key: string;
  tone: 'danger' | 'warn' | 'info';
  title: string;
  text: string;
  /** The system it is about, or the signal. */
  system?: string;
  signal?: string;
  /** Whether this player has ships there to fly. */
  enter?: boolean;
  /** Who offers an alliance. */
  from?: string;
  /** What of the story it is about: `see` says what its button does. */
  story?: 'heart' | 'season';
  /** The governor it is about, and what the button that opens their card says. */
  governor?: string;
  see?: string;
  /** The dispatch it stands for, which is not told again once it has been looked at. */
  dispatch?: string;
  /** Whether it is the choice of how to go on after losing everything. */
  fallen?: boolean;
  /** What a patrol asks to let ships pass, while it waits for an answer, and whether this player has that much. */
  toll?: string;
  payable?: boolean;
}

/** Everything that needs this player's attention, the most pressing first. */
export function alertsOf(store: GameStore, friendly: Friendly, heeded: (signal: string) => boolean = () => false, dispatches: readonly Dispatch[] = []): Alert[] {
  if (store.link === 'offline') return [{ key: 'offline', tone: 'warn', title: 'Game server not reachable', text: 'Your ships and systems are safe, and will reappear when it is back. Trying again…' }];
  const me = store.me;
  if (store.link !== 'online' || !me) return [];
  const now = store.now();
  const alerts: Alert[] = [];
  if (store.paused) alerts.push({ key: 'paused', tone: 'warn', title: 'The game is paused', text: store.admin === 'yes' ? 'Let it go on from the dashboard.' : 'Everything waits until it goes on.' });
  if (store.piracy.offer) alerts.push({ key: 'fallen', tone: 'warn', title: 'Your last system has fallen', text: 'Start again, or turn pirate.', fallen: true });
  const den = store.piracy.mine?.den;
  if (den && store.enemiesAt(den)) {
    const who = [...new Set([...store.ships.values()].filter((ship) => !ship.journey && ship.at === den && !friendly(ship.owner, den)).map((ship) => store.players.get(ship.owner)?.name ?? 'Another pilot'))].join(' and ');
    alerts.push({ key: `den|${den}`, tone: 'danger', title: `${who} ${who.includes(' and ') ? 'are' : 'is'} at your den`, text: `If it is destroyed you lose what is stored there.`, system: den, enter: store.myShips.some((ship) => !ship.journey && ship.at === den) });
  }
  for (const ship of store.ships.values()) {
    if (ship.owner === me.id || !ship.claim || ship.journey || store.holdings.get(ship.at) !== me.id) continue;
    alerts.push({ key: `siege|${ship.at}|${ship.owner}`, tone: 'danger', title: `${store.nameOfSystem(ship.at)} is under siege`, text: `${store.players.get(ship.owner)?.name ?? 'Another pilot'} takes it in ${formatCountdown(ship.claim.doneAt - now)} unless a ship of yours gets there.`, system: ship.at });
  }
  for (const { system, risesAt } of store.unrest.values()) {
    if (risesAt === null || store.holdings.get(system) !== me.id) continue;
    alerts.push({ key: `unrest|${system}`, tone: 'danger', title: `${store.nameOfSystem(system)} is about to rise against you`, text: `In ${formatCountdown(Math.max(0, risesAt - now))}, unless ${store.rulerAt(system) ? `you dismiss ${store.rulerAt(system)!.name}` : 'something is finished there first'}.`, system, enter: true, ...(store.rulerAt(system) && { governor: store.rulerAt(system)!.id, see: 'Dismiss' }) });
  }
  // What a sensor array picks up: enemies on their way to a system it watches.
  const inbound = new Map<string, Ship[]>();
  const watched = store.watched;
  for (const ship of watched.size > 0 ? store.ships.values() : []) {
    const to = ship.journey?.stops.at(-1)!.id;
    if (to === undefined || !watched.has(to) || friendly(ship.owner, to)) continue;
    inbound.set(`${ship.owner}|${to}`, [...(inbound.get(`${ship.owner}|${to}`) ?? []), ship]);
  }
  for (const [key, ships] of inbound) {
    const to = ships[0]!.journey!.stops.at(-1)!.id;
    const first = Math.min(...ships.map((ship) => ship.journey!.stops.at(-1)!.at));
    alerts.push({ key: `inbound|${key}`, tone: 'warn', title: `Enemies on their way to ${store.nameOfSystem(to)}`, text: `Your ${store.watchPost(to) ? 'watch post sees' : 'sensors see'} ${store.players.get(ships[0]!.owner)?.name ?? 'another pilot'}'s ${fleetText(ships.map((ship) => ship.fit))}, there in ${formatCountdown(Math.max(0, first - now))}.`, system: to });
  }
  const patrol = patrolText(store);
  if (patrol) alerts.push({ key: `patrol|${patrol.toll}|${me.patrol!.fighting}`, tone: 'danger', title: patrol.title, text: patrol.text, system: me.patrol!.system, ...(patrol.toll ? { toll: patrol.toll, payable: patrol.payable } : { enter: true }) });
  if (me.raid) {
    const { system, here } = me.raid;
    const enter = store.myShips.some((ship) => !ship.journey && ship.at === system);
    const ruler = me.raid.rebels && !here ? store.rulerAt(system) : null;
    alerts.push({ key: `sack|${system}|${here ?? false}|${enter}|${ruler?.id}`, tone: here || me.raid.rebels ? 'danger' : 'warn', ...sackText(store, me.raid), system, enter, ...(ruler && { governor: ruler.id, see: 'Dismiss' }) });
  }
  for (const freighter of store.raided()) {
    const mine = freighter.owner === me.id;
    if (freighter.raid!.by === me.id) {
      alerts.push({ key: `sortie|${freighter.id}`, tone: 'info', title: `Your raiders have stopped ${whoseFreighter(store, freighter)}`, text: `At ${store.nameOfSystem(freighter.at)}. ${raidText(store, freighter)}`, system: freighter.at });
      continue;
    }
    const here = store.myShips.some((ship) => !ship.journey && ship.at === freighter.at);
    if (!mine && !(here && friendly(freighter.owner, freighter.at))) continue;
    alerts.push({ key: `raid|${freighter.id}|${here}`, tone: 'danger', title: `Raiders have stopped ${whoseFreighter(store, freighter)}`, text: `At ${store.nameOfSystem(freighter.at)}. ${raidText(store, freighter)}`, system: freighter.at, enter: here });
  }
  for (const threat of threatsToMe(store, friendly)) {
    const { strike, stage, breakers, left, wouldHold } = threat;
    const when = stage === 'coming' ? `${strike.from ? `From ${store.nameOfSystem(strike.from)}, there` : breakersText(breakers)} in ${formatCountdown(left)}` : stage === 'gathering' ? `${breakersText(breakers)} ${breakers === 1 ? 'attacks' : 'attack'} in ${formatCountdown(left)}` : `${breakersText(breakers)} attacking now`;
    alerts.push({ key: `tide|${strike.system}`, tone: stage === 'coming' && wouldHold ? 'warn' : 'danger', title: `${strike.from ? 'A Breaker' : 'The Tide'} ${stage === 'coming' ? 'is coming for' : 'is at'} ${store.nameOfSystem(strike.system)}`, text: `${when}. ${defendersText(threat) === null ? 'Nothing defends it.' : wouldHold ? 'What is there would hold.' : 'What is there would not hold.'}`, system: strike.system });
  }
  alerts.push(...greatAlerts(store));
  const short = shortText(me);
  if (short) alerts.push({ key: `short|${short.title}`, tone: 'warn', ...short });
  const low = me.pirate ? null : lowText(store);
  if (low) alerts.push({ key: 'low', tone: 'warn', ...low });
  if (me.capital === null && store.systemsOf(me.id) > 0) alerts.push({ key: 'capital', tone: 'danger', title: 'You have no capital', text: 'Nothing pays you until you do. Choose a system you hold, and plant a new one there.' });
  const cut = [...store.darkAt].filter(([system]) => store.holdings.get(system) === me.id).sort((a, b) => a[1] - b[1]);
  if (cut.length > 0 && me.capital !== null) {
    const [system, darkAt] = cut.find(([, at]) => at > now) ?? cut[0]!;
    const name = store.nameOfSystem(system);
    alerts.push({ key: 'cut', tone: 'warn', title: cut.length === 1 ? `${name} is cut off` : `${cut.length} systems are cut off`, text: darkAt > now ? `${cut.length === 1 ? 'Its' : `${name}'s`} reserves last ${formatCountdown(darkAt - now)}. Link it back to your capital.` : `${name} has gone dark: it pays nothing until it is linked to your capital again.`, system });
  }
  for (const governor of store.governors.values()) {
    const { id, name, at, owner, captor, dilemma, leavesAt } = governor;
    if (captor === me.id && !heeded(seenAs(governor))) alerts.push({ key: `captive|${id}`, tone: 'info', title: `You hold ${name} captive`, text: `They ran a system for ${store.players.get(owner)?.name ?? 'another pilot'}. Let them go, win them over, or wait for a ransom.`, governor: id, see: 'Decide' });
    if (owner !== me.id) continue;
    if (captor !== null) {
      if (!heeded(seenAs(governor))) alerts.push({ key: `taken|${id}`, tone: 'warn', title: `${name} is held captive`, text: `By ${store.players.get(captor)?.name ?? 'another pilot'}, along with the system they ran.`, governor: id, see: 'Ransom' });
    } else if (leavesAt !== null) {
      const leaves = at === null || at === me.capital;
      alerts.push({ key: `leaving|${id}|${dilemma !== null}`, tone: 'danger', title: leaves ? `${name} is about to resign` : `${store.nameOfSystem(at)} is about to break away`, text: `${name} has lost faith in you. ${formatCountdown(Math.max(0, leavesAt - now))} left to win them back.`, governor: id, see: dilemma ? 'Answer them' : 'Reward them' });
    } else if (dilemma && at !== null) {
      alerts.push({ key: `dilemma|${id}`, tone: 'warn', title: DILEMMAS[dilemma.kind].title, text: `At ${store.nameOfSystem(at)}. ${name} waits ${formatCountdown(Math.max(0, dilemma.until - now))} for your decision.`, governor: id, see: 'Decide' });
    }
  }
  alerts.push(...storyAlerts(store, heeded));
  const heart = store.season?.heart?.signal;
  // Nothing happens at a signal until somebody flies there.
  for (const signal of store.signals.values()) {
    const there = store.myShips.filter((ship) => signalAt(ship.journey, now) === signal.id);
    if (there.length > 0 && !(signal.id === heart && alerts.some((alert) => alert.story === 'heart')) && !heeded(`there|${signal.id}`)) alerts.push({ key: `there|${signal.id}`, tone: 'info', title: `Your ${there.length === 1 ? 'ship has' : 'ships have'} reached the signal`, text: `Near ${store.nameOfSystem(signal.base)}. Fades in ${formatCountdown(Math.max(0, signal.until - now))}.`, signal: signal.id, enter: true });
  }
  // Somebody else in need of help: whoever has the least time left stands for them all, until it has been looked at.
  const calls = dispatches.filter(({ key, kind, mine, late, system, lead }) => !mine && !late && kind !== 'signal' && !alerts.some((alert) => alert.system === system) && (lead.label === 'Enter' || (!heeded(key) && !store.myShips.some((ship) => ship.journey?.stops.at(-1)!.id === system))));
  const [call] = calls;
  if (call) alerts.push({ key: `call|${call.key}|${call.lead.label}`, tone: call.tone === 'danger' ? 'warn' : call.tone, title: call.title, text: `${call.text}${calls.length > 1 ? ` ${calls.length - 1} more in Dispatches.` : ''}`, system: call.system, dispatch: call.key, enter: call.lead.label === 'Enter' });
  // Signals are offers, not dangers: once looked at, the map is reminder enough.
  // The nearest stands for them all.
  const fresh = [...store.signals.values()]
    .filter((signal) => signal.id !== heart && !heeded(signal.id) && !store.myShips.some((ship) => signalAhead(ship.journey, now)?.id === signal.id))
    .sort((a, b) => store.offHome(a) - store.offHome(b));
  const [signal] = fresh;
  if (signal) {
    const others = fresh.length > 1 ? ` ${fresh.length - 1} more further off.` : '';
    alerts.push({ key: `signal|${signal.id}`, tone: 'info', title: store.readings.has(signal.id) ? signalName(store, signal) : 'A signal from empty space', text: `Near ${store.nameOfSystem(signal.base)}. Fades in ${formatCountdown(Math.max(0, signal.until - now))}.${others}`, signal: signal.id });
  }
  for (const player of store.players.values()) {
    if (store.relation(player.id) === 'invited') alerts.push({ key: `offer|${player.id}`, tone: 'info', title: `${player.name} offers an alliance`, text: 'Allies do not fight, and pass on each other\'s supply.', from: player.id });
  }
  return alerts;
}

/** The system whose freighter some ships would escort: the one selected on the map, or else the one they are all at. Null if none carries from there. */
export function escortable(store: GameStore, ships: readonly Ship[], selected: string | null): string | null {
  const at = ships[0]?.journey ? null : ships[0]?.at ?? null;
  const own = (system: string | null) => (system !== null && store.holdings.get(system) === store.you && store.freighterOf(system, true) ? system : null);
  if (ships.length === 0) return null;
  return own(selected) ?? (ships.every((ship) => !ship.journey && ship.at === at) ? own(at) : null);
}

/** The Tide in a few words for the bar along the top. */
export function tideChip(store: GameStore, friendly: Friendly): string {
  const { tide } = store;
  if (!tide || tide.tremorAt >= Number.MAX_SAFE_INTEGER) return '';
  const caller = callerOf(store);
  const now = store.tideNow();
  if (tide.origin === null && caller !== null) return tide.tremorAt > now ? `Tide rests · ${formatCountdown(tide.tremorAt - now)}` : caller === store.you ? 'Tide: yours to call' : `Tide: ${store.players.get(caller)?.name ?? 'another'}’s to call`;
  const [first] = threatsToMe(store, friendly);
  if (first?.strike.from !== undefined) return first.stage === 'in' ? 'Breaker attacking' : `Breaker ${first.stage === 'coming' ? 'here' : 'attacks'} in ${formatCountdown(first.left)}`;
  if (tide.origin === null) return `Calm · ${formatCountdown(tide.tremorAt - now)}`;
  if (!first) return `Tide ${tide.n} elsewhere`;
  return first.stage === 'in' ? 'Tide attacking' : `Tide ${first.stage === 'coming' ? 'here' : 'attacks'} in ${formatCountdown(first.left)}`;
}

// --- Panels that open from the bar ------------------------------------------------

/** Opens and closes the panels under the bar along the top, one at a time. A panel is sent `opened` when it is. */
export function setupPopovers(): { close(): boolean } {
  const buttons = [...document.querySelectorAll<HTMLButtonElement>('#topbar button[data-pop]')];
  const panelOf = (button: HTMLButtonElement) => el(button.dataset.pop!);
  const set = (button: HTMLButtonElement, open: boolean) => {
    const panel = panelOf(button);
    if (panel.hidden === !open) return;
    panel.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
    if (open) panel.dispatchEvent(new Event('opened'));
  };
  const close = (): boolean => {
    const open = buttons.filter((button) => !panelOf(button).hidden);
    for (const button of open) set(button, false);
    document.body.classList.remove('popped');
    return open.length > 0;
  };
  for (const button of buttons) {
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-controls', button.dataset.pop!);
    button.addEventListener('click', () => {
      const opening = panelOf(button).hidden === true;
      close();
      set(button, opening);
      document.body.classList.toggle('popped', opening);
    });
    panelOf(button).querySelector('.icon')?.addEventListener('click', () => {
      close();
      button.focus();
    });
  }
  // Whatever is done about something elsewhere happens somewhere else.
  el('elsewhereList').addEventListener('click', (event) => (event.target as Element).closest('button') && close());
  return { close };
}

// --- The whole of it ----------------------------------------------------------------

/** The news still fresh, the oldest first: all since number `read`, but no more than three. */
export const latestNews = (store: GameStore, read: number): GameStore['news'] => store.news.filter(({ id, at }) => id > read && Date.now() - at < NEWS_MS).slice(-3);
export const showNews = (box: Element, news: GameStore['news']): void => box.replaceChildren(...news.map(({ text }) => Object.assign(document.createElement('p'), { textContent: text })));

export interface HudHandlers {
  /** Whether the player is still at the very first steps. */
  learning(): boolean;
  /** The system or signal the player is inside, or null on the galaxy map. */
  place(): string | null;
  onRename(name: string): void;
  /** Chooses the ships that orders go to; `go` also takes the map to them. */
  onChoose(ships: ReadonlySet<string>, go: boolean): void;
  chosen(): ReadonlySet<string>;
  /** Shows a system: its details, and on the map. */
  onGo(system: string): void;
  /** Everything there is to answer near the player: see dispatches.ts. */
  dispatches(): readonly Dispatch[];
  onDispatch(key: string): void;
  onEnter(system: string): void;
  /** A pilot in the standings was clicked. */
  onFind(playerId: string): void;
  onPact(playerId: string): void;
  onDecline(playerId: string): void;
  /** Gives a system up for good. */
  onAbandon(system: string): void;
  /** Answers the patrol that has stopped ships. */
  onPatrol(act: PatrolAct): void;
  onOrder(order: OrderKind): void;
  /** The freighter whose card is open, if one is. */
  freighter(): string | null;
  onCloseFreighter(): void;
  /** The signal whose card is open, if one is, and those this player has looked at already. */
  signal(): string | null;
  heeded(signal: string): boolean;
  /** Shows a signal on the map with its card, or opens the view of it. */
  onSignal(id: string): void;
  onEnterSignal(id: string): void;
  /** How long ships would take to a signal, or null while any of them is under way. */
  tripTo(signal: Signal, ships: readonly Ship[]): number | null;
  /** Sends the ships chosen to a signal. */
  onExplore(id: string): void;
  onEscort(home: string): void;
  /** Opens the card of a governor. */
  onGovernor(id: string): void;
  /** Opens the card of the Heart, or the look back at a season. */
  onStory(what: 'heart' | 'season'): void;
  onRob(freighter: string): void;
  /** A pirate sends their raiders after a freighter. */
  onRaid(freighter: string): void;
  /** Opens the choice of how to go on. */
  onFallen(): void;
  /** "Start now" beside the watch was clicked. */
  onWatch(): void;
  friendly: Friendly;
  /** The system selected on the map, which a patrol would run to, or whose freighter an escort would go with. */
  selectedSystem(): string | null;
}

const PACT = {
  none: { label: 'Ally', hint: 'Offer an alliance' },
  invited: { label: 'Accept', hint: 'Accept their offer of an alliance' },
  offered: { label: 'Withdraw', hint: 'Withdraw your offer of an alliance' },
  ally: { label: 'Break', hint: 'Break your alliance. The break starts at the system you have selected if you hold it or have a ship there, otherwise where your chosen ships are docked or at your capital, and spreads from there at ship speed.' },
};
const PACT_NOTE = { none: '', invited: 'Offers an alliance · ', offered: 'Offer sent · ', ally: 'Ally · ' };
const MAX_STANDINGS = 12;
const WHERE_FROM: Record<Resource, string> = { ore: 'Ore, from mines', fuel: 'Fuel, from skimmers over gas giants', food: 'Food, from farms' };
/** What makes a pilot known for each thing. */
const CALLING_FROM: Record<Calling, string> = {
  explorer: 'For looking into signals and what is in the outskirts.',
  industrialist: 'For what you build, and loads that get home.',
  commander: 'For raiders destroyed, and systems taken by force.',
  diplomat: 'For peoples who are your allies or have joined you.',
  protector: 'For systems held against the Tide, and raids beaten off, yours or anyone’s.',
};

export function setupHud(data: GalaxyData, store: GameStore, handlers: HudHandlers): void {
  const systemName = new Map(data.systems.map((s) => [s.id, s.name]));
  const nameOf = (id: string) => systemName.get(id) ?? 'an unknown system';
  const touch = matchMedia('(pointer: coarse)').matches;

  // --- The bar ---
  /** The system that is about to be given up, if the button is pressed once more in time. */
  let giving: { system: string; until: number } | null = null;
  const systems = keyedList(el('empireSystems'), handlers.onGo, (system) => {
    if (giving?.system === system && giving.until > Date.now()) {
      handlers.onAbandon(system);
      giving = null;
    } else giving = { system, until: Date.now() + 4000 };
    renderBar();
  });
  const court = keyedList(el('empireCourt'), handlers.onGovernor);
  const standings = keyedList(el('pilotList'), handlers.onFind, handlers.onPact, handlers.onDecline);
  const form = el<HTMLFormElement>('nameForm');
  const input = el<HTMLInputElement>('nameInput');
  input.maxLength = NAME_MAX_LENGTH;
  el('renameBtn').addEventListener('click', () => {
    form.hidden = !form.hidden;
    if (form.hidden) return;
    input.value = store.me?.name ?? '';
    input.select();
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (input.value.trim()) handlers.onRename(input.value);
    form.hidden = true;
  });
  const pirates = keyedList(el('pirateList'), handlers.onFind);
  el('watchSet').addEventListener('click', handlers.onWatch);
  el('tideHeart').addEventListener('click', () => handlers.onStory('heart'));

  let knownBuilt = '';
  /** A short bar for each thing there is to be known for, as full as the way to the next name in it. */
  const showKnown = (callings: ReturnType<typeof callingsOf>) => {
    const key = JSON.stringify(callings);
    if (key === knownBuilt) return;
    knownBuilt = key;
    el('empireKnown').hidden = callings.every(({ points }) => points === 0);
    el('empireKnown').replaceChildren(...callings.map((one) => {
      const box = document.createElement('span');
      const { calling, points, rank, next } = one;
      const last = rank === 0 ? 0 : RANKS[rank - 1]!;
      box.textContent = rank === 0 ? calling : callingName(one);
      box.classList.toggle('ranked', rank > 0);
      box.title = `${CALLING_FROM[calling]}${next === null ? '' : ` ${points} of ${next}.`}`;
      const bar = document.createElement('i');
      bar.style.setProperty('--full', `${next === null ? 100 : Math.round((100 * (points - last)) / (next - last))}%`);
      box.append(bar);
      return box;
    }));
  };

  const renderBar = () => {
    const me = store.link === 'online' ? store.me : null;
    el('topbar').classList.toggle('playing', me !== null);
    document.body.classList.toggle('pirate', Boolean(me?.pirate));
    if (!me) return;
    const now = store.now();
    const held = store.systemsOf(me.id);
    say(el('barCredits'), String(Math.floor(store.myCredits)));
    say(el('barRate'), formatRate(me.income));
    el('topbar').classList.toggle('stocked', store.natives);
    const stock = store.myStock;
    const making = store.myMaking;
    for (const resource of RESOURCES) {
      const id = `bar${resource.charAt(0).toUpperCase()}${resource.slice(1)}`;
      say(el(id), String(Math.floor(stock[resource])));
      const rate = Math.abs(making[resource]) < 1e-9 ? 0 : making[resource];
      say(el(`${id}Rate`), rate === 0 ? '' : formatRate(rate));
      const box = el(id).parentElement!;
      const short = me.short?.includes(resource) ?? false;
      box.classList.toggle('short', short);
      box.classList.toggle('falling', !short && runsLow(stock[resource], rate, store.pace));
      const title = `${WHERE_FROM[resource]}. ${short ? 'You are out of it' : rate < 0 ? 'You use more than you make' : 'You make more than you use'}: ${formatRate(rate)} in all${short || lasts(stock[resource], rate) === null ? '' : `. It lasts ${about(lasts(stock[resource], rate)!)}`}`;
      if (box.title !== title) box.title = title;
    }
    say(el('barSystems'), String(held));
    // Those being built take up room already.
    say(el('barShips'), `${store.myFleetWorth}/${store.fleetCapOf(me.id)}`);
    say(el('barRenown'), String(me.renown));
    const threats = threatsToMe(store, handlers.friendly);
    // The Heart matters more than a Tide that is coming for somebody else.
    const heart = threats.length > 0 ? null : heartChip(store);
    const chip = heart ?? tideChip(store, handlers.friendly);
    el('tideHeart').hidden = openHeart(store) === null;
    el('tideBtn').classList.toggle('heart', heart !== null);
    el('tideBtn').hidden = chip === '';
    // On a phone there is only room for the word when it is not a calm one.
    const calm = chip.startsWith('Calm · ');
    el('barCalm').hidden = !calm;
    say(el('barTide'), calm ? chip.slice('Calm · '.length) : chip);
    el('tideBtn').classList.toggle('near', threats.length > 0);

    if (!el('empire').hidden) {
      say(el('empireName'), me.name);
      say(el('empireStock'), `${stockText(store)}${stockText(store) ? ' ' : ''}${me.pirate ? `You have robbed ${me.pirate.plunder} units since you turned pirate, and there is ${me.pirate.bounty > 0 ? `a bounty of ${me.pirate.bounty} credits` : 'no bounty'} on your den.` : `You have ${me.renown} Renown.`}`);
      const goods = goodsText(store.line.goods, (fit) => FITS[fit].name);
      say(el('empireGoods'), goods.length === 0 ? '' : `Your supply line gives ${goods.join(', ')}.`);
      say(el('empireUpkeep'), upkeepText(store));
      const relics = store.relicsOf(me.id).map((r) => relicKind(r.id).name.replace(/^The/, 'the'));
      say(el('empireRelics'), relics.length === 0 ? '' : `You wield ${relics.length === 1 ? relics[0] : `${relics.slice(0, -1).join(', ')} and ${relics.at(-1)}`}.`);
      const done = deedsSince(store.beganWith ?? {}, me.tally ?? {});
      say(el('empireVisit'), done.length === 0 ? '' : `Since you came: ${done.slice(0, 4).join(', ')}.`);
      showKnown(callingsOf(me.tally ?? {}));
      const next = nextWatch(me.watch, now, store.pace);
      const open = next - paced(WATCH_CYCLE_MS, store.pace) + paced(WATCH_WINDOW_MS, store.pace) - now;
      say(el('watchText'), open > 0 ? `On watch, ${formatCountdown(open)} left` : `Next watch in ${formatCountdown(next - now)}`);
      const mine = [...store.holdings].filter(([, owner]) => owner === me.id).map(([system]) => system);
      const most = governorsFor(mine.length);
      const serving = [...store.governors.values()].filter(({ owner, captor }) => owner === me.id || captor === me.id).sort((a, b) => Number(b.dilemma !== null) - Number(a.dilemma !== null) || a.id.localeCompare(b.id));
      say(el('empireCourtTitle'), most === 0 && serving.length === 0 ? '' : `Governors: ${store.myGovernors.length} of ${most}`);
      court(serving.map((governor) => ({ id: governor.id, color: governor.captor ? '#ff5d5d' : governor.dilemma || governor.leavesAt ? '#ffcf70' : me.color, title: `${governor.name}, ${STRENGTH_INFO[governor.strength].name.toLowerCase()}`, detail: `${governor.dilemma ? 'Waiting for your decision · ' : ''}${standing(store, governor)}`, dim: false })));
      say(el('empireSystemsTitle'), me.pirate ? (store.piracy.mine?.den ? 'Your den' : 'You have no den: find one on the map, and beat its raiders') : mine.length === 0 ? 'You hold no systems yet' : `Your ${plural(mine.length, 'system')}`);
      const lair = store.piracy.mine?.den;
      if (me.pirate) systems(lair ? [{ id: lair, color: me.color, title: nameOf(lair), detail: plural(store.raidersOf(lair).left, 'raider') }] : []);
      else systems(
        mine
          .map((system) => ({ system, name: nameOf(system), capital: me.capital === system, supply: store.supplyOf(system), pays: store.populationAt(system).pays + store.cityPaysAt(system) }))
          .sort((a, b) => Number(b.capital) - Number(a.capital) || Number(b.supply !== 'supplied') - Number(a.supply !== 'supplied') || b.pays - a.pays || a.name.localeCompare(b.name))
          .map(({ system, name, capital, supply, pays }) => {
            const level = store.defences.get(system) ?? 0;
            const state = supply === 'dark' ? 'gone dark, pays nothing' : `${formatRate(pays / store.pace)}${supply === 'cut' ? ` · cut off, ${formatCountdown(store.darkAt.get(system)! - now)} left` : ''}`;
            return { id: system, color: supply === 'supplied' ? me.color : '#e0a84a', title: name, detail: `${capital ? 'Capital · ' : ''}${state}${level > 0 ? ` · defences ${level}` : ''}${store.works.get(system)?.role ? ` · ${ROLE_INFO[store.works.get(system)!.role!].name.toLowerCase()}` : ''}`, dim: supply === 'dark',
              // Those cut off are the ones a player may want to be rid of.
              action: supply === 'supplied' || capital ? null : giving?.system === system && giving.until > Date.now() ? { label: 'Sure?', hint: `Give ${name} up for good` } : { label: 'Abandon', hint: `Give ${name} up. Its people have it back, and bear you no grudge.` } };
          }),
      );
    }

    if (!el('pilots').hidden) {
      const online = [...store.players.values()].filter((p) => p.online && !p.bot).length;
      say(el('pilotsOnline'), online <= 1 ? 'Only you are online.' : `${online} pilots are online.`);
      // Everyone who holds something, has banked Renown or is here now: most Renown first, then biggest holdings.
      const ranked = [...store.players.values()]
        .map((p) => ({ p, systems: store.systemsOf(p.id) }))
        .filter(({ p, systems }) => !p.pirate && (systems > 0 || p.renown > 0 || p.online || store.relation(p.id) !== 'none'))
        .sort((a, b) => b.p.renown - a.p.renown || b.systems - a.systems || a.p.name.localeCompare(b.p.name))
        // The characters are always there: how they feel about this player is nowhere else.
        .filter(({ p }, n) => n < MAX_STANDINGS || p.character || p.id === me.id);
      standings(
        ranked.map(({ p, systems }) => {
          const relation = store.relation(p.id);
          const breaking = store.riftWith(p.id) !== null;
          const relics = store.relicsOf(p.id).length;
          const known = knownFor(p.tally ?? {});
          return {
            id: p.id,
            color: p.color,
            title: p.id === me.id ? `${p.name} (you)` : p.name,
            detail: `${p.bot ? 'Computer · ' : ''}${breaking ? 'Alliance breaking · ' : PACT_NOTE[relation]}${known ? `${callingName(known).replace(/^./, (c) => c.toUpperCase())} · ` : ''}${p.renown} Renown · ${plural(systems, 'system')} · ${plural(store.shipsOf(p.id).length, 'ship')}${relics ? ` · ${plural(relics, 'relic')}` : ''}${p.online ? '' : ' · away'}`,
            note: feelingNote(store, p.id),
            dim: !p.online,
            // No new alliance can be made with someone while a break with them is still spreading.
            action: p.id === me.id || breaking || me.pirate ? null : PACT[relation],
            second: relation === 'invited' ? { label: 'Decline', hint: 'Turn down their offer of an alliance' } : null,
          };
        }),
      );
      // Pirates have a list of their own, by what they have robbed.
      const plunder = [...store.players.values()].filter((p) => p.pirate).sort((a, b) => b.pirate!.plunder - a.pirate!.plunder || a.name.localeCompare(b.name)).slice(0, MAX_STANDINGS);
      el('piratesTitle').hidden = plunder.length === 0;
      pirates(plunder.map((p) => ({ id: p.id, color: p.color, title: p.id === me.id ? `${p.name} (you)` : p.name, detail: `${p.pirate!.plunder} plundered · ${p.pirate!.bounty > 0 ? `${p.pirate!.bounty} credits on their den` : 'no bounty'}${p.online ? '' : ' · away'}`, dim: !p.online })));
    }
  };

  // --- Alerts ---
  let told = new Set<string>();
  let alertsBuilt = '';
  const renderAlerts = () => {
    // What is running low is told once there is something to be done about it.
    const all = alertsOf(store, handlers.friendly, handlers.heeded, handlers.learning() ? [] : handlers.dispatches()).filter(({ key }) => key !== 'low' || !handlers.learning());
    // Inside a system they wait behind a button in the bar, less those about where the player is.
    const place = handlers.place();
    // On the map the card that is open says it all about its signal.
    const alerts = place === null ? all.filter((alert) => !alert.signal || alert.signal !== handlers.signal()) : all.filter((alert) => alert.system !== place && alert.signal !== place && alert.key !== 'offline');
    const list = el(place === null ? 'alerts' : 'elsewhereList');
    el('elsewhereBtn').hidden = place === null || alerts.length === 0;
    say(el('elsewhereCount'), String(alerts.length));
    el('elsewhereBtn').className = `bar-icon elsewhere ${alerts.some(({ tone }) => tone === 'danger') ? 'danger' : alerts.some(({ tone }) => tone === 'warn') ? 'warn' : ''}`;
    el('elsewhereNone').hidden = alerts.length > 0;
    // Read out as each comes up, and not again with every second that it counts down.
    const fresh = alerts.filter(({ key }) => !told.has(key));
    if (fresh.length > 0) el('alertsTold').textContent = fresh.map(({ title }) => title).join('. ');
    told = new Set(all.filter((alert) => alerts.includes(alert) || told.has(alert.key)).map(({ key }) => key));
    const key = `${place === null}\n${alerts.map((alert) => alert.key).join('\n')}`;
    if (key !== alertsBuilt) {
      alertsBuilt = key;
      list.replaceChildren(
        ...alerts.map(({ system, signal, from, enter, governor, see, fallen, toll, story, dispatch }) => {
          const item = document.createElement('li');
          item.append(document.createElement('b'), document.createElement('span'));
          const button = (label: string, press: () => void) => {
            const made = document.createElement('button');
            made.type = 'button';
            made.textContent = label;
            made.addEventListener('click', press);
            item.append(made);
          };
          if (toll) {
            button(toll, () => handlers.onPatrol('pay'));
            button('Fight', () => handlers.onPatrol('fight'));
            button('Turn back', () => handlers.onPatrol('back'));
          }
          if (story) button(see!, () => handlers.onStory(story));
          if (signal && enter) button('Enter', () => handlers.onEnterSignal(signal));
          if (signal) button('Show', () => handlers.onSignal(signal));
          if (system && enter) button('Enter', () => handlers.onEnter(system));
          if (dispatch && !enter) button('Show', () => handlers.onDispatch(dispatch));
          else if (system) button('Show', () => handlers.onGo(system));
          if (fallen) button('Choose', handlers.onFallen);
          if (governor) button(see!, () => handlers.onGovernor(governor));
          if (from) {
            button('Accept', () => handlers.onPact(from));
            button('Decline', () => handlers.onDecline(from));
          }
          return item;
        }),
      );
    }
    alerts.forEach((alert, i) => {
      const item = list.children[i]!;
      if (alert.toll) item.querySelector('button')!.disabled = !alert.payable;
      if (item.className !== alert.tone) item.className = alert.tone;
      say(item.children[0]!, alert.title);
      say(item.children[1]!, alert.text);
    });
  };

  // --- The freighter or the signal chosen on the map ---
  const freight = el('freight');
  const act = el<HTMLButtonElement>('freightAct');
  el('freightClose').addEventListener('click', handlers.onCloseFreighter);
  /** What the card is about, in words, and what its buttons do. */
  const cardNow = (): { title: string; text: string; action: { label: string; enabled: boolean; why: string; press(): void } | null; show: { label: string; press(): void } | null; second?: { label: string; enabled: boolean; why: string; quiet?: boolean; press(): void } | null } | null => {
    if (store.link !== 'online') return null;
    const ships = store.myShips.filter((ship) => handlers.chosen().has(ship.id));
    const signal = store.signals.get(handlers.signal() ?? '');
    if (signal) {
      const { title, text, enter, send } = signalCard(store, signal, ships, handlers.tripTo);
      const inside = { label: 'Enter', press: () => handlers.onEnterSignal(signal.id) };
      return { title, text, action: send ? { ...send, press: () => handlers.onExplore(signal.id) } : { ...inside, enabled: true, why: '' }, second: openHeart(store)?.signal.id === signal.id ? { label: openHeart(store)!.mine ? 'Think again' : 'Choose what to do with it', enabled: true, why: '', quiet: openHeart(store)!.mine !== null, press: () => handlers.onStory('heart') } : null, show: enter && send ? inside : null };
    }
    const freighter = store.freighters.get(handlers.freighter() ?? '');
    if (!freighter) return null;
    const { title, text, action, system } = freightCard(store, freighter, ships, handlers.friendly);
    const press = () => (action?.kind === 'rob' ? handlers.onRob(freighter.id) : handlers.onEscort(freighter.home));
    const raid = sortie(store, freighter);
    return { title, text, action: action && { ...action, press }, second: raid && { ...raid, press: () => handlers.onRaid(freighter.id) }, show: { label: `Show ${nameOf(system)}`, press: () => handlers.onGo(system) } };
  };
  el('freightShow').addEventListener('click', () => cardNow()?.show?.press());
  act.addEventListener('click', () => cardNow()?.action?.press());
  const raidAct = el<HTMLButtonElement>('freightRaid');
  raidAct.addEventListener('click', () => cardNow()?.second?.press());
  const renderFreight = () => {
    const card = cardNow();
    freight.hidden = card === null;
    if (!card) return;
    const { title, text, action, show, second = null } = card;
    raidAct.hidden = el('freightRaidWhy').hidden = second === null;
    if (second) {
      say(raidAct, second.label);
      raidAct.classList.toggle('primary', !second.quiet);
      raidAct.disabled = !second.enabled;
      say(el('freightRaidWhy'), second.why);
    }
    say(el('freightTitle'), title);
    say(el('freightText'), text);
    el('freightShow').hidden = show === null;
    say(el('freightShow'), show?.label ?? '');
    act.hidden = action === null;
    el('freightWhy').hidden = !action?.why;
    if (!action) return;
    say(act, action.label);
    act.disabled = !action.enabled;
    say(el('freightWhy'), action.why);
  };

  // --- News, and how battles out of sight went ---
  let newsRead = 0;
  let newsShown = '';
  el('newsClose').addEventListener('click', () => {
    newsRead = store.news.at(-1)?.id ?? newsRead;
    renderNews();
  });
  const report = el('battle');
  let reported: BattleReport | null = null;
  el('battleDismiss').addEventListener('click', () => store.dismissReport());
  const renderNews = () => {
    // An offer has an alert of its own, with the buttons to answer it.
    const news = latestNews(store, newsRead).filter(({ text }) => !/(offers you an alliance|needs a decision from you)\.$/.test(text));
    const now = news.map(({ id }) => id).join();
    if (now !== newsShown) {
      newsShown = now;
      if (news.length > 0) showNews(el('newsText'), news);
      el('news').hidden = news.length === 0;
    }
    const latest = store.reports.at(-1) ?? null;
    if (latest === reported) return;
    reported = latest;
    report.hidden = latest === null;
    if (!latest) return;
    el('battleTitle').textContent = latest.title;
    el('battleWhere').textContent = latest.where;
    el('battleWhy').textContent = latest.why;
    el('battleSides').replaceChildren(
      ...latest.sides.flatMap(({ name, force }) => {
        const who = document.createElement('dt');
        who.textContent = name;
        const what = document.createElement('dd');
        const all = force.lost.length === force.ships.length;
        const share = Math.max(1, Math.round((force.hullLeft / force.hull) * 100));
        what.textContent = `${fleetText(force.ships)} · lost ${all ? (force.ships.length === 1 ? 'it' : 'them all') : force.lost.length === 0 ? 'none' : fleetText(force.lost)}${all ? '' : ` · ${share}% of its hull left`}`;
        return [who, what];
      }),
    );
  };

  // --- The dock ---
  const dock = el('dock');
  const cards = el('dockGroups');
  let dockBuilt = '';
  const orderButtons = [...dock.querySelectorAll<HTMLButtonElement>('button[data-order]')];
  for (const button of orderButtons) button.addEventListener('click', () => handlers.onOrder(button.dataset.order as OrderKind));
  el('dockAll').addEventListener('click', () => handlers.onChoose(new Set(store.myShips.map((ship) => ship.id)), false));

  const buildDock = (groups: Group[]) => {
    cards.replaceChildren(
      ...groups.map((group) => {
        const card = document.createElement('li');
        const head = document.createElement('button');
        head.type = 'button';
        head.className = 'dock-head';
        head.append(document.createElement('b'), document.createElement('small'));
        head.disabled = group.ships.length === 0;
        head.addEventListener('click', (e) => {
          const ids = group.ships.map((ship) => ship.id);
          handlers.onChoose(new Set(e.shiftKey ? [...handlers.chosen(), ...ids] : ids), !e.shiftKey);
        });
        const row = document.createElement('div');
        row.className = 'dock-ships';
        for (const ship of group.ships) {
          const button = document.createElement('button');
          button.type = 'button';
          button.append(fitIcon(ship.fit, store.me?.color), document.createElement('i'));
          button.addEventListener('click', (e) => handlers.onChoose(pickOne(handlers.chosen(), group.ships.map((s) => s.id), ship.id, e.shiftKey), false));
          row.append(button);
        }
        for (const build of group.builds) {
          const ghost = document.createElement('span');
          ghost.className = 'dock-build';
          ghost.append(fitIcon(build.fit), document.createElement('small'));
          row.append(ghost);
        }
        const lead = group.ships[0];
        const signal = lead && signalAt(lead.journey, store.now());
        if ((group.at !== null || signal) && lead) {
          const enter = document.createElement('button');
          enter.type = 'button';
          enter.className = 'dock-enter';
          enter.textContent = 'Enter';
          enter.title = `Open ${signal ? 'the signal' : `the ${nameOf(group.at!)} system`}, and fly these ships by hand`;
          enter.addEventListener('click', () => (signal ? handlers.onEnterSignal(signal) : handlers.onEnter(group.at!)));
          row.append(enter);
        }
        card.append(head, row);
        return card;
      }),
    );
  };

  const renderDock = () => {
    const playing = store.link === 'online' && store.me !== null;
    dock.hidden = !playing;
    if (!playing) return;
    const now = store.now();
    const groups = groupsOf(store);
    const key = `${store.me!.color}\n${groups.map((g) => `${g.key}:${signalAt(g.ships[0]?.journey ?? null, now)}:${g.ships.map((s) => `${s.id}${s.fit}`).join()}:${g.builds.map((b) => b.id).join()}`).join('\n')}`;
    if (key !== dockBuilt) {
      dockBuilt = key;
      buildDock(groups);
    }
    const chosen = handlers.chosen();
    const fleet = store.myShips;
    groups.forEach((group, i) => {
      const card = cards.children[i]!;
      const [head, row] = card.children as unknown as [HTMLElement, HTMLElement];
      const lead = group.ships[0];
      let state = 'Building';
      let place = group.at === null ? '' : nameOf(group.at);
      if (lead?.journey) {
        const last = lead.journey.stops.at(-1)!;
        const signal = signalAhead(lead.journey, now);
        place = `To ${nameOf(last.id)}`;
        state = `Arrives in ${formatCountdown(last.at - now)}`;
        if (signal && now >= signal.arrives) {
          place = signalName(store, signal);
          state = `Fades in ${formatCountdown(signal.leaves - now)}`;
        } else if (signal) {
          place = `To the signal near ${nameOf(last.id)}`;
          state = `Arrives in ${formatCountdown(signal.arrives - now)}`;
        }
      } else if (lead) {
        const claim = group.ships.find((ship) => ship.claim)?.claim;
        const besieging = store.holdings.has(lead.at) && !store.darkAt.has(lead.at);
        state = claim ? `${besieging ? 'Besieging' : 'Claiming'}, ${formatCountdown(claim.doneAt - now)}` : 'Docked';
      }
      say(head.children[0]!, place);
      say(head.children[1]!, state);
      card.classList.toggle('chosen', group.ships.some((ship) => chosen.has(ship.id)));
      group.ships.forEach((ship, n) => {
        const button = row.children[n] as HTMLButtonElement;
        button.setAttribute('aria-pressed', String(chosen.has(ship.id)));
        const cargo = store.cargoOf(ship.id);
        const order = ship.order.kind === 'relieve' ? 'answers calls for help' : ship.order.kind === 'escort' ? `escorts the freighter of ${nameOf(ship.order.of)}` : ship.order.kind === 'patrol' ? `patrols ${nameOf(ship.order.between[0])} to ${nameOf(ship.order.between[1])}` : 'on guard';
        const label = `${FITS[ship.fit].name} ${fleet.indexOf(ship) + 1}, ${order}${cargo ? `, carrying ${relicKind(cargo.id).name.replace(/^The/, 'the')}` : ''}`;
        if (button.title !== label) {
          button.title = label;
          button.setAttribute('aria-label', label);
        }
        say(button.querySelector('i')!, `${cargo ? '◆' : ''}${ship.order.kind === 'relieve' ? 'R' : ship.order.kind === 'escort' ? 'E' : ship.order.kind === 'patrol' ? 'P' : ''}`);
      });
      group.builds.forEach((build, n) => {
        const ghost = row.children[group.ships.length + n] as HTMLElement;
        const { left, held, queued } = store.buildState(build);
        // Of those waiting their turn, the shape is enough.
        say(ghost.querySelector('small')!, queued ? '' : held ? 'held' : formatCountdown(left));
        ghost.classList.toggle('queued', queued);
        ghost.title = queued ? `${FITS[build.fit].name}, waiting for the one before it` : `${FITS[build.fit].name} being built${held === 'dark' ? ': finished, but held until this system is supplied' : held === 'enemy' ? ': finished, but held while enemies are here' : ''}`;
      });
    });

    const picked = fleet.filter((ship) => chosen.has(ship.id));
    el('dockBar').hidden = fleet.length === 0;
    el('dockAll').hidden = fleet.length < 2 || picked.length === fleet.length;
    say(el('dockChosen'), picked.length === 0 ? '' : fleetText(picked.map((ship) => ship.fit)).replace(/^./, (c) => c.toUpperCase()));
    const target = handlers.selectedSystem();
    const there = target !== null && picked.every((ship) => !ship.journey && ship.at === target);
    say(el('dockHint'), touch ? 'Tap a system to send them' : 'Right-click a system to send them');
    for (const button of orderButtons) {
      const kind = button.dataset.order!;
      button.setAttribute('aria-pressed', String(picked.length > 0 && picked.every((ship) => ship.order.kind === kind)));
      if (kind === 'escort') {
        const home = escortable(store, picked, target);
        button.disabled = home === null;
        button.title = home === null ? 'Escort: first select a system of yours that a freighter carries from' : `Fly with the freighter of ${nameOf(home)}, there and back, and fight whoever stops it`;
      }
      if (kind !== 'patrol') continue;
      button.disabled = target === null || there;
      button.title = button.disabled ? 'Patrol: first select the system they should fly to and from' : `Fly back and forth between where they are and ${nameOf(target!)}`;
    }
  };

  const render = () => {
    renderBar();
    renderAlerts();
    renderFreight();
    renderNews();
    renderDock();
  };
  store.subscribe(render);
  for (const id of ['empire', 'pilots', 'tide']) el(id).addEventListener('opened', render);
  // Countdowns and credits tick even when nothing arrives from the server.
  setInterval(render, 500);
  dock.addEventListener('refresh', render);
  render();
}
