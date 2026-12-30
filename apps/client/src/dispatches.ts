import { ALLY_TRUST, FITS, LET_DOWN_TRUST, MAX_LEVEL, MS_PER_TRAVEL_HOUR, PARTNER_TRUST, PLEA_TRUST, REFUGE_CREDITS, SIGNAL_INFO, fleetText, hopHours, isLaden, mostTrust, stockWords, type Craft, type Plea, type Ship } from '@galaxy/shared';
import { sackText } from './dangers.ts';
import { formatCountdown } from './format.ts';
import { raidText, whoseFreighter } from './freight.ts';
import { trip, type Atlas, type Lead } from './guide.ts';
import type { GameStore } from './store.ts';
import { breakersText, type Friendly } from './tide.ts';

// Dispatches: what is going on near this player that ships could do something
// about, all in one place. Each is worked out afresh from the game as it is,
// so there is none that is not happening, and none that outlives what it is
// about. Whatever comes of one comes from the game itself, and not from here.

export interface Dispatch {
  key: string;
  kind: 'freight' | 'raid' | 'plea' | 'world' | 'rescue' | 'signal';
  /** Whether it is this player's own that is in trouble. */
  mine: boolean;
  tone: 'danger' | 'warn' | 'info';
  title: string;
  /** What is happening. */
  text: string;
  /** What there is to be had, or lost. */
  stake: string;
  /** When it is over, unless somebody does something. */
  until: number;
  /** How long this player's ships would take, or that they are there or on their way. */
  reach: string;
  /** Whether none of them can be there in time. */
  late: boolean;
  system: string;
  lead: Lead;
}

/** Ships that could be sent somewhere. */
const idle = (store: GameStore): Ship[] => store.myShips.filter((ship) => !ship.journey && !ship.claim);

/** How a player's ships stand to something at a system that is over at `until`. */
function reachOf(store: GameStore, atlas: Atlas, system: string, until: number, out = 0): { reach: string; late: boolean; here: boolean; coming: boolean } {
  const now = store.now();
  const here = out === 0 && store.myShips.some((ship) => !ship.journey && ship.at === system);
  if (here) return { reach: 'You have ships there.', late: false, here, coming: false };
  const due = out > 0 ? [] : store.myShips.flatMap((ship) => (ship.journey?.stops.at(-1)!.id === system ? [ship.journey.stops.at(-1)!.at] : []));
  if (due.length > 0) return { reach: `Your ships get there in ${formatCountdown(Math.max(0, Math.min(...due) - now))}.`, late: false, here, coming: true };
  const free = idle(store);
  const ways = new Map([...new Set(free.map(({ at }) => at))].map((at) => [at, at === system ? 0 : trip(atlas, at, system) ?? Infinity]));
  const times = free.map((ship) => (ways.get(ship.at)! + out) * store.myPace * FITS[ship.fit].travel);
  const best = Math.min(Infinity, ...times);
  if (best === Infinity) return { reach: 'You have no ships free to go.', late: true, here, coming: false };
  const late = now + best > until;
  return { reach: late ? `Too far: your nearest ship takes ${formatCountdown(best)}.` : `Your nearest ship gets there in ${formatCountdown(best)}.`, late, here, coming: false };
}

const ORDER = { danger: 0, warn: 1, info: 2 };

