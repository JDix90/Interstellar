import * as THREE from 'three';
import { type Cover, BREAKER, DOOR, RELIC_SPAN, STUDY_REACH, RAIDERS, type WorkKind, onPort, isRebel, isRisen, risenBody, type RelicPower, FITS, GREAT_ID, PARTS, RING_ID, type GreatKind, type GreatWork, isPatrol, isFreighter, isRigger, RIGGER_HULL, readDepot, FIELD_SCALE, ROCK_DAMAGE, ROCK_SPEED, inBelt, isGuard, isPost, type Belt, SHELL_MS, SHELL_RADIUS, TENDER_RANGE, isBattery, isBreaker, type FieldUnit, type Fit, type Site, type Stance, type WardenKind } from '@galaxy/shared';
import { Effects, tint } from './effects.ts';
import { TIDE_COLOR } from './events.ts';
import { PATROL_COLOR, RAIDER_COLOR, REBEL_COLOR, SITE_COLOR, STANCE_COLOR } from './glyphs.ts';
import { RENDER_DELAY_MS } from './field.ts';
import { GREAT_COLOR } from './greatworks.ts';
import { buildCraft, darkLook, relicShapes, repaint, shipLook, type Craft, type CraftMesh, type Look } from './models.ts';
import type { Ear, Playing } from './sound.ts';
import { heardFrom, type SoundName } from './sounds.ts';
import { clicksOf } from './omens.ts';
import { PlacesScene, type Lost } from './placesScene.ts';
import { beatAt, Swarm, type Light } from './swarm.ts';
import { TideWave, type Coming } from './tidewave.ts';
import type { Rising } from './building.ts';
import type { GameStore } from './store.ts';

/** How many map units one unit of the field covers in the close-up. */
/** Things are drawn no smaller than this across, in pixels, however far off the camera is. */
const MIN_PX = 27;
/** How long an engine's trail hangs behind a ship, in seconds. */
const TRAIL_S = 1.3;
/** How near a breaker has to be to something that is destroyed for it to be taken apart, in map units. */
const FEED_REACH = BREAKER.range * FIELD_SCALE * 1.7;
const WHITE = new THREE.Color('#ffffff');
/** How long to wait, when a ship drops out of sight, for word of whether it was destroyed. */
const MISSING_MS = 900;
/** Who flies off once they are done here, and for how many seconds they can be seen to. */
const LEAVERS: ReadonlySet<Craft> = new Set<Craft>(['site-adrift', 'site-crew', 'site-claim']);
const DEPART_S = 4;

/** How large each thing is drawn: half its length, in map units. */
const SIZE: Partial<Record<Craft, number>> = { 'site-heart': 2.6, flagship: 2.1, bulwark: 1.15, lance: 1.05, runner: 0.95, raider: 1, 'raider-raider': 1, 'raider-darter': 0.9, 'raider-sniper': 1.15, 'raider-brute': 1.35, 'raider-captain': 1.7, freighter: 2, battery: 1.4, breaker: 1.2, 'warden-hulk': 1.35, 'warden-longeye': 1.15, 'warden-lurker': 1.15, 'warden-sentry': 1.1, 'warden-skimmer': 1.15, 'depot-city': 1.7, 'depot-farm': 1.6, 'depot-mine': 1.6, 'depot-skimmer': 1.6, 'depot-shipyard': 2.7, 'depot-armory': 1.8, 'depot-foundry': 1.8, 'depot-workshop': 1.8, 'depot-relay': 2.4, 'depot-fortress': 2.9, 'depot-sensors': 2.3, 'depot-drydock': 2.5, 'site-den': 2.6, 'site-derelict': 2.6, 'site-drydock': 2.8, 'site-beacon': 2, 'site-wreck': 1.9, 'site-ruin': 1.9, 'site-survivors': 2.2, 'site-adrift': 1.5, 'site-claim': 2.2, 'site-crew': 1.7, 'site-door': 3.4, 'site-post': 2.6, 'site-market': 2.6 };
const GREAT_SIZE: Record<string, number> = { gate: 5.2, lighthouse: 5, yard: 4.6, observatory: 5, ring: 3.8 };
export const RELIC_SIZE = RELIC_SPAN;
/** What a raider flies, whatever its level, and how high that is. */
const plainOf = (craft: Craft): Craft => (craft.startsWith('raider-') ? craft.replace(/-\d$/, '') as Craft : craft);
const levelOf = (craft: Craft): number => (craft.startsWith('raider-') ? Number(/-(\d)$/.exec(craft)?.[1] ?? 1) : 1);
const sizeOf = (craft: Craft) => (craft.startsWith('relic-') ? RELIC_SIZE : craft.startsWith('great-') ? GREAT_SIZE[craft.split('-')[1]!]! : (SIZE[plainOf(craft)] ?? 1) * (1 + 0.13 * (levelOf(craft) - 1)));

/** What something fires, for show: the damage is the server's business, dealt steadily while it has a target. */
interface Gun {
  shot: 'bolt' | 'beam' | 'arc';
  /** Seconds between shots. */
  every: number;
  width: number;
  /** Where shots leave it, from its middle: ahead, and to each side. */
  ahead: number;
  aside: number;
}

const GUNS: Partial<Record<Craft, Gun>> = {
  cutter: { shot: 'bolt', every: 0.3, width: 0.1, ahead: 0.9, aside: 0.5 },
  runner: { shot: 'bolt', every: 0.19, width: 0.07, ahead: 1.2, aside: 0.1 },
  lance: { shot: 'beam', every: 1.15, width: 0.2, ahead: 1.7, aside: 0 },
  bulwark: { shot: 'bolt', every: 0.55, width: 0.15, ahead: 0.7, aside: 0.3 },
  tender: { shot: 'bolt', every: 0.8, width: 0.08, ahead: 1.2, aside: 0.2 },
  flagship: { shot: 'bolt', every: 0.2, width: 0.2, ahead: 0.5, aside: 0.7 },
  raider: { shot: 'bolt', every: 0.28, width: 0.1, ahead: 0.9, aside: 0.2 },
  'raider-raider': { shot: 'bolt', every: 0.28, width: 0.1, ahead: 0.9, aside: 0.2 },
  'raider-darter': { shot: 'bolt', every: 0.18, width: 0.08, ahead: 0.9, aside: 0.4 },
  'raider-sniper': { shot: 'beam', every: 1.3, width: 0.16, ahead: 1.6, aside: 0 },
  'raider-brute': { shot: 'bolt', every: 0.6, width: 0.2, ahead: 1, aside: 0.5 },
  'raider-captain': { shot: 'bolt', every: 0.2, width: 0.15, ahead: 1.1, aside: 0.9 },
  breaker: { shot: 'arc', every: 0.45, width: 0.09, ahead: 0.8, aside: 0.4 },
  rising: { shot: 'bolt', every: 0.3, width: 0.18, ahead: 0, aside: 0 },
  battery: { shot: 'bolt', every: 0.42, width: 0.2, ahead: 1.4, aside: 0.2 },
  'depot-fortress': { shot: 'bolt', every: 0.24, width: 0.24, ahead: 1.5, aside: 0.8 },
  'site-den': { shot: 'bolt', every: 0.36, width: 0.18, ahead: 0, aside: 1 },
  'warden-sentry': { shot: 'bolt', every: 0.4, width: 0.1, ahead: 0, aside: 0 },
  'warden-hulk': { shot: 'bolt', every: 0.8, width: 0.24, ahead: 0, aside: 0 },
  'warden-skimmer': { shot: 'bolt', every: 0.22, width: 0.08, ahead: 0.7, aside: 0.1 },
  'warden-longeye': { shot: 'beam', every: 1.4, width: 0.2, ahead: 1.8, aside: 0 },
  'warden-lurker': { shot: 'arc', every: 0.4, width: 0.1, ahead: 1, aside: 0.5 },
};

/** The light of what is written on a relic and has not been read. */
const MARK_LIGHT = tint('#fff1c2');
/** What each relic is made of, and what light it gives. */
const RELIC_LOOK: Record<RelicPower, Look> = {
  lantern: { hull: '#6f5b48', trim: '#ffd98a', pilot: '#ffd98a' },
  anvil: { hull: '#4b4852', trim: '#ff9a4a', pilot: '#ff9a4a' },
  crown: { hull: '#c2a566', trim: '#fff0c4', pilot: '#fff0c4' },
  compass: { hull: '#5c7f86', trim: '#8fe9e0', pilot: '#8fe9e0' },
  anchor: { hull: '#5a6473', trim: '#9ccfff', pilot: '#9ccfff' },
};

/** How the parts of each relic move, by their number, a time in seconds: how each is turned about its three axes, and how far it is raised. */
const RELIC_MOVES: Record<RelicPower, (part: number, t: number) => readonly [rx: number, ry: number, rz: number, up: number]> = {
  lantern: (_, t) => [0, -t * 0.16, 0, 0],
  anvil: (_, t) => [0, 0, 0, hammerAt(t)],
  crown: (_, t) => [0, -t * 0.09, 0, 0.03 * Math.sin(t * 0.3)],
  compass: (part, t) => {
    if (part === 1) return [0.5 + t * 0.075, 0, 0, 0];
    if (part === 2) return [0, 0, 0.9 - t * 0.11, 0];
    if (part === 3) return [t * 0.17, 0.8, 0.3, 0];
    // The needle follows something that is a long way off, and moves.
    return [0, 1.1 + 0.5 * Math.sin(t * 0.05) + 0.12 * Math.sin(t * 0.31), 0.22 * Math.sin(t * 0.037), 0];
  },
  // The chain is tight, and gives only a little.
  anchor: (_, t) => [0.004 * Math.sin(t * 0.7), 0, 0.006 * Math.sin(t * 0.43), 0],
};
/** How long the hammer takes from one stroke to the next, in seconds, and how high it is lifted. */
const STROKE_S = 7;
/** Where the hammer is: up slowly, a wait, and down all at once. */
function hammerAt(t: number): number {
  const p = (t / STROKE_S) % 1;
  if (p > 0.95) return 0.98 * (1 - ((p - 0.95) / 0.05) ** 2);
  const rise = Math.min(1, p / 0.75);
  return 0.98 * rise * rise * (3 - 2 * rise);
}
/** How many small lights are still at work on a relic, whoever has it. */
const CARETAKERS = 6;

