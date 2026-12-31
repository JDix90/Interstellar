import { FIT_IDS, type Fit } from './fits.ts';
import type { Point } from './field.ts';
import { packOf, type Outskirts, type SiteKind, type SitePlan } from './outskirts.ts';
import { createRng, hashString } from './rng.ts';

// Signals: something strange picked up from the empty space between the lanes.
// One shows on everyone's map for a few minutes, with the time it has left but
// not what it is. A sensor array nearby tells its owner that; anyone else has
// to send ships and look. What is there is flown and fought for by hand, like
// the outskirts of a system, and is gone when the signal fades.

/**
 * graves: a dead fleet. Many derelicts, and a few raiders picking at them.
 * ark: sleeping settlers, with raiders circling in. It wakes if a ship stays beside it.
 * vault: sealed, until a Cutter scans it.
 * lost: a ship with no crew, which can be brought back to life.
 * muster: a trap. A den with guns and a full crew.
 * remnant: something the Tide left, with breakers round it.
 * heart: the Heart of the Tide, at the end of a season (see story.ts). It is not picked up like the others.
 *
 * And those that are not won by fighting. What is said and chosen there is in encounters.ts.
 * adrift: a ship out of fuel, whose crew ask for some.
 * rivals: two crews and one wreck. Each says it is theirs.
 * door: it lets one ship in, alone.
 * post: a listening post, which can be heard only by keeping quite still.
 * market: traders who are never in one place twice.
 * courier: a raider who does not fight, but runs.
 */
export type SignalKind = 'graves' | 'ark' | 'vault' | 'lost' | 'muster' | 'remnant' | 'heart' | 'adrift' | 'rivals' | 'door' | 'post' | 'market' | 'courier';
export const SIGNAL_KINDS: readonly SignalKind[] = ['graves', 'ark', 'vault', 'lost', 'muster', 'remnant', 'adrift', 'rivals', 'door', 'post', 'market', 'courier'];
/** How many others are picked up before one kind comes round again, at the least. */
export const SIGNAL_VARIETY = 7;
/** Those where there is something to choose. */
export const TALKING_SIGNALS: ReadonlySet<SignalKind> = new Set<SignalKind>(['adrift', 'rivals', 'door', 'market']);

export interface Signal {
  id: string;
  /** Where it is on the map, in grid coordinates. */
  gx: number;
  gy: number;
  /** The system nearest to it, which ships reach it from and go back to. */
  base: string;
  startedAt: number;
  /** When it fades. */
  until: number;
}

export const isSignal = (id: string): boolean => id.startsWith('x_');

/** How long a signal lasts, and how long there is between one and the next. Both are stretched by the game's pace. */
export const SIGNAL_MS = 5 * 60_000;
export const SIGNAL_GAP = { soonest: 90_000, latest: 210_000 };
/** With nothing more to be had there, it fades this soon. Not stretched: it is time to look round and leave. */
export const SIGNAL_LINGER_MS = 20_000;
/** How many there can be at once, by how many players there are. */
export const mostSignals = (players: number): number => Math.min(4, 1 + Math.floor(players / 3));

/** How long a ship has to stay beside each of these, in milliseconds. */
export const ARK_MS = 20_000;
export const VAULT_MS = 5000;
export const LOST_MS = 10_000;
/** And how long all of a pilot's ships have to keep still, with one of them beside a listening post. */
export const POST_MS = 14_000;

/** What an ark brings when none of a pilot's cities can grow. */
export const ARK_CREDITS = 250;
/** How much of each resource is in a vault. */
export const VAULT_STOCK = 200;
/** What raiders gathered at a muster have hoarded. */
export const MUSTER_CREDITS = 300;
export const MUSTER_STOCK = 80;
/** How many raiders are inside their den. */
export const MUSTER_CREW = 10;
/** How many breakers so many ships find round what is left of a Tide: a few, or enough to be a match for them. */
export const remnantFor = (ships: number): number => Math.min(MOST_REMNANT, Math.max(REMNANT.breakers, Math.round(ships * 1.35) + 1));
const MOST_REMNANT = 14;
/** What the Tide left, and how many breakers are round it at least. */
export const REMNANT = { breakers: 4, credits: 250, renown: 2 };

