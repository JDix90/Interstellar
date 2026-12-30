import * as THREE from 'three';
import { ORBIT, isLaden, BATTERY, type Build, WATCH_WINDOW_MS, journeyProgress, detourShare, gridToWorld, signalAhead, signalAt, type Signal, paced, relicKind, type GalaxyData, type Journey, type Ship } from '@galaxy/shared';
import type { RouteHop } from './overlays.ts';
import { formatCountdown } from './format.ts';
import type { Box } from './camera.ts';
import { drawFreighter, RAIDER_COLOR, RELIC_COLOR, HEART_COLOR, SIGNAL_COLOR, drawSignal, drawBox, drawRelic, drawShip, drawSite, STANCE_COLOR } from './glyphs.ts';
import { TIDE_COLOR } from './events.ts';
import { signalName } from './signals.ts';
import type { GameStore } from './store.ts';

const FONT_FAMILY = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
const PICK_RADIUS = 13;

/** A point part-way along a line of points, with `t` from 0 to 1. */
function along(points: readonly THREE.Vector3[], t: number, out: THREE.Vector3): THREE.Vector3 {
  const f = THREE.MathUtils.clamp(t, 0, 1) * (points.length - 1);
  const i = Math.min(Math.floor(f), points.length - 2);
  return out.lerpVectors(points[i]!, points[i + 1]!, f - i);
}

/**
 * Draws the game on the 2D canvas over the galaxy map: who holds which
 * system, its defences, claims in progress, and every ship. Nothing here is sent by the
 * server frame by frame; each ship's place is worked out from its journey and
 * the shared clock.
 */
export class ShipLayer {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly indexById: Map<string, number>;
  private readonly positions: readonly THREE.Vector3[];
  private readonly hopPoints: (hop: RouteHop) => THREE.Vector3[];
  private readonly world = new THREE.Vector3();
  private readonly ahead = new THREE.Vector3();
  private readonly v = new THREE.Vector3();
  /** Pairs of system indexes joined by this player's supply: each system and the one its supply comes from. */
  supplyLinks: readonly (readonly [number, number])[] = [];
  /** False with reduced motion: nothing flows or turns. */
  animate = true;
  /** Where this player's ships were last drawn, for picking. */
  private drawn: { id: string; x: number; y: number }[] = [];

  constructor(
    canvas: HTMLCanvasElement,
    data: GalaxyData,
    positions: readonly THREE.Vector3[],
    hopPoints: (hop: RouteHop) => THREE.Vector3[],
  ) {
    this.ctx = canvas.getContext('2d')!;
    this.indexById = new Map(data.systems.map((s, i) => [s.id, i]));
    this.positions = positions;
    this.hopPoints = hopPoints;
  }

  /** Where a ship is on the map right now (a fresh vector), or null if the map cannot place it. */
  worldPosition(ship: Pick<Ship, 'at' | 'journey'>, now: number): THREE.Vector3 | null {
    return this.locate(ship, now) ? this.world.clone() : null;
  }

  /** Id of this player's ship under a canvas position, or null. Uses the last drawn frame. A finger needs a wider `radius` than a mouse. */
  pick(x: number, y: number, radius = PICK_RADIUS): string | null {
    let best: string | null = null;
    let bestDistance = radius;
    for (const ship of this.drawn) {
      const d = Math.hypot(ship.x - x, ship.y - y);
      if (d < bestDistance) {
        bestDistance = d;
        best = ship.id;
      }
    }
    return best;
  }

  /** Where freighters were last drawn. */
  private carriers: { id: string; x: number; y: number }[] = [];
  /** The freighter whose card is open. */
  freighter: string | null = null;

  /** Id of the freighter under a canvas position, or null. */
  pickFreighter(x: number, y: number, radius = PICK_RADIUS): string | null {
    const near = this.carriers.map(({ id, x: fx, y: fy }) => ({ id, d: Math.hypot(fx - x, fy - y) })).sort((a, b) => a.d - b.d)[0];
    return near && near.d < radius ? near.id : null;
  }

  /** Where signals were last drawn, and the one whose card is open. */
  private lights: { id: string; x: number; y: number }[] = [];
  signal: string | null = null;

  /** Id of the signal under a canvas position, or null. */
  pickSignal(x: number, y: number, radius = 16): string | null {
    const near = this.lights.map(({ id, x: sx, y: sy }) => ({ id, d: Math.hypot(sx - x, sy - y) })).sort((a, b) => a.d - b.d)[0];
    return near && near.d < radius ? near.id : null;
  }

