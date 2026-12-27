import { ARK_MS, LOST_MS, SIGNAL_INFO, fleetText, signalAhead, signalAt, type Ship, type Signal, type SignalKind, type StarSystem } from '@galaxy/shared';
import { reachNote } from './dangers.ts';
import { formatCountdown } from './format.ts';
import type { Mission } from './mission.ts';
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
  send: { label: string; enabled: boolean; why: string };
}

/** Everything about one signal. `chosen` are the ships that orders go to. */
export function signalCard(store: GameStore, signal: Signal, chosen: readonly Ship[], tripTo: (signal: Signal, ships: readonly Ship[]) => number | null = () => null): SignalCard {
  const now = store.now();
  const kind = store.readings.get(signal.id);
  const mine = store.myShips.filter((ship) => signalAt(ship.journey, now) === signal.id);
  const fades = `It fades in ${formatCountdown(Math.max(0, signal.until - now))}.`;
  const reach = reachNote(store, signal.id);
  const far = reach ? ` ${reach.name}: ${reach.far ? 'patrols are likely on the way there, and whatever is out there is tough' : 'a patrol may stop your ships on the way'}.` : '';
  const text = kind ? `${SIGNAL_INFO[kind].text}${far} ${fades}` : `Something is out there in empty space, near ${store.nameOfSystem(signal.base)}. Send ships to find out what, and fly them yourself once they are there.${far} ${fades}`;
  const going = chosen.filter((ship) => signalAhead(ship.journey, now)?.id !== signal.id);
  const ships = fleetText(going.map((ship) => ship.fit));
  const trip = going.length > 0 ? tripTo(signal, going) : null;
  const late = trip !== null && now + trip >= signal.until;
  return {
    title: signalName(store, signal),
    text,
    enter: mine.length > 0,
    send: {
      label: chosen.length === 0 ? 'Send ships' : going.length === 0 ? (mine.length > 0 ? 'Your ships are there' : 'On their way') : `Send ${ships}${trip === null ? '' : ` · ${formatCountdown(trip)}`}`,
      enabled: going.length > 0 && !late,
      why: chosen.length === 0 ? 'Choose ships first.' : late ? 'It will have faded before they get there.' : going.length > 0 ? 'When it fades they come back to the nearest system by themselves.' : '',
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
};

/** What there is for this player to do at the signal in view. */
export function signalMission(store: GameStore, signal: Signal | undefined): Mission {
  if (!signal) return { title: 'The signal has faded', line: 'Your ships are on their way back by themselves.', tone: 'calm', goals: [] };
  const kind = store.readings.get(signal.id);
  const left = `Fades in ${formatCountdown(Math.max(0, signal.until - store.now()))}.`;
  const field = store.field?.system === signal.id ? store.field : null;
  if (!store.myShips.some((ship) => signalAt(ship.journey, store.now()) === signal.id)) return { title: signalName(store, signal), line: `None of your ships are here. ${left}`, tone: 'calm', goals: [] };
  if (!kind) return { title: 'Something is out here', line: left, tone: 'calm', goals: [{ text: 'Find out what it is', value: 'follow the ripples', state: 'now' }] };
  const units = field ? [...field.units.values()] : [];
  const breakers = units.filter((unit) => unit.id.startsWith('b')).length;
  const raiders = units.filter((unit) => /^[rh]\d+$/.test(unit.id)).length;
  const sites = field?.sites ?? [];
  const open = sites.filter((site) => !site.spent);
  const over = kind === 'remnant' ? breakers === 0 && !open.some((site) => site.kind === 'wreck') : sites.length > 0 && open.length === 0;
  const danger = kind === 'muster' || kind === 'remnant' || raiders > 0;
  const { name } = SIGNAL_INFO[kind];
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

