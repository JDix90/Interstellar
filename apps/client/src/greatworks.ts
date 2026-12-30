import {
  GREAT_INFO,
  GREAT_KINDS,
  GREAT_USES,
  PARTS,
  PART_CREDITS,
  PART_STOCK,
  RESOURCES,
  gateWorks,
  greatInAction,
  hasGreatCity,
  inWords,
  isFinished,
  partShare,
  stillNeeded,
  totalOf,
  usesText,
  type GreatKind,
  SHARE_FROM,
  oneGreat,
  type GreatWork,
} from '@galaxy/shared';
import { formatCountdown } from './format.ts';
import type { Alert } from './hud.ts';
import type { GameStore } from './store.ts';
import type { Friendly } from './tide.ts';

// Great works in words: for the details of a system on the map, for alerts
// and for the goals inside one. The server has the last say.

/** Great works on the map and in the panel. */
export const GREAT_COLOR = '#ffe6a3';

export type GreatAct = { do: 'begin'; kind: GreatKind } | { do: 'aid'; on: boolean } | { do: 'point' } | { do: 'open'; open: boolean } | { do: 'dismantle' };

export interface GreatButton {
  label: string;
  act: GreatAct;
  enabled: boolean;
  /** What it does, or why it cannot be pressed. */
  why: string;
  /** Asked before it is done, if it cannot be undone. */
  sure?: string;
}

export interface GreatPanel {
  title: string;
  text: string;
  /** How far it is, in parts, while it is being built. */
  bar: { parts: number; share: number } | null;
  tone: 'plain' | 'hurt';
  buttons: GreatButton[];
}

const lower = (kind: GreatKind): string => GREAT_INFO[kind].name.toLowerCase();

/** The great work of this player's, if they hold one, and their gate, if that is what it is. */
export const myGreat = (store: GameStore): GreatWork | null => [...store.greats.values()].find(({ system }) => store.holdings.get(system) === store.you) ?? null;
export const myGate = (store: GameStore, but: string): GreatWork | null => [...store.greats.values()].find(({ system, kind }) => kind === 'gate' && system !== but && store.holdings.get(system) === store.you) ?? null;

/** Whether a gate can be used just now by anyone at all. */
export const works = (store: GameStore, gate: GreatWork): boolean => gateWorks(gate, (system) => (store.holdings.has(system) ? { owner: store.holdings.get(system)! } : undefined), (a, b) => a === b || (store.players.get(a)?.allies.includes(b) ?? false));

/** Whether this player's ships are let through one. */
export const letsMeThrough = (store: GameStore, gate: GreatWork, friendly: Friendly): boolean => works(store, gate) && (gate.open === true || friendly(store.holdings.get(gate.system)!, gate.system));

/** What a part still waits for, in words: "120 of 400 ore, 0 of 300 fuel". */
export const partNeeds = (great: GreatWork): string => RESOURCES.filter((resource) => great.stock[resource] < PART_STOCK[resource]).map((resource) => `${Math.floor(great.stock[resource])} of ${PART_STOCK[resource]} ${resource}`).join(', ');

