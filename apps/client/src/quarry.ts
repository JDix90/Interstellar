import { DEN, FITS, OPEN_SPACE, SUN_SIGHT, dustAt, inTheSun, inTheWay, type Ground, RAIDERS, SPECIALS, WARDENS, WORK_INFO, isBattery, isBreaker, isFortress, isFreighter, isGreat, isGuard, isPatrol, isRebel, isRigger, isRisen, raiderName, readDepot, type FieldUnit, type Fit, type Point, type WardenKind } from '@galaxy/shared';
import type { GameStore } from './store.ts';

// What the ships that orders go to are up against, in a line: who it is, what
// it has left, and whether it can be hit yet. And how a special stands: ready,
// at work, or how long it still takes.

/** Something is not closing in if it does so slower than this, in units a second. */
const DRIFT = 1;

export interface Quarry {
  id: string;
  name: string;
  hull: number;
  max: number;
  /** firing: being hit by them. near: in range of their guns. closing: soon to be. far: not. */
  state: 'firing' | 'near' | 'closing' | 'far';
  /** Seconds until it is in range, if they are closing in. */
  seconds: number | null;
  /** The same in words, short. */
  text: string;
  /** Where it was last seen. */
  at: Point;
}

const unitName = (store: GameStore, unit: FieldUnit, kind: WardenKind): string => {
  const { id } = unit;
  if (/^h\d+$/.test(id) && store.rebelsAt(store.field?.system ?? null)) return 'Rebel';
  if (unit.craft) return raiderName(unit.craft);
  if (/^[rh]\d+$/.test(id)) return RAIDERS.raider.name;
  if (/^w\d+$/.test(id) || isGuard(id)) return WARDENS[kind].name;
  if (isBreaker(id)) return 'Breaker';
  if (isPatrol(id)) return 'Patrol';
  if (isRebel(id)) return 'Rebel';
  if (isRisen(id)) return 'Risen world';
  if (isFortress(id)) return 'Fortress';
  if (isBattery(id)) return 'Battery';
  if (isFreighter(id)) return 'Freighter';
  if (isRigger(id)) return 'Rigger';
  if (isGreat(id)) return 'Great work';
  const depot = readDepot(id);
  if (depot) return WORK_INFO[depot.kind].depot.replace(/^./, (c) => c.toUpperCase());
  return FITS[store.ships.get(id)?.fit ?? 'cutter'].name;
};

/** Whether something is only ever a target when somebody is sent at it. */
const isMeek = (id: string): boolean => (readDepot(id) !== null && !isFortress(id)) || isFreighter(id) || isRigger(id) || isGreat(id);

/** Dust this near to where something was last seen is where it has gone. */
const INTO_DUST = 8;
const nearDust = ({ places }: Ground, at: Point): boolean => dustAt(places, at) !== null || Array.from({ length: 12 }, (_, i) => (i / 6) * Math.PI).some((a) => dustAt(places, { x: at.x + Math.cos(a) * INTO_DUST, y: at.y + Math.sin(a) * INTO_DUST }) !== null);

/** Whether a raider is flying at somewhere, and so is no longer to be surprised. */
const onto = (unit: FieldUnit, at: Point): boolean => {
  const off = Math.atan2(at.y - unit.y, at.x - unit.x) - unit.heading;
  return unit.aim !== null || (unit.burn && Math.cos(off) > 0.94);
};

/**
 * What the ships in `chosen` are after: what they were told to go for, or are firing at, or else the nearest enemy.
 * `prey` is every enemy in sight, dens included. `last` is what this said before, for what has gone out of sight since. Null if there is none.
 */