/** What each kind of shot sounds like. The bigger the gun, the lower. */
const voice = ({ shot, every }: Gun): { gain: number; rate: number } => (shot === 'bolt' ? { gain: 0.3 + every * 0.35, rate: 1.35 / (0.75 + every) } : { gain: 0.75, rate: 1 });
/** Other things' guns are kept under the player's own. */
const OTHERS_GAIN = 0.6;
/** A heavy shot this close to one of the player's ships is one to warn of, in map units. */
const WARN_RADIUS = SHELL_RADIUS * FIELD_SCALE * 1.15;
/** How long the sound of a heavy shot coming down lasts, in seconds. */
const INCOMING_S = 2;

/** Something in the field, as it is being drawn. */
interface Actor {
  craft: Craft;
  look: string;
  mesh: CraftMesh;
  /** The ring under a pilot's ship that says whose it is. */
  ring: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> | null;
  color: string;
  unit: FieldUnit;
  x: number; y: number; z: number;
  heading: number;
  roll: number;
  /** How bright the last hit still is on it, from 1 down to 0. */
  hit: number;
  burn: number;
  nextShot: number;
  side: 1 | -1;
  trail: { x: number; y: number; z: number; at: number; burn: number }[];
  /** Whether anything was firing on it when it was last seen. */
  shotAt: boolean;
  /** Half its length in map units, where that is not the same for all of its kind. */
  size: number | null;
  scale: number;
  /** Radius on the screen. */
  px: number;
  missing: number | null;
  /** When its special was set off, while it goes on. */
  usedAt: number | null;
}

interface Shot {
  gun: Gun;
  from: THREE.Vector3;
  to: THREE.Vector3;
  target: string;
  color: string;
  age: number;
  life: number;
}

/** What the scene needs to know of the system it is in. */
/** What a great work out of action goes by in the scene. */
export const RUIN_ID = 'ruin';
/** The same for the shipyard of a capital, which nobody builds or can fire on, and for a relic. */
export const YARD_ID = 'yard';
export const RELIC_ID = 'relic';
const PORT_ID = 'port';
/** How fast a Rigger flies about a system, at least, in units of the field a second. */
const RIG_SPEED = 22;
/** A Rigger with nothing to do, as something to be seen in the field. */
const waiter = ({ id, owner, x, y, facing }: Setting['waiting'][number]): FieldUnit => ({ id, owner, x, y, hull: RIGGER_HULL, max: RIGGER_HULL, aim: null, heading: facing, burn: false, mends: null, special: false, wait: 0, target: null });
/** How far out from the middle of a world that has risen its guns are, in radii of it. */
const RISING_REACH = 1.55;

export interface Setting {
  /** Where the main world, the middle of the field, is now. */
  main: THREE.Vector3;
  sunColor: string;
  wardens: WardenKind;
  stance: Stance;
  /** The asteroid belt that runs through the system, if it has one. */
  belt: Belt | null;
  /** What there is to hide in and behind, and of each what battle left it, or null. */
  places: readonly Cover[];
  lost: readonly (Lost | null)[];
  /** Where a great work stands that is out of action, as its place in the field is empty until it mends. */
  ruin: { kind: GreatKind; parts: number; x: number; y: number } | null;
  /** Whose capital this is, and so whose shipyard is here without having been built, and where it stands. */
  yard: { owner: string; x: number; y: number } | null;
  /** The same for the spaceport it is fixed to, where the capital has no city that would have one. */
  port: { owner: string; x: number; y: number } | null;
  /** The relic resting here, where it stands, and whether anyone wields it. */
  relic: { power: RelicPower; wielded: boolean; awake: boolean; x: number; y: number; heading: number; marks: readonly RelicMark[] } | null;
  /** Riggers here with nothing to do, where each waits, and which way it faces. */
  waiting: readonly { id: string; owner: string; x: number; y: number; facing: number }[];
  /** The Tide that is here or gathering, as far as the scene goes by it: `left` is worked out from who is there. */
  tide: Omit<Coming, 'left'> | null;
  /** Where breakers here come from and take what they get, in map units from the main world. */
  muster: { x: number; z: number } | null;
  /** Those of the Tide that are on their way here and can be heard. */
  nearing: { near: number; at: { x: number; z: number } } | null;
  /** How dark it is, from 0 to 1. */
  dark: number;
  /** What is being built here. */
  rising: readonly Rising[];
  /** Drawn radius of a world, by its number, in map units. */
  worldRadius(body: number): number;
  /** How far something flying over a place must rise to clear the world or sun there. */
  clearance(x: number, z: number): number;
}

/** Something written on a relic: whether it has been read, and how far along its reading is, from 0 to 1, or null. */
export interface RelicMark {
  part: number;
  x: number;
  y: number;
  read: boolean;
  share: number | null;
}

/** Everything in the space round a system's main world, as solid things in the scene: see models.ts and effects.ts. */
export class FieldScene {
  readonly group = new THREE.Group();
  readonly effects = new Effects();
  private readonly actors = new Map<string, Actor>();
  private readonly dust: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly ringShape = new THREE.RingGeometry(1.22, 1.28, 44).rotateX(-Math.PI / 2);
  private shots: Shot[] = [];
  /** Heavy shots on their way down, by id: where each will land, and when. */
  private readonly shells = new Map<number, { x: number; z: number; y: number; at: number; warned: boolean }>();
  /** How hard the camera is being shaken, from 0 to 1. It dies away by itself. */
  jolt = 0;
  private system: string | null = null;
  /** Where each Rigger has got to: they fly to their work and back, while the server only says where that is. */
  private rigs = new Map<string, { x: number; y: number; heading: number; there: boolean }>();
  private readonly v = new THREE.Vector3();
  private moving = true;
  private readonly ear: Ear | null;
  /** What goes round the breakers here, and the wave they come in on. */
  private readonly swarm: Swarm;
  private readonly wave: TideWave;
  readonly places: PlacesScene;
  /** Where breakers here take what they get, as last heard of: they go on with it for a moment after it is over. */
  private muster: Setting['muster'] = null;
  /** The most breakers seen here at once. */
  private breakers = 0;
  /** Things to happen a moment from now, in seconds. */
  private later: { in: number; run: () => void }[] = [];
  /** Where things are heard from: set afresh each frame. */
  private hearing: { camera: THREE.PerspectiveCamera; main: THREE.Vector3; distance: number; you: string | null } | null = null;

  /** `ear` is told of everything here that makes a noise. With `few`, there is less of what there is a great deal of. */
  constructor(ear: Ear | null = null, few = false) {
    this.ear = ear;
    this.swarm = new Swarm(few);
    this.wave = new TideWave(few);
    this.places = new PlacesScene(few);
    this.dust = buildDust();
    this.group.add(this.effects.group, this.dust, this.swarm.group, this.wave.group, this.places.group);
  }

  set animate(on: boolean) {
    this.moving = on;
    this.effects.animate = this.swarm.animate = this.wave.animate = this.places.animate = on;
  }

  /** How large something is on the screen, as a radius in pixels. */
  reach(id: string): number {
    const actor = this.actors.get(id);
    // Of a world that has risen, the world itself and not the guns round it.
    if (actor?.craft === 'rising') return (actor.px / RISING_REACH) * 1.1;
    // What is round a breaker is part of it, for whoever aims at it.
    return (actor?.px ?? MIN_PX / 2) * (actor?.craft === 'breaker' ? 1.5 : 1);
  }

  /** Which way the great work here faced when last seen, for what is left of it. */
  private greatHeading = 0;

  /** Whether something would be fired on by a pilot's ships, as of the last frame. */
  private hostile: (owner: string, unit: FieldUnit) => boolean = () => false;

  /** Where something is in the field, or null if it is not being shown. */
  spot(id: string): { x: number; y: number } | null {
    return this.actors.get(id)?.unit ?? null;
  }

  /** How far above the plane something is flying. */
  height(id: string): number {
    return this.actors.get(id)?.y ?? 0;
  }

  clear(): void {
    for (const id of [...this.actors.keys()]) this.drop(id);
    this.shots = [];
    this.shells.clear();
    this.later = [];
    this.jolt = 0;
    this.effects.clear();
    this.swarm.clear();
    this.wave.clear();
    this.places.clear();
    this.breakers = 0;
    this.muster = null;
    this.system = null;
    this.rigs.clear();
    this.ear?.engine(0, 1);
  }

  /** Has something heard from a place in the field. */
  private sound(name: SoundName, at: { x: number; y: number; z: number }, gain: number, how: Playing = {}): void {
    if (!this.ear || !this.hearing) return;
    const { camera, main, distance } = this.hearing;
    const p = this.v.set(at.x, at.y, at.z).add(main).project(camera);
    const heard = heardFrom(p.x, p.y, p.z > 1, distance);
    this.ear.play(name, { ...how, pan: heard.pan, gain: gain * heard.gain });
  }

  /** The player's own engines, all as one hum: louder the more of them burn, and higher in a surge. */
  private engines(): void {
    if (!this.ear) return;
    const own = [...this.actors.values()].filter((actor) => actor.ring && !isPost(actor.unit.id) && actor.unit.owner === this.hearing!.you);
    const burning = own.reduce((sum, actor) => sum + actor.burn, 0);
    const surging = own.some((actor) => actor.craft === 'runner' && actor.usedAt !== null);
    const near = heardFrom(0, 0, false, this.hearing!.distance).gain;
    this.ear.engine(own.length > 0 ? near * Math.sqrt(burning / own.length) * Math.min(1, 0.55 + own.length * 0.08) : 0, 0.9 + 0.3 * (burning / (own.length || 1)) + (surging ? 0.45 : 0));
  }

  private drop(id: string): void {
    const actor = this.actors.get(id);
    if (!actor) return;
    // Shapes are shared; only the paint is this one's own.
    for (const part of [actor.mesh, ...actor.mesh.children] as CraftMesh[]) part.material.dispose();
    actor.ring?.material.dispose();
    this.group.remove(actor.mesh);
    if (actor.ring) this.group.remove(actor.ring);
    this.actors.delete(id);
  }

