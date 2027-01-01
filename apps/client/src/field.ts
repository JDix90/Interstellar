import { 
  type BattleWreck,
  inWords,
  endsOf,
  wreckLeft,
  isSignal,
  isRebel,
  isRisen,
  RISEN_GUNS,
  BATTERY,
  BREAKER,
  RAIDERS,
  DEN,
  FIELD_RADIUS,
  SHELL_MS,
  SHELL_RADIUS,
  HAVEN_RADIUS,
  FITS,
  HEART_REACH,
  SITE_INFO,
  SPACING,
  WARDENS,
  breakerMuster,
  MAX_GUARDS,
  WORK_INFO,
  isDepot,
  GREAT_ID,
  GREAT_INFO,
  type GreatWork,
  PARTS,
  RING_ID,
  isFinished,
  isGreat,
  isFortress,
  FORTRESS,
  type WorkKind,
  readDepot,
  isBattery,
  isGuard,
  isFreighter,
  isRigger,
  isPost,
  isBreaker,
  isPatrol,
  comingTo,
  wardenPosts,
  type FieldUnit,
  type Fit,
  type Point,
  type Site,
  type SiteKind,
  type Talk,
  type WardenKind,
} from '@galaxy/shared';
import { denToTake } from './pirates.ts';
import { HEART_COLOR, PATROL_COLOR, RAIDER_COLOR, REBEL_COLOR, SITE_COLOR, STANCE_COLOR, drawBox } from './glyphs.ts';
import type { Box } from './camera.ts';
import { formatAgo, formatCountdown } from './format.ts';
import { TIDE_COLOR } from './events.ts';
import { RUIN_ID, YARD_ID, RELIC_ID, type FieldScene, type RelicMark } from './fieldScene.ts';
import type { Name } from './ambience.ts';
import type { GameStore } from './store.ts';

const FONT_FAMILY = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
/** Frames arrive ten times a second; drawing this far behind the newest lets movement be smoothed between two of them. */
export const RENDER_DELAY_MS = 110;
/** The T key goes round enemies no further off than this. */
const NEAR_ENEMY = 70;
/** How small depots and stations look, in pixels, when they are too close together to name. */
/** Raiders drawn smaller than this, in pixels, go without the dots that say how good they are. */
const SMALL_PX = 9;
const CROWDED_PX = 21;
const DANGER = '#ff6a4d';
const HIDDEN_COLOR = '#9fe8c8';
/** Hidden ships this near to each other on the screen are said to be hidden once. */
const TOGETHER_PX = 120;
/** How near ships have to be for what a battle left to say what it was, and how many of those who fought there it names. */
const TELL_RANGE = 55;
const MOST_NAMED = 4;
const capital = (text: string): string => text.replace(/^./, (c) => c.toUpperCase());
/** Who was in a battle, in words. */
const whoFought = (who: readonly string[]): string => `${inWords(who.length > MOST_NAMED ? [...who.slice(0, MOST_NAMED - 1), 'others'] : who)} fought`;
/** How long a name read out in the static can be seen, in seconds. */
const WHISPER_S = 5;
/** What is said of a structure there is no more to be had from, where it is not that it was stripped. */
const SPENT: Partial<Record<SiteKind, string>> = { den: 'destroyed', ark: 'awake', vault: 'open', post: 'heard', door: 'shut' };

/** Turns a point in the field into a place on the screen. `up` is how far above the plane it is, in map units. */
export type Project = (x: number, y: number, up?: number) => Point;

/** Where everything in a field is now: part-way between the last two frames. */
export function unitsNow(field: NonNullable<GameStore['field']>): FieldUnit[] {
  const span = Math.max(1, field.at - field.prevAt);
  const k = Math.min(1, Math.max(0, (Date.now() - RENDER_DELAY_MS - field.prevAt) / span));
  return [...field.units.values()].map((unit) => {
    const before = field.prev.get(unit.id) ?? unit;
    return { ...unit, x: before.x + (unit.x - before.x) * k, y: before.y + (unit.y - before.y) * k, heading: before.heading + Math.atan2(Math.sin(unit.heading - before.heading), Math.cos(unit.heading - before.heading)) * k };
  });
}

/**
 * Draws what there is to read over the space round a system's main world while
 * this player is there: the edges of the haven and the outskirts, the ground
 * that wardens guard, how far batteries reach, names, hulls, and where this
 * player's ships were last sent. The things themselves are solid: see fieldScene.ts.
 */
