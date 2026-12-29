import { FIT_IDS, type Fit } from './fits.ts';
import type { StarSystem } from './schema.ts';
import { FIT_PART, PART_FIT, isPart, workPrice, type PartKind, type Price, type WorkKind } from './works.ts';

// What systems are good for. Each has an economy, listed among its facts, and
// each economy does one thing for whoever has it on their supply line: for
// every system their capital supplies, not only its own. What counts
// is only whether the system is linked, so cutting it off takes away what it
// gave until it is linked again. What players mine and grow there themselves is
// another matter: see works.ts.
//
// A player's supply line has the economies of the systems on it that they
// hold, and of those whose people are their allies. A yard that is not on it
// has only its own to work with.

/** Every economy, in the order the map generator picks from: changing it changes the map. */
export const ECONOMIES = ['Shipyards', 'Ore mining', 'Agriculture', 'Trade hub', 'Gas refining', 'Research', 'Banking', 'Salvage', 'Manufacturing', 'Fuel depots'] as const;
export type Economy = (typeof ECONOMIES)[number];

/** What a system lives by, or null if the map does not say or names something unknown. */
export function economyOf(system: Pick<StarSystem, 'facts'>): Economy | null {
  return ECONOMIES.find((economy) => economy === system.facts?.economy) ?? null;
}

/** How many of each economy a supply line has. */
export type Goods = Partial<Record<Economy, number>>;

/** Adds up the economies of some systems. */
export function goodsOf(economies: Iterable<Economy | null>): Goods {
  const goods: Goods = {};
  for (const economy of economies) {
    if (economy) goods[economy] = (goods[economy] ?? 0) + 1;
  }
  return goods;
}

/** The economies that make each fit cheaper, and what a shipyard needs before it can build it: any one of them will do. */
export const FIT_KIN: Record<Fit, readonly Economy[]> = {
  cutter: [],
  runner: ['Gas refining', 'Fuel depots'],
  lance: ['Research'],
  bulwark: ['Ore mining'],
  tender: ['Salvage'],
  rigger: [],
  flagship: [],
};

/** What to call a system with one of the economies that make something added to a shipyard cheaper. */
export const PART_SOURCE: Record<PartKind, string> = { armory: 'a research system', foundry: 'an ore mining system', workshop: 'a salvage system' };

export const isKin = (goods: Goods, fit: Fit): boolean => FIT_KIN[fit].some((economy) => (goods[economy] ?? 0) > 0);
/** What that takes off the price of a ship or a refit, and what is left of the price of what builds it. */
export const KIN_SHIP = 0.25;
export const KIN_PART = 0.5;
/** The share of its price that a fit costs. */
export const fitShare = (goods: Goods, fit: Fit): number => (isKin(goods, fit) ? 1 - KIN_SHIP : 1);

/** What a level of something costs where there are such goods to be had. */
export function priceAt(kind: WorkKind, level: number, goods: Goods): Price {
  const price = workPrice(kind, level);
  if (!isPart(kind) || !isKin(goods, PART_FIT[kind])) return price;
  return Object.fromEntries(Object.entries(price).map(([what, amount]) => [what, Math.round(amount * KIN_PART)])) as Price;
}

/** What the peoples of a system can build for their allies: what any shipyard can, and what they live by. They need no shipyard. */
export const peopleBuild = (own: Economy | null, fit: Fit): boolean => FIT_PART[fit] === null || isKin(goodsOf([own]), fit);

/** What each shipyard takes off the price of ships and refits, and each manufacturer off defences, and how many of each count. */
export const DISCOUNT = 0.1;
export const DISCOUNT_MOST = 3;
/** What each trade hub or bank adds to everything a player earns, and how many count. */
export const TRADE_BONUS = 0.05;
export const TRADE_MOST = 5;
/** How much longer each farming system makes reserves last, as a share of the usual time, and how many count. */
export const FARM_BONUS = 0.5;
export const FARM_MOST = 4;