  private craftOf(store: GameStore, unit: FieldUnit, setting: Setting): { craft: Craft; look: Look; fins: string } {
    if (unit.id.startsWith('w')) return { craft: `warden-${setting.wardens}`, look: darkLook(STANCE_COLOR[setting.stance]), fins: 'none' };
    if (isBreaker(unit.id)) return { craft: 'breaker', look: darkLook(TIDE_COLOR, 0.4), fins: 'none' };
    if (isPatrol(unit.id)) return { craft: 'warden-sentry', look: darkLook(PATROL_COLOR), fins: 'none' };
    if (isRisen(unit.id)) return { craft: 'rising', look: darkLook(REBEL_COLOR, 0.25), fins: 'none' };
    if (isRebel(unit.id)) return { craft: 'raider', look: darkLook(REBEL_COLOR, 0.3), fins: 'none' };
    if (unit.owner === null) return { craft: unit.craft && unit.craft !== 'raider' ? `raider-${unit.craft}` : 'raider', look: /^h\d+$/.test(unit.id) && store.rebelsAt(this.system) ? darkLook(REBEL_COLOR, 0.3) : darkLook(RAIDER_COLOR, 0.13 + 0.09 * ((unit.craft ? RAIDERS[unit.craft].level : 1) - 1)), fins: 'none' };
    const owner = store.players.get(unit.owner);
    const look = shipLook(owner?.livery, owner?.color ?? '#ffffff');
    if (unit.id === RING_ID) return { craft: 'great-ring', look, fins: 'none' };
    if (unit.id === GREAT_ID) {
      const great = store.greats.get(this.system!);
      return { craft: `great-${great?.kind ?? 'gate'}-${great?.parts ?? 0}`, look, fins: 'none' };
    }
    const depot = readDepot(unit.id);
    if (depot) return { craft: `depot-${depot.kind}`, look, fins: 'none' };
    if (isFreighter(unit.id)) return { craft: 'freighter', look, fins: 'none' };
    if (isRigger(unit.id)) return { craft: 'rigger', look, fins: 'none' };
    if (isBattery(unit.id)) return { craft: 'battery', look, fins: 'none' };
    if (isGuard(unit.id)) return { craft: `warden-${setting.wardens}`, look, fins: 'none' };
    const fit: Fit = store.ships.get(unit.id)?.fit ?? 'cutter';
    return { craft: fit, look, fins: owner?.livery.fins ?? 'none' };
  }

  /** The thing standing for a unit or structure, made or repainted if need be. */
  private actor(id: string, unit: FieldUnit, craft: Craft, look: Look, fins: string, own: boolean): Actor {
    const key = `${craft}|${fins}|${Object.values(look).join()}`;
    let actor = this.actors.get(id);
    if (actor && actor.look !== key) {
      if (actor.craft === craft && actor.look.startsWith(`${craft}|${fins}|`)) {
        repaint(actor.mesh, look);
        actor.look = key;
        actor.color = look.pilot;
        actor.ring?.material.color.set(look.pilot);
      } else {
        this.drop(id);
        actor = undefined;
      }
    }
    if (!actor) {
      const mesh = buildCraft(craft, look, fins);
      let ring: Actor['ring'] = null;
      if (unit.owner !== null && craft !== 'battery' && !craft.startsWith('depot-') && !craft.startsWith('great-')) {
        ring = new THREE.Mesh(this.ringShape, new THREE.MeshBasicMaterial({ color: look.pilot, transparent: true, opacity: own ? 0.42 : 0.2, side: THREE.DoubleSide, depthWrite: false }));
        this.group.add(ring);
      }
      this.group.add(mesh);
      actor = { craft, look: key, mesh, ring, color: look.pilot, unit, x: unit.x * FIELD_SCALE, y: 0, z: unit.y * FIELD_SCALE, heading: unit.heading, roll: 0, hit: 0, burn: 0, nextShot: Math.random() * 0.4, side: 1, trail: [], shotAt: false, size: null, scale: 1, px: MIN_PX / 2, missing: null, usedAt: null };
      this.actors.set(id, actor);
    }
    return actor;
  }

  /**
   * Draws one frame. `units` are where everything is now (see unitsNow); null
   * while there is nothing to show of the field.
   */
  update(store: GameStore, system: string, units: readonly FieldUnit[] | null, setting: Setting, camera: THREE.PerspectiveCamera, focusDist: number, time: number, dt: number, width: number, height: number, dpr: number): void {
    if (this.system !== system) this.clear();
    const settled = this.system === system && this.actors.size > 0;
    this.system = system;
    this.hostile = (owner, { owner: other, id }) => (other === null ? !id.startsWith('w') || setting.stance === 'enemy' : other !== owner && !(store.players.get(owner)?.allies.includes(other) ?? false));
    this.group.position.copy(setting.main);
    this.hearing = { camera, main: setting.main, distance: focusDist, you: store.you };
    const { effects } = this;
    effects.begin();
    const pxPerUnit = height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    this.places.show(setting.places, setting.lost);
    this.places.update(setting.main, setting.sunColor, setting.dark, pxPerUnit * dpr, time, dt);
    const sites = units ? store.field!.sites : [];
    const seen = new Set<string>();
    const idle = units ? setting.waiting.filter(({ id }) => !units.some((unit) => unit.id === id)) : [];
    for (const sent of [...(units ?? []), ...idle.map(waiter)]) {
      const unit = isRigger(sent.id) ? this.flown(sent, idle.some(({ id }) => id === sent.id), settled, dt) : sent;
      seen.add(unit.id);
      const fresh = !this.actors.has(unit.id);
      const { craft, look, fins } = this.craftOf(store, unit, setting);
      const actor = this.actor(unit.id, unit, craft, look, fins, unit.owner === store.you);
      if (craft === 'rising') actor.size = setting.worldRadius(risenBody(unit.id)) * RISING_REACH;
      this.place(actor, unit, setting, camera, pxPerUnit, time, dt);
      this.trail(actor, time);
      this.scrape(actor, setting.belt, store.field!, dt);
      if (fresh) this.sortie(actor, sites);
      if (fresh && settled && unit.owner !== null && this.doorBy(actor)) this.pass(actor);
    }
    for (const site of sites) this.placeSite(site, seen, setting, camera, pxPerUnit, time);
    if (units && setting.ruin && !seen.has(GREAT_ID)) {
      const { kind, parts, x, y } = setting.ruin;
      this.stand(RUIN_ID, `great-${kind}-${parts}`, darkLook('#5d5650'), { x, y, heading: this.greatHeading, lit: 0.08, tipped: true }, seen, setting, camera, pxPerUnit);
    }
    for (const [id, craft, at] of [[YARD_ID, 'depot-shipyard', setting.yard], [PORT_ID, 'depot-city', setting.port]] as const) {
      if (!units || !at) continue;
      const pilot = store.players.get(at.owner);
      this.stand(id, craft, shipLook(pilot?.livery, pilot?.color ?? '#ffffff'), { x: at.x, y: at.y, heading: Math.atan2(at.y, at.x), lit: 1 }, seen, setting, camera, pxPerUnit);
    }
    for (const site of setting.rising) this.raise(site, setting, time, dt);
    if (setting.relic) {
      const { power, wielded, awake, x, y, heading } = setting.relic;
      const lit = (awake ? 1.7 : wielded ? 1.15 : 0.75) * (this.moving ? 0.9 + 0.1 * Math.sin(time * (awake ? 4 : 1.3)) : 1);
      // Ships fly through it, so it stands level with them wherever it is.
      this.stand(RELIC_ID, `relic-${power}`, RELIC_LOOK[power], { x, y, heading, lit, level: true }, seen, setting, camera, pxPerUnit);
      this.relic(this.actors.get(RELIC_ID)!, setting.relic, lit, setting, time);
    }

    if (units) {
      for (const actor of this.actors.values()) actor.shotAt = false;
      for (const unit of units) {
        const target = unit.aim ? this.actors.get(unit.aim) : undefined;
        if (target) target.shotAt = true;
        const actor = this.actors.get(unit.id)!;
        if (unit.id === GREAT_ID) this.greatHeading = unit.heading;
        if (unit.id === GREAT_ID || unit.id === RING_ID) this.wonder(actor, store.greats.get(system), time);
        if (unit.special) this.special(actor, target, time);
        else actor.usedAt = null;
        const beam = unit.special && actor.craft === 'lance';
        if (target && !beam && (actor.nextShot -= dt) <= 0) this.fire(actor, unit.aim!, target);
        if (unit.mends) this.mend(actor, this.actors.get(unit.mends), time);
      }
      for (const { id, aim } of sites) {
        const den = this.actors.get(`d${id}`)!;
        const target = aim ? this.actors.get(aim) : undefined;
        if (target && (den.nextShot -= dt) <= 0) this.fire(den, aim!, target);
      }
    }
    this.muster = setting.muster ?? this.muster;
    this.vanish(store, seen, units !== null);
    this.storm(units !== null && store.field?.over != null, settled, setting, camera, pxPerUnit * dpr, time, dt);
    const due = this.later.filter((event) => (event.in -= dt) <= 0);
    this.later = this.later.filter((event) => event.in > 0);
    for (const { run } of due) run();
    this.fly(dt);
    this.bombard(units ? store.field! : null, setting);
    this.engines();
    this.jolt = Math.max(0, this.jolt - dt * 2.4);

    this.dust.visible = this.moving && focusDist < 150;
    this.dust.material.uniforms.uHome!.value.copy(camera.position).sub(setting.main).addScaledVector(camera.getWorldDirection(this.v), focusDist);
    this.dust.material.uniforms.uPxScale!.value = pxPerUnit * dpr;
    this.dust.material.uniforms.uAlpha!.value = THREE.MathUtils.clamp((150 - focusDist) / 70, 0, 1) * 0.5;
    effects.end(dt, camera, width, height, dpr);
  }

  /** The breakers here, with what goes round them, and the wave behind them. */
  private storm(over: boolean, settled: boolean, setting: Setting, camera: THREE.PerspectiveCamera, pxScale: number, time: number, dt: number): void {
    const lights: Light[] = [];
    for (const [id, actor] of this.actors) {
      if (actor.craft !== 'breaker') continue;
      const { x, y, z, scale, heading, unit } = actor;
      // Once a system is theirs there is nobody left to fight, and they go over what is built there.
      const prey = over ? this.near(actor, 60) : this.actors.get(unit.aim ?? '');
      lights.push({ id, x, y, z, scale, heading, hull: unit.hull / unit.max, prey: prey ? { x: prey.x, y: prey.y, z: prey.z, scale: prey.scale, harm: over ? 0.9 : 1 - prey.unit.hull / prey.unit.max } : null });
    }
    const { muster, tide, dark } = setting;
    this.swarm.lights(lights, settled && muster ? { x: muster.x * 1.5, y: 0, z: muster.z * 1.5 } : null);
    this.swarm.home = this.muster;
    const sun = tint(setting.sunColor);
    this.swarm.update(time, dt, sun, dark, this.effects, pxScale);
    this.breakers = tide ? Math.max(this.breakers, lights.length) : 0;
    const left = this.breakers > 0 ? lights.length / this.breakers : 1;
    this.wave.update(tide && { ...tide, left }, time, dt, sun, dark, this.v.copy(camera.position).sub(setting.main), pxScale);
    this.clicking(lights, left, setting);
  }

