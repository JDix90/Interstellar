import { BREAKER } from './breakers.ts';
import { BATTERY } from './defences.ts';
import { FITS, FIT_IDS, SCREENS, SIEGE_DAMAGE, TENDER_UNDER_FIRE, isFit, mends, type Fit } from './fits.ts';
import { DEN, RAIDER } from './outskirts.ts';
import { RAIDERS, RAIDER_KINDS, isRaider, type RaiderCraft } from './raiders.ts';
import { PATROL } from './patrols.ts';
import { FORTRESS } from './stations.ts';
import { RISEN_GUNS, RISEN_HULL } from './unrest.ts';
import { WARDENS, WARDEN_KINDS, wardenNames, type WardenKind } from './wardens.ts';
import { wildWarden } from './wild.ts';

// How a battle is settled when nobody flies it: convoys that meet on the way,
// and ships whose pilot, having reached an enemy's system, would rather leave
// them to it than take command. The server works out the whole battle at
// once, from what each ship, battery or warden is and the damage it already has. There is no chance in it: the same
// two convoys always end the same way.
//
// The two sides close from a distance, so the longest guns fire first. Each
// side fires together at one enemy at a time, bulwarks first and then the
// ship nearest to breaking, and a tender mends its worst-hurt fellow ship. A
// convoy that is down to half its ships breaks off with what is left. A ship
// on its own has nothing left to save, and fights on until one side is gone.
// Ships that defend a system hold on past half if that keeps the enemy off,
// and otherwise leave the rest to whatever cannot leave: see defend().

/** How far apart two convoys are when they sight each other, and how fast they close, a second. */
const SIGHT = 40;
const CLOSING = 3.2;
/** A battle nobody has won after this many seconds is broken off by both sides. */
const LONGEST = 300;

/** What can fight a battle: ships by their fit, wardens by their kind, batteries, fortresses, raiders and their dens, the ships and worlds of a system that has risen, and the Tide's breakers. */
export type Combatant = Fit | WardenKind | 'patrol' | 'battery' | 'fortress' | 'breaker' | RaiderCraft | 'den' | 'rebel' | 'world';

const statsOf = (kind: Combatant): { hull: number; damage: number; range: number } => (kind === 'battery' ? BATTERY : kind === 'patrol' ? PATROL : kind === 'fortress' ? FORTRESS : kind === 'breaker' ? BREAKER : isRaider(kind) ? RAIDERS[kind] : kind === 'rebel' ? RAIDER : kind === 'world' ? { hull: RISEN_HULL, ...RISEN_GUNS } : kind === 'den' ? DEN : isFit(kind) ? FITS[kind] : WARDENS[kind]);
/** What one has when it is whole. */
export const hullOf = (kind: Combatant): number => statsOf(kind).hull;
/** What one fighter deals each second: a wild system's wardens hit harder than others of their kind. */
const damageOf = ({ fit, wild, tough }: Fighter): number => (wild ? wildWarden(statsOf(fit)) : statsOf(fit)).damage * (tough?.damage ?? 1);

/** What stands still, which a flagship hits harder. */
const STANDING: ReadonlySet<Combatant> = new Set<Combatant>(['battery', 'fortress', 'den', 'world']);

export interface Fighter {
  id: string;
  fit: Combatant;
  hull: number;
  /** Whether it is a warden of a wild system. */
  wild?: boolean;
  /** How much more it takes to destroy, and how much harder it hits, for being far from the other side's home: see reach.ts. */
  tough?: { hull: number; damage: number };
  /** What it is told of as, if that is not simply what it is: a raider so many levels up. */
  as?: Combatant;
  /** For one that joins a battle already going on: after how many seconds, and what it is inside until then. If that is destroyed first, it never joins. */
  joins?: { after: number; from?: string };
}

/** One side of a battle, for telling its owner what happened. */
export interface Force {
  /** What it consisted of, and what of that it lost. */
  ships: Combatant[];
  lost: Combatant[];
  /** Damage it could deal each second, and the hull it had, at the start. */
  guns: number;
  hull: number;
  /** The hull left to the ships that came through. */
  hullLeft: number;
  /** Whether it broke off and turned back. */
  fled: boolean;
}

