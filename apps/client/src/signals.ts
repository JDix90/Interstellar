import { AMBUSH_RAIDERS, ARK_MS, HAZARD_TEXT, ENDING_INFO, HOLD_MOST, LOST_MS, SIGNAL_INFO, fleetText, isBreaker, signalAhead, signalAt, type Ship, type Signal, type SignalKind, type StarSystem } from '@galaxy/shared';
import { reachNote } from './dangers.ts';
import { formatCountdown } from './format.ts';
import type { Goal, Mission } from './mission.ts';
import { holdingText, weightsNow, weightsText } from './story.ts';
import type { GameStore } from './store.ts';

// What there is to say about a signal, and to do about it, in words: for the
// card that opens when one is pressed on the map, for alerts, and for the
// goals of the pilots who have flown there.

/** What a signal is called: what it is if this player knows, and where. */
export const signalName = (store: GameStore, { id }: Pick<Signal, 'id'>): string => {
  const kind = store.readings.get(id);
  return kind ? SIGNAL_INFO[kind].name : 'Unknown signal';
};

/** The place a signal is at, for the parts of the interface that show systems. */
export const placeOf = (store: GameStore, signal: Signal, near: StarSystem): StarSystem => ({ ...near, id: signal.id, name: signalName(store, signal), desc: undefined, facts: undefined, aliases: undefined, gx: signal.gx, gy: signal.gy });

export interface SignalCard {
  title: string;
  text: string;
  /** Whether this player has ships there to fly. */
  enter: boolean;
  /** Null once there is nothing left to do but enter it. */
  send: { label: string; enabled: boolean; why: string } | null;
}

/** Everything about one signal. `chosen` are the ships that orders go to. */
export function signalCard(store: GameStore, signal: Signal, chosen: readonly Ship[], tripTo: (signal: Signal, ships: readonly Ship[]) => number | null = () => null): SignalCard {
  const now = store.now();
  const kind = store.readings.get(signal.id);
  const mine = store.myShips.filter((ship) => signalAt(ship.journey, now) === signal.id);
  const hazard = mine.length === 0 ? store.hazards.get(signal.id) : undefined;
  const heart = kind === 'heart';
  const coming = store.myShips.flatMap((ship) => { const ahead = signalAhead(ship.journey, now); return ahead?.id === signal.id && ahead.arrives > now ? [ahead.arrives] : []; });
  // How far this player has got with it, so that nobody is told to send ships that are there.
  const step = mine.length > 0 ? ` Your ${mine.length === 1 ? 'ship is' : 'ships are'} there. Enter to fly ${mine.length === 1 ? 'it' : 'them'} by hand.`
    : coming.length > 0 ? ` Your ${coming.length === 1 ? 'ship gets' : 'ships get'} there in ${formatCountdown(Math.min(...coming) - now)}.`
    : kind ? '' : ' Send ships to find out what.';
  const fades = `It ${heart ? 'is settled' : 'fades'} in ${formatCountdown(Math.max(0, signal.until - now))}.`;
  const reach = reachNote(store, signal.id);
  const far = reach ? ` ${reach.name}: ${reach.far ? 'patrols are likely on the way there, and whatever is out there is tough' : 'a patrol may stop your ships on the way'}.` : '';
  const text = heart && store.season?.heart ? `${weightsText(weightsNow(store))}. ${holdingText(store)} ${fades}` : `${kind ? SIGNAL_INFO[kind].text : `Something is out there in empty space, near ${store.nameOfSystem(signal.base)}.`}${hazard ? ` ${HAZARD_TEXT[hazard]}` : ''}${step}${mine.length > 0 ? '' : far} ${fades}`;
  const going = chosen.filter((ship) => signalAhead(ship.journey, now)?.id !== signal.id);
  const ships = fleetText(going.map((ship) => ship.fit));
  const trip = going.length > 0 ? tripTo(signal, going) : null;
  const late = trip !== null && now + trip >= signal.until;
  return {
    title: signalName(store, signal),
    text,
    enter: mine.length > 0,
    send: going.length === 0 && mine.length > 0 ? null : {
      label: chosen.length === 0 ? 'Send ships' : going.length === 0 ? 'On their way' : `Send ${ships}${trip === null ? '' : ` · ${formatCountdown(trip)}`}`,
      enabled: going.length > 0 && !late,
      why: chosen.length === 0 ? 'Choose ships first.' : late ? `It will have ${heart ? 'been settled' : 'faded'} before they get there.` : going.length > 0 ? 'When it fades they come back to the nearest system by themselves.' : '',
    },
  };
}