  /** What is to be heard of the breakers here, of the wave behind them, and of those on their way. */
  private clicking(lights: readonly Light[], left: number, { muster, tide, nearing }: Setting): void {
    if (!this.ear || !this.hearing) return;
    const { camera, main, distance } = this.hearing;
    const { state } = this.wave;
    const heard = lights.map(({ x, y, z }) => {
      const p = this.v.set(x, y, z).add(main).project(camera);
      return heardFrom(p.x, p.y, p.z > 1, distance).gain;
    });
    const how = clicksOf({ nearing: nearing?.near ?? null, wave: tide && { ...tide, round: state.round, left }, lights: heard, busy: this.swarm.busy, hushed: state.there && state.over !== null });
    // They are heard from where they gather, as the view is turned.
    const from = nearing?.at ?? muster;
    const across = this.v.setFromMatrixColumn(camera.matrixWorld, 0);
    this.ear.clicks({ ...how, pan: from ? (0.85 * (across.x * from.x + across.z * from.z)) / Math.max(1, Math.hypot(from.x, from.z)) : 0 });
  }

  /** The nearest thing that is built here, within so many map units. */
  private near(at: Actor, within: number): Actor | undefined {
    const built = [...this.actors.values()].filter((actor) => (actor.craft === 'battery' || actor.craft.startsWith('depot-')) && Math.hypot(actor.x - at.x, actor.z - at.z) < within);
    return built.sort((p, q) => Math.hypot(p.x - at.x, p.z - at.z) - Math.hypot(q.x - at.x, q.z - at.z))[0];
  }

  /** Leaves something that has been destroyed to the breakers that are by it, to take apart. False if there are none. */
  private taken(id: string, actor: Actor): boolean {
    const { muster } = this;
    const by = this.swarm.nearest(actor);
    if (!by || !muster || !this.moving || (!by.leaving && Math.hypot(by.x - actor.x, by.z - actor.z) > FEED_REACH)) return false;
    const { mesh } = actor;
    const { uHull, uTrim, uPilot } = mesh.material.uniforms;
    const colors = [uHull!.value, uPilot!.value, uHull!.value, uTrim!.value].map((color: THREE.Color) => color.clone().lerp(WHITE, 0.12));
    this.group.remove(mesh);
    // Clear of where the wreck of the whole system would be.
    const rows = { x: muster.x, y: -0.4, z: muster.z + 4 };
    if (!this.swarm.strip(mesh, actor.scale, colors, rows, 2.6 + Math.min(2.4, actor.scale * 0.7))) {
      this.group.add(mesh);
      return false;
    }
    if (actor.ring) {
      actor.ring.material.dispose();
      this.group.remove(actor.ring);
    }
    this.actors.delete(id);
    return true;
  }

  /** A raider come out of its den: a flash at the mouth of it, and the rush of an engine. */
  private sortie(actor: Actor, sites: readonly Site[]): void {
    const { unit } = actor;
    if (isRebel(unit.id) ? ![...this.actors.values()].some((world) => world.craft === 'rising' && Math.hypot(world.x - actor.x, world.z - actor.z) < world.scale * 1.6) : actor.craft !== 'raider' || !sites.some((site) => site.kind === 'den' && Math.hypot(site.x - unit.x, site.y - unit.y) < 6)) return;
    this.effects.shockwave({ x: actor.x, y: actor.y, z: actor.z }, actor.color, 3 * actor.scale, 0.45);
    this.sound('surge', actor.mesh.position, 0.8, { rate: 0.8 });
  }

  /** The door, if something is right in it. */
  private doorBy(actor: Actor): Actor | undefined {
    return [...this.actors.values()].find((door) => door.craft === 'site-door' && Math.hypot(door.x - actor.x, door.z - actor.z) <= DOOR.reach * FIELD_SCALE);
  }

  /** A ship goes in at the door, or comes out of it. */
  private pass(actor: Actor): void {
    const door = this.doorBy(actor)!;
    this.effects.streak(actor.x, actor.y, actor.z, door.x, door.y, door.z, 0.5, tint(SITE_COLOR.door), 0.1, 0.9, 1, 0.6);
    this.effects.burst(door.mesh.position, SITE_COLOR.door, 26, 5, 0.2, 1.1);
    this.effects.shockwave(door.mesh.position, SITE_COLOR.door, 2.2 * door.scale, 0.9);
    this.sound('surge', door.mesh.position, 0.9, { rate: 0.55 });
  }

  /** Whoever was here and has what they came for turns about and flies out into the dark. */
  private depart(actor: Actor, now: number): boolean {
    const gone = (now - (actor.missing ??= now)) / 1000;
    if (!this.moving || gone > DEPART_S) return false;
    const out = Math.atan2(actor.unit.y, actor.unit.x);
    const turn = Math.atan2(Math.sin(out - actor.unit.heading), Math.cos(out - actor.unit.heading));
    const heading = actor.unit.heading + turn * THREE.MathUtils.smoothstep(gone, 0, 1.6);
    const run = Math.max(0, gone - 1) ** 2 * 5;
    actor.x = actor.unit.x * FIELD_SCALE + Math.cos(out) * run;
    actor.z = actor.unit.y * FIELD_SCALE + Math.sin(out) * run;
    actor.mesh.position.set(actor.x, actor.y, actor.z);
    actor.mesh.rotation.set(0, -heading, 0, 'YXZ');
    if (gone > 1) this.effects.glow(actor.x - Math.cos(heading) * actor.scale, actor.y, actor.z - Math.sin(heading) * actor.scale, actor.scale * 0.9, tint(actor.color), 0.8);
    return true;
  }

  private light(mesh: CraftMesh, setting: Setting): void {
    mesh.material.uniforms.uSunColor!.value.copy(tint(setting.sunColor)).lerp(tint('#ffffff'), 0.55);
  }

  private scaleFor(actor: Actor, setting: Setting, camera: THREE.PerspectiveCamera, pxPerUnit: number): void {
    const off = Math.max(0.5, this.v.set(actor.x, actor.y, actor.z).add(setting.main).distanceTo(camera.position));
    const size = actor.size ?? sizeOf(actor.craft);
    const least = MIN_PX * Math.min(1.35, size);
    actor.scale = size * Math.max(1, least / ((2 * size * pxPerUnit) / off));
    actor.px = (actor.scale * pxPerUnit) / off;
  }

  /** Rocks striking a ship that flies through a belt. */
  private scrape(actor: Actor, belt: Belt | null, field: NonNullable<GameStore['field']>, dt: number): void {
    const { unit } = actor;
    if (!belt || unit.owner === null || isPost(unit.id) || !inBelt(belt, unit)) return;
    const [before, after] = [field.prev.get(unit.id), field.units.get(unit.id)];
    const speed = before && after ? Math.hypot(after.x - before.x, after.y - before.y) / (Math.max(50, field.at - field.prevAt) / 1000) : 0;
    if (speed <= ROCK_SPEED || Math.random() > dt * speed * 0.55) return;
    const side = Math.random() * Math.PI * 2;
    const at = { x: actor.x + Math.cos(side) * 0.6 * actor.scale, y: actor.y + 0.1, z: actor.z + Math.sin(side) * 0.6 * actor.scale };
    const harm = ROCK_DAMAGE[actor.craft as Fit] ?? 0;
    this.effects.burst(at, '#b8a88c', 5, 3, 0.15, 0.5);
    if (harm > 0) {
      this.effects.burst(at, '#ffd9a0', 4, 4.5, 0.12, 0.3);
      actor.hit = Math.max(actor.hit, 0.35);
    }
    if (unit.owner === this.hearing?.you) this.sound('hit', at, harm > 0 ? 0.3 : 0.12, { rate: 0.5 + Math.random() * 0.2 });
  }

  /** A den going up: one blast after another across it, and then all of it at once. */
  private burstDen(actor: Actor): void {
    const { x, y, z, scale, color } = actor;
    const size = Math.max(1.4, scale);
    const pop = (after: number, out: number, big: number) => {
      const angle = Math.random() * Math.PI * 2;
      const at = { x: x + Math.cos(angle) * out * size, y, z: z + Math.sin(angle) * out * size };
      this.later.push({ in: after, run: () => {
        this.effects.blast(at, color, big * size);
        this.sound('blast', at, 0.8, { rate: 0.8 + Math.random() * 0.2 });
        this.jolt = Math.max(this.jolt, 0.45);
      } });
    };
    pop(0, 0.7, 0.55);
    if (this.moving) for (const after of [0.18, 0.34, 0.47]) pop(after, 0.9, 0.6);
    this.later.push({ in: this.moving ? 0.62 : 0, run: () => {
      const at = { x, y, z };
      this.effects.blast(at, color, 1.9 * size);
      this.effects.burst(at, '#fff3dc', 40, 13 * size, 0.24 * size, 1.4);
      this.effects.burst(at, '#6f655c', 46, 5.5 * size, 0.34 * size, 2.6);
      this.effects.shockwave(at, '#ffb45c', 13 * size, 1.1);
      this.sound('boom', at, 1, { rate: 0.7 });
      this.sound('blast', at, 1, { rate: 0.62 });
      this.jolt = 1;
    } });
  }

