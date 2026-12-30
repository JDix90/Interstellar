import { bandOf, GREAT_INFO, PIRATE_SHARE, ROB_SHARE, fleetText, isLaden, stockWords, totalOf, type Freighter, type Ship } from '@galaxy/shared';
import { formatCountdown } from './format.ts';
import type { GameStore } from './store.ts';
import type { Friendly } from './tide.ts';

// What there is to say about a freighter, and to do about it, in words: for
// the card that opens when one is pressed on the map, and for alerts.

export interface FreightCard {
  title: string;
  text: string;
  /** What the ships chosen can do about it. Null if nothing. */
  action: { kind: 'escort' | 'rob'; label: string; enabled: boolean; why: string } | null;
  /** The system it is best looked at in: where it is, or where it is going. */
  system: string;
}

/** Whose a freighter is, from this player's side: "your freighter", "Bob's freighter". */
export const whoseFreighter = (store: GameStore, { owner, gift }: Pick<Freighter, 'owner' | 'gift'>): string => (owner === store.you ? (gift ? "your partners' freighter" : 'your freighter') : `${store.players.get(owner)?.name ?? 'another pilot'}'s freighter`);

const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** What raiders are doing to a freighter they have stopped. */
export function raidText(store: GameStore, freighter: Freighter): string {
  const { left = 0, by } = freighter.raid ?? {};
  const when = freighter.until > store.now() ? `in ${formatCountdown(freighter.until - store.now())}` : 'any moment';
  if (by !== undefined && by === store.you) return `They have its ${stockWords(freighter.cargo)} ${when}, unless somebody beats them.`;
  const whose = by === undefined ? '' : ` flying for ${store.players.get(by)?.name ?? 'a pirate'}`;
  return `${fleetText(freighter.raid ? bandOf(freighter.raid) : [])}${whose} ${left === 1 ? 'takes' : 'take'} its ${stockWords(freighter.cargo)} ${when} unless ${left === 1 ? 'it is' : 'they are'} driven off.`;
}

/** Everything about one freighter. `chosen` are the ships that orders go to. */
export function freightCard(store: GameStore, freighter: Freighter, chosen: readonly Ship[], friendly: Friendly): FreightCard {
  const { home, at, journey, cargo, back, raid } = freighter;
  const name = (system: string) => store.nameOfSystem(system);
  const now = store.now();
  const mine = freighter.owner === store.you;
  const goods = stockWords(cargo);
  let text: string;
  let system = at;
  if (raid) text = `${raid.by === store.you ? 'Your raiders' : 'Raiders'} have stopped it at ${name(at)}. ${raidText(store, freighter)}`;
  else if (journey) {
    const to = journey.stops.at(-1)!;
    system = to.id;
    text = freighter.to && !back ? `Taking ${goods} from ${name(home)} to the ${GREAT_INFO[store.greats.get(freighter.to)?.kind ?? 'gate'].name.toLowerCase()} being built at ${name(freighter.to)}. ${to.id === freighter.to ? 'There' : `At ${name(to.id)}`} in ${formatCountdown(to.at - now)}.` : back ? `On its way back to ${name(to.id)}, empty. There in ${formatCountdown(to.at - now)}.` : `Carrying ${goods} from ${name(home)} to ${name(to.id)}. There in ${formatCountdown(to.at - now)}.`;
  } else if (freighter.to) text = isLaden(freighter) ? (at === freighter.to ? `Unloading ${goods} at ${name(at)}.` : `Waiting at ${name(at)} with ${goods}: there is no way on.`) : freighter.until > now ? `Loading materials at ${name(at)} for ${name(freighter.to)}. It sets out in ${formatCountdown(freighter.until - now)}.` : `Waiting at ${name(at)} until there is enough in store for ${name(freighter.to)}.`;
  else if (isLaden(freighter)) text = at === store.me?.capital || store.supplyOf(at) === 'supplied' ? `Unloading ${goods} at ${name(at)}.` : `Waiting at ${name(at)} with ${goods}: there is no way to the capital.`;
  else if (freighter.gift) text = `Gathering goods at ${name(home)}, whose people are ${mine ? 'your' : 'their'} partners. It sets out ${freighter.until > now ? `in ${formatCountdown(freighter.until - now)}` : 'any moment'}${mine ? ', with what you have least of' : ''}.`;
  else {
    const waiting = store.waitingAt(home);
    text = store.darkAt.has(home) ? `Waiting at ${name(home)}: there is no way to the capital.` : `Loading at ${name(home)}, where ${totalOf(waiting) >= 1 ? stockWords(waiting) : 'nothing'} is waiting. ${freighter.until > now ? `It sets out in ${formatCountdown(freighter.until - now)}.` : store.contested(home) ? 'It cannot leave while enemies are there.' : 'It sets out once there is more to carry.'}`;
  }

  const ships = fleetText(chosen.map((ship) => ship.fit));
  let action: FreightCard['action'] = null;
  if (freighter.gift && (mine || friendly(freighter.owner, at))) action = null;
  else if (mine || friendly(freighter.owner, at)) {
    const already = chosen.length > 0 && chosen.every((ship) => ship.order.kind === 'escort' && ship.order.of === home);
    action = {
      kind: 'escort',
      label: already ? 'Escorting it' : chosen.length === 0 ? 'Escort it' : `Escort it with ${ships}`,
      enabled: chosen.length > 0 && !already,
      why: chosen.length === 0 ? 'Choose ships first.' : 'They fly with it there and back, and fight whoever stops it.',
    };
  } else {
    const docked = chosen.filter((ship) => !ship.journey);
    const share = store.me?.pirate ? PIRATE_SHARE : ROB_SHARE;
    const after = chosen.filter((ship) => ship.journey?.prey === freighter.id);
    const why = after.length > 0 ? `${fleetText(after.map((ship) => ship.fit))} ${after.length === 1 ? 'is' : 'are'} on the way to meet it.`
      : !journey ? `It is lying at ${name(at)}. Catch it once it sets out, or fly there and fire on it.`
      : back ? 'It is empty.'
      : docked.length === 0 ? 'Choose ships that are docked first.'
      : `They meet it on its way and fight any escort. You keep ${share === 1 ? 'all' : share === 0.5 ? 'half' : `${share * 100}%`} of what it carries.`;
    action = { kind: 'rob', label: docked.length === 0 ? 'Rob it' : `Rob it with ${fleetText(docked.map((ship) => ship.fit))}`, enabled: journey !== null && !back && docked.length > 0 && after.length === 0, why };
  }
  return { title: capital(whoseFreighter(store, freighter)), text, action, system };
}