export const SIGNAL_INFO: Record<SignalKind, { name: string; text: string }> = {
  graves: { name: 'Dead fleet', text: 'Many derelicts, and raiders picking at them. Strip each one for credits.' },
  ark: { name: 'Drifting ark', text: 'Settlers asleep, with raiders closing in. Keep a ship beside it until they wake, and one of your cities grows a level.' },
  vault: { name: 'Sealed vault', text: 'It holds a large store of ore, fuel and food. Only a Cutter beside it can open it.' },
  lost: { name: 'Lost ship', text: 'A ship without a crew. Keep a ship beside it to bring it back to life, and it is yours.' },
  muster: { name: 'Raider muster', text: 'A trap: a den with guns and a full crew. Destroy it for what they have hoarded.' },
  heart: { name: 'The Heart of the Tide', text: 'Everything the Tide does begins here. Beat its Breakers and keep ships beside it to add weight to the ending you back.' },
  adrift: { name: 'Ship adrift', text: 'One lamp is lit, and somebody is calling. Bring a ship beside it to hear them.' },
  rivals: { name: 'Two crews', text: 'Each says the wreck is theirs. Hear them both, look the wreck over, and back one.' },
  door: { name: 'The door', text: 'It lets one ship in, alone. Most come back mended, and changed or carrying something. About one in eight does not come back.' },
  post: { name: 'Listening post', text: 'From here you can hear everything nearby, if nothing of yours is moving. Keep still, and the raiders flying past will not see you either.' },
  market: { name: 'Drifting market', text: 'Traders who are never in one place twice. Bring a ship beside them for one trade.' },
  courier: { name: 'Raider courier', text: 'It will not fight. It runs. Catch it for what it is carrying, and where it was taking it.' },
  remnant: { name: 'Tide remnant', text: 'Breakers round something the Tide left. Recover it for credits and Renown.' },
};

const around = (at: Point, radius: number, angle: number): Point => ({ x: at.x + Math.cos(angle) * radius, y: at.y + Math.sin(angle) * radius });
const loop = (at: Point, radius: number, from: number, count = 6): Point[] => Array.from({ length: count }, (_, i) => around(at, radius, from + (i * Math.PI * 2) / count));

/** Where what a signal is about lies, measured from where ships arrive. */
export function signalHeart(seed: number, id: string): Point {
  const rng = createRng((hashString(`signal|${id}`) ^ seed) >>> 0);
  return around({ x: 0, y: 0 }, rng.range(118, 150), rng.range(0, Math.PI * 2));
}

/** What lies at a signal: the same for everyone who goes there. Ships arrive out of sight of it, but always hear which way it is. */
export const signalPlan = (seed: number, id: string, kind: SignalKind): Outskirts => ({ ...layOut(seed, id, kind), carries: true, pack: packOf(seed, id) });

