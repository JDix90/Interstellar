import './trail.ts';
import * as THREE from 'three';
import {
  type Battlefield,
  type Cover,
  type Ground,
  OPEN_SPACE,
  groundOf,
  standIn,
  wreckLeft,
  FLAGSHIP_CREDITS,
  hasStation,
  risenId,
  workPost,
  RIGGER_CREDITS,
  rigBerth,
  rigLimit,
  FLAGSHIP_MS,
  FLAGSHIP_WORTH,
  GREAT_ID,
  greatPost,
  greatInAction,
  withGates,
  SPECIALS,
  SPACING,
  FORMATIONS,
  formUp,
  formationOf,
  formationsFor,
  isFormation,
  placesIn,
  MAX_DEFENCE,
  RELOCATE_COST,
  RELAY_TIME,
  ORBIT,
  buildRouteGraph,
  COMPASS_TIME,
  planJourney,
  fortifyCost,
  repairCost,
  fleetText,
  inWords,
  isPost,
  FIELD_SCALE,
  SCAN_MS,
  beltOf,
  canSettle,
  isKnown,
  isRich,
  FIT_STOCK,
  priceText,
  resourcesAt,
  FIELD_RADIUS,
  HAVEN_RADIUS,
  FITS,
  FIT_PART,
  oneOf,
  onPort,
  partRoom,
  peopleBuild,
  cancelRefund,
  stockRefund,
  hopHours,
  MS_PER_TRAVEL_HOUR,
  economyOf,
  supplyLine,
  refitPrice,
  SITE_INFO,
  ALLY_TRUST,
  PARTNER_TRUST,
  arePartners,
  CRAFT_GIFT,
  GIFT_COST,
  shipPrice,
  relicKind,
  riftReachesAt,
  supplyTree,
  systemDetail,
  WARDENS,
  wardenKindOf,
  wardenNames,
  DEN_CREW,
  travelHoursFrom,
  validateGalaxy,
  type Belt,
  type Combatant,
  type Fit,
  type Formation,
  type Point,
  stockWords,
  totalOf,
  type GalaxyData,
  type StarSystem,
  type Ship,
  SIGNAL_INFO,
  bandOf,
  DEN_BUILD_MS,
  guardedBy,
  hashString,
  isStronghold,
  joinPrice,
  isAwake,
  markPost,
  relicPost,
  STRENGTH_INFO,
  rolesAt,
  type Work,
  signalAhead,
  type Signal,
  comingTo,
  isBreaker,
} from '@galaxy/shared';
import { greatNote, greatPanel, letsMeThrough, myGate } from './greatworks.ts';
import { HASTE, OrbitRig } from './camera.ts';
import { feeling, friendsNote, patrolText, reachNote, shipUpkeepText } from './dangers.ts';
import { HEART_COLOR, RAIDER_COLOR, REBEL_COLOR, RELIC_COLOR, SIGNAL_COLOR } from './glyphs.ts';
import { callState, openHeart, setupStory } from './story.ts';
import { placeOf, signalMission, signalName } from './signals.ts';
import { lacking, orbitNote, planOf, worksNote, risingAt, SCAN_GOAL, scanStep, yardStep, type YardStep } from './building.ts';
import { RELIC, YARD, setupWorldCard } from './world.ts';
import { relicMarks, setupPassages, wielderText } from './relics.ts';
import { isMoment, quarryOf, specialState, type Quarry } from './quarry.ts';
import { EDGE_PX, EDGE_PX_COVERED, EDGE_WAIT_MS, LOOK_KEYS, edgePush } from './roam.ts';
import { breakersText, defendersText, doomAt, doomNote, doomText, threatNote, threatTo, wildNote, wreckText, type Threat } from './tide.ts';
import { EventLayer, RIFT_COLOR, type Front } from './events.ts';
import { LabelLayer, type LabelState } from './labels.ts';
import { formatRate, formatCountdown, formatPay, formatSpan } from './format.ts';
import { connectGame } from './net.ts';
import { buildGalaxyScene } from './scene.ts';
import { ShipLayer } from './ships.ts';
import { setupStick } from './stick.ts';
import { GameStore } from './store.ts';
import { buildSpaceView, buildSystemView, type SystemView } from './systemView.ts';
import { FieldLayer, unitsNow } from './field.ts';
import { FieldScene, RELIC_ID, RELIC_SIZE, YARD_ID } from './fieldScene.ts';
import type { Lost } from './placesScene.ts';
import { StaticEar, aroundOf, farOff, levelsFor, soundOfName } from './ambience.ts';
import { SoundBoard } from './sound.ts';
import { Stain, spreadOf } from './stain.ts';
import { denDeal } from './deals.ts';
import { setupLetters } from './letters.ts';
import { HornWatch, dimmed, duskAt, hornSound, lampsOut, musterAt, nearing, waveAt } from './omens.ts';
import { setupPaint } from './paint.ts';
import { raidText, whoseFreighter } from './freight.ts';
import { missionOf, type Mission } from './mission.ts';
import { Radar } from './radar.ts';
import { rigNote, rigsAt } from './rigs.ts';
import { setupAccount, setupGate } from './account.ts';
import { setupCoach } from './coach.ts';
import { dispatchesFor, pleaText, setupDispatches, type Dispatch } from './dispatches.ts';
import { waysOn, type Lead } from './guide.ts';
import { fitIcon, markMore, setupChronicle, setupLayers, setupPanel, setupSearch, setupSystemPanel, type Stat, type Tag } from './ui.ts';
import { governorText, courtFull, mood, setupCourt } from './court.ts';
import { setupHomecoming } from './homecoming.ts';
import { entranceFor, readEntered, setupEntrance, withEntered } from './entrance.ts';
import { setupPrologue } from './prologue.ts';
import { setupTidePanel } from './tidePanel.ts';
import { pirateChoice, setupFallen } from './pirates.ts';
import { keepPinches } from './pinch.ts';
import { watchPage } from './watch.ts';
import { alertsOf, escortable, latestNews, setupHud, setupPopovers, showNews } from './hud.ts';

/** Where the formation last chosen is remembered. */
const FORMATION_KEY = 'atlas.formation';
const FOV = 45;
/** Camera distance when flying to a system, by tier. */
const FOCUS_DIST = [0, 60, 44, 34, 26];
/** Length of the fade between the galaxy and a star system, in milliseconds. */
const FADE_MS = 320;
/** How long a system stays in view after the last of this player's ships there is lost: long enough to see it go. */
const LAST_LOOK_MS = 2600;
/** The same where breakers are left with the place to themselves. */
const LAST_LOOK_TIDE_MS = 7000;
/** How far to the right something lies as a camera is turned, from -1 to 1, given which way it is on the map. */
function seenRight(camera: THREE.Camera, x: number, z: number): number {
  const across = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
  return (across.x * x + across.z * z) / Math.hypot(x, z);
}

/** How often, at most, the page tells the server that somebody is playing. */
const HERE_MS = 60_000;

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

async function loadGalaxy(): Promise<GalaxyData> {
  try {
    // The galaxy of the season being played, which the game server has.
    const server = import.meta.env.VITE_SERVER_URL as string | undefined;
    const now = await fetch(server ? server.replace(/^ws/, 'http').replace(/\/ws$/, '/map') : '/map', { signal: AbortSignal.timeout(6000) });
    if (now.ok) return validateGalaxy(await now.json());
  } catch {
    // Without a server there is still the first galaxy to look round.
  }
  const response = await fetch('/galaxy.json');
  if (!response.ok) throw new Error(`Map data request failed (${response.status})`);
  return validateGalaxy(await response.json());
}