  /** Where a place between the lanes is on the map, level with the system it is reached from. */
  spot({ gx, gy }: Pick<Signal, 'gx' | 'gy'>, base: string, out: THREE.Vector3): THREE.Vector3 | null {
    const index = this.indexById.get(base);
    if (index === undefined) return null;
    const { x, z } = gridToWorld(gx, gy);
    return out.set(x, this.positions[index]!.y, z);
  }

  /** A box being dragged out on the map to choose ships with. */
  box: Box | null = null;

  /** This player's ships inside a box, as last drawn. */
  within({ x0, y0, x1, y1 }: Box, store: GameStore): string[] {
    return this.drawn.filter(({ id, x, y }) => x >= x0 && x <= x1 && y >= y0 && y <= y1 && store.ships.get(id)?.owner === store.you).map(({ id }) => id);
  }

  /** Draws everything. Call after the labels, with the canvas already sized. */
  /** `convoy` is every ship the next order would go to, `selected` included. */
  draw(camera: THREE.Camera, store: GameStore, selected: string | null, convoy: ReadonlySet<string>, width: number, height: number, dpr: number): void {
    this.drawn = [];
    this.carriers = [];
    this.lights = [];
    if (store.link !== 'online') return;
    const { ctx } = this;
    const now = store.now();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';

    // This player's supply: a faint line from each supplied system to the one that feeds it.
    if (this.supplyLinks.length) {
      ctx.beginPath();
      for (const [a, b] of this.supplyLinks) {
        const from = this.project(this.positions[a]!, camera, width, height, 4000);
        const to = from && this.project(this.positions[b]!, camera, width, height, 4000);
        if (!from || !to) continue;
        // Drawn from the feeder outwards, so the dashes flow away from the capital.
        ctx.moveTo(to.x, to.y);
        ctx.lineTo(from.x, from.y);
      }
      ctx.lineWidth = 1.25;
      ctx.strokeStyle = store.me?.color ?? '#ffffff';
      ctx.globalAlpha = 0.5;
      ctx.setLineDash([5, 4]);
      ctx.lineDashOffset = this.animate ? -((performance.now() / 90) % 9) : 0;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.lineDashOffset = 0;
      ctx.globalAlpha = 1;
    }

    // Held systems wear a ring in their holder's colour: broken if the system
    // is cut off from its capital, and faint as well once it has gone dark.
    for (const [system, holder] of store.holdings) {
      const index = this.indexById.get(system);
      const owner = store.players.get(holder);
      const color = owner?.color;
      const p = index === undefined || !color ? null : this.project(this.positions[index]!, camera, width, height);
      if (!p) continue;
      const supply = store.supplyOf(system);
      ctx.globalAlpha = supply === 'dark' ? 0.45 : 1;
      ctx.setLineDash(supply === 'supplied' ? [] : [3.5, 3.5]);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 7, 0, Math.PI * 2);
      ctx.lineWidth = holder === store.you ? 2.5 : 1.75;
      ctx.strokeStyle = color!;
      ctx.stroke();
      ctx.setLineDash([]);
      // A capital has a second ring.
      if (owner!.capital === system) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 10.5, 0, Math.PI * 2);
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      // Stations: a small square for each, on an arc above it.
      const stations = store.worksAt(system).filter((work) => work.body === ORBIT && work.level > 0);
      stations.forEach((work, i) => {
        const angle = -Math.PI / 2 + (i - (stations.length - 1) / 2) * 0.42;
        const reach = owner!.capital === system ? 16.5 : 13.5;
        const [x, y] = [p.x + Math.cos(angle) * reach, p.y + Math.sin(angle) * reach];
        ctx.lineWidth = 1.2;
        if (work.hurt) ctx.strokeRect(x - 2, y - 2, 4, 4);
        else {
          ctx.fillStyle = color!;
          ctx.fillRect(x - 2.2, y - 2.2, 4.4, 4.4);
        }
      });
      // One pip under the ring for each defence level.
      const levels = store.defences.get(system) ?? 0;
      const hulls = store.batteryHulls.get(system);
      ctx.fillStyle = color!;
      for (let i = 0; i < levels; i++) {
        const angle = Math.PI / 2 + (i - (levels - 1) / 2) * 0.5;
        ctx.beginPath();
        const reach = owner!.capital === system ? 15.5 : 12.5;
        ctx.arc(p.x + Math.cos(angle) * reach, p.y + Math.sin(angle) * reach, 2.1, 0, Math.PI * 2);
        // A damaged one is hollow.
        if ((hulls?.[i] ?? BATTERY.hull) >= BATTERY.hull) ctx.fill();
        else ctx.stroke();
      }
      // A governor of this player's who wants something waves for it.
      const asking = [...store.governors.values()].find((governor) => governor.at === system && governor.owner === store.you && (governor.dilemma || governor.leavesAt !== null));
      if (asking) {
        const [ax, ay] = [p.x + 15, p.y - 15];
        ctx.fillStyle = asking.leavesAt === null ? '#ffcf70' : '#ff5d5d';
        ctx.beginPath();
        ctx.arc(ax, ay, 7.5, 0, Math.PI * 2);
        ctx.moveTo(ax - 7, ay + 2);
        ctx.lineTo(ax - 8, ay + 9);
        ctx.lineTo(ax, ay + 7);
        ctx.fill();
        ctx.fillStyle = '#05070d';
        ctx.font = `700 11px ${FONT_FAMILY}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(asking.leavesAt === null ? '?' : '!', ax, ay + 0.5);
      }
    }
    ctx.globalAlpha = 1;

    // Peoples who are allies: a dashed green ring, clear of the star's glow, with a warden's diamond above it.
    ctx.strokeStyle = STANCE_COLOR.ally;
    ctx.fillStyle = STANCE_COLOR.ally;
    ctx.lineWidth = 1.75;
    for (const system of store.alliedPeoples) {
      const index = this.indexById.get(system);
      const p = index === undefined ? null : this.project(this.positions[index]!, camera, width, height);
      if (!p) continue;
      ctx.setLineDash([3.5, 3]);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 11, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - 21);
      ctx.lineTo(p.x + 4, p.y - 17);
      ctx.lineTo(p.x, p.y - 13);
      ctx.lineTo(p.x - 4, p.y - 17);
      ctx.closePath();
      ctx.fill();
    }

    // Wild systems: a broken blue ring, with the sign of a wreck above it while that is there to recover.
    for (const { system, taken, worth, survivors } of store.wild.values()) {
      const index = this.indexById.get(system);
      const p = index === undefined ? null : this.project(this.positions[index]!, camera, width, height);
      if (!p) continue;
      if (!taken) {
        ctx.strokeStyle = TIDE_COLOR;
        ctx.lineWidth = 1.75;
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, 11, (i * Math.PI * 2) / 3 + 0.3, ((i + 1) * Math.PI * 2) / 3 - 0.3);
          ctx.stroke();
        }
      }
      if (worth > 0) drawSite(ctx, 'wreck', p.x - (survivors ? 9 : 0), p.y - 21, 7, false);
      if (survivors) drawSite(ctx, 'survivors', p.x + (worth > 0 ? 9 : 0), p.y - 21, 7, false);
    }

    // Systems raiders hold: a broken ring in their colour, in two pieces.
    ctx.strokeStyle = RAIDER_COLOR;
    ctx.lineWidth = 1.75;
    for (const system of store.raiderHeld) {
      const index = this.indexById.get(system);
      const p = index === undefined ? null : this.project(this.positions[index]!, camera, width, height);
      if (!p) continue;
      for (const from of [0.35, Math.PI + 0.35]) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, store.isWild(system) ? 15 : 11, from, from + Math.PI - 0.7);
        ctx.stroke();
      }
    }

    // Pirates' dens: this player's own, and those they have found, in the colour of whose each is.
    for (const { system, owner } of [...(store.piracy.mine?.den ? [{ system: store.piracy.mine.den, owner: store.you! }] : []), ...store.piracy.known]) {
      const index = this.indexById.get(system);
      const p = index === undefined ? null : this.project(this.positions[index]!, camera, width, height);
      const player = store.players.get(owner);
      if (!p || !player) continue;
      ctx.strokeStyle = player.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 13, 0, Math.PI * 2);
      ctx.stroke();
      drawSite(ctx, 'den', p.x, p.y - 24, 8, false);
      ctx.font = `600 11px ${FONT_FAMILY}`;
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(4, 6, 12, 0.85)';
      const name = owner === store.you ? 'Your den' : `${player.name}'s den`;
      ctx.strokeText(name, p.x, p.y - 40);
      ctx.fillStyle = player.color;
      ctx.fillText(name, p.x, p.y - 40);
    }