export class FieldLayer {
  private readonly ctx: CanvasRenderingContext2D;
  /** Where this player last sent their group, and when, with the place of each ship round it. */
  goal: (Point & { at: number; places: Point[] }) | null = null;
  /** A name read out from a structure, and when, by the page's own clock. */
  whisper: (Name & { at: number }) | null = null;
  /** A box being drawn on the screen to choose ships with. */
  box: Box | null = null;
  /** This player's ships that orders go to. Drawn with corner marks when they are not all of them. */
  chosen: ReadonlySet<string> = new Set();
  /** Where this player's ships were last drawn, so they can be clicked on. */
  private placed: { id: string; x: number; y: number; r: number }[] = [];
  /** The same for what they can be sent after, with where each is in the field. */
  private prey: { id: string; x: number; y: number; r: number; at: Point }[] = [];
  /** Where this player's Riggers were last drawn, at work or not. */
  private rigs: { id: string; x: number; y: number; r: number }[] = [];
  /** The one of them that is picked. */
  rig: string | null = null;
  /** Where a capital's own shipyard and a relic were last drawn, by what each goes by in the scene. */
  private marks: { id: typeof YARD_ID | typeof RELIC_ID; x: number; y: number; r: number; /** How far down its name is. */ name: number }[] = [];
  /** Where friends' stations and depots were last drawn. */
  private built: { kind: WorkKind; body: number; x: number; y: number; r: number }[] = [];
  /** Where the ships that orders go to are in the field, on average. */
  private heart: Point | null = null;
  animate = true;

  constructor(canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
  }

  /** The ship of this player's under a point on the screen, or null. */
  pick(x: number, y: number): string | null {
    const near = this.placed.map((ship) => ({ id: ship.id, r: ship.r, d: Math.hypot(ship.x - x, ship.y - y) })).sort((a, b) => a.d - b.d)[0];
    return near && near.d <= Math.max(16, near.r) ? near.id : null;
  }

  /** The Rigger of this player's under a point on the screen, unless one of their ships is nearer to it, or null. */
  pickRig(x: number, y: number, reach = 16): string | null {
    const off = (at: { x: number; y: number }) => Math.hypot(at.x - x, at.y - y);
    const near = this.rigs.map((rig) => ({ id: rig.id, r: rig.r, d: off(rig) })).sort((a, b) => a.d - b.d)[0];
    return near && near.d <= Math.max(reach, near.r) && !this.placed.some((ship) => off(ship) < near.d) ? near.id : null;
  }

  /** A Rigger of this player's whose middle is inside a box on the screen, or null. */
  rigWithin({ x0, y0, x1, y1 }: Box): string | null {
    return this.rigs.find(({ x, y }) => x >= x0 && x <= x1 && y >= y0 && y <= y1)?.id ?? null;
  }

  /** This player's ships inside a box on the screen, or touching it. */
  within({ x0, y0, x1, y1 }: Box): string[] {
    return this.placed
      .filter(({ x, y, r }) => {
        // How far the box is from the middle of the ship, against how big the ship looks.
        const off = Math.hypot(x - Math.min(x1, Math.max(x0, x)), y - Math.min(y1, Math.max(y0, y)));
        return off <= Math.max(8, r * 0.6);
      })
      .map((ship) => ship.id);
  }

  /** The enemy under a point on the screen, or null. */
  pickEnemy(x: number, y: number, reach = 18): string | null {
    const near = this.prey.map((enemy) => ({ id: enemy.id, r: enemy.r, d: Math.hypot(enemy.x - x, enemy.y - y) })).sort((a, b) => a.d - b.d)[0];
    return near && near.d <= Math.max(reach, near.r) ? near.id : null;
  }

  /** What this player or a friend has built that is under a point on the screen, by its world and kind, or null. */
  pickBuilt(x: number, y: number): { body: number; kind: WorkKind } | null {
    return this.built.find((at) => Math.hypot(at.x - x, at.y - y) <= Math.max(14, at.r * 0.8)) ?? null;
  }

  /** The capital's shipyard or the relic under a point on the screen, or null. */
  pickMark(x: number, y: number): typeof YARD_ID | typeof RELIC_ID | null {
    // A relic fills so much of the view that a press on most of it is meant for the ships: only its name and the middle of it are the relic.
    return this.marks.find((at) => (at.id === RELIC_ID ? Math.hypot(at.x - x, at.y - y) <= Math.max(16, at.r * 0.22) || (Math.abs(x - at.x) < 50 && Math.abs(y - at.name) < 14) : Math.hypot(at.x - x, at.y - y) <= Math.max(16, at.r * 0.85)))?.id ?? null;
  }

