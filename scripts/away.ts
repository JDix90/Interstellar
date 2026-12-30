// Leaves an empire of eight systems to itself on a fake clock, once prepared
// and once exposed, and prints what its pilot comes back to.
// Usage: npm run away -- [hours] [seed] [pace] [rival]
// Prepared: two batteries at each system, and eight ships told to relieve, half
// of them out among the systems. Exposed: no batteries, and the same ships on
// guard at home. With `rival`, another pilot who never sleeps brings eight
// ships and takes one system after another for as long as it lasts.
// Nothing here is a real game: it is kept in memory, and touches no save.
import { readFileSync } from 'node:fs';
import { BATTERY, SLOW_TIDE_PACE, createRng, systemDetail, workKindsAt, type Fit, type GalaxyData, type Ship, type Work } from '../packages/shared/src/index.ts';
import { MemoryStore } from '../apps/server/src/store.ts';
import { World } from '../apps/server/src/world.ts';

const [hours = 48, seed = 1, pace = 1] = process.argv.slice(2, 5).map(Number);
const withRival = process.argv.includes('rival');
const HOUR = 3_600_000;
const galaxy = JSON.parse(readFileSync(new URL('../apps/client/public/galaxy.json', import.meta.url), 'utf8')) as GalaxyData;
const FLEET: Fit[] = ['cutter', 'cutter', 'lance', 'bulwark', 'cutter', 'lance', 'tender', 'cutter'];

/** What of the world this reaches into, to put an empire in place without playing for it. */
interface Inside {
  accounts: Map<string, { capital: string | null; renown: number; credits: number }>;
  graph: { ids: string[]; index: Map<string, number>; edges: { to: number }[][] };
  holdings: Map<string, string>;
  defences: Map<string, number[]>;
  ships: Map<string, Ship>;
  strongholds: Map<string, unknown>;
  supplyStale: boolean;
  setWardens(system: string, n: number): void;
  setDefence(system: string, hulls: number[]): void;
  worksAt(system: string): Work[];
  changeWorks(system: string, change: object, t: number): void;
  changeOutskirts(system: string, change: object): void;
  destroy(ship: Ship, at: string): void;
  heldBy(player: string): number;
  creditsOf(account: unknown, t: number): number;
}

function play(prepared: boolean): void {
  let now = 1_800_000_000_000;
  const rng = createRng(seed * 7919);
  const world = new World(galaxy, new MemoryStore(), () => now, () => rng.next(), pace, pace * SLOW_TIDE_PACE, true, true, true, true, false, { dispatches: true });
  const inside = world as unknown as Inside;
  const wait = (ms: number) => {
    now += ms;
    world.tick();
  };
  const near = (id: string) => [...new Set(inside.graph.edges[inside.graph.index.get(id)!]!.map((edge) => inside.graph.ids[edge.to]!))];
  const muster = (owner: string, at: (i: number) => string, order: Ship['order']) =>
    FLEET.forEach((fit, i) => inside.ships.set(`${owner}${i}`, { id: `${owner}${i}`, owner, fit, at: at(i), journey: null, claim: null, order }));

  const ada = world.join(undefined, 'Ada').playerId;
  while (inside.accounts.get(ada)!.capital === null) wait(1000);
  const capital = inside.accounts.get(ada)!.capital!;
  const held = [capital];
  while (held.length < 8) held.push(held.flatMap(near).find((id) => !held.includes(id) && !inside.holdings.has(id) && !inside.strongholds.has(id))!);
  for (const system of held) {
    if (system !== capital) {
      inside.setWardens(system, 0);
      inside.holdings.set(system, ada);
    }
    const star = galaxy.systems.find(({ id }) => id === system)!;
    const works = [...inside.worksAt(system)];
    systemDetail(galaxy.seed, star).bodies.forEach((_, body) => {
      const kind = workKindsAt(galaxy.seed, star, body).find((one) => ['mine', 'farm', 'skimmer'].includes(one));
      if (kind && works.length < 3 && !works.some((work) => work.body === body)) works.push({ body, kind, level: 1, doneAt: null, hurt: false, mendsAt: null });
    });
    inside.changeWorks(system, { works, guards: 0, returnsAt: null }, now);
    if (prepared) inside.setDefence(system, [BATTERY.hull, BATTERY.hull]);
  }
  for (const ship of [...inside.ships.values()]) inside.destroy(ship, ship.at);
  muster(ada, (i) => (prepared && i >= 4 ? held[1 + (i % 3)]! : capital), { kind: prepared ? 'relieve' : 'guard' });
  inside.supplyStale = true;
  world.tick();
  const first = inside.creditsOf(inside.accounts.get(ada), now);
  world.leave(ada);
  const left = now;

  // The rival comes an hour later, and goes from one system to the next.
  let bob: string | null = null;
  const fell: string[] = [];
  const hunt = () => {
    if (!withRival || now < left + HOUR) return;
    if (bob === null) {
      bob = world.join(undefined, 'Bob').playerId;
      for (const ship of [...inside.ships.values()]) if (ship.owner === bob) inside.destroy(ship, ship.at);
      const door = held.flatMap(near).find((id) => !inside.holdings.has(id))!;
      inside.setWardens(door, 0);
      muster(bob, () => door, { kind: 'guard' });
    }
    const ships = [...inside.ships.values()].filter((ship) => ship.owner === bob);
    if (ships.length === 0 || ships.some((ship) => ship.journey)) return;
    const { at } = ships[0]!;
    if (inside.holdings.get(at) === ada) {
      if (!ships.some((ship) => ship.claim)) world.autofight(bob, at);
      return;
    }
    // Whatever is held furthest from the capital first: the edges are where the ships are not.
    const next = held.filter((system) => inside.holdings.get(system) === ada).at(-1);
    if (next) for (const ship of ships) world.move(bob, ship.id, next);
  };

  const holds = new Set(held);
  const steps: string[] = [];
  const report = () => {
    const batteries = held.reduce((n, system) => n + (inside.defences.get(system)?.length ?? 0), 0);
    const out = held.reduce((n, system) => n + inside.worksAt(system).filter((work) => work.hurt).length, 0);
    const ships = [...inside.ships.values()].filter((ship) => ship.owner === ada).length;
    return `${inside.heldBy(ada)} systems, ${ships} ships, ${batteries} batteries, ${out} works out of action`;
  };
  while (now < left + hours * HOUR) {
    wait(1000);
    hunt();
    for (const system of holds) {
      if (inside.holdings.get(system) === ada) continue;
      holds.delete(system);
      fell.push(`${((now - left) / HOUR).toFixed(1)} h (${inside.holdings.get(system) === bob && bob !== null ? 'the rival' : 'the Tide'})`);
    }
    const hour = (now - left) / HOUR;
    if ([1, 6, 12, 24, 36, 48, 72].includes(hour)) steps.push(`  after ${hour} h: ${report()}`);
  }
  const account = inside.accounts.get(ada)!;
  console.log(`${prepared ? 'Prepared' : 'Exposed'} (seed ${seed}, pace ${pace}${withRival ? ', with a rival' : ''})`);
  console.log(steps.join('\n'));
  console.log(`  credits ${Math.round(first)} to ${Math.round(inside.creditsOf(account, now))}, Renown ${account.renown}, capital ${account.capital === capital ? 'kept' : 'lost'}${fell.length > 0 ? `, systems lost after ${fell.join(', ')}` : ''}`);
  if (bob) console.log(`  the rival has ${[...inside.ships.values()].filter((ship) => ship.owner === bob).length} of ${FLEET.length} ships left`);
}

play(true);
play(false);