  private place(actor: Actor, unit: FieldUnit, setting: Setting, camera: THREE.PerspectiveCamera, pxPerUnit: number, time: number, dt: number): void {
    const { mesh, ring } = actor;
    actor.unit = unit;
    actor.missing = null;
    actor.x = unit.x * FIELD_SCALE;
    actor.z = unit.y * FIELD_SCALE;
    // The guns of a world that has risen are round it, and everything else goes over it.
    const world = actor.craft === 'rising';
    actor.y = world ? 0 : setting.clearance(actor.x + setting.main.x, actor.z + setting.main.z);
    this.scaleFor(actor, setting, camera, pxPerUnit);
    // It leans into its turns.
    const turned = Math.atan2(Math.sin(unit.heading - actor.heading), Math.cos(unit.heading - actor.heading));
    actor.heading = unit.heading;
    const stands = actor.craft === 'battery' || actor.craft === 'warden-sentry' || actor.craft === 'warden-hulk';
    const lean = stands || !this.moving || dt <= 0 ? 0 : THREE.MathUtils.clamp((turned / dt) * 0.42, -0.85, 0.85);
    actor.roll += (lean - actor.roll) * Math.min(1, dt * 5);
    actor.burn += ((unit.burn ? 1 : 0) - actor.burn) * Math.min(1, dt * 8);
    actor.hit = Math.max(0, actor.hit - dt * 7);
    mesh.position.set(actor.x, actor.y, actor.z);
    mesh.scale.setScalar(actor.scale);
    const spin = world ? time * 0.06 : actor.craft === 'warden-sentry' ? time * (unit.aim ? 2.6 : 0.5) : actor.craft === 'warden-hulk' ? time * 0.2 : null;
    // A shipyard faces away from the spaceport it is fixed to, and so does what is added to it.
    const depot = actor.craft.startsWith('depot-') ? (actor.craft.slice(6) as WorkKind) : null;
    const heading = depot && onPort(depot) ? Math.atan2(unit.y, unit.x) : unit.heading;
    mesh.rotation.set(actor.roll, spin === null || !this.moving ? -heading : spin, 0, 'YXZ');
    const { uniforms } = mesh.material;
    this.light(mesh, setting);
    const breaker = actor.craft === 'breaker';
    uniforms.uBurn!.value = breaker ? (this.moving ? 0.25 + beatAt(time, 0, unit.hull / unit.max) : 0.7) : actor.burn * (this.moving ? 0.88 + 0.12 * Math.sin(time * 40 + actor.x) : 1);
    uniforms.uHit!.value = actor.hit;
    // Badly hurt, its lights fail.
    const hurt = unit.hull / unit.max < 0.35;
    if (world) return this.burning(actor, dt);
    uniforms.uLit!.value = !hurt || !this.moving ? 1 : Math.sin(time * 23 + actor.x * 3) > 0.1 ? 0.9 : 0.25;
    if (hurt && this.moving && Math.random() < dt * 7) this.effects.burst(mesh.position, breaker ? '#d6f3ff' : '#ff8a3d', 2, 2.2, 0.16, 0.6);
    if (ring) {
      ring.position.set(actor.x, actor.y - 0.35 * actor.scale, actor.z);
      ring.scale.setScalar(actor.scale);
    }
  }

  /** Fires on a world under siege: more of them the more it has taken. */
  private burning(actor: Actor, dt: number): void {
    const taken = 1 - actor.unit.hull / actor.unit.max;
    actor.mesh.material.uniforms.uLit!.value = 1;
    if (!this.moving || taken < 0.08 || Math.random() > dt * (3 + taken * 16)) return;
    const r = (actor.scale / RISING_REACH) * 1.02;
    const [around, up] = [Math.random() * Math.PI * 2, Math.random() * 1.1];
    const at = { x: actor.x + Math.cos(around) * Math.cos(up) * r, y: actor.y + Math.sin(up) * r, z: actor.z + Math.sin(around) * Math.cos(up) * r };
    this.effects.burst(at, '#ff8a3d', 3, 1.6, 0.26, 0.9);
    this.effects.burst(at, '#6f655c', 2, 1, 0.34, 1.6);
  }

  /** Where shots at something come down: for a world, on the side of it that faces whoever fires. */
  private strikes(target: Actor, from: { x: number; z: number }): { x: number; y: number; z: number } {
    if (target.craft !== 'rising') return target;
    const [dx, dz] = [from.x - target.x, from.z - target.z];
    const r = target.scale / RISING_REACH;
    const k = r / (Math.hypot(dx, dz) || 1);
    return { x: target.x + dx * k * 0.86, y: target.y + r * 0.5, z: target.z + dz * k * 0.86 };
  }

  /** Something that stands here without being in the field, as nobody can fire on it: a great work out of action, dark and askew, a capital's shipyard, or a relic. */
  private stand(id: string, craft: Craft, look: Look, { x, y, heading, lit, tipped = false, level = false }: { x: number; y: number; heading: number; lit: number; tipped?: boolean; level?: boolean }, seen: Set<string>, setting: Setting, camera: THREE.PerspectiveCamera, pxPerUnit: number): void {
    seen.add(id);
    const unit: FieldUnit = { id, owner: null, x, y, hull: 1, max: 1, aim: null, heading, burn: false, mends: null, special: false, wait: 0, target: null };
    const actor = this.actor(id, unit, craft, look, 'none', false);
    actor.unit = unit;
    actor.x = x * FIELD_SCALE;
    actor.z = y * FIELD_SCALE;
    actor.y = level ? 0 : setting.clearance(actor.x + setting.main.x, actor.z + setting.main.z);
    this.scaleFor(actor, setting, camera, pxPerUnit);
    actor.mesh.position.set(actor.x, actor.y, actor.z);
    actor.mesh.scale.setScalar(actor.scale);
    actor.mesh.rotation.set(tipped ? 0.12 : 0, -heading, tipped ? 0.07 : 0, 'YXZ');
    this.light(actor.mesh, setting);
    actor.mesh.material.uniforms.uLit!.value = lit;
  }

  /** The parts of a relic that move, the light it gives, whatever is still at work on it, and what is written there. */
  private relic(actor: Actor, { power, awake, marks }: NonNullable<Setting['relic']>, lit: number, setting: Setting, time: number): void {
    const { effects } = this;
    const { mesh, x, z, scale } = actor;
    const t = this.moving ? time : 0;
    const look = RELIC_LOOK[power];
    const light = tint(look.trim);
    for (let part = mesh.children.length + 1; part < relicShapes(power); part++) mesh.add(buildCraft(`relic-${power}-${part}`, look));
    mesh.material.uniforms.uTime!.value = t;
    (mesh.children as CraftMesh[]).forEach((child, i) => {
      const [rx, ry, rz, up] = RELIC_MOVES[power](i + 1, t);
      child.rotation.set(rx, ry, rz, 'YXZ');
      child.position.y = up;
      this.light(child, setting);
      child.material.uniforms.uLit!.value = lit;
      child.material.uniforms.uTime!.value = t;
    });
    /** A place on it, by where that is on its shape. */
    const [c, s] = [Math.cos(-mesh.rotation.y), Math.sin(-mesh.rotation.y)];
    const on = (along: number, up: number, across: number) => ({ x: x + (along * c - across * s) * scale, y: up * scale, z: z + (along * s + across * c) * scale });
    const glow = (along: number, up: number, across: number, size: number, alpha: number) => {
      const at = on(along, up, across);
      effects.glow(at.x, at.y, at.z, size * scale, light, alpha);
    };
    switch (power) {
      case 'lantern': {
        glow(0, 0, 0, 1.7, 0.34 * lit);
        glow(0, 0, 0, 0.8, 0.5 * lit);
        // It shines out of the open side of its cage, at nothing.
        for (const [spread, alpha] of [[0.9, 0.05], [0.45, 0.07], [0.16, 0.1]] as const) {
          const [a, b] = [on(-0.3, 0, 0), on(-9, 0, 0)];
          effects.streak(a.x, a.y, a.z, b.x, b.y, b.z, 0.22 * scale, light, alpha * lit, 0, 0, spread * 3 * scale);
        }
        break;
      }
      case 'anvil': {
        const beat = (t / STROKE_S) % 1;
        const since = beat * STROKE_S;
        glow(0, -0.4, 0, 0.9, 0.12 * lit + 0.7 * Math.exp(-since * 2.2));
        glow(0, hammerAt(t) + 0.1, 0, 0.5, 0.2 * lit);
        if (this.moving && beat < this.struck) {
          const at = on(0, -0.35, 0);
          effects.shockwave(at, look.trim, scale * 1.1, 1.6);
          effects.burst(at, look.trim, 26, 7, 0.22, 1.3);
          this.sound('hit', at, 0.9, { rate: 0.16 });
        }
        this.struck = beat;
        break;
      }
      case 'crown':
        glow(0, -0.2, 0, 0.8, 0.16 * lit);
        glow(0, 0.62, 0, 1.5, 0.07 * lit);
        break;
      case 'compass':
        glow(0, 0, 0, 0.7, 0.4 * lit);
        glow(0, 0, 0, 2.4, 0.07 * lit);
        break;
      case 'anchor':
        glow(0, 0.44, 0, 1, 0.1 * lit);
        glow(0, -1.2, 0, 1.2, 0.1 * lit);
        break;
    }
    if (awake) glow(0, 0, 0, 3.4 + 0.3 * Math.sin(t * 2), 0.16);
    // Something is still at work on it: small lights that go a little way, stop at whatever they do there, and go on.
    for (let i = 0; i < CARETAKERS; i++) {
      const pace = t * (0.05 + 0.013 * i) + i * 2.4;
      const leg = Math.floor(pace);
      const go = Math.min(1, (pace - leg) * 2.2);
      const place = (n: number) => {
        const a = n * 2.399 + i;
        return [Math.cos(a) * (0.55 + 0.35 * Math.abs(Math.sin(n * 1.7 + i))), 0.35 * Math.sin(n * 2.9 + i * 1.3), Math.sin(a) * (0.55 + 0.35 * Math.abs(Math.sin(n * 1.7 + i)))] as const;
      };
      const [from, to] = [place(leg), place(leg + 1)];
      const k = go * go * (3 - 2 * go);
      const at = on(from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k, from[2] + (to[2] - from[2]) * k);
      effects.glow(at.x, at.y, at.z, 0.55, tint('#ffffff'), 0.9);
      effects.glow(at.x, at.y, at.z, 1.9, light, go >= 1 && this.moving ? 0.35 + 0.3 * Math.abs(Math.sin(t * 9 + i)) : 0.3);
    }
    for (const mark of marks) {
      const at = { x: mark.x * FIELD_SCALE, y: 0.1, z: mark.y * FIELD_SCALE };
      if (mark.read) {
        effects.glow(at.x, at.y, at.z, 1.1, light, 0.35);
        continue;
      }
      const beat = this.moving ? 0.5 + 0.5 * Math.sin(time * 2.4 + mark.part) : 0.7;
      const reach = STUDY_REACH * FIELD_SCALE;
      effects.glow(at.x, at.y, at.z, 2.4 + beat, MARK_LIGHT, 0.75);
      effects.streak(at.x, 0, at.z, at.x, 7, at.z, 0.35, MARK_LIGHT, 0.55 + 0.25 * beat, 0, 0.5);
      effects.hoop(at, reach, 0.07, MARK_LIGHT, 0.3 + 0.3 * beat);
      // It closes in as it is read.
      if (mark.share !== null) effects.hoop(at, reach * (1 - 0.85 * mark.share), 0.16, MARK_LIGHT, 0.95, 0.6);
    }
  }
  /** How far the Anvil's hammer was through its stroke in the frame before. */
  private struck = 0;