function start(data: GalaxyData): void {
  const sceneCanvas = el<HTMLCanvasElement>('scene');
  const labelCanvas = el<HTMLCanvasElement>('labels');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const lowPower = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 600;

  const renderer = new THREE.WebGLRenderer({ canvas: sceneCanvas, antialias: !lowPower, powerPreference: 'high-performance' });
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 8000);
  const rig = new OrbitRig(camera, sceneCanvas);
  rig.instant = reducedMotion;

  // The star-system close-up has its own camera on the same canvas.
  const systemCamera = new THREE.PerspectiveCamera(FOV, 1, 0.2, 8000);
  const systemRig = new OrbitRig(
    systemCamera,
    sceneCanvas,
    { minDist: 5, maxDist: 1000, maxTargetRadius: 400 },
    { dist: 200, polar: 0.95, azimuth: 0.5 },
  );
  systemRig.instant = reducedMotion;
  systemRig.enabled = false;

  const galaxy = buildGalaxyScene(data, { lowPower, animate: !reducedMotion });
  const labels = new LabelLayer(labelCanvas, data.systems, galaxy.positions);
  const indexById = new Map(data.systems.map((s, i) => [s.id, i]));
  const indexOf = (system: StarSystem) => indexById.get(system.id)!;
  const routeGraph = buildRouteGraph(data);
  const stain = new Stain(routeGraph, galaxy.positions, galaxy.overlays.hopPoints, lowPower);
  stain.animate = !reducedMotion;
  galaxy.scene.add(stain.group);

  const state: LabelState = { hover: -1, selected: -1, showGrid: false, showNames: true, routeEnds: [], routeStops: [] };
  let dpr = 1;

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(innerWidth, innerHeight, false);
    for (const cam of [camera, systemCamera]) {
      cam.aspect = innerWidth / innerHeight;
      cam.updateProjectionMatrix();
    }
    galaxy.resize(innerHeight, FOV, dpr);
    stain.resize(innerHeight, FOV, dpr);
    labels.resize(innerWidth, innerHeight, dpr);
  };
  window.addEventListener('resize', resize);
  resize();

  const setParams = (params: Record<string, string | null>) => {
    const url = new URL(location.href);
    for (const [key, value] of Object.entries(params)) {
      if (value === null) url.searchParams.delete(key);
      else url.searchParams.set(key, value);
    }
    history.replaceState(null, '', url);
  };
  const pageUrl = `${location.origin}${location.pathname}`;

  // --- Selection ---------------------------------------------------------

  const panel = setupPanel(data, {
    onClose: () => select(-1),
    onCentre: () => state.selected >= 0 && focus(state.selected),
    onViewSystem: (system) => enterSystem(indexOf(system)),
    onSend: (system) => sendTo(system),
    onBuild(system) {
      const step = store.buildsShipsAt(system.id) ? null : yardStep(store, data.seed, system);
      if (step) takeStep(system, step);
      else game.build(system.id, chosenFit);
    },
    onCancel: (build) => game.cancel(build),
    onPickFit(fit) {
      chosenFit = fit;
      updateOrders();
    },
    onRefit: () => refitting && game.refit(refitting, chosenFit),
    onSource: () => fitSource && select(indexById.get(fitSource)!, true),
    onFortify: (system) => game.fortify(system.id),
    onRepair: (system) => game.repair(system.id),
    onScan: (system) => game.survey(system.id),
    onCapital: (system) => game.capital(system.id),
    onAbandon: (system) => game.abandon(system.id),
    onCall: (system) => game.call(system.id),
    onGovernor(system) {
      const served = store.governorAt(system.id);
      if (served) court.show(served.id);
      else court.offer(system.id);
    },
    onRole: (system, role) => game.role(system.id, role),
    onGreat(system, act) {
      if (act.do === 'begin') game.great(system.id, act.kind);
      else if (act.do === 'aid') game.aid(system.id, act.on);
      else if (act.do === 'open') game.gate(system.id, { open: act.open });
      else if (act.do === 'dismantle') game.dismantle(system.id);
      else {
        const gate = myGate(store, system.id);
        if (gate) game.gate(gate.system, { to: system.id });
      }
    },
    onRelicMove(system) {
      const ship = store.myShips.find((s) => s.id === selectedShip);
      if (ship && !ship.journey && ship.at === system.id) game.relic(ship.id, store.cargoOf(ship.id) ? 'unload' : 'load');
    },
    onPirate: (system, act) => (act === 'den' ? game.den(system.id) : game.settle(act === 'settle' ? system.id : null)),
    linkFor: (system) => `${pageUrl}?system=${system.id}`,
  });

  function focus(index: number): void {
    rig.flyTo(galaxy.positions[index]!, FOCUS_DIST[data.systems[index]!.tier]);
  }

  function select(index: number, fly = false): void {
    state.selected = index;
    if (index < 0) {
      panel.hide();
      setParams({ system: null });
    } else {
      const system = data.systems[index]!;
      panel.show(system);
      setParams({ system: system.id });
      if (fly) focus(index);
    }
    updateOrders();
  }

  // --- Multiplayer -----------------------------------------------------------

  // Everything about other players comes through the store. The map works
  // without a server; the multiplayer card just says it is offline.
  const store = new GameStore((id) => data.systems[indexById.get(id) ?? -1]?.name ?? id);
  store.seed = data.seed;
  const economies = new Map(data.systems.map((system) => [system.id, economyOf(system)]));
  store.economyAt = (system) => economies.get(system) ?? null;
  store.placeOf = (id) => store.signals.get(id) ?? data.systems[indexById.get(id) ?? -1] ?? null;
  const populations = new Map(data.systems.map((system) => [system.id, guardedBy(data.seed, system)]));
  const strongholds = new Set(data.systems.filter((system) => isStronghold(data.seed, system)).map((system) => system.id));
  store.offHome = ({ gx, gy }) => {
    const home = data.systems[indexById.get(store.me?.capital ?? store.piracy.mine?.den ?? '') ?? -1];
    return home ? Math.hypot(home.gx - gx, home.gy - gy) : 0;
  };
  store.strongholdAt = (system) => strongholds.has(system);
  const nowhere = store.populationAt;
  store.populationAt = (system) => populations.get(system) ?? nowhere(system);
  store.wardenKindAt = (system) => wardenKindOf(data.systems[indexById.get(system)!]!);
  const ships = new ShipLayer(labelCanvas, data, galaxy.positions, galaxy.overlays.hopPoints);
  const events = new EventLayer(labelCanvas, routeGraph, galaxy.positions, galaxy.overlays.hopPoints);
  const fieldLayer = new FieldLayer(labelCanvas);
  fieldLayer.animate = !reducedMotion;
  const sound = new SoundBoard();
  const fieldScene = new FieldScene(sound, lowPower);
  fieldScene.animate = !reducedMotion;
  ships.animate = events.animate = !reducedMotion;
  // ?profile=<name> keeps a separate pilot, for trying two players in one browser.
  const profile = (new URLSearchParams(location.search).get('profile') ?? '').replace(/[^a-z0-9]/gi, '').slice(0, 16);
  const game = connectGame(
    store,
    import.meta.env.VITE_SERVER_URL ?? `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`,
    profile ? `atlas.token.${profile}` : 'atlas.token',
    profile ? `atlas.guide.${profile}` : 'atlas.guide',
  );

  setupGate(store, game);
  const openAccount = setupAccount(store, game);

  /** The fit that the next ship built, or refitted, will have. */
  let chosenFit: Fit = 'cutter';
  store.friendly = friendly;
  store.near = (system) => routeGraph.edges[routeGraph.index.get(system)!]!.map((edge) => routeGraph.ids[edge.to]!);

  /** The route graph with whatever gates this player has the use of, as the server reckons their journeys. */
  let gated: { key: string; graph: typeof routeGraph } = { key: '', graph: routeGraph };
  function graphNow(): typeof routeGraph {
    const gates = [...store.greats.values()].filter((great) => letsMeThrough(store, great, friendly)).map((great) => [great.system, great.to!.system] as const);
    const key = gates.join();
    if (key !== gated.key) gated = { key, graph: withGates(routeGraph, gates) };
    return gated.graph;
  }

  /** Another system whose shipyard can build the chosen fit, while the one shown cannot. */
  let fitSource: string | null = null;

  /** The ships that orders go to, wherever they are: chosen in the dock, or with a click or a box on the map. */
  let chosen: ReadonlySet<string> = new Set();
  /** The first of them, which is the one refitted and loaded. */
  let selectedShip: string | null = null;
  /** The ship that would be refitted: that one, or the first of those that take orders in the system in view. */
  let refitting: string | null = null;

  /** Chooses ships. There is always one chosen while there is any. */
  function choose(ids: Iterable<string>): void {
    const fleet = store.myShips;
    const wanted = new Set(ids);
    let some = fleet.filter((ship) => wanted.has(ship.id));
    // To begin with, or when all those chosen are lost, the first ship and what is with it.
    if (some.length === 0) some = fleet.length > 0 ? besides(fleet[0]!) : [];
    chosen = new Set(some.map((ship) => ship.id));
    selectedShip = some[0]?.id ?? null;
  }

  /** The ships of this player in the same place as one of theirs: docked beside it, or flying with it. Itself included. */
  const besides = (ship: Ship): Ship[] =>
    store.myShips.filter((other) => other === ship || (ship.journey ? ship.journey.convoy !== undefined && other.journey?.convoy === ship.journey.convoy : !other.journey && other.at === ship.at));

  /** Has the choice show everywhere at once. */
  function showChosen(): void {
    updateOrders();
    el('dock').dispatchEvent(new Event('refresh'));
  }

  /** Those chosen that would have to fly to be at a system. */
  const leavingFor = (system: string): Ship[] => store.myShips.filter((ship) => chosen.has(ship.id) && (ship.journey ? ship.journey.stops.at(-1)!.id !== system || signalAhead(ship.journey, store.now()) !== null : ship.at !== system));

  function sendTo(system: StarSystem): void {
    const ships = leavingFor(system.id);
    if (ships.length > 0) game.move(ships.map((ship) => ship.id), system.id);
  }

  /** How long the ships chosen would take to a system, and the way the first of them would go. Null while any of them is under way, when it depends on where they turn. */
  function courseTo(system: string): { ms: number; path: string[]; lanes: (string | null)[] } | null {
    const going = leavingFor(system);
    if (going.length === 0 || going.some((ship) => ship.journey)) return null;
    const compass = store.relicsOf(store.you!).some((relic) => relic.id === 'compass') ? COMPASS_TIME : 1;
    const { blockades } = store;
    let ms = 0;
    let first: { path: string[]; lanes: (string | null)[] } | null = null;
    for (const at of new Set(going.map((ship) => ship.at))) {
      const group = going.filter((ship) => ship.at === at);
      const journey = planJourney(graphNow(), at, system, 0, blockades, ((store.holdings.get(system) ?? store.you) === store.you ? store.myPace : store.pace) * compass * (store.hasUse(at, 'relay') ? RELAY_TIME : 1) * Math.max(...group.map((ship) => FITS[ship.fit].travel)));
      if (!journey) return null;
      ms = Math.max(ms, journey.stops.at(-1)!.at);
      first ??= { path: journey.stops.map((stop) => stop.id), lanes: journey.stops.map((stop) => stop.lane) };
    }
    return first && { ms, ...first };
  }

  /** Draws the way there on the map, while a system is selected that the ships chosen could be sent to. */
  let courseShown = '';
  function showCourse(course: { path: string[]; lanes: (string | null)[] } | null): void {
    const key = course?.path.join('>') ?? '';
    if (key === courseShown) return;
    courseShown = key;
    state.routeStops = course ? course.path.slice(1, -1).map((id) => indexById.get(id)!) : [];
    galaxy.overlays.setRoute(course && course.path.slice(1).map((to, i) => ({ from: indexById.get(course.path[i]!)!, to: indexById.get(to)!, laneId: course.lanes[i + 1]! })));
  }

  /** Brings the details panel's game lines up to date: who holds the system, and what this player can do there. */

  function updateOrders(): void {
    const me = store.link === 'online' ? store.me : null;
    const selected = state.selected >= 0 ? data.systems[state.selected]!.id : null;
    if (!me || !selected) {
      panel.setOwner(null);
      panel.setSend(null);
      panel.setQueue([], null);
      panel.setBuild(null);
      panel.setFits(null);
      panel.setRefit(null);
      panel.setFortify(null);
      panel.setRepair(null);
      panel.setScan(null);
      panel.setCapital(null);
      panel.setAbandon(null);
      panel.setCall(null);
      panel.setGreat(null);
      panel.setRelic(null);
      panel.setRelicMove(null);
      panel.setRun(null);
      panel.setPirate(null);
      showCourse(null);
      return;
    }

    const { pays, wardens, buildMs } = populations.get(selected)!;
    const rate = formatPay(pays, store.pace);
    panel.setPopulation(`Pays its holder ${rate}, ${store.natives ? `puts up ${wardens} ${wardens === 1 ? 'warden' : 'wardens'} while free, ` : ''}and builds a ship in ${formatSpan(buildMs * store.myPace)}.`);
    const holder = store.players.get(store.holdings.get(selected) ?? '');
    const level = store.defences.get(selected) ?? 0;
    const raiders = store.raidersOf(selected);
    const raided = store.raidersHold(selected);
    const lair = store.lairAt(selected);
    const who = lair === me.id ? 'Your den' : lair !== null ? `${store.players.get(lair)?.name ?? 'Another pilot'}'s den` : raided ? 'Held by raiders' : store.risenAt(selected) ? 'In revolt' : !holder ? 'Nobody holds it' : holder.id === me.id ? 'Held by you' : `Held by ${holder.name}${store.relation(holder.id) === 'ally' ? ', your ally' : ''}`;
    const supply = holder ? store.supplyOf(selected) : 'supplied';
    const guards = store.wardensAt(selected);
    const people = store.peopleAt(selected);
    const works = store.worksAt(selected);
    const kind = wardenKindOf(data.systems[state.selected]!);
    const short = (perSecond: number) => formatRate(perSecond / store.pace);
    const stats: Stat[] = store.lairAt(selected) === me?.id ? [] : [{ label: 'Pays', value: supply === 'dark' ? 'Nothing' : short(pays + (holder ? store.cityPaysAt(selected) : 0)), note: supply === 'dark' ? 'gone dark' : 'to its holder' }];
    if (holder) {
      const posts = store.guardsAt(selected);
      const enemy = holder.id !== me.id && !friendly(holder.id, selected);
      stats.push({ label: 'Defences', value: `${level} of ${MAX_DEFENCE}`, note: level > 0 && supply === 'dark' ? 'down' : store.batteryHulls.has(selected) ? 'damaged' : level === 0 ? 'none built' : 'batteries', ...(enemy && level > 0 && supply !== 'dark' && { tone: 'danger' as const }) });
      const grounded = works.filter((work) => work.body !== ORBIT);
      const hurt = grounded.filter((work) => work.hurt).length;
      if (grounded.length > 0) stats.push({ label: 'Built', value: String(grounded.length), note: hurt > 0 ? `${hurt} out of action` : posts > 0 ? `${posts} city ${posts === 1 ? 'warden' : 'wardens'}` : 'on its worlds' });
      const carrier = store.freighterOf(selected);
      const waiting = store.waitingAt(selected);
      if (holder.id === me.id && (carrier || totalOf(waiting) >= 1)) {
        const state = !carrier || supply !== 'supplied' ? 'cannot be carried off' : carrier.raid ? 'freighter stopped' : carrier.journey ? (carrier.back ? 'freighter coming' : 'freighter away') : carrier.at === selected ? `leaves in ${formatCountdown(Math.max(0, carrier.until - store.now()))}` : 'freighter away';
        stats.push({ label: 'Waiting', value: stockWords(waiting).replace('nothing', 'Nothing'), note: state, ...(carrier?.raid && { tone: 'danger' as const }) });
      }
    } else if (store.natives) {
      const hostile = store.isWild(selected) || people?.stance === 'enemy';
      stats.push({ label: 'Wardens', value: guards === 0 ? 'None' : String(guards), note: guards === 0 ? 'left' : `${store.wild.get(selected)?.taken === false ? 'wild ' : ''}${wardenNames(kind, guards)}`, ...(hostile && guards > 0 && { tone: 'danger' as const }) });
      if (raiders.left > 0 || raiders.den) stats.push({ label: 'Raiders', value: `${raiders.left}${raiders.den ? ' + den' : ''}`, note: raided ? 'hold it' : 'in the outskirts', ...((raided || raiders.den) && !store.raidersAtPeace(selected) && { tone: 'danger' as const }) });
    }
    const tags: Tag[] = [];
    if (store.season?.home === selected) tags.push({ text: 'the Heart lies here: whoever holds it calls the Tide', tone: 'warn' });
    if (holder?.capital === selected) tags.push({ text: holder.id === me.id ? 'your capital' : 'their capital', tone: 'good' });
    if (store.isWarlords(selected) || store.warlordsFort(selected)) tags.push({ text: `a warlord's stronghold${store.warlordsFort(selected) ? ', with a fortress' : ''}`, tone: 'danger' });
    if (people) tags.push({ text: `${people.craft}, ${people.stance === 'ally' ? 'your allies' : people.stance === 'enemy' ? 'hostile to you' : 'neutral'}`, ...(people.stance !== 'neutral' && { tone: people.stance === 'ally' ? ('good' as const) : ('danger' as const) }) });
    if (supply === 'cut') tags.push({ text: `cut off, reserves last ${formatCountdown(store.darkAt.get(selected)! - store.now())}`, tone: 'warn' });
    if (supply === 'dark') tags.push({ text: 'gone dark', tone: 'warn' });
    if (store.natives) tags.push({ text: `worlds for ${resourcesAt(data.seed, data.systems[state.selected]!).join(', ')}` });
    if (!holder && works.some((work) => work.body !== ORBIT)) tags.push({ text: 'has been built on' });
    const stations = store.warlordsFort(selected) ? null : orbitNote(works);
    if (stations) tags.push({ text: `in orbit: ${stations}`, ...(holder && friendly(holder.id, selected) && { tone: 'good' as const }) });
    const great = greatNote(store, selected);
    if (great) tags.push({ text: great, tone: store.greats.get(selected)!.hurt ? 'warn' : 'good' });
    const wild = store.wild.get(selected);
    const unrest = store.unrest.get(selected);
    if (unrest?.worlds) tags.push({ text: 'has risen: its worlds must be besieged', tone: 'danger' });
    else if (unrest && holder?.id === me.id) tags.push(feeling(store, selected)!);
    const wildness = wild ? wildNote(wild) : null;
    if (wildness) tags.push({ text: wildness, tone: 'warn' });
    if (store.raided(selected).length > 0) tags.push({ text: 'raiders have stopped a freighter here', tone: 'danger' });
    if (raiders.loot) tags.push({ text: `the raiders' den holds ${stockWords(raiders.loot)}`, tone: 'good' });
    const threat = threatTo(store, selected, friendly);
    if (threat) tags.push({ text: threatNote(threat), tone: threat.wouldHold ? 'warn' : 'danger' });
    const doom = doomAt(store, selected);
    if (people && dimmed(store, selected)) tags.push({ text: 'every lamp there is out, and nobody answers' });
    if (doom) tags.push({ text: doomNote(doom), tone: doom.breakers === null ? 'warn' : 'danger' });
    const reach = reachNote(store, selected);
    if (reach && holder?.id !== me.id) tags.push({ text: reach.text, tone: reach.far ? 'danger' : 'warn' });
    const friends = people && people.stance !== 'ally' && !dimmed(store, selected) ? friendsNote(store, routeGraph, selected) : null;
    if (friends) tags.push({ text: friends });
    if (me.raid?.system === selected) tags.push({ text: me.raid.here ? (me.raid.rebels ? 'rebels are fighting to free it' : 'raiders are breaking in') : `${me.raid.rebels ? 'rebels' : 'raiders'} in ${formatCountdown(Math.max(0, me.raid.comesAt - store.now()))}`, tone: 'danger' });
    if (me.patrol?.system === selected) tags.push({ text: me.patrol.fighting ? 'you are fighting a patrol here' : 'a patrol holds your ships here', tone: 'danger' });
    panel.setCall(callState(store, selected));
    panel.setAbandon(holder?.id === me.id && me.capital !== selected ? { enabled: !store.contested(selected) && me.raid?.system !== selected, why: store.contested(selected) ? 'Not while enemies are here' : 'Its people have it back, and bear you no grudge. What you built stays behind.' } : null);
    panel.setGreat(greatPanel(store, selected, friendly));
    panel.setPirate(store.natives ? pirateChoice(store, selected) : null);
    panel.setOwner({ text: who, color: lair !== null ? store.players.get(lair)?.color ?? RAIDER_COLOR : raided ? RAIDER_COLOR : holder?.color ?? null, stats, tags });

    const fleet = store.myShips;
    refitting = closeUp && !closeUp.signal ? chosenShips()[0] ?? null : selectedShip;
    const ship = fleet.find((s) => s.id === refitting);

    // The relic resting here, and what the selected ship, if it is docked here, can do about one.
    const resting = store.relicAt(selected);
    if (!resting) panel.setRelic(null);
    else {
      const kind = relicKind(resting.id);
      panel.setRelic({ name: `${kind.name} rests here`, text: `${kind.effect} ${wielderText(store, resting)}` });
    }
    const cargo = ship ? store.cargoOf(ship.id) : null;
    const dockedHere = ship !== undefined && !ship.journey && ship.at === selected;
    const the = (name: string) => name.replace(/^The/, 'the');
    if (dockedHere && cargo) panel.setRelicMove(resting ? { label: 'Another relic rests here', enabled: false } : { label: `Set ${the(relicKind(cargo.id).name)} down here`, enabled: true });
    else if (dockedHere && resting && !store.piracy.mine) panel.setRelicMove(holder?.id === me.id ? { label: `Take ${the(relicKind(resting.id).name)} aboard`, enabled: true } : { label: `Hold this system to take ${the(relicKind(resting.id).name)}`, enabled: false });
    else panel.setRelicMove(null);

    const going = leavingFor(selected);
    const course = closeUp ? null : courseTo(selected);
    showCourse(course);
    if (fleet.length === 0) panel.setSend(null);
    else if (going.length === 0) panel.setSend({ label: ship?.journey ? 'On the way' : 'Already here', enabled: false });
    else panel.setSend({ label: `Send ${going.length === 1 ? 'ship' : `${going.length} ships`}${course ? ` · ${formatCountdown(course.ms)}` : ''}`, enabled: true });

    const credits = store.myCredits;
    // Ships can be built and refitted at an ally's system as well as your own, and by peoples who are allies.
    const builders = people?.stance === 'ally' ? people : null;
    const den = lair === me.id;
    const yard = den || builders !== null || (holder !== undefined && friendly(holder.id, selected) && supply !== 'dark');
    // Ships being built count towards the fleet already.
    const count = store.myFleetSize;
    const size = store.myFleetWorth;
    // A flagship takes a great yard of one's own, and there is only ever one.
    const slips = store.greats.get(selected);
    const slip = holder?.id === me.id && supply !== 'dark' && slips?.kind === 'yard' && greatInAction(slips);
    if (chosenFit === 'flagship' && !slip) chosenFit = 'cutter';
    if (chosenFit === 'rigger' && (!store.natives || me.pirate)) chosenFit = 'cutter';
    const flagship = chosenFit === 'flagship';
    // Ships are built only where there is a shipyard, though they can be refitted without one.
    const builds = den || builders !== null || flagship || (yard && store.shipyardAt(selected));
    const afloat = [...fleet, ...store.myBuilds].some((other) => other.fit === 'flagship');
    const cap = store.fleetCapOf(me.id);
    // Riggers are counted by themselves, and take no room in the fleet.
    if (chosenFit === 'rigger' && !builds) chosenFit = 'cutter';
    const rigger = chosenFit === 'rigger';
    const riggers = store.myRiggers;
    const rigged = riggers.length + store.myBuilds.filter((build) => build.fit === 'rigger').length;
    const mostRiggers = rigLimit(store.systemsOf(me.id));
    const offersRigger = builds && store.natives && !me.pirate;
    const full = rigger ? rigged >= mostRiggers : size >= cap;
    const ordered = store.queueOf(me.id, selected);
    const refittable = yard && dockedHere;
    const contested = store.contested(selected);
    const ifClear = (state: { label: string; enabled: boolean }) => (contested ? { label: `${state.label.split(' · ')[0]!} · enemies are here`, enabled: false } : state);
    const name = FITS[chosenFit].name;
    // A den builds anything its pirate has the stuff for.
    const goods = den ? {} : store.goodsAt(selected);
    // Some kinds need something added to the shipyard. Peoples build what they live by.
    const canBuild = (fit: Fit): boolean => den || (builders ? peopleBuild(store.economyAt(selected), fit) : store.partFor(selected, fit));
    const possible = canBuild(chosenFit);
    // What it takes besides credits, and what of that is missing.
    const stuff = store.natives ? FIT_STOCK[chosenFit] : {};
    const missing = lacking(store, stuff);
    const withStuff = priceText(stuff) ? `, ${priceText(stuff)}` : '';
    if (!yard || ((full && !(offersRigger && (rigged < mostRiggers || rigger)) || (!builds && !slip)) && !refittable)) panel.setFits(null);
    else {
      fitSource = possible ? null : [...store.holdings].find(([id, owner]) => owner === me.id && store.supplyOf(id) !== 'dark' && store.shipyardAt(id) && store.partFor(id, chosenFit))?.[0] ?? null;
      const part = FIT_PART[chosenFit];
      const lack = !part ? '' : builders ? `The people here cannot build a ${name}.` : `Needs ${oneOf(part)}${holder?.id !== me.id ? '.' : partRoom(systemDetail(data.seed, data.systems[indexById.get(selected)!]!), works) === 0 ? ', which takes a city of level 2 on the main world.' : ', added to the shipyard here.'}`;
      panel.setFits({
        chosen: chosenFit,
        rigger: offersRigger,
        flagship: slip,
        keep: me.pirate || !store.natives ? '' : rigger ? `You have ${riggers.length} of the ${mostRiggers} you can have${riggers.length > 0 ? `, ${riggers.filter((one) => !one.job).length} free` : ''}.` : flagship ? `Counts as ${FLAGSHIP_WORTH} ships, to keep and towards the most you can have.` : shipUpkeepText(size, store.pace),
        possible: canBuild,
        need: possible ? (missing.length > 0 ? `You still need ${inWords(missing)} for a ${name}.` : null) : lack,
        source: fitSource ? `Show ${store.nameOfSystem(fitSource)}` : null,
      });
    }
    // Without a shipyard here, the way to one.
    const step = yard && !builds ? yardStep(store, data.seed, data.systems[state.selected]!) : null;
    panel.setQueue(ordered.map((build) => {
      const { left, held, queued } = store.buildState(build);
      return { id: build.id, fit: build.fit, refund: priceText({ ...stockRefund(FIT_STOCK[build.fit]), credits: cancelRefund(build) }), locked: build.locked, text: queued ? 'waiting' : held === 'dark' ? 'finished, held until supplied' : held === 'enemy' ? 'finished, held while enemies are here' : `ready in ${formatCountdown(left)}` };
    }), ordered.some((build) => build.locked) ? 'You have cancelled one ship. The rest cannot be cancelled until the enemy ships leave.' : ordered.length > 1 && store.enemiesAt(selected) ? 'Enemy ships are here, so you can cancel only one of these until they leave.' : step ? step.why || null : null);
    if (!yard) panel.setBuild(null);
    else if (!builds) panel.setBuild(step);
    else if (full) panel.setBuild({ label: rigger ? 'You have all the Riggers you can' : 'Fleet is full', enabled: false });
    else {
      const cost = flagship ? FLAGSHIP_CREDITS : rigger ? RIGGER_CREDITS : shipPrice(count, builders?.craft ?? null, goods, chosenFit);
      if (flagship && afloat) panel.setBuild({ label: 'You have a flagship already', enabled: false });
      else if (flagship && size + FLAGSHIP_WORTH > cap) panel.setBuild({ label: `No room: a flagship counts as ${FLAGSHIP_WORTH} ships`, enabled: false });
      else panel.setBuild(ifClear({ label: `${ordered.length > 0 ? 'Queue' : 'Build'} a ${name} · ${cost} credits${withStuff} · ${formatCountdown((flagship ? FLAGSHIP_MS : den ? DEN_BUILD_MS : populations.get(selected)!.buildMs) * store.myPace)}`, enabled: possible && missing.length === 0 && credits >= cost }));
    }
    if (!refittable || ship.fit === chosenFit || flagship || rigger || ship.fit === 'flagship') panel.setRefit(null);
    else {
      const which = fleet.length > 1 ? `the ${FITS[ship.fit].name}` : 'your ship';
      const cost = store.hasUse(selected, 'drydock') ? 0 : refitPrice(builders?.craft ?? null, goods, chosenFit);
      panel.setRefit(ifClear({ label: `Refit ${which} as a ${name} · ${cost} credits${withStuff}`, enabled: possible && missing.length === 0 && credits >= cost }));
    }
    panel.setRepair(null);
    panel.setScan(holder?.id === me.id && !store.enemiesAt(selected) ? scanStep(store, data.seed, data.systems[state.selected]!) : null);
    panel.setRun(holder?.id === me.id && store.natives ? runOf(selected, works) : null);
    if (holder?.id !== me.id) {
      panel.setFortify(null);
      panel.setCapital(null);
      return;
    }
    if (me.capital === selected) panel.setCapital(null);
    else if (me.capital === null) panel.setCapital(ifClear({ label: 'Plant your capital here', enabled: true }));
    else if (supply === 'dark') panel.setCapital({ label: 'Gone dark: link it up to use it', enabled: false });
    else panel.setCapital(ifClear({ label: `Move capital here · ${RELOCATE_COST} credits`, enabled: credits >= RELOCATE_COST }));
    if (supply === 'dark') {
      panel.setFortify(null);
      return;
    }
    const hulls = store.batteryHulls.get(selected);
    if (hulls) {
      const cost = repairCost(hulls, goods);
      panel.setRepair(ifClear({ label: `Repair defences · ${cost} credits`, enabled: credits >= cost }));
    }
    if (level >= MAX_DEFENCE) panel.setFortify({ label: 'All the defences it can have', enabled: false });
    else {
      const cost = fortifyCost(store.defenceLevelsOf(me.id), goods);
      panel.setFortify(ifClear({ label: `Add defences · ${cost} credits`, enabled: credits >= cost }));
    }
  }

  /** What the details of a system of this player's say of who runs it and what it builds by itself, if there is anything to decide. */
  function runOf(system: string, works: readonly Work[]): Parameters<typeof panel.setRun>[0] {
    const capital = store.me?.capital === system;
    const served = store.governorAt(system);
    const city = works.some((work) => work.kind === 'city' && work.level > 0);
    const could = city && (courtFull(store) === null || store.myGovernors.length > 0);
    const governor = served ? { label: served.name, text: `${STRENGTH_INFO[served.strength].name}, ${mood(served.loyalty)}. ${governorText(served.strength)}` } : could ? { label: 'Appoint a governor', text: '' } : null;
    const roles = capital ? [] : rolesAt(data.seed, data.systems[indexById.get(system)!]!);
    const role = store.works.get(system)?.role ?? null;
    return governor || roles.length > 0 ? { governor, roles, role, plan: role && planOf(store, data.seed, data.systems[indexById.get(system)!]!, role) } : null;
  }

  /** When each alliance now breaking reaches each system, worked out once per break. */
  const riftSweeps = new Map<string, Float64Array>();
  function riftAt(riftId: string): Float64Array | null {
    const rift = store.rifts.get(riftId);
    if (!rift) return null;
    let at = riftSweeps.get(riftId);
    if (!at) {
      const hours = travelHoursFrom(routeGraph, rift.origin);
      if (!hours) return null;
      // As on the server: anywhere that cannot be reached counts as the furthest that can.
      const furthest = hours.reduce((max, h) => (Number.isFinite(h) && h > max ? h : max), 0);
      at = hours.map((h) => riftReachesAt(rift, Number.isFinite(h) ? h : furthest, store.pace));
      riftSweeps.set(riftId, at);
    }
    return at;
  }

  /** Tells the map what is spreading across it: every alliance breaking. */
  function updateFronts(): void {
    const fronts: Front[] = [];
    for (const id of riftSweeps.keys()) {
      if (!store.rifts.has(id)) riftSweeps.delete(id);
    }
    if (store.link === 'online') {
      for (const rift of store.rifts.values()) {
        const at = riftAt(rift.id);
        const start = indexById.get(rift.origin);
        if (!at || start === undefined) continue;
        const name = (id: string) => (id === store.you ? 'you' : store.players.get(id)?.name ?? 'a pilot');
        const label = `${name(rift.by)} broke with ${name(rift.with)} here`;
        fronts.push({ at, origin: start, color: RIFT_COLOR, label: label[0]!.toUpperCase() + label.slice(1) });
      }
    }
    events.fronts = fronts;
  }

  /**
   * Works out which systems this player's capital supplies, for the lines the
   * map draws between them, and where enemy ships sit on that supply.
   */
  function friendly(id: string, system: string): boolean {
    if (id === store.you || store.relation(id) === 'ally') return true;
    // Someone whose alliance with this player is breaking is still a friend where the break has not arrived.
    const rift = store.riftWith(id);
    const at = rift && riftAt(rift.id);
    return at ? store.now() < (at[indexById.get(system) ?? -1] ?? 0) : false;
  }

  function updateSupply(): void {
    const me = store.link === 'online' ? store.me : null;
    events.blockades = [];
    if (!me || me.capital === null || store.holdings.get(me.capital) !== me.id) {
      ships.supplyLinks = [];
      store.line = { systems: new Set(), goods: {} };
      return;
    }
    const blockaded = new Map<string, string>();
    const guarded = new Set<string>();
    for (const ship of store.ships.values()) {
      if (ship.journey) continue;
      if (store.heldOff(ship.owner, ship.at)) continue;
      if (friendly(ship.owner, ship.at)) guarded.add(ship.at);
      else blockaded.set(ship.at, ship.owner);
    }
    // A friendly ship there holds the way open.
    for (const system of guarded) blockaded.delete(system);
    // Peoples who are allies pass supply on too.
    const allies = new Set(store.alliedPeoples);
    const held = (system: string) => {
      const holder = store.holdings.get(system);
      return holder !== undefined ? friendly(holder, system) : allies.has(system);
    };
    const tree = supplyTree(graphNow(), me.capital, held, (system) => blockaded.has(system));
    // The Lantern supplies from where it rests, as a second capital would.
    const lantern = store.relics.get('lantern');
    if (lantern && lantern.carrier === null && store.holdings.get(lantern.at) === me.id) {
      for (const [system, from] of supplyTree(graphNow(), lantern.at, held, (system) => blockaded.has(system))) {
        if (!tree.has(system)) tree.set(system, from);
      }
    }
    store.line = supplyLine(new Set(tree.keys()), store.economyAt, (system) => store.holdings.get(system) === me.id || allies.has(system));
    ships.supplyLinks = [...tree].filter(([, from]) => from !== null).map(([to, from]) => [indexById.get(to)!, indexById.get(from!)!] as const);
    for (const [system, owner] of blockaded) {
      const index = indexById.get(system);
      if (index !== undefined && held(system)) events.blockades.push({ index, color: store.players.get(owner)?.color ?? RIFT_COLOR });
    }
  }

  store.subscribe(() => {
    // Keep ships chosen, whatever becomes of those that were.
    choose(chosen);
    // Supply first: what can be built, and for how much, follows from it.
    updateSupply();
    updateOrders();
    updateFronts();
    updateStandoff();
  });
  // What there is to hear and see of the Tide besides what the screen says: see omens.ts.
  const horns = new HornWatch();
  /** How dark it is where the player is looking. */
  let dusky = 0;
  function updateOmens(): void {
    const { out, spread } = lampsOut(store);
    const origin = store.tide?.origin ?? null;
    galaxy.shade(origin === null ? null : indexById.get(origin) ?? null, 0.25 + 0.75 * spread, new Set([...out].map((id) => indexById.get(id)!)));
    stain.set(spreadOf(store));
    const here = closeUp ? data.systems[closeUp.index]! : store.home;
    for (const horn of horns.hear(store)) {
      const at = horn.from === null ? null : store.placeOf(horn.from);
      // Inside a system it comes from the way it lies as the view is turned; on the map, from where it is across it.
      let right = at && here ? (at.gx - here.gx) / 12 : 0;
      if (closeUp && at && here && (at.gx !== here.gx || at.gy !== here.gy)) right = seenRight(systemCamera, at.gx - here.gx, at.gy - here.gy);
      sound.play('horn', hornSound(horn, right));
    }
    if (!closeUp) return;
    const { id } = data.systems[closeUp.index]!;
    const dusk = duskAt(store, id, out);
    dusky = dusk.dark;
    const from = dusk.from === null ? null : store.placeOf(dusk.from);
    const free = store.natives && !closeUp.signal && !store.holdings.has(id) && !store.wild.has(id);
    closeUp.view.darken(closeUp.signal ? Math.min(0.5, dusk.dark) : dusk.dark, from && here && dusk.from !== id ? { x: from.gx - here.gx, z: from.gy - here.gy } : null, !free ? 'none' : out.has(id) ? 'out' : 'lit');
  }
  store.subscribe(updateOmens);
  // What is heard under everything else, and what calls from far off now and then: see ambience.ts.
  const ear = new StaticEar(data.seed, (system) => store.near(system), {
    last: () => {
      try {
        return Number(localStorage.getItem(keyed('atlas.called'))) || null;
      } catch {
        // Blocked storage: rather never than too often.
        return Infinity;
      }
    },
    called: (at) => {
      try {
        localStorage.setItem(keyed('atlas.called'), String(at));
      } catch {
        // Not kept.
      }
    },
  });
  let callsAt = 0;
  function updateAmbience(): void {
    const here = closeUp && { system: data.systems[closeUp.index]!, signal: closeUp.signal ? closeUp.place.id : null };
    const flown = here && store.field?.system === closeUp!.place.id ? [...store.field.units.values()].filter(({ id, owner }) => owner === store.you && store.ships.has(id)) : [];
    const around = aroundOf(store, here, flown, closeUp ? dusky : 0, closeUp !== null && troubleAt(closeUp.place.id), data.seed);
    sound.background(levelsFor(around));
    const now = performance.now();
    const call = farOff(around, Math.random());
    if (call === null || callsAt === 0) callsAt = now + 1000 * (call?.in ?? 40);
    else if (now >= callsAt) {
      if (sound.wants === 'on') sound.play(call.name, { gain: call.gain, pan: Math.random() * 1.4 - 0.7, rate: 0.84 + 0.3 * Math.random() });
      callsAt = now + 1000 * call.in;
    }
    if (!closeUp || closeUp.place.id !== store.field?.system) return;
    const name = ear.hear(store);
    if (!name) return;
    fieldLayer.whisper = { ...name, at: now };
    sound.play(soundOfName(name.text), { gain: 0.5, rate: 0.94 + 0.12 * Math.random() });
  }
  // Credits grow between messages, so what is affordable changes on its own;
  // so do the Tide's countdown and how far a break has spread.
  setInterval(() => {
    updateSupply();
    updateOrders();
    updateFronts();
    updateOmens();
    updateAmbience();
    // Clocks run in these too, while the Tide is about.
    if (store.tide?.strikes.length) {
      updateStandoff();
      updateField();
    }
  }, 500);

  /** Opens the card of a signal on the map, or closes it. */
  function chooseSignal(id: string | null): void {
    ships.signal = id;
    if (id) {
      heeded.add(id);
      ships.freighter = null;
    }
    el('dock').dispatchEvent(new Event('refresh'));
  }
  /** Signals this player has looked at, which need no alert any more. */
  const heeded = new Set<string>();

  /** Shows a signal on the map with its card, or the system near it if it has faded. */
  function goToSignal(id: string, base: number): void {
    if (closeUp) return exitSystem(() => goToSignal(id, base));
    const signal = store.signals.get(id);
    const at = signal && ships.spot(signal, signal.base, new THREE.Vector3());
    if (!at) return select(base, true);
    if (sheetsBelow()) popovers.close();
    select(-1);
    chooseSignal(id);
    rig.flyTo(at, Math.min(rig.distance, 60));
  }

  /** Sends the ships chosen to a signal. */
  function explore(id: string): void {
    const going = store.myShips.filter((ship) => chosen.has(ship.id) && signalAhead(ship.journey, store.now())?.id !== id);
    if (going.length > 0) game.explore(going.map((ship) => ship.id), id);
  }

  /** Opens the card of a freighter on the map, or closes it. */
  function chooseFreighter(id: string | null): void {
    ships.freighter = id;
    if (id) ships.signal = null;
    el('dock').dispatchEvent(new Event('refresh'));
  }

  const flyToShip = (shipId: string | undefined) => {
    const ship = shipId ? store.ships.get(shipId) : undefined;
    const position = ship && ships.worldPosition(ship, store.now());
    if (position) rig.flyTo(position, Math.min(rig.distance, 90));
  };

  const keyed = (name: string) => (profile ? `${name}.${profile}` : name);
  /** What this browser keeps under a name: null if there is nothing, or it keeps nothing. */
  const kept = (key: string): string | null => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  };
  const keep = (key: string, value: string): void => {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Not remembered, then.
    }
  };
  /** Plays over the map, so it waits until there is one to play over. */
  const prologue = setupPrologue(store, rig, data.systems.map((system) => system.id), (system) => galaxy.positions[indexById.get(system) ?? -1] ?? null, keyed('atlas.prologue'), {
    onStart() {
      popovers.close();
      select(-1);
    },
    onEnd() {
      const home = store.me?.capital ?? store.myShips[0]?.at;
      if (home) rig.flyTo(galaxy.positions[indexById.get(home)!]!, 60);
    },
  });
  el('bookPrologue').addEventListener('click', () => {
    el<HTMLDialogElement>('handbook').close();
    if (closeUp) exitSystem(() => prologue.play());
    else prologue.play();
  });
  const atlas = { seed: data.seed, systems: data.systems, find: (id: string) => data.systems[indexById.get(id) ?? -1], graph: graphNow };
  const follow = (lead: Lead): void => {
    popovers.close();
    if (lead.kind === 'account') return openAccount();
    if (lead.kind === 'enter') return enterSystem(indexById.get(lead.system)!);
    if (lead.kind === 'show') {
      if (lead.send) {
        choose(store.myShips.filter((ship) => !ship.journey && !ship.claim).map((ship) => ship.id));
        showChosen();
      }
      return go(lead.system);
    }
    if (lead.kind === 'signal') return goToSignal(lead.id, indexById.get(store.signals.get(lead.id)?.base ?? '') ?? -1);
    const freighter = store.freighters.get(lead.id);
    const position = freighter && ships.worldPosition(freighter, store.now());
    if (!position) return;
    select(-1);
    chooseFreighter(lead.id);
    rig.flyTo(position, Math.min(rig.distance, 60));
  };
  /** What there is to answer near the player. Working it out plans a journey for every place they have ships, so it is kept for a moment. */
  let called: { at: number; list: Dispatch[] } = { at: -Infinity, list: [] };
  const dispatches = (): Dispatch[] => {
    if (Date.now() - called.at > 400) called = { at: Date.now(), list: dispatchesFor(store, atlas, friendly) };
    return called.list;
  };
  const answer = (dispatch: Dispatch): void => {
    heeded.add(dispatch.key);
    if (dispatch.lead.kind === 'signal') heeded.add(dispatch.lead.id);
    follow(dispatch.lead);
  };
  const coach = setupCoach(store, atlas, keyed('atlas.guide'), keyed('atlas.tutorial'), {
    selected: () => (state.selected >= 0 ? data.systems[state.selected]!.id : null),
    inside: () => (closeUp ? closeUp.signal ?? closeUp.place.id : null),
    ground: () => (closeUp ? groundHere().ground : null),
    onLead: follow,
    pressed: () => alertsOf(store, friendly, (signal) => heeded.has(signal), dispatches()).some(({ tone }) => tone === 'danger'),
    // Somebody who follows a link to a system wants to see that.
    onNewcomer: () => void (closeUp || state.selected >= 0 || prologue.offer()),
  });

  const paint = setupPaint(store, (livery) => game.paint(livery));
  for (const id of ['paintBtn', 'sysPaint']) el(id).addEventListener('click', () => paint.open(store.ships.get(closeUp ? chosenShips()[0] ?? '' : selectedShip ?? '')?.fit));

  setupHomecoming(store, {
    onGo: (system) => go(system),
    alerts: () => alertsOf(store, friendly, (signal) => heeded.has(signal), dispatches()),
    ways: () => (coach.learning() ? [] : waysOn(store, atlas)),
    onAlert: ({ system, enter }) => (enter ? enterSystem(indexById.get(system!)!) : go(system!)),
    onWay: ({ lead }) => lead && follow(lead),
    onRead() {
      store.haveRead();
      game.read();
    },
  });
  setupDispatches(store, dispatches, () => coach.learning(), answer);
  const story = setupStory(store, data, {
    onPublish: (fragment) => game.publish(fragment),
    onShare: (fragment, to) => game.share(fragment, to),
    onBack(ending) {
      game.back(ending);
      // Whoever has chosen needs no more telling.
      if (store.season?.heart) heeded.add(store.season.heart.signal);
    },
    onOnward: () => game.onward(),
    onPast: (season) => game.past(season),
    onRelic: (system) => go(system),
    onShow: (signal) => goToSignal(signal, indexById.get(store.signals.get(signal)?.base ?? '') ?? -1),
  });
  el('sysChoose').addEventListener('click', () => story.open('heart'));
  const showFallen = setupFallen(store, data, { onRestart: () => game.restart(), onDen: (system) => (game.den(system), go(system)) });
  const court = setupCourt(store, {
    onAppoint: (at, name) => game.appoint(at, name),
    onPost: (governor, at) => game.post(governor, at),
    onAnswer: (governor, choice) => game.answer(governor, choice),
    onGovern: (governor, act) => game.govern(governor, act),
    onSeen: (as) => heeded.add(as),
  });

  /** Set while the close-up is showing. */
  let closeUp: { view: SystemView; index: number; place: StarSystem; signal: string | null; focus: number; hover: number; belt: Belt | null; scan?: { body: number; share: number } | null } | null = null;

  const popovers = setupPopovers();
  /** Shows a system on the map with its details, out from under the panel that led there if that covers the map. */
  const go = (system: string): void => {
    if (closeUp) {
      popovers.close();
      return exitSystem(() => go(system));
    }
    if (sheetsBelow()) popovers.close();
    select(indexById.get(system)!, true);
  };
  setupTidePanel(store, friendly, go, () => sound.play('count', { gain: 0.5 }));
  setupLetters(store, { onAnswer: (letter, choice) => game.writeBack(letter, choice), onRead: () => game.readLetters(), onGo: go });
  setupHud(data, store, {
    learning: () => coach.learning(),
    onRename: (name) => game.rename(name),
    chosen: () => chosen,
    onChoose(ids, fly) {
      choose(ids);
      showChosen();
      if (fly) flyToShip(selectedShip ?? undefined);
    },
    onGo: go,
    place: () => (closeUp ? closeUp.signal ?? closeUp.place.id : null),
    onEnter: (system) => enterSystem(indexById.get(system)!),
    friendly,
    onFind: (playerId) => flyToShip(store.shipsOf(playerId)[0]?.id),
    selectedSystem: () => (state.selected >= 0 ? data.systems[state.selected]!.id : null),
    onPact(playerId) {
      const relation = store.relation(playerId);
      if (relation === 'none' || relation === 'invited') game.ally(playerId);
      else if (relation === 'offered') game.unally(playerId);
      else {
        // A break starts where this player is: the selected system if they are
        // there, else where the selected ship is docked, else their capital.
        const docked = store.myShips.filter((s) => !s.journey);
        const present = (id: string | null | undefined) => id != null && (store.holdings.get(id) === store.you || docked.some((s) => s.at === id));
        const chosen = state.selected >= 0 ? data.systems[state.selected]!.id : null;
        const flagship = docked.find((s) => s.id === selectedShip)?.at;
        const origin = [chosen, flagship, store.me?.capital, docked[0]?.at].find(present);
        if (origin) game.unally(playerId, origin);
        else store.setNotice('Dock a ship or hold a system first: a break has to start somewhere you are.');
      }
    },
    onDecline: (playerId) => game.unally(playerId),
    onAbandon: (system) => game.abandon(system),
    onPatrol: (act) => game.patrol(act),
    freighter: () => ships.freighter,
    onCloseFreighter: () => {
      chooseFreighter(null);
      chooseSignal(null);
    },
    signal: () => ships.signal,
    heeded: (signal) => heeded.has(signal),
    dispatches,
    onDispatch(key) {
      const dispatch = dispatches().find((one) => one.key === key);
      if (dispatch) answer(dispatch);
    },
    onSignal: (id) => goToSignal(id, indexById.get(store.signals.get(id)?.base ?? '') ?? -1),
    onGovernor: (id) => court.show(id),
    onEnterSignal: enterSignal,
    onStory: (what) => story.open(what),
    tripTo(signal, going) {
      // As the server reckons it: along the lanes to the system nearest to it, then straight out.
      if (going.some((ship) => ship.journey)) return null;
      const compass = store.relicsOf(store.you!).some((relic) => relic.id === 'compass') ? COMPASS_TIME : 1;
      const base = routeGraph.index.get(signal.base)!;
      const out = hopHours('open', Math.hypot(routeGraph.x[base]! - signal.gx, routeGraph.y[base]! - signal.gy)) * MS_PER_TRAVEL_HOUR;
      // The first to arrive is what counts, since the others may come too late without them.
      return Math.min(...[...new Set(going.map((ship) => ship.at))].map((at) => {
        const pace = store.myPace * compass * Math.max(...going.filter((ship) => ship.at === at).map((ship) => FITS[ship.fit].travel));
        const relay = store.hasUse(at, 'relay') ? RELAY_TIME : 1;
        if (at === signal.base) return out * pace * relay;
        return (planJourney(graphNow(), at, signal.base, 0, store.blockades, pace * relay)?.stops.at(-1)!.at ?? Infinity) + out * pace;
      }));
    },
    onExplore: explore,
    onEscort(home) {
      for (const ship of chosen) game.order(ship, 'escort', home);
    },
    onRob: (freighter) => game.rob([...chosen], freighter),
    onRaid: (freighter) => game.raid(freighter),
    onFallen: showFallen,
    onOrder(order) {
      const picked = state.selected >= 0 ? data.systems[state.selected]!.id : null;
      if (order === 'escort') {
        const home = escortable(store, store.myShips.filter((ship) => chosen.has(ship.id)), picked);
        for (const ship of chosen) if (home) game.order(ship, 'escort', home);
        return;
      }
      const to = order === 'patrol' ? picked ?? undefined : undefined;
      for (const ship of store.myShips) {
        // One that is already where a patrol would run to has nowhere to go from there.
        if (chosen.has(ship.id) && !(to && !ship.journey && ship.at === to)) game.order(ship.id, order, to);
      }
    },
    onWatch: () => game.watch(store.now()),
  });

  setupChronicle(store, profile ? `atlas.chronicle.${profile}` : 'atlas.chronicle', (entry) => {
    // Go to where it happened, or failing that to whoever it was about.
    const index = entry.system ? indexById.get(entry.system) : undefined;
    if (index !== undefined) go(entry.system!);
    else if (entry.who) flyToShip(store.shipsOf(entry.who)[0]?.id);
  });

  setupSearch(data, (system) => select(indexOf(system), true));

  // --- Star-system close-up ------------------------------------------------

  const fade = el('fade');

  /** Runs `swap` behind a fade to black, or at once with reduced motion. */
  function crossFade(swap: () => void, instant = false): void {
    if (instant || reducedMotion) return swap();
    fade.classList.add('on');
    setTimeout(() => {
      swap();
      requestAnimationFrame(() => fade.classList.remove('on'));
    }, FADE_MS);
  }

  const systemPanel = setupSystemPanel({
    onBack: () => exitSystem(),
    onFocus: (body) => {
      // Choosing the world whose card is open closes it and goes back to seeing it all.
      if (closeUp?.focus === body && worldCard.showing) {
        worldCard.close();
        return focusBody(-1);
      }
      focusBody(body);
      openWorld(body);
    },
    onOrbit: () => {
      lookAtOrbit();
      openWorld(ORBIT);
    },
    onRelic: () => {
      if (!closeUp || closeUp.signal) return;
      lookAt(relicPost(data.seed, closeUp.place), RELIC_SIZE * 4.4);
      openWorld(RELIC);
    },
  });

  /** Whether panels are sheets along the bottom, as on a phone held upright, and not at the sides. As in the styles. */
  const sheetsBelow = () => innerWidth <= 640 && !(innerHeight <= 500 && innerWidth >= 500);

  /** The part of the screen between what is along the top and the bottom of the system view, and how much of its width is clear of what is at the sides. */
  function clearSpace(): { top: number; bottom: number; across: number } {
    const dock = el('sysFlight');
    const beside = sheetsBelow() || innerHeight <= 500 ? 0 : (el('mission').offsetWidth + 24) * 2;
    // Upright on a phone, what there is to do is right across the top.
    // Or the card of a world, which goes over that.
    const card = el<HTMLDialogElement>('world');
    const top = 60 + (sheetsBelow() ? Math.max(Math.min(innerHeight * 0.4, el('mission').offsetHeight), card.open ? card.offsetHeight : 0) : 0);
    return { top, bottom: innerHeight - (dock.hidden ? 0 : dock.offsetHeight + 14), across: Math.max(0.4, 1 - beside / innerWidth) };
  }

  /** How far to move the subject off the middle of the screen, to the middle of that. */
  function clearOfHud(): [right: number, up: number] {
    const { top, bottom } = clearSpace();
    return [0, (innerHeight - bottom - top) / 2];
  }

  /** Frames the whole system clear of the panel. */
  function systemOverview(): void {
    if (!closeUp) return;
    // Pull back far enough for the widest orbit to fit a narrow screen too.
    const fit = 1.15 / (Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * systemCamera.aspect * clearSpace().across);
    systemRig.home.dist = THREE.MathUtils.clamp(closeUp.view.extent * Math.max(2.2, fit), 90, 1000);
    systemRig.reset();
    systemRig.flyTo(new THREE.Vector3(), undefined, ...clearOfHud());
  }

  // --- Ships that have reached an enemy ---------------------------------------

  /** Whatever is hostile to this player at a system, side by side with their ships: in words, and as ids. Null if nothing is. */
  function foesAt(system: string): { text: string; ids: string[]; batteries: number; guards: number; fort: boolean } | null {
    // A patrol comes first, and is no matter for a fight until this player says so.
    const patrol = store.me?.patrol;
    if (patrol?.system === system) return patrol.fighting ? { text: `a patrol of ${patrol.left} ${patrol.left === 1 ? 'ship' : 'ships'}`, ids: [`patrol${patrol.size}`], batteries: 0, guards: 0, fort: false } : null;
    const fleets = new Map<string, Combatant[]>();
    const ids: string[] = [];
    const holder = store.holdings.get(system);
    const held = holder !== undefined && !friendly(holder, system) && store.you !== null && store.heldOff(store.you, system);
    const batteries = held && store.supplyOf(system) !== 'dark' ? store.defences.get(system) ?? 0 : 0;
    const guards = held ? store.guardsAt(system) : 0;
    const fort = held && store.stationAt(system, 'fortress');
    if (batteries + guards + Number(fort) > 0) fleets.set(holder!, [...(fort ? ['fortress' as const] : []), ...Array<Combatant>(batteries).fill('battery'), ...Array<Combatant>(guards).fill(store.wardenKindAt(system))]);
    for (const ship of store.ships.values()) {
      if (ship.journey || ship.at !== system || friendly(ship.owner, system)) continue;
      fleets.set(ship.owner, [...(fleets.get(ship.owner) ?? []), ship.fit]);
      ids.push(ship.id);
    }
    const parts = [...fleets].map(([owner, force]) => `${store.players.get(owner)?.name ?? 'another pilot'}'s ${fleetText(force)}`);
    const wild = store.isWild(system) && store.wardensAt(system) > 0;
    if (wild || store.peopleAt(system)?.stance === 'enemy') {
      const guards = store.wardensAt(system);
      parts.push(`${guards} ${store.isWarlords(system) ? "of a warlord's" : wild ? 'wild' : 'hostile'} ${wardenNames(wardenKindOf(data.systems[indexById.get(system)!]!), guards)}`);
    }
    const risen = store.risenAt(system);
    if (risen) {
      parts.push(`${risen.length === 1 ? 'a world' : `${risen.length} worlds`} in revolt, and the ships ${risen.length === 1 ? 'it sends' : 'they send'} out`);
      ids.push('risen');
    }
    const warlords = store.warlordsFort(system);
    if (warlords) parts.push('the fortress of a warlord');
    // Raiders leave pirates be, but not at the den of another.
    const lair = store.lairAt(system);
    if (!store.raidersAtPeace(system) && (store.raidersHold(system) || lair !== null)) parts.push(`${lair !== null ? `${store.players.get(lair)?.name ?? 'another pilot'}'s ` : ''}${fleetText(store.raiderForce(system))}`);
    const sack = store.me?.raid;
    if (sack?.here && sack.system === system) {
      parts.push(sack.rebels ? `${sack.left} ${sack.left === 1 ? 'ship' : 'ships'} come to free it` : fleetText(bandOf(sack)));
      ids.push(`raid${sack.comesAt}`);
    }
    return parts.length === 0 ? null : { text: inWords(parts), ids, batteries, guards, fort: fort || warlords };
  }

  /** A warning, for a free system still guarded, of the raiders who will come for it once its wardens are gone. */
  function raidersToCome(system: string): string {
    const { left, den } = store.raidersOf(system);
    if (store.raidersAtPeace(system) || store.holdings.has(system) || store.wardensAt(system) === 0 || (left === 0 && !den)) return '';
    const coming = left === 0 ? '' : left === 1 ? 'Once the wardens are gone, the raider in the outskirts will come in for the system. ' : `Once the wardens are gone, the ${left} raiders in the outskirts will come in for the system. `;
    return coming + (den ? 'There is a raider den to destroy too: it has guns, and more raiders inside. ' : '');
  }

  /** Ships, of either side, that this player has already seen to at the system they are at. */
  const seenTo = new Set<string>();
  let standoff: { system: string; ids: string[] } | null = null;
  /** Where ships were last left to fight, and the news before that: what comes after is how it went, or why it did not. */
  let leftAt: { system: string; before: number | undefined } | null = null;

  /** The strike the choice card is about, if it is about the Tide. */
  let tideCard: { key: string; system: string; empty: boolean } | null = null;

  /** What leaving ships to fight means. */
  const autoText = (count: number): string => (count === 1 ? 'it takes on everything there at once, to the end.' : 'they take on everything there at once. Once half are lost, the rest fall back to safety.');

  /** How leaving them to it would go, as near as anyone can tell beforehand, or null until the server has said. */
  function oddsText(system: string): { text: string; good: boolean } | null {
    const odds = store.odds?.system === system ? store.odds : null;
    if (!odds || !store.link || store.link !== 'online') return null;
    const { wins, left, of } = odds;
    const good = wins && left * 2 >= of;
    if (of === 1) return { text: wins ? 'Likely a win' : left > 0 ? 'Likely beaten back' : 'Likely lost', good };
    return { text: `Likely a ${wins ? 'win' : 'loss'}: ${left === of ? 'all' : left === 0 ? 'none' : `about ${left} of ${of}`} would ${wins || left === 0 ? 'survive' : 'get away'}`, good };
  }
  /** Asks after it, now and then, for as long as the choice is there. */
  let askedOdds = { system: '', at: 0 };
  function askOdds(system: string): void {
    if (store.link !== 'online' || (askedOdds.system === system && Date.now() - askedOdds.at < 3000)) return;
    askedOdds = { system, at: Date.now() };
    game.odds(system);
  }
  function showOdds(target: HTMLElement, system: string | null, lead = ''): void {
    if (system !== null) askOdds(system);
    const odds = system === null ? null : oddsText(system);
    target.hidden = odds === null;
    if (!odds) return;
    const text = `${lead}${lead ? odds.text.charAt(0).toLowerCase() + odds.text.slice(1) : odds.text}.`;
    if (target.textContent !== text) target.textContent = text;
    target.classList.toggle('good', odds.good);
  }

  /** Offers the choice that ships reaching an enemy bring: fly them, or leave them to it. Until it is made they wait out of reach. */
  function updateStandoff(): void {
    standoff = null;
    const mine = new Map<string, Ship[]>();
    if (store.link === 'online' && store.natives) {
      for (const ship of store.myShips) {
        if (ship.journey) seenTo.delete(`${ship.id}|${ship.at}`);
        else mine.set(ship.at, [...(mine.get(ship.at) ?? []), ship]);
      }
    }
    for (const [system, ships] of mine) {
      const foes = foesAt(system);
      const ids = foes ? [...ships.map((ship) => ship.id), ...foes.ids].map((id) => `${id}|${system}`) : [];
      if (!foes || ids.every((id) => seenTo.has(id))) continue;
      standoff = { system, ids };
      const name = data.systems[indexById.get(system)!]!.name;
      const holding = store.holdings.get(system) === store.you;
      el('standoffTitle').textContent = holding ? `Enemies at ${name}` : `Your ships have reached ${name}`;
      el('standoffText').textContent =
        `You have ${fleetText(ships.map((ship) => ship.fit))} there. Against you: ${foes.text}. ${raidersToCome(system)}` +
        `${holding ? '' : `${ships.length === 1 ? 'It waits' : 'They wait'} at the edge, out of reach. `}Take command to fly them yourself, or let them fight without you: ${autoText(ships.length)}`;
      break;
    }
    tideCard = standoff ? null : findTideCard();
    const news = standoff && leftAt?.system === standoff.system && store.news.at(-1)?.id !== leftAt.before ? store.notice : null;
    el('standoffNews').textContent = news ?? '';
    el('standoffNews').hidden = news === null;
    showOdds(el('standoffOdds'), standoff?.system ?? null, 'Without you, ');
    const shown = standoff !== null || tideCard !== null;
    el('standoff').hidden = !shown;
    el('standoffAuto').textContent = tideCard?.empty ? 'Leave it' : 'Let them fight';
    el('standoffFly').textContent = tideCard?.empty ? 'Go there' : 'Take command';
    document.body.classList.toggle('standing-off', shown);
  }

  /** Breakers gathering at a system this player holds, or has ships at and is a friend of: the same choice, but with a time limit. */
  function findTideCard(): typeof tideCard {
    if (store.link !== 'online' || !store.natives) return null;
    for (const { system } of store.tide?.strikes ?? []) {
      const threat = threatTo(store, system, friendly);
      const key = `tide ${store.tide!.n}|${system}`;
      if (!threat || threat.stage === 'coming' || seenTo.has(key)) continue;
      const mine = store.holdings.get(system) === store.you;
      if (!mine && !threat.ships.some((ship) => ship.owner === store.you)) continue;
      const name = data.systems[indexById.get(system)!]!.name;
      const there = defendersText(threat);
      el('standoffTitle').textContent = `${threat.strike.from ? 'A Breaker' : 'The Tide'} is at ${name}`;
      const when = threat.stage === 'in' ? 'They are attacking now.' : `They attack in ${formatCountdown(threat.left)}.`;
      const what = `${breakersText(threat.breakers)} ${threat.breakers === 1 ? 'has' : 'have'} gathered in its outskirts. ${when}`.replace('They attack', threat.breakers === 1 ? 'It attacks' : 'They attack').replace('They are', threat.breakers === 1 ? 'It is' : 'They are');
      el('standoffText').textContent =
        there === null
          ? `${what} Nothing defends the system, so it ${threat.strike.from ? 'takes something you built' : 'falls'} unless you get ships there or build defences first.`
          : `${what} You have ${there} there. Take command to fight it yourself, or leave them to it: ${threat.wouldHold ? 'by themselves they would hold.' : `by themselves they would not hold${threat.ships.length > 1 ? ', and half the ships would get away' : ''}.`}`;
      return { key, system, empty: there === null };
    }
    return null;
  }
  /** Notes that this player has seen to the ships in the card now shown. */
  function seeTo(): string | null {
    const system = standoff?.system ?? tideCard?.system ?? null;
    if (tideCard) seenTo.add(tideCard.key);
    for (const id of standoff?.ids ?? []) seenTo.add(id);
    updateStandoff();
    return system;
  }
  el('standoffClose').addEventListener('click', seeTo);
  el('standoffFly').addEventListener('click', () => {
    const system = seeTo();
    if (system) enterSystem(indexById.get(system)!);
  });
  // Not seen to: if they come back beaten, the choice is there again.
  el('standoffAuto').addEventListener('click', () => {
    // The Tide needs no answer: they fight it anyway when it comes in.
    if (!standoff) return void seeTo();
    leftAt = { system: standoff.system, before: store.news.at(-1)?.id };
    game.autofight(standoff.system);
  });
  el('sysPay').addEventListener('click', () => game.patrol('pay'));
  el('sysPatrolFight').addEventListener('click', () => game.patrol('fight'));
  el('sysTurnBack').addEventListener('click', () => game.patrol('back'));
  el('sysLeave').addEventListener('click', () => {
    const signal = closeUp && store.signals.get(closeUp.place.id);
    if (signal) game.move(shipsHere(), signal.base);
  });
  el('sysAutoFight').addEventListener('click', () => closeUp && game.autofight(closeUp.place.id));

  /** Opens a signal, where this player's ships are flown as they are in a system. */
  function enterSignal(id: string): void {
    const signal = store.signals.get(id);
    if (!signal) return;
    heeded.add(`there|${id}`);
    popovers.close();
    chooseSignal(null);
    enterSystem(indexById.get(signal.base)!, false, signal);
  }

  function enterSystem(index: number, instant = false, signal: Signal | null = null, then?: () => void): void {
    const system = signal ? placeOf(store, signal, data.systems[index]!) : data.systems[index]!;
    const detail = signal ? null : systemDetail(data.seed, system);
    // Dive towards the system while the screen fades.
    rig.flyTo((signal && ships.spot(signal, signal.base, new THREE.Vector3())) ?? galaxy.positions[index]!, 8);
    // Whoever is taken there to be shown something gets to see it at once.
    const relic = signal ? null : store.relicAt(system.id);
    const place = { system: system.id, signal: signal?.id ?? null, relic: relic?.id ?? null };
    const been = readEntered(kept(ENTERED_KEY));
    const entrance = instant || then || reducedMotion || store.link !== 'online' || troubleAt(system.id) ? null : entranceFor(been, place);
    const show = () => {
      fieldScene.group.removeFromParent();
      closeUp?.view.dispose();
      const view = detail ? buildSystemView(detail, { animate: !reducedMotion }) : buildSpaceView(hashString(system.id));
      fieldScene.clear();
      view.scene.add(fieldScene.group);
      closeUp = { view, index, place: system, signal: signal?.id ?? null, focus: -1, hover: -1, belt: detail && beltOf(detail) };
      popovers.close();
      rig.enabled = false;
      systemRig.enabled = true;
      // Keys held to move the map do not go on to fly the ships.
      flyKeys.clear();
      document.body.classList.add('in-system');
      worldCard.close();
      systemPanel.show(system, detail);
      updateSettled();
      systemOverview();
      store.clearField();
      fieldLayer.goal = null;
      picked.clear();
      rigPicked = null;
      seeking = true;
      newsRead = store.news.at(-1)?.id ?? newsRead;
      attackAskedAt = -Infinity;
      game.view(system.id);
      // The view is centred clear of the panel, so that has to be the size it will be.
      updateField();
      // With ships here, start over the main world, where they are flown.
      if (signal || store.myShips.some((ship) => store.isAt(ship, system.id))) commandView();
      systemRig.snap();
      updateOmens();
      state.selected = index;
      state.hover = -1;
      if (!signal) setParams({ system: system.id, view: 'system' });
      then?.();
    };
    if (!entrance) return crossFade(show, instant);
    keep(ENTERED_KEY, JSON.stringify(withEntered(been, place)));
    entrances.play({
      kind: entrance,
      name: system.name,
      color: detail ? `#${detail.stars[0]!.color.replace('#', '')}` : '#8fd8d0',
      sight: entrance === 'relic' ? relicKind(relic!.id).name : null,
      swap: show,
      onSight() {
        if (entrance === 'relic') {
          sound.play('relic', { gain: 0.9 });
          return gazeAt(relicPost(data.seed, system));
        }
        // It opens from further off, and closes in.
        systemRig.pullIn(2.1, 2.2);
      },
      onEnd() {
        gazing = false;
        systemRig.haste = HASTE;
        if (entrance === 'relic' && closeUp?.place.id === system.id) resetView();
      },
    });
  }

  /** Whether Breakers have gathered at a system, and it is not over yet. */
  const tideAt = (id: string): boolean => (comingTo(store.tide, id)?.breakers ?? 0) > 0;

  /** Whether anything is going on at a place that will not wait for this player to get there. */
  function troubleAt(id: string): boolean {
    if (store.enemiesAt(id) || store.me?.raid?.system === id || foesAt(id) !== null || tideAt(id)) return true;
    if (store.field?.system !== id) return false;
    const { units, shells, roused } = store.field;
    const mine = (unit: string | null) => unit !== null && units.get(unit)?.owner === store.you;
    return roused || shells.length > 0 || [...units.values()].some((unit) => unit.aim !== null && (mine(unit.id) || mine(unit.aim)));
  }
  const ENTERED_KEY = keyed('atlas.entered');
  const entrances = setupEntrance(el('entrance'), (kind) => sound.play('arrive', kind === 'signal' ? { gain: 0.55, rate: 1.7 } : { gain: 0.8 }), () => closeUp !== null && troubleAt(closeUp.place.id));
  /** Set while a relic is being looked at on arrival: the view goes slowly round it. */
  let gazing = false;
  /** Looks up at a relic from close by. */
  function gazeAt(at: { x: number; y: number }): void {
    if (!closeUp) return;
    closeUp.focus = -1;
    systemPanel.setFocus(-1);
    gazing = true;
    const point = fieldPlace(at);
    systemRig.lookFrom(Math.atan2(-point.x, -point.z) + 2.4, 1.3);
    systemRig.flyTo(point, RELIC_SIZE * 5.2);
    systemRig.snap();
    systemRig.pullIn(1.7, 1.1);
  }

  /** Back out to the galaxy map: to where the dive started, or on to somewhere else. */
  function exitSystem(then?: () => void): void {
    if (!closeUp) return;
    const { index, signal } = closeUp;
    passages.hush();
    crossFade(() => {
      fieldScene.group.removeFromParent();
      fieldScene.clear();
      closeUp?.view.dispose();
      closeUp = null;
      worldCard.close();
      flyKeys.clear();
      turnKeys.clear();
      lookKeys.clear();
      roaming = false;
      systemRig.dropBox();
      stick.release();
      helm = { x: 0, y: 0, at: 0, ships: [] };
      game.view(null);
      store.clearField();
      systemRig.enabled = false;
      rig.enabled = true;
      document.body.classList.remove('in-system', 'commanding');
      systemPanel.hide();
      setParams({ view: null });
      // Pull back out to where the dive started.
      if (then) return then();
      if (signal) return goToSignal(signal, index);
      select(index, true);
    });
  }

  /** Frames the space round the main world, where ships are flown, and follows it. */
  function commandView(): void {
    if (!closeUp) return;
    roaming = false;
    const main = closeUp.view.mainIndex;
    closeUp.focus = main;
    systemPanel.setFocus(main);
    const position = closeUp.view.bodyPosition(main);
    systemRig.lookFrom(Math.atan2(-position.x, -position.z) + 0.75, 0.75);
    // Near enough to see the ships for what they are. The view keeps up with them, so it need not take in the whole haven.
    const narrow = Math.sqrt(Math.min(1, systemCamera.aspect));
    systemRig.flyTo(position, (HAVEN_RADIUS * FIELD_SCALE * 1.55) / narrow, ...clearOfHud());
  }

  for (const id of ['feed', 'missionBody', 'guideText']) markMore(el(id));
  // The thumb control sits above the dock on a phone, however tall that is.
  new ResizeObserver(() => document.body.style.setProperty('--sheet', `${el('sysFlight').offsetHeight}px`)).observe(el('sysFlight'));

  // --- Flying ships in a system ---------------------------------------------

  /** Ships chosen to take orders, by id. When none are, orders go to all of them here. */
  const picked = new Set<string>();
  const RIG_TOLD_MS = 5000;
  const TAP = matchMedia('(pointer: coarse)').matches ? 'Tap' : 'Click';
  /** The Rigger picked, by its id. No ship takes orders while one is. */
  let rigPicked: string | null = null;
  /** When somebody last tried to fly the one picked by hand, which nobody can. */
  let rigSteered = -Infinity;
  /** Movement keys held down. */
  const flyKeys = new Set<string>();
  /** Turns to the space round the main world, if the camera is elsewhere, to fly there. */
  const lookToFly = () => {
    if (closeUp && closeUp.focus !== closeUp.view.mainIndex && !roaming) commandView();
  };
  const stick = setupStick(el('stick'), lookToFly);
  /** The direction last sent for ships flown by hand, when, and to which. */
  let helm = { x: 0, y: 0, at: 0, ships: [] as string[] };
  /** Set while the view has been moved away from the ships on purpose: it stays there until they are flown by hand or asked for. */
  let roaming = false;
  /** Arrow keys held down, which move the view and never the ships. */
  const lookKeys = new Set<string>();
  /** Where the mouse is, since when it has been against an edge, and how wide the strip there is that moves the view. Null while it is off the page or a finger is used. */
  let mouse: { x: number; y: number; strip: number; since: number | null } | null = null;
  /** Set until the camera has the chosen ships in view. */
  let seeking = false;
  /** The last news that is not to be shown in the system view: what came before it was opened, or was closed there. */
  let newsRead = 0;
  /** The server closes a connection that sends too much, so changes of direction are spaced out, and held ones repeated. */
  const HELM_GAP_MS = 130;
  /** A thumb is never still, so its smaller changes wait longer. */
  const STICK_GAP_MS = 220;
  const HELM_REPEAT_MS = 500;
  /** Keys that turn the view, for those without a second mouse button, and which way. */
  const TURN_KEYS: Record<string, number> = { KeyQ: -1, KeyE: 1 };
  const turnKeys = new Set<string>();
  const FLY_KEYS: Record<string, [right: number, up: number]> = { KeyW: [0, 1], KeyS: [0, -1], KeyA: [-1, 0], KeyD: [1, 0] };

  /** This player's ships at the system in view, oldest first. */
  const shipsHere = (): string[] => (closeUp ? store.myShips.filter((ship) => store.isAt(ship, closeUp!.place.id)).map((ship) => ship.id) : []);

  /** The ships orders go to: those picked that are still here, or all of them. None while a Rigger is picked. */
  function chosenShips(): string[] {
    if (rigPicked) return [];
    const here = shipsHere();
    const some = here.filter((id) => picked.has(id));
    return some.length > 0 ? some : here;
  }

  /** The formation this player's ships fly in, when there are enough of them for it. */
  let formation: Formation = 'wedge';
  try {
    const saved = localStorage.getItem(FORMATION_KEY);
    if (isFormation(saved)) formation = saved;
  } catch {
    // Not remembered, then.
  }

  /** Gathers the ships chosen into formation, in another shape if one is given. */
  function formShips(shape: Formation = formation): void {
    const ships = chosenShips();
    if (!closeUp || ships.length < 2) return;
    formation = shape;
    try {
      localStorage.setItem(FORMATION_KEY, shape);
    } catch {
      // Not remembered, then.
    }
    lookToFly();
    roaming = false;
    fieldLayer.goal = null;
    game.form(closeUp.place.id, shape, ships);
    updateForms();
  }

  /** The buttons that gather the ships chosen: one to form up, and one for each shape there are enough of them for. */
  function updateForms(): void {
    const count = chosenShips().length;
    const row = el('sysForms');
    row.hidden = count < 2;
    if (row.hidden) return;
    if (row.dataset.count !== String(count)) {
      row.dataset.count = String(count);
      row.querySelectorAll('button[data-form]').forEach((button) => button.remove());
      for (const id of formationsFor(count)) {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.form = id;
        button.title = `${FORMATIONS[id].name}: ${FORMATIONS[id].text}`;
        // Drawn from the places themselves, the front of it at the top.
        const places = placesIn(id, count);
        const reach = Math.max(SPACING, ...places.map(({ ahead, side }) => Math.max(Math.abs(ahead), Math.abs(side)))) + 3;
        const dots = places.map(({ ahead, side }) => `<circle cx="${side.toFixed(1)}" cy="${(-ahead).toFixed(1)}" r="${(reach * 0.13).toFixed(1)}"/>`).join('');
        button.innerHTML = `<svg viewBox="${-reach} ${-reach} ${reach * 2} ${reach * 2}" aria-hidden="true">${dots}</svg><span>${FORMATIONS[id].name}</span>`;
        button.setAttribute('aria-label', FORMATIONS[id].name);
        button.addEventListener('click', () => formShips(id));
        row.append(button);
      }
    }
    const flying = formationOf(formation, count);
    for (const button of row.querySelectorAll<HTMLElement>('button[data-form]')) button.setAttribute('aria-pressed', String(button.dataset.form === flying));
  }
  el('sysForm').addEventListener('click', () => formShips());

  // Dragging draws a box round the ships to choose, when there is more than one to choose from.
  systemRig.boxes = () => closeUp !== null && closeUp.focus === closeUp.view.mainIndex && shipsHere().length > 1;
  systemRig.onBox = (box, done, add) => {
    fieldLayer.box = done ? null : box;
    // A finger that rested and was lifted again has drawn nothing.
    if (!done || !box || Math.max(box.x1 - box.x0, box.y1 - box.y0) < 5) return;
    const inside = fieldLayer.within(box);
    const rigger = inside.length === 0 ? fieldLayer.rigWithin(box) : null;
    if (rigger) return rigger === rigPicked ? undefined : pickRig(rigger, false);
    rigPicked = null;
    if (!add) picked.clear();
    for (const id of inside) picked.add(id);
    // All of them is the same as none in particular, and takes in any that arrive.
    if (shipsHere().every((id) => picked.has(id))) picked.clear();
    updateField();
  };

  /** What there is to hide in and behind where this player is, kept until a battle has left something else. */
  let ground: { of: string; left: Battlefield | undefined; sent: readonly Cover[] | undefined; ground: Ground; lost: (Lost | null)[] } | null = null;
  function groundHere(): NonNullable<typeof ground> {
    const { place, signal } = closeUp!;
    const left = signal ? undefined : store.battlefields.get(place.id);
    const sent = signal && store.field?.system === place.id ? store.field.places : undefined;
    if (ground?.of === place.id && ground.left === left && (ground.sent === sent || !sent || (ground.sent && ground.sent.length === sent.length))) return ground;
    const wrecks = left?.left ?? [];
    const here = signal ? { ...OPEN_SPACE, places: sent ?? [] } : groundOf(data.seed, place, wrecks.map(wreckLeft));
    const before = here.places.length - wrecks.length;
    return (ground = { of: place.id, left, sent, ground: here, lost: here.places.map((_, i) => (i < before ? null : { lost: wrecks[i - before]!.lost, raiders: wrecks[i - before]!.who.includes('raiders') })) });
  }

  /** Where ships sent to a point will stand round it, or nothing if they are too near it to tell which way they will face. */
  function placesAt(ids: readonly string[], x: number, y: number): Point[] {
    const ships = ids.flatMap((id) => {
      const unit = store.field?.units.get(id);
      return unit ? [{ x: unit.x, y: unit.y, fit: store.ships.get(id)?.fit ?? ('cutter' as const) }] : [];
    });
    if (ships.length < 2) return [];
    const [dx, dy] = [x - ships.reduce((sum, ship) => sum + ship.x, 0) / ships.length, y - ships.reduce((sum, ship) => sum + ship.y, 0) / ships.length];
    return Math.hypot(dx, dy) > SPACING * 1.5 ? [...formUp(ships, formation, Math.atan2(dy, dx)).values()] : [];
  }

  /** Sends the ships chosen to a point in the field, or as near to it as the field goes. */
  function steerTo(x: number, y: number): void {
    // Whoever has a Rigger picked does not mean the ships.
    if (rigPicked) return void (rigSteered = Date.now());
    const ships = chosenShips();
    if (!closeUp || !store.field || ships.length === 0) return;
    const k = Math.min(1, FIELD_RADIUS / Math.max(1, Math.hypot(x, y)));
    const at = { x: x * k, y: y * k };
    const places = placesAt(ships, at.x, at.y);
    const stand = standIn(groundHere().ground, at, places);
    fieldLayer.goal = { ...stand.at, at: Date.now(), places: stand.offsets };
    game.steer(closeUp.place.id, x * k, y * k, ships, formation);
    el('sysHint').classList.add('gone');
  }
  const radar = new Radar(el<HTMLCanvasElement>('radarChart'), (x, y) => {
    lookToFly();
    steerTo(x, y);
  });

  /** Picks one ship alone, or with `add` puts it in or takes it out of those picked. Picking the only one picked goes back to all. */
  function pickShip(id: string, add: boolean): void {
    if (rigPicked) {
      rigPicked = null;
      picked.clear();
      add = false;
    }
    const alone = picked.size === 1 && picked.has(id);
    if (add) {
      // Adding to "all" would change nothing, so it starts a new choice.
      if (!picked.delete(id)) picked.add(id);
    } else {
      picked.clear();
      if (!alone) picked.add(id);
    }
    // Wherever the view has got to, it goes to the ships that now take orders.
    findShips();
    updateField();
  }

  /** Picks a Rigger, or lets go of it if it is picked already. `visit` turns the view to it. */
  function pickRig(id: string, visit: boolean): void {
    const rigger = store.riggers.get(id);
    if (rigPicked === id || !rigger) return dropRig();
    rigPicked = id;
    rigSteered = -Infinity;
    fieldLayer.goal = null;
    const spot = visit ? fieldScene.spot(id) : null;
    if (spot) lookAt(spot, Math.min(systemRig.distance, 34));
    else roam();
    updateField();
  }
  /** Goes back to the ships, without a word to them. */
  function dropRig(): void {
    rigPicked = null;
    updateField();
  }
  /** Lets go of a Rigger that is no longer here, or that nobody is here to see. */
  function checkRig(): void {
    if (rigPicked && !(closeUp && !closeUp.signal && shipsHere().length > 0 && rigsAt(store, closeUp.place.id).some(({ id }) => id === rigPicked))) dropRig();
  }
  /** The Rigger that is to build what is ordered in a system, if one is picked there. */
  const rigFor = (system: string): string | undefined => (rigPicked && closeUp?.place.id === system ? rigPicked : undefined);

  /** Which way the movement keys held down point, on the screen. */
  function keysHeld(): [right: number, up: number] {
    let [right, up] = [0, 0];
    for (const key of flyKeys) {
      right += FLY_KEYS[key]![0];
      up += FLY_KEYS[key]![1];
    }
    return [right, up];
  }

  /** Which way the arrow keys and the mouse against an edge of the screen move the view, as shares of full speed. */
  function lookHeld(now: number): [right: number, up: number] {
    let [right, up] = [0, 0];
    for (const key of lookKeys) {
      right += LOOK_KEYS[key]![0];
      up += LOOK_KEYS[key]![1];
    }
    if (right !== 0 || up !== 0) {
      const length = Math.hypot(right, up);
      return [right / length, up / length];
    }
    if (!closeUp || !mouse || !document.hasFocus() || document.querySelector('dialog:modal')) return [0, 0];
    const push = edgePush(mouse.x, mouse.y, innerWidth, innerHeight, mouse.strip);
    if (push[0] === 0 && push[1] === 0) {
      mouse.since = null;
      return push;
    }
    mouse.since ??= now;
    return now - mouse.since < EDGE_WAIT_MS ? [0, 0] : push;
  }
  window.addEventListener('pointermove', (e) => {
    // Not a finger, and not while something is being dragged.
    if (e.pointerType === 'touch' || e.buttons !== 0) return void (mouse = null);
    const over = e.target instanceof Element ? e.target : null;
    // What is laid out along the edges can be used without the view sliding off, but for the very last of it.
    const strip = over === sceneCanvas ? undefined : over?.closest('button, a, input, dialog, summary') ? 0 : EDGE_PX_COVERED;
    mouse = { x: e.clientX, y: e.clientY, strip: strip ?? EDGE_PX, since: mouse?.since ?? null };
  });
  document.documentElement.addEventListener('pointerleave', () => (mouse = null));
  window.addEventListener('pointerdown', () => (mouse = null));
  // The Tide's clock runs while somebody plays, so it has to be told that they do.
  let toldHere = -Infinity;
  const here = () => {
    if (store.link !== 'online' || !store.tide?.byPlay || performance.now() - toldHere < HERE_MS) return;
    toldHere = performance.now();
    game.here();
  };
  for (const kind of ['pointermove', 'pointerdown', 'wheel', 'keydown']) window.addEventListener(kind, here, { passive: true, capture: true });

  /** Moves the view away from the ships, to look round. */
  function roam(): void {
    if (!closeUp || roaming) return;
    roaming = true;
    seeking = false;
    el('sysHint').classList.add('gone');
  }
  systemRig.onDrag = roam;
  /** Where a place in the space here is in the scene, measured from the main world as ships are. */
  function fieldPlace({ x, y }: { x: number; y: number }): THREE.Vector3 {
    const point = closeUp!.view.bodyPosition(closeUp!.view.mainIndex);
    point.x += x * FIELD_SCALE;
    point.z += y * FIELD_SCALE;
    return point;
  }
  /** Shows something that stands in the space here. */
  function lookAt({ x, y }: { x: number; y: number }, from: number): void {
    if (!closeUp) return;
    const point = fieldPlace({ x, y });
    closeUp.focus = -1;
    systemPanel.setFocus(-1);
    systemPanel.fold();
    systemRig.flyTo(point, from, ...clearOfHud());
    if (shipsHere().length > 0) roam();
  }
  /** Does what brings a system closer to building ships: orders its shipyard, or goes to where a city has to be first. */
  function takeStep(system: StarSystem, { enabled, visit }: YardStep): void {
    if (!enabled) return;
    if (visit === null) return game.raise(system.id, ORBIT, 'shipyard');
    const show = () => {
      focusBody(visit);
      openWorld(visit);
    };
    if (closeUp?.place.id === system.id) show();
    else enterSystem(indexOf(system), false, null, show);
  }
  /** Goes to the shipyard here, and opens its card. */
  function visitYard(): void {
    if (!closeUp) return;
    // Nothing stands there to be seen while nobody of this player's is about.
    if (shipsHere().length > 0) lookAt(workPost(data.seed, closeUp.place, { body: ORBIT, kind: 'shipyard' }), 34);
    openWorld(YARD);
  }
  /** Back to the ships that orders go to. */
  function findShips(): void {
    roaming = false;
    seeking = true;
    lookToFly();
  }
  el('flightFind').addEventListener('click', findShips);
  /** Back to how the view was on arrival: over the ships there are to fly here, or all of the system. */
  function resetView(): void {
    if (shipsHere().length === 0) return focusBody(-1);
    commandView();
    const { middle } = fieldLayer;
    if (middle) systemRig.flyTo(fieldPlace(middle), undefined, ...clearOfHud());
    findShips();
  }
  /** The shape of the screen that the view was last fitted to. */
  let fitted = systemCamera.aspect;
  // A page made narrower, or a phone turned round, keeps in view what was in view.
  window.addEventListener('resize', () => {
    const [was, is] = [fitted, systemCamera.aspect];
    fitted = is;
    if (!closeUp) return;
    if (closeUp.focus !== closeUp.view.mainIndex || shipsHere().length === 0) {
      if (closeUp.focus < 0 && !roaming && was !== is) systemOverview();
      return;
    }
    systemRig.zoomBy(Math.sqrt(Math.min(1, was) / Math.min(1, is)));
    if (!roaming) seeking = true;
  });

  /** Moves the view by the keys held down: they always turn it, and move it along where there are no ships for them to fly. */
  function moveView(dt: number): void {
    const view = closeUp ? systemRig : rig;
    for (const key of turnKeys) view.turnBy(TURN_KEYS[key]! * dt * 1.6);
    const [across, along] = lookHeld(Date.now());
    if (across !== 0 || along !== 0) {
      if (closeUp) roam();
      view.drift(across, along, dt);
    }
    const [right, up] = keysHeld();
    if ((right !== 0 || up !== 0) && shipsHere().length === 0) view.glide(right, up, dt);
  }

  /** Sends the direction held on the keyboard or the thumb control to the ships chosen, when it has changed or is due again. */
  function flyByHand(now: number): void {
    if (!closeUp) return;
    let [right, up] = keysHeld();
    const byStick = right === 0 && up === 0;
    // Keys go at full speed; the thumb control as fast as it is pushed.
    const length = byStick ? 1 : Math.hypot(right, up);
    if (byStick) ({ right, up } = stick.push);
    if (rigPicked && (right !== 0 || up !== 0)) {
      rigSteered = now;
      right = up = 0;
    }
    // From directions on the screen to directions in the field, whichever way the camera faces.
    const [sin, cos] = [Math.sin(systemRig.azimuth), Math.cos(systemRig.azimuth)];
    const x = (right * cos - up * sin) / length;
    const y = (-right * sin - up * cos) / length;
    const idle = right === 0 && up === 0;
    const wasIdle = helm.x === 0 && helm.y === 0;
    if ((idle && wasIdle) || now - helm.at < (byStick && !idle && !wasIdle ? STICK_GAP_MS : HELM_GAP_MS)) return;
    const ships = chosenShips();
    const changed = Math.hypot(x - helm.x, y - helm.y) > 0.03 || ships.join() !== helm.ships.join();
    if (!changed && now - helm.at < HELM_REPEAT_MS) return;
    const system = closeUp.place.id;
    // Ships no longer chosen are let go of.
    const dropped = helm.ships.filter((id) => !ships.includes(id));
    if (!wasIdle && dropped.length > 0) game.helm(system, 0, 0, dropped);
    if (ships.length > 0) game.helm(system, idle ? 0 : x, idle ? 0 : y, ships);
    if (!idle) {
      if (roaming) findShips();
      fieldLayer.goal = null;
      el('sysHint').classList.add('gone');
    }
    helm = { x: idle ? 0 : x, y: idle ? 0 : y, at: now, ships };
  }

  /** Moves the camera, when the ships chosen are flying out of the middle of the view, to keep up with them. */
  function keepInView(dt: number): void {
    const at = fieldLayer.centre();
    if (!closeUp || !at || closeUp.focus !== closeUp.view.mainIndex || systemRig.held || roaming) return;
    if (!at.moving && !seeking) return;
    // From outside the view there is no telling on the screen how far they are, so it goes straight to them.
    const { middle } = fieldLayer;
    if (middle && (at.x < 0 || at.y < 0 || at.x > innerWidth || at.y > innerHeight || systemRig.behind(fieldPlace(middle)))) {
      seeking = true;
      return systemRig.flyTo(fieldPlace(middle), undefined, ...clearOfHud());
    }
    const { top, bottom } = clearSpace();
    const margin = 0.36;
    const x = THREE.MathUtils.clamp(at.x, innerWidth * margin, innerWidth * (1 - margin));
    const y = THREE.MathUtils.clamp(at.y, top + (bottom - top) * margin, bottom - (bottom - top) * margin);
    if (Math.hypot(x - at.x, y - at.y) < 1) {
      // They may be in view only until the camera gets to where it is going.
      if (systemRig.settled) seeking = false;
      return;
    }
    const [from, to] = [systemRig.groundAt(at.x, at.y), systemRig.groundAt(x, y)];
    if (!from || !to) return;
    const k = reducedMotion ? 1 : Math.min(1, dt * 5);
    systemRig.shift((from.x - to.x) * k, (from.z - to.z) * k);
  }

  /** The dock: a card for each ship here, with its hull and its special, that chooses which take orders. */
  function updateShipButtons(): void {
    fieldLayer.rig = rigPicked;
    const here = shipsHere();
    const rigs = closeUp && !closeUp.signal ? rigsAt(store, closeUp.place.id) : [];
    const row = el('sysShips');
    const color = store.me?.color ?? '#ffffff';
    const key = `${color} ${here.map((id) => `${id}:${store.ships.get(id)?.fit}`).join()} ${rigs.map(({ id }) => id).sort().join()}`;
    if (row.dataset.ships !== key) {
      row.dataset.ships = key;
      row.replaceChildren(
        ...here.map((id, i) => {
          const fit = store.ships.get(id)?.fit ?? 'cutter';
          const b = document.createElement('button');
          b.type = 'button';
          b.dataset.ship = id;
          b.addEventListener('click', () => pickShip(id, true));
          const [number, name, wait, bar] = [document.createElement('small'), document.createElement('span'), document.createElement('em'), document.createElement('i')];
          number.textContent = i < 9 ? String(i + 1) : '';
          name.textContent = FITS[fit].name;
          b.append(number, fitIcon(fit, color), name, wait, bar);
          return b;
        }),
        ...rigs.map(({ id }) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'rig';
          b.dataset.rig = id;
          b.addEventListener('click', () => pickRig(id, true));
          const name = document.createElement('span');
          name.textContent = 'Rigger';
          b.append(fitIcon('rigger', color), name, document.createElement('i'));
          return b;
        }),
      );
    }
    for (const rigger of rigs) {
      const b = row.querySelector<HTMLElement>(`[data-rig="${rigger.id}"]`)!;
      const unit = store.field?.units.get(rigger.id);
      b.setAttribute('aria-pressed', String(rigPicked === rigger.id));
      b.style.setProperty('--hull', String(unit ? Math.max(0, unit.hull / unit.max) : 1));
      const title = `Rigger: ${rigNote(store, rigger, TAP).text}`;
      if (b.title !== title) {
        b.title = title;
        b.setAttribute('aria-label', title);
      }
    }
    const some = here.some((id) => picked.has(id));
    const since = store.field ? (Date.now() - store.field.at) / 1000 : 0;
    here.forEach((id, i) => {
      const b = row.children[i] as HTMLButtonElement;
      const unit = store.field?.units.get(id);
      const fit = store.ships.get(id)?.fit ?? 'cutter';
      const share = unit ? unit.hull / unit.max : 1;
      const wait = unit ? Math.max(0, unit.wait - since) : 0;
      b.setAttribute('aria-pressed', String(!rigPicked && (!some || picked.has(id))));
      b.style.setProperty('--hull', String(Math.max(0, share)));
      b.classList.toggle('low', share < 0.3);
      b.classList.toggle('hurt', share >= 0.3 && share < 0.65);
      const left = wait > 0 ? String(Math.ceil(wait)) : '';
      const em = b.querySelector('em')!;
      if (em.textContent !== left) em.textContent = left;
      const title = `Ship ${i + 1}, a ${FITS[fit].name}: ${unit ? `hull ${Math.ceil(unit.hull)} of ${unit.max}, ` : ''}${SPECIALS[fit].name} ${left ? `in ${left} s` : 'ready'}`;
      if (b.title !== title) {
        b.title = title;
        b.setAttribute('aria-label', title);
      }
    });
    const chosen = chosenShips();
    const rigger = rigPicked && store.riggers.get(rigPicked);
    const note = rigger ? rigNote(store, rigger, TAP, Date.now() - rigSteered < RIG_TOLD_MS) : null;
    const text = note ? 'Rigger' : here.length === 1 ? '1 ship' : chosen.length === here.length ? `All ${here.length} ships` : `${chosen.length} of ${here.length} ships`;
    if (el('flightChosen').textContent !== text) el('flightChosen').textContent = text;
    el('flightAll').hidden = chosen.length === here.length;
    el('flightAll').textContent = !note ? 'Choose all' : here.length === 1 ? 'Back to your ship' : 'Back to your ships';
    el('flightRig').hidden = note === null;
    el('sysPaint').hidden = note !== null;
    el('flightRigShow').hidden = !note || note.body === null;
    if (note && el('flightRig').textContent !== note.text) el('flightRig').textContent = note.text;
  }
  el('flightRigShow').addEventListener('click', () => {
    const job = rigPicked && store.riggers.get(rigPicked)?.job;
    if (job) openWorld(onPort(job.kind) || job.body === ORBIT ? YARD : job.body);
  });
  el('flightAll').addEventListener('click', () => {
    if (rigPicked) {
      rigPicked = null;
      findShips();
    }
    picked.clear();
    updateField();
  });

  /** The button that sets off the specials of the ships chosen: what it would do, and how long until it can. */
  function updateSpecial(): void {
    const button = el<HTMLButtonElement>('special');
    const field = closeUp && store.field?.system === closeUp.place.id ? store.field : null;
    const units = field ? chosenShips().flatMap((id) => field.units.get(id) ?? []) : [];
    button.hidden = units.length === 0;
    if (button.hidden) return;
    // The latest word of each wait, less the time since it came.
    const since = (Date.now() - field!.at) / 1000;
    const mine = new Set(shipsHere());
    const shot = new Set([...field!.units.values()].map(({ aim }) => aim));
    const hurt = [...field!.units.values()].some((unit) => mine.has(unit.id) && unit.hull < unit.max * 0.85);
    const each = units.map((unit) => {
      const fit = store.ships.get(unit.id)?.fit ?? 'cutter';
      return { fit, ...specialState(fit, unit.wait > 0 ? Math.max(0.1, unit.wait - since) : 0), hit: shot.has(unit.id) };
    });
    const ready = each.filter(({ state }) => state === 'ready');
    const active = each.filter(({ state }) => state === 'active');
    const now = ready.some(({ fit, hit }) => isMoment(fit, quarry, hit, hurt));
    const kinds = [...new Set(each.map(({ fit }) => SPECIALS[fit]))];
    const name = kinds.length === 1 ? kinds[0]!.name : 'Specials';
    const next = Math.min(...each.map(({ seconds }) => seconds));
    const state = active.length > 0 ? `on, ${Math.ceil(Math.max(...active.map(({ seconds }) => seconds)))} s left`
      : ready.length === 0 ? `ready in ${Math.ceil(next)} s`
      : now ? 'use it now'
      : units.length === 1 || ready.length === units.length ? 'ready'
      : `${ready.length} of ${units.length} ready`;
    if (el('specialName').textContent !== name) el('specialName').textContent = name;
    if (el('specialState').textContent !== state) el('specialState').textContent = state;
    const title = kinds.map((kind) => `${kind.name}: ${kind.text}`).join('\n');
    if (button.title !== title) {
      button.title = title;
      button.setAttribute('aria-label', `Use ${name === 'Specials' ? 'specials' : name}. ${kinds.map((kind) => `${kind.name}: ${kind.text}`).join(' ')}`);
    }
    button.classList.toggle('waiting', ready.length === 0 && active.length === 0);
    button.classList.toggle('active', active.length > 0);
    button.classList.toggle('now', active.length === 0 && now);
    const longest = Math.max(...kinds.map((kind) => kind.waitMs)) / 1000;
    const share = active.length > 0 ? Math.max(...active.map(({ fit, seconds }) => (seconds * 1000) / SPECIALS[fit].lastsMs)) : ready.length > 0 ? 1 : 1 - Math.min(1, next / longest);
    button.querySelector('i')!.style.transform = `scaleX(${Math.min(1, share)})`;
  }

  /** What the ships chosen are up against, for the line above them. */
  let quarry: Quarry | null = null;
  let quarryAt = 0;
  function updateQuarry(): void {
    // Several times a second is as often as anyone can read it.
    if (Date.now() - quarryAt < 250) return;
    quarryAt = Date.now();
    const field = closeUp && store.field?.system === closeUp.place.id && store.field.over === null ? store.field : null;
    quarry = field && quarryOf(store, fieldLayer.enemies, new Set(chosenShips()), wardenKindOf(closeUp!.place), groundHere().ground, quarry);
    const box = el('quarry');
    box.hidden = quarry === null;
    if (!quarry) return;
    const [name, bar, state] = [...box.children] as HTMLElement[];
    const say = (target: HTMLElement, text: string) => target.textContent !== text && (target.textContent = text);
    say(name!, quarry.name);
    say(state!, quarry.text);
    box.dataset.state = quarry.state;
    bar!.style.setProperty('--hull', String(Math.max(0, Math.min(1, quarry.hull / quarry.max))));
    box.setAttribute('aria-label', `${quarry.name}, hull ${Math.ceil(quarry.hull)} of ${quarry.max}. ${quarry.text}. Go for it.`);
    box.title = `Hull ${Math.ceil(quarry.hull)} of ${quarry.max}. Press to go for it.`;
  }
  el('quarry').addEventListener('click', () => quarry && goFor(quarry.id));

  function useSpecials(): void {
    const field = closeUp && store.field?.system === closeUp.place.id ? store.field : null;
    if (!field) return;
    const ready = chosenShips().filter((id) => field.units.get(id)?.wait === 0);
    if (ready.length > 0) game.special(field.system, ready);
  }
  el('special').addEventListener('click', useSpecials);

  /** Sends the ships chosen after an enemy. */
  function goFor(id: string): void {
    if (!closeUp) return;
    rigPicked = null;
    fieldLayer.goal = null;
    lookToFly();
    sound.play('target');
    game.target(closeUp.place.id, id, chosenShips());
  }

  /** When "Attack them" was first pressed: it takes a second press to mean it. */
  let attackAskedAt = -Infinity;
  const ATTACK_ASK_MS = 5000;

  /** Shows the people of the system in view: what they make of this player, and how to change it. */
  function updatePeople(name: string, people: ReturnType<typeof store.peopleAt>, present: boolean): void {
    const held = store.me?.patrol?.system === closeUp?.place.id && store.me?.patrol !== undefined;
    el('sysPeople').hidden = held || people === null || (people.stance !== 'neutral' && (!present || people.stance === 'enemy'));
    el('sysPeopleText').hidden = people === null;
    if (!people) return;
    const who = `The ${people.craft} of ${name}`;
    const trader = people.craft === 'traders';
    const partners = arePartners(people.craft, people.trust);
    const everyAlly = 'let you build here, mend your ships, pass your supply on and fight your enemies here';
    el('sysPeopleText').textContent =
      people.stance === 'ally'
        ? `${who} are your ${partners ? 'partners: a freighter of theirs brings you what you have least of' : 'allies'}. They ${everyAlly}. ${CRAFT_GIFT[people.craft].replace(/^They/, 'They also')}${!partners && trader && store.dispatches ? ' Keep raiders off them, and they become partners who send you goods.' : ''}`
        : people.stance === 'enemy'
          ? `${who} are your enemies and take no gifts. Destroying raiders or a den in their outskirts may change their minds.`
          : `${who} are neutral: trust ${people.trust} of ${ALLY_TRUST}. Earn it with gifts, or by clearing raiders from their outskirts. As allies they would ${everyAlly}. ${CRAFT_GIFT[people.craft].replace(/^They/, 'They also')}`;
    const meter = el('sysTrust');
    const most = people.stance === 'ally' && trader && store.dispatches ? PARTNER_TRUST : ALLY_TRUST;
    meter.hidden = el('sysTrustRow').hidden = people.stance !== 'neutral' && most === ALLY_TRUST;
    el('sysTrustText').textContent = `${Math.max(0, people.trust)} of ${most}`;
    meter.setAttribute('aria-valuemax', String(most));
    meter.setAttribute('aria-valuenow', String(Math.max(0, people.trust)));
    meter.querySelector('i')!.style.width = `${(Math.max(0, people.trust) / most) * 100}%`;
    const gift = el<HTMLButtonElement>('sysGift');
    gift.hidden = !present || people.stance !== 'neutral';
    gift.textContent = `Gift ${GIFT_COST} credits`;
    gift.disabled = store.myCredits < GIFT_COST;
    const invite = el<HTMLButtonElement>('sysInvite');
    invite.hidden = !present || people.stance !== 'ally';
    /** Why they cannot be asked, or what attacking them costs, for as long as it is asked. */
    let why = '';
    if (!invite.hidden) {
      const { left, den, rescuer } = store.raidersOf(closeUp!.place.id);
      const crowned = store.relics.get('crown')?.awake?.by === store.you && isAwake(store.relics.get('crown')!, store.now());
      const price = crowned ? 0 : joinPrice(store.populationAt(closeUp!.place.id), rescuer === store.you, store.myGovernors.some(({ at, strength }) => at !== null && strength === 'envoy' && store.runs(at, 'envoy')));
      why = left > 0 || den ? (den ? 'Destroy their raiders and the den yourself, and they join you for nothing.' : 'Destroy the raiders first, then ask them to join you.') : store.contested(closeUp!.place.id) ? 'They cannot join you while enemies are here.' : '';
      invite.textContent = why ? 'Ask them to join' : price === 0 ? 'Ask them to join, for nothing' : `Ask them to join · ${price} credits`;
      invite.disabled = left > 0 || den || store.contested(closeUp!.place.id) || store.myCredits < price;
    }
    const attack = el<HTMLButtonElement>('sysAttack');
    const asked = Date.now() - attackAskedAt < ATTACK_ASK_MS;
    // A pirate has nothing to gain by it, but where they mean to settle.
    const pirate = store.piracy.mine;
    gift.hidden ||= pirate !== null;
    attack.hidden = !present || people.stance === 'enemy' || (pirate !== null && pirate.settling !== closeUp!.place.id);
    attack.textContent = asked ? 'Press again' : 'Attack them';
    attack.classList.toggle('sure', asked);
    if (asked) why = people.stance === 'ally' ? `You lose their trust and their help${partners ? ', their freighter too' : ''}, and everyone reads of it.` : 'It makes enemies of them.';
    el('sysPeopleNote').hidden = why === '';
    el('sysPeopleNote').textContent = why;
  }
  el('sysGift').addEventListener('click', () => closeUp && game.gift(closeUp.place.id));
  el('sysInvite').addEventListener('click', () => closeUp && game.invite(closeUp.place.id));
  el('sysAttack').addEventListener('click', () => {
    if (!closeUp) return;
    if (Date.now() - attackAskedAt < ATTACK_ASK_MS) {
      attackAskedAt = -Infinity;
      game.attack(closeUp.place.id);
    } else attackAskedAt = Date.now();
    updateField();
  });
  el('sysYardOpen').addEventListener('click', () => {
    if (!closeUp || closeUp.signal) return;
    const step = store.buildsShipsAt(closeUp.place.id) ? null : yardStep(store, data.seed, closeUp.place);
    if (step) takeStep(closeUp.place, step);
    else visitYard();
  });
  el('sysScanAll').addEventListener('click', () => closeUp && !closeUp.signal && game.survey(closeUp.place.id));
  el('sysTakeDen').addEventListener('click', () => closeUp && game.den(closeUp.place.id));
  el('sysDealAct').addEventListener('click', () => {
    if (!closeUp || closeUp.signal) return;
    const act = denDeal(store, routeGraph, closeUp.place.id, shipsHere().length)?.act;
    if (act?.kind === 'pay') game.payOff(closeUp.place.id);
    else if (act?.on) game.hire(closeUp.place.id, act.on);
  });
  // Credits grow, and a press goes stale, without a message to say so.
  setInterval(() => {
    if (!closeUp) return;
    updateField();
    if (store.risenAt(closeUp.place.id)) updateSettled();
  }, 500);

  /** What a pilot needs to know with breakers at the system they are looking at. */
  function strikeText(threat: Threat, mine: number, orders: string): string {
    const { breakers, stage, left, batteries, wouldHold } = threat;
    const one = breakers === 1;
    const there = defendersText(threat);
    const help = batteries > 0 ? ' Near your batteries they are under fire from those too.' : '';
    if (stage === 'in') return `${breakersText(breakers)} ${one ? 'has' : 'have'} come in, for every ship and battery here. ${mine > 0 ? `${orders}${help}` : ''} Destroy ${one ? 'it' : 'them all'} and the system is held, with its batteries put back as they were. If you look away, or it takes longer than a minute, it is settled without you.`;
    const come = `${breakersText(breakers)} ${one ? 'gathers' : 'gather'} inside the blue ring, and ${one ? 'attacks' : 'attack'} in ${formatCountdown(left)}.`;
    if (there === null) return `${come} Nothing defends this system: get ships here or build defences, or it falls.`;
    return `${come} ${mine > 0 ? `${orders} Go out to meet them now, or wait for them here.${help}` : ''} Without you, ${there} ${wouldHold ? 'would hold.' : 'would not hold.'}`;
  }

  /** Says what there is at the signal in view, and what this player can do about it. */
  function updateAtSignal(id: string): void {
    const signal = store.signals.get(id);
    const kind = store.readings.get(id);
    const mine = shipsHere().length;
    if (signal) closeUp!.place.name = signalName(store, signal);
    el('sysName').textContent = closeUp!.place.name;
    el('sysHolder').querySelector('i')!.style.background = kind === 'heart' ? HEART_COLOR : SIGNAL_COLOR;
    el('sysHolder').querySelector('span')!.textContent = signal ? `Near ${store.nameOfSystem(signal.base)}` : 'Faded';
    updateMission(signalMission(store, signal));
    updatePeople('', null, false);
    el('sysAuto').hidden = el('sysDen').hidden = el('sysPatrol').hidden = el('sysYard').hidden = el('sysScan').hidden = el('sysDeal').hidden = el('sysDealNote').hidden = true;
    const heart = openHeart(store);
    el('sysHeart').hidden = heart?.signal.id !== id;
    el('sysChoose').classList.toggle('primary', !heart?.mine);
    const choice = heart?.mine ? 'Think again' : 'Choose what to do with it';
    if (el('sysChoose').textContent !== choice) el('sysChoose').textContent = choice;
    const note = kind ? SIGNAL_INFO[kind].text : 'Fly round to find out what is here. You see only what is near your ships; ripples off a ship point roughly towards what it has not found.';
    if (el('sysField').textContent !== note) el('sysField').textContent = note;
    el('sysOut').hidden = el('sysLeaveBox').hidden = mine === 0;
    el('sysOut').textContent = 'When the signal fades your ships go back to the nearest system by themselves. "Leave" sends them there now.';
    document.body.classList.toggle('commanding', mine > 0);
    el('mission').hidden = false;
    updateNews();
    el('sysFlight').hidden = el('sysHint').hidden = el('radar').hidden = mine === 0;
    fieldLayer.chosen = new Set(chosenShips());
    if (mine === 0) return;
    updateShipButtons();
    updateForms();
    const field = store.field?.system === id ? store.field : null;
    const found = field?.sites.length ?? 0;
    el('radarText').textContent = !field || field.hidden + found === 0 ? 'Radar' : field.hidden === 0 ? 'All found' : `${found} of ${found + field.hidden} found`;
  }

  /** The latest news, over the view, for a while. */
  function updateNews(): void {
    const news = latestNews(store, newsRead).slice(-2);
    const latest = news.map(({ id }) => id).join();
    if (latest !== el('sysNews').dataset.ids && news.length > 0) showNews(el('sysNewsText'), news);
    el('sysNews').dataset.ids = latest;
    el('sysNews').hidden = news.length === 0;
  }

  /** Says, in the system panel, what guards the system and what this player can do about it. */
  function updateField(): void {
    const note = el('sysField');
    if (!closeUp || store.link !== 'online' || !store.natives || !store.me) {
      for (const id of ['mission', 'sysFlight', 'sysNews', 'sysHint', 'radar']) el(id).hidden = true;
      document.body.classList.remove('commanding');
      el('sysAuto').hidden = el('sysLeaveBox').hidden = true;
      return;
    }
    if (closeUp.signal) return updateAtSignal(closeUp.signal);
    el('sysHeart').hidden = true;
    const system = closeUp.place;
    const guards = store.wardensAt(system.id);
    const mine = store.myShips.filter((ship) => !ship.journey && ship.at === system.id).length;
    const holder = store.players.get(store.holdings.get(system.id) ?? '');
    const ships = `${mine === 1 ? 'your ship' : `your ${mine} ships`}`;
    const tap = matchMedia('(pointer: coarse)').matches ? 'Tap' : 'Click';
    const enemies = [...store.ships.values()].filter((ship) => !ship.journey && ship.at === system.id && !friendly(ship.owner, system.id));
    const foes = [...new Set(enemies.map((ship) => store.players.get(ship.owner)?.name ?? 'Another pilot'))].join(' and ');
    const fighting = mine > 0 && enemies.length > 0;
    const people = store.peopleAt(system.id);
    const siding = people !== null && people.stance !== 'enemy' && store.field?.system === system.id && store.field.roused;
    // What the wardens fly, and how many of them have not been seen.
    const kind = wardenKindOf(system);
    const seen = [...(store.field?.system === system.id ? store.field.units.values() : [])].filter((unit) => unit.id.startsWith('w')).length;
    const unseen = store.field?.system === system.id && WARDENS[kind].hides !== null ? guards - seen : 0;
    const known = `${(guards || store.guardsAt(system.id)) === 1 ? `It is a ${wardenNames(kind, 1)}` : `They are ${wardenNames(kind, 2)}`}: ${WARDENS[kind].text}${mine > 0 && guards > 0 && unseen > 0 ? ` ${guards === 1 ? 'It has not been spotted yet.' : seen === 0 ? 'None has been spotted yet.' : `${unseen} not spotted yet.`}` : ''}`;
    const foe = mine > 0 ? foesAt(system.id) : null;
    // Raiders at a friend's freighter can be left to them too.
    const raid = store.raided(system.id).find((freighter) => friendly(freighter.owner, system.id));
    const plea = people?.stance !== 'enemy' && store.pleas.get(system.id) || null;
    const pirate = store.natives ? pirateChoice(store, system.id) : null;
    const act = pirate?.act?.kind === 'den' ? pirate.act : null;
    el('sysDen').hidden = !act?.enabled;
    const deal = foe || raid || plea || coach.mission(system.id) !== null ? null : denDeal(store, routeGraph, system.id, mine);
    el('sysDeal').hidden = !deal?.act;
    const press = el<HTMLButtonElement>('sysDealAct');
    if (deal?.act && press.textContent !== deal.act.label) press.textContent = deal.act.label;
    press.disabled = !deal?.act?.enabled;
    const terms = el('sysDealNote');
    terms.hidden = deal === null;
    if (deal && terms.textContent !== deal.note) terms.textContent = deal.note;
    el('sysLeaveBox').hidden = true;
    // Left to themselves ships fight a system's own defenders, which would not save it from the Tide.
    el('sysAuto').hidden = !!doomAt(store, system.id)?.breakers || (foe === null && !(act && mine > 0 && store.raidersOf(system.id).left > 0) && !(raid && mine > 0) && !(plea?.here && mine > 0 && !pirate));
    const step = store.buildsShipsAt(system.id) ? null : yardStep(store, data.seed, system);
    // Whoever is still being shown how things are done has something else to build first.
    const taught = coach.mission(system.id);
    const busy = foe !== null || tideAt(system.id);
    el('sysYard').hidden = busy || (step === null ? !store.buildsShipsAt(system.id) : taught !== null);
    const scanFirst = taught?.goals.some(({ text }) => text === SCAN_GOAL) === true;
    const look = busy || (taught !== null && !scanFirst) ? null : scanStep(store, data.seed, system);
    el('sysScan').hidden = look === null;
    const scanAll = el<HTMLButtonElement>('sysScanAll');
    if (look && scanAll.textContent !== look.label) scanAll.textContent = look.label;
    scanAll.disabled = !look?.enabled;
    // It is what comes first where something is to be built and nothing can be yet.
    scanAll.classList.toggle('primary', scanFirst);
    const open = el<HTMLButtonElement>('sysYardOpen');
    if (open.textContent !== (step?.label ?? 'Build ships')) open.textContent = step?.label ?? 'Build ships';
    open.disabled = step !== null && !step.enabled;
    const need = el('sysYardWhy');
    if (need.textContent !== (step?.why ?? '')) need.textContent = step?.why ?? '';
    need.hidden = !step?.why;
    el('sysAutoFight').title = `Without you, ${autoText(mine)}`;
    showOdds(el('sysOdds'), el('sysAuto').hidden ? null : system.id);
    // What can be done with its worlds, once it is this player's.
    const settling = store.natives ? ` ${tap} a world to see what can be built on it.` : '';
    let text: string;
    const { left: raiders, den } = store.raidersOf(system.id);
    const raided = store.raidersHold(system.id);
    const risen = store.risenAt(system.id);
    const denText = den ? ` The den fires on ships inside its red ring, and once hit sends out up to ${DEN_CREW.most} more raiders, a few at a time, until it is destroyed.` : '';
    // What it takes to have the system, once its wardens wake.
    const toTake = `Destroy them all${raiders > 0 ? `, and then the ${raiders === 1 ? 'raider' : `${raiders} raiders`} who will come in from the outskirts${den ? `, and ${raiders === 1 ? 'its' : 'their'} den` : ''},` : den ? ', and then the raider den in the outskirts,' : ''} to take the system.`;
    const wild = store.isWild(system.id);
    const wreck = wreckText(store.wild.get(system.id));
    const threat = threatTo(store, system.id, friendly);
    const struck = threat !== null && threat.stage !== 'coming' && (holder?.id === store.you || (mine > 0 && friendly(holder!.id, system.id)));
    const lair = store.lairAt(system.id);
    const doom = doomAt(store, system.id);
    if (pirate && pirate.act?.kind === 'settle' && !foe && raided) text = `The raiders here let you be, until you fire on them. ${pirate.text}`;
    else if (pirate && pirate.act?.kind !== 'settle' && pirate.act?.kind !== 'unsettle' && !(foe && lair === null)) text = `${pirate.title}. ${pirate.text}${lair !== null && lair !== store.you ? denText : ''}`;
    else if (raid && !struck && !foe) text = `Raiders have stopped ${whoseFreighter(store, raid)} here. ${raidText(store, raid)} ${mine > 0 ? `${tap} where ${ships} should fly. If you do not, whatever is here fights them when the time is up.` : 'Get ships here before then. What they take goes to their den, and whoever destroys that gets it back.'}`;
    else if (plea && !foe && !pirate) text = pleaText(plea, people!, mine > 0, `${tap} where ${ships} should fly.`);
    else if (doom?.breakers && !foe) text = doomText(doom, mine > 0, `${tap} where ${ships} should fly.`);
    else if (people && dimmed(store, system.id) && !foe && !fighting) text = `Every lamp at ${system.name} is out, and nobody answers.`;
    else if (struck) text = strikeText(threat, mine, `${tap} where ${ships} should fly.`);
    else if (foe?.fort) text = `${foe.text.replace(/^./, (c) => c.toUpperCase())} ${foe.text.includes(' and ') ? 'defend' : 'defends'} this system. ${mine === 1 ? 'Your ship waits' : 'Your ships wait'} at the edge, out of reach. ${tap} where ${ships} should fly. The fortress reaches further than a battery and hits more than twice as hard: come in force, with Bulwarks in front. While it stands you cannot besiege the system.`;
    else if (foe && foe.batteries > 0) text = `${holder!.name} holds this system with ${foe.batteries} ${foe.batteries === 1 ? 'battery' : 'batteries'}${foe.guards > 0 ? `, ${foe.guards} ${foe.guards === 1 ? 'warden' : 'wardens'} of its cities` : ''}${enemies.length > 0 ? ` and ${fleetText(enemies.map((ship) => ship.fit))}` : ''}. ${mine === 1 ? 'Your ship waits' : 'Your ships wait'} at the edge, out of reach. ${tap} where ${ships} should fly. A battery fires on whatever comes inside its red ring, so ${foe.batteries === 1 ? 'together you do better than alone' : 'come in from one side and take them one at a time'}. Until ${foe.batteries === 1 ? 'it is' : 'all are'} gone you cannot besiege the system.`;
    else if (foe && foe.guards > 0) text = `${holder!.name} holds this system, and ${foe.guards === 1 ? 'a warden of its cities defends' : `${foe.guards} wardens of its cities defend`} it${enemies.length > 0 ? `, with ${fleetText(enemies.map((ship) => ship.fit))}` : ''}. ${known} ${mine === 1 ? 'Your ship waits' : 'Your ships wait'} at the edge, out of reach. ${tap} where ${ships} should fly. Until ${foe.guards === 1 ? 'it is' : 'they are'} gone you cannot besiege the system. Whoever takes it gains what is built on its worlds.`;
    else if (fighting && siding) text = `${foes} ${foes.includes(' and ') ? 'are' : 'is'} here, and the wardens have taken their side as allies: come inside a red ring and its warden wakes. ${tap} where ${ships} should fly.`;
    else if (fighting) text = `${foes} ${enemies.length === 1 ? 'has a ship' : `${new Set(enemies.map((ship) => ship.owner)).size === 1 ? 'has' : 'have'} ${enemies.length} ships`} here. ${tap} where ${ships} should fly; both sides fire by themselves at whatever comes in range. Nobody can take this system while enemies share it.`;
    else if (mine > 0 && siding) text = `The wardens here have taken the side of an enemy of yours who is their ally. ${tap} where ${ships} should fly. Come inside a red ring and its warden wakes. Destroying one makes an enemy of its people.`;
    else if (mine > 0 && people?.stance === 'enemy') text = `${guards} ${guards === 1 ? 'warden guards' : 'wardens guard'} this system against you. ${known} ${tap} where ${ships} should fly. ${unseen > 0 ? 'Come close and they wake' : 'Come inside a red ring and its warden wakes'}. ${toTake}`;
    else if (store.isWarlords(system.id) || store.warlordsFort(system.id)) text = `A warlord holds this system, with ${guards > 0 ? `${guards} ${guards === 1 ? 'warden' : 'wardens'} twice as tough as others` : 'no wardens left'}${store.warlordsFort(system.id) ? ' and a fortress. While the fortress stands nobody can take the system, and whoever does keeps the fortress' : ''}. ${known} ${mine > 0 ? `${tap} where ${ships} should fly. ${toTake}` : 'Send many ships, or none.'}`;
    else if (wild && guards > 0) text = `The Tide took this system, and ${guards === 1 ? 'the warden left here has' : `the ${guards} wardens left here have`} turned: twice as tough, hitting harder, and past talking to. ${known} ${mine > 0 ? `${tap} where ${ships} should fly. ${unseen > 0 ? 'Come close and they wake' : 'Come inside a red ring and its warden wakes'}. ${toTake}${wreck}` : `Send ships here to win it back.${wreck}`}`;
    else if (risen) text = `${risen.length === 1 ? 'The world here has' : `${risen.length} worlds here have`} risen. ${mine > 0 ? `${tap} ${risen.length === 1 ? 'it' : 'one'} to fire on it. ` : 'Send ships here to besiege it. '}Inside its red ring it fires back, and it sends out ships a few at a time. Once it has taken enough it sues for peace, with some of what is built on it wrecked${raiders > 0 || den ? '. Raiders may come in for the system after that' : ', and the system is yours'}.`;
    else if (raided && mine > 0) text = `${raiders === 0 ? 'Only a raider den stands between you and this system.' : `${raiders === 1 ? 'A raider wants' : `${raiders} raiders want`} this system, now that nobody guards it.`} ${tap} where ${ships} should fly. Destroy ${raiders === 0 ? 'the den' : `${raiders === 1 ? 'it' : 'them all'}${den ? `, and ${raiders === 1 ? 'its' : 'their'} den in the outskirts,` : ''}`} and the system is yours.${denText} Leave or lose, and it is theirs.${wreck}`;
    else if (raided) text = `${raiders === 0 ? 'Raiders have a den here, and they are' : raiders === 1 ? 'A raider holds this system, and is' : `${raiders} raiders hold this system, and are`} hostile to everyone. Send ships here to destroy ${raiders === 0 ? 'it' : `${raiders === 1 ? 'it' : 'them'}${den ? ` and ${raiders === 1 ? 'its' : 'their'} den` : ''}`} and take the system. Those destroyed are replaced after a while.${wreck}`;
    else if (mine > 0) text = `${tap} to fly ${ships} round ${holder?.id === store.you ? 'your system' : 'this system'}.${settling}${wreck}`;
    else if (holder?.id === store.you) text = `You hold this system. None of your ships are here.${settling}${wreck}`;
    else if (holder) text = `${holder.name} holds this system.`;
    else if (people?.stance === 'ally') text = `${guards} ${guards === 1 ? 'warden guards' : 'wardens guard'} your allies here. ${known} None of your ships are here.`;
    else if (guards > 0) text = `${guards} ${guards === 1 ? 'warden guards' : 'wardens guard'} this system. ${known} Send ships here to deal with its people, or to take it.`;
    else text = 'Nothing guards this system. The first ship to dock here takes it.';
    if (doom?.breakers === null) text += ` ${doomText(doom, mine > 0, '')}`;
    if (foe) text += ` If you let them fight without you, ${autoText(mine)}`;
    if (note.textContent !== text) note.textContent = text;
    const patrol = store.me.patrol?.system === system.id && !store.me.patrol.fighting ? patrolText(store) : null;
    el('sysPatrol').hidden = patrol === null;
    if (patrol) {
      el('sysPay').textContent = patrol.toll.replace(' credits', '');
      el<HTMLButtonElement>('sysPay').disabled = !patrol.payable;
    }
    updateMission(taught ?? missionOf(store, system, friendly));
    const own = el('sysHolder');
    own.querySelector('i')!.style.background = holder?.color ?? (lair !== null ? store.players.get(lair)?.color : undefined) ?? (raided ? RAIDER_COLOR : risen ? REBEL_COLOR : 'transparent');
    own.querySelector('span')!.textContent = holder ? (holder.id === store.you ? 'Held by you' : `Held by ${holder.name}${holder.bot ? ' · Computer' : ''}`) : lair === store.you && lair !== null ? 'Your den' : lair !== null ? `${store.players.get(lair)?.name ?? 'Another pilot'}'s den` : raided ? 'Held by raiders' : risen ? 'In revolt' : 'Nobody holds it';
    updatePeople(system.name, dimmed(store, system.id) ? null : people, mine > 0);
    // Gifts and the rest can wait until the fight for their stores is over.
    if (plea?.here && mine > 0) el('sysPeople').hidden = el('sysYard').hidden = el('sysScan').hidden = el('sysDeal').hidden = el('sysDealNote').hidden = true;
    // On a phone the list of worlds gives way to the ships while there are any to fly.
    document.body.classList.toggle('commanding', mine > 0);
    el('mission').hidden = false;

    updateNews();

    el('sysFlight').hidden = el('sysHint').hidden = mine === 0;
    el('sysOut').hidden = mine === 0;
    el('radar').hidden = mine === 0;
    fieldLayer.chosen = new Set(chosenShips());
    if (mine === 0) return;
    updateShipButtons();
    updateForms();
    const field = store.field?.system === system.id ? store.field : null;
    const rocks = beltOf(systemDetail(data.seed, system)) ? ' Rocks in the asteroid belt wear down ships that fly through it, runners and lances most; bulwarks take no harm.' : '';
    const found = field?.sites.map((site) => `${SITE_INFO[site.kind].name.toLowerCase()}${site.spent ? ' (spent)' : ''}`) ?? [];
    const left = field?.hidden ?? 0;
    const sights = field ? field.sites.length + left : 0;
    el('radarText').textContent = sights === 0 ? 'Radar' : left === 0 ? 'All found' : `${sights - left} of ${sights} found`;
    el('sysOut').textContent = `Beyond the dotted ring are the outskirts, where raiders rove and you see only what is near your ships. ${
      left > 0 ? `${left} ${left === 1 ? 'structure' : 'structures'} still to find; ripples off a ship point roughly towards one.` : 'You have found everything here.'
    }${found.length > 0 ? ` Found: ${found.join(', ')}.` : ''}${rocks}`;
  }
  el('sysNewsClose').addEventListener('click', () => {
    newsRead = store.news.at(-1)?.id ?? newsRead;
    updateField();
  });
  el('sysHint').textContent = matchMedia('(pointer: coarse)').matches ? 'Tap where to fly, or push the round control. Drag to look round.' : 'Click where to fly, or hold W A S D. Arrow keys look round.';

  /** Shows what there is to do here, building its steps afresh only when there are others. */
  let saidNow = '';
  function updateMission({ title, line, tone, goals, said = [], replies = [] }: Mission): void {
    const say = (target: Element, text: string) => {
      if (target.textContent !== text) target.textContent = text;
    };
    el('mission').dataset.tone = tone;
    say(el('missionTitle'), title);
    say(el('missionLine'), line);
    const list = el('missionGoals');
    if (list.children.length !== goals.length) {
      list.replaceChildren(
        ...goals.map(() => {
          const item = document.createElement('li');
          item.append(document.createElement('i'), document.createElement('span'), document.createElement('small'));
          return item;
        }),
      );
    }
    // What has been said, and what can be answered, change seldom, and a button must not move from under a finger.
    const place = closeUp?.place.id ?? '';
    const heard = JSON.stringify([place, said, replies]);
    if (heard !== saidNow) {
      saidNow = heard;
      el('missionSaid').hidden = said.length === 0;
      el('missionSaid').replaceChildren(...said.map(({ who, text }) => {
        const line = document.createElement('p');
        line.append(document.createElement('b'), document.createElement('span'));
        line.children[0]!.textContent = who;
        line.children[1]!.textContent = text;
        return line;
      }));
      el('missionReplies').hidden = replies.length === 0;
      el('missionReplies').replaceChildren(...replies.map(({ id, label, note, not }) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.disabled = not !== undefined;
        button.append(document.createElement('b'), document.createElement('small'));
        button.children[0]!.textContent = label;
        button.children[1]!.textContent = note ?? '';
        button.addEventListener('click', () => {
          // Once it is done the answers change. If it could not be, this one can be given again.
          button.disabled = true;
          setTimeout(() => { button.disabled = false; }, 2500);
          game.reply(place, id);
        });
        return button;
      }));
      const why = [...new Set(replies.flatMap(({ not }) => not ?? []))].join(' ');
      el('missionWhy').hidden = why === '';
      el('missionWhy').textContent = why;
    }
    goals.forEach((goal, i) => {
      const item = list.children[i]!;
      if (item.className !== goal.state) item.className = goal.state;
      say(item.children[1]!, goal.text);
      say(item.children[2]!, goal.value);
    });
  }

  store.subscribe(updateField);

  /** Sends ships to where a part of a relic's story is written, and keeps them in view. */
  function study(system: StarSystem, part: number): void {
    const relic = store.relicAt(system.id);
    const mark = relic && markPost(relic.id, relicPost(data.seed, system), part);
    if (!mark) return;
    if (sheetsBelow()) worldCard.close();
    lookToFly();
    steerTo(mark.x, mark.y);
  }
  const passages = setupPassages(store, data.seed, (relic) => el('entrance').hidden && !(sheetsBelow() && el<HTMLDialogElement>('world').open) && (relic === null || (closeUp?.place.id === relic.at && !closeUp.signal)) && !(closeUp && troubleAt(closeUp.place.id)), () => sound.play('relic', { gain: 0.7 }));
  const worldCard = setupWorldCard(store, data.seed, { onStudy: study, onWake: (relic, at) => game.wake(relic, at), onScan: (at, body) => game.scan(at, body), onScanAll: (at) => game.survey(at), onRaise: (at, body, kind) => game.raise(at, body, kind, rigFor(at)), onRig: (at, body, kind) => game.rig(at, body, kind, rigFor(at)), onRaze: (at, body, kind) => game.raze(at, body, kind), onYard: visitYard });

  /** Shows what is known of a world, and what can be done about it. */
  function openWorld(body: number, port = false): void {
    if (!closeUp || closeUp.signal) return;
    const system = closeUp.place;
    if (body === YARD) {
      // Its buttons are those of the system's details on the map, which have to be about this one.
      panel.show(system);
      updateOrders();
    }
    if (sheetsBelow()) passages.hush();
    worldCard.open(system, systemDetail(data.seed, system), body, port);
  }

  /** The city there is to see on a world that has risen and has none on record: less of it, and then all dark, as the siege goes on. */
  function risenCities(system: string, works: readonly Work[]): Work[] {
    return (store.risenAt(system) ?? []).filter(({ body }) => !works.some((work) => work.body === body && work.kind === 'city')).map(({ body, hull, max }) => {
      const share = (store.field?.system === system ? store.field.units.get(risenId(body))?.hull ?? hull : hull) / max;
      return { body, kind: 'city', level: Math.max(1, Math.ceil(share * 3)), doneAt: null, hurt: share < 0.34, mendsAt: null };
    });
  }

  /** What is built on the worlds in view, on them and in the list of them. */
  function updateSettled(): void {
    if (!closeUp || closeUp.signal) return;
    const system = closeUp.place;
    const works = store.worksAt(system.id);
    closeUp.view.furnish([...works, ...risenCities(system.id, works)]);
    const rests = store.relicAt(system.id);
    systemPanel.setRelic(rests && relicKind(rests.id).name);
    const scanned = store.scans.get(system.id)?.bodies ?? [];
    const detail = systemDetail(data.seed, system);
    systemPanel.setMarks([...detail.bodies, null].map((_, i) => {
      const built = worksNote(works, i);
      if (built) return { text: built, good: true };
      if (!isKnown(detail, i, scanned)) return { text: 'not scanned', good: false };
      if (isRich(data.seed, system, i)) return { text: 'rich', good: true };
      if (!scanned.includes(i)) return { text: '', good: false };
      return canSettle(data.seed, system, i) ? { text: 'can settle', good: true } : { text: 'scanned', good: false };
    }), store.natives && (store.holdings.get(system.id) === store.you || works.some((work) => work.body === ORBIT)) ? [store.players.get(store.holdings.get(system.id) ?? '')?.capital === system.id ? 'shipyard' : '', orbitNote(works, 2)].filter(Boolean).join(', ') : null);
  }
  store.subscribe(updateSettled);

  /** Follows one world with the camera, or returns to the overview with -1. */
  function focusBody(body: number): void {
    if (!closeUp) return;
    roaming = false;
    closeUp.focus = body;
    systemPanel.setFocus(body);
    if (body < 0) return systemOverview();
    const position = closeUp.view.bodyPosition(body);
    // View it from the sunward side, a little off to one side, so most of the
    // lit face shows.
    systemRig.lookFrom(Math.atan2(-position.x, -position.z) + 0.75, 1.15);
    systemRig.flyTo(position, closeUp.view.bodyRadius(body) * 7 + 8, ...clearOfHud());
  }

  /** Looks at the space round the main world, where stations stand. */
  function lookAtOrbit(): void {
    if (!closeUp) return;
    closeUp.focus = -1;
    systemPanel.setFocus(-1);
    systemRig.flyTo(closeUp.view.bodyPosition(closeUp.view.mainIndex), 95 * FIELD_SCALE, ...clearOfHud());
  }

  // --- Layers ------------------------------------------------------------

  setupLayers((layers) => {
    galaxy.overlays.regions.visible = layers.regions;
    galaxy.overlays.lanes.visible = layers.lanes;
    galaxy.grid.visible = layers.grid;
    events.showReach = layers.reach;
    state.showGrid = layers.grid;
    state.showNames = layers.names;
  });

  // --- Pointer: hover feedback, click to select, double-click to fly ------

  /** The capital's shipyard or the relic that the mouse is over. */
  let mark: ReturnType<typeof fieldLayer.pickMark> = null;
  sceneCanvas.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    if (closeUp) {
      closeUp.hover = systemRig.dragged && e.buttons ? -1 : closeUp.view.pick(e.clientX, e.clientY);
      mark = fieldLayer.pickMark(e.clientX, e.clientY);
      const aiming = shipsHere().length > 0 && fieldLayer.pickEnemy(e.clientX, e.clientY) !== null;
      sceneCanvas.classList.toggle('aiming', aiming);
      sceneCanvas.classList.toggle('pointing', !aiming && (closeUp.hover >= 0 || mark !== null || fieldLayer.pickRig(e.clientX, e.clientY) !== null));
      return;
    }
    state.hover = rig.dragged && e.buttons ? -1 : labels.pick(e.clientX, e.clientY);
    sceneCanvas.classList.toggle('pointing', state.hover >= 0 || ships.pick(e.clientX, e.clientY) !== null || ships.pickFreighter(e.clientX, e.clientY) !== null || ships.pickSignal(e.clientX, e.clientY) !== null);
  });
  sceneCanvas.addEventListener('pointerleave', () => {
    state.hover = -1;
    mark = null;
    if (closeUp) closeUp.hover = -1;
  });
  // Dragging over the map draws a box round ships to choose, as in a system. The right button, or Q and E, turns it.
  rig.boxes = () => store.link === 'online' && store.myShips.length > 0;
  rig.onBox = (box, done, add) => {
    ships.box = done ? null : box;
    if (!done || !box || Math.max(box.x1 - box.x0, box.y1 - box.y0) < 5) return;
    const inside = ships.within(box, store);
    if (inside.length === 0) return;
    choose(add ? [...chosen, ...inside] : inside);
    showChosen();
  };
  sceneCanvas.addEventListener('pointerdown', () => popovers.close());
  sceneCanvas.addEventListener('pointerup', (e) => {
    // The right button sends the ships chosen, as does Ctrl and a click on a Mac.
    if (!closeUp && !rig.dragged && (e.button === 2 || (e.button === 0 && e.ctrlKey))) {
      const signal = ships.pickSignal(e.clientX, e.clientY);
      if (signal) {
        chooseSignal(signal);
        return explore(signal);
      }
      const to = labels.pick(e.clientX, e.clientY);
      if (to < 0) return;
      select(to);
      sendTo(data.systems[to]!);
      return;
    }
    if (e.button !== 0) return;
    if (closeUp) {
      if (systemRig.dragged) return;
      // With ships here, a tap sends them: the point tapped, in the plane of the orbits, measured from the main world.
      const system = closeUp.place.id;
      const field = store.field?.system === system ? store.field : null;
      const enemy = field && shipsHere().length > 0 ? fieldLayer.pickEnemy(e.clientX, e.clientY, e.pointerType === 'touch' ? 26 : undefined) : null;
      // A Rigger flies itself, so a press on one is about it, and nothing the ships should hear of.
      const rigger = enemy ? null : fieldLayer.pickRig(e.clientX, e.clientY, e.pointerType === 'touch' ? 24 : undefined);
      if (rigger) return pickRig(rigger, false);
      const clicked = field && fieldLayer.pick(e.clientX, e.clientY);
      if (clicked && (shipsHere().length > 1 || rigPicked)) {
        // It is in view already, so the view stays where it is.
        const stay = roaming;
        pickShip(clicked, e.shiftKey);
        if (stay) [roaming, seeking] = [true, false];
        return;
      }
      if (enemy) return goFor(enemy);
      // What stands in the space here opens the card of the world it belongs to.
      const built = field && fieldLayer.pickBuilt(e.clientX, e.clientY);
      if (built) return openWorld(onPort(built.kind) ? YARD : built.body, built.kind === 'city');
      const mark = fieldLayer.pickMark(e.clientX, e.clientY);
      if (mark) return openWorld(mark === RELIC_ID ? RELIC : YARD);
      const world = closeUp.view.pick(e.clientX, e.clientY, shipsHere().length > 0);
      if (world >= 0) {
        // While ships are flown the camera stays with them.
        if (shipsHere().length === 0) focusBody(world);
        return openWorld(world);
      }
      const ground = field && [...field.units.values()].some((unit) => unit.owner === store.you && !isPost(unit.id)) ? systemRig.groundAt(e.clientX, e.clientY) : null;
      if (ground) {
        const main = closeUp.view.bodyPosition(closeUp.view.mainIndex);
        steerTo((ground.x - main.x) / FIELD_SCALE, (ground.z - main.z) / FIELD_SCALE);
      }
      return;
    }
    if (rig.dragged) return;
    // Clicking one of this player's ships selects it for orders.
    // A fingertip is far less exact than a mouse.
    const reach = e.pointerType === 'touch' ? 24 : undefined;
    const shipHit = ships.pick(e.clientX, e.clientY, reach);
    if (shipHit) {
      // All that are there with it; Shift takes them in with the others, or leaves them out if they are in.
      const group = besides(store.ships.get(shipHit)!).map((ship) => ship.id);
      const all = group.every((id) => chosen.has(id));
      choose(!e.shiftKey ? group : all ? [...chosen].filter((id) => !group.includes(id)) : [...chosen, ...group]);
      showChosen();
      return;
    }
    const light = ships.pickSignal(e.clientX, e.clientY, e.pointerType === 'touch' ? 26 : undefined);
    chooseSignal(light);
    if (light) return;
    // Freighters keep moving while a pilot aims, so a click near one is enough where there is no system.
    const hit = labels.pick(e.clientX, e.clientY, reach);
    const carrier = ships.pickFreighter(e.clientX, e.clientY, reach) ?? (hit < 0 ? ships.pickFreighter(e.clientX, e.clientY, 32) : null);
    chooseFreighter(carrier);
    if (carrier) return;
    if (hit < 0) return;
    select(hit);
  });
  sceneCanvas.addEventListener('dblclick', (e) => {
    if (closeUp) return;
    const hit = labels.pick(e.clientX, e.clientY);
    if (hit >= 0) return select(hit, true);
    const ground = rig.groundAt(e.clientX, e.clientY);
    if (ground) rig.flyTo(ground, rig.distance * 0.45);
  });

  // --- Toolbar and keyboard ------------------------------------------------

  const hint = el('hint');
  const activeRig = () => (closeUp ? systemRig : rig);
  keepPinches((factor, x, y) => {
    if (!paint.showing && !document.querySelector('dialog:modal')) activeRig().zoomAt(factor, x, y);
  });
  el('zoomIn').addEventListener('click', () => activeRig().zoomBy(0.6));
  el('zoomOut').addEventListener('click', () => activeRig().zoomBy(1 / 0.6));
  const showSound = () => {
    const button = el('soundBtn');
    const says = { on: 'everything', quiet: 'no background', off: 'off' }[sound.wants];
    button.dataset.hears = sound.wants;
    button.setAttribute('aria-label', `Sound: ${says}`);
    button.title = `Sound: ${says} (M)`;
  };
  const switchSound = () => {
    sound.turn();
    updateAmbience();
    showSound();
  };
  showSound();
  el('soundBtn').addEventListener('click', switchSound);
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'KeyM' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || document.activeElement instanceof HTMLInputElement) return;
    switchSound();
  });
  el('resetBtn').addEventListener('click', () => (closeUp ? resetView() : rig.reset()));
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || document.activeElement instanceof HTMLInputElement || document.querySelector('dialog:modal')) return;
    if (systemRig.dropBox() || rig.dropBox() || popovers.close()) return;
    if (worldCard.showing) return worldCard.close();
    if (!closeUp && ships.signal) return chooseSignal(null);
    if (!closeUp && ships.freighter) return chooseFreighter(null);
    if (!closeUp) select(-1);
    else if (rigPicked) dropRig();
    else if (closeUp.focus >= 0 && !closeUp.signal) focusBody(-1);
    else exitSystem();
  });

  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || document.activeElement instanceof HTMLInputElement || document.querySelector('dialog:modal')) return;
    // These move and turn the view of the galaxy, and of a system with no ships to fly.
    const here = shipsHere();
    if (e.code in FLY_KEYS) {
      e.preventDefault();
      flyKeys.add(e.code);
      hint.classList.add('gone');
      if (here.length > 0) lookToFly();
      return;
    }
    if (e.code in LOOK_KEYS) {
      // In a list or on a slider they do what they do there.
      if (document.activeElement instanceof HTMLSelectElement || document.activeElement?.closest('[role="listbox"], [role="slider"]')) return;
      e.preventDefault();
      lookKeys.add(e.code);
      hint.classList.add('gone');
      return;
    }
    if (e.code in TURN_KEYS) return void turnKeys.add(e.code);
    if (here.length === 0) return;
    if (e.code === 'Space' && !(document.activeElement instanceof HTMLButtonElement)) {
      e.preventDefault();
      if (!e.repeat) useSpecials();
    } else if (e.code === 'KeyF' && !e.repeat) {
      formShips();
    } else if (e.code === 'KeyT' && !e.repeat) {
      const chosen = chosenShips();
      const enemy = fieldLayer.nextEnemy(store.field?.units.get(chosen[0] ?? '')?.target ?? null);
      if (enemy) goFor(enemy);
    } else if (!e.repeat && /^Digit\d$/.test(e.code)) {
      const n = Number(e.code.slice(5));
      if (n === 0) {
        rigPicked = null;
        picked.clear();
        updateField();
      } else if (here[n - 1]) pickShip(here[n - 1]!, e.shiftKey);
    }
  });
  window.addEventListener('keyup', (e) => {
    flyKeys.delete(e.code);
    turnKeys.delete(e.code);
    lookKeys.delete(e.code);
  });
  // A button pressed with the pointer lets go of the keyboard, so that Space goes to the ships and not to it again.
  for (const id of ['systemPanel', 'soundBtn', 'hud']) {
    el(id).addEventListener('click', (e) => {
      if (e.detail > 0 && document.activeElement instanceof HTMLButtonElement) document.activeElement.blur();
    });
  }
  // A key let go of while another window has the keyboard is never heard of.
  const letGo = () => {
    flyKeys.clear();
    turnKeys.clear();
    lookKeys.clear();
    mouse = null;
    systemRig.dropBox();
    rig.dropBox();
    stick.release();
  };
  window.addEventListener('blur', letGo);
  document.addEventListener('visibilitychange', letGo);

  if (matchMedia('(pointer: coarse)').matches) hint.textContent = 'Drag to move, pinch to zoom, twist to turn. Hold a finger down, then drag a box round ships to choose them.';
  sceneCanvas.addEventListener('pointerdown', () => hint.classList.add('gone'), { once: true });
  sceneCanvas.addEventListener('wheel', () => hint.classList.add('gone'), { once: true, passive: true });

  // --- Deep links: ?system=<id>[&view=system] --------------------------------

  const query = new URLSearchParams(location.search);
  const linked = indexById.get(query.get('system') ?? '');
  if (linked !== undefined) {
    select(linked, true);
    if (query.get('view') === 'system') enterSystem(linked, true);
  }

  if (query.has('debug')) {
    Object.assign(window, {
      __fieldProject: (x: number, y: number) => {
        if (!closeUp) return null;
        const main = closeUp.view.bodyPosition(closeUp.view.mainIndex);
        const v = new THREE.Vector3(main.x + x * FIELD_SCALE, 0, main.z + y * FIELD_SCALE).project(systemCamera);
        return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight };
      },
      __atlas: { data, rig, stain, systemRig, state, select, routeGraph, enterSystem, exitSystem, chooseFreighter, enterSignal, goToSignal, focusBody, closeUp: () => closeUp, store, game, ships, labels, events, sound, fieldLayer, fieldScene, chosen: () => chosen, choose, sendTo },
    });
  }

  if (import.meta.env.DEV) watchPage(sceneCanvas, renderer, { store, ships, events, labels, sound, camera: rig, fieldLayer, fieldScene }, () => `${closeUp ? 'system' : 'map'}, camera ${activeRig().distance.toFixed(0)} away, ${store.link}`);

  const timer = new THREE.Timer();
  const fieldPoint = new THREE.Vector3();
  renderer.setAnimationLoop((timestamp) => {
    timer.update(timestamp);
    const dt = Math.min(timer.getDelta(), 0.1);
    const time = timer.getElapsed();
    // The map stands still behind the paint shop, which has a ship of its own to draw.
    if (paint.showing) return;

    if (closeUp) {
      const { view, focus: followed, belt } = closeUp;
      const before = followed >= 0 ? view.bodyPosition(followed) : null;
      view.update(time);
      // Carry the camera along with the world it is following, turning with
      // its orbit so the lit side stays in view.
      // Where ships are flown it only moves along, or they would slide about the screen while they stand still.
      const flying = followed === view.mainIndex && shipsHere().length > 0;
      if (before) systemRig.follow(before, view.bodyPosition(followed), !flying);
      moveView(dt);
      if (gazing) systemRig.turnBy(dt * 0.14);
      systemRig.update(dt);
      const here = closeUp.place;
      // The last look at a place where every ship is lost stays only long enough to see them go.
      if (store.field?.over && Date.now() - store.field.over > ([...store.field.units.keys()].some(isBreaker) ? LAST_LOOK_TIDE_MS : LAST_LOOK_MS)) store.clearField();
      const field = store.link === 'online' && store.field?.system === here.id ? store.field : null;
      const scanning = store.scans.get(here.id)?.scanning;
      closeUp.scan = scanning ? { body: scanning.body, share: scanning.doneAt === null ? 0 : Math.min(1, Math.max(0, 1 - (scanning.doneAt - store.now()) / SCAN_MS)) } : null;
      const units = field && unitsNow(field);
      const kind = wardenKindOf(here);
      const ruined = store.greats.get(here.id);
      const relic = closeUp.signal ? null : store.relicAt(here.id);
      const lord = closeUp.signal ? undefined : store.players.get(store.holdings.get(here.id) ?? '');
      const capital = store.natives && lord?.capital === here.id ? lord : null;
      const { ground, lost } = groundHere();
      const middle = view.bodyPosition(view.mainIndex);
      const setting = {
        main: middle,
        sunColor: view.sunColor,
        wardens: kind,
        // Wardens wear what they are to this player: enemies if roused, whatever their people think.
        stance: field?.roused ? 'enemy' as const : store.peopleAt(here.id)?.stance ?? 'enemy' as const,
        // Ships pass over a wreck as they do over a world.
        clearance: (x: number, z: number) => Math.max(view.clearance(x, z), fieldScene.places.rise(x - middle.x, z - middle.z)),
        belt,
        places: ground.places,
        lost,
        ruin: ruined?.hurt ? { kind: ruined.kind, parts: ruined.parts, ...greatPost(data.seed, here, GREAT_ID) } : null,
        // A capital has a shipyard that nobody built, unless one was there before.
        yard: capital && !hasStation(store.worksAt(here.id), 'shipyard') && !store.worksAt(here.id).some((work) => work.kind === 'shipyard') ? { owner: capital.id, ...workPost(data.seed, here, { body: ORBIT, kind: 'shipyard' }) } : null,
        // And a spaceport for it, where there is no city yet to have one.
        port: capital && !store.worksAt(here.id).some((work) => work.kind === 'city' && work.body === view.mainIndex && work.level > 0) ? { owner: capital.id, ...workPost(data.seed, here, { body: view.mainIndex, kind: 'city' }) } : null,
        relic: relic ? { power: relic.id, wielded: store.wielderOf(relic) !== null, awake: isAwake(relic, store.now()), ...relicPost(data.seed, here), marks: relicMarks(store, data.seed, relic, here) } : null,
        worldRadius: (body: number) => view.bodyRadius(body),
        waiting: closeUp.signal ? [] : store.waitingRiggers(here.id).map(({ id, owner }, n) => ({ id, owner, ...rigBerth(data.seed, here, n) })),
        rising: units ? risingAt(store, data.seed, here) : [],
        tide: closeUp.signal ? null : waveAt(store, data.seed, here.id),
        muster: closeUp.signal ? null : musterAt(store, data.seed, here.id),
        nearing: closeUp.signal ? null : nearing(store, data.seed, here.id),
        dark: closeUp.signal ? 0 : dusky,
      };
      fieldScene.update(store, here.id, units, setting, systemCamera, systemRig.distance, time, dt, innerWidth, innerHeight, dpr);
      // A blast is felt as well as seen, by those who do not mind things moving.
      const jolt = reducedMotion ? 0 : fieldScene.jolt ** 2 * systemRig.distance * 0.012;
      systemCamera.position.x += Math.sin(time * 71) * jolt;
      systemCamera.position.y += Math.sin(time * 93 + 1) * jolt;
      systemCamera.updateMatrixWorld();
      renderer.render(view.scene, systemCamera);
      view.drawLabels(labelCanvas, systemCamera, dpr, closeUp);
      // The game's ships and holder are shown round the system's main world.
      const world = view.mainWorld();
      if (world) ships.drawCloseUp(store, here.id, world, time, dpr);
      const { main } = setting;
      const project = (x: number, y: number, up = 0) => {
        fieldPoint.set(main.x + x * FIELD_SCALE, up, main.z + y * FIELD_SCALE).project(systemCamera);
        return { x: (fieldPoint.x * 0.5 + 0.5) * innerWidth, y: (-fieldPoint.y * 0.5 + 0.5) * innerHeight };
      };
      if (!units) fieldLayer.rest();
      else fieldLayer.draw(store, fieldScene, units, data.seed, here.id, kind, project, time, dpr);
      fieldLayer.drawMarks(fieldScene, {
        ...(units && setting.yard && { [YARD_ID]: { text: 'Shipyard', color: capital!.color } }),
        ...(relic && { [RELIC_ID]: { text: relicKind(relic.id).name, color: RELIC_COLOR } }),
      }, relic && units ? setting.relic!.marks : [], units ? setting.waiting.map(({ id, owner }) => ({ id, name: owner === store.you ? 'Your Rigger' : `${store.players.get(owner)?.name ?? 'Someone'}'s Rigger`, color: store.players.get(owner)?.color ?? '#ffffff', own: owner === store.you })) : [], mark, project, dpr);
      if (units && !el('radar').hidden) radar.draw(store, units, here.id, kind, fieldLayer.chosen, fieldLayer.goal, belt, ground.places, setting.relic, systemRig.azimuth, time, dpr);
      flyByHand(Date.now());
      keepInView(dt);
      checkRig();
      if (!el('sysFlight').hidden) {
        updateShipButtons();
        el('flightFind').hidden = !roaming || rigPicked !== null;
      }
      updateQuarry();
      updateSpecial();
      return;
    }

    moveView(dt);
    rig.update(dt);
    galaxy.update(time, rig.distance);
    stain.update(time, dt);
    renderer.render(galaxy.scene, camera);
    labels.draw(camera, rig.distance, state);
    events.draw(camera, store, innerWidth, innerHeight, dpr);
    ships.draw(camera, store, selectedShip, chosen, innerWidth, innerHeight, dpr);
  });

  const loader = el('loader');
  loader.classList.add('done');
  // Remove it outright so a stalled fade can never leave it over the map.
  setTimeout(() => loader.remove(), 700);
}

loadGalaxy()
  .then(start)
  .catch((error: unknown) => {
    console.error(error);
    el('loaderText').textContent = 'The map could not load. Check your connection and reload the page.';
  });