    // Where the Heart lies, in a season after one that gave it a master.
    const heartIndex = this.indexById.get(store.season?.home ?? '');
    const lies = heartIndex === undefined ? null : this.project(this.positions[heartIndex]!, camera, width, height);
    if (lies) {
      drawSite(ctx, 'heart', lies.x, lies.y - 27, 9, false);
      ctx.textAlign = 'center';
      ctx.font = `600 11px ${FONT_FAMILY}`;
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(4, 6, 12, 0.85)';
      ctx.strokeText('The Heart', lies.x, lies.y - 45);
      ctx.fillStyle = HEART_COLOR;
      ctx.fillText('The Heart', lies.x, lies.y - 45);
    }

    // Relics at rest: a gold sign up and to the right of their system, named.
    for (const relic of store.relics.values()) {
      const index = relic.carrier === null ? this.indexById.get(relic.at) : undefined;
      const p = index === undefined ? null : this.project(this.positions[index]!, camera, width, height);
      if (!p) continue;
      ctx.beginPath();
      ctx.moveTo(p.x + 5, p.y - 5);
      ctx.lineTo(p.x + 11, p.y - 11);
      ctx.lineWidth = 1;
      ctx.strokeStyle = RELIC_COLOR;
      ctx.stroke();
      drawRelic(ctx, relic.id, p.x + 17, p.y - 17, 8.5);
      ctx.textAlign = 'left';
      ctx.font = `600 11px ${FONT_FAMILY}`;
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(4, 6, 12, 0.85)';
      const name = relicKind(relic.id).name;
      ctx.strokeText(name, p.x + 30, p.y - 18);
      ctx.fillStyle = RELIC_COLOR;
      ctx.fillText(name, p.x + 30, p.y - 18);
      ctx.textAlign = 'center';
    }