/** Everything there is to answer, this player's own troubles first, and then whatever is over soonest. */
export function dispatchesFor(store: GameStore, atlas: Atlas, friendly: Friendly): Dispatch[] {
  const { me } = store;
  if (!store.dispatches || !me || store.link !== 'online') return [];
  const now = store.now();
  const list: Dispatch[] = [];
  const name = (system: string) => store.nameOfSystem(system);
  const leadTo = (system: string, { here, coming }: { here: boolean; coming: boolean }): Lead => (here ? { label: 'Enter', kind: 'enter', system } : { label: 'Show', kind: 'show', system, send: !coming });

  for (const freighter of store.raided()) {
    const mine = freighter.owner === me.id;
    if (freighter.raid!.by === me.id || (!mine && !friendly(freighter.owner, freighter.at))) continue;
    const how = reachOf(store, atlas, freighter.at, freighter.until);
    const whose = whoseFreighter(store, freighter);
    list.push({
      key: `freight|${freighter.id}|${freighter.since}`, kind: 'freight', mine, tone: mine ? 'danger' : 'warn', system: freighter.at, until: freighter.until,
      title: `${whose.charAt(0).toUpperCase()}${whose.slice(1)} is being robbed`, text: `At ${name(freighter.at)}. ${raidText(store, freighter)}`,
      stake: isLaden(freighter) ? `Saves ${stockWords(freighter.cargo)}, and every raider has a bounty.` : 'Every raider has a bounty.', reach: how.reach, late: how.late, lead: leadTo(freighter.at, how),
    });
  }

  for (const player of store.players.values()) {
    const { raid } = player;
    const mine = player.id === me.id;
    if (!raid || (!mine && !friendly(player.id, raid.system))) continue;
    const until = raid.here ? raid.until : raid.comesAt;
    const how = reachOf(store, atlas, raid.system, raid.until);
    const { title, text } = sackText(store, raid);
    list.push({
      key: `raid|${raid.system}|${raid.from}`, kind: 'raid', mine, tone: mine && (raid.here || raid.rebels) ? 'danger' : 'warn', system: raid.system, until,
      title: mine ? title : title.replace('your', `${player.name}'s`), text, stake: raid.rebels ? 'Keeps the system from breaking away.' : 'Keeps it working, and every raider has a bounty.', reach: how.reach, late: how.late, lead: leadTo(raid.system, how),
    });
  }

  for (const plea of me.pirate ? [] : store.pleas.values()) {
    const people = store.peopleAt(plea.system);
    if (!people || people.stance === 'enemy') continue;
    const how = reachOf(store, atlas, plea.system, plea.until);
    // What is far away is somebody else's to answer.
    if (how.late) continue;
    const partners = people.trust >= PARTNER_TRUST;
    const counted = people.trust > ALLY_TRUST;
    const band = fleetText(plea.band);
    const one = plea.band.length === 1;
    const most = mostTrust(people.craft);
    const then = Math.min(most, people.trust + PLEA_TRUST);
    const gain = people.trust >= most ? '' : then >= PARTNER_TRUST ? 'It would make them partners, who send you goods. ' : then >= ALLY_TRUST && people.trust < ALLY_TRUST ? 'It would make allies of them. ' : `They would trust you more: ${then} of ${then > ALLY_TRUST ? most : ALLY_TRUST}. `;
    list.push({
      key: `plea|${plea.system}|${plea.comesAt}`, kind: 'plea', mine: false, tone: plea.here ? 'warn' : 'info', system: plea.system, until: plea.here ? plea.until : plea.comesAt,
      title: `The ${people.craft} of ${name(plea.system)} ask for help`,
      text: plea.here ? `${band} ${one ? 'is' : 'are'} after their stores, and ${one ? 'has' : 'have'} them in ${formatCountdown(Math.max(0, plea.until - now))}.` : `${band} from ${plea.from === plea.system ? 'the den in their outskirts' : name(plea.from)} will be on them in ${formatCountdown(Math.max(0, plea.comesAt - now))}. Their wardens cannot stop ${one ? 'it' : 'them'} alone.`,
      stake: `${gain}Every raider has a bounty.${counted ? ` If nobody comes they trust you ${LET_DOWN_TRUST} less${partners ? ', and their freighter stays at home' : ''}.` : ''}`,
      reach: how.reach, late: how.late, lead: leadTo(plea.system, how),
    });
  }

  // The next free world to fall that there is time to get to. One is enough to choose from.
  for (const { system, breakers, landsAt } of [...store.tide?.overrun ?? []].filter(({ outcome }) => outcome === null).sort((a, b) => a.landsAt - b.landsAt)) {
    const until = landsAt - store.tideNow() + now;
    const how = reachOf(store, atlas, system, until);
    if (how.late || store.holdings.has(system)) continue;
    list.push({
      key: `world|${system}|${store.tide!.n}`, kind: 'world', mine: false, tone: breakers === null ? 'info' : 'warn', system, until,
      title: `The Tide is ${breakers === null ? 'coming for' : 'at'} ${name(system)}`,
      text: `Nobody holds it, so nobody will stop it. It falls in ${formatCountdown(Math.max(0, until - now))}.`,
      stake: `Destroy the ${breakers === null ? 'Breakers there' : breakersText(breakers)} before then to save it. That earns Renown, and its people will trust you more.`, reach: how.reach, late: false, lead: leadTo(system, how),
    });
    break;
  }

  const room = [...store.holdings].some(([system, owner]) => owner === me.id && store.supplyOf(system) !== 'dark' && store.worksAt(system).some((work) => work.kind === 'city' && work.level > 0 && work.level < MAX_LEVEL && !work.hurt && work.doneAt === null));
  const tremor = store.tide?.origin === null ? store.tide.tremorAt - store.tideNow() + now : 0;
  for (const wild of store.wild.values()) {
    if (!wild.survivors || tremor <= now) continue;
    const how = reachOf(store, atlas, wild.system, tremor);
    if (how.late) continue;
    list.push({
      key: `rescue|${wild.system}|${wild.tide}`, kind: 'rescue', mine: false, tone: 'warn', system: wild.system, until: tremor,
      title: `Survivors at ${name(wild.system)}`, text: `Tide ${wild.tide} took it. They wait in the outskirts, and are gone at the next tremor, in ${formatCountdown(tremor - now)}.${wild.breakers > 0 ? ` ${wild.breakers === 1 ? 'A Breaker prowls' : `${wild.breakers} Breakers prowl`} there.` : ''}`,
      stake: room ? 'They make a city of yours a level larger.' : `None of your cities has room for them, so they would pay you ${REFUGE_CREDITS} credits.`, reach: how.reach, late: false, lead: leadTo(wild.system, how),
    });
  }

  const heart = store.season?.heart?.signal;
  for (const signal of store.signals.values()) {
    const base = atlas.find(signal.base);
    if (!base || signal.id === heart) continue;
    const how = reachOf(store, atlas, signal.base, signal.until, hopHours('open', Math.hypot(base.gx - signal.gx, base.gy - signal.gy)) * MS_PER_TRAVEL_HOUR);
    if (how.late) continue;
    const kind = store.readings.get(signal.id);
    list.push({
      key: `signal|${signal.id}`, kind: 'signal', mine: false, tone: 'info', system: signal.base, until: signal.until,
      title: kind ? SIGNAL_INFO[kind].name : 'A signal from empty space', text: `Near ${base.name}. It fades in ${formatCountdown(Math.max(0, signal.until - now))}.`,
      stake: kind ? SIGNAL_INFO[kind].text : 'A wreck, a sealed vault or a trap: nobody knows until somebody goes.', reach: how.reach, late: false, lead: { label: 'Show', kind: 'signal', id: signal.id },
    });
  }
  return list.sort((a, b) => Number(b.mine) - Number(a.mine) || ORDER[a.tone] - ORDER[b.tone] || a.until - b.until);
}