/** The first thing to do at each kind of signal. */
const GOAL: Record<SignalKind, string> = {
  graves: 'Fly beside each derelict to strip it',
  ark: `Keep a ship beside the ark for ${ARK_MS / 1000} seconds`,
  vault: 'Fly a Cutter beside the vault to open it',
  lost: `Keep a ship beside it for ${LOST_MS / 1000} seconds`,
  muster: 'Destroy the den',
  remnant: 'Destroy the Breakers',
  heart: 'Beat its Breakers',
  adrift: 'Bring a ship beside it',
  rivals: 'Hear both crews',
  door: 'Bring one ship beside it, alone',
  post: 'Keep every ship still, one of them beside it',
  market: 'Bring a ship beside it',
  courier: 'Catch the courier',
};

/** What there is to do where it is not won by fighting: get near enough to hear, and then choose. */
function talkMission(store: GameStore, signal: Signal, kind: SignalKind, left: string): Mission | null {
  const field = store.field?.system === signal.id ? store.field : null;
  if (!field) return null;
  const { name } = SIGNAL_INFO[kind];
  const talk = store.talks.get(signal.id);
  const { lines: said = [], replies = [] } = talk ?? {};
  const now = (text: string, value = ''): Goal => ({ text, value, state: 'now' });
  const calm = (goals: Goal[]): Mission => ({ title: name, line: left, tone: 'calm', goals, said, replies });
  const near = field.sites.find((site) => !site.spent && site.progress > 0);
  const working = near ? `${Math.round(near.progress * 100)}%` : '';
  const settled = field.hidden === 0 && field.sites.every((site) => site.spent);
  switch (kind) {
    case 'adrift':
      return settled ? null : calm(talk ? [now('Help them, or strip the ship')] : [now(GOAL.adrift, working)]);
    case 'rivals': {
      if (settled) return null;
      const looked = said.some(({ who }) => who === 'The wreck');
      const met = said.length - Number(looked);
      return calm([
        { text: GOAL.rivals, value: met < 2 ? `${met} of 2` : '', state: met < 2 ? 'now' : 'done' },
        { text: 'Look the wreck over', value: !looked && near?.kind === 'claim' ? working : '', state: looked ? 'done' : 'extra' },
        { text: 'Back one of them', value: '', state: met < 2 ? 'next' : 'now' },
      ]);
    }
    case 'door':
      if (settled) return null;
      return calm(said.length > 0 ? [now('Wait for it to come out')] : replies.length > 0 ? [now('Go in, or leave it shut')] : [now(GOAL.door)]);
    case 'post':
      return settled ? null : calm([now(GOAL.post, working)]);
    case 'market':
      return calm(said.length === 0 ? [now(GOAL.market, working)] : replies.length > 0 ? [now('Make one trade')] : [{ text: 'Make one trade', value: '', state: 'done' }]);
    case 'courier': {
      const running = [...field.units.values()].some((unit) => /^[rh]\d+$/.test(unit.id));
      return running ? { title: name, line: left, tone: 'danger', goals: [now(GOAL.courier, 'it tires, and slows')] } : null;
    }
    default:
      return null;
  }
}