  /** A Rigger as it is on its way to where it should be. One that comes into sight does so from the shipyard's side if it is off to wait, and from further out if it came to work. */
  private flown(unit: FieldUnit, waits: boolean, settled: boolean, dt: number): FieldUnit {
    let rig = this.rigs.get(unit.id);
    if (!rig) {
      const [far, from] = [Math.hypot(unit.x, unit.y) || 1, waits ? 0.8 : 1 + 90 / (Math.hypot(unit.x, unit.y) || 1)];
      rig = settled && this.moving ? { x: unit.x * from, y: unit.y * from, heading: waits ? unit.heading : Math.atan2(-unit.y / far, -unit.x / far), there: false } : { x: unit.x, y: unit.y, heading: unit.heading, there: true };
      this.rigs.set(unit.id, rig);
    }
    const [dx, dy] = [unit.x - rig.x, unit.y - rig.y];
    const off = Math.hypot(dx, dy);
    // Quicker the further it has to go, so that nobody waits long for it.
    const step = Math.max(RIG_SPEED, off * 0.9) * dt;
    if (!this.moving || off <= step) Object.assign(rig, { x: unit.x, y: unit.y, there: true });
    else Object.assign(rig, { x: rig.x + (dx / off) * step, y: rig.y + (dy / off) * step, there: false });
    const towards = rig.there ? unit.heading : Math.atan2(dy, dx);
    const turn = Math.atan2(Math.sin(towards - rig.heading), Math.cos(towards - rig.heading));
    rig.heading = this.moving ? rig.heading + turn * Math.min(1, dt * 5) : towards;
    return { ...unit, x: rig.x, y: rig.y, heading: rig.heading, burn: !rig.there };
  }

  /** Something being built: a frame that fills from the bottom up, sparks where the work is, and the light of whoever is at it. */
  private raise({ body, x, y, angle, share, going, crew }: Rising, setting: Setting, time: number, dt: number): void {
    const { effects } = this;
    const world = body >= 0 && setting.worldRadius(body) > 0 ? setting.worldRadius(body) : 0;
    // On a world it stands out from the side its Riggers are on, level with them.
    const out = world > 0 ? world * 1.05 + 0.6 : 0;
    const [cx, cz] = [x * FIELD_SCALE + Math.cos(angle) * out, y * FIELD_SCALE + Math.sin(angle) * out];
    const base = world > 0 ? 0 : setting.clearance(cx + setting.main.x, cz + setting.main.z);
    const half = 0.62;
    const tall = 1.7;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const corner = (i: number, h: number) => {
      const [a, b] = [i === 0 || i === 3 ? half : -half, i < 2 ? half : -half];
      return [cx + cos * a - sin * b, base - tall / 2 + h * tall, cz + sin * a + cos * b] as const;
    };
    const steel = tint('#ffb45c');
    const done = tint('#ffe3b0');
    for (let i = 0; i < 4; i++) {
      effects.streak(...corner(i, 0), ...corner(i, 1), 0.05, steel, 0.5);
      if (share > 0.01) effects.streak(...corner(i, 0), ...corner(i, share), 0.1, done, 0.95, 0.95, 0.4);
      for (let floor = 0; floor <= 3; floor++) effects.streak(...corner(i, floor / 3), ...corner((i + 1) % 4, floor / 3), 0.05, floor / 3 <= share ? done : steel, floor / 3 <= share ? 0.9 : 0.4);
      // A brace across each side, up to where it has got to.
      if (share > 0.05) effects.streak(...corner(i, 0), ...corner((i + 1) % 4, share), 0.05, done, 0.6);
    }
    // Nothing is to be seen of the work until somebody has got there.
    if (!going || (crew.length > 0 && !crew.some((id) => this.rigs.get(id)?.there))) return;
    const spot = new THREE.Vector3(...corner(Math.floor(time * 1.3) % 4, share));
    const beat = this.moving ? 0.55 + 0.45 * Math.sin(time * 31) * Math.sin(time * 17) : 0.7;
    effects.glow(spot.x, spot.y, spot.z, 0.9, tint('#cfeaff'), 0.9 * beat);
    if (this.moving && Math.random() < dt * 9) effects.burst(spot, Math.random() < 0.5 ? '#ffd27a' : '#dff2ff', 4, 2.4, 0.1, 0.55);
    for (const id of crew) {
      const rigger = this.actors.get(id);
      if (!rigger || !this.rigs.get(id)?.there) continue;
      const [ahead, aside] = [1.2 * rigger.scale, 0.36 * rigger.scale];
      const [c, s] = [Math.cos(rigger.heading), Math.sin(rigger.heading)];
      for (const side of [-aside, aside]) effects.streak(rigger.x + c * ahead - s * side, rigger.y, rigger.z + s * ahead + c * side, spot.x, spot.y, spot.z, 0.05, tint('#9fd8ff'), 0.7 * beat, 0.9 * beat, 0.6);
    }
  }

  private placeSite(site: Site, seen: Set<string>, setting: Setting, camera: THREE.PerspectiveCamera, pxPerUnit: number, time: number): void {
    const id = `d${site.id}`;
    seen.add(id);
    const drift = this.moving ? time * 0.05 : 0;
    const unit: FieldUnit = { id, owner: null, x: site.x, y: site.y, hull: site.hull ?? 1, max: 1, aim: site.aim, heading: -site.id * 1.7 - (site.kind === 'drydock' ? 0 : drift), burn: false, mends: null, special: false, wait: 0, target: null };
    // What is left of a den once it has blown up is wreckage. It stands until the last of the blast.
    const going = site.kind === 'den' && site.spent ? this.actors.get(id) : undefined;
    if (going?.craft === 'site-den' && going.usedAt === null) {
      this.burstDen(going);
      going.usedAt = time;
    }
    const standing = going?.craft === 'site-den' && time - going.usedAt! < (this.moving ? 0.62 : 0);
    const ruined = site.kind === 'den' && site.spent && !standing;
    const craft: Craft = ruined ? 'site-ruin' : `site-${site.kind}`;
    const actor = this.actor(id, unit, craft, darkLook(ruined ? '#6b5f58' : SITE_COLOR[site.kind]), 'none', false);
    if (unit.hull < actor.unit.hull) actor.hit = Math.max(actor.hit, 0.35);
    actor.hit *= 0.86;
    actor.unit = unit;
    actor.x = site.x * FIELD_SCALE;
    actor.z = site.y * FIELD_SCALE;
    actor.y = setting.clearance(actor.x + setting.main.x, actor.z + setting.main.z);
    this.scaleFor(actor, setting, camera, pxPerUnit);
    actor.mesh.position.set(actor.x, actor.y, actor.z);
    actor.mesh.scale.setScalar(actor.scale);
    actor.mesh.rotation.set(site.kind === 'derelict' || ruined ? 0.25 : 0, -unit.heading, 0, 'YXZ');
    this.light(actor.mesh, setting);
    actor.mesh.material.uniforms.uHit!.value = actor.hit * 0.4;
    // Once there is no more to be had from it, its lights are out. A beacon blinks.
    // Light from somewhere else falls through the door.
    if (site.kind === 'door' && !site.spent) this.effects.glow(actor.x, actor.y, actor.z, actor.scale * (this.moving ? 1.5 + 0.25 * Math.sin(time * 0.9) : 1.5), tint(SITE_COLOR.door), 0.4);
    actor.mesh.material.uniforms.uLit!.value = standing ? 1.4 : site.spent ? 0.12 : site.kind === 'beacon' && this.moving ? 0.5 + 0.7 * Math.max(0, Math.sin(time * 3)) : 0.9;
  }

  /** The light an engine leaves behind it, which shows how a ship has been sliding. */
  private trail(actor: Actor, time: number): void {
    const { trail, unit } = actor;
    if (!this.moving || actor.craft === 'battery' || actor.craft === 'breaker' || actor.craft.startsWith('warden-') && actor.craft !== 'warden-skimmer') return;
    const back = 0.85 * actor.scale;
    const at = { x: actor.x - Math.cos(unit.heading) * back, y: actor.y, z: actor.z - Math.sin(unit.heading) * back, at: time, burn: actor.burn };
    const last = trail.at(-1);
    if (last && Math.hypot(last.x - at.x, last.z - at.z) > 6) trail.length = 0;
    if (!last || time - last.at > 0.05) trail.push(at);
    while (trail.length > 0 && time - trail[0]!.at > TRAIL_S) trail.shift();
    const color = tint(actor.color);
    const wide = 0.24 * actor.scale;
    const strength = (point: typeof at) => Math.max(0, 1 - (time - point.at) / TRAIL_S);
    for (let i = 0; i < trail.length; i++) {
      const [a, b] = [trail[i]!, trail[i + 1] ?? at];
      const [sa, sb] = [strength(a), strength(b)];
      if (a.burn + b.burn > 0.05) this.effects.streak(a.x, a.y, a.z, b.x, b.y, b.z, wide * (0.25 + 0.75 * sa), color, 0.95 * sa * sa * a.burn, 0.95 * sb * sb * b.burn, 0.4 * sb, wide * (0.25 + 0.75 * sb));
    }
    if (actor.burn > 0.05) this.effects.glow(at.x, at.y, at.z, 1.1 * actor.scale, color, 0.95 * actor.burn);
  }

  /** Where a shot leaves something, given which side it fires from. */
  private muzzle(actor: Actor, gun: Gun): THREE.Vector3 {
    const [sin, cos] = [Math.sin(actor.unit.heading), Math.cos(actor.unit.heading)];
    const [ahead, aside] = [gun.ahead * actor.scale, gun.aside * actor.side * actor.scale];
    return new THREE.Vector3(actor.x + cos * ahead - sin * aside, actor.y + 0.08 * actor.scale, actor.z + sin * ahead + cos * aside);
  }

