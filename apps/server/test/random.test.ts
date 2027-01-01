import { describe, expect, it, vi } from 'vitest';
import {
  ROLES,
  HUNGER_MS,
  DRIVEN_HUNGER,
  DRIVEN_YIELD,
  PRESSED_PAY,
  candidatesAt,
  isCruel,
  RESISTANCE_FROM,
  KEEPERS_KEPT,
  tyrantAt,
  courtTurn,
  type Governor,
  FIT_IDS,
  FORMATION_IDS,
  CREDIT_CAP,
  guardedBy,
  rhythmOf,
  tideTime,
  type TideRhythm,
  signalAhead,
  signalAt,
  signalHeart,
  signalPlan,
  type SignalKind,
  isStronghold,
  type Signal,
  type Plea,
  type Craft,
  isLaden,
  mostPleas,
  PARTNER_TRUST,
  MOST_FLEET,
  MOST_UNREST,
  type Unrest,
  GROUND_KINDS,
  STATION_KINDS,
  PART_KINDS,
  ORBIT,
  hasStation,
  mostLevels,
  cityGuards,
  cityPays,
  empireUpkeep,
  fleetUpkeep,
  noCosts,
  paceWhen,
  sumCosts,
  upkeepAt,
  depotId,
  hasSettlers,
  roomAt,
  roomTaken,
  noStock,
  stockAt,
  systemDetail,
  workKindsAt,
  richAt,
  yieldsOf,
  HOLD,
  LOOT_CAP,
  PILE_CAP,
  RAID_MS,
  SENSOR_RAID,
  RETRY_MS,
  pileAt,
  totalOf,
  type Freighter,
  type Rigger,
  MOST_RIGGERS,
  crewSpeed,
  isRising,
  type Pile,
  type Raiders,
  RESOURCES,
  STOCK_CAP,
  type Works,
  MAX_DEFENCE,
  BATTERY,
  MAX_FLEET,
  WATCH_CYCLE_MS,
  buildRouteGraph,
  createRng,
  creditsAt,
  generateGalaxy,
  isDark,
  riftReachesAt,
  GREAT_HOLD,
  GREAT_ID,
  GREAT_KINDS,
  refugeAt,
  SHARE_FROM,
  GREAT_USES,
  PARTS,
  PART_STOCK,
  RING_ID,
  gateWorks,
  greatInAction,
  hasGreatCity,
  hides,
  isFinished,
  shipsWorth,
  withGates,
  type GreatWork,
  travelHoursFrom,
  supplyTree,
  ALLY_TRUST,
  TRADE_SHARE,
  peopleOf,
  economyOf,
  supplyLine,
  tradeShare,
  outskirtsOf,
  type Build,
  type Field,
  type Holding,
  type Player,
  type Relic,
  type Rift,
  LANDFALL_LIMIT_MS,
  type Wild,
  type Tide,
  type Ship,
  type Season,
  ENDINGS,
  FRAGMENTS,
} from '@galaxy/shared';
import { MemoryStore, type Account } from '../src/store.ts';
import { World } from '../src/world.ts';

// The server's ids are random, and what it does first can depend on them. Here they come from the seed, so that a seed always plays the same game.
const ids = vi.hoisted(() => ({ state: 1 }));
vi.mock('node:crypto', async (original) => ({
  ...(await original<typeof import('node:crypto')>()),
  randomBytes: (size: number) => Buffer.from(Array.from({ length: size }, () => (ids.state = (ids.state * 48271) % 2147483647) >>> 8 & 255)),
}));

// Players doing random things, sensible or not, for a long time. After every
// step the game must still obey its own rules, and a client that only ever saw
// the deltas must hold exactly what the server holds.

const galaxy = generateGalaxy(11, 120);
const economies = new Map(galaxy.systems.map((s) => [s.id, economyOf(s)]));
const size = new Map(galaxy.systems.map((s) => [s.id, guardedBy(galaxy.seed, s)]));
const systemOf = new Map(galaxy.systems.map((s) => [s.id, s]));
const graph = buildRouteGraph(galaxy);
const hoursFrom = new Map(galaxy.systems.map((s) => [s.id, travelHoursFrom(graph, s.id)!]));
const byId = <T extends { id: string }>(items: T[]) => [...items].sort((a, b) => a.id.localeCompare(b.id));
/** The server's own bookkeeping on a journey is not sent with every change, so it is left out of comparisons. */
const sent = (ship: Ship): Ship => (ship.journey ? { ...ship, journey: { ...ship.journey, passed: undefined } } : ship);