/** What there is to do beside the Heart: say what for, beat its Breakers and hold it. */
function heartMission(store: GameStore, signal: Signal): Mission {
  const { season } = store;
  const title = SIGNAL_INFO.heart.name;
  if (!season?.heart || season.over) return { title, line: 'It is settled. Your ships will come back by themselves.', tone: 'calm', goals: [] };
  const { backed, held, holding } = season.heart;
  const mine = backed[store.you ?? ''] ?? null;
  const line = `${weightsText(weightsNow(store))}. Settled in ${formatCountdown(Math.max(0, signal.until - store.now()))}.`;
  if (!store.myShips.some((ship) => signalAt(ship.journey, store.now()) === signal.id)) return { title, line, tone: 'calm', goals: [] };
  const breakers = [...(store.field?.system === signal.id ? store.field.units.keys() : [])].filter(isBreaker).length;
  const ours = holding !== null && holding === mine;
  return {
    title, line, tone: breakers > 0 ? 'danger' : ours ? 'good' : 'calm',
    goals: [
      { text: 'Say what should be done with it', value: mine ? ENDING_INFO[mine].name.toLowerCase() : '', state: mine ? 'done' : 'now' },
      { text: GOAL.heart, value: breakers > 0 ? `${breakers} in sight` : '', state: breakers > 0 ? 'now' : 'done' },
      { text: 'Keep your ships inside its ring', value: mine ? `${held[mine]} of ${HOLD_MOST}${ours ? ', holding' : ''}` : '', state: mine && held[mine] >= HOLD_MOST ? 'done' : breakers > 0 || !mine ? 'next' : 'now' },
    ],
  };
}

/** What there is for this player to do at the signal in view. */
export function signalMission(store: GameStore, signal: Signal | undefined): Mission {
  if (!signal) return { title: 'The signal has faded', line: 'Your ships are on their way back by themselves.', tone: 'calm', goals: [] };
  const kind = store.readings.get(signal.id);
  if (kind === 'heart') return heartMission(store, signal);
  const left = `Fades in ${formatCountdown(Math.max(0, signal.until - store.now()))}.`;
  const field = store.field?.system === signal.id ? store.field : null;
  if (!store.myShips.some((ship) => signalAt(ship.journey, store.now()) === signal.id)) return { title: signalName(store, signal), line: `None of your ships are here. ${left}`, tone: 'calm', goals: [] };
  if (!kind) return { title: 'Something is out here', line: left, tone: 'calm', goals: [{ text: 'Find out what it is', value: 'follow the ripples', state: 'now' }] };
  const units = field ? [...field.units.values()] : [];
  const breakers = units.filter((unit) => isBreaker(unit.id)).length;
  const raiders = units.filter((unit) => /^[rh]\d+$/.test(unit.id)).length;
  const sites = field?.sites ?? [];
  const open = sites.filter((site) => !site.spent);
  const beset = units.filter((unit) => /^r\d+$/.test(unit.id) && Number(unit.id.slice(1)) >= AMBUSH_RAIDERS).length;
  const over = kind === 'remnant' ? breakers === 0 && !open.some((site) => site.kind === 'wreck') : kind === 'courier' ? raiders === 0 : open.length === 0 && (sites.length > 0 || field?.hidden === 0);
  const quiet = talkMission(store, signal, kind, left);
  if (quiet) return quiet;
  const danger = kind === 'muster' || kind === 'remnant' || raiders > 0;
  const { name } = SIGNAL_INFO[kind];
  if (field && beset > 0) return { title: 'Ambushed', line: `Beat them all for what they carry, or leave. ${left}`, tone: 'danger', goals: [{ text: 'Destroy the raiders', value: `${beset} in sight`, state: 'now' }, { text: GOAL[kind], value: '', state: over ? 'done' : 'next' }] };
  if (field && over) return { title: name, line: `There is nothing more to be had here. ${left}`, tone: 'good', goals: [{ text: GOAL[kind], value: '', state: 'done' }] };
  if (kind === 'remnant') {
    const fighting = breakers > 0;
    return {
      title: name, line: left, tone: 'danger',
      goals: [
        { text: GOAL[kind], value: fighting ? `${breakers} left` : '', state: fighting ? 'now' : 'done' },
        { text: 'Fly beside the wreck to recover it', value: '', state: fighting ? 'next' : 'now' },
      ],
    };
  }
  const work = open.find((site) => site.progress > 0);
  return {
    title: name, line: left, tone: danger ? 'danger' : 'calm',
    goals: [
      { text: GOAL[kind], value: work ? `${Math.round(work.progress * 100)}%` : kind === 'graves' ? `${open.length} left` : kind === 'muster' ? 'it has guns' : '', state: 'now' },
      ...(raiders > 0 ? [{ text: 'Beat the raiders about', value: `${raiders} in sight`, state: 'extra' as const }] : []),
    ],
  };
}