  private fire(actor: Actor, targetId: string, target: Actor): void {
    const gun = GUNS[plainOf(actor.craft)];
    if (!gun) return;
    const charged = actor.unit.special && actor.craft === 'cutter';
    actor.nextShot = gun.every * (0.85 + Math.random() * 0.3) * (charged ? 0.5 : 1);
    actor.side = actor.side === 1 ? -1 : 1;
    const from = this.muzzle(actor, gun);
    // Guns in a ring round a world: those nearest do the firing.
    if (actor.craft === 'rising') {
      const turn = Math.atan2(target.z - actor.z, target.x - actor.x) + (Math.random() - 0.5) * 0.7;
      from.set(actor.x + Math.cos(turn) * actor.scale, actor.y + 0.2, actor.z + Math.sin(turn) * actor.scale);
    }
    const spread = Math.min(1.4, target.scale * 0.35);
    const mark = this.strikes(target, actor);
    const to = new THREE.Vector3(mark.x + (Math.random() - 0.5) * spread, mark.y + 0.1, mark.z + (Math.random() - 0.5) * spread);
    const life = gun.shot === 'bolt' ? THREE.MathUtils.clamp(from.distanceTo(to) / 26, 0.1, 0.4) : gun.shot === 'beam' ? 0.5 : 0.26;
    this.shots.push({ gun: charged ? { ...gun, width: gun.width * 1.7 } : gun, from, to, target: targetId, color: actor.color, age: 0, life });
    this.effects.burst(from, actor.color, 1, 0, (gun.shot === 'beam' ? 1.5 : 0.75) * Math.min(2, actor.scale) * 0.8, 0.13);
    const own = actor.unit.owner !== null && actor.unit.owner === this.hearing?.you;
    const { gain, rate } = voice(gun);
    this.sound(gun.shot, from, gain * (own ? 1 : OTHERS_GAIN) * (charged ? 1.25 : 1), { rate: rate * (0.94 + Math.random() * 0.12) * (charged ? 1.2 : 1) });
    if (gun.shot !== 'bolt') this.land(targetId, to, actor.color, gun);
  }

  /** A shot striking home. */
  private land(targetId: string, at: THREE.Vector3, color: string, gun: Gun): void {
    const target = this.actors.get(targetId);
    if (target) target.hit = Math.max(target.hit, gun.shot === 'beam' ? 0.9 : 0.4);
    if (target?.craft === 'breaker') this.swarm.struck(targetId, at, gun.shot === 'beam' ? 11 : 4 + gun.width * 12);
    this.effects.burst(at, color, 1, 0, gun.shot === 'beam' ? 2.2 : 1.1, 0.16);
    this.effects.burst(at, '#ffd9a0', gun.shot === 'beam' ? 9 : 3, 4.5, 0.13, 0.4);
    this.sound('hit', at, target?.unit.owner === this.hearing?.you ? 0.4 : 0.22, { rate: 0.85 + Math.random() * 0.3 });
  }

  private fly(dt: number): void {
    const { effects } = this;
    this.shots = this.shots.filter((shot) => {
      shot.age += dt;
      if (shot.age < shot.life) return true;
      if (shot.gun.shot === 'bolt') this.land(shot.target, shot.to, shot.color, shot.gun);
      return false;
    });
    for (const { gun, from, to, age, life, color } of this.shots) {
      const t = age / life;
      const tone = tint(color);
      if (gun.shot === 'bolt' && this.moving) {
        const tail = Math.max(0, t - 0.34);
        const at = (k: number) => [from.x + (to.x - from.x) * k, from.y + (to.y - from.y) * k, from.z + (to.z - from.z) * k] as const;
        const [a, b] = [at(tail), at(t)];
        effects.streak(...a, ...b, gun.width, tone, 0.2, 1, 1, gun.width * 2.6);
        effects.glow(...b, gun.width * 7, tone, 0.9);
      } else if (gun.shot === 'arc' && this.moving) {
        // It jumps about as it goes.
        const steps = 7;
        let [px, py, pz] = [from.x, from.y, from.z];
        const wild = from.distanceTo(to) * 0.09;
        for (let i = 1; i <= steps; i++) {
          const k = i / steps;
          const off = i === steps ? 0 : wild;
          const [x, y, z] = [from.x + (to.x - from.x) * k + (Math.random() - 0.5) * off * 2, from.y + (to.y - from.y) * k + (Math.random() - 0.5) * off, from.z + (to.z - from.z) * k + (Math.random() - 0.5) * off * 2];
          effects.streak(px, py, pz, x, y, z, gun.width * 1.3, tone, 1 - t, 1 - t, 0.9);
          [px, py, pz] = [x, y, z];
        }
      } else {
        const fade = (1 - t) ** 1.5;
        effects.streak(from.x, from.y, from.z, to.x, to.y, to.z, gun.width * (0.7 + 1.1 * fade), tone, Math.min(1, fade * 1.5), Math.min(1, fade * 1.5), 1);
        if (gun.shot === 'beam') effects.streak(from.x, from.y, from.z, to.x, to.y, to.z, gun.width * 6 * fade, tone, 0.6 * fade);
      }
    }
  }

  /** A tender at work: a soft green line to the ship it is mending. */
  private mend(actor: Actor, patient: Actor | undefined, time: number): void {
    if (!patient) return;
    const color = tint(SITE_COLOR.drydock);
    const from = this.muzzle(actor, { shot: 'beam', every: 1, width: 0, ahead: 1.2, aside: 0 });
    const beat = this.moving ? 0.7 + 0.3 * Math.sin(time * 7) : 0.85;
    this.effects.streak(from.x, from.y, from.z, patient.x, patient.y, patient.z, 0.16, color, 0.8 * beat, 0.5 * beat, 0.6);
    this.effects.streak(from.x, from.y, from.z, patient.x, patient.y, patient.z, 0.5, color, 0.2 * beat, 0.25 * beat);
    this.effects.glow(patient.x, patient.y, patient.z, 1.7 * patient.scale, color, 0.35 * beat);
  }

  /** What a finished great work is doing: a gate's light, or a lighthouse's beams going round. */
  private wonder(actor: Actor, great: GreatWork | undefined, time: number): void {
    const { effects } = this;
    const s = actor.scale;
    const turn = this.moving ? time : 0;
    if (actor.craft === 'great-ring' || actor.craft === `great-gate-${PARTS}`) {
      if (actor.craft !== 'great-ring' && (!great?.to || great.to.opensAt !== null)) return;
      const color = tint('#9fd8ff');
      effects.glow(actor.x, actor.y, actor.z, s * (1.5 + 0.08 * Math.sin(turn * 2)), color, 0.32);
      // Threads of light across it, turning.
      const [cos, sin] = [Math.cos(actor.heading), Math.sin(actor.heading)];
      for (let i = 0; i < 6; i++) {
        const a = turn * 0.5 + (i / 6) * Math.PI;
        const [up, out] = [Math.sin(a) * 0.86 * s, Math.cos(a) * 0.86 * s];
        effects.streak(actor.x + sin * out, actor.y + up, actor.z - cos * out, actor.x - sin * out, actor.y - up, actor.z + cos * out, 0.12 * s, color, 0.28, 0.28, 0.2);
      }
    } else if (actor.craft === `great-observatory-${PARTS}`) {
      // Its eye, lit by whatever it is looking at.
      const reach = 1.1 * s;
      effects.glow(actor.x + Math.cos(actor.heading) * reach, actor.y + 0.35 * s, actor.z + Math.sin(actor.heading) * reach, 0.8 * s, tint(GREAT_COLOR), 0.55 + 0.35 * Math.sin(turn * 1.7));
    } else if (actor.craft === `great-lighthouse-${PARTS}`) {
      const color = tint(GREAT_COLOR);
      const y = actor.y + 0.8 * s;
      effects.glow(actor.x, y, actor.z, 1.3 * s, color, 0.9);
      for (const a of [turn * 0.45, turn * 0.45 + Math.PI]) effects.streak(actor.x, y, actor.z, actor.x + Math.cos(a) * 9 * s, y, actor.z + Math.sin(a) * 9 * s, 0.16 * s, color, 0.6, 0, 0.5, 1.5 * s);
    }
  }

  /** Shows a ship using its special: see specials.ts in the shared rules. */
  private special(actor: Actor, target: Actor | undefined, time: number): void {
    const { effects } = this;
    const fresh = actor.usedAt === null;
    actor.usedAt ??= time;
    const color = tint(actor.color);
    const at = { x: actor.x, y: actor.y, z: actor.z };
    const beat = this.moving ? 0.8 + 0.2 * Math.sin(time * 18) : 0.9;
    switch (actor.craft) {
      case 'cutter':
        if (fresh) {
          effects.shockwave(at, '#ffd27a', 2.6 * actor.scale, 0.35);
          this.sound('overcharge', at, 0.8);
        }
        effects.glow(at.x, at.y, at.z, 2.4 * actor.scale, tint('#ffb84d'), 0.5 * beat);
        return;
      case 'runner':
        if (fresh) {
          effects.shockwave(at, actor.color, 3.4 * actor.scale, 0.4);
          this.sound('surge', at, 0.9);
        }
        for (const side of [-0.55, 0, 0.55]) {
          const [cos, sin] = [Math.cos(actor.heading), Math.sin(actor.heading)];
          const [x, z] = [at.x - sin * side * actor.scale - cos * actor.scale, at.z + cos * side * actor.scale - sin * actor.scale];
          effects.streak(x, at.y, z, x - cos * 3.4 * actor.scale, at.y, z - sin * 3.4 * actor.scale, 0.14 * actor.scale, color, 0.9 * beat, 0, 0.8);
        }
        return;
      case 'lance': {
        if (!target) return;
        const from = this.muzzle(actor, GUNS.lance!);
        const mark = this.strikes(target, actor);
        const fade = Math.max(0, 1 - (time - actor.usedAt) / 0.7);
        effects.streak(from.x, from.y, from.z, mark.x, mark.y, mark.z, 0.5 * (0.4 + fade), color, 1, 1, 1);
        effects.streak(from.x, from.y, from.z, mark.x, mark.y, mark.z, 2.2 * (0.3 + fade), color, 0.45 * beat);
        effects.glow(from.x, from.y, from.z, 3 * actor.scale, color, 0.9);
        effects.glow(mark.x, mark.y, mark.z, 3.4 * Math.min(1.6, target.scale), tint('#fff3dc'), 0.7 * beat);
        target.hit = Math.max(target.hit, 0.7);
        if (fresh) {
          effects.burst({ x: mark.x, y: mark.y, z: mark.z }, '#ffd9a0', 22, 8, 0.2, 0.7);
          this.jolt = Math.max(this.jolt, 0.3);
          this.sound('pierce', at, 1);
        }
        return;
      }
      case 'bulwark':
        if (fresh) {
          effects.shockwave(at, '#9fe8ff', 2.4 * actor.scale, 0.35);
          this.sound('brace', at, 0.9);
        }
        // Plates of light, one above another, closing it in.
        for (const [up, wide] of [[-0.35, 1.25], [0.1, 1.45], [0.55, 1.2]] as const) effects.hoop({ ...at, y: at.y + up * actor.scale }, wide * actor.scale, 0.12 * actor.scale, tint('#9fe8ff'), 0.75 * beat, 0.4);
        effects.glow(at.x, at.y, at.z, 3 * actor.scale, tint('#5ec8ff'), 0.4 * beat);
        return;
      case 'flagship':
        if (fresh) {
          effects.shockwave(at, actor.color, 3 * actor.scale, 0.5);
          this.sound('overcharge', at, 1);
        }
        effects.glow(at.x, at.y, at.z, 2.2 * actor.scale, color, 0.35 * beat);
        // Its guns turn on everything in range, not only what it is aimed at.
        if (Math.random() < 0.35) {
          const others = [...this.actors.values()].filter((other) => other !== target && !isPost(other.unit.id) && this.hostile(actor.unit.owner!, other.unit) && Math.hypot(other.x - at.x, other.z - at.z) <= FITS.flagship.range * FIELD_SCALE);
          const other = others[Math.floor(Math.random() * others.length)];
          if (other) this.fire(actor, other.unit.id, other);
        }
        return;
      case 'tender':
        if (!fresh) return;
        effects.shockwave(at, SITE_COLOR.drydock, TENDER_RANGE * FIELD_SCALE, 0.8);
        this.sound('restore', at, 0.9);
        for (const other of this.actors.values()) {
          if (other.unit.owner === actor.unit.owner && !isBattery(other.unit.id) && Math.hypot(other.x - at.x, other.z - at.z) <= TENDER_RANGE * FIELD_SCALE) effects.burst(other.mesh.position, SITE_COLOR.drydock, 12, 2.4, 0.26, 0.9);
        }
        return;
      default:
    }
  }

