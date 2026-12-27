import { DEN_BOUNTY, PIRATE_FLEET, SORTIE_HOPS, fleetText, hopsWithin, inAction, inWords, isLaden, isStation, type Freighter, type GalaxyData, type StarSystem } from '@galaxy/shared';
import { formatCountdown } from './format.ts';
import type { Goal, Mission } from './mission.ts';
import type { GameStore } from './store.ts';
import type { Friendly } from './tide.ts';

// Pirates, as this player sees them: the choice that comes with losing
// everything, what a pirate can do where, and the dens of others.

/** Whether a system has a raider den that a pirate without one could take over. */
export const denToTake = (store: GameStore, system: string): boolean =>
  store.piracy.mine?.den === null && store.lairAt(system) === null && !store.holdings.has(system) && !store.isWild(system) && !store.strongholdAt(system) && store.raidersOf(system).den;

export interface PirateChoice {
  title: string;
  text: string;
  /** What the button does, if there is one: take over the den here, settle here, or no longer. */
  act: { kind: 'den' | 'settle' | 'unsettle'; label: string; enabled: boolean } | null;
}

/** What a pirate can choose to do about a system, or what anyone knows of the den there. Null if nothing. */
export function pirateChoice(store: GameStore, system: string): PirateChoice | null {
  const lair = store.lairAt(system);
  const { mine } = store.piracy;
  if (lair !== null && lair !== store.you) {
    const { name, bounty } = whose(store, lair);
    return { title: `${name}'s den`, text: `Whoever destroys it gets ${DEN_BOUNTY + bounty} credits, and all that is stored there.`, act: null };
  }
  if (!mine) return null;
  if (lair !== null) {
    const { left } = store.raidersOf(system);
    const ready = mine.prey !== null ? 'They are lying in wait for a freighter.' : mine.readyAt > store.now() ? `They can go out again in ${formatCountdown(mine.readyAt - store.now())}.` : left === 0 ? 'Others will join you before long.' : 'To send them out, press a freighter on the map.';
    return { title: 'Your den', text: `${left === 0 ? 'No raiders are' : left === 1 ? '1 raider is' : `${left} raiders are`} with you. ${ready}`, act: null };
  }
  if (denToTake(store, system)) {
    const { left } = store.raidersOf(system);
    const here = store.myShips.some((ship) => !ship.journey && ship.at === system);
    return {
      title: 'A den for the taking',
      text: left > 0 ? `Beat the ${left === 1 ? 'raider' : `${left} raiders`} here and spare the den, and it can be yours.` : 'Nobody is left to defend it.',
      act: { kind: 'den', label: here ? 'Take over this den' : 'Take over this den · send a ship', enabled: here && left === 0 && !store.contested(system) },
    };
  }
  if (mine.settling === system) return { title: 'You mean to settle here', text: 'Take this system as anyone would. It becomes your capital, and you are a pirate no more.', act: { kind: 'unsettle', label: 'Stay a pirate', enabled: true } };
  return { title: 'Give up piracy', text: 'Choose this system and take it, and it becomes your capital.', act: { kind: 'settle', label: 'Settle here', enabled: true } };
}

function whose(store: GameStore, id: string): { name: string; bounty: number } {
  const player = store.players.get(id);
  return { name: player?.name ?? 'Another pilot', bounty: player?.pirate?.bounty ?? 0 };
}

/**
 * Where a pirate's raiders could stop a freighter: `now` on the trip it is on,
 * and `ever` anywhere on the way it goes, as far as that can be seen.
 */
export function raidersReach(store: GameStore, freighter: Freighter): { now: string | null; ever: boolean } {
  const den = store.piracy.mine?.den;
  if (!den) return { now: null, ever: false };
  const near = hopsWithin(den, SORTIE_HOPS, store.near);
  const exposed = (id: string) => near.has(id) && store.holdings.get(id) === freighter.owner;
  const time = store.now();
  const stops = freighter.journey?.stops ?? [];
  return {
    now: isLaden(freighter) ? (stops.find((stop) => stop.at > time && exposed(stop.id))?.id ?? null) : null,
    ever: [freighter.home, freighter.at, ...stops.map((stop) => stop.id)].some(exposed),
  };
}

