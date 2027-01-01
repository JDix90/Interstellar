import { BREAKER } from './breakers.ts';
import type { Fighter } from './battle.ts';
import { BATTERY } from './defences.ts';
import { ROCK_DAMAGE, ROCK_SPEED, inBelt, type Belt } from './belt.ts';
import { FREIGHTER_HULL } from './freight.ts';
import { FITS, SCREENS, SIEGE_DAMAGE, TENDER_RANGE, TENDER_RATE, TENDER_UNDER_FIRE, mends, type Fit, type Handling } from './fits.ts';
import { formUp, SPACING, type Formation } from './formations.ts';
import { ALLY_REPAIR_RATE, type Stance } from './natives.ts';
import { PATROL, patrolPosts } from './patrols.ts';
import { AMBUSH_RAIDERS, RAIDERS, RAIDER_HANDLING, craftOfRaider, raised, toughOf, type RaiderCraft } from './raiders.ts';
import { REACHES } from './reach.ts';
import { createRng, hashString } from './rng.ts';
import { HAIL_MS, LOOK_MS } from './encounters.ts';
import { ARK_MS, LOST_MS, POST_MS, VAULT_MS } from './signals.ts';
import { DRYDOCK_MEND, FORTRESS, isFortress } from './stations.ts';
import { DUST_SIGHT, GIVEN_AWAY_MS, SEARCH_MS, SUN_SIGHT, SURPRISE_MS, dustAt, endsOf, inTheSun, inTheWay, standIn, type Cover } from './places.ts';
import { SACK_MS } from './raids.ts';
import { DEPOT_HULL } from './works.ts';
import { RIGGER_HULL } from './riggers.ts';
import { RISEN_GUNS, risenId } from './unrest.ts';
import { BRACE, OVERCHARGE, PIERCE_DAMAGE, RESTORE_HULL, SPECIALS, SURGE } from './specials.ts';
import { SHELL_MS, SHELL_RADIUS, WARDENS, type Shelling, type WardenInfo, type WardenKind } from './wardens.ts';
import { BOARD_MS, RECOVER_MS, wildWarden } from './wild.ts';
import {
  BEACON_MS,
  DEN,
  DEN_RAIDERS,
  DRAWN_RAIDERS,
  denCrew,
  denPause,
  denSortie,
  DOCK_DELAY_MS,
  DOCK_RATE,
  ECHO_RANGE,
  FAINT_ECHO,
  HAVEN_RADIUS,
  RAIDER,
  SALVAGE_MS,
  SITE_REACH,
  WRECK_SITE,
  SURVIVOR_SITE,
  type Outskirts,
  type Site,
  type SiteKind,
  type SitePlan,
} from './outskirts.ts';

// The field: the space round a system's main world, where ships are flown by
// hand. Every system that nobody has taken is guarded by its people's wardens,
// seeded from the map, and cannot be claimed until they are destroyed.
//
// A player commands any of their ships at a system: they name a point and those
// ships fly there in formation (see formations.ts), or they take the helm and
// fly them directly. Ships that have drifted apart can be told to form up.
// Firing is automatic. Ships and wardens both shoot the nearest enemy in
// range, or a bulwark if there is one, and both mend slowly once they have gone a while without being hit. A
// ship's enemies are raiders, the ships of any player hostile to its owner, and
// the wardens if they are its owner's enemies: because their people are (see
// natives.ts), or because an ally of that people is here and at odds with its
// owner. A warden wakes when an enemy comes near its post, chases it, and gives
// up and goes home if led too far. What wardens fly depends on their world (see
// wardens.ts); some hide, and cannot be seen or fired on until they wake or a
// ship comes close.
//
// A pilot can also name a target, which the ships told go after and fire on
// before anything but a bulwark, and set off each ship's special (see
// specials.ts). Some wardens, and breakers, fire heavy shots, which fall on a
// marked place a moment later (see Shelling in wardens.ts).
//
// Everything that flies has momentum. Its main engine pushes only the way it
// is pointing, and it takes time to turn; weaker thrusters push any way, to
// brake and to correct its course. With neither, it coasts.
//
// A held system may have batteries (see defences.ts), which stand still and
// fire on their holder's enemies.
//
// Cities there (see works.ts) put up wardens of the same kind for whoever
// holds the system. They leave their posts to chase its holder's enemies, as
// the wardens of a free system do. An asteroid belt may run through it all and
// wear down ships that fly in it: see belt.ts.
//
// When the Tide strikes a system (see tide.ts), its breakers gather in the
// outskirts and go for ships that come near them there. Then they come in, for
// every ship and battery in the haven. In a system it took, a few stay behind
// to guard what they carried off (see wild.ts).
//
// Freighters lie in the haven while they load and unload (see freight.ts). They
// do not fire, and are fired on only by those told to. Raiders who have stopped
// one keep round it, and fight whatever comes near.
//
// Raiders also come for what a system's holder has built there, and break into
// a depot unless something stops them (see raids.ts). A patrol that has stopped
// a player's ships waits in front of them, and fights only if they do (see
// patrols.ts). The further a player is from home, the tougher everything is that
// fights for nobody, and the harder it hits (see reach.ts).
//
// Beyond the haven lie the outskirts, where raiders rove and there are
// structures to find: see outskirts.ts. There, players see only what is near
// their ships. When a system has neither a holder nor wardens left, its raiders
// come in and hold the haven themselves. A den has guns, and raiders inside who
// come out to defend it once it is hit.
//
// There are places out there to hide in and behind, which hold for everyone
// alike: see places.ts. Something hidden is seen, fired at and gone after only
// from close by, until its guns give it away. Ships in hiding hold their fire
// until they are sent at something or something is on to them. Whoever loses a
// ship that way goes to look where it was last seen. Shots do not pass a wreck,
// and whoever has no clear shot keeps moving until they have.
//
// The settled worlds of a system may rise against whoever takes it (see
// unrest.ts). They fire on ships in range, and send up ships of their own while
// any is about, until each has been besieged for long enough to give in.
//
// The server runs this; clients draw the frames it sends. Unlike everything
// else in the game it happens in real time, whatever the server's pace.
// Distances are in field units; the main world is at the centre.

/** Ships cannot leave this distance from the main world. */
export const FIELD_RADIUS = 240;
/** Ships arriving at a system appear this far out: inside the haven, and beyond where any warden wakes. */
export const ENTRY_RADIUS = 72;
/** How far apart ships that wait there are, in radians round the middle. */
const EDGE_STEP = 0.1;
/** Ships arrive at least this far from any enemy ship, where the edge has room for it. */
export const CLEAR_ENTRY = 40;
/** How long one step of the simulation covers, in milliseconds. */
export const FIELD_STEP_MS = 100;

/** What a cutter, the plainest of ships, can take and how it flies. For the others see fits.ts. */
export const SHIP_HULL = FITS.cutter.hull;
export const SHIP_HANDLING: Handling = FITS.cutter.handling;

/** A raider goes for a ship in the outskirts this close to it, and gives up on one further than RAIDER_CHASE. */
export const RAIDER_SIGHT = 40;
export const RAIDER_CHASE = 58;
/**
 * Raiders who have come in for a system nobody guards circle its main world
 * this far out, and this fast, in radians a second. From there they do not see
 * ships waiting at the edge.
 */
export const RAIDER_ORBIT = 22;
const RAIDER_TURN = 0.3;

/**
 * Raiders at a listening post look for engines and guns: a ship slower than
 * this, that nothing has hit for this long and that its pilot has not sent at
 * anything, is as good as not there. It holds its fire as well.
 */
export const STILL_SPEED = 0.5;
const STILL_MS = 2500;
/**
 * A courier flies its round until a ship comes this close, and then runs from
 * whoever is nearest: fast, for as long as its engine takes it, and then slowly
 * until that has cooled. Anything but the slowest of ships can run one down.
 */
const COURIER_SIGHT = 62;
const COURIER_SPEED = { cruise: 7, sprint: 17.5, spent: 5 };
const COURIER_WIND = { sprintMs: 7500, coolMs: 8500 };
/** How far out it turns along the edge rather than be caught against it. */
const COURIER_EDGE = 185;

/** How far off raiders lying in wait at a signal are when they show themselves. */
const AMBUSH_RADIUS = 58;

/** A ship flown by hand carries on this long without hearing from its pilot, then lets go of the controls. */
export const HELM_MS = 1500;
/** How hard a ship slows down once its pilot lets go: gently, so that it glides. */
const GLIDE = 2.5;
/**
 * How far ahead, in seconds, a ship holding off from an enemy looks at where
 * that is going. With more, or a longer standoff, ships would back away out of
 * reach of the slower wardens for ever, and win every fight by themselves.
 */
const LEAD = 0.4;
/** Ships left in the outskirts by a pilot who has not looked in for this long fly back to the haven. */
export const UNATTENDED_MS = 30_000;
/** How far from what they keep by they wait. */
const VIGIL_RADIUS = 18;

/** Hull mended each second, once nothing has hit it for REPAIR_DELAY_MS. */
export const REPAIR_RATE = 4;
export const REPAIR_DELAY_MS = 5000;
/**
 * Where nobody is a friend to their pilot, ships make do: they mend this much
 * slower, and only up to this share of their hull. For the rest they need a
 * friendly system, a drydock or a tender.
 */
export const MAKE_DO_RATE = 0.5;
export const MAKE_DO_HULL = 0.5;

export interface Point {
  x: number;
  y: number;
}

/** Where a system's wardens, `count` of them when none are lost, stand guard: the same places every time, for a given map. */
export function wardenPosts(seed: number, systemId: string, count: number): Point[] {
  const rng = createRng((hashString(`wardens|${systemId}`) ^ seed) >>> 0);
  const turn = rng.range(0, Math.PI * 2);
  return Array.from({ length: count }, (_, i) => {
    const angle = turn + (i / count) * Math.PI * 2 + rng.range(-0.3, 0.3);
    const radius = rng.range(16, 28);
    return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
  });
}

/** One thing in a field, as sent to clients. */
export interface FieldUnit {
  /** A ship's id, or `w` and a number for a warden, `r` and a number for a raider, `b` and a number for a battery, `c` and a number for a city's warden, `p` and what it belongs to for a depot (see works.ts), `t` and a number for a breaker, `f_` and more for a freighter, `h` and a number for a raider who has come for one, or for a depot, `g` and a number for a ship of a patrol, `q` and a number for a world that has risen, `u` and a number for a ship from one. */
  id: string;
  /** What a raider flies, if not the plain ship. */
  craft?: RaiderCraft;
  /** The player whose ship, battery, city's warden or depot it is; null for a warden, raider or breaker. */
  owner: string | null;
  x: number;
  y: number;
  hull: number;
  max: number;
  /** The id of what it is firing at, if anything: a unit, or `d` and a number for the den of that number. */
  aim: string | null;
  /** Which way it points, in radians. While it slides or brakes, that is not the way it is moving. */
  heading: number;
  /** Whether its main engine is burning. */
  burn: boolean;
  /** The id of the ship it is mending, if it is a tender at work. */
  mends: string | null;
  /** Whether it is using its special. */
  special: boolean;
  /** Set for one's own ships that nobody can see: see places.ts. */
  hidden?: true;
  /** For one's own ships, seconds until the special can be used, and the id of the target the pilot named. For others 0 and null. */
  wait: number;
  target: string | null;
}

/** A heavy shot on its way to a place. */
export interface Shell {
  id: number;
  x: number;
  y: number;
  /** Milliseconds until it lands. */
  in: number;
}

/** A ship destroyed in a field: by another player's ships or batteries (`by` says whose), by wardens, by raiders or by the Tide. */
export interface Loss {
  id: string;
  to: 'guns' | 'defences' | 'wardens' | 'raiders' | 'rebels' | 'tide' | 'patrol';
  by: string | null;
}

/** What happened in one step of a field. */
export interface FieldEvents {
  lostShips: Loss[];
  lostWardens: number;
  /** Players whose ships destroyed one. */
  wardenKillers: string[];
  /** Whether any battery was hit, and whose ships destroyed each one lost. */
  struck: boolean;
  lostBatteries: (string | null)[];
  /** Whose ships destroyed each of the cities' wardens lost. */
  lostGuards: (string | null)[];
  /** Depots destroyed, by id, and whose ships did it. */
  lostDepots: { id: string; by: string | null }[];
  /** Freighters that have given up their cargo, by id, and to whose ships. */
  lostHaulers: { id: string; by: string | null }[];
  /** Riggers destroyed at their work, by id, and whose ships did it. */
  lostRiggers: { id: string; by: string | null }[];
  /** Raiders lost who had come for one, what each flew, and whose ships destroyed it. */
  lostRobbers: { craft: RaiderCraft; by: string | null }[];
  /** Whose ships destroyed each of the ships of a patrol lost. */
  lostPatrol: (string | null)[];
  /** Raiders destroyed, by number, and whose ships did it. */
  lostRaiders: { n: number; craft: RaiderCraft; by: string | null }[];
  /** How many breakers were destroyed, and players whose ships destroyed one. */
  lostBreakers: number;
  breakerKillers: string[];
  /** The den destroyed, and whose ships did it. */
  lostDen: { site: number; by: string | null; inside: number } | null;
  /** Worlds that had risen and have now given in, by number, and to whose ships. */
  quelled: { body: number; by: string | null }[];
  /** Whose ships destroyed each of the ships of such worlds lost, and whether any more have come up. */
  lostRebels: (string | null)[];
  rose: boolean;
  /** Whose ship has just hit a den that nobody was fighting, and how many raiders have come out of it. */
  stirred: string | null;
  sortied: number;
  /** Derelicts stripped, or the wreck recovered, and whether a tender was there to help. */
  stripped: { site: number; by: string; tended: boolean }[];
  /** Players who have read the beacon. */
  read: string[];
  /** Those whom players have heard out, and wrecks they have looked over: see encounters.ts. */
  met: { site: number; by: string }[];
  /** Structures within sight of each player's ships. */
  sighted: { site: number; by: string }[];
  /** Whether any ship has crossed between the haven and the outskirts. */
  crossed: boolean;
  /** Every ship of anyone's that was destroyed: whose it was, and where. */
  fell: { of: Fallen; x: number; y: number }[];
}

