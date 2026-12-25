// Plays the game with simple bots on a fake clock and prints how it paces, as
// a basis for tuning the numbers in packages/shared/src/game.ts.
// Usage: npm run sim -- [bots] [minutes] [seed] [careless] [raiders] [reserve]
// The last `careless` bots ignore supply and grab whatever is nearest, to show
// what supply lines do to an empire that sprawls. The first `raiders` bots
// send a ship to sit on the enemy system that the most others are supplied
// through, to show what cutting a supply line is worth. Every bot keeps one
// ship in `reserve` (default 3) at home with orders to relieve sieges; 0 keeps none.
import { populationOf,
  MAX_DEFENCE,
  MAX_FLEET,
  RELOCATE_COST,
  buildRouteGraph,
  createRng,
  creditsAt,
  fortifyCost,
  repairCost,
  generateGalaxy,
  isDark,
  shipCost,
  supplyTree,
} from '../packages/shared/src/index.ts';
import { MemoryStore } from '../apps/server/src/store.ts';
import { World } from '../apps/server/src/world.ts';

const [bots = 4, minutes = 10, seed = 1, careless = 0, raiders = 0, reserve = 3] = process.argv.slice(2).map(Number);
const STEP_MS = 500;
const galaxy = generateGalaxy(20261223);
const graph = buildRouteGraph(galaxy);
const place = new Map(galaxy.systems.map((s) => [s.id, s]));
const neighbours = (system: string) => graph.edges[graph.index.get(system)!]!.map((edge) => graph.ids[edge.to]!);
const rng = createRng(seed);
const clock = { now: 0 };
const world = new World(galaxy, new MemoryStore(), () => clock.now, () => rng.next());

const totals = { built: 0, fortified: 0, fights: 0, blockades: 0, shotDown: 0, stormed: 0, captures: 0, cutOff: 0, exiles: 0, raids: 0, wentDark: 0, moved: 0, crossings: 0, sieges: 0, relieved: 0, withstood: 0, fell: 0 };
let lastTide = 0;
const holder = new Map<string, string>();
const cut = new Set<string>();
/** Cut-off systems already counted as having gone dark. */
const counted = new Set<string>();
const capitals = new Map<string, string | null>();
/** Ships already counted as having started a siege. */
const besieging = new Set<string>();
world.onDelta = (delta) => {
  const ended = delta.tide?.last;
  if (ended && ended.n > lastTide) {
    lastTide = ended.n;
    totals.withstood += ended.held;
    totals.fell += ended.fell;
  }
  for (const battle of delta.battles ?? []) {
    // A fight at a system the attacker's side holds is a siege being broken.
    if (!battle.between && !battle.passing && battle.by === 'ship' && holder.get(battle.at) !== undefined && holder.get(battle.at) !== battle.defender) totals.relieved++;
    if (battle.between) totals.crossings++;
    else if (battle.by === 'defences') totals.shotDown++;
    else if (battle.forces?.defender.ships.includes('battery')) {
      totals.stormed++;
      totals.shotDown += battle.forces.attacker.lost.length;
    } else if (battle.passing) totals.blockades++;
    else totals.fights++;
  }
  for (const holding of delta.holdings ?? []) {
    if (holder.has(holding.system) && holder.get(holding.system) !== holding.owner) {
      totals.captures++;
      cut.delete(holding.system);
    }
    holder.set(holding.system, holding.owner);
    if (holding.darkAt === null || !cut.has(holding.system)) counted.delete(holding.system);
    if (holding.darkAt === null) cut.delete(holding.system);
    else if (!cut.has(holding.system)) {
      cut.add(holding.system);
      totals.cutOff++;
    }
  }
  for (const player of delta.players ?? []) {
    if (capitals.get(player.id) && !player.capital) totals.exiles++;
    capitals.set(player.id, player.capital);
  }
};
const players = Array.from({ length: bots }, (_, i) => world.join(undefined, `Bot ${i + 1}`).playerId);
const ignoresSupply = new Set(players.slice(bots - careless));
const raids = new Set(players.slice(0, raiders));