/** The button that sends a pirate's raiders after a freighter, and why it cannot be pressed. Null for anyone else. */
export function sortie(store: GameStore, freighter: Freighter): { label: string; enabled: boolean; why: string } | null {
  const { mine } = store.piracy;
  if (!mine?.den || freighter.owner === store.you) return null;
  const now = store.now();
  if (mine.prey === freighter.id) return { label: 'Your raiders are after it', enabled: false, why: freighter.raid ? 'They bring you its cargo, unless they are beaten.' : 'They stop it when it next comes by loaded.' };
  const why = freighter.raid ? 'Raiders have it already.'
    : store.freighters.get(mine.prey ?? '')?.raid?.by === store.you ? 'Your raiders are robbing another.'
    : mine.readyAt > now ? `Your raiders are ready again in ${formatCountdown(mine.readyAt - now)}.`
    : store.raidersOf(mine.den).left === 0 ? 'No raiders are left at your den.'
    : null;
  if (why) return { label: 'Send your raiders', enabled: false, why };
  const reach = raidersReach(store, freighter);
  if (reach.now !== null) return { label: 'Send your raiders', enabled: true, why: `They stop it at ${store.nameOfSystem(reach.now)} and bring you its cargo.` };
  return reach.ever
    ? { label: 'Send your raiders', enabled: true, why: 'They lie in wait, and stop it when it next comes by loaded.' }
    : { label: 'Send your raiders', enabled: false, why: freighter.journey ? 'It stops nowhere that your raiders can reach.' : 'Too far for your raiders, as far as you can tell. See where it flies.' };
}

/** What there is to do at a system for a pirate, or where one has their den. Null where it is the same as for anyone. */
export function pirateMission(store: GameStore, system: StarSystem, friendly: Friendly, extras: Goal[]): Mission | null {
  const { id } = system;
  const { mine } = store.piracy;
  const lair = store.lairAt(id);
  if (!mine && lair === null) return null;
  const docked = [...store.ships.values()].filter((ship) => !ship.journey && ship.at === id);
  const ships = docked.filter((ship) => ship.owner === store.you).length;
  const enemies = docked.filter((ship) => !friendly(ship.owner, id));
  const foes = inWords([...new Set(enemies.map((ship) => whose(store, ship.owner).name))]);
  const fight: Goal[] = enemies.length > 0 ? [{ text: 'Beat the ships here', value: fleetText(enemies.map((ship) => ship.fit)), state: 'now' }] : [];
  const { left, den } = store.raidersOf(id);
  const send = ships === 0 ? ' Send ships here from the galaxy map.' : '';

  if (lair === store.you) {
    if (enemies.length > 0) return { title: 'Defend your den', line: `${foes} ${foes.includes(' and ') ? 'have' : 'has'} come for the bounty.`, tone: 'danger', goals: fight };
    const fleet = store.myShips.length + store.myBuilds.length;
    return {
      title: 'Your den',
      line: `${left === 0 ? 'No raiders are' : left === 1 ? '1 raider is' : `${left} raiders are`} with you, and ships here mend by themselves.`,
      tone: 'good',
      goals: [
        ...(fleet < PIRATE_FLEET ? [{ text: 'Build ships', value: `${fleet} of ${PIRATE_FLEET}`, state: 'extra' as const }] : []),
        { text: 'Rob a freighter', value: 'press one on the map', state: 'extra' },
        ...extras,
      ],
    };
  }
  if (lair !== null) {
    const { name, bounty } = whose(store, lair);
    return { title: `${name}'s den`, line: `It fires on you, and its raiders with it.${send}`, tone: 'danger', goals: [...fight, { text: 'Destroy the den', value: `${DEN_BOUNTY + bounty} credits`, state: fight.length > 0 ? 'next' : 'now' }, ...extras] };
  }
  if (!mine || mine.settling === id) return null;
  if (denToTake(store, id) && enemies.length === 0) {
    return {
      title: 'A den for the taking',
      line: left > 0 ? `Its raiders let you be until you fire on them.${send}` : ships > 0 ? 'Nobody is left to defend it.' : send.trim(),
      tone: 'calm',
      goals: [{ text: 'Beat the raiders, but spare the den', value: left > 0 ? `${left} left` : '', state: left > 0 ? 'now' : 'done' }, { text: 'Take over the den', value: '', state: left > 0 ? 'next' : 'now' }, ...extras],
    };
  }
  const holder = store.players.get(store.holdings.get(id) ?? '');
  if (holder) {
    const works = store.worksAt(id).filter((work) => inAction(work) && work.kind !== 'fortress');
    const cargo = store.freightersAt(id).some((freighter) => isLaden(freighter) || freighter.home === id);
    return {
      title: `${holder.name} holds this system`,
      line: `Rob what you can and get away.${send}`,
      tone: 'danger',
      goals: [
        ...fight.map((goal): Goal => ({ ...goal, state: 'extra' })),
        ...(works.length > 0 ? [{ text: works.some((work) => isStation(work.kind)) ? 'Rob its depots and stations' : 'Rob its depots', value: 'click one', state: 'extra' as const }] : []),
        ...(cargo ? [{ text: 'Rob the freighter here', value: 'click it', state: 'extra' as const }] : []),
        ...extras,
      ],
    };
  }
  if (enemies.length > 0) return { title: `Fight ${foes}`, line: 'They are after you.', tone: 'danger', goals: [...fight, ...extras] };
  const hidden = store.field?.system === id ? store.field.hidden : 0;
  return {
    title: 'Neutral ground',
    line: `${den || left > 0 ? 'The raiders here let you be. ' : ''}To live here, settle here from the galaxy map.`,
    tone: 'calm',
    goals: [...(hidden > 0 ? [{ text: 'Explore the outskirts', value: `${hidden} to find`, state: 'extra' as const }] : []), ...extras],
  };
}

