import { createRng } from './rng.ts';

// The field: the space round a system's main world, where ships are flown by
// hand. Every system that nobody has taken is guarded by wardens, seeded from
// the map, and cannot be claimed until they are destroyed.
//
// A player commands all their ships at a system as one group: they name a
// point and the group flies there in formation. Firing is automatic. Ships and
// wardens both shoot the nearest enemy in range, and both mend slowly once
// they have gone a while without being hit. A warden wakes when a ship comes
// near its post, chases it, and gives up and goes home if led too far away.
//
// The server runs this; clients draw the frames it sends. Unlike everything
// else in the game it happens in real time, whatever the server's pace.
// Distances are in field units; the main world is at the centre.

/** Ships cannot leave this distance from the main world. */
export const FIELD_RADIUS = 70;
/** Ships arriving at a system appear this far out. */
export const ENTRY_RADIUS = 56;
/** How long one step of the simulation covers, in milliseconds. */
export const FIELD_STEP_MS = 100;

export const SHIP_HULL = 100;
export const SHIP_SPEED = 12;
export const SHIP_RANGE = 15;
/** Damage a ship deals each second it has a target in range. */
export const SHIP_DAMAGE = 10;
/** A ship comes no closer than this to what it is firing at, wherever it was sent. */
export const SHIP_STANDOFF = 9;

export const WARDEN_HULL = 70;
export const WARDEN_SPEED = 8;
export const WARDEN_RANGE = 14;
export const WARDEN_DAMAGE = 7;
/** A warden wakes when a ship comes this close to its post. */
export const WARDEN_AGGRO = 30;
/** A woken warden gives up on a ship further than this from its post. */
export const WARDEN_LEASH = 48;

/** Hull mended each second, once nothing has hit it for REPAIR_DELAY_MS. */
export const REPAIR_RATE = 4;
export const REPAIR_DELAY_MS = 5000;

/** Wardens guarding a free system, by its tier (index 1 to 4). Prominent systems are better guarded. */
export const WARDENS_BY_TIER = [0, 5, 3, 2, 1];

export const wardenCount = (tier: number): number => WARDENS_BY_TIER[tier] ?? 1;

function hashString(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

export interface Point {
  x: number;
  y: number;
}

/** Where a system's wardens stand guard: the same places every time, for a given map. */
export function wardenPosts(seed: number, systemId: string, tier: number): Point[] {
  const rng = createRng((hashString(`wardens|${systemId}`) ^ seed) >>> 0);
  const count = wardenCount(tier);
  const turn = rng.range(0, Math.PI * 2);
  return Array.from({ length: count }, (_, i) => {
    const angle = turn + (i / count) * Math.PI * 2 + rng.range(-0.3, 0.3);
    const radius = rng.range(16, 28);
    return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
  });
}

/** One thing in a field, as sent to clients. */
export interface FieldUnit {
  /** A ship's id, or `w` and a number for a warden. */
  id: string;
  /** The player whose ship it is; null for a warden. */
  owner: string | null;
  x: number;
  y: number;
  hull: number;
  max: number;
  /** The id of what it is firing at, if anything. */
  aim: string | null;
}

interface Body extends FieldUnit {
  hitAt: number;
}

interface Warden extends Body {
  post: Point;
  /** The ship it is chasing. */
  prey: string | null;
}

const distance = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);

/** Moves a body towards a point by at most `reach`. */
function approach(body: Point, to: Point, reach: number): void {
  const d = distance(body, to);
  if (d <= reach) {
    body.x = to.x;
    body.y = to.y;
  } else {
    body.x += ((to.x - body.x) / d) * reach;
    body.y += ((to.y - body.y) / d) * reach;
  }
}

/** Where the nth ship of a group sits relative to the point the group was sent to. */
function slot(n: number): Point {
  const radius = 2.8 * Math.sqrt(n);
  const angle = n * 2.4;
  return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
}

export class Field {
  readonly wardens: Warden[];
  private readonly ships = new Map<string, Body>();
  /** The point each player's group was last sent to. */
  private readonly goals = new Map<string, Point>();

  /** `posts` are the system's warden posts; the first `left` of them still have their warden. */
  constructor(posts: Point[], left: number) {
    this.wardens = posts.slice(0, left).map((post, i) => ({ id: `w${i}`, owner: null, x: post.x, y: post.y, hull: WARDEN_HULL, max: WARDEN_HULL, aim: null, hitAt: -Infinity, post, prey: null }));
  }

  get shipCount(): number {
    return this.ships.size;
  }

  has(shipId: string): boolean {
    return this.ships.has(shipId);
  }

  shipIds(): string[] {
    return [...this.ships.keys()];
  }

  hullOf(shipId: string): number | undefined {
    return this.ships.get(shipId)?.hull;
  }