/** One bot's turn: spend what it can, then send each idle ship to the most attractive system nearby. */
function act(me: string): void {
  const state = world.snapshot();
  const self = state.players.find((p) => p.id === me)!;
  const fleet = state.ships.filter((s) => s.owner === me);
  const mine = state.holdings.filter((h) => h.owner === me);
  const lit = mine.filter((h) => !isDark(h, clock.now));
  const credits = creditsAt(self, clock.now);
  // Ships being built count as part of the fleet.
  const building = new Set(state.builds.filter((b) => b.owner === me).map((b) => b.at));
  const size = fleet.length + building.size;
  // The quickest yard that is not already busy.
  const yard = lit.filter((h) => !building.has(h.system)).sort((a, b) => populationOf(place.get(a.system)!).buildMs - populationOf(place.get(b.system)!).buildMs)[0];
  const tier = (system: string) => place.get(system)!.tier;

  // An exile plants a new capital at once, at the best system left.
  if (self.capital === null && mine.length) world.setCapital(me, [...mine].sort((a, b) => tier(a.system) - tier(b.system))[0]!.system);

  // With most of the empire cut off, move the capital to the unlit system with the most of this bot's systems around it.
  const adrift = mine.filter((h) => h.darkAt !== null && !isDark(h, clock.now));
  if (self.capital !== null && adrift.length > mine.length / 2 && credits >= RELOCATE_COST) {
    const own = new Set(mine.map((h) => h.system));
    const around = (system: string) => neighbours(system).filter((n) => own.has(n)).length;
    if (world.setCapital(me, adrift.sort((a, b) => around(b.system) - around(a.system))[0]!.system).ok) totals.moved++;
  } else if (yard && size < MAX_FLEET && credits >= shipCost(size)) {
    if (world.build(me, yard.system).ok) totals.built++;
  } else if (credits >= 300) {
    const worn = lit.find((h) => h.hulls && credits >= repairCost(h.hulls));
    if (worn) world.repair(me, worn.system);
    // With money to spare, protect the most valuable system that is not at full strength.
    const owned = mine.reduce((sum, h) => sum + h.defence, 0);
    const weakest = lit.filter((h) => h.defence < MAX_DEFENCE && credits >= fortifyCost(owned)).sort((a, b) => tier(a.system) - tier(b.system))[0];
    if (weakest && world.fortify(me, weakest.system).ok) totals.fortified++;
  }

  const held = new Map(state.holdings.map((h) => [h.system, h]));
  const taken = new Set(fleet.map((s) => (s.journey ? s.journey.stops.at(-1)!.id : s.at)));
  // Systems one step from something this bot holds and has supplied: claiming one extends the chain.
  const frontier = new Set(mine.filter((h) => h.darkAt === null).flatMap((h) => neighbours(h.system)));
  // For a raider: how many of its holder's systems each enemy system passes supply on to.
  const feeds = new Map<string, number>();
  if (raids.has(me)) {
    for (const other of state.players) {
      if (other.id === me || self.allies.includes(other.id)) continue;
      const tree = supplyTree(graph, other.capital, (system) => held.get(system)?.owner === other.id, () => false);
      for (let [, parent] of tree) {
        for (; parent; parent = tree.get(parent) ?? null) feeds.set(parent, (feeds.get(parent) ?? 0) + 1);
      }
    }
  }
  let raiding = fleet.some((s) => (feeds.get(s.journey ? s.journey.stops.at(-1)!.id : s.at) ?? 0) >= 5);

  // The oldest ships are the reserve: they wait, ready to relieve a siege.
  const kept = reserve > 0 ? Math.floor(fleet.length / reserve) : 0;
  const sorted = [...fleet].sort((a, b) => a.id.localeCompare(b.id));
  sorted.forEach((ship, i) => {
    const kind = i < kept ? 'relieve' : 'guard';
    if (ship.order.kind !== kind) world.setOrder(me, ship.id, kind);
  });
  const waiting = new Set(sorted.slice(0, kept).map((s) => s.id));

  for (const ship of fleet) {
    if (ship.journey || ship.claim || waiting.has(ship.id)) continue;
    const here = place.get(ship.at)!;
    let best: string | null = null;
    let bestCost = Infinity;
    if (!raiding) {
      // One ship at a time goes for the undefended system that would cut off the most.
      let bestWorth = 0;
      for (const [system, count] of feeds) {
        const spot = place.get(system)!;
        const worth = count < 5 || held.get(system)!.defence > 0 || taken.has(system) ? 0 : count / (Math.hypot(spot.gx - here.gx, spot.gy - here.gy) + 2);
        if (worth > bestWorth) {
          bestWorth = worth;
          best = system;
        }
      }
      if (best && world.move(me, ship.id, best).ok) {
        taken.add(best);
        raiding = true;
        totals.raids++;
        continue;
      }
      best = null;
    }
    for (const system of galaxy.systems) {
      const theirs = held.get(system.id);
      if (theirs?.owner === me || taken.has(system.id)) continue;
      // Near, prominent and unheld is best; a battery beats a ship on its own, so each puts bots off.
      // A dark system has no working defences and falls as fast as a free one;
      // any other held system means a siege, which ties the ship up for a long time.
      const resistance = !theirs ? 1 : isDark(theirs, clock.now) ? 1.1 : 4 + theirs.defence;
      const reach = ignoresSupply.has(me) || self.capital === null || frontier.has(system.id) ? 1 : 4;
      const cost = (Math.hypot(system.gx - here.gx, system.gy - here.gy) + 0.5) * Math.sqrt(system.tier) * resistance * reach;
      if (cost < bestCost) {
        bestCost = cost;
        best = system.id;
      }
    }
    if (best && world.move(me, ship.id, best).ok) taken.add(best);
  }
}

