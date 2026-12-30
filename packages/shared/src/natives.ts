import type { Fit } from './fits.ts';
import { shipShare, fitShare, type Economy, type Goods } from './economy.ts';
import { REFIT_COST } from './fits.ts';
import { shipCost } from './game.ts';
import { REACHES } from './reach.ts';
import { createRng, hashString } from './rng.ts';

// The peoples of the free systems. Each system that nobody has taken is home
// to one, seeded from the map, and its wardens are theirs. What a people make
// of a pilot is that pilot's own affair: they may be one's allies, another's
// enemies, and not care about a third.
//
// It rests on trust. A people start out warm, wary or hostile to everyone.
// Clearing raiders from their outskirts and giving them credits earns trust;
// attacking them loses it all. Below nothing they are enemies, and their
// wardens fire on sight. At ALLY_TRUST they are allies. Taking their system
// means destroying their wardens, whatever they thought of you before.

/** Trust at which a people become a pilot's allies. It rises no further. */
export const ALLY_TRUST = 10;
/**
 * Traders come to trust those who protect them more than any gift can buy: see
 * pleas.ts. At this much they are partners, and send a freighter of their own.
 */
export const PARTNER_TRUST = 20;
/** The most a people of a craft can come to trust anyone. */
export const mostTrust = (craft: Craft): number => (craft === 'traders' ? PARTNER_TRUST : ALLY_TRUST);
/** How much of one resource partners send at a time: whichever their partner has least of. */
export const PARTNER_LOAD = 45;
/** How long they take to gather it, stretched by the game's pace. */
export const PARTNER_GATHER_MS = 100_000;

/** Trust of a people in someone who has attacked them. */
export const GRUDGE_TRUST = -12;
/** Trust earned by destroying a raider in a people's outskirts, and by destroying the raiders' den. */
export const RAIDER_TRUST = 2;
export const DEN_TRUST = 8;
/** What a gift costs, and the trust it earns. Enemies accept none. */
export const GIFT_COST = 40;
export const GIFT_TRUST = 3;

/** What allied traders pay, as a share of what holding their system would. */
export const TRADE_SHARE = 0.5;
/** What a ship costs when allied shipwrights build it, as a share of its price. */
export const SHIPWRIGHT_SHARE = 0.75;
/** Hull mended each second for ships docked with allies, once they have gone a while without being hit. */
export const ALLY_REPAIR_RATE = 12;

export type Craft = 'traders' | 'shipwrights' | 'wayfarers';
export type Stance = 'ally' | 'neutral' | 'enemy';

/** What each kind of people does for its allies, beyond what every ally does. */
export const CRAFT_GIFT: Record<Craft, string> = {
  traders: 'They pay you half of what holding their system would.',
  shipwrights: 'They build ships for three quarters of the price.',
  wayfarers: 'They show you every structure in the outskirts here and in systems one step away.',
};

export interface People {
  craft: Craft;
  /** How they take to strangers, from 0 for the warmest to 1: see trustOf(). */
  temper: number;
  /** Their trust in a pilot they know nothing of, whose home is near. */
  trust: number;
}

/** What a people are goes by what their system lives by. */
const CRAFT_OF: Record<Economy, Craft> = {
  Shipyards: 'shipwrights',
  Manufacturing: 'shipwrights',
  'Ore mining': 'shipwrights',
  'Trade hub': 'traders',
  Banking: 'traders',
  Agriculture: 'traders',
  Research: 'wayfarers',
  Salvage: 'wayfarers',
  'Gas refining': 'wayfarers',
  'Fuel depots': 'wayfarers',
};

/**
 * What a people of a given temper think of a player to begin with. Near that
 * player's home a quarter are warm to them, two fifths wary and the rest
 * hostile, and further out more are hostile: see reach.ts.
 */
export const trustOf = (temper: number, reach = 0): number => (temper < REACHES[reach]!.warm ? 7 : temper < REACHES[reach]!.wary ? 0 : -6);

/** The people of a system: the same every time, for a given map. Without an economy to go by, their craft is seeded too. */
export function peopleOf(seed: number, systemId: string, economy: Economy | null): People {
  const rng = createRng((hashString(`people|${systemId}`) ^ seed) >>> 0);
  const seeded = (['traders', 'shipwrights', 'wayfarers'] as const)[rng.int(3)]!;
  const craft = economy ? CRAFT_OF[economy] : seeded;
  const temper = rng.next();
  return { craft, temper, trust: trustOf(temper) };
}

/** Whether a people of a craft who trust somebody so much are their partners. */
export const arePartners = (craft: Craft, trust: number): boolean => craft === 'traders' && trust >= PARTNER_TRUST;

export const stanceAt = (trust: number): Stance => (trust < 0 ? 'enemy' : trust >= ALLY_TRUST ? 'ally' : 'neutral');

/** What a people are to a pirate: never allies, and those where the pirate's den is let it be. */
export const stanceToPirate = (stance: Stance, home: boolean): Stance => (home || stance === 'ally' ? 'neutral' : stance);

/** Price of a player's next ship, built by the people named, or in a held system (null), with the goods to be had there. */
export const shipPrice = (fleetSize: number, builders: Craft | null, goods: Goods, fit: Fit = 'cutter'): number => Math.round(shipCost(fleetSize) * (builders === 'shipwrights' ? SHIPWRIGHT_SHARE : 1) * shipShare(goods) * fitShare(goods, fit));

/** Price of changing a ship's fit, in the same places. */
export const refitPrice = (builders: Craft | null, goods: Goods, fit: Fit = 'cutter'): number => Math.round(REFIT_COST * (builders === 'shipwrights' ? SHIPWRIGHT_SHARE : 1) * shipShare(goods) * fitShare(goods, fit));

/** What a people think of a player, where that is not what the map seeds. */
export interface Trust {
  system: string;
  trust: number;
}