  /** Names what stands here that is not in the field: a capital's shipyard, a relic, and Riggers with nothing to do. `hover` is the one being pointed at. */
  drawMarks(solid: FieldScene, names: Partial<Record<typeof YARD_ID | typeof RELIC_ID, { text: string; color: string }>>, written: readonly RelicMark[], waiting: readonly { id: string; name: string; color: string; own: boolean }[], hover: string | null, project: Project, dpr: number): void {
    const { ctx } = this;
    this.marks = [];
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (const id of [YARD_ID, RELIC_ID] as const) {
      const at = solid.spot(id);
      const name = names[id];
      if (!at || !name) continue;
      const [p, r] = [project(at.x, at.y, solid.height(id)), solid.reach(id)];
      // The spaceport is on the near side of its shipyard as often as not, and has a name of its own below.
      const y = id === YARD_ID ? p.y - Math.max(18, r * 1.15 + 8) : p.y + Math.max(24, r * 1.12 + 14);
      this.marks.push({ id, ...p, r, name: y });
      if (hover === id && id === YARD_ID) {
        ctx.strokeStyle = 'rgba(238, 243, 251, 0.7)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r * 1.3, 0, Math.PI * 2);
        ctx.stroke();
      }
      // From far off names would crowd together. A relic's is worth it from anywhere.
      if (id === YARD_ID && r < CROWDED_PX && hover !== id) continue;
      ctx.font = `${id === RELIC_ID ? '600 12px' : '500 11px'} ${FONT_FAMILY}`;
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(4, 6, 12, 0.85)';
      ctx.strokeText(name.text, p.x, y);
      ctx.fillStyle = name.color;
      ctx.fillText(name.text, p.x, y);
    }
    // What there is to read on it, until it has been read.
    const relic = solid.reach(RELIC_ID);
    ctx.font = `500 11px ${FONT_FAMILY}`;
    for (const mark of written) {
      if (mark.read || relic < 60) continue;
      const p = project(mark.x, mark.y, 7);
      const text = mark.share === null ? 'Written here' : 'Reading';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(4, 6, 12, 0.85)';
      ctx.strokeText(text, p.x, p.y - 8);
      ctx.fillStyle = '#fff1c2';
      ctx.fillText(text, p.x, p.y - 8);
    }
    for (const { id, name, color, own } of waiting) {
      const at = solid.spot(id);
      const r = solid.reach(id);
      if (!at) continue;
      const p = project(at.x, at.y, solid.height(id));
      if (own) this.rigs.push({ id, ...p, r });
      if (this.rig === id) this.drawChosen(p.x, p.y, Math.max(15, r * 0.95));
      if (r < CROWDED_PX / 2 && this.rig !== id) continue;
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(4, 6, 12, 0.85)';
      ctx.strokeText(name, p.x, p.y + Math.max(24, r + 12));
      ctx.fillStyle = color;
      ctx.fillText(name, p.x, p.y + Math.max(24, r + 12));
    }
    ctx.textAlign = 'left';
  }

  /** Every enemy in sight, and where it is in the field. */
  get enemies(): readonly { id: string; at: Point }[] {
    return this.prey;
  }

  /** The enemy to turn to after `current`, going outwards from the ships orders go to and round again. */
  nextEnemy(current: string | null): string | null {
    const { heart } = this;
    if (!heart) return null;
    const off = (enemy: { at: Point }) => Math.hypot(enemy.at.x - heart.x, enemy.at.y - heart.y);
    const near = this.prey.filter((enemy) => (!isDepot(enemy.id) || isFortress(enemy.id)) && !isFreighter(enemy.id) && !isRigger(enemy.id) && (off(enemy) <= NEAR_ENEMY || isFortress(enemy.id) || isRisen(enemy.id))).sort((a, b) => off(a) - off(b));
    return near[(near.findIndex((enemy) => enemy.id === current) + 1) % near.length]?.id ?? null;
  }

  /** The middle of the ships orders go to, on the screen, leaning towards what they have been told to go for, and whether any is moving. Null if there are none. */
  centre(): (Point & { moving: boolean }) | null {
    const ships = this.placed.filter((ship) => this.chosen.has(ship.id));
    if (ships.length === 0) return null;
    const mean = (of: (ship: Point) => number) => ships.reduce((sum, ship) => sum + of(ship), 0) / ships.length;
    const at = { x: mean((ship) => ship.x), y: mean((ship) => ship.y) };
    const target = this.prey.find((enemy) => enemy.id === this.named);
    if (!target || !this.heart || Math.hypot(target.at.x - this.heart.x, target.at.y - this.heart.y) > NEAR_ENEMY) return { ...at, moving: this.moving };
    return { x: at.x + (target.x - at.x) * 0.4, y: at.y + (target.y - at.y) * 0.4, moving: true };
  }
  /** The same in the field, or null. */
  get middle(): Point | null {
    return this.heart;
  }
  private moving = false;
  /** What the first of them with a target was told to go for. */
  private named: string | null = null;