/** The card shown to a player who has lost everything: start again, or take over one of three dens. Returns what opens it again. */
export function setupFallen(store: GameStore, data: GalaxyData, handlers: { onRestart(): void; onDen(system: string): void }): () => void {
  const dialog = document.getElementById('fallen') as HTMLDialogElement;
  const el = (id: string) => document.getElementById(id)!;
  const regions = new Map(data.regions.map((region) => [region.id, region.name]));
  const regionOf = new Map(data.systems.map((system) => [system.id, regions.get(system.region) ?? '']));
  const take = el('fallenTake') as HTMLButtonElement;
  let den: string | null = null;
  let shown = '';
  /** Whether it has come up by itself for the loss this player has yet to answer. */
  let told = false;
  dialog.querySelector('.icon')!.addEventListener('click', () => dialog.close());
  el('fallenRestart').addEventListener('click', () => {
    dialog.close();
    handlers.onRestart();
  });
  take.addEventListener('click', () => {
    if (den === null) return;
    dialog.close();
    handlers.onDen(den);
  });
  const render = () => {
    const { offer } = store.piracy;
    if (!offer) {
      told = false;
      if (dialog.open) dialog.close();
      return;
    }
    const start = offer.start && store.nameOfSystem(offer.start);
    el('fallenStart').textContent = start ? `Build up from a new system, far from whoever beat you.` : 'Take a free system with the ships you have left, and build up from there.';
    el('fallenRestart').textContent = start ? `Start again at ${start}` : 'Carry on';
    if (den === null || !offer.dens.includes(den)) den = offer.dens[0]!;
    const list = el('fallenDens');
    if (shown !== offer.dens.join()) {
      shown = offer.dens.join();
      list.replaceChildren(
        ...offer.dens.map((id) => {
          const button = document.createElement('button');
          button.type = 'button';
          button.dataset.den = id;
          button.append(Object.assign(document.createElement('b'), { textContent: store.nameOfSystem(id) }), Object.assign(document.createElement('small'), { textContent: regionOf.get(id) ?? '' }));
          button.addEventListener('click', () => {
            den = id;
            render();
          });
          return button;
        }),
      );
    }
    for (const button of list.querySelectorAll('button')) button.setAttribute('aria-pressed', String(button.dataset.den === den));
    take.textContent = `Take the den at ${store.nameOfSystem(den)}`;
    if (told || dialog.open || document.querySelector('dialog[open]')) return;
    told = true;
    dialog.showModal();
  };
  store.subscribe(render);
  render();
  return () => {
    if (store.piracy.offer && !dialog.open) dialog.showModal();
  };
}