export function quarryOf(store: GameStore, prey: readonly { id: string; at: Point }[], chosen: ReadonlySet<string>, kind: WardenKind, ground: Ground = OPEN_SPACE, last: Quarry | null = null): Quarry | null {
  const { field } = store;
  if (!field) return null;
  const mine = [...chosen].flatMap((id) => field.units.get(id) ?? []);
  if (mine.length === 0) return null;
  const off = (at: Point) => Math.min(...mine.map((ship) => Math.hypot(ship.x - at.x, ship.y - at.y)));
  const find = (id: string | null | undefined) => (id ? prey.find((one) => one.id === id) : undefined);
  // What they were sent after has gone where they cannot see it, and they are looking for it.
  const sought = mine.find((ship) => ship.target !== null)?.target;
  if (sought && last?.id === sought && !find(sought)) return { ...last, state: 'far', seconds: null, text: nearDust(ground, last.at) ? 'Lost in the dust' : 'Out of sight' };
  const one = find(mine.find((ship) => ship.target !== null)?.target) ?? find(mine.find((ship) => ship.aim !== null)?.aim)
    ?? prey.filter(({ id }) => !isMeek(id)).sort((a, b) => off(a.at) - off(b.at))[0];
  if (!one) return null;
  const den = field.sites.find((site) => `d${site.id}` === one.id);
  const unit = field.units.get(one.id);
  if (!den && !unit) return null;
  const at = unit ?? one.at;
  const known = { id: one.id, name: unit ? unitName(store, unit, kind) : 'Raider den', hull: unit?.hull ?? den!.hull ?? 0, max: unit?.max ?? DEN.hull, at: { x: at.x, y: at.y } };
  if (mine.some((ship) => ship.aim === one.id)) return { ...known, state: 'firing', seconds: null, text: 'Firing' };
  // How far whichever ship is nearest to having it in range still has to go, and how fast that is getting less.
  const waits = mine.map((ship) => {
    const gap = Math.hypot(ship.x - at.x, ship.y - at.y) - FITS[store.ships.get(ship.id)?.fit ?? 'cutter'].range;
    const [was, thing] = [field.prev.get(ship.id) ?? ship, field.prev.get(one.id) ?? at];
    const before = Math.hypot(was.x - thing.x, was.y - thing.y);
    const speed = ((before - Math.hypot(ship.x - at.x, ship.y - at.y)) * 1000) / Math.max(1, field.at - field.prevAt);
    return { gap, hidden: ship.hidden === true, blocked: inTheWay(ground.places, ship, at) !== null, seconds: speed > DRIFT ? gap / speed : Infinity };
  });
  const close = waits.filter(({ gap }) => gap <= 0);
  if (close.length > 0 && close.every(({ blocked }) => blocked)) return { ...known, state: 'far', seconds: null, text: 'No clear shot' };
  // Ships in hiding do not fire until they are sent at something, or it is on to them.
  if (close.length > 0 && close.every(({ hidden }) => hidden) && !mine.some((ship) => ship.target === one.id)) return { ...known, state: 'far', seconds: null, text: 'Holding fire' };
  if (close.length > 0) return { ...known, state: 'near', seconds: null, text: 'In range' };
  // Raiders on their rounds do not notice who comes out of the sun.
  const dazzled = unit?.craft && mine.every((ship) => inTheSun(ground.sun, unit, ship) && Math.hypot(ship.x - unit.x, ship.y - unit.y) > SUN_SIGHT && !onto(unit, ship));
  const soonest = Math.min(...waits.map(({ seconds }) => seconds));
  if (dazzled) return { ...known, state: soonest > 60 ? 'far' : 'closing', seconds: soonest > 60 ? null : soonest, text: 'Sun behind you' };
  if (soonest > 60) return { ...known, state: 'far', seconds: null, text: 'Out of range' };
  return { ...known, state: 'closing', seconds: soonest, text: `In range in ${Math.max(1, Math.round(soonest))} s` };
}


/** How the special of a ship stands, going by how many seconds it still has to wait. */
export function specialState(fit: Fit, wait: number): { state: 'ready' | 'active' | 'waiting'; seconds: number } {
  const { lastsMs, waitMs } = SPECIALS[fit];
  if (wait <= 0) return { state: 'ready', seconds: 0 };
  const left = wait - (waitMs - lastsMs) / 1000;
  return left > 0 ? { state: 'active', seconds: left } : { state: 'waiting', seconds: wait };
}

/** Whether now is a good moment for a special: guns that have something in range, armour that is being hit, and a mender with something to mend. */
export function isMoment(fit: Fit, quarry: Quarry | null, hit: boolean, hurt: boolean): boolean {
  if (fit === 'bulwark') return hit;
  if (fit === 'tender') return hurt;
  if (fit === 'runner' || fit === 'rigger') return false;
  return quarry !== null && (quarry.state === 'firing' || quarry.state === 'near');
}