  /** A circle lying in the field's plane, as it appears on screen. */
  private ring(project: Project, cx: number, cy: number, radius: number): void {
    const { ctx } = this;
    ctx.beginPath();
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const p = project(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  }

  /** Nothing to show: there are no ships to click on either. */
  rest(): void {
    this.placed = [];
    this.rigs = [];
    this.prey = [];
    this.heart = this.named = null;
    this.moving = false;
  }

  draw(store: GameStore, solid: FieldScene, units: readonly FieldUnit[], seed: number, system: string, kind: WardenKind, project: Project, time: number, dpr: number): void {
    const field = store.field;
    this.rest();
    if (store.link !== 'online' || !field || field.system !== system) return;
    const { ctx } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineJoin = 'round';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // A Rigger may still be on its way to where it is said to be.
    const spot = (unit: FieldUnit) => (isRigger(unit.id) && solid.spot(unit.id)) || unit;
    const placed = new Map(units.map((unit) => [unit.id, { unit, at: project(spot(unit).x, spot(unit).y, solid.height(unit.id)) }]));
    const fitOf = (unit: FieldUnit): Fit => store.ships.get(unit.id)?.fit ?? 'cutter';
    const wardens = units.filter((unit) => unit.id.startsWith('w'));
    const mine = units.filter((unit) => unit.owner === store.you && !isPost(unit.id));
    this.placed = mine.map((unit) => ({ id: unit.id, r: solid.reach(unit.id), ...placed.get(unit.id)!.at }));
    this.moving = mine.some((unit) => {
      const before = this.chosen.has(unit.id) ? field.prev.get(unit.id) : undefined;
      const latest = field.units.get(unit.id)!;
      return before !== undefined && Math.hypot(latest.x - before.x, latest.y - before.y) > 0.15;
    });

    // Raiders with whom this player has a truce are not to be fired on by mistake. One who wants their den has to, though, and one at a signal may.
    const truce = store.raidersAtPeace(system) && !denToTake(store, system) && !isSignal(system);
    const enemyWardens = (field.roused ? 'enemy' : store.peopleAt(system)?.stance ?? 'enemy') === 'enemy';
    const isEnemy = (unit: FieldUnit) => (unit.owner === null ? (unit.id.startsWith('w') ? enemyWardens : isPatrol(unit.id) ? store.me?.patrol?.fighting === true : !truce || isBreaker(unit.id) || isRebel(unit.id) || isRisen(unit.id)) : unit.owner !== store.you && store.relation(unit.owner) !== 'ally');
    this.prey = [
      ...units.filter(isEnemy).map((unit) => ({ id: unit.id, r: solid.reach(unit.id), at: { x: unit.x, y: unit.y }, ...placed.get(unit.id)!.at })),
      ...field.sites.filter((site) => site.kind === 'den' && !site.spent && !truce).map((site) => ({ id: `d${site.id}`, r: solid.reach(`d${site.id}`), at: { x: site.x, y: site.y }, ...project(site.x, site.y, solid.height(`d${site.id}`)) })),
    ];
    const told = mine.filter((unit) => this.chosen.has(unit.id));
    this.named = told.find((unit) => unit.target !== null)?.target ?? null;
    if (told.length > 0) this.heart = { x: told.reduce((sum, unit) => sum + unit.x, 0) / told.length, y: told.reduce((sum, unit) => sum + unit.y, 0) / told.length };

    // The edge of the haven, and of the outskirts.
    ctx.strokeStyle = 'rgba(143, 166, 201, 0.34)';
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 6]);
    this.ring(project, 0, 0, HAVEN_RADIUS);
    ctx.strokeStyle = 'rgba(143, 166, 201, 0.14)';
    ctx.setLineDash([]);
    this.ring(project, 0, 0, FIELD_RADIUS);
    // How far this player's ships see, out there.
    ctx.strokeStyle = 'rgba(127, 240, 220, 0.2)';
    for (const ship of mine) {
      if (Math.hypot(ship.x, ship.y) > HAVEN_RADIUS) this.ring(project, ship.x, ship.y, FITS[fitOf(ship)].sensors);
    }
    this.drawSites(field.sites, store.talks.get(field.system), project, solid);
    this.drawLost(store.battlefields.get(system)?.left ?? [], mine, store.now(), project);
    this.drawWhisper(project, solid);
    const fallen = store.greats.get(system);
    if (fallen?.hurt) this.drawRuin(fallen, project, solid);
    if (field.echo && placed.has(field.echo.ship)) this.drawEcho(field.echo, placed.get(field.echo.ship)!.unit, project, time);

    // Wardens wear what they are to this player: enemies if roused, whatever their people think.
    const stance = field.roused ? 'enemy' : store.peopleAt(system)?.stance ?? 'enemy';
    const wardenColor = STANCE_COLOR[stance];
    // The ground each warden in sight guards against this player: come inside and it wakes. Those that hide are not sent until spotted.
    if (wardens.length > 0 && stance === 'enemy') {
      wardenPosts(seed, system, store.populationAt(system).wardens).forEach((post, i) => {
        if (!wardens.some((warden) => warden.id === `w${i}`)) return;
        // It stands out only when there is a ship near enough for it to matter.
        const { aggro } = WARDENS[kind];
        const off = Math.min(...mine.map((ship) => Math.hypot(ship.x - post.x, ship.y - post.y))) - aggro;
        ctx.strokeStyle = `rgba(255, 93, 93, ${(0.55 - 0.37 * Math.min(1, Math.max(0, off / 24))).toFixed(2)})`;
        ctx.setLineDash([3, 6]);
        this.ring(project, post.x, post.y, aggro);
      });
    }
    // The same for the wardens of an enemy's cities.
    wardenPosts(seed, `${system}|cities`, MAX_GUARDS).forEach((post, i) => {
      const guard = units.find((unit) => unit.id === `c${i}`);
      if (!guard || guard.owner === store.you || store.relation(guard.owner!) === 'ally') return;
      ctx.strokeStyle = 'rgba(255, 93, 93, 0.35)';
      ctx.setLineDash([3, 6]);
      this.ring(project, post.x, post.y, WARDENS[kind].aggro);
    });
    // How far batteries reach: a warning round an enemy's, and just a mark round a friend's.
    for (const battery of units.filter((unit) => isBattery(unit.id) || isFortress(unit.id))) {
      const friend = battery.owner === store.you || store.relation(battery.owner!) === 'ally';
      ctx.strokeStyle = friend ? 'rgba(127, 240, 220, 0.22)' : 'rgba(255, 93, 93, 0.5)';
      ctx.setLineDash(friend ? [2, 6] : [5, 5]);
      this.ring(project, battery.x, battery.y, isFortress(battery.id) ? FORTRESS.range : BATTERY.range);
    }
    // The same for worlds that have risen.
    for (const world of units.filter((unit) => isRisen(unit.id))) {
      ctx.strokeStyle = 'rgba(255, 93, 93, 0.5)';
      ctx.setLineDash([5, 5]);
      this.ring(project, world.x, world.y, RISEN_GUNS.range);
    }
    // And how far a den's guns do.
    for (const site of field.sites) {
      if (site.kind !== 'den' || site.spent || field.truce) continue;
      ctx.strokeStyle = 'rgba(255, 93, 93, 0.5)';
      ctx.setLineDash([5, 5]);
      this.ring(project, site.x, site.y, DEN.range);
    }
    // Where breakers gather, until they come in: go inside and they come for you.
    // Those that have stayed behind at a wild system do the same.
    const strike = comingTo(store.tide, system);
    const gathering = strike?.breakers ? (store.tideNow() < strike.landsAt ? store.tide!.n : null) : store.wild.get(system)?.breakers ? store.wild.get(system)!.tide : null;
    if (gathering !== null) {
      const muster = breakerMuster(seed, system, gathering);
      ctx.strokeStyle = TIDE_COLOR;
      ctx.globalAlpha = 0.6;
      ctx.setLineDash([5, 5]);
      this.ring(project, muster.x, muster.y, BREAKER.sight);
      ctx.globalAlpha = 1;
    }
    ctx.setLineDash([]);