const count = (most: number, ...of: (number | undefined)[]): number => Math.min(most, of.reduce<number>((sum, n) => sum + (n ?? 0), 0));

/** The share of its price that a ship or refit costs. */
export const shipShare = (goods: Goods): number => 1 - DISCOUNT * count(DISCOUNT_MOST, goods.Shipyards);
/** The share of its price that a defence level costs. */
export const defenceShare = (goods: Goods): number => 1 - DISCOUNT * count(DISCOUNT_MOST, goods.Manufacturing);
/** What a player's earnings are multiplied by. */
export const tradeShare = (goods: Goods): number => 1 + TRADE_BONUS * count(TRADE_MOST, goods['Trade hub'], goods.Banking);
/** What the time a system can run on its reserves is multiplied by. */
export const reserveShare = (goods: Goods): number => 1 + FARM_BONUS * count(FARM_MOST, goods.Agriculture);

const percent = (share: number): string => `${Math.round(Math.abs(share) * 100)}%`;

/** What each economy does for a supply line it is on, in a sentence. */
export const ECONOMY_GIFT: Record<Economy, string> = {
  Shipyards: `Ships and refits cost ${percent(DISCOUNT)} less, for up to ${DISCOUNT_MOST} shipyards.`,
  'Ore mining': 'Foundries cost half, and Bulwarks a quarter less.',
  Agriculture: `Systems cut off last ${percent(FARM_BONUS)} longer on their reserves, for up to ${FARM_MOST} farming systems.`,
  'Trade hub': `Everything you earn rises by ${percent(TRADE_BONUS)}, for up to ${TRADE_MOST} trade hubs and banks.`,
  'Gas refining': 'Runners cost a quarter less.',
  Research: 'Armories cost half, and Lances a quarter less.',
  Banking: `Everything you earn rises by ${percent(TRADE_BONUS)}, for up to ${TRADE_MOST} trade hubs and banks.`,
  Salvage: 'Repair works cost half, and Tenders a quarter less.',
  Manufacturing: `Defences cost ${percent(DISCOUNT)} less, for up to ${DISCOUNT_MOST} manufacturers.`,
  'Fuel depots': 'Runners cost a quarter less.',
};

/** A player's supply line: the systems on it, and what its economies add up to. */
export interface SupplyLine {
  systems: ReadonlySet<string>;
  goods: Goods;
}

/** Works out a supply line from the systems on it. An economy counts only where `worksFor` says so: at the player's own systems and at allied peoples'. */
export function supplyLine(systems: ReadonlySet<string>, economyAt: (system: string) => Economy | null, worksFor: (system: string) => boolean): SupplyLine {
  return { systems, goods: goodsOf([...systems].filter(worksFor).map(economyAt)) };
}

/** What there is to work with at one system: the whole supply line's goods if it is on it, and its own economy in any case. */
export function goodsAt(line: SupplyLine | undefined, system: string, own: Economy | null, worksFor: boolean): Goods {
  if (!line?.systems.has(system)) return goodsOf([own]);
  if (!own || worksFor) return line.goods;
  return { ...line.goods, [own]: (line.goods[own] ?? 0) + 1 };
}

/** What a supply line gives, as short phrases. Empty if it gives nothing. */
export function goodsText(goods: Goods, nameOf: (fit: Fit) => string): string[] {
  const text = FIT_IDS.filter((fit) => isKin(goods, fit)).map((fit) => `${nameOf(fit)}s ${percent(KIN_SHIP)} cheaper`);
  if (shipShare(goods) < 1) text.push(`ships ${percent(1 - shipShare(goods))} cheaper`);
  if (defenceShare(goods) < 1) text.push(`defences ${percent(1 - defenceShare(goods))} cheaper`);
  if (tradeShare(goods) > 1) text.push(`earnings up ${percent(tradeShare(goods) - 1)}`);
  if (reserveShare(goods) > 1) text.push(`reserves last ${percent(reserveShare(goods) - 1)} longer`);
  return text;
}
