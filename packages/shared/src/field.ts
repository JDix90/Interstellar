import { createRng } from './rng.ts';

// The field: the space round a system's main world, where ships are flown by
// hand. Every system that nobody has taken is guarded by wardens, seeded from
// the map, and cannot be claimed until they are destroyed.
//
// A player commands all their ships at a system as one group: they name a
// point and the group flies there in formation. Firing is automatic. Ships and
// wardens both shoot the nearest enemy in range, and both mend slowly once
// they have gone a while without being hit. A ship's enemies are the wardens
// and the ships of any player hostile to its owner. A warden wakes when a ship
// comes near its post, chases it, and gives up and goes home if led too far.
//
// Everything that flies has momentum. Its main engine pushes only the way it
// is pointing, and it takes time to turn; weaker thrusters push any way, to
// brake and to correct its course. With neither, it coasts.
//
// The server runs this; clients draw the frames it sends. Unlike everything
// else in the game it happens in real time, whatever the server's pace.
// Distances are in field units; the main world is at the centre.

/** Ships cannot leave this distance from the main world. */
export const FIELD_RADIUS = 70;
/** Ships arriving at a system appear this far out. */
export const ENTRY_RADIUS = 56;
/** Ships arrive at least this far from any enemy ship, where the edge has room for it. */
export const CLEAR_ENTRY = 40;
/** How long one step of the simulation covers, in milliseconds. */
export const FIELD_STEP_MS = 100;

export const SHIP_HULL = 100;
/** How something flies: top speed, main engine and thruster power (units per second, per second), and how fast it turns (radians per second). */
export interface Handling {
  speed: number;
  engine: number;
  thrusters: number;
  turn: number;
}
export const SHIP_HANDLING: Handling = { speed: 14, engine: 7, thrusters: 4, turn: 2.2 };
export const SHIP_RANGE = 15;
/** Damage a ship deals each second it has a target in range. */
export const SHIP_DAMAGE = 10;
/** A ship sent at an enemy it is firing at holds this far off while that enemy lives. */
export const SHIP_STANDOFF = 9;

export const WARDEN_HULL = 70;
export const WARDEN_HANDLING: Handling = { speed: 8, engine: 5, thrusters: 3.5, turn: 1.8 };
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
  /** Which way it points, in radians. While it slides or brakes, that is not the way it is moving. */
  heading: number;
  /** Whether its main engine is burning. */
  burn: boolean;
}

/** A ship destroyed in a field, and the player whose ships did it; null if it was wardens. */
export interface Loss {
  id: string;
  by: string | null;
}

interface Body extends FieldUnit {
  hitAt: number;
  vx: number;
  vy: number;
}

interface Warden extends Body {
  post: Point;
  /** The ship it is chasing. */
  prey: string | null;
}

const distance = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * Flies a body towards a point for `dt` seconds, slowing in time to stop
 * there. It cannot change course at once: it turns to point the way it is
 * going, its engine pushes along its heading, and only its thrusters push
 * against its momentum. Sent back the way it came, it slides on while it
 * comes round.
 */