    // Where heavy shots are about to land, filling up until they do.
    for (const shell of field.shells) {
      const left = Math.max(0, shell.in - (Date.now() - RENDER_DELAY_MS - field.at));
      const k = 1 - Math.min(1, left / SHELL_MS);
      // Many that come down together are no darker than one, or there would be nothing to see under them.
      const together = field.shells.filter((other) => Math.hypot(other.x - shell.x, other.y - shell.y) < SHELL_RADIUS).length;
      const shared = (alpha: number) => 1 - (1 - alpha) ** (1 / together);
      ctx.fillStyle = ctx.strokeStyle = DANGER;
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.95;
      this.ring(project, shell.x, shell.y, SHELL_RADIUS);
      ctx.globalAlpha = shared(0.12);
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.globalAlpha = shared(0.3);
      this.ring(project, shell.x, shell.y, SHELL_RADIUS * k);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Whether those after the city are its own people's friends rather than raiders.
    const rebels = store.rebelsAt(system);
    // What this player's ships have been told to go for.
    const targets = new Set(mine.map((unit) => unit.target));
    for (const enemy of this.prey) {
      if (targets.has(enemy.id)) this.drawTarget(enemy.x, enemy.y, Math.max(17, enemy.r * 1.15));
    }

    // Where this player's ships are heading.
    const sent = mine.filter((unit) => this.chosen.has(unit.id));
    if (this.goal && sent.length > 0) {
      const g = project(this.goal.x, this.goal.y);
      const age = (Date.now() - this.goal.at) / 1000;
      const mean = (of: (unit: FieldUnit) => number) => sent.reduce((sum, unit) => sum + of(unit), 0) / sent.length;
      const arrived = Math.hypot(mean((unit) => unit.x) - this.goal.x, mean((unit) => unit.y) - this.goal.y) < 2;
      if (!arrived || age < 0.6) {
        const color = store.me?.color ?? '#ffffff';
        ctx.strokeStyle = color;
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 1;
        ctx.setLineDash([3, 5]);
        ctx.beginPath();
        const lead = placed.get(sent[0]!.id)!.at;
        ctx.moveTo(lead.x, lead.y);
        ctx.lineTo(g.x, g.y);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 0.9;
        const pulse = this.animate && age < 0.6 ? 1 - age / 0.6 : 0;
        ctx.beginPath();
        ctx.arc(g.x, g.y, 5 + pulse * 12, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(g.x - 3, g.y);
        ctx.lineTo(g.x + 3, g.y);
        ctx.moveTo(g.x, g.y - 3);
        ctx.lineTo(g.x, g.y + 3);
        ctx.stroke();
        // The place each ship will take.
        ctx.globalAlpha = 0.5;
        if (this.goal.places.length > 1) for (const place of this.goal.places) this.ring(project, this.goal.x + place.x, this.goal.y + place.y, SPACING * 0.22);
        ctx.globalAlpha = 1;
      }
    }

    const boxed = new Set(this.box ? this.within(this.box) : []);
    const named = new Set<string>();
    this.built = [];
    for (const { unit, at } of placed.values()) {
      const battery = isBattery(unit.id);
      const guard = isGuard(unit.id);
      const depot = readDepot(unit.id);
      const freighter = isFreighter(unit.id) ? store.freighters.get(unit.id) ?? null : null;
      const wonder = unit.id === GREAT_ID ? store.greats.get(system) : undefined;
      const what = isRigger(unit.id) ? 'rigger' : isGreat(unit.id) ? unit.id : depot ? depot.kind : freighter ? unit.id : battery ? 'battery' : guard ? 'guard' : 'ship';
      const color = isBreaker(unit.id) ? TIDE_COLOR : isPatrol(unit.id) ? PATROL_COLOR : unit.id.startsWith('w') ? wardenColor : isRebel(unit.id) || isRisen(unit.id) || (rebels && /^h\d+$/.test(unit.id)) ? REBEL_COLOR : /^[rh]\d+$/.test(unit.id) ? RAIDER_COLOR : store.players.get(unit.owner!)?.color ?? '#ffffff';
      const r = solid.reach(unit.id);
      if (depot && (unit.owner === store.you || store.relation(unit.owner!) === 'ally')) this.built.push({ ...depot, x: at.x, y: at.y, r });
      if (what === 'rigger' && unit.owner === store.you) {
        this.rigs.push({ id: unit.id, x: at.x, y: at.y, r });
        if (this.rig === unit.id) this.drawChosen(at.x, at.y, Math.max(15, r * 0.95));
      }
      if (this.box ? boxed.has(unit.id) : this.chosen.has(unit.id) && this.chosen.size < mine.length) this.drawChosen(at.x, at.y, Math.max(15, r * 0.95));
      if (isRisen(unit.id)) this.drawHull(at.x, at.y + r + 12, unit, color, 64);
      else this.drawHull(at.x, at.y + Math.max(13, r * 0.8), unit, color);
      if (unit.craft && RAIDERS[unit.craft].level > 1 && r > SMALL_PX) this.drawLevel(at.x, at.y + Math.max(13, r * 0.8) + 9, RAIDERS[unit.craft].level, color);
      if (isPatrol(unit.id) && !named.has('patrol')) {
        named.add('patrol');
        ctx.font = `500 11px ${FONT_FAMILY}`;
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(4, 6, 12, 0.85)';
        ctx.strokeText('Patrol', at.x, at.y - Math.max(16, r * 0.9 + 6));
        ctx.fillStyle = PATROL_COLOR;
        ctx.fillText('Patrol', at.x, at.y - Math.max(16, r * 0.9 + 6));
      }
      // Raiders who are more than plain ones are worth telling apart.
      const rebel = rebels && /^h\d+$/.test(unit.id);
      const called = rebel ? 'Rebel' : unit.craft ? RAIDERS[unit.craft].name : '';
      if (called && !named.has(called)) {
        named.add(called);
        ctx.font = `500 11px ${FONT_FAMILY}`;
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(4, 6, 12, 0.85)';
        ctx.strokeText(called, at.x, at.y - Math.max(16, r * 0.9 + 6));
        ctx.fillStyle = rebel ? REBEL_COLOR : RAIDER_COLOR;
        ctx.fillText(called, at.x, at.y - Math.max(16, r * 0.9 + 6));
      }
      if (unit.owner === null || named.has(`${unit.owner}|${what}`)) continue;
      // From far off, depots and stations crowd together, and so would their names.
      if (depot && r < CROWDED_PX) continue;
      named.add(`${unit.owner}|${what}`);
      ctx.font = `500 11px ${FONT_FAMILY}`;
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(4, 6, 12, 0.85)';
      const pilot = store.players.get(unit.owner)?.name ?? '';
      // How long raiders still need to empty one they have stopped.
      if (freighter?.raid) {
        const left = Math.min(1, Math.max(0, (freighter.until - store.now()) / (freighter.until - freighter.since)));
        ctx.strokeStyle = RAIDER_COLOR;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(at.x, at.y, r + 6, -Math.PI / 2, -Math.PI / 2 + left * Math.PI * 2);
        ctx.stroke();
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(4, 6, 12, 0.85)';
      }
      const carrier = `${freighter?.gift ? (unit.owner === store.you ? "Your partners'" : `${pilot}'s partners'`) : unit.owner === store.you ? 'Your' : `${pilot}'s`} freighter${freighter?.raid ? ` · ${formatCountdown(freighter.until - store.now())}` : ''}`;
      const great = unit.id === RING_ID ? 'Gate ring' : wonder ? `${GREAT_INFO[wonder.kind].name}${isFinished(wonder) ? '' : ` · ${wonder.parts} of ${PARTS} parts`}` : null;
      const name = great ?? (what === 'rigger' ? (unit.owner === store.you ? 'Your Rigger' : `${pilot}'s Rigger`) : freighter ? carrier : depot ? `${WORK_INFO[depot.kind].depot.replace(/^./, (c) => c.toUpperCase())}` : guard ? (unit.owner === store.you ? "Your city's warden" : `${pilot}'s city warden`) : battery ? (unit.owner === store.you ? 'Your battery' : `${pilot}'s battery`) : unit.owner === store.you ? 'You' : pilot);
      // A battery's goes below, clear of the ships that fight over it.
      const y = at.y + (battery || guard || depot || freighter || great || what === 'rigger' ? Math.max(28, r * (great ? 1.3 : 1) + 12) : -Math.max(16, r * 0.9 + 6));
      ctx.strokeText(name, at.x, y);
      ctx.fillStyle = color;
      ctx.fillText(name, at.x, y);
    }
    this.drawHidden(mine.filter((unit) => unit.hidden).map((unit) => ({ ...placed.get(unit.id)!.at, r: solid.reach(unit.id) })));
    ctx.textAlign = 'left';

    if (this.box) drawBox(ctx, this.box);
  }

  /** Marks an enemy as the one to go for: four points closing in on it. */
  private drawTarget(x: number, y: number, r: number): void {
    const { ctx } = this;
    ctx.fillStyle = DANGER;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i * Math.PI) / 2;
      const [cos, sin] = [Math.cos(a), Math.sin(a)];
      ctx.moveTo(x + cos * r, y + sin * r);
      ctx.lineTo(x + cos * (r + 9) - sin * 4.5, y + sin * (r + 9) + cos * 4.5);
      ctx.lineTo(x + cos * (r + 9) + sin * 4.5, y + sin * (r + 9) - cos * 4.5);
      ctx.closePath();
    }
    ctx.fill();
  }

  /** The name of a great work that is out of action, below it. */
  private drawRuin({ kind }: GreatWork, project: Project, solid: FieldScene): void {
    const { ctx } = this;
    const at = solid.spot(RUIN_ID);
    if (!at) return;
    const p = project(at.x, at.y, solid.height(RUIN_ID));
    const name = `${GREAT_INFO[kind].name}, out of action`;
    ctx.font = `500 11px ${FONT_FAMILY}`;
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(4, 6, 12, 0.85)';
    const y = p.y + Math.max(28, solid.reach(RUIN_ID) * 1.3 + 12);
    ctx.strokeText(name, p.x, y);
    ctx.fillStyle = '#a89c90';
    ctx.fillText(name, p.x, y);
  }

  /** Which of this player's ships nobody can see: said once for those that are together. */
  private drawHidden(ships: readonly { x: number; y: number; r: number }[]): void {
    const { ctx } = this;
    for (const { x, y, r } of ships) {
      ctx.strokeStyle = HIDDEN_COLOR;
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 4]);
      ctx.beginPath();
      ctx.arc(x, y, Math.max(13, r * 0.9), 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }
    const left = new Set(ships);
    for (const first of ships) {
      if (!left.delete(first)) continue;
      const group = [first];
      for (const one of group) {
        for (const other of left) {
          if (Math.hypot(other.x - one.x, other.y - one.y) > TOGETHER_PX) continue;
          left.delete(other);
          group.push(other);
        }
      }
      const middle = group.reduce((sum, other) => sum + other.x, 0) / group.length;
      const top = Math.min(...group.map((other) => other.y - Math.max(16, other.r * 0.9 + 6))) - 16;
      ctx.font = `650 11px ${FONT_FAMILY}`;
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(4, 6, 12, 0.85)';
      ctx.strokeText('Hidden', middle, top);
      ctx.fillStyle = HIDDEN_COLOR;
      ctx.fillText('Hidden', middle, top);
    }
  }

  /** What battles have left here, said to whoever has ships near it: when it was, what it cost, and who was there. */
  private drawLost(left: readonly BattleWreck[], mine: readonly Point[], now: number, project: Project): void {
    const { ctx } = this;
    for (const wreck of left) {
      const off = Math.min(Infinity, ...mine.map((ship) => Math.hypot(ship.x - wreck.x, ship.y - wreck.y)));
      if (off > TELL_RANGE + 12) continue;
      const p = project(wreck.x, wreck.y, 0);
      // Above it, clear of whatever hangs about it.
      const top = Math.min(p.y, ...endsOf(wreckLeft(wreck)).map((end) => project(end.x, end.y, 0).y));
      ctx.save();
      ctx.globalAlpha = Math.min(1, (TELL_RANGE + 12 - off) / 12);
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(4, 6, 12, 0.85)';
      const { clientWidth: wide, clientHeight: high } = ctx.canvas;
      // Clear of the ships that are looking at it, and on a phone of the cards along the top.
      const over = this.placed.filter(({ x, y }) => Math.abs(x - p.x) < 120 && Math.abs(y - top) < 90).map((ship) => ship.y - Math.max(12, ship.r) - 26);
      let y = Math.max(Math.min(top - 48, ...over), wide < 600 ? high * 0.5 : 60);
      for (const [text, font, color] of [[`${wreck.lost} ships were lost here`, `500 12px ${FONT_FAMILY}`, '#d8cbbb'], [`${capital(formatAgo(Math.max(0, now - wreck.at)))}. ${capital(whoFought(wreck.who))}.`, `400 11px ${FONT_FAMILY}`, '#a89c90']] as const) {
        ctx.font = font;
        const half = ctx.measureText(text).width / 2 + 10;
        const x = Math.max(half, Math.min(wide - half, p.x));
        ctx.strokeText(text, x, y);
        ctx.fillStyle = color;
        ctx.fillText(text, x, y);
        y += 15;
      }
      ctx.restore();
    }
  }

  /** How near something ships have to be, as a ring round it. */
  private drawReach(at: Point, radius: number, color: string, project: Project): void {
    const { ctx } = this;
    ctx.beginPath();
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const p = project(at.x + Math.cos(a) * radius, at.y + Math.sin(a) * radius);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1.25;
    ctx.setLineDash([6, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  }

  /** A name read out in the static, over whatever it is heard from. It comes up as it is said, and is gone before the next. */
  private drawWhisper(project: Project, solid: FieldScene): void {
    const { ctx, whisper } = this;
    if (!whisper) return;
    const t = (performance.now() - whisper.at) / 1000;
    if (t > WHISPER_S) {
      this.whisper = null;
      return;
    }
    const p = project(whisper.x, whisper.y, solid.height(`d${whisper.site}`));
    ctx.save();
    ctx.globalAlpha = 0.85 * Math.max(0, Math.min(1, (t - 0.4) / 0.5, (WHISPER_S - t) / 2));
    ctx.font = `italic 400 14px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(4, 6, 12, 0.85)';
    ctx.fillStyle = '#cfeaf7';
    // Clear of the ships that are listening, and of what is written over them.
    const over = this.placed.filter(({ x, y }) => Math.abs(x - p.x) < 110 && Math.abs(y - p.y) < 110).map(({ y, r }) => y - Math.max(12, r) - 22);
    const y = Math.min(p.y - Math.max(14, solid.reach(`d${whisper.site}`)), ...over) - 14;
    ctx.strokeText(whisper.text, p.x, y);
    ctx.fillText(whisper.text, p.x, y);
    ctx.restore();
  }

  /** Structures this player has found: a name, and how far along they are with using it. */
  private drawSites(sites: readonly Site[], talk: Talk | undefined, project: Project, solid: FieldScene): void {
    const { ctx } = this;
    for (const site of sites) {
      if (site.kind === 'heart') this.drawReach(site, HEART_REACH, HEART_COLOR, project);
      const p = project(site.x, site.y, solid.height(`d${site.id}`));
      const r = Math.max(14, solid.reach(`d${site.id}`));
      ctx.globalAlpha = site.spent ? 0.5 : 1;
      ctx.font = `500 11px ${FONT_FAMILY}`;
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(4, 6, 12, 0.85)';
      // Whoever has said who they are is called by their name.
      const who = talk?.lines.find(({ at }) => at === site.id)?.who;
      const name = who ?? `${SITE_INFO[site.kind].name}${site.spent ? `, ${SPENT[site.kind] ?? 'stripped'}` : ''}`;
      ctx.strokeText(name, p.x, p.y + r + 12);
      ctx.fillStyle = SITE_COLOR[site.kind];
      ctx.fillText(name, p.x, p.y + r + 12);
      ctx.globalAlpha = 1;
      if (site.hull !== null && !site.spent) this.drawHull(p.x, p.y + r, { hull: site.hull, max: DEN.hull }, RAIDER_COLOR);
      if (site.progress > 0) {
        ctx.strokeStyle = SITE_COLOR[site.kind];
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r + 4, -Math.PI / 2, -Math.PI / 2 + site.progress * Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  /** An echo of something not yet found: ripples off the ship that hears it, roughly towards it, brighter the nearer it is. */
  private drawEcho(echo: { bearing: number; strength: number }, ship: Point, project: Project, time: number): void {
    const { ctx } = this;
    const phase = this.animate ? (time * 0.8) % 1 : 0.5;
    ctx.strokeStyle = '#7fd4f0';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const out = 8 + (i + phase) * 4;
      ctx.globalAlpha = (0.6 + echo.strength * 0.4) * (1 - (i + phase) / 3.2);
      ctx.beginPath();
      for (let j = -4; j <= 4; j++) {
        const a = echo.bearing + j * 0.09;
        const p = project(ship.x + Math.cos(a) * out, ship.y + Math.sin(a) * out);
        if (j === -4) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  /** Four corners round a ship that orders go to. */
  private drawChosen(x: number, y: number, r: number): void {
    const { ctx } = this;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      ctx.moveTo(x + sx * r, y + sy * r * 0.6);
      ctx.lineTo(x + sx * r, y + sy * r);
      ctx.lineTo(x + sx * r * 0.6, y + sy * r);
    }
    ctx.stroke();
  }

  /** A short bar under a unit: how much of its hull is left. Hidden while it is whole, but for a world under siege, whose bar is `wide`. */
  /** How good a raider is, as so many dots under it. */
  private drawLevel(x: number, y: number, level: number, color: string): void {
    const { ctx } = this;
    for (let i = 0; i < level; i++) {
      const at = x + (i - (level - 1) / 2) * 6;
      ctx.fillStyle = 'rgba(4, 6, 12, 0.85)';
      ctx.beginPath();
      ctx.arc(at, y, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(at, y, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawHull(x: number, y: number, unit: Pick<FieldUnit, 'hull' | 'max'>, color: string, wide?: number): void {
    if (unit.hull >= unit.max && !wide) return;
    const { ctx } = this;
    const width = wide ?? 22;
    const share = Math.max(0, unit.hull / unit.max);
    ctx.fillStyle = 'rgba(4, 6, 12, 0.85)';
    ctx.fillRect(x - width / 2 - 1, y - 1, width + 2, 5);
    ctx.fillStyle = share < 0.3 ? '#ff5d5d' : color;
    ctx.fillRect(x - width / 2, y, width * share, 3);
  }
}