console.log(
  `${bots} bots (${raiders} raiding, listed first; ${careless} ignoring supply, listed last), ${minutes} minutes, seed ${seed}.\n` +
    'Per bot: systems held (of which dark) / credits per second / ships.',
);
for (let step = 1; step <= (minutes * 60_000) / STEP_MS; step++) {
  clock.now += STEP_MS;
  world.tick();
  for (const ship of world.snapshot().ships) {
    if (ship.claim && holder.has(ship.at) && !besieging.has(ship.id)) {
      besieging.add(ship.id);
      totals.sieges++;
    }
  }
  for (const h of world.snapshot().holdings) {
    if (isDark(h, clock.now) && !counted.has(h.system)) {
      counted.add(h.system);
      totals.wentDark++;
    }
  }
  for (const me of players) act(me);
  if ((step * STEP_MS) % 60_000 !== 0) continue;
  const state = world.snapshot();
  const line = players.map((id) => {
    const p = state.players.find((q) => q.id === id)!;
    const mine = state.holdings.filter((h) => h.owner === id);
    return `${mine.length}(${mine.filter((h) => isDark(h, clock.now)).length})/${p.income}/${state.ships.filter((s) => s.owner === id).length}/${p.renown}`.padEnd(18);
  });
  console.log(`${String((step * STEP_MS) / 60_000).padStart(3)} min  ${line.join(' ')}  held ${state.holdings.length} of ${galaxy.systems.length}  tide ${state.tide.n}${state.tide.origin && clock.now >= state.tide.startAt ? ' striking' : ''}`);
}
console.log(
  `Ships built ${totals.built}, defence levels bought ${totals.fortified}. Ship fights ${totals.fights}, blockade interceptions ${totals.blockades}, ` +
    `defended systems attacked ${totals.stormed} times for ${totals.shotDown} ships lost, systems captured from another player ${totals.captures}.\n` +
    `Sieges begun ${totals.sieges}, broken by a relieving ship ${totals.relieved}. Ships lost crossing on a lane ${totals.crossings}.\n` +
    `Tides finished ${world.snapshot().tide.n - 1}, with ${totals.withstood} systems held against them and ${totals.fell} fallen; last winner ${world.snapshot().players.findIndex((p) => p.id === world.snapshot().tide.last?.winner) + 1 || 'nobody'} with ${world.snapshot().tide.last?.renown ?? 0} Renown.\n` +
    `Times a system was cut off ${totals.cutOff}, of which it went dark ${totals.wentDark}. Raids sent ${totals.raids}, capitals lost ${totals.exiles}, capitals moved ${totals.moved}.`,
);