  /** Heavy shots coming down on the places marked for them. */
  private bombard(field: GameStore['field'], setting: Setting): void {
    const now = Date.now();
    for (const { id, x, y, in: left } of field?.shells ?? []) {
      if (this.shells.has(id)) continue;
      const [px, pz] = [x * FIELD_SCALE, y * FIELD_SCALE];
      const shell = { x: px, z: pz, y: setting.clearance(px + setting.main.x, pz + setting.main.z), at: field!.at + left + RENDER_DELAY_MS, warned: false };
      this.shells.set(id, shell);
      // It is timed to end as the shot lands, however late this heard of it.
      this.sound('incoming', shell, 0.7, { skip: INCOMING_S - (shell.at - now) / 1000 });
    }
    const color = tint('#ff7a4d');
    for (const [id, shell] of this.shells) {
      const k = Math.max(0, (shell.at - now) / SHELL_MS);
      if (k > 0) {
        if (!shell.warned && [...this.actors.values()].some((actor) => actor.ring && !isPost(actor.unit.id) && actor.unit.owner === this.hearing!.you && Math.hypot(actor.x - shell.x, actor.z - shell.z) < WARN_RADIUS)) {
          shell.warned = true;
          this.ear?.play('warn', { gain: 0.6 });
        }
        // It drops in out of the distance, and is bright enough to see coming.
        const rise = k * 34;
        const lean = k * 12;
        if (this.moving) this.effects.streak(shell.x + lean * 1.25 + 0.8, shell.y + rise * 1.12 + 1.5, shell.z - lean, shell.x + lean, shell.y + rise, shell.z - lean, 0.16, color, 0, 0.9, 0.7, 0.42);
        this.effects.glow(shell.x + lean, shell.y + rise, shell.z - lean, 1.8, color, 0.8);
        continue;
      }
      this.shells.delete(id);
      const at = { x: shell.x, y: shell.y, z: shell.z };
      this.effects.burst(at, '#fff0d8', 1, 0, 4.6, 0.28);
      this.effects.burst(at, '#ff8a3d', 22, 7, 0.3, 0.7);
      this.effects.shockwave(at, '#ff7a4d', SHELL_RADIUS * FIELD_SCALE, 0.45);
      this.jolt = Math.max(this.jolt, 0.4);
      this.sound('boom', at, 0.9);
    }
  }

  /** Deals with whatever is no longer in sight: destroyed, or only gone from view. */
  private vanish(store: GameStore, seen: ReadonlySet<string>, showing: boolean): void {
    const { muster } = this;
    const now = Date.now();
    // Breakers first, as what they leave with goes in the same moment.
    for (const [id, actor] of this.actors) {
      if (seen.has(id) || actor.craft !== 'breaker' || !showing) continue;
      const hull = actor.unit.hull / actor.unit.max;
      if (hull < 0.15 || actor.shotAt && hull < 0.5) {
        this.swarm.die(id);
        this.effects.burst(actor.mesh.position, '#ffffff', 1, 0, 5 * actor.scale, 0.35);
        this.effects.burst(actor.mesh.position, actor.color, 34, 11 * actor.scale, 0.2, 1);
        this.effects.shockwave(actor.mesh.position, actor.color, 9 * actor.scale, 0.9);
        this.jolt = Math.max(this.jolt, 0.5);
        this.sound('blast', actor.mesh.position, 1, { rate: 0.85 });
      } else this.swarm.leave(id, muster ?? actor);
      this.drop(id);
    }
    for (const [id, actor] of this.actors) {
      if (seen.has(id)) continue;
      const rigger = store.riggers.get(id);
      // Word of what it is to do can come a moment before it is seen at it.
      if (showing && rigger && !rigger.journey && rigger.at === this.system && now - (actor.missing ??= now) <= MISSING_MS) continue;
      this.rigs.delete(id);
      if (showing && LEAVERS.has(actor.craft) && this.depart(actor, now)) continue;
      if (!showing || id === RUIN_ID || id === YARD_ID || id === PORT_ID || id === RELIC_ID || actor.craft.startsWith('site-') || actor.craft === 'battery' && !actor.shotAt) {
        this.drop(id);
        continue;
      }
      // What is built here goes only if it is taken.
      if (actor.craft.startsWith('depot-') && this.taken(id, actor)) {
        this.jolt = Math.max(this.jolt, 0.3);
        continue;
      }
      // A world that has had enough: its guns go, and the world is still there.
      if (actor.craft === 'rising') {
        if (actor.shotAt) {
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2;
            const at = { x: actor.x + Math.cos(a) * actor.scale, y: actor.y, z: actor.z + Math.sin(a) * actor.scale };
            this.later.push({ in: this.moving ? i * 0.07 : 0, run: () => {
              this.effects.blast(at, actor.color, 0.8);
              this.sound('blast', at, 0.6, { rate: 1 + Math.random() * 0.2 });
            } });
          }
          this.effects.shockwave(actor.mesh.position, '#fff3dc', actor.scale * 2.2, 1);
          this.jolt = Math.max(this.jolt, 0.5);
        }
        this.drop(id);
        continue;
      }
      // Freighters are never destroyed: one that has had enough drops its cargo and runs.
      if (actor.craft === 'freighter') {
        if (actor.shotAt) {
          this.effects.shockwave(actor.mesh.position, actor.color, 3 * actor.scale, 0.45);
          this.effects.burst(actor.mesh.position, '#ffd9a0', 26, 5, 0.22, 1.1);
          this.sound('surge', actor.mesh.position, 1, { rate: 0.7 });
        }
        this.drop(id);
        continue;
      }
      if (store.ships.has(id) && this.doorBy(actor)) {
        this.pass(actor);
        this.drop(id);
        continue;
      }
      actor.missing ??= now;
      const pilots = actor.unit.owner !== null && !isPost(id);
      // Word that a ship is lost can come a moment after the last sight of it.
      const lost = isRigger(id) ? !store.riggers.has(id) : pilots ? !store.ships.has(id) : actor.shotAt && actor.unit.hull < actor.unit.max * 0.5;
      if (lost) {
        const position = actor.mesh.position.clone();
        if (actor.craft !== 'breaker' && this.taken(id, actor)) {
          const own = actor.unit.owner !== null && actor.unit.owner === store.you;
          this.effects.burst(position, '#ffd9a0', 16, 5, 0.18, 0.8);
          this.effects.shockwave(position, TIDE_COLOR, 3.4 * actor.scale, 0.6);
          this.jolt = Math.max(this.jolt, own ? 0.7 : 0.3);
          this.sound('blast', position, 0.7, { rate: 0.8 });
          if (own) this.ear?.play('lost', { gain: 0.7, skip: -0.35 });
          continue;
        }
        const [cos, sin] = [Math.cos(actor.heading), Math.sin(actor.heading)];
        const slide = actor.burn * 2;
        this.effects.blast(actor.mesh.position, actor.color, Math.min(1.6, actor.scale), { x: cos * slide, z: sin * slide });
        const own = actor.unit.owner !== null && actor.unit.owner === store.you;
        this.jolt = Math.max(this.jolt, own ? 0.8 : 0.35);
        this.sound('blast', actor.mesh.position, 1, { rate: 1.12 - Math.min(0.35, sizeOf(actor.craft) * 0.12) });
        if (own) this.ear?.play('lost', { gain: 0.7, skip: -0.35 });
        this.drop(id);
      } else if (!pilots || !store.ships.has(id) || store.ships.get(id)!.journey || now - actor.missing > MISSING_MS) this.drop(id);
    }
  }
}

/** Motes that hang in space round whatever the camera follows, so that flying can be seen even where there is nothing else. */
function buildDust(): FieldScene['dust'] {
  const count = 420;
  const at = new Float32Array(count * 3).map(() => Math.random());
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(at, 3));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uHome: { value: new THREE.Vector3() }, uPxScale: { value: 1 }, uAlpha: { value: 0 } },
    vertexShader: /* glsl */ `
      uniform vec3 uHome;
      uniform float uPxScale;
      varying float vAlpha;
      const vec3 BOX = vec3(120.0, 26.0, 120.0);
      void main() {
        // Each mote keeps its place in space; those that fall behind come round again ahead.
        vec3 off = mod(position * BOX - uHome, BOX) - BOX * 0.5;
        vec4 mv = modelViewMatrix * vec4(off + uHome, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp((0.05 + 0.07 * fract(position.x * 97.0)) * uPxScale / -mv.z, 1.0, 5.0);
        vAlpha = 1.0 - smoothstep(0.32, 0.5, length(off.xz) / BOX.x);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uAlpha;
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord * 2.0 - 1.0);
        gl_FragColor = vec4(vec3(0.7, 0.8, 1.0), uAlpha * vAlpha * (1.0 - smoothstep(0.4, 1.0, d)));
      }
    `,
  });
  const dust = new THREE.Points(geometry, material);
  dust.frustumCulled = false;
  return dust;
}