/** Whose a ship was that was destroyed: a player's, by id, or one of those who fight for nobody. */
export type Fallen = { player: string } | 'wardens' | 'raiders' | 'tide' | 'patrol' | 'rebels';

/** The field as one player sees it. */
export interface FieldView {
  units: FieldUnit[];
  /** Heavy shots about to land. */
  shells: Shell[];
  /** Whether the wardens here are this player's enemies at the moment. */
  roused: boolean;
  /** Whether raiders here leave this player's ships alone. */
  truce: boolean;
  /** Structures this player has found. */
  sites: Site[];
  /** How many there are that they have not. */
  hidden: number;
  /** The nearest of those within hearing: which ship hears it, roughly which way it lies, and how strongly, from 0 to 1. */
  echo: { ship: string; bearing: number; strength: number } | null;
  /** What there is to hide in and behind, at a signal. In systems everyone can work that out. */
  places?: readonly Cover[];
}

interface Body extends Omit<FieldUnit, 'special' | 'wait'> {
  /** When its special was last used, if it has one. */
  usedAt: number;
  /** When it last fired a heavy shot, or came within reach of something to fire one at. */
  shelledAt: number | null;
  hitAt: number;
  vx: number;
  vy: number;
  /** When it last fired, and when it began to, if it has not stopped for long since. */
  firedAt: number;
  openedAt: number;
  /** Until when whatever it is in, or was in, hides it: see places.ts. */
  coverUntil: number;
}

/** Something that goes for ships by itself. */
interface Hunter extends Body {
  /** The ship it is chasing. */
  prey: string | null;
  /** Where it last saw that. */
  saw?: Point;
  /** Where it has gone to look for one it has lost, until when it goes on looking once it is there, and when it gives up trying to get there. */
  mark?: (Point & { until: number | null; by: number }) | null;
  /** Where a shot came from that it did not see fired, and when it goes to look. */
  startled?: (Point & { at: number }) | null;
}

interface Warden extends Hunter {
  post: Point;
}

interface Robber extends Warden {
  craft: RaiderCraft;
}

interface Raider extends Hunter {
  craft: RaiderCraft;
  n: number;
  beat: Point[];
  /** Which point of its beat it is making for. */
  leg: number;
  /** The point of its beat that it leaves out to go through a cloud near it instead, or null if there is none. */
  through?: (Point & { leg: number }) | null;
  /** The cloud it has run to, badly hurt, and until when it stays. It does so only once. */
  bolt?: Point & { until: number };
  /** How long it has been running at full speed, in milliseconds, or until when it cannot: for one that flees. */
  ran?: number;
  spentUntil?: number;
}

interface BreakerBody extends Hunter {
  post: Point;
  /** Where all of them gather, by which one Tide's are told from another's. */
  muster: Point;
}

interface ShipBody extends Body {
  fit: Fit;
  /** What a lance's beam is on, which it stays on until it is over. */
  pierced: string | null;
  /** Where what it was sent at was last seen, and when. */
  saw: (Point & { at: number }) | null;
}

interface Den extends Body {
  site: number;
  /** Raiders inside, or null if nobody has disturbed them since they last made up their losses. */
  crew: number | null;
  /** When the next of them come out, while the den is being fought. */
  sortieAt: number | null;
}

interface Risen extends Body {
  body: number;
}

/** What a ship has been told to do. Those told together go at the `pace` of the slowest. Either: go somewhere (in its own place in a formation), go after an enemy, fly a heading while the pilot holds it, or glide to a stop. */
type Command = { kind: 'go'; x: number; y: number; dx: number; dy: number; facing: number; pace: number } | { kind: 'chase'; id: string; pace: number } | { kind: 'helm'; x: number; y: number; until: number; pace: number } | { kind: 'glide' };

/** Whether everyone knows where something is without having to find it. */
const isOpen = ({ kind }: SitePlan): boolean => kind === 'wreck' || kind === 'survivors';
/** How long a ship must stay beside each kind of structure that can be used up. */
const SITE_WORK: Partial<Record<SiteKind, number>> = { derelict: SALVAGE_MS, ark: ARK_MS, vault: VAULT_MS, hulk: LOST_MS, post: POST_MS };
/** And beside each that every player hears out or looks over for themselves. */
const SITE_MEETS: Partial<Record<SiteKind, number>> = { adrift: HAIL_MS, crew: HAIL_MS, market: HAIL_MS, claim: LOOK_MS };

const distance = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);

const speedOf = (body: Body): number => Math.hypot(body.vx, body.vy);

/**
 * Pushes a body towards the velocity wanted for `dt` seconds, turning it to
 * face `face` if that is given. It cannot change course at once: its engine
 * pushes only along its heading, and only its thrusters push against its
 * momentum. Sent back the way it came, it slides on while it comes round.
 */