function layOut(seed: number, id: string, kind: SignalKind): Outskirts {
  const heart = signalHeart(seed, id);
  const rng = createRng((hashString(`signal|${kind}|${id}`) ^ seed) >>> 0);
  const turn = rng.range(0, Math.PI * 2);
  const site = (n: number, what: SiteKind, at: Point, worth = 0): SitePlan => ({ id: n, kind: what, ...at, worth });
  switch (kind) {
    case 'graves':
      return {
        sites: Array.from({ length: 6 }, (_, i) => site(i, 'derelict', around(heart, i === 0 ? 0 : rng.range(22, 34), turn + (i * Math.PI * 2) / 5), 30 + 5 * rng.int(5))),
        raiders: [loop(heart, 26, turn), loop(heart, 26, turn + 2), loop(heart, 14, turn + 4)],
      };
    case 'ark':
      // They come in from a long way off, pass close by it and go out again.
      return { sites: [site(0, 'ark', heart)], raiders: [0, 1, 2].map((n) => [70, 45, 12, 12, 45].map((radius, i) => around(heart, radius, turn + n * 2.1 + (i > 2 ? 1.4 : 0)))) };
    case 'vault':
      return { sites: [site(0, 'vault', heart)], raiders: [loop(heart, 30, turn), loop(heart, 30, turn + Math.PI)] };
    case 'lost':
      return { sites: [site(0, 'hulk', heart)], raiders: [loop(heart, 34, turn), loop(heart, 34, turn + Math.PI)] };
    case 'muster':
      return { sites: [site(0, 'den', heart)], raiders: [loop(heart, 20, turn), loop(heart, 20, turn + 2), loop(heart, 20, turn + 4)] };
    case 'heart':
      return { sites: [site(0, 'heart', heart)], raiders: [] };
    case 'remnant':
      return { sites: [], raiders: [] };
    case 'adrift':
      return { sites: [site(0, 'adrift', heart)], raiders: [] };
    case 'rivals':
      // The wreck lies between them, a little to one side, so that nobody is on the way to it.
      return { sites: [site(0, 'claim', heart), site(1, 'crew', around(heart, 32, turn)), site(2, 'crew', around(heart, 32, turn + 2.4))], raiders: [] };
    case 'door':
      return { sites: [site(0, 'door', heart)], raiders: [] };
    case 'market':
      return { sites: [site(0, 'market', heart)], raiders: [] };
    case 'post':
      // They come by it at the end of each round, one from either side.
      return { sites: [site(0, 'post', heart)], raiders: [loop(around(heart, 46, turn), 40, turn, 8), loop(around(heart, 46, turn + Math.PI), 40, turn + Math.PI, 8)], hush: true };
    case 'courier':
      return { sites: [], raiders: [loop(heart, 50, turn, 8)], flees: true };
  }
}

/** What a lost ship is: any kind but the plainest. */
export function lostFit(seed: number, id: string): Fit {
  const fits = FIT_IDS.filter((fit) => fit !== 'cutter');
  return fits[hashString(`lost|${id}|${seed}`) % fits.length]!;
}

/**
 * What may come with a signal worth having. Raiders pick them up too.
 * followed: some come in a little after whoever gets there first.
 * trap: a great many were there all along, and show themselves once a ship is close to what it came for.
 */
export type Hazard = 'followed' | 'trap';
/** How likely each is at a signal that is not a fight already, by how far from home it is (see REACHES). */
const TRAPPED = [0.12, 0.17, 0.22, 0.3];
const FOLLOWED = [0.3, 0.33, 0.36, 0.4];
export const RISKY_SIGNALS: ReadonlySet<SignalKind> = new Set<SignalKind>(['graves', 'ark', 'vault', 'lost']);
/** Nobody is after a pilot with fewer systems than this. */
export const HAZARD_FROM = 2;
/** What comes with a signal, given the luck it was made with, from 0 to 1. */
export function hazardOf(kind: SignalKind, luck: number, reach: number, systems: number): Hazard | null {
  if (!RISKY_SIGNALS.has(kind) || systems < HAZARD_FROM) return null;
  return luck < TRAPPED[reach]! ? 'trap' : luck < TRAPPED[reach]! + FOLLOWED[reach]! ? 'followed' : null;
}

/** How many raiders so many ships find lying in wait: enough to be a match for them, or a reason to leave. */
export const ambushFor = (ships: number): number => Math.min(16, Math.max(4, Math.round(ships * 1.1) + 1));
/** How many follow them in. */
export const followersFor = (ships: number, reach: number): number => Math.min(7, 3 + Math.floor(ships / 4) + Math.floor(reach / 2));
/** How soon after the first ship. Not stretched by the game's pace, like all flying by hand. */
export const FOLLOW_MS = { soonest: 15_000, latest: 30_000 };
/** How close to what it came for a ship has to be for a trap to close. */
export const TRAP_RADIUS = 40;
/** What there is to be had for destroying all of them, beyond the price on each. */
export const HAZARD_PRIZE: Record<Hazard, number> = { followed: 60, trap: 180 };
export const HAZARD_TEXT: Record<Hazard, string> = {
  followed: 'Raiders nearby have heard it too, and will follow whoever goes.',
  trap: 'A large band of raiders is lying in wait there.',
};