function fly(body: Body, to: Point, { speed, engine, thrusters, turn }: Handling, dt: number): void {
  const [dx, dy] = [to.x - body.x, to.y - body.y];
  const d = Math.hypot(dx, dy);
  if (d < 0.2 && Math.hypot(body.vx, body.vy) < 0.4) {
    body.x = to.x;
    body.y = to.y;
    body.vx = body.vy = 0;
    body.burn = false;
    return;
  }
  // The speed it can still stop from in the distance left, on thrusters alone, with something in hand.
  const pace = Math.min(speed, d, Math.sqrt(2 * thrusters * 0.8 * d));
  const [ux, uy] = d > 0 ? [dx / d, dy / d] : [0, 0];
  // What its velocity would have to change by to be right.
  let [ax, ay] = [(ux * pace - body.vx) / dt, (uy * pace - body.vy) / dt];

  if (d > 1) {
    const off = Math.atan2(Math.sin(Math.atan2(dy, dx) - body.heading), Math.cos(Math.atan2(dy, dx) - body.heading));
    body.heading += Math.max(-turn * dt, Math.min(turn * dt, off));
  }
  const [hx, hy] = [Math.cos(body.heading), Math.sin(body.heading)];
  // The engine does what it can, which is only push forwards; the thrusters do what they can of the rest.
  const push = Math.max(0, Math.min(engine, ax * hx + ay * hy));
  ax -= hx * push;
  ay -= hy * push;
  const rest = Math.hypot(ax, ay);
  const k = rest > thrusters ? thrusters / rest : 1;
  body.vx += (hx * push + ax * k) * dt;
  body.vy += (hy * push + ay * k) * dt;
  body.burn = push > engine * 0.25;
  body.x += body.vx * dt;
  body.y += body.vy * dt;

  // The edge of the field stops it going further out, but not sliding along.
  const out = Math.hypot(body.x, body.y);
  if (out > FIELD_RADIUS) {
    const [nx, ny] = [body.x / out, body.y / out];
    body.x = nx * FIELD_RADIUS;
    body.y = ny * FIELD_RADIUS;
    const outward = Math.max(0, body.vx * nx + body.vy * ny);
    body.vx -= nx * outward;
    body.vy -= ny * outward;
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
    this.wardens = posts.slice(0, left).map((post, i) => ({ id: `w${i}`, owner: null, x: post.x, y: post.y, hull: WARDEN_HULL, max: WARDEN_HULL, aim: null, heading: Math.atan2(post.y, post.x), burn: false, vx: 0, vy: 0, hitAt: -Infinity, post, prey: null }));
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
   * (a number from 0 to 1), and waits there. If a ship of someone `hostile` is
   * near that place, it appears further round the edge instead.
   */
  add(shipId: string, owner: string, hull: number, bearing: number, hostile: (a: string, b: string) => boolean = () => false): void {
    const ships = [...this.ships.values()];
    const mate = ships.find((ship) => ship.owner === owner);
    const enemies = ships.filter((ship) => hostile(owner, ship.owner!));
    let at = { x: 0, y: 0 };
    let room = -1;
    for (let i = 0; i < 8 && room < CLEAR_ENTRY; i++) {
      const angle = (bearing + i / 8) * Math.PI * 2;
      const place = { x: Math.cos(angle) * ENTRY_RADIUS, y: Math.sin(angle) * ENTRY_RADIUS };
      const nearest = Math.min(...enemies.map((enemy) => distance(enemy, place)), Infinity);
      if (nearest <= room) continue;
      at = place;
      room = nearest;
    }
    if (mate) at = { x: mate.x + 2, y: mate.y + 2 };
    this.ships.set(shipId, { id: shipId, owner, x: at.x, y: at.y, hull: Math.min(SHIP_HULL, Math.max(1, hull)), max: SHIP_HULL, aim: null, heading: mate?.heading ?? Math.atan2(-at.y, -at.x), burn: false, vx: 0, vy: 0, hitAt: -Infinity });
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
   * Plays out one step ending at time `t`. `hostile` says whether two players
   * are enemies here. Returns the ships destroyed in it, and how many wardens were.
   */
  step(t: number, hostile: (a: string, b: string) => boolean = () => false): { lostShips: Loss[]; lostWardens: number } {
    const dt = FIELD_STEP_MS / 1000;
    const ships = [...this.ships.values()];
    const enemies = new Map<string, Body[]>();
    for (const { owner } of ships) {
      if (!enemies.has(owner!)) enemies.set(owner!, [...this.wardens, ...ships.filter((other) => hostile(owner!, other.owner!))]);
    }

    // Ships fly to their place in their group.
    const place = new Map<string, number>();
    for (const ship of ships) {
      const n = place.get(ship.owner!) ?? 0;
      place.set(ship.owner!, n + 1);
      const goal = this.goals.get(ship.owner!)!;
      const offset = slot(n);
      let to = { x: goal.x + offset.x, y: goal.y + offset.y };
      // Sent at an enemy, it holds off at a distance while the enemy lives, and a group spreads out round it.
      const foe = ship.aim !== null ? enemies.get(ship.owner!)!.find((enemy) => enemy.id === ship.aim) : undefined;
      if (foe && distance(goal, foe) < SHIP_STANDOFF) {
        const near = distance(ship, foe) || 1;
        const [x, y] = [((ship.x - foe.x) / near) * SHIP_STANDOFF + offset.x, ((ship.y - foe.y) / near) * SHIP_STANDOFF + offset.y];
        const k = SHIP_STANDOFF / (Math.hypot(x, y) || 1);
        to = { x: foe.x + x * k, y: foe.y + y * k };
      }
      fly(ship, to, SHIP_HANDLING, dt);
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
      // It closes to a little inside its range, and holds there.
      const hold = prey && distance(prey, warden) <= WARDEN_RANGE * 0.8;
      fly(warden, !prey ? warden.post : hold ? { x: warden.x, y: warden.y } : prey, WARDEN_HANDLING, dt);
    }

    // Everyone fires at the nearest enemy in range. Damage lands together, so neither side shoots first.
    const hits: { on: Body; damage: number; by: string | null }[] = [];
    for (const ship of ships) {
      const inRange = enemies.get(ship.owner!)!.filter((enemy) => distance(ship, enemy) <= SHIP_RANGE);
      // A ship keeps firing at what it was firing at while that stays in range.
      const target = inRange.find((enemy) => enemy.id === ship.aim) ?? inRange.reduce<Body | null>((best, enemy) => (best && distance(ship, best) <= distance(ship, enemy) ? best : enemy), null);
      ship.aim = target?.id ?? null;
      if (target) hits.push({ on: target, damage: SHIP_DAMAGE * dt, by: ship.owner });
    }
    for (const warden of this.wardens) {
      const prey = warden.prey !== null ? this.ships.get(warden.prey) : undefined;
      const firing = prey !== undefined && distance(prey, warden) <= WARDEN_RANGE;
      warden.aim = firing ? prey.id : null;
      if (firing) hits.push({ on: prey, damage: WARDEN_DAMAGE * dt, by: null });
    }
    // A ship is lost to whichever player is hitting it at the end, or to the wardens if none is.
    const hitBy = new Map<string, string | null>();
    for (const { on, damage, by } of hits) {
      on.hull -= damage;
      on.hitAt = t;
      if (!hitBy.get(on.id)) hitBy.set(on.id, by);
    }
    for (const body of [...ships, ...this.wardens]) {
      if (body.hull > 0 && body.hull < body.max && t - body.hitAt >= REPAIR_DELAY_MS) body.hull = Math.min(body.max, body.hull + REPAIR_RATE * dt);
    }

    const lostShips = ships.filter((ship) => ship.hull <= 0).map((ship) => ({ id: ship.id, by: hitBy.get(ship.id) ?? null }));
    for (const { id } of lostShips) this.remove(id);
    const before = this.wardens.length;
    for (let i = this.wardens.length - 1; i >= 0; i--) {
      if (this.wardens[i]!.hull <= 0) this.wardens.splice(i, 1);
    }
    return { lostShips, lostWardens: before - this.wardens.length };
  }

  /** Everything in the field, for sending to clients. */
  frame(): FieldUnit[] {
    const round = (n: number) => Math.round(n * 10) / 10;
    return [...this.wardens, ...this.ships.values()].map(({ id, owner, x, y, hull, max, aim, heading, burn }) => ({ id, owner, x: round(x), y: round(y), hull: Math.ceil(hull), max, aim, heading: Math.round(Math.atan2(Math.sin(heading), Math.cos(heading)) * 100) / 100, burn }));
  }
}