function push(body: Body, vx: number, vy: number, face: number | null, { engine, thrusters, turn }: Handling, dt: number): void {
  let [ax, ay] = [(vx - body.vx) / dt, (vy - body.vy) / dt];
  if (face !== null) {
    const off = Math.atan2(Math.sin(face - body.heading), Math.cos(face - body.heading));
    body.heading += Math.max(-turn * dt, Math.min(turn * dt, off));
  }
  const [hx, hy] = [Math.cos(body.heading), Math.sin(body.heading)];
  // The engine does what it can, which is only push forwards; the thrusters do what they can of the rest.
  const ahead = Math.max(0, Math.min(engine, ax * hx + ay * hy));
  ax -= hx * ahead;
  ay -= hy * ahead;
  const rest = Math.hypot(ax, ay);
  const k = rest > thrusters ? thrusters / rest : 1;
  body.vx += (hx * ahead + ax * k) * dt;
  body.vy += (hy * ahead + ay * k) * dt;
  body.burn = engine > 0 && ahead > engine * 0.25;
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

/** Flies a body towards a point for `dt` seconds, slowing in time to stop there. */
function fly(body: Body, to: Point, handling: Handling, dt: number): void {
  const [dx, dy] = [to.x - body.x, to.y - body.y];
  const d = Math.hypot(dx, dy);
  if (d < 0.2 && speedOf(body) < 0.4) {
    body.x = to.x;
    body.y = to.y;
    body.vx = body.vy = 0;
    body.burn = false;
    return;
  }
  // The speed it can still stop from in the distance left, on thrusters alone, with something in hand.
  const pace = Math.min(handling.speed, d, Math.sqrt(2 * handling.thrusters * 0.8 * d));
  push(body, d > 0 ? (dx / d) * pace : 0, d > 0 ? (dy / d) * pace : 0, d > 1 ? Math.atan2(dy, dx) : null, handling, dt);
}

/** Where the nth breaker of those that gather sits relative to the place they gather at. */
function slot(n: number): Point {
  const radius = 4.8 * Math.sqrt(n);
  const angle = n * 2.4;
  return { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius };
}

/** Which way it is from one place to another, in radians. */
const bearingTo = (from: Point, to: Point): number => Math.atan2(to.y - from.y, to.x - from.x);
/** The middle of some places. */
const middleOf = (places: readonly Point[]): Point => ({ x: places.reduce((sum, { x }) => sum + x, 0) / places.length, y: places.reduce((sum, { y }) => sum + y, 0) / places.length });
/** Orders to wait at a place, alone. */
const wait = (at: Point, facing = 0): Command => ({ kind: 'go', x: at.x, y: at.y, dx: 0, dy: 0, facing, pace: Infinity });

const inHaven = (at: Point): boolean => Math.hypot(at.x, at.y) <= HAVEN_RADIUS;
const nearestTo = <T extends Point>(at: Point, items: readonly T[]): T | null =>
  items.reduce<T | null>((best, item) => (best && distance(at, best) <= distance(at, item) ? best : item), null);

/** The top speed of the slowest of some ships. */
const slowest = (ships: readonly ShipBody[]): number => Math.min(...ships.map((ship) => FITS[ship.fit].handling.speed));

/** A bulwark draws the fire of every enemy that has it in range. */
const isScreen = (body: Body): boolean => 'fit' in body && body.fit === 'bulwark';


/** Takes out of a list whatever in it has been destroyed, and returns what that was. */
function cull<T extends Body>(bodies: T[]): T[] {
  const lost = bodies.filter((body) => body.hull <= 0);
  for (const body of lost) bodies.splice(bodies.indexOf(body), 1);
  return lost;
}

/** How far off something that is already after a hidden ship, or firing at it, loses it again. */
const LOSE_SIGHT = DUST_SIGHT + 5;
/** How long ships go on after something that has gone into hiding, and how long raiders keep trying to get to where they lost one. */
const TRAIL_MS = 9000;
/** Darters with less of their hull than this run for dust within this far, and come out with this much, or after this long. */
const BOLT = { below: 0.6, within: 75, mended: 0.8, ms: 14_000 };
/** How far from its round a raider goes to fly through a cloud, and a Sniper to fire from the end of a wreck. */
const THROUGH = 70;
const PERCH_WITHIN = 45;

/** How close a ship comes to raiders who are after a people's stores before the people's wardens come out to fight beside it. */
const BESIDE = 40;

export class Field {
  /** What the wardens here fly. */
  private readonly warden: WardenInfo;
  readonly wardens: Warden[];
  private readonly batteries: Body[] = [];
  /** The wardens of the cities here, who fight for the system's holder. */
  private readonly militia: Warden[] = [];
  /** The depots of what the holder has built here. They do not fire, and are fired on only by those told to. */
  private readonly depots: Body[] = [];
  /** Riggers building here, who fire on nobody. */
  private readonly riggers: Body[] = [];
  /** The fortress here, if there is one. It fires as batteries do. */
  private readonly forts: Body[] = [];
  /** Who has a drydock here, whose friends mend faster in the haven. */
  dock: string | null = null;
  /** The freighters lying here, and the raiders who have come for one of them, if any have. */
  private readonly haulers: Body[] = [];
  private readonly robbers: Robber[] = [];
  /** Raiders who have come here for freighters or depots, to tell them apart. */
  private robbed = 0;
  /** The depot raiders have come for, if it is not a freighter they are after. */
  prize: string | null = null;
  /** Whether raiders have come for what this system's own people have, so that their wardens fight them: see pleas.ts. */
  beset = false;
  /** Whose ships have come close to those raiders: their wardens keep to cover but where somebody fights beside them. */
  readonly beside = new Set<string>();
  /** The patrol here, whose ships it has stopped, and whether they are fighting it. */
  private readonly patrol: Warden[] = [];
  private wanted: string | null = null;
  private defied = false;
  /** How far each player is from home here, as an index of REACHES, and whether that goes for breakers too. */
  reach: (player: string) => number = () => 0;
  strays = false;
  /** How many levels up a system's or a signal's own raiders are for each player: see levelsUp(). */
  levels: (player: string) => number = (player) => this.reach(player);
  /** What ships that nobody is watching keep by, if not the place they came in. */
  vigil: Point | null = null;
  /** Whether a player has friends here, so that their ships mend as they should. */
  refuge: (player: string) => boolean = () => true;
  /** Where wardens stand guard, and how many there have been, to tell them apart. */
  private readonly posts: readonly Point[];
  private posted: number;
  /** The asteroid belt running through it, if there is one. */
  belt: Belt | null = null;
  /** What there is to hide in and behind here, and where the suns are: see places.ts. */
  places: readonly Cover[] = [];
  sun: Point | null = null;
  /** Whether raiders use all that against a player, too. They do once everyone with ships here is fair game. */
  wily: (player: string) => boolean = () => false;
  /** Whether two players are friends, who can always see each other. */
  friends: (a: string, b: string) => boolean = () => false;
  /** What each player with ships here could fire at, as of the last step. */
  private against = new Map<string, readonly Body[]>();
  /** When a battery was last hit. */
  private struckAt = -Infinity;
  private readonly raiders: Raider[];
  /** Whether the raiders have come in for a system that nobody guards. */
  private opened = false;
  private readonly breakers: BreakerBody[] = [];
  /** Breakers that have been here, to tell them apart. */
  private mustered = 0;
  /** Whether the breakers here have come in. */
  private landed = false;
  /** What the Tide carried off, if that is still out here. */
  private wreck: SitePlan | null = null;
  private haven: SitePlan | null = null;
  private readonly den: Den | null;
  /** The worlds here that have risen, the ships they have sent up, how many more they have, and when the next come. */
  private readonly risen: Risen[] = [];
  private readonly rebels: Warden[] = [];
  private rebelled = 0;
  private hands = 0;
  private riseAt = 0;
  private readonly plan: Outskirts;
  private readonly random: () => number;
  /** How many enemies each bulwark has drawn so far in this step. */
  private readonly drawn = new Map<string, number>();
  /** Structures with nothing more to be had from them. */
  private readonly spent = new Set<number>();
  private readonly ships = new Map<string, ShipBody>();
  private readonly commands = new Map<string, Command>();
  /** The shape each player's ships fly in. */
  private readonly shapes = new Map<string, Formation>();
  /** Which order each ship was last given, by number, and how many there have been. */
  private readonly told = new Map<string, number>();
  private orders = 0;
  /** How long each player has been at each structure they are using, as `player|site`. */
  private readonly work = new Map<string, number>();
  private readonly hasRead = new Set<string>();
  /** Whom each player has heard out here, as `player|site`, and structures that have gone away. */
  private readonly met = new Set<string>();
  private readonly gone = new Set<number>();
  /** When each player last looked in. */
  private readonly attended = new Map<string, number>();
  /** Players whom raiders leave alone, and whose ships leave them alone, until they go for one: see pirates.ts. */
  truce: Pick<ReadonlySet<string>, 'has'> = new Set<string>();
  /** The pirate whose den this is, if it is one's. It and its raiders go for that player's enemies, and nobody has a truce with them. */
  denOwner: string | null = null;
  /** Those of them who have gone for one here. It is forgotten when they have no ships here any more. */
  private readonly quarrels = new Set<string>();
  /** Players the wardens are at odds with, as of the last step. */
  private foes = new Set<string>();
  /** Heavy shots on their way, with what each will do and whose it is. */
  private shells: { id: number; x: number; y: number; at: number; damage: number; to: 'wardens' | 'tide'; by: string | null }[] = [];
  private shellsFired = 0;
  /** When the last step ended. */
  private now = 0;
  /** Set when a ship has gone in or out of the haven since the last step. */
  private crossed = false;

  /**
   * `posts` are the system's warden posts; the first `left` of them still have
   * their warden. `gone` lists the structures of the outskirts already spent,
   * and `downed` the raiders already destroyed, by number. `random` decides
   * how far round its beat each raider is and what a den sends out, and `kind` is what the wardens fly,
   * which are tougher in a `wild` system.
   */
  constructor(posts: Point[], left: number, plan: Outskirts = { sites: [], raiders: [] }, gone: readonly number[] = [], downed: readonly number[] = [], random: () => number = () => 0, kind: WardenKind = 'sentry', wild = false) {
    this.warden = wild ? wildWarden(WARDENS[kind]) : WARDENS[kind];
    this.posts = posts;
    this.posted = Math.max(posts.length, left);
    this.wardens = posts.slice(0, left).map((post, i) => ({ ...this.body(`w${i}`, post, this.warden.hull), post, prey: null }));
    this.plan = plan;
    this.random = random;
    for (const site of gone) this.spent.add(site);
    this.raiders = plan.raiders.flatMap((beat, n) => (downed.includes(n) ? [] : [this.raider(n, beat, Math.floor(random() * beat.length) % beat.length)]));
    const den = plan.sites.find((site) => site.kind === 'den' && !this.spent.has(site.id));
    this.den = den ? { ...this.body(`d${den.id}`, den, DEN.hull), site: den.id, crew: null, sortieAt: null } : null;
  }

  /** Says how many raiders are left inside the den, and which of those from it are out already. */
  man(crew: number | null, out: readonly number[]): void {
    if (this.den) this.den.crew = crew;
    for (const n of out) if (n < DRAWN_RAIDERS) this.launch(n);
    else this.raiders.push(this.stranger(n, n * 2.4));
  }

  /**
   * What a warden, raider, breaker or battery goes for: a bulwark in range
   * that is not busy enough already, and otherwise whatever is nearest. With
   * `cunning` it is whatever in range is nearest to breaking.
   */
  private targetOf(hunter: Body, prey: readonly Body[], range: number, cunning = false): Body | null {
    const screen = nearestTo(hunter, prey.filter((ship) => isScreen(ship) && distance(ship, hunter) <= range && this.clear(hunter, ship) && (this.drawn.get(ship.id) ?? 0) < SCREENS));
    if (screen) this.drawn.set(screen.id, (this.drawn.get(screen.id) ?? 0) + 1);
    const others = screen ? [] : prey.filter((ship) => !isScreen(ship));
    // One that has its hands full is left alone, unless there is nobody else.
    const near = others.filter((ship) => distance(ship, hunter) <= range && this.clear(hunter, ship));
    if (cunning && near.length > 0) return near.reduce((weakest, ship) => (ship.hull < weakest.hull ? ship : weakest));
    return screen ?? nearestTo(hunter, near.length > 0 ? near : prey);
  }

  /** Whether a shot gets from one place to another. */
  private clear(from: Point, to: Point): boolean {
    return this.places.length === 0 || inTheWay(this.places, from, to) === null;
  }

  /** Whether something is where it cannot be seen from far off: in dust, or keeping still in a belt. In the haven everything is in plain sight. */
  private covered(body: Body): boolean {
    if (inHaven(body)) return false;
    return dustAt(this.places, body) !== null || ('fit' in body && this.belt !== null && speedOf(body) < STILL_SPEED && inBelt(this.belt, body));
  }

  /** Whether its guns have given something away: a moment after it opens fire, and for a while after it stops. */
  private givenAway(body: Body): boolean {
    return this.now - body.firedAt <= GIVEN_AWAY_MS && this.now - body.openedAt >= SURPRISE_MS;
  }

  /** Whether something is seen only from close by. It is for a moment longer once it breaks cover. */
  private hidden(body: Body): boolean {
    return this.now < body.coverUntil && !this.givenAway(body);
  }

  /** Whether whoever hunts ships here can see one, however well hidden. What is already on to one does not lose it so soon. */
  private finds(hunter: Body & { prey?: string | null }, ship: Body): boolean {
    return !this.hidden(ship) || distance(hunter, ship) <= (hunter.prey === ship.id ? LOSE_SIGHT : DUST_SIGHT);
  }

  /** Whether any ship of a player's is close enough to see something, if it is hidden. */
  private spotted(owner: string, body: Body): boolean {
    return !this.hidden(body) || this.shipsOf(owner).some((ship) => distance(ship, body) <= DUST_SIGHT);
  }

  /** Whether any of a ship's enemies can see it, hidden as it is. */
  private watched(ship: ShipBody): boolean {
    return (this.against.get(ship.owner!) ?? []).some((enemy) => {
      const off = distance(enemy, ship);
      return off <= DUST_SIGHT || (off <= LOSE_SIGHT && (enemy.aim === ship.id || (enemy as Partial<Hunter>).prey === ship.id));
    });
  }

  /** Has raiders from elsewhere join those here, in one pack from the edge of the outskirts. */
  summon(count: number, first = DRAWN_RAIDERS): void {
    const from = this.random() * Math.PI * 2;
    for (let n = 0; n < count; n++) {
      const id = Math.max(first - 1, ...this.raiders.map((raider) => raider.n)) + 1;
      this.raiders.push(this.stranger(id, from + n * 0.06));
    }
  }

  /** Has raiders who were lying in wait close in from all round a place. */
  spring(count: number, first: number, at: Point): void {
    const turn = this.random() * Math.PI * 2;
    for (let i = 0; i < count; i++) {
      const angle = turn + (i * Math.PI * 2) / count;
      const from = { x: at.x + Math.cos(angle) * AMBUSH_RADIUS, y: at.y + Math.sin(angle) * AMBUSH_RADIUS };
      this.raiders.push({ ...this.raider(first + i, [from, at], 0), heading: angle + Math.PI });
    }
  }

  /** How many are left of raiders numbered from `first` on. */
  countFrom(first: number): number {
    return this.raiders.filter(({ n }) => n >= first).length;
  }

  private stranger(n: number, angle: number): Raider {
    const beat = Array.from({ length: 8 }, (_, i) => ({ x: Math.cos(angle + (i * Math.PI) / 4) * 120, y: Math.sin(angle + (i * Math.PI) / 4) * 120 }));
    return this.raider(n, beat, 0);
  }

  /** The number of whoever comes out of the den next. */
  private nextOut(): number {
    return Math.max(DEN_RAIDERS - 1, ...this.raiders.map((raider) => raider.n).filter((n) => n < DRAWN_RAIDERS)) + 1;
  }

  /** Sends out one raider from inside the den. It keeps to the space round it until there is something to fight. */
  private launch(n = this.nextOut()): void {
    const from = this.plan.sites.find((site) => site.kind === 'den')!;
    const angle = n * 2.4;
    const beat = Array.from({ length: 6 }, (_, i) => ({ x: from.x + Math.cos(angle + (i * Math.PI) / 3) * 14, y: from.y + Math.sin(angle + (i * Math.PI) / 3) * 14 }));
    this.raiders.push({ ...this.raider(n, beat, 0), x: from.x + Math.cos(angle) * 3, y: from.y + Math.sin(angle) * 3, heading: angle });
  }

  /** Raiders inside the den, or null if nobody has disturbed them, and the numbers of those from it who are out. */
  get crew(): number | null {
    return this.den?.crew ?? null;
  }

  get sorties(): number[] {
    return this.raiders.filter(({ n }) => n >= DEN_RAIDERS).map(({ n }) => n);
  }

  /** The den and those inside it, with when each comes out, as a side for a battle settled elsewhere. */
  siege(): Fighter[] {
    const den = this.den!;
    den.crew ??= denCrew(this.random);
    const side: Fighter[] = [{ id: den.id, fit: 'den', hull: den.hull }];
    let n = this.nextOut();
    for (let inside = den.crew, after = 0; inside > 0; after += denPause(this.random) / 1000) {
      for (let out = denSortie(this.random, inside); out > 0; out--, inside--) {
        const fit = craftOfRaider(n++, this.plan.pack);
        side.push({ id: `${den.id}r${inside}`, fit, hull: RAIDERS[fit].hull, joins: { after, from: den.id } });
      }
    }
    return side;
  }

  /** Leaves the den as such a battle has left it. Raiders who came through go back inside, if there is an inside to go to. */
  settleSiege(left: ReadonlyMap<string, number>): void {
    const den = this.den!;
    den.hull = left.get(den.id) ?? 0;
    den.sortieAt = null;
    den.crew = [...left.keys()].filter((id) => id.startsWith(`${den.id}r`)).length;
    if (den.hull > 0) return;
    this.spent.add(den.site);
    for (; den.crew > 0; den.crew--) this.launch();
  }

  /**
   * Has the worlds listed rise, with so many ships still to send up and so many
   * up already. It is for a field where none has yet; after that the field knows best.
   */
  rise(worlds: readonly ({ body: number; hull: number; max: number } & Point)[], hands: number, up: number): void {
    this.risen.splice(0, Infinity, ...worlds.map(({ body, hull, max, x, y }) => ({ ...this.body(risenId(body), { x, y }, max), hull, body })));
    this.rebels.length = 0;
    this.hands = hands;
    this.riseAt = 0;
    for (let n = 0; n < up && this.risen.length > 0; n++) this.sendUp(this.risen[n % this.risen.length]!);
  }

  /** Whether any world here has risen, which those are and what each can still take, and how many ships they have to send and have sent. */
  get uprising(): { worlds: { body: number; hull: number; max: number }[]; hands: number; up: number } | null {
    return this.risen.length === 0 ? null : { worlds: this.risen.map(({ body, hull, max }) => ({ body, hull, max })), hands: this.hands, up: this.rebels.length };
  }

  /** Has the worlds here fight no more. */
  subside(): void {
    this.risen.length = this.rebels.length = 0;
  }

  private sendUp(world: Risen): void {
    const n = this.rebelled++;
    const angle = n * 2.4;
    const from = { x: world.x + Math.cos(angle) * 8, y: world.y + Math.sin(angle) * 8 };
    const post = { x: world.x + Math.cos(angle) * RAIDER_ORBIT, y: world.y + Math.sin(angle) * RAIDER_ORBIT };
    this.rebels.push({ ...this.body(`u${n}`, from, RAIDER.hull), post, prey: null, heading: angle });
  }

  /** The worlds here that have risen and their ships, as a side for a battle settled elsewhere. The ships still down there give up with the last of the worlds. */
  revolt(): Fighter[] {
    const side: Fighter[] = [...this.risen.map(({ id, hull }) => ({ id, fit: 'world' as const, hull })), ...this.rebels.map(({ id, hull }) => ({ id, fit: 'rebel' as const, hull }))];
    const last = this.risen.reduce((most, world) => (world.hull >= most.hull ? world : most));
    for (let left = this.hands, after = 0; left > 0; after += denPause(this.random) / 1000) {
      for (let n = denSortie(this.random, left); n > 0; n--, left--) side.push({ id: `${last.id}u${left}`, fit: 'rebel', hull: RAIDER.hull, joins: { after, from: last.id } });
    }
    return side;
  }

  /** Leaves them as such a battle has left them, and returns the worlds that have given in. */
  settleRevolt(left: ReadonlyMap<string, number>): number[] {
    for (const body of [...this.risen, ...this.rebels]) body.hull = left.get(body.id) ?? 0;
    cull(this.rebels);
    this.hands = [...left.keys()].filter((id) => /^q\d+u/.test(id)).length;
    return cull(this.risen).map(({ body }) => body);
  }

  private body(id: string, at: Point, hull: number): Body {
    return { id, owner: null, x: at.x, y: at.y, hull, max: hull, aim: null, heading: Math.atan2(at.y, at.x), burn: false, mends: null, target: null, usedAt: -Infinity, shelledAt: null, vx: 0, vy: 0, hitAt: -Infinity, firedAt: -Infinity, openedAt: -Infinity, coverUntil: -Infinity };
  }

  private raider(n: number, beat: Point[], leg: number): Raider {
    const craft = craftOfRaider(n, this.plan.pack);
    return { ...this.body(`r${n}`, beat[leg]!, RAIDERS[craft].hull), craft, n, beat, leg: (leg + 1) % beat.length, prey: null };
  }

  /** Sends raiders to replace those lost: from the den, if it stands, or else, if they hold the system, from where their beats begin. */
  restock(): void {
    if (!this.denStands && !this.opened) return;
    if (this.den) Object.assign(this.den, { crew: null, sortieAt: null });
    // Those who came out to defend the den are back inside it.
    this.raiders.splice(0, this.raiders.length, ...this.raiders.filter(({ n }) => n < DEN_RAIDERS));
    this.plan.raiders.forEach((beat, n) => {
      if (this.raiders.some((raider) => raider.n === n)) return;
      this.raiders.push({ ...this.raider(n, beat, 0), ...(this.denStands && { x: this.den!.x, y: this.den!.y }) });
    });
  }

  /**
   * Says whether the system stands open: with no holder and no wardens left,
   * its raiders come in for it and hold the haven. With `settled` they have
   * been there a while, and at that time are found in place.
   */
  open(open: boolean, settled: number | null = null): void {
    this.opened = open;
    if (open && settled !== null) for (const raider of this.raiders) if (!this.homes(raider)) Object.assign(raider, this.orbit(raider, settled));
  }

  /** Where a raider holding the haven should be: they keep evenly apart as they circle. */
  private orbit(raider: Raider, t: number): Point {
    const angle = (this.raiders.indexOf(raider) / this.raiders.length) * Math.PI * 2 + ((t / 1000) * RAIDER_TURN) % (Math.PI * 2);
    return { x: Math.cos(angle) * RAIDER_ORBIT, y: Math.sin(angle) * RAIDER_ORBIT };
  }

  /** Whether a raider stays by the den it came out of. */
  private homes(raider: Raider): boolean {
    return raider.n >= DEN_RAIDERS && raider.n < DRAWN_RAIDERS && this.denStands;
  }

  /** The raiders there are, wherever they are, with the hull each has. */
  get rovers(): { id: string; hull: number; fit: RaiderCraft }[] {
    return this.raiders.map(({ id, hull, craft }) => ({ id, hull, fit: craft }));
  }

  get denStands(): boolean {
    return this.den !== null && this.den.hull > 0;
  }

  get shipCount(): number {
    return this.ships.size;
  }

  /** Whether any ship is out in the outskirts. */
  get away(): boolean {
    return [...this.ships.values()].some((ship) => !inHaven(ship));
  }

  /** Whether a ship is out in the outskirts. One that only has its place at the back of a formation that stands in the haven is not. */
  outside(shipId: string): boolean {
    const ship = this.ships.get(shipId);
    if (ship === undefined || inHaven(ship)) return false;
    const command = this.commands.get(shipId)!;
    return !(command.kind === 'go' && inHaven(command) && Math.hypot(ship.x, ship.y) <= HAVEN_RADIUS + SPACING * 3);
  }

  /** Whether raiders here and a player's ships leave each other alone. */
  atPeace(owner: string): boolean {
    return this.denOwner !== null ? this.denOwner === owner : this.truce.has(owner) && !this.quarrels.has(owner);
  }

  /** Ends a player's truce with the raiders here, for as long as they have ships here. */
  quarrel(owner: string): void {
    if (this.denOwner !== owner && this.owns(owner)) this.quarrels.add(owner);
  }

  /** Whether a player has gone for raiders they had a truce with. */
  quarrelled(owner: string): boolean {
    return this.quarrels.has(owner);
  }

  /** Whether a player has any ship here. */
  owns(owner: string): boolean {
    return this.shipsOf(owner).length > 0;
  }

  has(shipId: string): boolean {
    return this.ships.has(shipId);
  }

  shipIds(): string[] {
    return [...this.ships.keys()];
  }

  /** Where a ship is. */
  placeOf(shipId: string): Point | undefined {
    const ship = this.ships.get(shipId);
    return ship && { x: ship.x, y: ship.y };
  }

  hullOf(shipId: string): number | undefined {
    return this.ships.get(shipId)?.hull;
  }

  /** Sets a ship's hull after a battle that was settled elsewhere. */
  setHull(shipId: string, hull: number): void {
    const ship = this.ships.get(shipId);
    if (ship) ship.hull = Math.min(ship.max, hull);
  }

  /**
   * Has as many batteries stand here as are listed, for `owner`, at the places
   * given. Those here already keep the hull they have; new ones get theirs from the list.
   */
  arm(owner: string | null, hulls: readonly number[], posts: readonly Point[]): void {
    if (this.batteries.some((battery) => battery.owner !== owner)) this.batteries.length = 0;
    this.batteries.length = Math.min(this.batteries.length, hulls.length);
    for (let i = this.batteries.length; i < hulls.length; i++) {
      const n = posts.findIndex((_, slot) => !this.batteries.some((battery) => battery.id === `b${slot}`));
      this.batteries.push({ ...this.body(`b${n}`, posts[n]!, BATTERY.hull), owner, hull: hulls[i]! });
    }
  }

  /** Has this many wardens of the cities here, for `owner`. Those here already stay as they are; new ones start at their posts. */
  levy(owner: string | null, count: number, posts: readonly Point[]): void {
    if (this.militia.some((guard) => guard.owner !== owner)) this.militia.length = 0;
    this.militia.length = Math.min(this.militia.length, count);
    while (this.militia.length < count) {
      const n = posts.findIndex((_, slot) => !this.militia.some((guard) => guard.id === `c${slot}`));
      this.militia.push({ ...this.body(`c${n}`, posts[n]!, this.warden.hull), owner, post: posts[n]!, prey: null });
    }
  }

  /** Has the depots, stations and great works listed stand here, for `owner`. Those already standing keep the hull they have. */
  supply(owner: string | null, posts: readonly ({ id: string; hull?: number } & Point)[]): void {
    for (const [standing, hull, wanted] of [[this.depots, DEPOT_HULL, posts.filter((post) => !isFortress(post.id))], [this.forts, FORTRESS.hull, posts.filter((post) => isFortress(post.id))]] as const) {
      const kept = standing.filter((depot) => depot.owner === owner && wanted.some((post) => post.id === depot.id));
      standing.splice(0, Infinity, ...kept);
      for (const { id, x, y, hull: own = hull } of wanted) {
        const there = kept.find((depot) => depot.id === id);
        if (!there) standing.push({ ...this.body(id, { x, y }, own), owner });
        // A great work has grown.
        else if (there.max < own) Object.assign(there, { hull: there.hull + own - there.max, max: own });
      }
    }
  }

  /** The fortress here with the hull it has. */
  get fortified(): { id: string; hull: number }[] {
    return this.forts.map(({ id, hull }) => ({ id, hull }));
  }

  /** Has the freighters listed lie here, where they are now. Those already here keep the hull they have. */
  haul(freighters: readonly ({ id: string; owner: string } & Point)[]): void {
    const kept = this.haulers.filter((hauler) => freighters.some(({ id }) => id === hauler.id));
    this.haulers.splice(0, Infinity, ...kept);
    for (const { id, owner, x, y } of freighters) {
      let hauler = kept.find((other) => other.id === id);
      if (!hauler) this.haulers.push((hauler = { ...this.body(id, { x, y }, FREIGHTER_HULL), owner, heading: Math.atan2(-y, -x) }));
      hauler.burn = distance(hauler, { x, y }) > 0.05;
      Object.assign(hauler, { x, y });
    }
  }

  /** Has the Riggers listed at work here. Those already here keep the hull they have. */
  rig(riggers: readonly ({ id: string; owner: string; facing: number } & Point)[]): void {
    const kept = this.riggers.filter((rigger) => riggers.some(({ id }) => id === rigger.id));
    this.riggers.splice(0, Infinity, ...kept);
    for (const { id, owner, facing, x, y } of riggers) {
      let rigger = kept.find((other) => other.id === id);
      if (!rigger) this.riggers.push((rigger = { ...this.body(id, { x, y }, RIGGER_HULL), owner }));
      Object.assign(rigger, { x, y, heading: facing });
    }
  }

  /** Has a band of raiders here for the freighter at `at`. Those here already stay; the rest come in from beyond the haven on its side. */
  waylay(band: readonly RaiderCraft[], at: Point): void {
    this.robbers.length = Math.min(this.robbers.length, band.length);
    while (this.robbers.length < band.length) {
      const craft = band[this.robbers.length]!;
      const n = this.robbed++;
      const angle = Math.atan2(at.y, at.x) + (n % 5) * 0.25 - 0.5;
      const from = { x: Math.cos(angle) * (HAVEN_RADIUS - 2), y: Math.sin(angle) * (HAVEN_RADIUS - 2) };
      const post = { x: at.x + Math.cos(n * 2.4) * 9, y: at.y + Math.sin(n * 2.4) * 9 };
      this.robbers.push({ ...this.body(`h${n}`, from, RAIDERS[craft].hull), craft, post, prey: null, heading: angle + Math.PI });
    }
  }

  /** The raiders here for a freighter, with the hull each has. */
  get waylaying(): { id: string; hull: number; craft: RaiderCraft }[] {
    return this.robbers.map(({ id, hull, craft }) => ({ id, hull, craft }));
  }

  /** The cities' wardens here with the hull each has. */
  get levied(): { id: string; hull: number }[] {
    return this.militia.map(({ id, hull }) => ({ id, hull }));
  }

  /**
   * Has this many breakers here: those there already, and if they are too few,
   * more at `post`, where they gather. Once they have `landed` they come in.
   */
  storm(count: number, post: Point, landed: boolean): void {
    this.landed = landed;
    // Those who stayed behind from an earlier Tide give way to the next.
    const held = this.breakers[0];
    if (held && distance(held.muster, post) > 0.1) this.breakers.length = 0;
    this.breakers.length = Math.min(this.breakers.length, count);
    while (this.breakers.length < count) {
      const { x, y } = slot(this.breakers.length);
      const place = { x: post.x + x * 1.5, y: post.y + y * 1.5 };
      this.breakers.push({ ...this.body(`t${this.mustered++}`, place, BREAKER.hull), post: place, muster: post, prey: null, heading: Math.atan2(-place.y, -place.x) });
    }
  }

  /** Says whether what the Tide carried off is out here, and where. */
  strew(at: Point | null): void {
    this.wreck = at && { x: at.x, y: at.y, id: WRECK_SITE, kind: 'wreck', worth: 0 };
  }

  /** The same of the people who got away from what it took. */
  shelter(at: Point | null): void {
    this.haven = at && { x: at.x, y: at.y, id: SURVIVOR_SITE, kind: 'survivors', worth: 0 };
  }

  private get sites(): SitePlan[] {
    if (!this.wreck && !this.haven && this.gone.size === 0) return this.plan.sites;
    return [...this.plan.sites.filter(({ id }) => !this.gone.has(id)), ...[this.wreck, this.haven].filter((site) => site !== null)];
  }

  /** Has a structure be used up without a ship having done it, or go away altogether. */
  spend(site: number, away = false): void {
    this.spent.add(site);
    if (away) this.gone.add(site);
  }

  /** Whether raiders who look only for what moves would miss a ship: see STILL_SPEED. */
  private still(ship: ShipBody, t: number): boolean {
    return ship.target === null && speedOf(ship) < STILL_SPEED && t - ship.hitAt > STILL_MS;
  }

  /** Has a raider that does not fight fly its round, or run from whoever is near. */
  private flee(raider: Raider, ships: readonly ShipBody[], t: number, dt: number): void {
    raider.prey = null;
    const near = ships.filter((ship) => distance(ship, raider) <= COURIER_SIGHT);
    const spent = t < (raider.spentUntil ?? 0);
    const handling = { ...RAIDERS.darter.handling, speed: near.length === 0 ? COURIER_SPEED.cruise : spent ? COURIER_SPEED.spent : COURIER_SPEED.sprint };
    if (near.length === 0) return fly(raider, raider.beat[raider.leg]!, handling, dt);
    if (!spent) {
      raider.ran = (raider.ran ?? 0) + dt * 1000;
      if (raider.ran >= COURIER_WIND.sprintMs) Object.assign(raider, { ran: 0, spentUntil: t + COURIER_WIND.coolMs });
    }
    // Away from each of them, the nearest most of all, and before it meets the edge, along it.
    let [x, y] = [0, 0];
    for (const ship of near) {
      const d = Math.max(1, distance(ship, raider));
      x += (raider.x - ship.x) / d ** 2;
      y += (raider.y - ship.y) / d ** 2;
    }
    const out = Math.hypot(raider.x, raider.y);
    const k = Math.hypot(x, y) || 1;
    [x, y] = [x / k, y / k];
    const [nx, ny] = [raider.x / (out || 1), raider.y / (out || 1)];
    const outward = x * nx + y * ny;
    if (out > COURIER_EDGE && outward > -0.3) {
      const way = x * -ny + y * nx >= 0 ? 1 : -1;
      const pull = Math.min(1, (out - COURIER_EDGE) / 25);
      [x, y] = [-ny * way - nx * pull * 0.8, nx * way - ny * pull * 0.8];
    }
    const length = Math.hypot(x, y) || 1;
    push(raider, (x / length) * handling.speed, (y / length) * handling.speed, Math.atan2(y, x), handling, dt);
  }

  /** The breakers here with the hull each has. */
  get storming(): { id: string; hull: number }[] {
    return this.breakers.map(({ id, hull }) => ({ id, hull }));
  }

  /** The batteries and wardens here with the hull each has, by id. */
  get guns(): { id: string; hull: number }[] {
    return this.batteries.map(({ id, hull }) => ({ id, hull }));
  }
  get guards(): { id: string; hull: number }[] {
    return this.wardens.map(({ id, hull }) => ({ id, hull }));
  }

  /** Whether a battery has been hit in the last `ms`. */
  underFire(t: number, ms: number): boolean {
    return t - this.struckAt < ms;
  }

  /** Whether a ship here is in a fight, or just has been. */
  engaged(id: string): boolean {
    const ship = this.ships.get(id);
    return ship !== undefined && (ship.target !== null || this.now - ship.hitAt < REPAIR_DELAY_MS);
  }

  /** How many raiders are after a ship. */
  raidersAfter(id: string): number {
    return [...this.raiders, ...this.robbers].filter(({ prey }) => prey === id).length;
  }

  /** Whether nobody's ships and the wardens here are fighting, nor have for a while. */
  get calm(): boolean {
    return this.wardens.every((warden) => warden.prey === null && this.now - warden.hitAt > REPAIR_DELAY_MS);
  }

  /** Has more wardens come to the help of those here, from the side of the haven away from whoever they are fighting. */
  reinforce(count: number): void {
    const foes = [...this.ships.values()].filter((ship) => this.foes.has(ship.owner!));
    const from = foes.length > 0 ? Math.atan2(-middleOf(foes).y, -middleOf(foes).x) : 0;
    for (let n = 0; n < count; n++) {
      const angle = from + (n - (count - 1) / 2) * 0.15;
      const at = { x: Math.cos(angle) * (HAVEN_RADIUS - 2), y: Math.sin(angle) * (HAVEN_RADIUS - 2) };
      const post = this.posts.find((free) => !this.wardens.some((warden) => warden.post === free)) ?? { x: Math.cos(angle) * 20, y: Math.sin(angle) * 20 };
      this.wardens.push({ ...this.body(`w${this.posted++}`, at, this.warden.hull), post, prey: null, heading: angle + Math.PI });
    }
  }

  /** Has a patrol of this many wait here for a player's ships, or fight them. Those here already stay. */
  halt(owner: string | null, count: number, fighting: boolean): void {
    if (owner !== this.wanted) this.patrol.length = 0;
    this.wanted = owner;
    if (count === 0) this.defied = false;
    else this.defied ||= fighting;
    this.patrol.length = Math.min(this.patrol.length, count);
    if (owner === null || this.patrol.length >= count) return;
    const ships = this.shipsOf(owner);
    const posts = patrolPosts(ships.length > 0 ? middleOf(ships) : { x: 1, y: 0 }, count);
    while (this.patrol.length < count) {
      const post = posts[this.patrol.length]!;
      this.patrol.push({ ...this.body(`g${this.patrol.length}`, post, PATROL.hull), post, prey: null, heading: Math.atan2(post.y, post.x) });
    }
  }

  /** The patrol here with the hull each of its ships has, and whether it is being fought. */
  get halting(): { id: string; hull: number }[] {
    return this.patrol.map(({ id, hull }) => ({ id, hull }));
  }
  get resisted(): boolean {
    return this.defied && this.patrol.length > 0;
  }

  /** Has one of the wardens give up and leave. */
  yield(): void {
    this.wardens.pop();
  }

  /** Has one of the raiders leave for good, or if none is named those who are left give up the den. */
  desert(n: number | null): void {
    if (n !== null) this.raiders.splice(0, this.raiders.length, ...this.raiders.filter((raider) => raider.n !== n));
    else if (this.den) {
      this.spent.add(this.den.site);
      this.den.hull = 0;
    }
  }

  /** The players with ships this near to a place. */
  about(at: Point, radius: number): string[] {
    return [...new Set([...this.ships.values()].filter((ship) => distance(ship, at) <= radius).map((ship) => ship.owner!))];
  }

  /** Breakers left, wherever they came from. */
  get prowling(): number {
    return this.breakers.length;
  }

  /** Mends every battery. */
  repair(): void {
    for (const battery of this.batteries) battery.hull = battery.max;
  }

  /** Leaves the batteries, or the wardens, with what a battle settled elsewhere has left them. Those not listed are gone. */
  settle(which: 'batteries' | 'forts' | 'militia' | 'wardens' | 'raiders' | 'robbers' | 'patrol', left: ReadonlyMap<string, number>): void {
    for (const body of this[which]) body.hull = left.get(body.id) ?? 0;
    cull<Body>(this[which]);
  }

  /** Puts a player's ships back at the edge of the haven, out of reach, after they have broken off a battle settled elsewhere. */
  withdraw(owner: string): void {
    this.shipsOf(owner).filter(inHaven).forEach((ship, n) => {
      const angle = Math.atan2(ship.y, ship.x) + n * EDGE_STEP;
      Object.assign(ship, { x: Math.cos(angle) * ENTRY_RADIUS, y: Math.sin(angle) * ENTRY_RADIUS, vx: 0, vy: 0, aim: null, target: null, burn: false });
      this.commands.set(ship.id, wait(ship));
    });
  }

  private shipsOf(owner: string, ids?: readonly string[]): ShipBody[] {
    return [...this.ships.values()].filter((ship) => ship.owner === owner && (!ids || ids.includes(ship.id)));
  }

  /**
   * Puts an arriving ship in the field. It joins its owner's ships in the haven
   * if they have any there; otherwise it appears at the edge of it, at the
   * bearing given (a number from 0 to 1), and waits. If a ship of someone
   * `hostile` is near that place, it appears further round instead. One that
   * comes `from` somewhere here appears there.
   */
  add(shipId: string, owner: string, hull: number, bearing: number, hostile: (a: string, b: string) => boolean = () => false, fit: Fit = 'cutter', from: Point | null = null): void {
    const mates = this.shipsOf(owner).filter(inHaven);
    const mate = mates[0];
    const enemies = [...this.ships.values()].filter((ship) => hostile(owner, ship.owner!));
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
    const beside = mate && !from ? this.besideAtEdge(mate, mates) : null;
    if (mate) at = beside ?? { x: mate.x + 2, y: mate.y + 2 };
    if (from) at = { x: from.x, y: from.y };
    this.ships.set(shipId, { ...this.body(shipId, at, FITS[fit].hull), owner, fit, pierced: null, saw: null, hull: Math.min(FITS[fit].hull, Math.max(1, hull)), heading: (beside ? undefined : mate?.heading) ?? Math.atan2(-at.y, -at.x) });
    // It takes its place in the formation it joins, if that is going or standing somewhere.
    const lead = from ? undefined : mate && this.commands.get(mate.id);
    this.commands.set(shipId, wait(at));
    this.told.set(shipId, this.orders);
    if (beside || lead?.kind !== 'go') return;
    const group = mates.filter((ship) => {
      const command = this.commands.get(ship.id)!;
      return command.kind === 'go' && distance(command, lead) < 0.1;
    });
    this.arrange([...group, this.ships.get(shipId)!], lead, lead.facing, lead.pace);
  }

  /**
   * The free place nearest to a ship that waits at the edge of the haven, along
   * the edge. A formation there would have its front in reach of whatever
   * guards the system and its back out in the outskirts. Null if it is
   * somewhere else, or going somewhere, or at a signal, which has neither.
   */
  private besideAtEdge(mate: ShipBody, mates: readonly ShipBody[]): Point | null {
    const waiting = (ship: ShipBody): Point | null => {
      const command = this.commands.get(ship.id)!;
      return command.kind === 'go' && command.dx === 0 && command.dy === 0 && Math.abs(Math.hypot(command.x, command.y) - ENTRY_RADIUS) < 1 ? command : null;
    };
    const by = this.plan.carries ? null : waiting(mate);
    if (!by) return null;
    const taken = mates.flatMap((ship) => waiting(ship) ?? []);
    for (let n = 1; ; n++) {
      const angle = Math.atan2(by.y, by.x) + (n % 2 === 1 ? 1 : -1) * Math.ceil(n / 2) * EDGE_STEP;
      const place = { x: Math.cos(angle) * ENTRY_RADIUS, y: Math.sin(angle) * ENTRY_RADIUS };
      if (n * EDGE_STEP > Math.PI * 2 || taken.every((other) => distance(other, place) > SPACING * 0.9)) return place;
    }
  }

  /** Changes a ship's fit. It is as damaged after as before. */
  refit(shipId: string, fit: Fit): void {
    const ship = this.ships.get(shipId);
    if (!ship) return;
    ship.hull = (ship.hull / ship.max) * FITS[fit].hull;
    ship.max = FITS[fit].hull;
    ship.fit = fit;
  }

  remove(shipId: string): void {
    const owner = this.ships.get(shipId)?.owner;
    this.ships.delete(shipId);
    if (owner && !this.owns(owner)) this.quarrels.delete(owner);
    this.commands.delete(shipId);
    this.told.delete(shipId);
  }

  /** Has some of a player's ships take their places in formation round a point, or with `cover` in whatever there is to hide in at it. */
  private arrange(ships: readonly ShipBody[], at: Point, facing: number, pace: number, cover = false): void {
    const formed = [...formUp(ships, this.shapes.get(ships[0]!.owner!) ?? 'wedge', facing)];
    const offsets = formed.map(([, offset]) => offset);
    const stand = cover ? standIn(this, at, offsets) : { at, offsets };
    formed.forEach(([ship], i) => this.commands.set(ship.id, { kind: 'go', x: stand.at.x, y: stand.at.y, dx: stand.offsets[i]!.x, dy: stand.offsets[i]!.y, facing, pace }));
  }

  /** Notes that some ships have been given an order. */
  private order(ships: readonly ShipBody[]): void {
    this.orders++;
    for (const ship of ships) this.told.set(ship.id, this.orders);
  }

  /**
   * Sends a player's ships, or those of them named, to a point, in the
   * formation given or else the last one they flew. Returns false if there are none.
   */
  steer(owner: string, x: number, y: number, ids?: readonly string[], formation?: Formation): boolean {
    if (formation) this.shapes.set(owner, formation);
    const ships = this.shipsOf(owner, ids);
    if (ships.length === 0) return false;
    const d = Math.hypot(x, y);
    const k = d > FIELD_RADIUS ? FIELD_RADIUS / d : 1;
    const to = { x: x * k, y: y * k };
    const from = middleOf(ships);
    // Sent only a little way, they do not wheel about.
    const before = this.commands.get(ships[0]!.id)!;
    const facing = distance(from, to) > SPACING * 1.5 ? bearingTo(from, to) : before.kind === 'go' ? before.facing : ships[0]!.heading;
    this.order(ships);
    this.arrange(ships, to, facing, slowest(ships), true);
    for (const ship of ships) ship.target = null;
    return true;
  }

  /**
   * Gathers a player's ships, or those of them named, into a formation, each
   * as fast as it can go. They gather where most of them are; of two, at the
   * one that was left where it was. Returns false if there are none.
   */
  form(owner: string, formation: Formation, ids?: readonly string[]): boolean {
    this.shapes.set(owner, formation);
    const ships = this.shipsOf(owner, ids);
    if (ships.length === 0) return false;
    const away = (ship: ShipBody) => ships.reduce((sum, other) => sum + distance(ship, other), 0);
    const anchor = ships.reduce((best, ship) => {
      const nearer = away(best) - away(ship);
      return nearer > 1 || (nearer > -1 && this.told.get(ship.id)! < this.told.get(best.id)!) ? ship : best;
    });
    // Where it will be once it has stopped.
    const slide = speedOf(anchor) / (2 * FITS[anchor.fit].handling.thrusters);
    this.order(ships);
    this.arrange(ships, { x: anchor.x + anchor.vx * slide, y: anchor.y + anchor.vy * slide }, anchor.heading, Infinity);
    for (const ship of ships) ship.target = null;
    return true;
  }

  /**
   * Sends a player's ships, or those of them named, after an enemy they can
   * see, or a den that is `charted`, which does not move. They keep firing on it, even flown elsewhere by hand, until it is
   * destroyed or lost sight of, or they are sent somewhere else. Returns
   * false if there is no such thing, or none of their ships.
   */
  pursue(owner: string, id: string, ids?: readonly string[], charted = false): boolean {
    const target = this.bodyOf(id);
    if (!target || target.owner === owner || !(this.sees(owner, target) || (charted && target === this.den))) return false;
    const ships = this.shipsOf(owner, ids);
    if (this.atPeace(owner) && (target === this.den || [...this.raiders, ...this.robbers].includes(target as Raider))) {
      // Nobody goes for raiders of their own. With others, that is the end of the truce.
      if (this.denOwner === owner) return false;
      if (ships.length > 0) this.quarrel(owner);
    }
    // Going for a patrol is all it takes to start a fight with it.
    if (this.patrol.includes(target as Warden)) {
      if (this.wanted !== owner) return false;
      if (ships.length > 0) this.defied = true;
    }
    const pace = slowest(ships);
    this.order(ships);
    for (const ship of ships) {
      this.commands.set(ship.id, { kind: 'chase', id, pace });
      ship.target = id;
    }
    return ships.length > 0;
  }

  /**
   * Sets off the specials of a player's ships, or those of them named, that
   * are ready and would do something. Returns how many it set off.
   */
  special(owner: string, t: number, ids?: readonly string[]): number {
    let used = 0;
    for (const ship of this.shipsOf(owner, ids)) {
      if (t - ship.usedAt < SPECIALS[ship.fit].waitMs) continue;
      if (ship.fit === 'cutter' && ship.aim === null) continue;
      if (ship.fit === 'lance') {
        // At the target its pilot named if that is in range, whatever stands in front of it.
        const named = ship.target !== null ? this.bodyOf(ship.target) : undefined;
        ship.pierced = named && distance(named, ship) <= FITS.lance.range && this.clear(ship, named) && this.spotted(owner, named) ? named.id : ship.aim;
        if (ship.pierced === null) continue;
      } else if (ship.fit === 'flagship') {
        if (ship.aim === null) continue;
      } else if (ship.fit === 'tender') {
        const hurt = this.friendsBy(ship).filter((friend) => friend.hull < friend.max);
        if (hurt.length === 0) continue;
        for (const friend of hurt) friend.hull = Math.min(friend.max, friend.hull + RESTORE_HULL);
      }
      ship.usedAt = t;
      used++;
    }
    return used;
  }

  /** The ships a tender's burst mends: itself and its pilot's others beside it. */
  private friendsBy(tender: ShipBody): ShipBody[] {
    return this.shipsOf(tender.owner!).filter((ship) => distance(ship, tender) <= TENDER_RANGE);
  }

  private bodyOf(id: string): Body | undefined {
    if (this.denStands && this.den!.id === id) return this.den!;
    return this.ships.get(id) ?? [...this.wardens, ...this.batteries, ...this.militia, ...this.depots, ...this.forts, ...this.haulers, ...this.riggers, ...this.robbers, ...this.patrol, ...this.raiders, ...this.risen, ...this.rebels, ...this.breakers].find((body) => body.id === id);
  }

  /** Whether a player can see something: see view(). */
  private sees(owner: string, body: Body): boolean {
    if (!this.spotted(owner, body)) return false;
    if (body.id.startsWith('w') && this.wardens.includes(body as Warden) && !this.spots(owner, body as Warden)) return false;
    return inHaven(body) || (this.plan.flees === true && this.raiders.includes(body as Raider)) || this.breakers.includes(body as BreakerBody) || this.risen.includes(body as Risen) || this.shipsOf(owner).some((ship) => distance(ship, body) <= FITS[ship.fit].sensors);
  }

  /**
   * Flies a player's ships, or those of them named, by hand: they make for the
   * direction given, at top speed for one of length 1. It must be repeated
   * within HELM_MS. A direction of nothing lets go, and they glide to a stop.
   */
  helm(owner: string, x: number, y: number, t: number, ids?: readonly string[]): boolean {
    const length = Math.hypot(x, y);
    const k = length > 1 ? 1 / length : 1;
    const ships = this.shipsOf(owner, ids);
    const pace = slowest(ships);
    this.order(ships);
    for (const ship of ships) {
      if (length > 0.01) this.commands.set(ship.id, { kind: 'helm', x: x * k, y: y * k, until: t + HELM_MS, pace });
      else if (this.commands.get(ship.id)?.kind === 'helm') this.commands.set(ship.id, { kind: 'glide' });
    }
    return ships.length > 0;
  }

  /** Notes that a player is watching. Ships in the outskirts come home if nobody has been for a while. */
  attend(owner: string, t: number): void {
    this.attended.set(owner, t);
  }

  /** Whether they are still taken to be. */
  attends(owner: string, t: number): boolean {
    return t - (this.attended.get(owner) ?? t) <= UNATTENDED_MS;
  }

  private moveShip(ship: ShipBody, foes: readonly Body[], t: number, dt: number): void {
    let command = this.commands.get(ship.id)!;
    const { standoff } = FITS[ship.fit];
    let { handling } = FITS[ship.fit];
    if (ship.fit === 'runner' && this.isUsing(ship, t)) handling = { speed: handling.speed * SURGE.speed, engine: handling.engine * SURGE.engine, thrusters: handling.thrusters * SURGE.thrusters, turn: handling.turn };
    let trail: Point | null = null;
    if (ship.target !== null) {
      const named = foes.find((enemy) => enemy.id === ship.target);
      if (named && (named === this.den || this.sees(ship.owner!, named))) ship.saw = { x: named.x, y: named.y, at: t };
      // One that has gone into hiding is followed to where it was last seen.
      else if (named && ship.saw && this.hidden(named) && t - ship.saw.at < TRAIL_MS) trail = ship.saw;
      else ship.target = null;
    }
    // With what it was after gone, it comes to rest where it is.
    if (command.kind === 'chase' && ship.target !== command.id) command = { kind: 'glide' };
    if (command.kind === 'helm' && t > command.until) command = { kind: 'glide' };
    if (!this.attended.has(ship.owner!)) this.attended.set(ship.owner!, t);
    const unattended = t - this.attended.get(ship.owner!)! > UNATTENDED_MS;
    if (unattended && this.vigil) {
      const { x, y } = this.vigil;
      if (!(command.kind === 'go' && distance(command, this.vigil) < VIGIL_RADIUS + 1)) {
        const angle = bearingTo(this.vigil, ship);
        command = wait({ x: x + Math.cos(angle) * VIGIL_RADIUS, y: y + Math.sin(angle) * VIGIL_RADIUS });
      }
    } else if (unattended && !inHaven(ship) && !(command.kind === 'go' && inHaven(command))) {
      const k = ENTRY_RADIUS / Math.hypot(ship.x, ship.y);
      command = wait({ x: ship.x * k, y: ship.y * k });
    }
    if (command.kind === 'glide' && speedOf(ship) < 0.3) command = wait(ship, ship.heading);
    this.commands.set(ship.id, command);

    if (command.kind === 'glide') return push(ship, 0, 0, null, { ...handling, engine: 0, thrusters: GLIDE }, dt);
    // A surge breaks formation: that is what it is for.
    const speed = ship.fit === 'runner' && this.isUsing(ship, t) ? handling.speed : Math.min(handling.speed, command.pace);
    if (command.kind === 'helm') return push(ship, command.x * speed, command.y * speed, Math.atan2(command.y, command.x), handling, dt);
    if (command.kind === 'chase' && trail) return fly(ship, trail, { ...handling, speed }, dt);
    // Sent at an enemy, it holds off at a distance while the enemy lives, and a group spreads out round it.
    const after = command.kind === 'chase' ? command.id : ship.aim;
    const foe = after !== null ? foes.find((enemy) => enemy.id === after) : undefined;
    let to = command.kind === 'chase' ? { x: foe!.x, y: foe!.y } : { x: command.x + command.dx, y: command.y + command.dy };
    if (foe && (command.kind === 'chase' || distance(command, foe) < standoff)) {
      // Sent to one side of the enemy, it holds off on that side; sent at it, on the side it comes from.
      const aside = command.kind === 'go' && distance(command, foe) > 3;
      const angle = bearingTo(foe, aside ? to : ship) + this.elbowRoom(ship, foe, standoff);
      // It keeps that distance from where the enemy is about to be, so as not to be run into.
      to = this.clearOf(foe, angle, standoff);
    }
    fly(ship, to, { ...handling, speed }, dt);
  }

  /** Where a ship holds off from an enemy on one side of it, or if something would be in the way of its shots from there, as near to that as it can fire from. */
  private clearOf(foe: Body, angle: number, standoff: number): Point {
    const on = { x: foe.x + foe.vx * LEAD, y: foe.y + foe.vy * LEAD };
    const at = (turn: number): Point => ({ x: on.x + Math.cos(angle + turn) * standoff, y: on.y + Math.sin(angle + turn) * standoff });
    for (let i = 0; i <= 12; i++) {
      for (const way of i === 0 ? [0] : [1, -1]) {
        const to = at((way * i * Math.PI) / 12);
        if (this.clear(to, on)) return to;
      }
    }
    return on;
  }

  /** How far round an enemy a ship holding off from it should shift, in radians, to keep clear of its pilot's others there. */
  private elbowRoom(ship: ShipBody, foe: Body, standoff: number): number {
    const at = bearingTo(foe, ship);
    let shift = 0;
    for (const mate of this.shipsOf(ship.owner!)) {
      if (mate === ship || distance(mate, foe) > standoff * 2 || Math.abs(FITS[mate.fit].standoff - standoff) >= SPACING) continue;
      const off = at - bearingTo(foe, mate);
      const apart = Math.atan2(Math.sin(off), Math.cos(off));
      const room = SPACING / standoff - Math.abs(apart);
      if (room > 0) shift += ((Math.abs(apart) > 0.001 ? apart > 0 : ship.id > mate.id) ? 1 : -1) * room * 0.6;
    }
    return Math.max(-1, Math.min(1, shift));
  }

  /**
   * Plays out one step ending at time `t`, and returns what happened in it.
   * `hostile` says whether two players are enemies here, and `stance` what
   * this system's people are to a player.
   */
  step(t: number, hostile: (a: string, b: string) => boolean = () => false, stance: (player: string) => Stance = () => 'enemy'): FieldEvents {
    const dt = FIELD_STEP_MS / 1000;
    this.now = t;
    this.drawn.clear();
    const ships = [...this.ships.values()];
    const owners = [...new Set(ships.map((ship) => ship.owner!))];
    const allies = owners.filter((owner) => stance(owner) === 'ally');
    // Wardens stand by an ally whose ships are in the haven with them, but do not choose between two allies.
    const defended = allies.filter((owner) => this.shipsOf(owner).some(inHaven));
    this.foes = new Set(owners.filter((owner) => stance(owner) === 'enemy' || (!allies.includes(owner) && defended.some((ally) => hostile(ally, owner)))));
    const atPeace = new Set(owners.filter((owner) => this.atPeace(owner)));
    // What raiders go for: everyone but those they have a truce with.
    const fair = ships.filter((ship) => !atPeace.has(ship.owner!));
    const enemies = new Map<string, Body[]>();
    for (const { owner } of ships) {
      const truce = atPeace.has(owner!);
      if (!enemies.has(owner!)) enemies.set(owner!, [...(this.foes.has(owner!) ? this.wardens.filter((warden) => this.spots(owner!, warden)) : []), ...(truce ? [] : [...this.raiders, ...this.robbers, ...this.rebels]), ...(this.defied && owner === this.wanted ? this.patrol : []), ...this.breakers, ...[...this.batteries, ...this.forts, ...this.militia, ...this.depots, ...this.haulers, ...this.riggers].filter((post) => hostile(owner!, post.owner!)), ...ships.filter((other) => hostile(owner!, other.owner!)), ...(this.denStands && !truce ? [this.den!] : []), ...(truce ? [] : this.risen)]);
    }

    for (const ship of ships) {
      const before = inHaven(ship);
      this.moveShip(ship, enemies.get(ship.owner!)!, t, dt);
      if (inHaven(ship) !== before) this.crossed = true;
      const speed = speedOf(ship);
      if (this.belt && ROCK_DAMAGE[ship.fit] > 0 && speed > ROCK_SPEED && inBelt(this.belt, ship)) {
        ship.hull = Math.min(ship.hull, Math.max(1, ship.hull - ROCK_DAMAGE[ship.fit] * speed * dt));
        ship.hitAt = t;
      }
    }
    for (const body of [...ships, ...this.raiders]) if (this.covered(body)) body.coverUntil = t + SURPRISE_MS;
    this.against = enemies;
    // Raiders make use of what there is here only against those who are past the beginning.
    const sly = this.places.length > 0 && owners.length > 0 && owners.every((owner) => this.wily(owner));

    // Those who come for a people's stores are too many for their wardens, who only take on whichever of them somebody else has come close to.
    if (this.robbers.length === 0) this.beside.clear();
    const helpers = this.beset ? ships.filter((ship) => !this.foes.has(ship.owner!) && !this.atPeace(ship.owner!)) : [];
    const met = helpers.length === 0 ? [] : this.robbers.filter((robber) => {
      const by = helpers.filter((ship) => distance(ship, robber) <= BESIDE);
      for (const { owner } of by) this.beside.add(owner!);
      return by.length > 0;
    });

    // Wardens pick their prey, chase it, or go home.
    for (const warden of this.wardens) {
      const { aggro, leash, range, handling } = this.warden;
      const within = warden.prey !== null ? leash : aggro;
      const prey: Body[] = [...ships.filter((ship) => this.foes.has(ship.owner!)), ...met];
      this.hunt(warden, this.targetOf(warden, prey.filter((enemy) => distance(enemy, warden.post) <= within && this.finds(warden, enemy)), range), warden.post, range, handling, dt);
    }
    // The cities' wardens do so too, for the holder's enemies, and for breakers.
    for (const guard of this.militia) {
      const { aggro, leash, range, handling } = this.warden;
      const within = guard.prey !== null ? leash : aggro;
      const prey: Body[] = [...ships.filter((ship) => hostile(guard.owner!, ship.owner!)), ...this.breakers, ...this.robbers];
      this.hunt(guard, this.targetOf(guard, prey.filter((enemy) => distance(enemy, guard.post) <= within && this.finds(guard, enemy)), range), guard.post, range, handling, dt);
    }
    // Raiders do the same, and between times they fly their beats. They keep to the outskirts, unless the system stands open.
    // Those from inside a den stay by it while it stands. One left with nobody and no den goes looking for whoever flies out, so that nobody has to look for it.
    const alone = this.raiders.length === 1 && !this.denStands;
    for (const raider of this.raiders) {
      if (this.plan.flees) {
        if (distance(raider, raider.beat[raider.leg]!) < 6) raider.leg = (raider.leg + 1) % raider.beat.length;
        this.flee(raider, fair, t, dt);
        continue;
      }
      const next = this.nextOn(raider, sly);
      const home = this.opened && !this.homes(raider) ? this.orbit(raider, t) : next;
      if (distance(raider, next) < 6) raider.leg = (raider.leg + 1) % raider.beat.length;
      const { range, handling, kind } = RAIDERS[raider.craft];
      if (sly && kind === 'darter' && this.bolts(raider, fair, t)) {
        raider.prey = null;
        fly(raider, raider.bolt!, handling, dt);
        continue;
      }
      // Those who came for the ships here go straight for them.
      const within = alone || raider.n >= AMBUSH_RAIDERS ? Infinity : raider.prey !== null ? RAIDER_CHASE : RAIDER_SIGHT;
      // On its round, one does not see who comes at it out of the sun.
      const dazzled = (ship: ShipBody) => within === RAIDER_SIGHT && !raider.mark && distance(ship, raider) > SUN_SIGHT && inTheSun(this.sun, raider, ship) && !this.givenAway(ship);
      const prey = this.targetOf(raider, fair.filter((ship) => (this.opened || raider.n >= AMBUSH_RAIDERS || !inHaven(ship)) && distance(ship, raider) <= within && !(this.plan.hush && this.still(ship, t)) && this.finds(raider, ship) && !dazzled(ship)), range, true);
      this.hunt(raider, prey, home, range, handling, dt, sly && kind === 'sniper' && prey ? this.perch(raider, prey, range) : null);
    }

    // Ships from worlds that have risen go for whoever comes near one of those, or near them.
    for (const rebel of this.rebels) {
      const within = (ship: ShipBody) => distance(ship, rebel) <= (rebel.prey !== null ? RAIDER_CHASE : RAIDER_SIGHT) || this.risen.some((world) => distance(ship, world) <= RAIDER_CHASE);
      this.hunt(rebel, this.targetOf(rebel, fair.filter((ship) => within(ship) && this.finds(rebel, ship)), RAIDER.range, true), rebel.post, RAIDER.range, RAIDER_HANDLING, dt);
    }

    // Raiders who have come for a freighter keep round it, and go for whatever comes near that could stop them.
    for (const robber of this.robbers) {
      const { range, handling } = RAIDERS[robber.craft];
      const within = robber.prey !== null ? RAIDER_CHASE : RAIDER_SIGHT;
      const prey: Body[] = [...fair.filter(inHaven), ...this.batteries, ...this.forts, ...this.militia].filter((enemy) => distance(enemy, robber.post) <= within);
      // With nobody in their way, they go for any Rigger at work here, and those who have come for a depot break into it.
      const prize = this.prize === null ? undefined : this.depots.find((depot) => depot.id === this.prize);
      this.hunt(robber, this.targetOf(robber, prey, range) ?? nearestTo(robber, this.riggers) ?? prize ?? null, robber.post, range, handling, dt);
    }

    // A patrol waits, until it is defied.
    for (const guard of this.patrol) {
      const prey = this.defied ? ships.filter((ship) => ship.owner === this.wanted && inHaven(ship)) : [];
      this.hunt(guard, this.targetOf(guard, prey, PATROL.range, true), guard.post, PATROL.range, PATROL.handling, dt);
    }

    // Breakers go for ships near where they gather, and once they have come in, for everything in the haven.
    // Round what a Tide left they come all together, as soon as one of them has seen anyone.
    const roused = this.strays && this.breakers.some((breaker) => breaker.prey !== null || breaker.hull < BREAKER.hull);
    for (const breaker of this.breakers) {
      const within = roused || breaker.prey !== null ? BREAKER.chase : BREAKER.sight;
      const near = ships.filter((ship) => (inHaven(ship) ? this.landed : distance(ship, this.landed ? breaker : breaker.post) <= within) && this.finds(breaker, ship));
      const rest = this.landed ? { x: 0, y: 0 } : breaker.post;
      this.hunt(breaker, this.targetOf(breaker, this.landed ? [...near, ...this.batteries, ...this.forts, ...this.militia] : near, BREAKER.range), rest, BREAKER.range, BREAKER.handling, dt);
    }

    // Everyone fires at the nearest enemy in range. Damage lands together, so neither side shoots first.
    const hits: { on: Body; damage: number; to: Loss['to']; by: string | null; from?: Body }[] = [];
    for (const ship of ships) {
      // In hiding, ships hold their fire until they are sent at something, or something is on to them.
      if ((this.plan.hush && this.still(ship, t)) || (ship.target === null && this.covered(ship) && !this.watched(ship))) {
        ship.aim = null;
        continue;
      }
      // Depots and freighters are left alone, unless its pilot has named one.
      const inRange = enemies.get(ship.owner!)!.filter((enemy) => distance(ship, enemy) <= FITS[ship.fit].range && this.clear(ship, enemy) && this.spotted(ship.owner!, enemy) && (enemy.id === ship.target || !(this.depots.includes(enemy) || this.haulers.includes(enemy) || this.riggers.includes(enemy))));
      // A den, or a world that has risen, is left until there is nothing else in range, unless its pilot has named it.
      const armed = inRange.filter((enemy) => enemy !== this.den && !this.risen.includes(enemy as Risen));
      // A ship keeps firing at what it was firing at while that stays in range, unless a bulwark draws its fire.
      const screens = armed.filter(isScreen);
      let target = (screens.length > 0 ? screens : armed).find((enemy) => enemy.id === ship.aim) ?? nearestTo(ship, screens) ?? nearestTo(ship, armed.length > 0 ? armed : inRange);
      // What its pilot named comes before the rest, though not before a bulwark.
      if (screens.length === 0) target = inRange.find((enemy) => enemy.id === ship.target) ?? target;
      let { damage } = FITS[ship.fit];
      if (this.isUsing(ship, t)) {
        if (ship.fit === 'cutter') damage *= OVERCHARGE;
        const pierced = ship.fit === 'lance' ? enemies.get(ship.owner!)!.find((enemy) => enemy.id === ship.pierced && this.clear(ship, enemy)) : undefined;
        if (pierced) [target, damage] = [pierced, PIERCE_DAMAGE / (SPECIALS.lance.lastsMs / 1000)];
      }
      ship.aim = target?.id ?? null;
      if (target) this.fires(ship, t);
      // A broadside goes for everything it could fire at by itself, and what it is aimed at.
      const under = ship.fit === 'flagship' && this.isUsing(ship, t) ? new Set([...armed, ...(target ? [target] : [])]) : target ? [target] : [];
      for (const on of under) hits.push({ on, damage: damage * (ship.fit === 'flagship' && this.standsStill(on) ? SIEGE_DAMAGE : 1) * dt, to: 'guns', by: ship.owner, from: ship });
    }
    for (const [hunters, reach, power, to, shells] of [[this.wardens, this.warden.range, this.warden.damage, 'wardens', this.warden.shells], [this.militia, this.warden.range, this.warden.damage, 'defences', this.warden.shells], [this.raiders, RAIDER.range, RAIDER.damage, 'raiders', null], [this.robbers, RAIDER.range, RAIDER.damage, 'raiders', null], [this.rebels, RAIDER.range, RAIDER.damage, 'rebels', null], [this.patrol, PATROL.range, PATROL.damage, 'patrol', null], [this.breakers, BREAKER.range, BREAKER.damage, 'tide', BREAKER.shells]] as const) {
      const theirs = { range: reach, damage: power };
      for (const hunter of hunters) {
        const { range, damage } = 'craft' in hunter ? RAIDERS[(hunter as Body & Partial<Robber>).craft!] : theirs;
        const prey: Body | undefined = hunter.prey !== null ? this.ships.get(hunter.prey) ?? [...this.batteries, ...this.forts, ...this.militia, ...this.robbers, ...this.breakers, ...this.depots, ...this.riggers].find((body) => body.id === hunter.prey) : undefined;
        const firing = prey !== undefined && distance(prey, hunter) <= range && this.clear(hunter, prey);
        hunter.aim = firing ? prey.id : null;
        if (!firing) continue;
        this.fires(hunter, t);
        // Breaking into a depot takes them all together as long as it would with nobody watching.
        const most = this.prize !== null && prey.id === this.prize && this.robbers.includes(hunter as Robber) ? DEPOT_HULL / (SACK_MS / 1000) / this.robbers.length : Infinity;
        hits.push({ on: prey, damage: Math.min(damage * (1 - (shells?.share ?? 0)), most) * dt, to, by: hunter.owner, from: hunter });
        if (shells) this.shell(hunter, prey, shells, damage, to === 'tide' ? 'tide' : 'wardens', t);
      }
    }
    for (const battery of [...this.batteries, ...this.forts]) {
      const { damage, range } = this.forts.includes(battery) ? FORTRESS : BATTERY;
      const target = this.targetOf(battery, [...ships.filter((ship) => hostile(battery.owner!, ship.owner!)), ...this.robbers, ...this.breakers].filter((enemy) => distance(enemy, battery) <= range && this.clear(battery, enemy) && this.finds(battery, enemy)), range);
      battery.aim = target?.id ?? null;
      if (!target) continue;
      battery.heading = Math.atan2(target.y - battery.y, target.x - battery.x);
      hits.push({ on: target, damage: damage * dt, to: 'defences', by: battery.owner });
    }
    if (this.denStands) {
      const den = this.den!;
      const target = this.targetOf(den, fair.filter((ship) => distance(ship, den) <= DEN.range && this.clear(den, ship) && this.finds(den, ship)), DEN.range);
      den.aim = target?.id ?? null;
      if (target) hits.push({ on: target, damage: DEN.damage * dt, to: 'raiders', by: null });
    }
    for (const world of this.risen) {
      const target = this.targetOf(world, fair.filter((ship) => distance(ship, world) <= RISEN_GUNS.range && this.clear(world, ship) && this.finds(world, ship)), RISEN_GUNS.range);
      world.aim = target?.id ?? null;
      if (target) hits.push({ on: target, damage: RISEN_GUNS.damage * dt, to: 'rebels', by: null });
    }
    for (const shell of this.shells.filter((shell) => shell.at <= t)) {
      const { by } = shell;
      const under: Body[] = shell.to === 'tide' ? [...ships, ...this.batteries, ...this.forts, ...this.militia] : by !== null ? [...ships.filter((ship) => hostile(by, ship.owner!)), ...this.robbers, ...this.breakers] : [...ships.filter((ship) => this.foes.has(ship.owner!)), ...(this.beset && shell.to === 'wardens' ? this.robbers : [])];
      for (const on of under) if (distance(on, shell) <= SHELL_RADIUS && this.clear(shell, on)) hits.push({ on, damage: shell.damage, to: by !== null ? 'defences' : shell.to, by });
    }
    this.shells = this.shells.filter((shell) => shell.at > t);
    // A loss goes to whichever player is hitting it at the end, or to the wardens or raiders if none is.
    const hitBy = new Map<string, { to: Loss['to']; by: string | null }>();
    const strangers = new Set<Body>([...this.wardens, ...this.raiders, ...this.robbers, ...this.patrol, ...this.rebels, ...this.risen, ...(this.den ? [this.den] : []), ...(this.strays ? this.breakers : [])]);
    for (const hit of hits) {
      const { on, to, by } = hit;
      let { damage } = hit;
      // What fights for nobody is tougher the further whoever fights it is from home. Raiders are levels up instead, and those who came for something here are who they are.
      if (by !== null && strangers.has(on)) damage /= this.toughness(on, by).hull;
      else if (by === null && 'fit' in on && (to !== 'tide' || this.strays)) damage *= this.toughness(hit.from, on.owner!).damage;
      on.hull -= 'fit' in on && on.fit === 'bulwark' && this.isUsing(on as ShipBody, t) ? damage * BRACE : damage;
      on.hitAt = t;
      // Hit by something it cannot see, it goes to look where that came from.
      if (by !== null && hit.from && (on as Partial<Hunter>).prey === null && !(on as Hunter).startled && !(on as Hunter).mark && this.hidden(hit.from)) (on as Hunter).startled = { x: hit.from.x, y: hit.from.y, at: t + SURPRISE_MS };
      if (!hitBy.get(on.id)?.by) hitBy.set(on.id, { to, by });
    }
    for (const body of [...ships, ...this.wardens, ...this.militia, ...this.forts, ...this.depots, ...this.haulers, ...this.riggers, ...this.robbers, ...this.patrol, ...this.raiders, ...this.rebels, ...this.risen, ...this.breakers, ...(this.denStands ? [this.den!] : [])]) {
      const docked = this.dock !== null && 'fit' in body && inHaven(body) && !hostile(body.owner!, this.dock);
      const rate = Math.max(docked ? REPAIR_RATE * DRYDOCK_MEND : REPAIR_RATE, this.wardens.length > 0 && allies.includes(body.owner ?? '') && inHaven(body) ? ALLY_REPAIR_RATE : 0);
      const [most, speed] = !('fit' in body) || this.refuge(body.owner!) ? [body.max, rate] : [body.max * MAKE_DO_HULL, rate * MAKE_DO_RATE];
      if (body.hull > 0 && body.hull < most && t - body.hitAt >= REPAIR_DELAY_MS) body.hull = Math.min(most, body.hull + speed * dt);
    }

    // A tender works on whichever friend beside it is worst off. What is already lost cannot be saved.
    for (const ship of ships) {
      ship.mends = null;
      if (!mends(ship.fit) || ship.hull <= 0) continue;
      const patient = ships
        .filter((other) => other !== ship && other.hull > 0 && other.hull < other.max && distance(other, ship) <= TENDER_RANGE && (other.owner === ship.owner || !hostile(ship.owner!, other.owner!)))
        .sort((a, b) => a.hull / a.max - b.hull / b.max)[0];
      if (!patient) continue;
      ship.mends = patient.id;
      patient.hull = Math.min(patient.max, patient.hull + (t - patient.hitAt < REPAIR_DELAY_MS / 2 ? TENDER_UNDER_FIRE : TENDER_RATE) * dt);
    }

    const gone = ships.filter((ship) => ship.hull <= 0);
    const fell: FieldEvents['fell'] = [
      ...gone.map(({ owner, x, y }) => ({ of: { player: owner! }, x, y })),
      ...([['wardens', [...this.wardens, ...this.militia]], ['raiders', [...this.raiders, ...this.robbers]], ['tide', this.breakers], ['patrol', this.patrol], ['rebels', this.rebels]] as const).flatMap(([of, bodies]) =>
        (bodies as readonly Body[]).filter(({ hull }) => hull <= 0).map(({ x, y }) => ({ of, x, y }))),
    ];
    const lostShips = gone.map((ship) => ({ id: ship.id, ...(hitBy.get(ship.id) ?? { to: 'wardens' as const, by: null }) }));
    for (const { id } of lostShips) this.remove(id);
    const fallen = cull(this.wardens);
    const struck = this.batteries.some((battery) => battery.hitAt === t);
    if (struck) this.struckAt = t;
    const lostBatteries = cull(this.batteries).map((battery) => hitBy.get(battery.id)?.by ?? null);
    const lostGuards = cull(this.militia).map((guard) => hitBy.get(guard.id)?.by ?? null);
    const lostDepots = [...cull(this.depots), ...cull(this.forts)].map(({ id }) => ({ id, by: hitBy.get(id)?.by ?? null }));
    const lostHaulers = cull(this.haulers).map(({ id }) => ({ id, by: hitBy.get(id)?.by ?? null }));
    const lostRiggers = cull(this.riggers).map(({ id }) => ({ id, by: hitBy.get(id)?.by ?? null }));
    const lostRobbers = cull(this.robbers).map(({ id, craft }) => ({ craft, by: hitBy.get(id)?.by ?? null }));
    const lostPatrol = cull(this.patrol).map((guard) => hitBy.get(guard.id)?.by ?? null);
    const wardenKillers = [...new Set(fallen.map((warden) => hitBy.get(warden.id)?.by).filter((by) => by != null))];
    const lostRaiders = cull(this.raiders).map(({ id, n, craft }) => {
      const by = hitBy.get(id)?.by ?? null;
      return { n, craft: by === null ? craft : raised(craft, this.levels(by)), by };
    });
    const stopped = cull(this.breakers);
    const breakerKillers = [...new Set(stopped.map((breaker) => hitBy.get(breaker.id)?.by).filter((by) => by != null))];
    const lostRebels = cull(this.rebels).map((rebel) => hitBy.get(rebel.id)?.by ?? null);
    const quelled = cull(this.risen).map(({ id, body }) => ({ body, by: hitBy.get(id)?.by ?? null }));
    // Worlds that have risen send up what they have, a few at a time, while there is anyone about to fight.
    let rose = false;
    if (this.risen.length > 0 && this.hands > 0 && t >= this.riseAt) {
      const about = fair.filter((ship) => ship.hull > 0);
      const near = this.risen.filter((world) => about.some((ship) => distance(ship, world) <= RAIDER_CHASE));
      if (near.length > 0) {
        const sent = denSortie(this.random, this.hands);
        for (let i = 0; i < sent; i++) this.sendUp(near[i % near.length]!);
        this.hands -= sent;
        this.riseAt = t + denPause(this.random);
        rose = true;
      }
    }
    let lostDen: FieldEvents['lostDen'] = null;
    if (this.den && this.den.hull <= 0 && !this.spent.has(this.den.site)) {
      this.spent.add(this.den.site);
      lostDen = { site: this.den.site, by: hitBy.get(this.den.id)?.by ?? null, inside: this.den.crew ?? 0 };
    }
    // The first hit has those inside a den man their ships. They go on coming out until it is empty or destroyed.
    let stirred: FieldEvents['stirred'] = null;
    let sortied = 0;
    if (this.denStands) {
      const den = this.den!;
      const by = hitBy.get(den.id)?.by ?? null;
      if (by !== null && den.sortieAt === null) {
        den.crew ??= denCrew(this.random);
        den.sortieAt = t;
        if (den.crew > 0) stirred = by;
      }
      if (den.sortieAt !== null && t >= den.sortieAt && den.crew! > 0) {
        sortied = denSortie(this.random, den.crew!);
        for (let i = 0; i < sortied; i++) this.launch();
        den.crew! -= sortied;
        den.sortieAt = t + denPause(this.random);
      }
    }
    const { crossed } = this;
    this.crossed = false;
    return { fell, lostShips, lostWardens: fallen.length, wardenKillers, struck, lostBatteries, lostGuards, lostDepots, lostHaulers, lostRiggers, lostRobbers, lostPatrol, lostRaiders, lostBreakers: stopped.length, breakerKillers, lostDen, quelled, lostRebels, rose, stirred, sortied, crossed, ...this.useSites(t, dt) };
  }

  /** Whether something is fixed in its place, which a flagship hits harder. */
  private standsStill(body: Body): boolean {
    return body === this.den || this.risen.includes(body as Risen) || this.batteries.includes(body) || this.forts.includes(body) || this.depots.includes(body);
  }

  /** How much more it takes a player to destroy something that fights for nobody, and how much harder it hits them. */
  private toughness(body: Body | undefined, player: string): { hull: number; damage: number } {
    const { craft, n } = (body ?? {}) as Partial<Raider>;
    if (craft === undefined) return REACHES[this.reach(player)]!;
    return n === undefined ? { hull: 1, damage: 1 } : toughOf(craft, this.levels(player));
  }

  /** Whether a ship's special is going on. */
  private isUsing(ship: ShipBody, t: number): boolean {
    return t - ship.usedAt < SPECIALS[ship.fit].lastsMs;
  }

  /** Has something with heavy shots fire one if it is due, at where its prey will be if it does not change course. */
  private shell(hunter: Body, prey: Body, { everyMs, share }: Shelling, damage: number, to: 'wardens' | 'tide', t: number): void {
    // The first comes sooner, and not from all of them at once.
    hunter.shelledAt ??= t - everyMs * (0.3 + 0.2 * (Number(hunter.id.slice(1)) % 3));
    // One that has had nothing to fire at for a while does not make up for it.
    if (t - hunter.shelledAt < everyMs) return;
    hunter.shelledAt = t;
    const ahead = SHELL_MS / 1000;
    const on = { x: prey.x + prey.vx * ahead, y: prey.y + prey.vy * ahead };
    if (!this.clear(hunter, on)) return;
    this.shells.push({ id: this.shellsFired++, ...on, at: t + SHELL_MS, damage: (damage * share * everyMs) / 1000, to, by: hunter.owner });
  }

  /** Whether a player's ships can see a warden: always, unless it is one that hides, asleep, and none of them is close. */
  private spots(owner: string, warden: Warden): boolean {
    const { hides } = this.warden;
    return hides === null || warden.prey !== null || this.shipsOf(owner).some((ship) => distance(ship, warden) <= FITS[ship.fit].sensors * hides);
  }

  /**
   * Has a warden, raider or breaker chase its prey to a little inside its range
   * and hold there, or carry on to `rest`. With something in the way of its
   * shots it keeps on closing in. With a `perch`, it fires from there.
   */
  private hunt(hunter: Hunter, prey: Body | null, rest: Point, range: number, handling: Handling, dt: number, perch: Point | null = null): void {
    const was = hunter.prey;
    hunter.prey = prey?.id ?? null;
    if (!prey) return fly(hunter, this.seek(hunter, was) ?? rest, handling, dt);
    hunter.saw = { x: prey.x, y: prey.y };
    hunter.mark = hunter.startled = null;
    const hold = distance(prey, hunter) <= range * 0.8 && this.clear(hunter, prey);
    fly(hunter, perch ?? (hold ? { x: hunter.x, y: hunter.y } : prey), handling, dt);
  }

  /** Where something goes that has lost whoever it `was` after in hiding, or been hit from somewhere it cannot see into: there, to look round for a while. Null if it has nothing to look for. */
  private seek(hunter: Hunter, was: string | null): Point | null {
    const lost = was === null ? undefined : this.ships.get(was);
    const by = this.now + TRAIL_MS;
    if (lost && hunter.saw && this.hidden(lost)) hunter.mark = { ...hunter.saw, until: null, by };
    else if (hunter.startled && this.now >= hunter.startled.at) {
      hunter.mark = { x: hunter.startled.x, y: hunter.startled.y, until: null, by };
      hunter.startled = null;
    }
    const { mark } = hunter;
    if (!mark) return null;
    if (mark.until === null && distance(hunter, mark) < 4) mark.until = this.now + SEARCH_MS;
    if (this.now >= (mark.until ?? mark.by)) return (hunter.mark = null);
    if (mark.until === null) return mark;
    const angle = (mark.until - this.now) / 600;
    return { x: mark.x + Math.cos(angle) * 9, y: mark.y + Math.sin(angle) * 9 };
  }

  /** Notes that something is firing. */
  private fires(body: Body, t: number): void {
    if (t - body.firedAt > GIVEN_AWAY_MS) body.openedAt = t;
    body.firedAt = t;
  }

  /** Where a raider on its round is making for. With `sly`, every other one goes by way of a cloud near its round. */
  private nextOn(raider: Raider, sly: boolean): Point {
    const next = raider.beat[raider.leg]!;
    if (!sly || raider.n % 2 === 1 || raider.n >= DEN_RAIDERS) return next;
    if (raider.through === undefined) {
      raider.through = null;
      let off = THROUGH;
      for (const { kind, x, y } of this.places) {
        if (kind !== 'dust') continue;
        raider.beat.forEach((point, leg) => {
          const far = distance(point, { x, y });
          if (far < off) [off, raider.through] = [far, { leg, x, y }];
        });
      }
    }
    return raider.through?.leg === raider.leg ? raider.through : next;
  }

  /** Whether a raider that is badly hurt is running for a cloud, or mending in one. */
  private bolts(raider: Raider, ships: readonly ShipBody[], t: number): boolean {
    if (!raider.bolt) {
      if (raider.prey === null || raider.hull >= raider.max * BOLT.below) return false;
      const cloud = nearestTo(raider, this.places.filter(({ kind }) => kind === 'dust'));
      if (!cloud || distance(cloud, raider) > BOLT.within) return false;
      raider.bolt = { x: cloud.x, y: cloud.y, until: t + BOLT.ms };
    }
    if (t < raider.bolt.until && (raider.hull >= raider.max * BOLT.mended || (distance(raider, raider.bolt) < 4 && ships.some((ship) => distance(ship, raider) <= DUST_SIGHT)))) raider.bolt.until = t;
    return t < raider.bolt.until;
  }

  /** The end of a wreck near a Sniper that it can fire at its prey from, or null. */
  private perch(raider: Raider, prey: Body, range: number): Point | null {
    const ends = this.places.flatMap((place) => {
      if (place.kind !== 'wreck' || distance(place, raider) > PERCH_WITHIN) return [];
      return endsOf(place).map((end): Point => {
        const [out, away] = [bearingTo(place, end), bearingTo(prey, end)];
        return { x: end.x + Math.cos(out) * 2.5 + Math.cos(away) * 3, y: end.y + Math.sin(out) * 2.5 + Math.sin(away) * 3 };
      });
    });
    return nearestTo(raider, ends.filter((end) => distance(end, prey) <= range - 1 && distance(end, prey) >= range * 0.5 && this.clear(end, prey)));
  }

  /** Ships beside structures use them, and ships near ones see them. */
  private useSites(t: number, dt: number): Pick<FieldEvents, 'stripped' | 'read' | 'met' | 'sighted'> {
    const events: Pick<FieldEvents, 'stripped' | 'read' | 'met' | 'sighted'> = { stripped: [], read: [], met: [], sighted: [] };
    const owners = new Set([...this.ships.values()].map((ship) => ship.owner!));
    for (const site of this.sites) {
      for (const owner of owners) {
        const ships = this.shipsOf(owner);
        // Only a cutter can scan a vault open.
        const nearest = Math.min(...ships.filter((ship) => site.kind !== 'vault' || ship.fit === 'cutter').map((ship) => distance(ship, site)));
        // Everyone knows where the wreck is: it is where the breakers gathered. Those who got away are calling to anyone.
        if (!isOpen(site) && ships.some((ship) => distance(ship, site) <= FITS[ship.fit].sensors)) events.sighted.push({ site: site.id, by: owner });
        if (site.kind === 'drydock') {
          for (const ship of ships) {
            if (distance(ship, site) <= SITE_REACH && t - ship.hitAt >= DOCK_DELAY_MS) ship.hull = Math.min(ship.max, ship.hull + DOCK_RATE * dt);
          }
        }
        const needed = this.workOn(site, owner);
        const key = `${owner}|${site.id}`;
        // There is nothing to hear over one's own engines.
        if (needed === null || nearest > SITE_REACH || (site.kind === 'post' && !ships.every((ship) => this.still(ship, t)))) {
          this.work.delete(key);
          continue;
        }
        const done = (this.work.get(key) ?? 0) + FIELD_STEP_MS;
        this.work.set(key, done);
        if (done < needed) continue;
        this.work.delete(key);
        if (site.kind in SITE_MEETS) {
          this.met.add(key);
          events.met.push({ site: site.id, by: owner });
        } else if (site.kind !== 'beacon') {
          if (site.kind === 'wreck') this.wreck = null;
          else if (site.kind === 'survivors') this.haven = null;
          else this.spent.add(site.id);
          events.stripped.push({ site: site.id, by: owner, tended: ships.some((ship) => ship.fit === 'tender' && distance(ship, site) <= SITE_REACH) });
          if (isOpen(site)) break;
        } else {
          this.hasRead.add(owner);
          events.read.push(owner);
        }
      }
    }
    return events;
  }

  /** How long a structure takes a player to use, or null if there is nothing there for them to do. */
  private workOn(site: SitePlan, owner: string): number | null {
    if (site.kind === 'wreck') return RECOVER_MS;
    if (site.kind === 'survivors') return BOARD_MS;
    if (site.kind in SITE_MEETS) return this.spent.has(site.id) || this.met.has(`${owner}|${site.id}`) ? null : SITE_MEETS[site.kind]!;
    if (site.kind in SITE_WORK) return this.spent.has(site.id) ? null : SITE_WORK[site.kind]!;
    return site.kind === 'beacon' && !this.hasRead.has(owner) ? BEACON_MS : null;
  }

  /**
   * The field as a player sees it, given which structures they have found.
   * Everything in the haven is in plain sight, and so are breakers; beyond it,
   * only what is near their own ships. Wardens that hide are kept from everyone but an `ally` of
   * theirs until they are spotted. `all` is for whoever has a sensor array here: nothing in the outskirts is out of sight.
   */
  view(owner: string, found: readonly number[], ally = false, all = false): FieldView {
    const round = (n: number) => Math.round(n * 10) / 10;
    const mine = this.shipsOf(owner);
    // Whoever runs burns so hot that nobody could miss it.
    const seen = (at: Point) => all || (this.plan.flees === true && this.raiders.includes(at as Raider)) || inHaven(at) || mine.some((ship) => distance(ship, at) <= FITS[ship.fit].sensors);
    const units = [...this.wardens.filter((warden) => ally || this.spots(owner, warden)), ...this.batteries, ...this.forts, ...this.militia, ...this.depots, ...this.haulers, ...this.riggers, ...this.robbers, ...this.patrol, ...this.raiders, ...this.rebels, ...this.ships.values()]
      .filter((unit) => unit.owner === owner || (seen(unit) && (!this.hidden(unit) || (unit.owner !== null && this.friends(owner, unit.owner)) || mine.some((ship) => distance(ship, unit) <= DUST_SIGHT))))
      .concat(this.breakers, this.risen)
      .map((body) => ({ ...this.shown(body, body.owner === owner, this.levels(owner)), heading: Math.round(Math.atan2(Math.sin(body.heading), Math.cos(body.heading)) * 100) / 100 }));
    const shells = this.shells.filter(seen).map(({ id, x, y, at }) => ({ id, x: round(x), y: round(y), in: at - this.now }));
    const known = this.sites.filter((site) => isOpen(site) || found.includes(site.id));
    const unknown = this.plan.sites.filter((site) => !found.includes(site.id) && !this.gone.has(site.id));
    const sites = known.map((site) => ({
      id: site.id,
      kind: site.kind,
      x: round(site.x),
      y: round(site.y),
      spent: this.spent.has(site.id),
      hull: site.kind === 'den' ? Math.max(0, Math.ceil(this.den?.site === site.id ? this.den.hull : 0)) : null,
      aim: site.kind === 'den' && this.den?.site === site.id && this.denStands ? this.den.aim : null,
      progress: Math.min(1, (this.work.get(`${owner}|${site.id}`) ?? 0) / (this.workOn(site, owner) ?? Infinity)),
    }));
    let echo: FieldView['echo'] = null;
    for (const ship of mine) {
      for (const site of unknown) {
        const strength = Math.max(1 - distance(ship, site) / ECHO_RANGE, this.plan.carries ? FAINT_ECHO * (1 - distance(ship, site) / (4 * FIELD_RADIUS)) : 0);
        if (strength <= (echo?.strength ?? 0)) continue;
        // Only to the nearest sixteenth of a turn: enough to search by, not to fly straight there.
        const step = Math.PI / 8;
        echo = { ship: ship.id, bearing: Math.round(Math.atan2(site.y - ship.y, site.x - ship.x) / step) * step, strength: Math.max(0.01, Math.round(strength * 100) / 100) };
      }
    }
    return { units, shells, roused: this.wardens.length > 0 && this.foes.has(owner), truce: this.atPeace(owner), sites, hidden: unknown.length, echo };
  }

  /** Everything in the field that flies or fires, wherever it is. */
  frame(): FieldUnit[] {
    return [...this.wardens, ...this.batteries, ...this.forts, ...this.militia, ...this.depots, ...this.haulers, ...this.riggers, ...this.robbers, ...this.patrol, ...this.raiders, ...this.rebels, ...this.risen, ...this.breakers, ...this.ships.values()].map((body) => this.shown(body, true));
  }

  /** What clients are told of something, given how many levels up raiders are for them. How its special is coming along and what it was told to go for are for its `own` pilot to know. */
  private shown(body: Body, own: boolean, up = 0): FieldUnit {
    const { id, owner, x, y, aim, heading, burn, mends, target, usedAt } = body;
    const ship = 'fit' in body ? (body as ShipBody) : null;
    const raider = body as Partial<Raider>;
    // Raiders are shown at the level they are for whoever sees them, with the hull that goes with it.
    const craft = raider.craft !== undefined && raider.n !== undefined ? raised(raider.craft, up) : raider.craft;
    const max = craft !== undefined ? RAIDERS[craft].hull : body.max;
    const hull = (body.hull * max) / body.max;
    return {
      id,
      owner,
      x: Math.round(x * 10) / 10,
      y: Math.round(y * 10) / 10,
      hull: Math.ceil(hull),
      max,
      aim,
      heading,
      burn,
      mends,
      ...(craft !== undefined && craft !== 'raider' && { craft }),
      ...(ship !== null && own && this.hidden(body) && !this.watched(ship) && { hidden: true as const }),
      special: ship !== null && this.isUsing(ship, this.now),
      wait: ship && own ? Math.ceil(Math.max(0, usedAt + SPECIALS[ship.fit].waitMs - this.now) / 100) / 10 : 0,
      target: own ? target : null,
    };
  }
}