/** What there is to say about a people's plea to somebody looking at their system. `there` says whether they have ships in it. */
export function pleaText(plea: Plea, { craft }: { craft: Craft }, there: boolean, fly: string): string {
  const band = fleetText(plea.band);
  const one = plea.band.length === 1;
  if (!plea.here) return `The ${craft} here ask for help: ${band} ${one ? 'is' : 'are'} coming for their stores. ${there ? 'Your ships will fight beside their wardens.' : 'Get ships here before then.'}`;
  return `${band} ${one ? 'is' : 'are'} after the stores of the ${craft} here. ${there ? `${fly} Their wardens fight beside you.` : 'Get ships here before they are done.'}`;
}

const make = (tag: string, text = '', kind = ''): HTMLElement => Object.assign(document.createElement(tag), { textContent: text, className: kind });
const say = (target: Element, text: string): void => void (target.textContent !== text && (target.textContent = text));

/** Keeps the button in the bar and the list it opens up to date. `learning` says whether the player is still at the first steps. */
export function setupDispatches(store: GameStore, list: () => Dispatch[], learning: () => boolean, onLead: (dispatch: Dispatch) => void): void {
  const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
  const [button, count, panel, box, none] = [el('dispatchBtn'), el('dispatchCount'), el('dispatches'), el('dispatchList'), el('dispatchNone')];
  let built = '';
  const render = () => {
    const all = list();
    button.hidden = !store.dispatches || !store.me || (learning() && all.length === 0);
    const could = all.filter(({ late }) => !late);
    count.hidden = could.length === 0;
    say(count, String(could.length));
    button.classList.toggle('danger', all.some(({ tone }) => tone === 'danger'));
    button.classList.toggle('warn', all.some(({ tone }) => tone === 'warn'));
    if (panel.hidden) return;
    none.hidden = all.length > 0;
    // Only what is there, and what its button does, says when to build it afresh: the clocks run in what is there.
    const key = all.map((dispatch) => `${dispatch.key}|${dispatch.lead.label}|${dispatch.late}`).join('\n');
    if (key !== built) {
      built = key;
      box.replaceChildren(...all.map((dispatch) => {
        const item = make('li', '', `${dispatch.tone}${dispatch.late ? ' late' : ''}`);
        const go = make('button', dispatch.lead.label) as HTMLButtonElement;
        go.type = 'button';
        go.setAttribute('aria-label', `${dispatch.lead.label}: ${dispatch.title}`);
        go.addEventListener('click', () => onLead(dispatch));
        const words = make('div');
        words.append(make('b'), make('p'), make('small'), make('small', '', 'reach'));
        item.append(words, go);
        return item;
      }));
    }
    all.forEach((dispatch, i) => {
      const [title, text, stake, reach] = [...box.children[i]!.firstElementChild!.children] as [Element, Element, Element, Element];
      say(title, dispatch.title);
      say(text, dispatch.text);
      say(stake, dispatch.stake);
      say(reach, dispatch.reach);
    });
  };
  panel.addEventListener('opened', () => {
    built = '';
    render();
  });
  store.subscribe(render);
  setInterval(render, 500);
  render();
}