export interface BattleResult {
  /** Hull left to each ship that came through, or never had to join in, by its id. */
  left: Map<string, number>;
  a: Force;
  b: Force;
}

/** Whether a convoy gets past another without a fight: runners do, unless there are runners among those they meet. */
export const slipsPast = (convoy: readonly Fit[], other: readonly Fit[]): boolean => convoy.every((fit) => fit === 'runner') && !other.includes('runner');

/**
 * Settles a battle. With `stand` 'both' neither side breaks off, for when
 * there is nowhere to go; with 'b' only the second fights to the end, for
 * defenders in their own system. The `leaving`, all of one side, get away once
 * half of them are lost, and the rest of that side fights on without them.
 */
export function settleBattle(a: readonly Fighter[], b: readonly Fighter[], stand: 'both' | 'b' | null = null, leaving: ReadonlySet<string> = new Set()): BattleResult {
  // Toughness is worked out as hull it has more of, and taken off again at the end.
  const [before, against] = [a, b].map((side) => side.map((ship) => ({ ...ship, hull: ship.hull * (ship.tough?.hull ?? 1) }))) as [Fighter[], Fighter[]];
  const sides = [before, against].map((side) => side.map((ship) => ({ ...ship })));
  const [first, second] = sides as [Fighter[], Fighter[]];
  let round = 0;
  /** Those that were still inside something when it was destroyed. */
  const buried = new Set<Fighter>();
  /** Those that have got away. */
  const away = new Set<Fighter>();
  const waiting = (ship: Fighter) => ship.joins !== undefined && round < ship.joins.after;
  const standing = (side: Fighter[]) => side.filter((ship) => ship.hull > 0 && !away.has(ship));
  const alive = (side: Fighter[]) => standing(side).filter((ship) => !waiting(ship));
  /** Loses whatever is inside something that has been destroyed. */
  const bury = (side: Fighter[]) => {
    for (const ship of standing(side)) {
      if (!waiting(ship) || ship.joins!.from === undefined || side.some((other) => other.id === ship.joins!.from && other.hull > 0)) continue;
      ship.hull = 0;
      buried.add(ship);
    }
  };
  /** Whether a side is out of the battle, with nobody left and nobody still to come. */
  const over = (side: Fighter[]) => alive(side).length === 0 && !standing(side).some((ship) => waiting(ship));
  const beaten = (side: Fighter[]) => alive(side).length <= side.length / 2;
  /** Has those who may leave do so, once half of them are lost. */
  const leave = () => {
    const left = [...standing(first), ...standing(second)].filter((ship) => leaving.has(ship.id));
    if (left.length <= leaving.size / 2) for (const ship of left) away.add(ship);
  };
  let fled = [false, false];

  /** What one side's fire does to the other, by ship. Worked out for both before either is applied, so that they fire at once. */
  const volley = (from: Fighter[], to: Fighter[], gap: number): [Fighter, number][] => {
    const firing = alive(from).filter((ship) => statsOf(ship.fit).range >= gap);
    let left = firing.reduce((sum, ship) => sum + damageOf(ship), 0);
    // A bulwark draws the fire of only so many. The rest goes on to the others, if there are any.
    const drawn = standing(to).some((ship) => ship.fit !== 'bulwark') ? (left / Math.max(1, firing.length)) * SCREENS : Infinity;
    const hits: [Fighter, number][] = [];
    const targets = alive(to).sort((x, y) => Number(y.fit === 'bulwark') - Number(x.fit === 'bulwark') || x.hull - y.hull || x.id.localeCompare(y.id));
    for (const ship of targets) {
      const hit = Math.min(left, ship.hull, ship.fit === 'bulwark' ? drawn : Infinity);
      hits.push([ship, hit]);
      left -= hit;
    }
    // A flagship's guns do more to whatever stands still. The rest of what they do is worth nothing to anything else.
    let siege = firing.filter((ship) => ship.fit === 'flagship').length * FITS.flagship.damage * (SIEGE_DAMAGE - 1);
    for (const hit of hits) {
      if (hit[1] <= 0 || !STANDING.has(hit[0].fit)) continue;
      const more = Math.min(siege, hit[0].hull - hit[1]);
      hit[1] += more;
      siege -= more;
    }
    return hits;
  };
  const mend = (side: Fighter[]) => {
    for (const tender of alive(side).filter((ship) => mends(ship.fit))) {
      const share = (ship: Fighter) => ship.hull / statsOf(ship.fit).hull;
      const patient = alive(side)
        .filter((ship) => ship !== tender && isFit(ship.fit) && share(ship) < 1)
        .sort((x, y) => share(x) - share(y))[0];
      if (patient) patient.hull = Math.min(statsOf(patient.fit).hull, patient.hull + TENDER_UNDER_FIRE);
    }
  };

  for (; ; round++) {
    const gap = Math.max(0, SIGHT - round * CLOSING);
    for (const [ship, hit] of [...volley(first, second, gap), ...volley(second, first, gap)]) ship.hull -= hit;
    bury(first);
    bury(second);
    leave();
    if (over(first) || over(second)) break;
    if (stand === 'both') {
      if (leaving.size === 0) continue;
      if (round >= LONGEST) break;
    } else {
      fled = [beaten(first), stand === null && beaten(second)];
      if (round >= LONGEST) fled = [true, stand === null];
      if (fled[0] || fled[1]) break;
    }
    mend(first);
    mend(second);
  }

  const force = (before: readonly Fighter[], after: Fighter[], fled: boolean): Force => {
    // Only what took part.
    const met = (ship: Fighter) => !waiting(ship) && !buried.has(ship);
    const [began, ended] = [before.filter((_, i) => met(after[i]!)), after.filter(met)];
    return {
      ships: began.map((ship) => ship.as ?? ship.fit),
      lost: ended.filter((ship) => ship.hull <= 0).map((ship) => ship.as ?? ship.fit),
      guns: Math.round(began.reduce((sum, ship) => sum + damageOf(ship), 0) * 10) / 10,
      hull: Math.round(began.reduce((sum, { hull }) => sum + hull, 0)),
      hullLeft: Math.round(ended.reduce((sum, { hull }) => sum + Math.max(0, hull), 0)),
      fled,
    };
  };
  const done = over(first) || over(second);
  // A side whose ships got away has broken off, unless what stayed won it after all.
  const lost = [over(first) || (!done && fled[0]!), over(second) || (!done && fled[1]!)];
  const broke = (side: Fighter[], other: 0 | 1) => side.some((ship) => away.has(ship)) && !lost[other];
  return {
    left: new Map([...first, ...second].filter((ship) => ship.hull > 0).map((ship) => [ship.id, Math.max(0.1, Math.round((ship.hull / (ship.tough?.hull ?? 1)) * 10) / 10)])),
    a: force(before, first, (!done && fled[0]!) || broke(first, 1)),
    b: force(against, second, (!done && fled[1]!) || broke(second, 0)),
  };
}