/** What there is to say of the great work at a system, or of one that could be, and what this player can do about it. */
export function greatPanel(store: GameStore, system: string, friendly: Friendly): GreatPanel | null {
  if (!store.natives || store.me?.pirate) return null;
  const great = store.greats.get(system);
  const holder = store.holdings.get(system);
  const mine = holder !== undefined && holder === store.you;
  const ally = !mine && holder !== undefined && friendly(holder, system);
  const contested = store.contested(system);
  const now = store.now();

  // Somewhere this player's gate could lead.
  const gate = myGate(store, system);
  const point: GreatButton[] = gate && (mine || ally) && gate.to?.system !== system
    ? [{ label: `Point your gate here`, act: { do: 'point' }, enabled: true, why: `Your gate at ${store.nameOfSystem(gate.system)} will lead here once a ring stands, instead of ${gate.to ? `to ${store.nameOfSystem(gate.to.system)}` : 'nowhere'}` }]
    : [];

  if (!great) {
    const far = [...store.greats.values()].find(({ kind, to }) => kind === 'gate' && to?.system === system);
    if (far) return { title: `The ring of the gate at ${store.nameOfSystem(far.system)}`, text: !isFinished(far) ? 'It will lead here once it is finished.' : far.to!.opensAt !== null ? `Ready in ${formatCountdown(Math.max(0, far.to!.opensAt - now))}.` : works(store, far) ? 'Ships cross in moments.' : 'The gate is shut.', bar: null, tone: 'plain', buttons: point };
    if (mine && !myGreat(store) && hasGreatCity(store.worksAt(system))) {
      const dark = store.supplyOf(system) === 'dark';
      const why = dark ? 'This system has gone dark.' : contested ? 'Not while enemies are here.' : '';
      return {
        title: 'Begin a great work',
        text: `Your city is large enough. You can have one, in ${PARTS} parts of ${RESOURCES.map((resource) => `${PART_STOCK[resource]} ${resource}`).join(', ')} and ${PART_CREDITS} credits each. Everyone will see it.`,
        bar: null,
        tone: 'plain',
        buttons: [...GREAT_KINDS, ...(store.prototypes ? ['observatory' as const] : [])].filter((kind) => kind !== 'lighthouse' || store.season?.after !== 'break').map((kind) => ({ label: GREAT_INFO[kind].name, act: { do: 'begin', kind }, enabled: why === '', why: why || GREAT_INFO[kind].text, sure: `Begin ${oneGreat(kind)}?` })),
      };
    }
    return point.length > 0 ? { title: 'Your gate', text: `It stands at ${store.nameOfSystem(gate!.system)}${isFinished(gate!) ? '' : ', unfinished'}.`, bar: null, tone: 'plain', buttons: point } : null;
  }

  const { kind, parts, doneAt, hurt, mendsAt, to, open } = great;
  const buttons: GreatButton[] = [];
  const giving = store.you !== null && great.givers.includes(store.you);
  if (!isFinished(great) && (mine || ally)) buttons.push(giving ? { label: 'Stop sending materials', act: { do: 'aid', on: false }, enabled: true, why: 'Keep what is in your stores' } : { label: 'Send materials', act: { do: 'aid', on: true }, enabled: store.me?.capital != null, why: 'A freighter of yours takes them from your capital' });
  if (mine && kind === 'gate' && isFinished(great)) buttons.push({ label: open ? 'Keep it for allies' : 'Open it to everyone', act: { do: 'open', open: !open }, enabled: true, why: open ? 'Only you and your allies will be let through' : 'Anyone will be let through, your enemies too' });
  buttons.push(...point);
  if (mine) buttons.push({ label: 'Take it down', act: { do: 'dismantle' }, enabled: !contested, why: contested ? 'Not while enemies are here' : 'Nothing is given back', sure: 'Take it down for good?' });

  const whose = mine ? '' : holder === undefined ? ' Nobody holds it.' : '';
  let text: string;
  if (hurt) text = mendsAt === null ? `Out of action until somebody holds this system.` : `Out of action. Mends in ${formatCountdown(Math.max(0, mendsAt - now))}${contested ? ', once the enemies are gone' : ''}.`;
  else if (!isFinished(great)) {
    const next = `Part ${parts + 1}`;
    const short = totalOf(stillNeeded(great)) === 0;
    text = doneAt !== null ? `${next} is up in ${formatCountdown(Math.max(0, doneAt - now))}.${parts + 1 < PARTS && totalOf(great.stock) > 0 ? ` For the one after: ${partNeeds(great)}.` : ''}` : short ? `${next} waits for ${PART_CREDITS} credits.` : `${next} needs materials: ${partNeeds(great)}.`;
    if (great.givers.length === 0 && doneAt === null && !short) text += ' Nobody is sending any.';
  } else if (kind === 'gate') {
    text = !to ? (mine ? 'It leads nowhere yet. Choose a system of yours or an ally’s on the map, and point it there.' : 'It leads nowhere yet.')
      : to.opensAt !== null ? `The ring at ${store.nameOfSystem(to.system)} is ready in ${formatCountdown(Math.max(0, to.opensAt - now))}.`
      : works(store, great) ? `Leads to ${store.nameOfSystem(to.system)}, ${open ? 'and is open to everyone' : 'for its holder and their allies'}.` : `Shut: ${store.nameOfSystem(to.system)} is in other hands.`;
  } else if (kind === 'observatory') text = store.foresight !== null ? `It sees Tide ${store.tide?.n} coming from ${store.nameOfSystem(store.foresight)}.` : `${GREAT_INFO[kind].text}`;
  else text = kind === 'yard' && mine ? 'Choose Flagship above to build one.' : GREAT_INFO[kind].text;
  if (mine && greatInAction(great)) text += ` Uses ${usesText({ credits: GREAT_USES.credits * 60, fuel: GREAT_USES.fuel * 60 })} a minute.`;
  const brought = great.shares?.[store.you ?? ''] ?? 0;
  if (kind === 'observatory' && !mine && (giving || brought > 0)) text += brought >= SHARE_FROM ? ` You share its view.` : ` You share its view once you have sent ${SHARE_FROM - brought} more of anything.`;
  const others = great.builders.filter((name) => name !== store.players.get(holder ?? '')?.name);
  if (others.length > 0) text += ` ${isFinished(great) ? 'Built' : 'Being built'} with materials from ${inWords(others)}.`;
  return { title: `${isFinished(great) ? '' : 'Unfinished '}${isFinished(great) ? GREAT_INFO[kind].name : lower(kind)}`, text: text + whose, bar: isFinished(great) ? null : { parts, share: partShare(great, now, store.pace) }, tone: hurt ? 'hurt' : 'plain', buttons };
}

/** What a system has of one, in a few words for the list of what is there. Null if nothing. */
export function greatNote(store: GameStore, system: string): string | null {
  const great = store.greats.get(system);
  if (great) return `${isFinished(great) ? oneGreat(great.kind) : `${oneGreat(great.kind)} being built, ${great.parts} of ${PARTS} parts`}${great.hurt ? ', out of action' : ''}`;
  return null;
}

/** What is wrong with great works of this player's that they could do something about. */
export function greatAlerts(store: GameStore): Alert[] {
  const great = myGreat(store);
  if (!great) return [];
  const at = store.nameOfSystem(great.system);
  const name = lower(great.kind);
  if (great.hurt) return [{ key: `great|hurt|${great.system}`, tone: 'warn', title: `Your ${name} is out of action`, text: `At ${at}. ${great.mendsAt === null || great.mendsAt <= store.now() ? 'It mends once no enemies are there.' : `Mends in ${formatCountdown(great.mendsAt - store.now())}.`}`, system: great.system }];
  if (!isFinished(great) && great.doneAt === null && totalOf(stillNeeded(great)) === 0 && store.myCredits < PART_CREDITS) return [{ key: `great|credits|${great.system}`, tone: 'warn', title: `Your ${name} waits for credits`, text: `Part ${great.parts + 1} takes ${PART_CREDITS}. Its materials are all there.`, system: great.system }];
  if (great.kind === 'gate' && isFinished(great) && !great.to) return [{ key: `great|nowhere|${great.system}`, tone: 'info', title: 'Your gate leads nowhere yet', text: 'Choose a system of yours or an ally’s on the map, and point it there.' }];
  return [];
}

