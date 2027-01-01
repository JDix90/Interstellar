import { QUIET_MS, RAIDED_FROM, SEND_PRICE, SENT_FROM, paced, quietPrice, starvers, type RouteGraph } from '@galaxy/shared';
import { formatCountdown, formatSpan } from './format.ts';
import type { Goal } from './mission.ts';
import type { GameStore } from './store.ts';

// What can be done about a raider den here without a fight: see deals.ts in
// the shared rules. One button at a time, and only where the den matters to
// this player: where its raiders can get at something of theirs, or have
// already been paid.

export interface DenDeal {
  /** The button, if there is anything to press. `on` is who they would be sent at. */
  act: { kind: 'pay' | 'send'; label: string; enabled: boolean; on?: string } | null;
  note: string;
}

/** Whether there is a den at a system whose raiders might be talked to: not one that is a pirate's, nor where they want the system itself. */
const standing = (store: GameStore, system: string): boolean => store.raidersOf(system).den && store.lairAt(system) === null && !store.raidersHold(system) && store.piracy.mine === null;

/** The systems raiders from one can get to: itself, and those next to it. */
function reachOf(graph: RouteGraph, system: string): string[] {
  const i = graph.index.get(system);
  return i === undefined ? [] : [...new Set([system, ...graph.edges[i]!.map(({ to }) => graph.ids[to]!)])];
}

/** Somebody they could be sent at: no ally, about, and with something next door. */
function rivalBy(store: GameStore, graph: RouteGraph, system: string): { id: string; name: string } | null {
  const held = (id: string) => [...store.holdings.values()].filter((holder) => holder === id).length;
  for (const near of reachOf(graph, system)) {
    const holder = store.players.get(store.holdings.get(near) ?? '');
    if (holder && holder.id !== store.you && !store.me!.allies.includes(holder.id) && !holder.pirate && (holder.online || holder.bot) && held(holder.id) >= SENT_FROM) return holder;
  }
  return null;
}

/** What the card of a system says and offers about its raiders, to a player with so many ships there. */
export function denDeal(store: GameStore, graph: RouteGraph, system: string, ships: number): DenDeal | null {
  if (ships === 0 || !store.me || !standing(store, system)) return null;
  const left = store.quietFor(system);
  if (left > 0) {
    const rival = store.deals.get(system)?.sent ? null : rivalBy(store, graph, system);
    const note = `They leave you alone for ${formatCountdown(left)}, unless you fire on them.`;
    if (!rival) return { act: null, note };
    return {
      act: { kind: 'send', label: `Send them at ${rival.name} ${SEND_PRICE}`, enabled: store.myCredits >= SEND_PRICE, on: rival.id },
      note: `${note} If they are beaten, ${rival.name} hears who sent them.`,
    };
  }
  // They go for nobody who has next to nothing, nor for what they cannot get to.
  const held = [...store.holdings.values()].filter((holder) => holder === store.you).length;
  if (held < RAIDED_FROM || !reachOf(graph, system).some((near) => store.holdings.get(near) === store.you)) return null;
  // Whoever is starving them out has no need to.
  if (store.raidersOf(system).leavesAt !== undefined) return null;
  const price = quietPrice(held, store.deals.get(system)?.times ?? 0);
  return {
    act: { kind: 'pay', label: `Pay raiders ${price}`, enabled: store.myCredits >= price },
    note: `They then leave you alone for ${formatSpan(paced(QUIET_MS, store.pace))}.`,
  };
}

/** How its raiders are being starved out, if somebody's ships leave them nothing to live on. */
export function hungerLine(store: GameStore, system: string): string | null {
  const { left, leavesAt } = store.raidersOf(system);
  if (leavesAt === undefined) return null;
  return `The raiders here are going hungry: ${left > 1 ? 'one of them leaves' : left === 1 ? 'the last leaves' : 'they give up their den'} in ${formatCountdown(Math.max(0, leavesAt - store.now()))}.`;
}

/** How its raiders might be, as something to do at a free system whose people do not mind this player's ships. */
export function hungerGoal(store: GameStore, system: string, ships: number): Goal | null {
  const { left, leavesAt } = store.raidersOf(system);
  const people = store.peopleAt(system);
  if (ships === 0 || leavesAt !== undefined || !standing(store, system) || store.holdings.has(system) || !people || people.stance === 'enemy' || store.quietFor(system) > 0) return null;
  const need = starvers(left);
  return ships < need ? { text: 'Or starve them out from here', value: `takes ${need} ships`, state: 'extra' } : null;
}
