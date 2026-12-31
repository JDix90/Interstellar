import { FIT_IDS, FITS, type Fit } from './fits.ts';
import { personName } from './governors.ts';
import { createRng, hashString } from './rng.ts';
import { RESOURCES, type Resource } from './works.ts';

// What there is to settle at the signals that are not fights (see signals.ts):
// a ship that needs fuel, two crews and one wreck, a door, a market. A pilot
// flies up to whoever is there, hears what they have to say, and chooses. What
// they choose may be heard of again a while later: see Sequel.
//
// Whatever anyone says here is worked out from the map and the signal, on the
// server only: a pilot is told it once they have been near enough to hear.

/** Something a pilot can say or do there. */
export interface Reply {
  id: string;
  label: string;
  /** What it costs or brings, in a word or two. */
  note?: string;
  /** Why it cannot be done just now, if it cannot. */
  not?: string;
}

/** What a pilot has heard at a signal, and what they can do about it. */
export interface Talk {
  /** `at` is the number of the structure whoever says it is at. */
  lines: { who: string; text: string; at?: number }[];
  replies: Reply[];
}

/** How long a ship has to stay beside someone to hear them out, or beside a wreck to look it over, in milliseconds. */
export const HAIL_MS = 2000;
export const LOOK_MS = 5000;

const rngFor = (what: string, seed: number, id: string) => createRng((hashString(`${what}|${id}`) ^ seed) >>> 0);

// A ship adrift.

/** What they ask for, what stripping them brings, and what those they get home to think of whoever helped, or did not. */
export const ADRIFT = { fuel: 60, strip: 150, thanks: 120, trust: 6, shame: 5 };

const PLEAS = [
  'We had fuel for one jump. That was four jumps ago.',
  'We put out every lamp but one, to keep the air going. Is that a ship?',
  'Three of us were flying together when the sky went dark. We are the one that turned back.',
  'We sleep by turns, so that somebody is always at the window. You are the first in nineteen days.',
  'We are not asking you to stay. Only for enough to get home.',
];
export function adriftAt(seed: number, id: string): { who: string; text: string } {
  const rng = rngFor('adrift', seed, id);
  return { who: personName(rng), text: PLEAS[rng.int(PLEAS.length)]! };
}

// Two crews and one wreck. Each says it is theirs, and what is on it shows which of them is lying.

export const RIVALS = { pay: 160, share: 140, fuel: 80, trust: 4, shame: 4 };

const CASES: readonly { truth: string; lie: string; clue: string }[] = [
  { truth: 'She was ours. We had her full of ore when the raiders caught us.', lie: 'She was ours. She was carrying fuel, and we want it back.', clue: 'The hold is open to the dark. Everything in it is red with ore dust.' },
  { truth: 'Raiders did this four days ago. We have only now got back to her.', lie: 'Raiders did this an hour ago. We saw them off ourselves.', clue: 'There is frost inside the burns. This was done days ago.' },
  { truth: 'Nine of our people were on her. We came to bring them home.', lie: 'She was empty when we found her. That makes her ours.', clue: 'Nine names are painted by the airlock. The suits under them are gone.' },
  { truth: 'We took her engine out to mend it, and have come back with it.', lie: 'They shot her engine out. We watched them do it.', clue: 'The engine was taken out with tools. Every bolt is in a tray.' },
  { truth: 'She was too near when a Tide came through. We have been looking for her since.', lie: 'Raiders had her. We won her back from them.', clue: 'There is not a burn on her. Everything loose inside has been sorted, by size.' },
];

export interface Rivals {
  /** The two crews, by who speaks for them, and what each says. */
  crews: [{ who: string; text: string }, { who: string; text: string }];
  /** What there is to see on the wreck, and which of them it bears out. */
  clue: string;
  honest: 0 | 1;
}
export function rivalsAt(seed: number, id: string): Rivals {
  const rng = rngFor('rivals', seed, id);
  const { truth, lie, clue } = CASES[rng.int(CASES.length)]!;
  const honest = rng.int(2) as 0 | 1;
  const first = personName(rng);
  let second = personName(rng);
  while (lastName(second) === lastName(first)) second = personName(rng);
  return { crews: [{ who: first, text: honest === 0 ? truth : lie }, { who: second, text: honest === 1 ? truth : lie }], clue, honest };
}
export const lastName = (who: string): string => who.split(' ').at(-1)!;