    // The courses of this player's ships, the selected one brightest.
    const myColor = store.me?.color ?? '#ffffff';
    const drawnCourses = new Set<string>();
    for (const ship of [...store.myShips].sort((a, b) => Number(convoy.has(b.id)) - Number(convoy.has(a.id)))) {
      // A convoy has one course between it.
      const key = ship.journey?.convoy ?? ship.id;
      if (drawnCourses.has(key)) continue;
      drawnCourses.add(key);
      if (ship.journey) this.drawCourse(camera, ship.journey, now, myColor, convoy.has(ship.id) ? 0.9 : 0.35, width, height);
    }

    // Ships being built, below the system they are being built at.
    const yards = new Map<string, number>();
    for (const build of store.builds.values()) {
      if (store.buildState(build).queued) continue;
      const index = this.indexById.get(build.at);
      const p = index === undefined ? null : this.project(this.positions[index]!, camera, width, height);
      if (!p) continue;
      const slot = yards.get(build.at) ?? 0;
      yards.set(build.at, slot + 1);
      this.drawBuild(build, p.x - 17 - slot * 20, p.y + 14, 6, store, now);
    }

    this.drawSignals(camera, store, now, width, height);
    this.drawFreighters(camera, store, now, width, height);
    this.drawRiggers(camera, store, now, width, height);