/** With `fleets`, everyone starts with nine more ships of all kinds. With `leaving`, someone is removed now and then, and someone new comes. With `story`, they look for the story of the season and end it. With `empires`, everyone starts with mines in the systems round their first, which freighters serve. With `dispatches`, peoples ask for help, and now and then some traders come to trust someone as much as they can. */
function play(seed: number, steps: number, natives = false, fleets = false, leaving = false, empires = false, piracy = false, story = false, dispatches = false, tides: true | TideRhythm = true) {
  ids.state = seed + 1;
  const rng = createRng(seed);
  const stationsRng = createRng(seed + 1000);
  const signalsRng = createRng(seed + 2000);
  const courtRng = createRng(seed + 3000);
  const pirateRng = createRng(seed + 4000);
  const greatRng = createRng(seed + 5000);
  const storyRng = createRng(seed + 6000);
  const wakeRng = createRng(seed + 7000);
  const voicesRng = createRng(seed + 8000);
  const dealsRng = createRng(seed + 9000);
  const governors = new Map<string, Governor>();
  const clock = { now: 5_000_000 };
  const store = new MemoryStore();
  const world = new World(galaxy, store, () => clock.now, () => rng.next(), 1, tides, true, natives, empires, empires, story ? null : false, { dispatches, prototypes: dispatches });
  let season: Season | null = null;
  const seen = { players: new Map<string, Player>(), ships: new Map<string, Ship>(), builds: new Map<string, Build>(), holdings: new Map<string, Holding>(), rifts: new Map<string, Rift>(), tide: null as Tide | null, wild: new Map<string, Wild>(), unrest: new Map<string, Unrest>(), raiders: new Map<string, number>(), works: new Map<string, Works>(), greats: new Map<string, GreatWork>(), freighters: new Map<string, Freighter>(), riggers: new Map<string, Rigger>(), piles: new Map<string, Pile>(), loot: new Map<string, Raiders['loot']>(), suppliers: new Set<string>() };
  const signals = new Map<string, Signal>();
  const pleas = new Map<string, Plea>();
  const pleaRng = createRng(seed + 7000);
  const counts = { quieted: 0, hired: 0, talked: 0, hungry: 0, gone: 0, replied: 0, heardBack: 0, logs: 0, darkened: new Set<string>(), passed: new Set<string>(), givenAway: new Set<string>(), stood: 0, ripples: 0, woken: 0, stranded: 0, fetched: 0, foresaw: 0, pleas: 0, thanked: 0, letDown: 0, sentGoods: 0, manned: 0, waited: 0, scrapped: 0, published: 0, given: 0, backed: 0, ended: 0, begun: 0, opened: 0, finished: 0, downed: 0, crossed: 0, flagships: 0, stopped: 0, ransacked: 0, turned: 0, settledDown: 0, sorties: 0, sacked: 0, rehoused: 0, unseen: 0, appointed: 0, tyrants: 0, pressed: 0, resisted: 0, answered: 0, taken: 0, broke: 0, roles: 0, signals: 0, sent: 0, there: 0, rewarded: 0, joined: 0, starved: 0, forts: 0, stations: 0, carried: 0, waylaid: 0, saved: 0, robbed: 0, robbing: 0, escorted: 0, surveyed: 0, raised: 0, grown: 0, struck: 0, mended: 0, levied: 0, avenged: 0, built: 0, unfinished: 0, queued: 0, cancelled: 0, held: 0, refits: 0, gifts: 0, befriended: 0, trade: 1, settled: 0, fits: 0, shared: 0, guns: 0, wardens: 0, battles: 0, blockades: 0, shotDown: 0, stormed: 0, repairs: 0, left: 0, captures: 0, cutOff: 0, exiles: 0, moved: 0, rifts: 0, healed: 0, crossings: 0, convoys: 0, retreats: 0, sieges: 0, patrols: 0, fell: 0, withstood: 0, left_: 0, wild: 0, tamed: 0, tides: 0, raided: 0, rose: 0, restless: 0, quelled: 0 };
  world.onVoice = (_to, voice) => {
    expect(voice.text).not.toMatch(/undefined|null|NaN/);
    counts.logs++;
  };
  world.onNews = (_to, text) => {
    counts.heardBack += Number(/whom you gave fuel|sitting by one lamp|telling the truth about the wreck|was a raider/.test(text));
    counts.pressed += Number(/ has pressed another crew into service\./.test(text));
    counts.fetched += Number(/^Everyone who got away from .* is safe/.test(text));
    counts.thanked += Number(/^The raiders are gone from .* trust you more/.test(text) || /^The raiders are gone from .* now your allies/.test(text));
    counts.letDown += Number(/trust you less/.test(text));
    counts.sacked += Number(/^Your den at .* is destroyed|destroyed your den at /.test(text));
    counts.settledDown += Number(/ your pirate days are over\./.test(text));
    counts.rewarded += Number(/^(Derelict stripped|The settlers are awake|The vault is open|Its engines are running|Recovered from the Tide|The den is destroyed)/.test(text));
    counts.starved += Number(/ has given up\./.test(text));
    counts.talked += Number(/ talked: .* had paid them to come\.$/.test(text));
    counts.hungry += Number(/^A raider has left /.test(text));
    counts.gone += Number(/ have gone for good, and burned their den/.test(text));
    counts.forts += Number(/^The warlord's fortress at /.test(text));
    counts.saved += Number(/ were driven off\. Your freighter/.test(text));
    counts.robbed += Number(/^You robbed /.test(text));
    if (/^You destroyed the (spaceport|granary|ore depot|fuel depot) of /.test(text)) counts.struck++;
  };
  world.onDelta = (delta) => {
    if (delta.season) {
      counts.ended += Number(delta.season.over !== null && !season?.over);
      season = structuredClone(delta.season);
    }
    for (const player of delta.players ?? []) {
      counts.resisted += Number(player.raid?.rebels === true && !seen.players.get(player.id)?.raid?.rebels);
      if (seen.players.get(player.id)?.capital && !player.capital) counts.exiles++;
      seen.players.set(player.id, structuredClone(player));
    }
    for (const ship of delta.ships ?? []) seen.ships.set(ship.id, structuredClone(sent(ship)));
    for (const id of delta.gone ?? []) seen.ships.delete(id);
    for (const id of delta.left ?? []) {
      counts.left_++;
      seen.players.delete(id);
    }
    for (const build of delta.builds ?? []) seen.builds.set(build.id, { ...build });
    for (const id of delta.unbuilt ?? []) {
      // Finished if it is now a ship, and otherwise lost.
      if (seen.ships.has(id)) counts.built++;
      else counts.unfinished++;
      seen.builds.delete(id);
    }
    for (const holding of delta.holdings ?? []) {
      const before = seen.holdings.get(holding.system);
      if (before && before.owner !== holding.owner) counts.captures++;
      if (holding.darkAt !== null && (before?.owner !== holding.owner || before.darkAt === null)) counts.cutOff++;
      seen.holdings.set(holding.system, { ...holding });
    }
    for (const system of delta.freed ?? []) {
      counts.fell++;
      seen.holdings.delete(system);
    }
    for (const signal of delta.signals ?? []) {
      counts.signals += Number(!signals.has(signal.id));
      signals.set(signal.id, { ...signal });
    }
    for (const id of delta.faded ?? []) signals.delete(id);
    for (const system of delta.answered ?? []) pleas.delete(system);
    for (const plea of delta.pleas ?? []) {
      counts.pleas += Number(!pleas.has(plea.system));
      pleas.set(plea.system, structuredClone(plea));
    }
    for (const governor of delta.governors ?? []) {
      counts.taken += Number(governor.captor !== null && !governors.get(governor.id)?.captor);
      governors.set(governor.id, structuredClone(governor));
    }
    for (const id of delta.resigned ?? []) governors.delete(id);
    for (const { system, left, den, loot } of delta.raiders ?? []) {
      seen.raiders.set(system, left + (den ? 1000 : 0));
      seen.loot.set(system, loot);
    }
    for (const freighter of delta.freighters ?? []) {
      const before = seen.freighters.get(freighter.id);
      counts.carried += Number(freighter.journey !== null && !freighter.back && before?.journey === null);
      counts.waylaid += Number(freighter.raid !== null && !before?.raid);
      counts.sentGoods += Number(freighter.gift === true && isLaden(freighter) && !(before && isLaden(before)));
      seen.freighters.set(freighter.id, structuredClone(freighter));
    }
    for (const id of delta.scrapped ?? []) counts.scrapped += Number(seen.riggers.delete(id));
    for (const rigger of delta.riggers ?? []) seen.riggers.set(rigger.id, structuredClone(rigger));
    for (const id of delta.retired ?? []) seen.freighters.delete(id);
    for (const pile of delta.piles ?? []) seen.piles.set(pile.system, structuredClone(pile));
    for (const works of delta.works ?? []) {
      const before = seen.works.get(works.system);
      for (const work of works.works) {
        const was = before?.works.find((other) => other.body === work.body && other.kind === work.kind);
        counts.raised += Number(!was && work.level === 0);
        counts.grown += Number(was !== undefined && work.level > was.level);
        counts.mended += Number(was !== undefined && was.hurt && !work.hurt);
      }
      counts.levied += Number(works.guards > (before?.guards ?? 0));
      counts.avenged += Number(works.guards < (before?.guards ?? 0));
      seen.works.set(works.system, structuredClone(works));
    }
    for (const system of delta.dismantled ?? []) seen.greats.delete(system);
    for (const great of delta.greats ?? []) {
      const before = seen.greats.get(great.system);
      counts.begun += Number(!before);
      counts.finished += Number(isFinished(great) && before !== undefined && !isFinished(before));
      counts.opened += Number(great.to?.opensAt === null && before?.to?.opensAt !== null);
      counts.downed += Number(great.hurt && !before?.hurt);
      seen.greats.set(great.system, structuredClone(great));
    }
    for (const ship of delta.ships ?? []) counts.flagships += Number(ship.fit === 'flagship');
    for (const unrest of delta.unrest ?? []) {
      const before = seen.unrest.get(unrest.system);
      if (unrest.worlds && !before?.worlds) counts.rose++;
      if (!unrest.worlds && before?.worlds) counts.quelled++;
      if (unrest.level > 0 && !before) counts.restless++;
      if (unrest.level === 0 && !unrest.worlds) seen.unrest.delete(unrest.system);
      else seen.unrest.set(unrest.system, unrest);
    }
    for (const wild of delta.wild ?? []) {
      if (!seen.wild.has(wild.system)) counts.wild++;
      seen.wild.set(wild.system, wild);
    }
    for (const system of delta.tamed ?? []) {
      counts.tamed++;
      seen.wild.delete(system);
    }
    if (delta.tide) {
      if (seen.tide && delta.tide.n > seen.tide.n) {
        counts.tides++;
        counts.withstood += delta.tide.last?.held ?? 0;
      }
      seen.tide = delta.tide;
    }
    for (const rift of delta.rifts ?? []) {
      counts.rifts++;
      seen.rifts.set(rift.id, rift);
    }
    for (const id of delta.healed ?? []) {
      counts.healed++;
      seen.rifts.delete(id);
    }
    for (const battle of delta.battles ?? []) {
      counts.battles++;
      if (battle.between) counts.crossings++;
      if (battle.passing) counts.blockades++;
      if (battle.forces) {
        const { attacker, defender } = battle.forces;
        counts.convoys += Number(attacker.ships.length + defender.ships.length > 2);
        counts.retreats += Number(attacker.fled) + Number(defender.fled);
        if (defender.ships.includes('battery')) counts.stormed++;
        if (defender.ships.includes('battery') && attacker.lost.length > 0) counts.shotDown++;
      }
      if (battle.by === 'defences') counts.shotDown++;
      if (battle.by === 'guns') counts.guns++;
      if (battle.by === 'wardens') counts.wardens++;
    }
  };
  world.onTrust = (_to, { trust }) => (counts.befriended += Number(trust >= ALLY_TRUST));
  for (const works of world.snapshot().works) seen.works.set(works.system, structuredClone(works));
  const players = ['Ada', 'Bob', 'Cy', 'Di', 'Ed'].map((name) => world.join(undefined, name).playerId);
  if (fleets) {
    const inside = world as unknown as { changed(ship: Ship): void };
    for (const owner of players) {
      const { at } = world.snapshot().ships.find((s) => s.owner === owner)!;
      for (let i = 0; i < MAX_FLEET - 1; i++) inside.changed({ id: `${owner}-${i}`, owner, at, journey: null, claim: null, order: { kind: 'guard' }, fit: rng.pick(FIT_IDS) });
    }
    world.tick();
  }
  const colonies: string[] = [];
  if (empires) {
    const inside = world as unknown as { holdings: Map<string, string>; setWardens(system: string, left: number): void; setDefence(system: string, hulls: number[]): void; changeWorks(system: string, change: Partial<Works>, t: number): void; reprice(owner: string, t: number): void; supplyStale: boolean; accounts: Map<string, Account> };
    for (const owner of players) {
      const { at } = world.snapshot().ships.find((s) => s.owner === owner)!;
      // Round their first system, and one more beyond each of those.
      const round = (system: string) => graph.edges[graph.index.get(system)!]!.map((edge) => graph.ids[edge.to]!);
      const free = [...new Set([...round(at), ...round(at).flatMap(round)])].filter((system) => !inside.holdings.has(system));
      for (const system of free.slice(0, 7)) {
        const place = systemDetail(galaxy.seed, systemOf.get(system)!).bodies.findIndex((_, i) => workKindsAt(galaxy.seed, systemOf.get(system)!, i).includes('mine'));
        inside.setWardens(system, 0);
        inside.holdings.set(system, owner);
        inside.setDefence(system, [BATTERY.hull]);
        const main = systemDetail(galaxy.seed, systemOf.get(system)!).bodies.findIndex((b) => b.main);
        const up = { doneAt: null, hurt: false, mendsAt: null };
        const [one, two] = rng.pick([['shipyard', 'relay'], ['fortress', 'sensors'], ['shipyard', 'drydock']] as const);
        inside.changeWorks(system, { works: [{ body: main, kind: 'city', level: system === free[0] ? 3 : 2, ...up }, ...(place >= 0 && place !== main ? [{ body: place, kind: 'mine' as const, level: 3, ...up }] : []), { body: ORBIT, kind: one, level: 1, ...up }, { body: ORBIT, kind: two, level: 1, ...up }] }, clock.now);
        colonies.push(system);
      }
      inside.supplyStale = true;
      Object.assign(inside.accounts.get(owner)!.stock, { ore: 300, fuel: 300, food: 300 });
      inside.reprice(owner, clock.now);
    }
    world.tick();
  }
  if (tides !== true && !leaving) {
    // Two more each, which is when a first ripple comes for them.
    const inside = world as unknown as { holdings: Map<string, string>; setWardens(system: string, left: number): void; setDefence(system: string, hulls: number[]): void; supplyStale: boolean };
    for (const owner of players) {
      const { at } = world.snapshot().ships.find((s) => s.owner === owner)!;
      const free = graph.edges[graph.index.get(at)!]!.map((edge) => graph.ids[edge.to]!).filter((system) => !inside.holdings.has(system));
      for (const system of free.slice(0, 2)) {
        inside.setWardens(system, 0);
        inside.holdings.set(system, owner);
        inside.setDefence(system, [BATTERY.hull]);
      }
    }
    inside.supplyStale = true;
    world.tick();
  }
  // Fighting over a few systems makes the interesting cases common.
  const arena = empires ? colonies : galaxy.systems.slice(0, 25).map((s) => s.id);

  /** The step until which each player is left to explore. */
  const exploring = new Map<string, number>();
  for (let step = 0; step < steps; step++) {
    clock.now += rng.int(4000);
    if (tides !== true) {
      // Somebody does something now and then, or nobody does for a while.
      if (rng.next() < 0.05) world.stir(rng.pick(players));
      if (rng.next() < 0.003) clock.now += 900_000;
    }
    if (leaving && rng.next() < 0.02) {
      const i = rng.int(players.length);
      // Often in the middle of something, such as a fight with the Tide.
      if (natives) world.view(players[i]!, world.snapshot().ships.find((s) => s.owner === players[i])?.at ?? null);
      expect(world.remove(players[i]!)).toEqual({ ok: true });
      check(world, clock.now, seen, counts, natives);
    if (step % 20 === 0) expect(byId([...store.riggers.values()])).toEqual(byId(world.snapshot().riggers));
      players[i] = world.join(undefined, `New${step}`).playerId;
    }
    if (piracy) turnPirates(world, players, pirateRng, counts, clock.now, step);
    const me = rng.pick(players);
    const state = world.snapshot();
    const mine = state.ships.filter((s) => s.owner === me);
    const held = state.holdings.filter((h) => h.owner === me).map((h) => h.system);
    const anywhere = () => (rng.next() < 0.6 ? rng.pick(arena) : rng.pick([...state.ships.map((s) => s.at), ...state.holdings.map((h) => h.system)]));
    // A player with no ships can only build one.
    const roll = mine.length === 0 ? 0.5 : rng.next();
    if (mine.length > 0 && rng.next() < 0.08 && world.refit(me, rng.pick(mine).id, rng.pick(FIT_IDS)).ok) counts.refits++;
    if (roll < 0.45) {
      // Often everything beside a ship goes with it, or everything in its convoy, or just part of either.
      const lead = rng.pick(mine);
      const beside = mine.filter((s) => (lead.journey ? s.journey?.convoy === lead.journey.convoy : !s.journey && s.at === lead.at));
      const going = rng.next() < 0.5 ? [lead.id] : [lead.id, ...beside.filter(() => rng.next() < 0.8).map((s) => s.id)];
      world.move(me, going, anywhere());
    }
    else if (roll < 0.6) {
      // Whoever lacks what a fit needs settles for a cutter.
      const at = held.length ? rng.pick(held) : anywhere();
      const outcome = world.build(me, at, rng.pick(FIT_IDS));
      if (!outcome.ok && outcome.code === 'no-industry') {
        counts.settled++;
        world.build(me, at);
      }
      const ordered = world.snapshot().builds.filter((b) => b.owner === me);
      if (ordered.length > 1 && rng.next() < 0.2) counts.cancelled += Number(world.cancel(me, rng.pick(ordered).id).ok);
    }
    else if (roll < 0.72) {
      const at = held.length ? rng.pick(held) : anywhere();
      world.fortify(me, at);
      const worn = state.holdings.find((h) => h.owner === me && h.hulls);
      if (worn && rng.next() < 0.3) counts.repairs += Number(world.repair(me, worn.system).ok);
    }
    else if (roll < 0.8) world.ally(me, rng.pick(players));
    else if (roll < 0.86) world.unally(me, rng.pick(players), rng.next() < 0.8 && mine.length ? rng.pick([...held, ...mine.map((s) => s.at)]) : anywhere());
    else if (roll < 0.875) world.setWatch(me, clock.now + rng.int(WATCH_CYCLE_MS));
    else if (roll < 0.89) {
      const kind = empires && rng.next() < 0.7 ? 'escort' : rng.pick(natives ? (['guard', 'relieve', 'patrol', 'escort'] as const) : (['guard', 'relieve', 'patrol'] as const));
      const ok = world.setOrder(me, rng.pick(mine).id, kind, kind === 'escort' ? state.freighters.find((f) => f.owner === me)?.home : anywhere()).ok;
      if (kind === 'patrol') counts.patrols += Number(ok);
      if (kind === 'escort') counts.escorted += Number(ok);
    }
    else if (roll < 0.9) world.move(rng.pick(players), rng.pick(mine).id, 'nowhere');
    else if (roll < 0.94) {
      if (world.setCapital(me, held.length ? rng.pick(held) : anywhere()).ok) counts.moved++;
    }
    else world.tick();
    // Whoever wields a relic and knows its story wakes it whenever it has rested.
    if (natives && step % 5 === 0) {
      const { lore, relics, setRelic } = world as unknown as { lore: Map<string, number[]>; relics: Map<string, Relic>; setRelic(relic: Relic, at: string, carrier: null): void };
      for (const relic of world.snapshot().relics) {
        // Few of them ever get as far as one, so now and then one comes to them.
        if (held.length > 0 && relic.carrier === null && wakeRng.next() < 0.01) {
          setRelic.call(world, relics.get(relic.id)!, wakeRng.pick(held), null);
          world.tick();
        }
        if (world.snapshot().holdings.find(({ system }) => system === relic.at)?.owner !== me) continue;
        if (wakeRng.next() < 0.2) lore.set(`${me}|${relic.id}`, [0, 1, 2, 3, 4]);
        counts.woken += Number(world.wake(me, relic.id, wakeRng.pick(held)).ok);
      }
    }
    if (natives && mine.length) {
      // Dealing with whoever lives there, one way or another.
      const met = rng.pick(mine).at;
      if (rng.next() < 0.4) counts.gifts += Number(world.gift(me, met).ok);
      else if (rng.next() < 0.25) world.attack(me, met);
      // Sometimes ships are left to fight it out by themselves.
      if (rng.next() < 0.1) counts.left += Number(world.autofight(me, rng.pick(mine).at).ok);
      // Cutters look over the other worlds of the bigger systems, and settlers follow.
      const settled = held.find((id) => hasSettlers(systemOf.get(id)!) && mine.some((s) => !s.journey && s.at === id && s.fit === 'cutter')) ?? mine[0]!.at;
      const body = step % systemDetail(galaxy.seed, systemOf.get(settled)!).bodies.length;
      if (step % 2 === 0) world.scan(me, settled, body);
      // Nothing is built on what nobody has looked over, so they go round it all as well.
      else if (step % 4 === 1) counts.surveyed += Number(world.survey(me, held.length > 0 && step % 8 === 1 ? held[step % held.length]! : settled).ok);
      // They build whatever they can on them, and now and then clear something away.
      const site = held.length ? rng.pick(held) : settled;
      const spot = rng.int(systemDetail(galaxy.seed, systemOf.get(site)!).bodies.length + 1);
      world.raise(me, settled, body, 'city');
      world.raise(me, site, spot, rng.pick(GROUND_KINDS));
      // More hands for what is being built, now and then, and someone to lend them.
      if (step % 5 === 0 && held.length > 0) world.build(me, held[step % held.length]!, 'rigger');
      const rising = state.works.find((w) => held.includes(w.system) && w.works.some((work) => work.site?.by === 'riggers'));
      const waiting = rising?.works.find((work) => work.site?.by === 'riggers');
      if (waiting && step % 3 === 0) world.rig(me, rising!.system, waiting.body, waiting.kind);
      if (empires) world.raise(me, site, ORBIT, stationsRng.pick([...STATION_KINDS, ...PART_KINDS]));
      if (rng.next() < 0.02) world.raze(me, site, spot, rng.pick(GROUND_KINDS));
      if (empires && stationsRng.next() < 0.02) world.abandon(me, site);
      // Now and then someone goes a long way from home.
      if (empires && mine.length > 0 && stationsRng.next() < 0.15) world.move(me, [stationsRng.pick(mine).id], stationsRng.pick(galaxy.systems).id);
      if (empires) {
        // Great works are begun, helped along, fought over and used.
        const inside = world as unknown as { greats: Map<string, GreatWork>; greatDone(great: GreatWork, holder: string, t: number): void; changeGreat(system: string, change: Partial<GreatWork>): GreatWork; accounts: Map<string, Account>; reprice(id: string, t: number): void; touched: { players: Set<string> } };
        const fit = held.find((id) => hasGreatCity(state.works.find((works) => works.system === id)?.works ?? []));
        if (fit && world.begin(me, fit, greatRng.pick(dispatches ? [...GREAT_KINDS, 'observatory' as const] : GREAT_KINDS)).ok) inside.changeGreat(fit, { parts: 4, stock: { ...PART_STOCK, food: 140 } });
        const mineGreat = held.find((id) => inside.greats.has(id));
        const any = greatRng.pick([...inside.greats.keys(), settled]);
        world.aid(me, any, greatRng.next() < 0.8);
        if (mineGreat) {
          const great = inside.greats.get(mineGreat)!;
          // They would take hours to build from what a few steps bring.
          if (!isFinished(great) && greatRng.next() < 0.6) inside.changeGreat(mineGreat, { stock: { ...PART_STOCK, food: 140 } });
          if (great.kind === 'observatory' && !isFinished(great) && greatRng.next() < 0.3) inside.greatDone(inside.changeGreat(mineGreat, { parts: PARTS, doneAt: null, shares: { [me]: SHARE_FROM } }), me, clock.now);
          // Whoever has a gate that works sends somebody through it.
          if (great.kind === 'gate' && isFinished(great) && great.to?.opensAt === null && greatRng.next() < 0.5) world.move(me, mine.filter((s) => !s.journey).slice(0, 2).map((s) => s.id), mine.some((s) => !s.journey && s.at === mineGreat) ? great.to.system : mineGreat);
          if (great.to === undefined || greatRng.next() < 0.02) world.setGate(me, mineGreat, { to: greatRng.pick(held), open: greatRng.next() < 0.3 });
          if (great.kind === 'yard' && isFinished(great) && greatRng.next() < 0.2) {
            Object.assign(inside.accounts.get(me)!, { credits: 1500, stock: { ore: 600, fuel: 600, food: 400 } });
            inside.reprice(me, clock.now);
            inside.touched.players.add(me);
            world.build(me, mineGreat, 'flagship');
          }
          if (greatRng.next() < 0.01) world.dismantle(me, mineGreat);
        }
      }
      // Nobody here waits for long enough to starve raiders out, so those who have begun to are helped along.
      if (natives) for (const due of (world as unknown as { hungry: Map<string, { at: number }> }).hungry.values()) if (dealsRng.next() < 0.5) due.at = clock.now;
      if (empires) {
        // Some pay raiders to leave them alone, and have them go for others.
        for (const { at: where, journey } of mine) {
          if (journey || dealsRng.next() > 0.1) continue;
          counts.quieted += Number(world.payOff(me, where).ok);
          for (const other of players) counts.hired += Number(world.hire(me, where, other).ok);
        }
      }
      if (empires) world.answerPatrol(me, stationsRng.pick(['pay', 'back', 'fight'] as const));
      if (empires && stationsRng.next() < 0.02) world.raze(me, site, ORBIT, stationsRng.pick([...STATION_KINDS, ...PART_KINDS]));
      // Whoever shares a system with someone else flies to the middle of it, where they meet.
      const at = rng.pick(mine).at;
      const others = state.ships.filter((s) => !s.journey && s.at === at).map((s) => s.owner);
      for (const owner of new Set([me, ...others])) {
        if ((exploring.get(owner) ?? 0) < step) world.steer(owner, at, 0, 0);
      }
      counts.joined += Number(world.invite(me, at).ok);
      // Pilots who are there name targets and set off specials.
      if (step % 5 === 0) world.target(me, at, 'w0');
      // Freighters are robbed on their way, and where they lie.
      const prey = state.freighters.find((f) => f.owner !== me && f.journey && !f.back);
      if (prey) counts.robbing += Number(world.rob(me, mine.filter((s) => !s.journey).map((s) => s.id), prey.id).ok);
      const lying = state.freighters.find((f) => f.owner !== me && !f.journey && f.at === at);
      if (lying && step % 5 === 2) world.target(me, at, lying.id);
      if (step % 4 === 3) world.target(me, at, greatRng.next() < 0.7 ? GREAT_ID : RING_ID);
      const depot = state.works.find((works) => works.system === at)?.works.find((work) => work.level > 0 && !work.hurt);
      if (depot && step % 2 === 1) world.target(me, at, depotId(depot));
      if (step % 3 === 0) world.special(me, at);
      if (step % 7 === 0) world.form(me, at, FORMATION_IDS[step % FORMATION_IDS.length]!);
      // Now and then someone goes off to a structure in the outskirts instead, and is given time to get there.
      if (rng.next() < 0.04) {
        const site = rng.pick(outskirtsOf(galaxy.seed, at).sites);
        world.view(me, at);
        world.steer(me, at, site.x, site.y);
        exploring.set(me, step + 25);
      }
      // Those who got away from the Tide are looked for as well.
      if (dispatches) {
        const stranded = [...seen.wild.values()].filter((wild) => wild.survivors);
        const here = stranded.find((wild) => mine.some((s) => !s.journey && s.at === wild.system));
        if (here) {
          const spot = refugeAt(galaxy.seed, here.system, here.tide);
          world.steer(me, here.system, spot.x, spot.y);
        } else if (stranded.length > 0) world.move(me, mine.filter((s) => !s.journey && pleaRng.next() < 0.7).map((s) => s.id), pleaRng.pick(stranded).system);
        counts.stranded = Math.max(counts.stranded, stranded.length);
        if (world.foresightOf(me) !== null) counts.foresaw++;
      }
      // They go where they are asked to, and some traders come to count on them.
      if (dispatches) {
        // More often than they would by themselves, so that there is something to see.
        if (pleaRng.next() < 0.1) (world as unknown as { pleaDue: number }).pleaDue = clock.now;
        const [plea] = pleas.values();
        if (plea && pleaRng.next() < 0.6) world.move(me, mine.filter((s) => !s.journey && pleaRng.next() < 0.7).map((s) => s.id), plea.system);
        if (plea?.here && pleaRng.next() < 0.5) world.autofight(me, plea.system);
        else if (plea?.here) world.target(me, plea.system, `h${pleaRng.int(4)}`);
        if (pleaRng.next() < 0.03) {
          const inside = world as unknown as { peopleAt(system: string): { craft: Craft } | null; setTrust(player: string, system: string, trust: number, t: number): void };
          const near = state.holdings.filter(({ owner }) => owner === me).flatMap(({ system }) => graph.edges[graph.index.get(system)!]!.map((edge) => graph.ids[edge.to]!));
          const market = near.find((system) => inside.peopleAt(system)?.craft === 'traders');
          if (market) inside.setTrust(me, market, PARTNER_TRUST, clock.now);
        }
      }
      // They go to look at signals, and once there, fly to what is in the middle and stay a while.
      const [signal] = world.snapshot().signals;
      if (signal && signalsRng.next() < 0.3) {
        counts.sent += Number(world.expedition(me, mine.filter(() => signalsRng.next() < 0.6).map((s) => s.id), signal.id).ok);
      }
      // They appoint governors, answer them now and then, and give systems roles.
      const posts = world.snapshot().holdings.filter((holding) => holding.owner === me).map(({ system }) => system);
      if (posts.length > 0) {
        const post = courtRng.pick(posts);
        const [first] = candidatesAt(galaxy.seed, me, post, courtTurn(clock.now, 1));
        // One in three rules by fear.
        const cruel = step % 3 === 0;
        const done = Number(world.appoint(me, post, cruel ? tyrantAt(galaxy.seed, me, post, courtTurn(clock.now, 1), step % 2 === 0).name : first!.name).ok);
        counts.appointed += done;
        if (cruel) counts.tyrants += done;
        if (courtRng.next() < 0.1) counts.roles += Number(world.setRole(me, post, courtRng.pick([...ROLES, null])).ok);
        for (const governor of world.snapshot().governors) {
          if (courtRng.next() < 0.5) continue;
          if (governor.captor === me) world.govern(me, governor.id, courtRng.pick(['release', 'turn']));
          else if (governor.owner !== me) continue;
          else if (governor.captor) world.govern(me, governor.id, 'ransom');
          else if (governor.dilemma) counts.answered += Number(world.answer(me, governor.id, courtRng.pick([0, 1])).ok);
          else world.post(me, governor.id, post);
        }
        // They seldom conquer enough here for anyone to rise by themselves.
        const inside = world as unknown as { unrest: Map<string, Unrest>; changeUnrest(unrest: object): void; revolt(system: string, t: number): void };
        // Nor do they rule by fear for long enough to be made to regret it.
        const feared = world.snapshot().governors.find((governor) => governor.owner === me && governor.at !== null && governor.captor === null && isCruel(governor.strength) && inside.unrest.get(governor.at)?.worlds === null);
        if (feared && courtRng.next() < 0.15) inside.changeUnrest({ ...inside.unrest.get(feared.at!)!, level: RESISTANCE_FROM + 5 });
        const poor = courtRng.pick(posts);
        if (posts.length > 3 && courtRng.next() < 0.04 && poor !== world.snapshot().players.find((p) => p.id === me)!.capital) {
          if (inside.unrest.get(poor)?.level) inside.revolt(poor, clock.now);
          else inside.changeUnrest({ system: poor, level: 1 + courtRng.int(MOST_UNREST), risesAt: courtRng.next() < 0.3 ? clock.now + 30_000 : null, worlds: null, hands: 0, up: 0, foughtAt: null });
        }
      }
      if (story) {
        const inside = world as unknown as { learnFragment(id: string, fragment: number, from: string | null, t: number): void };
        // They find it in order here, so that there is time left to end the season.
        const next = world.snapshot().season!.published.length;
        if (storyRng.next() < 0.8 && next < FRAGMENTS) inside.learnFragment(me, next, null, clock.now);
        const found = world.foundBy(me);
        const any = storyRng.next() < 0.9 && found.length > 0 ? storyRng.pick(found) : storyRng.int(FRAGMENTS);
        if (storyRng.next() < 0.6) counts.given += Number(world.share(me, any, storyRng.pick(players)).ok);
        if (storyRng.next() < 0.5) counts.published += Number(world.publish(me, any).ok);
        if (storyRng.next() < 0.3) counts.backed += Number(world.back(me, storyRng.pick(ENDINGS)).ok);
        if (storyRng.next() < 0.01) world.call(me, storyRng.pick(held.length > 0 ? held : [settled]));
        if (storyRng.next() < 0.01) world.onward(me);
      }
      // What they did above can have ended a signal, so where their ships are is asked again.
      const away = world.snapshot().ships.find((s) => s.owner === me && signalAt(s.journey, clock.now));
      if (away) {
        const id = signalAt(away.journey, clock.now)!;
        const deep = world as unknown as { signals: Map<string, { secret: number; kind: SignalKind }>; camps: Map<string, { owns(player: string): boolean }> };
        const known = deep.signals.get(id);
        expect(known, 'a ship is at a signal that is no longer there').toBeDefined();
        const heart = signalHeart((galaxy.seed ^ known!.secret) >>> 0, id);
        counts.there++;
        world.view(me, id);
        world.steer(me, id, heart.x, heart.y);
        // Some go to whatever else is there, or send one ship ahead alone, and give any answer they are offered.
        const { sites } = signalPlan((galaxy.seed ^ known!.secret) >>> 0, id, known!.kind);
        if (sites.length > 1 && voicesRng.next() < 0.7) {
          const { x, y } = voicesRng.pick(sites);
          world.steer(me, id, x, y);
        }
        if (voicesRng.next() < 0.3) {
          world.steer(me, id, -heart.x, -heart.y);
          world.steer(me, id, heart.x, heart.y, [away.id]);
        }
        const replies = world.readingsOf(me).find((reading) => reading.id === id)?.talk?.replies.filter(({ not }) => !not) ?? [];
        // One that has only just got there may not have flown in yet.
        if (replies.length > 0 && deep.camps.get(id)?.owns(me) && voicesRng.next() < 0.7) {
          expect(world.reply(me, id, voicesRng.pick(replies).id)).toEqual({ ok: true });
          counts.replied++;
        }
        if (signalsRng.next() < 0.3) world.target(me, id, 'd0');
      }
      world.tick();
    }
    expect(season ?? world.snapshot().season).toEqual(world.snapshot().season);
    expect(byId([...signals.values()])).toEqual(byId(world.snapshot().signals));
    const asking = world.snapshot().pleas;
    const order = (list: Plea[]) => [...list].sort((a, b) => a.system.localeCompare(b.system));
    expect(order([...pleas.values()])).toEqual(order(asking));
    expect(asking.length).toBeLessThanOrEqual(dispatches ? mostPleas(players.length) : 0);
    for (const { system, band, comesAt, until, here } of asking) {
      expect([band.length > 0, until > comesAt, here === true || comesAt > clock.now - 5000]).toEqual([true, true, true]);
      expect(world.snapshot().holdings.some((holding) => holding.system === system)).toBe(false);
    }
    expect(byId([...governors.values()])).toEqual(byId(world.snapshot().governors));
    expect(byId(store.load().governors)).toEqual(byId(world.snapshot().governors));
    for (const governor of governors.values()) {
      expect(governor.loyalty).toBeGreaterThanOrEqual(0);
      expect(governor.at !== null && governor.captor !== null).toBe(false);
      if (governor.at !== null) expect(world.snapshot().holdings.find(({ system }) => system === governor.at)?.owner).toBe(governor.owner);
      expect((governor.loyalty === 0) === (governor.leavesAt !== null) || governor.captor !== null).toBe(true);
    }
    // A finished ship that an order has just stopped holding up docks the next time the clock moves.
    if (world.snapshot().builds.some((build) => build.doneAt <= clock.now)) world.tick();
    check(world, clock.now, seen, counts, natives);
  }
  return { counts, store, world, clock };
}

const lairsOf = (world: World) => (world as unknown as { lairs: Map<string, string> }).lairs;

function check(world: World, now: number, seen: { players: Map<string, Player>; ships: Map<string, Ship>; builds: Map<string, Build>; holdings: Map<string, Holding>; rifts: Map<string, Rift>; tide: Tide | null; wild: Map<string, Wild>; unrest: Map<string, Unrest>; raiders: Map<string, number>; works: Map<string, Works>; greats: Map<string, GreatWork>; freighters: Map<string, Freighter>; riggers: Map<string, Rigger>; piles: Map<string, Pile>; loot: Map<string, Raiders['loot']>; suppliers: Set<string> }, counts: { darkened: Set<string>; passed: Set<string>; givenAway: Set<string>; stood: number; ripples: number; manned: number; waited: number; crossed: number; stopped: number; ransacked: number; stations: number; raided: number; queued: number; held: number; sieges: number; shared: number; trade: number; fits: number; unseen: number }, natives: boolean): void {
  // Nothing here changes anything, and taking all of it down is slow.
  const taken = world.snapshot();
  const { players, ships, builds, holdings, rifts, tide, wild } = taken;
  // What an observatory sees is for those who share it.
  expect(tide).not.toHaveProperty('foreseen');
  const player = new Map(players.map((p) => [p.id, p]));
  /** Enemies at a system: different, not allied, and any break between them has got that far. */
  const hostile = (a: string, b: string, at: string) => {
    if (a === b || player.get(a)!.allies.includes(b)) return false;
    const rift = rifts.find((r) => [r.by, r.with].includes(a) && [r.by, r.with].includes(b));
    return !rift || now >= riftReachesAt(rift, hoursFrom.get(rift.origin)![graph.index.get(at)!]!, 1);
  };
  const holder = new Map(holdings.map((h) => [h.system, h.owner]));
  const { lairs, accounts } = world as unknown as { lairs: Map<string, string>; accounts: Map<string, Account> };
  const finders = (pirate: string) => accounts.get(pirate)!.pirate!.known;
  checkPirates(world, player, lairs, accounts, holder, counts, now);
  const piles = new Map(taken.piles.map((pile) => [pile.system, pile]));
  expect([...seen.piles].sort()).toEqual([...piles].sort());
  for (const { system, stock, output } of piles.values()) {
    for (const resource of RESOURCES) expect([stock[resource] >= 0, pileAt(piles.get(system)!, now)[resource] <= PILE_CAP]).toEqual([true, true]);
    if (!holder.has(system)) expect(output).toEqual(noStock());
  }
  const { freighters, riggers, works: allWorks } = taken;
  expect(byId([...seen.riggers.values()])).toEqual(byId(riggers));
  if (!natives) expect(riggers).toEqual([]);
  for (const { owner, at, job, journey } of riggers) {
    expect(player.get(owner)!.pirate ?? null).toBeNull();
    expect(systemOf.has(at)).toBe(true);
    expect(riggers.filter((rigger) => rigger.owner === owner).length).toBeLessThanOrEqual(MOST_RIGGERS);
    if (!job) continue;
    if (!journey) expect(at).toBe(job.system);
    expect(holder.get(job.system)).toBe(owner);
    expect(allWorks.find((w) => w.system === job.system)!.works.some((work) => work.body === job.body && work.kind === job.kind && work.site?.by === 'riggers')).toBe(true);
  }
  if (!natives) expect(freighters).toEqual([]);
  // Which stops it has passed goes by the clock, and one that finds nothing to do goes on waiting, and nobody is told of either.
  const known = (freighter: Freighter) => ({ ...freighter, until: 0, ...(freighter.journey && { since: 0, at: '', journey: freighter.journey.stops }) });
  expect(byId([...seen.freighters.values()].map(known))).toEqual(byId(freighters.map(known)));
  const serving = new Set<string>();
  for (const freighter of freighters) {
    const { owner, home, at, journey, cargo, back, since, until, raid, to, id } = freighter;
    // One that takes materials to a great work is larger, and stays so when it is sent home with them.
    if (to) seen.suppliers.add(id);
    expect(player.has(owner)).toBe(true);
    expect([totalOf(cargo) <= (seen.suppliers.has(id) ? GREAT_HOLD : HOLD), back && totalOf(cargo) > 0, raid !== null && totalOf(cargo) === 0]).toEqual([true, false, false]);
    if (journey) expect(journey.stops[(journey.passed ?? 0) + 1]!.at).toBeGreaterThan(now);
    else expect(until).toBeGreaterThan(now);
    if (raid) {
      expect([journey, raid.left > 0 && raid.left <= 8 && raid.band?.length === raid.left, now < since + RAID_MS * SENSOR_RAID + LANDFALL_LIMIT_MS + RETRY_MS]).toEqual([null, true, true]);
      expect([at, ...graph.edges[graph.index.get(at)!]!.map((edge) => graph.ids[edge.to])]).toContain(raid.from);
    }
    // Partners send one each, from a system nobody holds, or it is finishing what it began.
    if (freighter.gift) {
      if (totalOf(cargo) === 0 && !journey) expect([holder.has(home), at]).toEqual([false, home]);
      continue;
    }
    // One at most for each system, and one that has lost its own only finishes what it was doing, or flies back from a great work.
    if (holder.get(home) !== owner && !(to && journey)) expect(totalOf(cargo)).toBeGreaterThan(0);
    // Those that supply a great work are besides, though what was the capital when they set out may be so no longer.
    else if (!to && home !== player.get(owner)!.capital && totalOf(cargo) === 0) {
      expect(serving.has(home)).toBe(false);
      serving.add(home);
    }
  }
  for (const { system, den, loot } of taken.raiders) {
    expect(seen.loot.get(system)).toEqual(loot);
    if (!loot) continue;
    expect(den).toBe(true);
    for (const resource of RESOURCES) expect(loot[resource]).toBeLessThanOrEqual(LOOT_CAP);
  }
  const built = new Map(taken.works.map((w) => [w.system, w]));
  expect([...seen.works].sort()).toEqual([...built].sort());
  for (const { system, works, guards, returnsAt } of built.values()) {
    const at = systemOf.get(system)!;
    const held = holder.has(system);
    const detail = systemDetail(galaxy.seed, at);
    expect(new Set(works.map(depotId)).size).toBe(works.length);
    // Nothing stands where it could not be, nor more than there is room for.
    for (const { body, kind, level, doneAt, hurt, mendsAt } of works) {
      expect(workKindsAt(galaxy.seed, at, body)).toContain(kind);
      // A warlord's fortress needs no city below it.
      expect(roomTaken(works, body)).toBeLessThanOrEqual(Math.max(roomAt(detail, body, works), Number(body === ORBIT && isStronghold(galaxy.seed, at))));
      counts.stations += Number(body === ORBIT && level > 0);
      expect([level >= 0 && level <= mostLevels(kind), level > 0 || doneAt !== null]).toEqual([true, true]);
      // It goes up, and mends, only for a holder.
      expect([doneAt === null || held, mendsAt !== null]).toEqual([true, hurt && held]);
    }
    // Whatever goes up has a site, and is due only while somebody is at it. The people of a world build one thing at a time.
    for (const work of works) {
      if (work.doneAt === null && !work.site) continue;
      expect(work.site && work.doneAt !== null).toBeTruthy();
      if (!work.site) continue;
      const { left, whole, speed, by } = work.site;
      const crew = riggers.filter(({ job, journey }) => !journey && job && job.system === system && job.body === work.body && job.kind === work.kind).length;
      expect([left >= 0 && left <= whole, isRising(work), by === 'people' || speed === crewSpeed(crew), by === 'riggers' || crew === 0]).toEqual([true, speed > 0, true, true]);
      if (by === 'people') expect(works.filter((other) => other.body === work.body && other.kind !== 'shipyard' && other.site?.by === 'people').length).toBeLessThanOrEqual(1);
      counts.manned = Math.max(counts.manned, crew);
      counts.waited += Number(by === 'riggers' && crew === 0);
    }
    expect(guards).toBeLessThanOrEqual(held ? cityGuards(works) : 0);
    expect(returnsAt !== null).toBe(held && guards < cityGuards(works));
  }
  const greats = new Map((taken.greats ?? []).map((great) => [great.system, great]));
  expect([...seen.greats].sort()).toEqual([...greats].sort());
  if (!natives) expect(greats.size).toBe(0);
  for (const { system, parts, stock, doneAt, hurt, mendsAt, givers, to } of greats.values()) {
    const held = holder.has(system);
    expect([parts >= 0 && parts <= PARTS, parts < PARTS || (doneAt === null && givers.length === 0 && totalOf(stock) === 0)]).toEqual([true, true]);
    // It goes up, mends and is given to only while somebody holds it.
    expect([doneAt === null || (held && !hurt), mendsAt !== null, held || givers.length === 0]).toEqual([true, hurt && held, true]);
    for (const resource of RESOURCES) expect(stock[resource] >= 0 && stock[resource] <= PART_STOCK[resource]).toBe(true);
    for (const giver of givers) expect(player.has(giver)).toBe(true);
    if (to) expect(to.system).not.toBe(system);
  }
  /** The lanes of a player, with the gates that let them through. */
  const lanesOf = (id: string) => {
    const open = [...greats.values()].filter((great) => gateWorks(great, (system) => holdings.find((h) => h.system === system), (a, b, at) => !hostile(a, b, at)) && (great.open === true || !hostile(id, holder.get(great.system)!, great.system)));
    return open.length > 0 ? withGates(graph, open.map((great) => [great.system, great.to!.system] as const)) : graph;
  };
  /** Ships waiting at a system whose batteries stand against them do nothing there. */
  const armed = new Set(holdings.filter((h) => natives && ((h.defence > 0 && !isDark(h, now)) || (built.get(h.system)?.guards ?? 0) > 0 || (!isDark(h, now) && hasStation(built.get(h.system)?.works ?? [], 'fortress')))).map((h) => h.system));
  const heldOff = (s: Ship) => armed.has(s.at) && hostile(holder.get(s.at)!, s.owner, s.at);
  /** The free systems whose people are a player's allies. Where the Tide has been there are none, until someone takes it. */
  const guarded = new Map(taken.wardens.map((w) => [w.system, w.left]));
  const befriended = (id: string) => new Set(player.get(id)!.pirate ? [] : world.trustIn(id).filter((t) => t.trust >= ALLY_TRUST && !holder.has(t.system) && !wild.some((w) => w.system === t.system && !w.taken) && (guarded.get(t.system) ?? size.get(t.system)!.wardens) > 0).map((t) => t.system));

  // What a client pieced together from deltas is what the server has.
  expect(byId([...seen.players.values()])).toEqual(byId(players));
  expect(byId([...seen.rifts.values()])).toEqual(byId(rifts));
  expect([...seen.wild.values()].sort((a, b) => a.system.localeCompare(b.system))).toEqual(wild.sort((a, b) => a.system.localeCompare(b.system)));
  const bySystem = (all: Iterable<Unrest>) => [...all].sort((a, b) => a.system.localeCompare(b.system));
  const unrest = taken.unrest.filter(({ level, worlds }) => level > 0 || worlds);
  expect(bySystem(seen.unrest.values())).toEqual(bySystem(unrest));
  for (const { system, level, risesAt, worlds } of unrest) {
    expect(level >= 0 && level <= MOST_UNREST).toBe(true);
    // One that has risen is nobody's, and has nothing but its worlds to beat; one that is only restless is somebody's, but no capital.
    expect([worlds !== null, holder.has(system)]).toEqual([worlds !== null, worlds === null]);
    if (worlds) expect([level, risesAt, worlds.length > 0, worlds.every(({ hull, max }) => hull > 0 && hull <= max), guarded.get(system) ?? size.get(system)!.wardens]).toEqual([0, null, true, true, 0]);
    else expect(player.get(holder.get(system)!)!.capital).not.toBe(system);
  }
  // A client told of nothing takes a system to have all the raiders the map gives it, and their den, which counts for a thousand here.
  const all = (system: string) => outskirtsOf(galaxy.seed, system).raiders.length + (outskirtsOf(galaxy.seed, system).sites.some((site) => site.kind === 'den') ? 1000 : 0);
  const raiders = new Map(taken.raiders.map((r) => [r.system, r.left + (r.den ? 1000 : 0)]));
  for (const system of new Set([...raiders.keys(), ...seen.raiders.keys()])) expect(seen.raiders.get(system) ?? all(system)).toBe(raiders.get(system) ?? all(system));
  // Nobody takes a system that raiders have come in for, however many ships are there.
  for (const [system, left] of guarded) {
    if (!natives || left > 0 || holder.has(system) || (raiders.get(system) ?? all(system)) === 0) continue;
    counts.raided++;
    // But for a new pilot at their first home, who has it as soon as the game moves on.
    expect(ships.some((s) => !s.journey && s.at === system && s.claim && s.claim.doneAt > now)).toBe(false);
  }
  for (const { system, taken, worth, breakers } of wild) {
    // Nobody holds a system that is still wild, and nothing is kept of one with nothing wild about it.
    if (!taken) expect(holder.has(system)).toBe(false);
    expect(taken && worth === 0).toBe(false);
    expect(breakers).toBeGreaterThanOrEqual(0);
  }
  // The client is told of the Tide when it joins and whenever it changes.
  if (seen.tide) expect(seen.tide).toEqual(tide);
  const then = tideTime(tide, now);
  expect(tide.origin === null).toBe(then < tide.tremorAt);
  expect(tide.strikes.some((strike) => strike.from === undefined)).toBe(tide.origin !== null);
  if (tide.still !== undefined) counts.stood++;
  for (const world of tide.overrun ?? []) {
    // The free worlds in its way are named with everything else. What it takes is nobody's, and wild.
    expect([tide.origin === null, world.from]).toEqual([false, undefined]);
    if (world.outcome === 'fell' && !counts.darkened.has(`${tide.n}|${world.system}`)) {
      counts.darkened.add(`${tide.n}|${world.system}`);
      expect(natives).toBe(true);
    }
    if (world.outcome !== null) continue;
    expect(world.breakers === null).toBe(then < world.gathersAt);
    if (world.breakers !== null) expect(world.breakers).toBeGreaterThan(0);
    expect(then).toBeLessThan(world.landsAt);
  }
  const coming = new Set([...tide.strikes, ...(tide.overrun ?? [])].flatMap((strike) => (strike.outcome === null ? [strike.system] : [])));
  // What has been agreed with raiders is with those who still have a den there, and who paid for a raid is nobody else's business.
  for (const { id, raid } of taken.players) {
    expect(raid && 'paid' in raid).toBeFalsy();
    for (const { system, until, times, sent } of world.dealsOf(id)) {
      expect([taken.raiders.find((r) => r.system === system)?.den ?? true, lairsOf(world).has(system), times > 0, sent === undefined || until > 0]).toEqual([true, false, true, true]);
      expect(until === 0 || until > now).toBe(true);
    }
  }
  // Raiders go hungry only where nobody rules, and no longer than it takes one of them to leave.
  for (const { system, leavesAt, den } of taken.raiders) {
    if (leavesAt !== undefined) expect([den, holder.has(system), leavesAt > now, leavesAt <= now + HUNGER_MS]).toEqual([true, false, true, true]);
  }
  for (const { system, state, outAt, passesAt, litAt } of tide.hidden ?? []) {
    // The worlds that hide from it do so only while it is about, always the same ones, and each in its turn.
    expect([tide.origin === null, hides(galaxy.seed, system), outAt < passesAt, passesAt < litAt]).toEqual([false, true, true, true]);
    expect(state === null).toBe(then < outAt);
    expect(state === null || state === 'out').toBe(then < passesAt);
    // One that was given away is there until what came for it has gone.
    if (state === 'seen') expect(coming.has(system)).toBe(true);
    else expect(then).toBeLessThan(litAt);
    // It comes for one of them only if somebody's ships gave it away.
    if (coming.has(system) && !holder.has(system)) expect(state).toBe('seen');
    if (state === 'past') counts.passed.add(`${tide.n}|${system}`);
    if (state === 'seen') counts.givenAway.add(`${tide.n}|${system}`);
  }
  // Nothing the server keeps to itself is told.
  expect('asked' in tide).toBe(false);
  for (const strike of tide.strikes) {
    if (strike.from !== undefined) counts.ripples = Math.max(counts.ripples, tide.strikes.filter((other) => other.from !== undefined).length);
    // One not settled is still coming, or is being fought in front of someone.
    if (strike.outcome !== null) continue;
    expect(strike.breakers === null).toBe(then < strike.gathersAt);
    if (strike.breakers !== null) expect(strike.breakers).toBeGreaterThan(0);
    if (strike.from !== undefined && strike.breakers !== null) expect(strike.breakers).toBe(1);
    expect(then).toBeLessThan(strike.landsAt + (natives ? LANDFALL_LIMIT_MS : 0));
  }
  for (const rift of rifts) {
    // A rift is between two players who are no longer allies, and has not yet reached everywhere.
    expect(player.get(rift.by)!.allies).not.toContain(rift.with);
    expect(rift.at).toBeLessThanOrEqual(now);
    expect(Math.max(...hoursFrom.get(rift.origin)!.map((h) => riftReachesAt(rift, h, 1)))).toBeGreaterThan(now);
  }
  expect(byId([...seen.ships.values()])).toEqual(byId(ships.map(sent)));
  expect([...seen.holdings.values()].sort((a, b) => a.system.localeCompare(b.system))).toEqual([...holdings].sort((a, b) => a.system.localeCompare(b.system)));

  expect(byId([...seen.builds.values()])).toEqual(byId(builds));
  // Ships ordered at one system are built one at a time, and a flagship somewhere else.
  const last = new Map<string, number[]>();
  for (const { owner, at, fit, startedAt, doneAt } of [...builds].sort((a, b) => a.startedAt - b.startedAt || a.doneAt - b.doneAt)) {
    const line = `${owner}|${at}|${fit === 'flagship'}`;
    const before = last.get(line) ?? [];
    expect(before.filter((done) => done > startedAt)).toEqual([]);
    if (before.length) counts.queued++;
    last.set(line, [...before, doneAt]);
  }
  const dark = (system: string) => holdings.some((h) => h.system === system && isDark(h, now));
  for (const relic of world.snapshot().relics) {
    // One that is awake is awake for somebody, and rests from when it was woken. Only the last of those who had it can have it still.
    if (relic.awake) expect(player.has(relic.awake.by) && relic.restsUntil > 0).toBe(true);
    expect(relic.keepers.slice(0, -1).every(({ since, until }) => until !== null && until >= since)).toBe(true);
    expect(relic.keepers.length).toBeLessThanOrEqual(KEEPERS_KEPT);
  }
  for (const build of builds) {
    // Only where its owner could build, and not overdue unless something there holds it up.
    expect(lairs.get(build.at) === build.owner || (holder.has(build.at) ? !hostile(holder.get(build.at)!, build.owner, build.at) : befriended(build.owner).has(build.at))).toBe(true);
    if (build.doneAt > now) continue;
    counts.held++;
    // A flagship waits for its yard too.
    const yard = greats.get(build.at);
    expect((build.fit === 'flagship' && !(yard?.kind === 'yard' && greatInAction(yard))) || dark(build.at) || ships.some((s) => !s.journey && s.at === build.at && !heldOff(s) && hostile(s.owner, build.owner, build.at))).toBe(true);
  }

  /** The most kinds of ship flown at once. */
  counts.fits = Math.max(counts.fits, new Set(ships.map((s) => s.fit)).size);
  for (const p of players) {
    const fleet = ships.filter((s) => s.owner === p.id);
    // Lost ships stay lost, but nobody is left with no ships and nowhere to build one.
    const coming = builds.filter((b) => b.owner === p.id);
    if (fleet.length === 0) expect(holdings.some((h) => h.owner === p.id && !isDark(h, now)) || coming.some((b) => !dark(b.at)) || [...lairs.values()].includes(p.id)).toBe(true);
    expect(fleet.filter((s) => s.fit === 'flagship').length + coming.filter((b) => b.fit === 'flagship').length).toBeLessThanOrEqual(1);
    expect(shipsWorth([...fleet, ...coming])).toBeLessThanOrEqual(natives ? MOST_FLEET : MAX_FLEET);
    const stock = stockAt(p, now);
    for (const resource of RESOURCES) {
      expect(p.stock[resource]).toBeGreaterThanOrEqual(0);
      expect(stock[resource]).toBeLessThanOrEqual(STOCK_CAP);
    }
    expect(p.credits).toBeGreaterThanOrEqual(0);
    expect(creditsAt(p, now)).toBeLessThanOrEqual(CREDIT_CAP);
    const mine = holdings.filter((h) => h.owner === p.id);
    const allies = befriended(p.id);
    if (!natives) expect(allies.size).toBe(0);
    const trade = [...allies].filter((id) => peopleOf(galaxy.seed, id, economies.get(id)!).craft === 'traders').reduce((sum, id) => sum + size.get(id)!.pays * TRADE_SHARE, 0);
    // A capital is always a system its player holds, and a player with systems
    // lacks one only after losing it.
    if (p.capital !== null) expect(holder.get(p.capital)).toBe(p.id);
    // A system is cut off exactly when no chain of friendly systems, free of
    // enemy ships, links it to the capital.
    const feed = (from: string | null) => supplyTree(
      lanesOf(p.id),
      from,
      (system) => (holder.has(system) ? !hostile(holder.get(system)!, p.id, system) : allies.has(system)),
      (system) => {
        // Those at a den that this player has yet to find count for nothing.
        const here = ships.filter((s) => !s.journey && s.at === system && !heldOff(s) && !(lairs.get(system) === s.owner && !finders(s.owner).includes(p.id) && s.owner !== p.id));
        return here.length > 0 && here.every((s) => hostile(s.owner, p.id, system));
      },
    );
    const tree = feed(p.capital);
    // The Lantern feeds whoever has it from where it rests, as a second capital.
    const lantern = world.snapshot().relics.find(({ id }) => id === 'lantern');
    if (lantern && lantern.carrier === null && holder.get(lantern.at) === p.id) for (const [system, by] of feed(lantern.at)) if (!tree.has(system)) tree.set(system, by);
    for (const h of mine) expect([h.system, h.darkAt === null]).toEqual([h.system, tree.has(h.system)]);
    // Only systems that are not dark earn, and traders who are allies. Trade on the supply line adds to it all.
    const { goods } = supplyLine(new Set(tree.keys()), (system) => economies.get(system)!, (system) => holder.get(system) === p.id || allies.has(system));
    counts.trade = Math.max(counts.trade, tradeShare(goods));
    const short = p.short ?? [];
    // Whoever rules by fear gets more out of some, and less out of others.
    const ruler = (system: string) => taken.governors.find((governor) => governor.at === system && governor.startsAt <= now)?.strength;
    const used = natives && !p.pirate ? sumCosts([empireUpkeep(mine.filter((h) => !isDark(h, now)).length), fleetUpkeep(shipsWorth(fleet)), ...mine.filter((h) => !isDark(h, now) && greats.has(h.system) && greatInAction(greats.get(h.system)!)).map(() => GREAT_USES), ...mine.filter((h) => !isDark(h, now)).map((h) => upkeepAt(built.get(h.system)?.works ?? [], h.defence, short, ruler(h.system) === 'taskmaster' ? DRIVEN_HUNGER : 1))]) : noCosts();
    expect(p.income).toBeCloseTo((mine.filter((h) => !isDark(h, now)).reduce((sum, h) => sum + size.get(h.system)!.pays + cityPays(built.get(h.system)?.works ?? []) * paceWhen(short, 'city') * (ruler(h.system) === 'pressganger' ? PRESSED_PAY : 1), 0) + trade) * tradeShare(goods) - used.credits, 9);
    // What is made at the capital comes straight in, and where the Lantern rests. The rest waits where it was made.
    const hubs = new Set([p.capital, ...(lantern && lantern.carrier === null && holder.get(lantern.at) === p.id ? [lantern.at] : [])]);
    const straight = noStock();
    for (const h of mine) {
      const yields = isDark(h, now) ? noStock() : yieldsOf(size.get(h.system)!, built.get(h.system)?.works ?? [], (kind) => paceWhen(short, kind) * (ruler(h.system) === 'taskmaster' ? DRIVEN_YIELD : 1), richAt(galaxy.seed, systemOf.get(h.system)!));
      for (const resource of RESOURCES) {
        if (hubs.has(h.system)) straight[resource] += yields[resource];
        else expect(piles.get(h.system)?.output[resource] ?? 0).toBeCloseTo(yields[resource], 9);
      }
    }
    for (const resource of RESOURCES) expect(p.output[resource]).toBeCloseTo(straight[resource] - used[resource], 9);
    // A patrol has ships of theirs with it, and raiders are only after what is theirs.
    if (p.patrol) expect(fleet.some((s) => !s.journey && s.at === p.patrol!.system)).toBe(true);
    if (p.raid) expect(holder.get(p.raid.system)).toBe(p.id);
    if (p.patrol) counts.stopped++;
    if (p.raid) counts.ransacked++;
    for (const ally of p.allies) expect(player.get(ally)!.allies).toContain(p.id);
    expect(p.allies).not.toContain(p.id);
    expect(p.offers.filter((id) => id === p.id || p.allies.includes(id) || !player.has(id))).toEqual([]);
    expect(new Set([...p.allies, ...p.offers]).size).toBe(p.allies.length + p.offers.length);
    expect(p.watch >= 0 && p.watch < WATCH_CYCLE_MS).toBe(true);
    expect(p.tideRenown).toBeGreaterThanOrEqual(0);
    expect(p.renown).toBeGreaterThanOrEqual(p.tideRenown);
  }
  for (const h of holdings) {
    expect(player.has(h.owner)).toBe(true);
    expect(Number.isInteger(h.defence) && h.defence >= 0 && h.defence <= MAX_DEFENCE).toBe(true);
    if (h.hulls) expect(h.hulls.length === h.defence && h.hulls.every((hull) => hull > 0 && hull <= BATTERY.hull)).toBe(true);
  }
  // The ships of a convoy are one player's, and always at the same point of the same journey.
  const convoys = new Map<string, Ship>();
  for (const ship of ships) {
    if (ship.journey?.convoy === undefined) continue;
    const other = convoys.get(ship.journey.convoy);
    if (other) expect([ship.owner, ship.journey]).toEqual([other.owner, other.journey]);
    else convoys.set(ship.journey.convoy, ship);
  }
  const dockedBy = new Map<string, string[]>();
  for (const ship of ships) {
    expect(player.has(ship.owner)).toBe(true);
    if (ship.journey) counts.crossed += Number(ship.journey.stops.some((stop) => stop.lane === 'gate'));
    if (ship.order.kind === 'patrol') expect(ship.order.between[0]).not.toBe(ship.order.between[1]);
    if (ship.journey) {
      // What is at a signal, or going there, comes back to the system nearest to it.
      const ahead = signalAhead(ship.journey, now);
      if (ahead) expect(ship.journey.stops.at(-1)!.at).toBeGreaterThanOrEqual(ahead.leaves);
      // Nothing is overdue: the next stop is still ahead.
      expect(ship.claim).toBeNull();
      expect(ship.journey.stops[(ship.journey.passed ?? 0) + 1]!.at).toBeGreaterThan(now);
      continue;
    }
    dockedBy.set(ship.at, [...(dockedBy.get(ship.at) ?? []), ship.owner]);
    if (!ship.claim) continue;
    // A free system whose wardens are gone is taken the next time the clock moves.
    if (natives) expect(ship.claim.doneAt).toBeGreaterThanOrEqual(now);
    else expect(ship.claim.doneAt).toBeGreaterThan(now);
    // Nobody is taking a system that an enemy's ship is at, unless one of them is off in its outskirts.
    const fields = (world as unknown as { fields: Map<string, Field> }).fields;
    const home = (s: Ship) => !s.journey && s.at === ship.at && !fields.get(s.at)?.outside(s.id);
    expect(home(ship)).toBe(true);
    expect(heldOff(ship)).toBe(false);
    expect(ships.some((s) => home(s) && hostile(s.owner, ship.owner, ship.at))).toBe(false);
    const held = holder.get(ship.at);
    if (held) {
      expect(hostile(held, ship.owner, ship.at)).toBe(true);
      // A siege of a supplied system ends when a watch of its holder closes.
      if (holdings.find((h) => h.system === ship.at)!.darkAt === null && ship.claim.doneAt - ship.claim.startedAt > WATCH_CYCLE_MS / 4) counts.sieges++;
    }
  }
  // Enemies sit docked side by side only where they can fight it out by hand.
  for (const [system, owners] of dockedBy) {
    const shared = owners.some((a) => owners.some((b) => hostile(a, b, system)));
    if (natives) counts.shared += Number(shared);
    else expect(shared).toBe(false);
  }
}

const denSite = (system: string): number | undefined => outskirtsOf(galaxy.seed, system).sites.find((site) => site.kind === 'den')?.id;

/** Now and then someone loses everything. They turn pirate, or do not, and those who have live as pirates do. */
function turnPirates(world: World, players: string[], rng: ReturnType<typeof createRng>, counts: { turned: number; sorties: number; rehoused: number }, now: number, step: number): void {
  const inside = world as unknown as { free(system: string, t: number): void; ruined(account: Account, from: string): void; reprice(player: string, t: number): void; relaunch(t: number, ...owners: string[]): void; accounts: Map<string, Account>; lairs: Map<string, string>; ships: Map<string, Ship>; completeClaim(ship: Ship, t: number): void; denFell(system: string, den: { site: number; by: string | null; inside: number }, t: number): void };
  const { holdings, freighters, ships } = world.snapshot();
  // Two of them are left alone, so that there is somebody to rob.
  if (step % 20 === 5) {
    const victim = rng.pick(players.slice(0, 3));
    const held = holdings.filter(({ owner }) => owner === victim).map(({ system }) => system);
    for (const system of held) inside.free(system, now);
    inside.accounts.get(victim)!.capital = null;
    inside.reprice(victim, now);
    if (held.length > 0) inside.ruined(inside.accounts.get(victim)!, held[0]!);
    inside.relaunch(now, victim);
    world.tick();
  }
  for (const id of players) {
    const { offer, mine } = world.piracyOf(id);
    if (offer && rng.next() < 0.3) {
      if (rng.next() < 0.75) counts.turned += Number(world.takeDen(id, rng.pick(offer.dens)).ok);
      else world.restart(id);
    }
    if (!mine) continue;
    if (mine.den) world.build(id, mine.den, rng.pick(FIT_IDS));
    const prey = freighters.filter(({ owner, journey, back }) => owner !== id && journey && !back);
    counts.sorties += Number(prey.some((freighter) => world.sendRaiders(id, freighter.id).ok));
    const fleet = ships.filter(({ owner, journey }) => owner === id && !journey);
    if (rng.next() < 0.01) world.settleAt(id, rng.pick(ships).at);
    if (mine.settling && fleet.length > 0) world.move(id, fleet.map((ship) => ship.id), mine.settling);
    // Now and then one has beaten everything where they are, and settles.
    const ready = world.snapshot().ships.find((ship) => ship.owner === id && !ship.journey && ship.at !== mine.den && !holdings.some(({ system }) => system === ship.at));
    if (ready && rng.next() < 0.02 && world.settleAt(id, ready.at).ok && inside.ships.get(ready.id)?.at === ready.at && !inside.lairs.has(ready.at)) {
      inside.completeClaim(inside.ships.get(ready.id)!, now);
      world.tick();
      continue;
    }
    // One without a den has their ships beat the raiders of another.
    if (!mine.den && fleet.length > 0) {
      const { at } = rng.pick(fleet);
      const den = galaxy.systems.map((s) => s.id).filter((s) => s !== at && denSite(s) !== undefined).sort((a, b) => hoursFrom.get(at)![graph.index.get(a)!]! - hoursFrom.get(at)![graph.index.get(b)!]!).slice(0, 3);
      world.autofight(id, at);
      if (world.takeDen(id, at).ok) counts.rehoused++;
      else if (rng.next() < 0.2) world.move(id, fleet.map((ship) => ship.id), rng.pick(den));
    }
  }
  // Others come upon dens, and fight whatever is there.
  for (const [den, owner] of [...inside.lairs]) {
    if (rng.next() < 0.015) {
      inside.denFell(den, { site: denSite(den)!, by: players.find((id) => id !== owner)!, inside: 0 }, now);
      world.tick();
      continue;
    }
    if (rng.next() > 0.05) continue;
    const hunter = ships.find((ship) => ship.owner !== owner && !ship.journey);
    if (hunter) world.move(hunter.owner, ships.filter((ship) => ship.owner === hunter.owner && ship.at === hunter.at && !ship.journey).map((ship) => ship.id), den);
    for (const { owner: guest } of ships.filter((ship) => !ship.journey && ship.at === den && ship.owner !== owner)) world.autofight(guest, den);
  }
}

/** What has to hold of pirates at all times. */
function checkPirates(world: World, players: Map<string, Player>, lairs: Map<string, string>, accounts: Map<string, Account>, holder: Map<string, string>, counts: { unseen: number }, now: number): void {
  const { ships, builds, raiders, freighters } = world.snapshot();
  expect(new Set(lairs.values()).size).toBe(lairs.size);
  for (const [den, owner] of lairs) {
    expect(accounts.get(owner)?.pirate?.den).toBe(den);
    expect(holder.has(den)).toBe(false);
    // The den stands.
    expect(raiders.find(({ system }) => system === den)?.den ?? true).toBe(true);
  }
  for (const account of accounts.values()) {
    const { id, pirate, ruin } = account;
    const player = players.get(id)!;
    expect(player.pirate !== undefined).toBe(pirate !== null);
    if (!pirate) continue;
    expect([ruin, player.capital, player.income, player.allies, player.offers, [...holder.values()].includes(id)]).toEqual([null, null, 0, [], [], false]);
    expect(player.pirate).toEqual({ plunder: pirate.plunder, bounty: pirate.bounty });
    if (pirate.den) expect(lairs.get(pirate.den)).toBe(id);
    // They build at their den alone, and take only where they mean to settle.
    for (const build of builds) if (build.owner === id) expect(build.at).toBe(pirate.den);
    for (const ship of ships) if (ship.owner === id && ship.claim) expect(ship.at).toBe(pirate.settling);
    if (pirate.den === null) continue;
    // Whoever has not found the den is told of nothing at it, or on the last hop to it.
    for (const viewer of [null, ...players.keys()]) {
      if (viewer === id || (viewer !== null && pirate.known.includes(viewer))) continue;
      const seen = world.seenBy({ ships, builds }, viewer);
      expect(seen.builds!.some((build) => build.owner === id)).toBe(false);
      for (const ship of seen.ships!) {
        if (ship.owner !== id) continue;
        expect([ship.at, ...(ship.journey?.stops.map((stop) => stop.id) ?? []), ...(ship.order.kind === 'patrol' ? ship.order.between : [])]).not.toContain(pirate.den);
        if (ship.journey) expect(ship.journey.stops.at(-1)!.at).toBeGreaterThan(now);
      }
      counts.unseen += seen.hidden?.length ?? 0;
    }
  }
  for (const { raid } of freighters) if (raid?.by) expect(accounts.get(raid.by)!.pirate).not.toBeNull();
}

describe('World: random play', () => {
  it.each([1, 2, 3])('keeps to its rules and keeps clients in step (seed %i)', (seed) => {
    const { counts } = play(seed, 2500);
    // The run is only worth something if the interesting things happened in it.
    expect(counts.battles).toBeGreaterThan(20);
    expect(counts.blockades).toBeGreaterThan(0);
    expect(counts.shotDown).toBeGreaterThan(0);
    expect(counts.convoys).toBeGreaterThan(5);
    expect(counts.captures).toBeGreaterThan(0);
    expect(counts.cutOff).toBeGreaterThan(5);
    expect(counts.moved).toBeGreaterThan(0);
    expect(counts.rifts).toBeGreaterThan(0);
    expect(counts.healed).toBeGreaterThan(0);
    expect(counts.sieges).toBeGreaterThan(0);
    expect(counts.patrols).toBeGreaterThan(0);
    expect(counts.fell).toBeGreaterThan(5);
    expect(counts.withstood).toBeGreaterThan(0);
    expect(counts.tides).toBeGreaterThan(5);
  }, 60_000);

  // The game's rules hold for any seed. In these, everything counted below also happens to come up, and what is rare in at least one of them.
  it.each([[45, 'struck avenged raided captures cancelled'], [23, 'struck avenged raided captures cancelled'], [26, 'struck avenged raided captures cancelled']])('does so with wardens, and enemies sharing systems (seed %i)', (seed, rare) => {
    const { counts, store } = play(seed, 2500, true);
    expect(counts.settled).toBeGreaterThan(5);
    expect(counts.built).toBeGreaterThan(20);
    expect(counts.unfinished).toBeGreaterThan(0);
    expect(counts.queued).toBeGreaterThan(5);
    expect(counts.trade).toBeGreaterThan(1);
    expect(counts.refits).toBeGreaterThan(5);
    expect(counts.fits).toBeGreaterThan(1);
    expect(counts.gifts).toBeGreaterThan(5);
    expect(counts.befriended).toBeGreaterThan(0);
    expect(counts.shared).toBeGreaterThan(20);
    expect(counts.left).toBeGreaterThan(5);
    expect(counts.stormed).toBeGreaterThan(0);
    expect(counts.repairs).toBeGreaterThan(0);
    expect(counts.guns).toBeGreaterThan(2);
    expect(counts.convoys).toBeGreaterThan(2);
    expect(counts.wardens).toBeGreaterThan(5);
    expect(store.charts.size).toBeGreaterThan(5);
    expect(store.outskirts.size).toBeGreaterThan(0);
    expect(counts.sieges).toBeGreaterThan(0);
    expect(counts.fell).toBeGreaterThan(0);
    expect(counts.withstood).toBeGreaterThan(0);
    expect(counts.wild).toBeGreaterThan(0);
    expect(counts.darkened.size).toBeGreaterThan(0);
    expect(counts.passed.size).toBeGreaterThan(0);
    expect(counts.raised).toBeGreaterThan(20);
    expect(counts.surveyed).toBeGreaterThan(5);
    expect(counts.woken).toBeGreaterThan(0);
    expect(counts.grown).toBeGreaterThan(10);
    expect(counts.mended).toBeGreaterThan(0);
    expect(counts.levied).toBeGreaterThan(1);
    for (const what of rare.split(' ')) expect(counts[what as keyof typeof counts], what).toBeGreaterThan(0);
  }, 120_000);

  it.each([[1, false], [5, true], [13, true]])('does so when everyone starts with a big fleet (seed %i, natives %s)', (seed, natives) => {
    const { counts } = play(seed, 1200, natives, true);
    expect(counts.convoys).toBeGreaterThan(10);
    expect(counts.retreats).toBeGreaterThan(1);
    // Fleets that lie somewhere for long enough starve the raiders there out.
    if (natives) expect(counts.hungry).toBeGreaterThan(0);
    if (seed === 13) expect(counts.gone).toBeGreaterThan(0);
  }, 60_000);

  it.each([[4, false], [2, true], [4, true]])('does so when players leave for good (seed %i, natives %s)', (seed, natives) => {
    const { counts, store, world } = play(seed, 1200, natives, natives, true);
    expect(counts.left_).toBeGreaterThan(10);
    if (natives) expect(counts.gifts).toBeGreaterThan(0);
    else expect(counts.rifts).toBeGreaterThan(0);
    // Nothing of theirs is left behind in the save.
    const here = new Set(world.snapshot().players.map((p) => p.id));
    const saved = store.load();
    const owners = [...saved.accounts.map((a) => a.id), ...saved.accounts.flatMap((a) => [...a.allies, ...a.offers]), ...saved.ships.map((s) => s.owner), ...saved.builds.map((b) => b.owner), ...saved.holdings.map((h) => h.owner), ...saved.trust.map((t) => t.player), ...saved.governors.map((g) => g.owner), ...saved.logs.map((m) => m.player), ...saved.outskirts.flatMap((o) => o.rescuer ?? []), ...saved.charts.map((c) => c.player), ...saved.surveys.map((s) => s.player), ...saved.rifts.flatMap((r) => [r.by, r.with])];
    expect(owners.filter((id) => !here.has(id))).toEqual([]);
  }, 60_000);

  it.each([[1, 240_000, true, 'tides fell stood'], [2, 6_000_000, false, 'ripples stood']])('does so where the Tide keeps time by play (seed %i, calm for %i ms, players leaving %s)', (seed, calm, leaving, what) => {
    const { counts } = play(seed, 1200, true, false, leaving, false, false, false, false, { ...rhythmOf(1), calm, byPlay: true, most: 3 });
    for (const one of what.split(' ')) expect(counts[one as keyof typeof counts], one).toBeGreaterThan(0);
  }, 120_000);

  it('does so while they tell the story of a season, choose and go on after it is over', () => {
    const { counts, world } = play(5, 600, true, false, false, true, false, true);
    expect(counts.published).toBe(FRAGMENTS);
    expect(counts.given).toBeGreaterThan(3);
    expect(counts.backed).toBeGreaterThan(20);
    expect(counts.ended).toBe(1);
    expect(world.snapshot().season!.over!.ending).not.toBeNull();
  }, 120_000);

  it.each([[28, 'finished opened crossed resisted replied hired talked'], [20, 'finished opened flagships replied hired']])('does so with freighters flying between what everyone holds (seed %i)', (seed, rare) => {
    const { counts } = play(seed, 700, true, false, false, true);
    expect(counts.carried).toBeGreaterThan(100);
    // Several Riggers at one thing, and things that waited for one.
    expect(counts.manned).toBeGreaterThan(2);
    expect(counts.waited).toBeGreaterThan(20);
    expect(counts.waylaid).toBeGreaterThan(5);
    expect(counts.restless).toBeGreaterThan(5);
    expect(counts.rose).toBeGreaterThan(2);
    expect(counts.saved).toBeGreaterThan(5);
    expect(counts.robbing).toBeGreaterThan(20);
    expect(counts.robbed).toBeGreaterThan(15);
    expect(counts.escorted).toBeGreaterThan(0);
    expect(counts.stations).toBeGreaterThan(0);
    expect(counts.begun).toBeGreaterThan(3);
    expect(counts.downed).toBeGreaterThan(0);
    for (const what of rare.split(' ')) expect(counts[what as keyof typeof counts], what).toBeGreaterThan(0);
    expect(counts.stopped).toBeGreaterThan(0);
    expect(counts.ransacked).toBeGreaterThan(0);
    expect(counts.signals).toBeGreaterThan(2);
    expect(counts.sent).toBeGreaterThan(5);
    expect(counts.there).toBeGreaterThan(5);
    expect(counts.appointed).toBeGreaterThan(0);
    expect(counts.answered).toBeGreaterThan(0);
    expect(counts.roles).toBeGreaterThan(0);
    if (process.env.COUNTS) console.log(seed, JSON.stringify(counts));
  }, 120_000);

  it.each([1, 4])('does so when peoples ask for help, and some send goods (seed %i)', (seed) => {
    const { counts } = play(seed, 400, true, true, false, true, false, false, true);
    if (process.env.COUNTS) console.log(seed, JSON.stringify(counts));
    expect(counts.pleas).toBeGreaterThan(3);
    expect(counts.thanked).toBeGreaterThan(0);
    expect(counts.sentGoods).toBeGreaterThan(0);
    expect(counts.stranded).toBeGreaterThan(0);
    expect(counts.foresaw).toBeGreaterThan(0);
  }, 120_000);

  it.each([[1, 'sorties settledDown rehoused'], [9, 'sorties settledDown rehoused'], [12, 'sorties settledDown']])('does so when those who lose everything turn pirate (seed %i)', (seed, rare) => {
    const { counts, store, world, clock } = play(seed, 400, true, false, false, true, true);
    if (process.env.COUNTS) console.log(seed, JSON.stringify(counts));
    expect(counts.turned).toBeGreaterThan(3);
    expect(counts.sacked).toBeGreaterThan(0);
    expect(counts.scrapped).toBeGreaterThan(5);
    for (const what of rare.split(' ')) expect(counts[what as keyof typeof counts], what).toBeGreaterThan(0);
    expect(counts.unseen).toBeGreaterThan(50);
    // They are pirates still after a restart, each in the same den.
    const { lairs, accounts } = world as unknown as { lairs: Map<string, string>; accounts: Map<string, Account> };
    world.rest();
    const again = new World(galaxy, store, () => clock.now, () => 0.5, 1, true, true, true, true) as unknown as { lairs: Map<string, string>; accounts: Map<string, Account> };
    expect([...again.lairs].sort()).toEqual([...lairs].sort());
    for (const [id, { pirate, ruin }] of accounts) expect([again.accounts.get(id)!.pirate, again.accounts.get(id)!.ruin]).toEqual([pirate, ruin]);
  }, 120_000);

  it('comes back from a restart exactly as it was', () => {
    const { store, world, clock } = play(4, 800);
    world.rest();
    const before = world.snapshot();
    const again = new World(galaxy, store, () => clock.now);
    const after = again.snapshot();
    const hulls = (of: World) => Object.fromEntries(byId(of.snapshot().ships).map((ship) => [ship.id, Math.round((of as unknown as { hullAt(ship: unknown, t: number): number }).hullAt(ship, clock.now))]));
    expect(hulls(again)).toEqual(hulls(world));
    expect(byId(after.ships)).toEqual(byId(before.ships));
    expect(byId(after.builds)).toEqual(byId(before.builds));
    expect(after.wild).toEqual(before.wild);
    expect(byId(after.rifts)).toEqual(byId(before.rifts));
    expect(after.tide).toEqual(before.tide);
    expect(after.holdings.sort((a, b) => a.system.localeCompare(b.system))).toEqual(before.holdings.sort((a, b) => a.system.localeCompare(b.system)));
    expect(byId(after.players).map((p) => ({ ...p, online: true }))).toEqual(byId(before.players));
  });
});