/** Those of a system's defenders who can leave it: its ships. Everything else has nowhere to go. */
const shipsAmong = (defenders: readonly Fighter[]): Set<string> => new Set(defenders.filter(({ fit }) => isFit(fit)).map(({ id }) => id));

/**
 * Settles a system's defence against whoever attacks it, who break off at half
 * strength. Its defenders hold on to the end if that beats them or drives them
 * off. If it would not, their ships get away once half of them are lost, and
 * the rest fight on. Second comes the defence.
 */
export function defend(attackers: readonly Fighter[], defenders: readonly Fighter[]): BattleResult {
  const toTheEnd = settleBattle(attackers, defenders, 'b');
  return toTheEnd.a.fled || gone(toTheEnd.a) ? toTheEnd : settleBattle(attackers, defenders, 'b', shipsAmong(defenders));
}

/**
 * Settles a system's defence, by ships and batteries, against breakers. They
 * never break off. The defenders hold on to the end if that wins it; if it
 * would not, their ships get away once half of them are lost.
 */
export function holdAgainst(defenders: readonly Fighter[], breakers: readonly Fighter[]): BattleResult & { held: boolean } {
  const held = (result: BattleResult) => result.b.lost.length === result.b.ships.length && result.a.lost.length < result.a.ships.length;
  const careful = settleBattle(defenders, breakers, 'b');
  if (held(careful)) return { ...careful, held: true };
  const toTheEnd = settleBattle(defenders, breakers, 'both');
  if (held(toTheEnd)) return { ...toTheEnd, held: true };
  const saved = settleBattle(defenders, breakers, 'both', shipsAmong(defenders));
  return { ...saved, held: held(saved) };
}