    /** Ships already drawn at each system, so docked ships fan out instead of stacking. */
    const docked = new Map<string, number>();
    /** Ships already drawn of each convoy, which flies in formation behind the first. */
    const flying = new Map<string, number>();
    /** Owners already named at each system, so a fleet docked together is named once. */
    const named = new Set<string>();
    // Draw this player's ships last, the selected one last of all, so they are never hidden.
    const rank = (ship: Ship) => (ship.id === selected ? 2 : ship.owner === store.you ? 1 : 0);
    const ships = [...store.ships.values()].sort((a, b) => rank(a) - rank(b));
    for (const ship of ships) {
      const owner = store.players.get(ship.owner);
      if (!owner || !this.locate(ship, now)) continue;
      const here = this.project(this.world, camera, width, height);
      if (!here) continue;
      let { x, y } = here;
      let angle = -Math.PI / 2;
      const out = signalAt(ship.journey, now);
      if (out !== null) {
        // At a signal they lie beside it, as they do at a system.
        const slot = docked.get(out) ?? 0;
        docked.set(out, slot + 1);
        x -= 17 + slot * 13;
        y -= 12;
      } else if (ship.journey) {
        const next = this.project(this.ahead, camera, width, height);
        if (next && Math.hypot(next.x - x, next.y - y) > 0.01) angle = Math.atan2(next.y - y, next.x - x);
        // Escorts fly behind and beside what they guard.
        const n = (ship.journey.convoy === undefined ? 0 : (flying.get(ship.journey.convoy) ?? 0)) + Number(ship.order.kind === 'escort');
        if (ship.journey.convoy !== undefined) flying.set(ship.journey.convoy, (flying.get(ship.journey.convoy) ?? 0) + 1);
        const row = Math.ceil(n / 2);
        const side = n % 2 === 0 ? row : -row;
        x += -Math.cos(angle) * row * 10 - Math.sin(angle) * side * 9;
        y += -Math.sin(angle) * row * 10 + Math.cos(angle) * side * 9;
      } else {
        if (ship.claim) {
          const done = THREE.MathUtils.clamp((now - ship.claim.startedAt) / (ship.claim.doneAt - ship.claim.startedAt), 0, 1);
          const holder = store.holdings.get(ship.at);
          if (holder !== undefined && store.supplyOf(ship.at) !== 'dark') this.drawSiege(x, y, ship, holder, done, owner.color, store, now);
          else {
            // A claim fills in clockwise around the system as it nears completion.
            ctx.beginPath();
            ctx.arc(x, y, 16.5, -Math.PI / 2, -Math.PI / 2 + done * Math.PI * 2);
            ctx.lineWidth = 2.5;
            ctx.strokeStyle = owner.color;
            ctx.stroke();
          }
        }
        const slot = docked.get(ship.at) ?? 0;
        docked.set(ship.at, slot + 1);
        x -= 14 + slot * 13;
        y -= 12;
      }

      const own = ship.owner === store.you;
      const chosen = ship.id === selected;
      const along = !chosen && convoy.has(ship.id);
      const size = chosen ? 8.5 : own ? 7.5 : 6.5;
      ctx.globalAlpha = owner.online ? 1 : 0.4;
      if (chosen || along) {
        ctx.beginPath();
        ctx.arc(x, y, size + (chosen ? 5 : 3), 0, Math.PI * 2);
        ctx.lineWidth = chosen ? 1.25 : 1;
        ctx.strokeStyle = chosen ? 'rgba(255, 255, 255, 0.85)' : 'rgba(255, 255, 255, 0.45)';
        ctx.stroke();
      }
      drawShip(ctx, x, y, angle, size, owner.color, own, ship.fit);
      // A relic aboard rides just above the ship.
      const cargo = store.cargoOf(ship.id);
      if (cargo) drawRelic(ctx, cargo.id, x + size + 3, y - size - 3, 6);
      ctx.globalAlpha = owner.online ? 1 : 0.4;
      if (own) this.drawn.push({ id: ship.id, x, y });

      const nameKey = ship.journey ? (ship.journey.convoy ?? ship.id) : `${ship.owner}|${ship.at}`;
      if (owner.online && !own && !named.has(nameKey)) {
        named.add(nameKey);
        ctx.font = `500 11px ${FONT_FAMILY}`;
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(4, 6, 12, 0.85)';
        ctx.strokeText(owner.name, x, y - size - 9);
        ctx.fillStyle = owner.color;
        ctx.fillText(owner.name, x, y - size - 9);
      }
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
    if (this.box) drawBox(ctx, this.box);
  }