// The door. It lets one ship in, and only when that one is alone.

/** How long a ship is gone, how far off a pilot's others have to be, and how near it the one has to be. */
export const DOOR = { insideMs: 24_000, clear: 40, reach: 12, stock: 120, near: 6 };
/** How often a ship that goes in is not seen again: once in this many times. */
export const DOOR_KEEPS = 8;
/**
 * lost: it does not come back.
 * changed: it comes back as a ship of another kind.
 * laden: it comes back with a full hold.
 * wise: it comes back with charts.
 * nothing: it comes back.
 */
export type DoorFate = 'lost' | 'changed' | 'laden' | 'wise' | 'nothing';
/** What becomes of a ship that goes in, given its luck, from 0 to 1. */
export const doorFate = (luck: number): DoorFate => (luck < 1 / DOOR_KEEPS ? 'lost' : luck < 0.4 ? 'changed' : luck < 0.65 ? 'laden' : luck < 0.9 ? 'wise' : 'nothing');
/** What a ship that went in as one kind may come out as, given its luck. */
export function changedInto(fit: Fit, luck: number): Fit {
  const others = FIT_IDS.filter((other) => other !== fit && other !== 'cutter');
  return others[Math.floor(luck * others.length) % others.length]!;
}

// A drifting market. One trade each.

export type OfferId = 'sell' | 'buy' | 'ship' | 'charts';
export interface Offer {
  id: OfferId;
  label: string;
  /** What it costs. */
  price: { credits?: number } & Partial<Record<Resource, number>>;
  /** What it brings. */
  credits?: number;
  stock?: Partial<Record<Resource, number>>;
  fit?: Fit;
}
/** How many systems near by its charts are of. */
export const MARKET_CHARTS = 8;

const GREETINGS = [
  'We never stop anywhere twice. One trade each, and then we were never here.',
  'We follow a little way behind the Tide. It takes the ships. It has no use for what is in them.',
  'Everything here belonged to somebody. Nobody has ever asked us for it back.',
  'One trade. After that the lamps go out, and so do we.',
];

export function marketAt(seed: number, id: string): { who: string; text: string; offers: Offer[] } {
  const rng = rngFor('market', seed, id);
  const wanted = RESOURCES[rng.int(RESOURCES.length)]!;
  const rest = RESOURCES.filter((resource) => resource !== wanted);
  const had = rest[rng.int(rest.length)]!;
  const fits = FIT_IDS.filter((fit) => fit !== 'cutter');
  const fit = fits[rng.int(fits.length)]!;
  return {
    who: personName(rng),
    text: GREETINGS[rng.int(GREETINGS.length)]!,
    offers: [
      { id: 'sell', label: `Sell 150 ${wanted}`, price: { [wanted]: 150 }, credits: 190 + 10 * rng.int(4) },
      { id: 'buy', label: `Buy 250 ${had}`, price: { credits: 90 + 10 * rng.int(4) }, stock: { [had]: 250 } },
      rng.int(2) === 0 ? { id: 'ship', label: `Buy a ${FITS[fit].name}`, price: { credits: 110 + 10 * rng.int(4) }, fit } : { id: 'charts', label: 'Buy charts', price: { credits: 60 } },
    ],
  };
}

// The listening post, and the raiders' courier.

/** How many systems round the post it tells of. */
export const POST_HEARS = 10;
/** What a courier has on it, and how many systems round about whose dens it was carrying orders to. */
export const COURIER = { credits: 140, near: 24, dens: 3 };

/**
 * What a choice leads to a while later.
 * helped: the ship that was given fuel has got home.
 * robbed: the ship that was stripped was found by somebody else.
 * backed: the crew that was backed was telling the truth.
 * fooled: it was not.
 */
export type SequelKind = 'helped' | 'robbed' | 'backed' | 'fooled';
export const SEQUEL_KINDS: readonly SequelKind[] = ['helped', 'robbed', 'backed', 'fooled'];
export interface Sequel {
  id: string;
  player: string;
  kind: SequelKind;
  /** Whoever it was. */
  who: string;
  /** The system the signal was near. */
  base: string;
  at: number;
}
/** How long it takes to come round. Stretched by the game's pace. */
export const SEQUEL_MS = { soonest: 7 * 60_000, latest: 14 * 60_000 };