  /**
   * Puts an arriving ship in the field. It joins its owner's group if they
   * have one here; otherwise it appears at the edge, at the bearing given
   * (a number from 0 to 1), and waits there.
   */
  add(shipId: string, owner: string, hull: number, bearing: number): void {
    const mate = [...this.ships.values()].find((ship) => ship.owner === owner);
    const angle = bearing * Math.PI * 2;
    const at = mate ? { x: mate.x + 2, y: mate.y + 2 } : { x: Math.cos(angle) * ENTRY_RADIUS, y: Math.sin(angle) * ENTRY_RADIUS };
    this.ships.set(shipId, { id: shipId, owner, x: at.x, y: at.y, hull: Math.min(SHIP_HULL, Math.max(1, hull)), max: SHIP_HULL, aim: null, hitAt: -Infinity });
    if (!this.goals.has(owner)) this.goals.set(owner, { ...at });
  }

  remove(shipId: string): void {
    const ship = this.ships.get(shipId);
    if (!ship) return;
    this.ships.delete(shipId);
    if (![...this.ships.values()].some((other) => other.owner === ship.owner)) this.goals.delete(ship.owner!);
  }

  /** Sends a player's group to a point. Returns false if they have no ships here. */
  steer(owner: string, x: number, y: number): boolean {
    if (!this.goals.has(owner)) return false;
    const d = Math.hypot(x, y);
    const k = d > FIELD_RADIUS ? FIELD_RADIUS / d : 1;
    this.goals.set(owner, { x: x * k, y: y * k });
    return true;
  }

  /**
   * Plays out one step ending at time `t`. Returns the ids of ships destroyed
   * in it, and how many wardens were.
   */
  step(t: number): { lostShips: string[]; lostWardens: number } {
    const dt = FIELD_STEP_MS / 1000;
    const ships = [...this.ships.values()];

    // Ships fly to their place in their group.
    const place = new Map<string, number>();
    for (const ship of ships) {
      const n = place.get(ship.owner!) ?? 0;
      place.set(ship.owner!, n + 1);
      const goal = this.goals.get(ship.owner!)!;
      const offset = slot(n);
      const to = { x: goal.x + offset.x, y: goal.y + offset.y };
      // Sent at an enemy, it stops short and holds there while the enemy lives.
      const foe = ship.aim !== null ? this.wardens.find((warden) => warden.id === ship.aim) : undefined;
      const near = foe ? distance(ship, foe) : Infinity;
      if (near < SHIP_STANDOFF && distance(to, foe!) < near) continue;
      approach(ship, to, SHIP_SPEED * dt);
    }

    // Wardens pick their prey, chase it, or go home.
    for (const warden of this.wardens) {
      const within = warden.prey !== null ? WARDEN_LEASH : WARDEN_AGGRO;
      let prey: Body | null = null;
      for (const ship of ships) {
        if (distance(ship, warden.post) > within) continue;
        if (!prey || distance(ship, warden) < distance(prey, warden)) prey = ship;
      }
      warden.prey = prey?.id ?? null;
      if (!prey) approach(warden, warden.post, WARDEN_SPEED * dt);
      else if (distance(prey, warden) > WARDEN_RANGE * 0.8) approach(warden, prey, WARDEN_SPEED * dt);
    }

    // Everyone fires at the nearest enemy in range. Damage lands together, so neither side shoots first.
    const hits: { on: Body; damage: number }[] = [];
    for (const ship of ships) {
      // A ship keeps firing at what it was firing at while that stays in range.
      let target: Warden | null = this.wardens.find((warden) => warden.id === ship.aim && distance(ship, warden) <= SHIP_RANGE) ?? null;
      for (const warden of target ? [] : this.wardens) {
        const d = distance(ship, warden);
        if (d <= SHIP_RANGE && (!target || d < distance(ship, target))) target = warden;
      }
      ship.aim = target?.id ?? null;
      if (target) hits.push({ on: target, damage: SHIP_DAMAGE * dt });
    }
    for (const warden of this.wardens) {
      const prey = warden.prey !== null ? this.ships.get(warden.prey) : undefined;
      const firing = prey !== undefined && distance(prey, warden) <= WARDEN_RANGE;
      warden.aim = firing ? prey.id : null;
      if (firing) hits.push({ on: prey, damage: WARDEN_DAMAGE * dt });
    }
    for (const { on, damage } of hits) {
      on.hull -= damage;
      on.hitAt = t;
    }
    for (const body of [...ships, ...this.wardens]) {
      if (body.hull > 0 && body.hull < body.max && t - body.hitAt >= REPAIR_DELAY_MS) body.hull = Math.min(body.max, body.hull + REPAIR_RATE * dt);
    }

    const lostShips = ships.filter((ship) => ship.hull <= 0).map((ship) => ship.id);
    for (const id of lostShips) this.remove(id);
    const before = this.wardens.length;
    for (let i = this.wardens.length - 1; i >= 0; i--) {
      if (this.wardens[i]!.hull <= 0) this.wardens.splice(i, 1);
    }
    return { lostShips, lostWardens: before - this.wardens.length };
  }

  /** Everything in the field, for sending to clients. */
  frame(): FieldUnit[] {
    const round = (n: number) => Math.round(n * 10) / 10;
    return [...this.wardens, ...this.ships.values()].map(({ id, owner, x, y, hull, max, aim }) => ({ id, owner, x: round(x), y: round(y), hull: Math.ceil(hull), max, aim }));
  }
}