  /**
   * Draws what the game has put at one system over its close-up: who holds it
   * as a ring round the main world, the ships docked there circling that
   * world, and a claim or siege in progress. `world` is
   * where the main world is on the canvas and how big it looks; `time` is in seconds.
   */
  drawCloseUp(store: GameStore, system: string, world: { x: number; y: number; r: number }, time: number, dpr: number): void {
    if (store.link !== 'online') return;
    const { ctx } = this;
    const now = store.now();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    const { x, y } = world;
    const reach = Math.max(world.r + 12, 22);

    const holder = store.players.get(store.holdings.get(system) ?? '');
    if (holder) {
      const supply = store.supplyOf(system);
      ctx.globalAlpha = supply === 'dark' ? 0.45 : 1;
      ctx.setLineDash(supply === 'supplied' ? [] : [4, 4]);
      ctx.strokeStyle = holder.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, reach, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      if (holder.capital === system) {
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.arc(x, y, reach + 4.5, 0, Math.PI * 2);
        ctx.stroke();
      }
      const levels = store.defences.get(system) ?? 0;
      ctx.fillStyle = holder.color;
      for (let i = 0; i < levels; i++) {
        const angle = Math.PI / 2 + (i - (levels - 1) / 2) * 0.3;
        ctx.beginPath();
        ctx.arc(x + Math.cos(angle) * (reach + 11), y + Math.sin(angle) * (reach + 11), 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // While this player is flying here, the field shows where every ship really is.
    const inField = store.field?.system === system;
    const docked = [...store.ships.values()].filter((ship) => !ship.journey && ship.at === system).sort((a, b) => a.id.localeCompare(b.id));
    const turn = this.animate ? time * 0.35 : 0;
    const orbit = reach + 20;
    const named = new Set<string>();
    docked.forEach((ship, i) => {
      const owner = store.players.get(ship.owner);
      if (!owner) return;
      const angle = turn + (i / Math.max(docked.length, 1)) * Math.PI * 2;
      // A flattened circle, to sit with the tilted orbits behind it.
      const sx = x + Math.cos(angle) * orbit;
      const sy = y + Math.sin(angle) * orbit * 0.5;
      if (ship.claim) {
        const done = THREE.MathUtils.clamp((now - ship.claim.startedAt) / (ship.claim.doneAt - ship.claim.startedAt), 0, 1);
        if (holder && store.supplyOf(system) !== 'dark') this.drawSiege(x, y + reach * 0.1, ship, holder.id, done, owner.color, store, now, reach + 46);
        else {
          ctx.beginPath();
          ctx.arc(x, y, reach + 7, -Math.PI / 2, -Math.PI / 2 + done * Math.PI * 2);
          ctx.lineWidth = 3;
          ctx.strokeStyle = owner.color;
          ctx.stroke();
        }
      }
      if (inField) return;
      const own = ship.owner === store.you;
      // Heading along the orbit.
      drawShip(ctx, sx, sy, Math.atan2(Math.cos(angle) * 0.5, -Math.sin(angle)), own ? 10 : 9, owner.color, own, ship.fit);
      const cargo = store.cargoOf(ship.id);
      if (cargo) drawRelic(ctx, cargo.id, sx + 14, sy - 12, 7);
      if (named.has(ship.owner)) return;
      named.add(ship.owner);
      ctx.font = `500 11px ${FONT_FAMILY}`;
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(4, 6, 12, 0.85)';
      const name = own ? 'You' : owner.name;
      ctx.strokeText(name, sx, sy + 17);
      ctx.fillStyle = owner.color;
      ctx.fillText(name, sx, sy + 17);
    });

    [...store.builds.values()].filter((build) => build.at === system && !store.buildState(build).queued).forEach((build, i) => this.drawBuild(build, x - reach - 26 - i * 34, y + reach * 0.7, 10, store, now));
    ctx.textAlign = 'left';
  }

  /** A ship being built: a faint ship inside a ring that fills in clockwise until it is done. */
  private drawBuild(build: Build, x: number, y: number, size: number, store: GameStore, now: number): void {
    const owner = store.players.get(build.owner);
    if (!owner) return;
    const { ctx } = this;
    const done = THREE.MathUtils.clamp((now - build.startedAt) / (build.doneAt - build.startedAt), 0, 1);
    ctx.globalAlpha = 0.45;
    drawShip(ctx, x, y, -Math.PI / 2, size, owner.color, false, build.fit);
    ctx.lineWidth = 1.75;
    ctx.strokeStyle = owner.color;
    ctx.globalAlpha = 0.25;
    ctx.beginPath();
    ctx.arc(x, y, size + 3.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(x, y, size + 3.5, -Math.PI / 2, -Math.PI / 2 + done * Math.PI * 2);
    ctx.stroke();
  }

  /**
   * A siege: a ring in the besieger's colour that tightens on the system as
   * its time runs out. It is dashed and turning until the holder's watch
   * opens, then solid: the last chance to break it. Those it concerns see the
   * time left.
   */
  private drawSiege(x: number, y: number, ship: Ship, holder: string, done: number, color: string, store: GameStore, now: number, widest = 30): void {
    const { ctx } = this;
    const watchOpen = ship.claim!.doneAt - now <= paced(WATCH_WINDOW_MS, store.pace);
    const radius = widest - done * 11;
    const turn = this.animate ? performance.now() / 1400 : 0;
    ctx.strokeStyle = color;
    ctx.lineWidth = watchOpen ? 2.5 : 2;
    ctx.setLineDash(watchOpen ? [] : [7, 5]);
    ctx.beginPath();
    ctx.arc(x, y, radius, turn, turn + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    // Four ticks pointing inwards, like a closing grip.
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const angle = turn + (i * Math.PI) / 2;
      ctx.moveTo(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
      ctx.lineTo(x + Math.cos(angle) * (radius - 5), y + Math.sin(angle) * (radius - 5));
    }
    ctx.stroke();
    const me = store.me;
    const involved = me !== null && (ship.owner === me.id || holder === me.id || me.allies.includes(holder) || me.allies.includes(ship.owner));
    if (!involved) return;
    const text = `${watchOpen ? 'Watch open' : 'Siege'} · ${formatCountdown(ship.claim!.doneAt - now)}`;
    ctx.font = `600 11px ${FONT_FAMILY}`;
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(4, 6, 12, 0.85)';
    ctx.strokeText(text, x, y + radius + 11);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y + radius + 11);
  }

  /** Every signal, with what it is if this player knows, and the time it has left. */
  private drawSignals(camera: THREE.Camera, store: GameStore, now: number, width: number, height: number): void {
    const { ctx } = this;
    for (const signal of store.signals.values()) {
      const at = this.spot(signal, signal.base, this.v);
      const p = at && this.project(at, camera, width, height);
      if (!p) continue;
      const left = Math.max(0, signal.until - now);
      const heart = store.readings.get(signal.id) === 'heart';
      const color = heart ? HEART_COLOR : SIGNAL_COLOR;
      if (heart) drawSite(ctx, 'heart', p.x, p.y, 17, false);
      drawSignal(ctx, p.x, p.y, left / Math.max(1, signal.until - signal.startedAt), this.animate ? performance.now() / 1000 : 0.3, signal.id === this.signal, color);
      // From far off there is only room for the time.
      const near = signal.id === this.signal || heart || camera.position.distanceTo(at) < 130;
      const text = near ? `${signalName(store, signal)} · ${formatCountdown(left)}` : formatCountdown(left);
      ctx.font = `600 11px ${FONT_FAMILY}`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(4, 6, 12, 0.85)';
      ctx.strokeText(text, p.x, p.y + 23);
      ctx.fillStyle = color;
      ctx.fillText(text, p.x, p.y + 23);
      this.lights.push({ id: signal.id, ...p });
    }
  }

  /**
   * Every freighter but those loading at home, where the system's own card
   * tells of them. One that raiders have stopped is ringed until they are done,
   * with the time left for its owner to see.
   */
  private drawFreighters(camera: THREE.Camera, store: GameStore, now: number, width: number, height: number): void {
    const { ctx } = this;
    const lying = new Map<string, number>();
    for (const freighter of [...store.freighters.values()].sort((a, b) => Number(a.owner === store.you) - Number(b.owner === store.you) || a.id.localeCompare(b.id))) {
      const { id, at, home, journey, raid } = freighter;
      const chosen = id === this.freighter;
      if (!journey && at === home && !raid && !chosen) continue;
      const owner = store.players.get(freighter.owner);
      const here = owner && this.locate(freighter, now) ? this.project(this.world, camera, width, height) : null;
      if (!owner || !here) continue;
      const own = freighter.owner === store.you;
      const size = own || chosen ? 6.5 : 5;
      let { x, y } = here;
      let angle = 0;
      if (journey) {
        const next = this.project(this.ahead, camera, width, height);
        if (next && Math.hypot(next.x - x, next.y - y) > 0.01) angle = Math.atan2(next.y - y, next.x - x);
      } else {
        const slot = lying.get(at) ?? 0;
        lying.set(at, slot + 1);
        x += 19 + slot * 17;
        y += 11;
      }
      if (raid) {
        const left = THREE.MathUtils.clamp((freighter.until - now) / (freighter.until - freighter.since), 0, 1);
        ctx.strokeStyle = RAIDER_COLOR;
        ctx.lineWidth = 2;
        ctx.globalAlpha = 0.3;
        ctx.beginPath();
        ctx.arc(x, y, size + 7, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.beginPath();
        ctx.arc(x, y, size + 7, -Math.PI / 2, -Math.PI / 2 + left * Math.PI * 2);
        ctx.stroke();
        if (own) {
          const text = `Raiders · ${formatCountdown(freighter.until - now)}`;
          ctx.font = `600 11px ${FONT_FAMILY}`;
          ctx.textAlign = 'left';
          ctx.lineWidth = 3;
          ctx.strokeStyle = 'rgba(4, 6, 12, 0.85)';
          ctx.strokeText(text, x + size + 12, y);
          ctx.fillStyle = RAIDER_COLOR;
          ctx.fillText(text, x + size + 12, y);
          ctx.textAlign = 'center';
        }
      } else if (chosen) {
        ctx.beginPath();
        ctx.arc(x, y, size + 6, 0, Math.PI * 2);
        ctx.lineWidth = 1.25;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.stroke();
      }
      drawFreighter(ctx, x, y, angle, size, owner.color, own, isLaden(freighter));
      this.carriers.push({ id, x, y });
    }
  }

  /** Riggers on their way somewhere. At a system its own card tells of them. */
  private drawRiggers(camera: THREE.Camera, store: GameStore, now: number, width: number, height: number): void {
    for (const rigger of store.riggers.values()) {
      const owner = store.players.get(rigger.owner);
      const at = rigger.journey && owner && this.locate(rigger, now) ? this.project(this.world, camera, width, height) : null;
      if (!owner || !at) continue;
      const { x, y } = at;
      const next = this.project(this.ahead, camera, width, height);
      const angle = next && Math.hypot(next.x - x, next.y - y) > 0.01 ? Math.atan2(next.y - y, next.x - x) : 0;
      const own = rigger.owner === store.you;
      drawShip(this.ctx, x, y, angle, own ? 7 : 5.5, owner.color, own, 'rigger');
    }
  }

  /** Sets this.world to the ship's position, and this.ahead to a point just in front of it. */
  private locate(ship: Pick<Ship, 'at' | 'journey'>, now: number): boolean {
    if (!ship.journey) {
      const index = this.indexById.get(ship.at);
      if (index === undefined) return false;
      this.world.copy(this.positions[index]!);
      return true;
    }
    const { hop, t } = journeyProgress(ship.journey, now);
    const { id, signal } = ship.journey.stops[hop + 1] ?? {};
    if (signal) {
      const index = this.indexById.get(id!);
      if (index === undefined || !this.spot(signal, id!, this.ahead)) return false;
      const base = this.positions[index]!;
      this.world.lerpVectors(base, this.ahead, detourShare(ship.journey, hop + 1, now));
      // It faces the way it is going: out, or back.
      if (now >= signal.arrives) this.ahead.copy(base);
      return true;
    }
    const points = this.hopLine(ship.journey, hop);
    if (!points) return false;
    along(points, t, this.world);
    along(points, t + 0.05, this.ahead);
    // At the very end of a hop there is nothing ahead; look back instead and mirror it.
    if (this.ahead.distanceToSquared(this.world) < 1e-8) {
      along(points, t - 0.05, this.ahead);
      this.ahead.subVectors(this.world, this.ahead).add(this.world);
    }
    return true;
  }

  private hopLine(journey: Journey, hop: number): THREE.Vector3[] | null {
    const from = this.indexById.get(journey.stops[hop]!.id);
    const to = this.indexById.get(journey.stops[hop + 1]!.id);
    if (from === undefined || to === undefined) return null;
    return this.hopPoints({ from, to, laneId: journey.stops[hop + 1]!.lane });
  }

  /** The rest of a journey: a dashed line and a ring on the destination. */
  private drawCourse(camera: THREE.Camera, journey: Journey, now: number, color: string, alpha: number, width: number, height: number): void {
    const { ctx } = this;
    const { hop, t, arrived } = journeyProgress(journey, now);
    if (arrived) return;
    ctx.beginPath();
    let pen = false;
    const lineTo = (point: THREE.Vector3) => {
      const p = this.project(point, camera, width, height, 4000);
      if (!p) {
        pen = false;
        return;
      }
      if (pen) ctx.lineTo(p.x, p.y);
      else ctx.moveTo(p.x, p.y);
      pen = true;
    };
    const ahead = signalAhead(journey, now);
    for (let i = hop; i + 1 < journey.stops.length; i++) {
      const { id, signal } = journey.stops[i + 1]!;
      if (signal) {
        const base = this.positions[this.indexById.get(id)!];
        if (!base || !this.spot(signal, id, this.ahead)) continue;
        lineTo(this.v.lerpVectors(base, this.ahead, detourShare(journey, i + 1, now)).clone());
        lineTo(now < signal.arrives ? this.ahead.clone() : base);
        continue;
      }
      const points = this.hopLine(journey, i);
      if (!points) continue;
      if (i === hop) {
        lineTo(along(points, t, this.v));
        const first = Math.floor(t * (points.length - 1)) + 1;
        for (let k = first; k < points.length; k++) lineTo(points[k]!);
      } else {
        for (const point of points) lineTo(point);
      }
    }
    ctx.setLineDash([6, 5]);
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = color;
    ctx.globalAlpha = alpha;
    ctx.stroke();
    ctx.setLineDash([]);

    const end = this.indexById.get(journey.stops[journey.stops.length - 1]!.id);
    const target = end === undefined || ahead ? null : this.project(this.positions[end]!, camera, width, height);
    if (target) {
      ctx.beginPath();
      ctx.arc(target.x, target.y, 11, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  /** Canvas coordinates of a world point, or null if it is behind the camera or far off screen. */
  private project(point: THREE.Vector3, camera: THREE.Camera, width: number, height: number, margin = 40): { x: number; y: number } | null {
    this.v.copy(point).project(camera);
    if (this.v.z <= -1 || this.v.z >= 1) return null;
    const x = (this.v.x * 0.5 + 0.5) * width;
    const y = (-this.v.y * 0.5 + 0.5) * height;
    return x > -margin && x < width + margin && y > -margin && y < height + margin ? { x, y } : null;
  }
}