const gone = (force: Force): boolean => force.lost.length === force.ships.length;

/** Which side came off better: the one still going when the other was destroyed or broke off. Null if neither did. */
export function battleWinner(a: Force, b: Force): 'a' | 'b' | null {
  const [aBeaten, bBeaten] = [gone(a) || a.fled, gone(b) || b.fled];
  return aBeaten === bBeaten ? null : bBeaten ? 'a' : 'b';
}

/** What a winning side had over the other, as phrases to follow "had". Empty if nothing stands out. */
export function battleReasons(winner: Force, loser: Force): string[] {
  const reach = (force: Force) => Math.max(...force.ships.map((fit) => statsOf(fit).range));
  const has = (fit: Combatant) => winner.ships.includes(fit);
  return [
    winner.ships.length > loser.ships.length && 'more ships',
    winner.guns > loser.guns && `heavier guns (${winner.guns} damage a second to ${loser.guns})`,
    winner.hull > loser.hull && `more hull (${winner.hull} to ${loser.hull})`,
    reach(winner) > reach(loser) && 'longer reach to fire first',
    has('bulwark') && !loser.ships.includes('bulwark') && 'a Bulwark to draw fire',
    has('flagship') && !loser.ships.includes('flagship') && 'a Flagship',
    has('tender') && winner.ships.length > 1 && !loser.ships.includes('tender') && 'a Tender mending the rest',
  ].filter((reason) => reason !== false);
}

/** Phrases as a list in words. */
export const inWords = (parts: readonly string[]): string => (parts.length < 2 ? (parts[0] ?? '') : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`);

const nameOf = (kind: Combatant, n: number): string => (kind === 'patrol' ? (n === 1 ? 'patrol ship' : 'patrol ships') : kind === 'battery' ? (n === 1 ? 'Battery' : 'Batteries') : kind === 'fortress' ? (n === 1 ? 'Fortress' : 'Fortresses') : kind === 'breaker' ? (n === 1 ? 'Breaker' : 'Breakers') : isRaider(kind) ? `${RAIDERS[kind].name}${n === 1 ? '' : 's'}` : kind === 'den' ? (n === 1 ? 'Raider den' : 'Raider dens') : kind === 'rebel' ? (n === 1 ? 'Rebel ship' : 'Rebel ships') : kind === 'world' ? (n === 1 ? 'Rebel world' : 'Rebel worlds') : isFit(kind) ? `${FITS[kind].name}${n === 1 ? '' : 's'}` : wardenNames(kind, n));

/** Ships and whatever else fights in words, such as "2 Lances and 1 Bulwark". */
export function fleetText(fits: readonly Combatant[]): string {
  // Raiders by their kind, whatever their level, and then how high that goes.
  const top = Math.max(1, ...fits.map((fit) => (isRaider(fit) ? RAIDERS[fit].level : 1)));
  if (top > 1) return `${fleetText(fits.map((fit) => (isRaider(fit) ? RAIDERS[fit].kind : fit)))} (${fits.length > 1 ? 'up to ' : ''}level ${top})`;
  const kinds: Combatant[] = ['flagship', ...FIT_IDS, 'fortress', 'battery', ...WARDEN_KINDS, 'patrol', ...[...RAIDER_KINDS].reverse(), 'den', 'rebel', 'world', 'breaker'];
  const parts = kinds
    .map((fit) => ({ fit, n: fits.filter((other) => other === fit).length }))
    .filter(({ n }) => n > 0)
    .map(({ fit, n }) => `${n} ${nameOf(fit, n)}`);
  return inWords(parts) || 'nothing';
}
