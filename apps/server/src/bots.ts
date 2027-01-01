import {
  BOT_WAR_AFTER_MS, BOT_PREY_FROM, BOT_WAR_FROM, CHARACTERS, ERRAND_STEPS, FIT_PART, FRIENDLY_FROM, WARY_FROM, RELIC_HUNT_SHIPS, RELIC_HUNT_SYSTEMS, FREE_SHIPS, MAX_DEFENCE, ORBIT,
  hasStation, nextForRole, paced, partRoom, partsTaken, populationOf, rigLimit, roomAt, roomTaken, rolesAt, systemDetail, unscanned,
  type BotKind, type Build, type CharacterId, type RelicPower, type Fit, type GalaxyData, type PartKind, type Resource, type Role, type Ship, type SitePlan, type Point, type Stance, type StarSystem, type StationKind, type Stock, type Work, type WorkKind,
} from '@galaxy/shared';
import { accepts, wouldOffer } from './characters.ts';
import type { Account, Grudge } from './store.ts';
import type { World } from './world.ts';

// How the pilots played by the computer think. Each looks round every few
// seconds, does what needs doing and gives the same orders a person would,
// through the same doors: what they may not do they are refused. They fight by
// numbers, as a person does who would rather not fly, except against somebody
// who is flying there. Their ships go about in one squadron, which sets out
// from home, takes something and comes back to mend. Those who are somebody,
// as characters.ts in the shared rules has it, go by what they think of others
// too: they come when a friend is in trouble, and settle scores.

/** What one of them can see of a system. */
export interface Place {
  system: string;
  holder: string | null;
  tier: number;
  stance: Stance | null;
  dark: boolean;
  wardens: number;
  raiders: number;
  den: boolean;
  /** Whether it is a warlord's, which they leave alone. */
  barred: boolean;
  risen: boolean;
  enemies: boolean;
  /** Whether raiders are there to break into something of theirs. */
  raided: boolean;
  works: readonly Work[];
  batteries: number[];
  /** Whether its raiders have been paid to leave them alone. */
  paid: boolean;
  /** What its people would ask to join them, if they were friends. */
  asks: number;
  /** How close its people are to rising, from 0 to 1. */
  restless: number;
  /** Which of its worlds they have scanned. */
  scanned: readonly number[];
  /** What they have found in its outskirts that is still there. */
  known: SitePlan[];
}

/** What one of them can see of the galaxy. */
export interface Sight {
  now: number;
  pace: number;
  me: Readonly<Account>;
  credits: number;
  income: number;
  stock: Stock;
  /** What comes in each second. */
  output: Stock;
  held: string[];
  /** The system one of their Cutters is scanning the worlds of. */
  scanning: string | null;
  /** Their ships, with the share of its hull each has, the signal it is at, if any, and where it is there or in a system it could fly about in. */
  ships: { ship: Ship; share: number; camp: string | null; spot: Point | null }[];
  builds: Build[];
  riggers: number;
  /** How many more ships they could have. */
  room: number;
  at: (system: string) => Place;
  next: (system: string) => string[];
  role: (system: string) => Role | null;
  signals: { id: string; base: string; until: number; sites: SitePlan[] }[];
  pilots: { id: string; bot: boolean; here: boolean; since: number; capital: string | null; ally: boolean; asks: boolean; systems: string[]; /** What they think of them, if they are one of the characters. */ regard: number }[];
  /** Ships hostile to them at a system. */
  foes: (system: string) => string[];
  /** All that is there for the sake of a fight: those, raiders who have come for something, and the Tide. */
  threats: (system: string) => string[];
  /** Whether somebody is flying their ships by hand there. */
  flown: (system: string) => boolean;
  // For the characters only.
  /** What of theirs and their allies' could do with their ships, and when the Tide lands there if it is what is coming. */
  calls: { system: string; whose: string; tide: number | null }[];
  /** Against whom they can now do what they said they would. */
  grudge: { pilot: string; act: Grudge['act'] } | null;
  relics: { power: RelicPower; at: string; carrier: string | null }[];
  /** Whether it is time for them to go after one. */
  hunting: boolean;
}

/** What sets one kind apart from another. */
interface Temper {
  /** Ships it wants: so many, and one more for every few systems. */
  fleet: number;
  each: number;
  /** How many steps past what it holds it goes, by way of friends, and how many systems it is content with. */
  reach: number;
  enough: number;
  /** Whether it leaves peoples alone who have done it no harm. */
  gentle: boolean;
  /** The share of a squadron it means to bring home from a fight. */
  careful: number;
  /** How long it rests between one venture and the next. */
  restMs: number;
  /** How often it goes after a signal nearby when it has the time. */
  signals: number;
  /** What it would rather build, first choice first. */
  parts: readonly PartKind[];
  stations: readonly StationKind[];
  /** How much of each kind of ship it likes to have. */
  mix: Partial<Record<Fit, number>>;
}

const TEMPERS: Record<BotKind, Temper> = {
  settler: { fleet: 6, each: 4, reach: 3, enough: 12, gentle: true, careful: 0.75, restMs: 90_000, signals: 0, parts: ['foundry', 'workshop'], stations: ['fortress', 'sensors', 'drydock'], mix: { cutter: 2, bulwark: 2, tender: 1 } },
  explorer: { fleet: 7, each: 4, reach: 4, enough: 18, gentle: true, careful: 0.6, restMs: 45_000, signals: 0.4, parts: ['armory', 'workshop'], stations: ['relay', 'sensors', 'drydock'], mix: { cutter: 3, runner: 1, lance: 2, tender: 1 } },
  conqueror: { fleet: 8, each: 3, reach: 3, enough: 25, gentle: false, careful: 0.5, restMs: 60_000, signals: 0, parts: ['armory', 'foundry'], stations: ['drydock', 'relay', 'fortress'], mix: { cutter: 2, lance: 3, bulwark: 2 } },
};

/** What sets a character apart from the rest of their kind. */
const OWN: Record<CharacterId, Partial<Temper>> = {
  halloran: { enough: 14, parts: ['workshop', 'foundry'], stations: ['drydock', 'fortress', 'sensors'] },
  ione: { signals: 0.6, reach: 5, mix: { cutter: 4, runner: 2, lance: 2, tender: 1 } },
  tamsin: { fleet: 10, careful: 0.4, mix: { cutter: 1, lance: 4, bulwark: 2 } },
  quill: { reach: 4, restMs: 60_000, stations: ['sensors', 'fortress', 'drydock'] },
  vesper: { fleet: 9, signals: 0.25, careful: 0.7, parts: ['foundry', 'armory'], stations: ['fortress', 'sensors', 'drydock'], mix: { cutter: 2, bulwark: 3, lance: 2, tender: 1 } },
  marrow: { reach: 4, restMs: 45_000, stations: ['relay', 'drydock', 'sensors'] },
};

/** How long there is between one look round and the next. */
const THINK_MS = 6000;
/** How long a conqueror leaves other pilots alone after going for one, and how long it keeps at it. */
const WAR_GAP_MS = 12 * 60_000;
const WAR_MS = 8 * 60_000;
/** How long a squadron stays at a signal. */
const SEARCH_MS = 100_000;
/** How far out they go round a system's outskirts, in how many legs, about how long it takes, and how long before they do so again. */
const ROUND = 150;
const LEGS = 9;
const ROUND_MS = 180_000;
const SWEPT_MS = 25 * 60_000;

/** How often Marrow looks for raiders to come to terms with, and with how much to spare. */
const BRIBES = 0.15;
const BRIBES_FROM = 500;

/** With more than this it need not save for one thing at a time. */
const PLENTY = 400;
/** How many ships more than it would otherwise want it builds when it has credits to spare. */
const MOST_SPARE = 6;

/** What the squadron is about. */
interface Venture {
  to: string;
  kind: 'take' | 'meet' | 'help' | 'war' | 'search' | 'forage' | 'aid' | 'relic' | 'bribe';
  until: number;
  /** Whom it is against, for a war, or whom raiders are to be sent to. */
  whose?: string;
  /** Whether it is to settle a score with them. */
  score?: boolean;
  /** The next stage of the way round the outskirts, for one that is looking for what is there. */
  leg?: number;
  /** Where it was last sent, so that it is not told the same thing over and over. */
  aim?: string;
  /** Where it was then. */
  was?: Point;
}

interface Mind {
  due: number;
  venture: Venture | null;
  restUntil: number;
  warUntil: number;
  /** Systems that were too much for it, and until when it leaves them be. */
  shunned: Map<string, number>;
  /** Systems whose outskirts it has been round, and until when there is no point in doing so again. */
  swept: Map<string, number>;
  /** What friends who would join them ask, for which it saves. */
  wish: number;
  /** What it saves for next: ships and buildings take turns. */
  saving: 'ship' | 'place';
}

/** A mind as it is saved, and back. Times move on by as long as the server was down. */
const asSaved = ({ venture, restUntil, warUntil, shunned, swept, wish, saving }: Mind) => ({ venture: venture && { ...venture, was: undefined }, restUntil, warUntil, shunned: [...shunned], swept: [...swept], wish, saving });
function fromSaved(saved: unknown, down: number, due: number): Mind | null {
  const mind = saved as ReturnType<typeof asSaved> | null;
  if (typeof mind?.restUntil !== 'number' || typeof mind.warUntil !== 'number' || !Array.isArray(mind.shunned) || !Array.isArray(mind.swept)) return null;
  const later = (times: readonly (readonly [string, number])[]) => new Map(times.map(([system, until]) => [system, until + down]));
  return { due, venture: mind.venture && { ...mind.venture, until: mind.venture.until + down }, restUntil: mind.restUntil + down, warUntil: mind.warUntil + down, shunned: later(mind.shunned), swept: later(mind.swept), wish: mind.wish, saving: mind.saving };
}

export class Bots {
  private readonly world: World;
  private readonly seed: number;
  private readonly systems: Map<string, StarSystem>;
  private readonly random: () => number;
  private readonly minds = new Map<string, Mind>();
  /** Each of them as it was last saved. */
  private readonly kept = new Map<string, string>();

  constructor(world: World, map: Pick<GalaxyData, 'seed' | 'systems'>, random: () => number = Math.random) {
    this.world = world;
    this.seed = map.seed;
    this.systems = new Map(map.systems.map((system) => [system.id, system]));
    this.random = random;
  }

  /** Has whoever is due look round. No more than one does at once, so that the game never waits long for them. */
  tick(now: number): void {
    const bots = this.world.bots();
    for (const id of this.minds.keys()) if (!bots.some((bot) => bot.id === id)) this.minds.delete(id);
    for (const { id, kind, character, awake } of bots) {
      if (!awake) continue;
      let mind = this.minds.get(id);
      if (!mind) this.minds.set(id, (mind = fromSaved(this.world.mindOf(id), this.world.downFor, now + this.random() * THINK_MS) ?? { due: now + this.random() * THINK_MS, venture: null, restUntil: now, warUntil: now + this.random() * WAR_GAP_MS, shunned: new Map(), swept: new Map(), wish: 0, saving: 'place' }));
      if (now < mind.due) continue;
      mind.due = now + THINK_MS * (0.8 + this.random() * 0.4);
      this.think(id, character ? { ...TEMPERS[kind], ...OWN[character] } : TEMPERS[kind], kind, mind, character);
      const state = asSaved(mind);
      const text = JSON.stringify(state);
      if (this.kept.get(id) !== text) {
        this.kept.set(id, text);
        this.world.keepMind(id, state);
      }
      return;
    }
  }

  private think(id: string, temper: Temper, kind: BotKind, mind: Mind, character: CharacterId | null): void {
    const { world } = this;
    const { troubles, ruin, capital } = world.sight(id).me;
    if (ruin) world.restart(id);
    if (troubles.patrol && !troubles.patrol.fighting && !world.answerPatrol(id, 'pay').ok) world.answerPatrol(id, 'back');
    const sight = world.sight(id);
    if (sight.held.length > 0 && capital === null) {
      const [best] = [...sight.held].sort((a, b) => sight.at(a).tier - sight.at(b).tier);
      world.setCapital(id, best!);
    }
    // They accept what they are offered, unless they live by taking.
    if (!character && kind !== 'conqueror') for (const pilot of sight.pilots) if (pilot.asks) world.ally(id, pilot.id);
    // Those who are somebody look at who is asking.
    if (character) {
      for (const { id: other, asks, ally, bot, regard } of sight.pilots) {
        if (asks && accepts(kind, regard)) world.ally(id, other);
        else if (asks && regard <= WARY_FROM) world.unally(id, other);
        // People are asked in a letter.
        else if (!ally && bot && wouldOffer(regard)) world.ally(id, other);
      }
    }
    this.command(id, sight, temper, kind, mind, character);
    this.spend(id, world.sight(id), temper, mind);
  }

  // The squadron.

  private command(id: string, sight: Sight, temper: Temper, kind: BotKind, mind: Mind, character: CharacterId | null): void {
    const { world } = this;
    const { now, pace } = sight;
    for (const [system, until] of mind.shunned) if (until <= now) mind.shunned.delete(system);
    for (const [system, until] of mind.swept) if (until <= now) mind.swept.delete(system);
    const home = sight.me.capital;
    const docked = new Map<string, Ship[]>();
    for (const { ship } of sight.ships) if (!ship.journey) docked.set(ship.at, [...(docked.get(ship.at) ?? []), ship]);

    this.search(id, sight, mind);
    for (const [system, ships] of docked) this.deal(id, sight, temper, mind, system, ships);

    const { venture } = mind;
    if (venture) {
      const rests = () => {
        if (venture.score && venture.whose !== undefined && venture.kind === 'war') world.settledWith(id, venture.whose);
        mind.venture = null;
        mind.restUntil = now + paced(temper.restMs, pace) * (0.7 + this.random() * 0.6);
      };
      const away = sight.ships.some(({ ship, camp }) => camp !== null || (ship.journey ? ship.journey.stops.some((stop) => stop.id === venture.to) : ship.at === venture.to));
      const foe = venture.kind === 'war' ? sight.pilots.find((pilot) => pilot.id === venture.whose) : undefined;
      // Nobody is attacked while they are not there to see it.
      const over = (venture.kind === 'war' && !(foe && foe.here && !foe.ally && sight.at(venture.to).holder === foe.id))
        || (venture.kind === 'aid' && !sight.calls.some(({ system }) => system === venture.to))
        || (venture.kind === 'relic' && sight.at(venture.to).holder !== null);
      if (over || !away || now >= venture.until || ((venture.kind === 'take' || venture.kind === 'meet') && sight.held.includes(venture.to))) rests();
      else return;
    }
    if (!home) return;
    if (character && CHARACTERS[character].relics) this.carry(id, sight, docked, home);
    // Nothing can be built on a world nobody has scanned, so whoever is at a system of theirs sees to that before they go.
    const unseen = (system: string) => sight.held.includes(system) && !sight.at(system).enemies && unscanned(systemDetail(this.seed, this.systems.get(system)!), sight.at(system).scanned).length > 0;
    const site = sight.scanning ?? [...docked].find(([system, ships]) => unseen(system) && ships.some(({ fit }) => fit === 'cutter'))?.[0];
    if (site !== undefined && docked.has(site)) {
      if (sight.scanning === null) world.survey(id, site);
      return;
    }
    // Whoever is out with nothing to do there comes home.
    for (const [system, ships] of docked) {
      if (system === home || (sight.held.includes(system) && sight.at(system).enemies)) continue;
      world.move(id, ships.filter((ship) => world.sight(id).ships.some((other) => other.ship.id === ship.id)).map((ship) => ship.id), home);
    }

    const base = sight.ships.filter(({ ship }) => !ship.journey && ship.at === home);
    // One stays behind once there are enough to leave one.
    const squadron = [...base].sort((a, b) => b.share - a.share).slice(0, base.length > 6 ? base.length - 1 : base.length).map(({ ship }) => ship);
    if (squadron.length === 0 || sight.at(home).enemies || sight.at(home).raided) return;
    const send = (venture: Venture, ships = squadron): boolean => {
      if (!world.move(id, ships.map((ship) => ship.id), venture.to).ok) return false;
      mind.venture = venture;
      return true;
    };
    const good = (system: string, careful = temper.careful, ships = squadron) => {
      const { wins, left } = world.sizeUp(id, system, ships);
      return wins && left >= Math.max(1, Math.floor(ships.length * careful));
    };

    // Something of theirs is in trouble.
    const trouble = sight.held.find((system) => system !== home && (sight.at(system).enemies || sight.at(system).raided));
    if (trouble && good(trouble, 0.3) && send({ to: trouble, kind: 'help', until: now + paced(180_000, pace) })) return;
    if (sight.calls.length > 0) {
      const near = this.around(sight, ERRAND_STEPS);
      // What is theirs comes first. Of their friends' troubles, Vesper always goes to the Tide's; the others do if it is not coming for them too.
      const ours = sight.calls.filter(({ whose }) => whose === id);
      const [call] = [...ours, ...sight.calls.filter(({ whose, tide }) => whose !== id && (tide === null || character === 'vesper' || ours.length === 0)).sort((a, b) => Number(b.tide !== null) - Number(a.tide !== null) || near.get(a.system)! - near.get(b.system)!)]
        .filter(({ system, tide }) => near.has(system) && !mind.shunned.has(system) && (tide === null ? good(system, 0.3) : tide > now));
      if (call?.system === home) return;
      if (call && squadron.length >= 2 && send({ to: call.system, kind: 'aid', until: (call.tide ?? now) + paced(600_000, pace) })) return;
    }
    // A Cutter goes to look over worlds of theirs that nobody has scanned yet.
    const [guide] = squadron.filter(({ fit }) => fit === 'cutter');
    const next = sight.held.find((system) => system !== home && unseen(system));
    if (guide && next && !sight.ships.some(({ ship }) => ship.journey?.stops.at(-1)!.id === next) && world.move(id, [guide.id], next).ok) return;
    // Friends are asked to join, once nothing keeps them from it.
    if (sight.held.length < temper.enough) {
      const [friend] = [...this.around(sight, 3, (system) => sight.at(system).stance === 'ally' || sight.at(system).holder === id).keys()].map(sight.at)
        .filter((place) => place.holder === null && place.stance === 'ally' && place.raiders === 0 && !place.den && !place.enemies && !mind.shunned.has(place.system))
        .sort((a, b) => a.asks - b.asks);
      mind.wish = friend ? Math.min(friend.asks, 400) : 0;
      if (friend && sight.credits >= friend.asks && send({ to: friend.system, kind: 'meet', until: now + paced(180_000, pace) }, squadron.slice(0, 1))) return;
    }
    // Ships that have been in a fight mend before they go to another.
    if (now < mind.restUntil || base.some(({ share }) => share < 0.85)) return;

    const war = (target: { system: string; whose: string } | null, score = false): boolean => {
      if (!target || !send({ to: target.system, kind: 'war', until: now + paced(WAR_MS, pace), whose: target.whose, ...(score && { score }) })) return false;
      mind.warUntil = now + paced(WAR_GAP_MS, pace) * (0.7 + this.random() * 0.6);
      if (!sight.pilots.find((pilot) => pilot.id === target.whose)!.bot) world.goesTo(id, target.whose, target.system);
      return true;
    };
    if (sight.grudge && squadron.length >= 3 && this.random() < 0.3) {
      const { pilot, act } = sight.grudge;
      const foe = sight.pilots.find((other) => other.id === pilot);
      if (act === 'raiders' && foe?.here && this.bribe(id, sight, mind, squadron, home, pilot)) return;
      const prize = act === 'take' ? sight.relics.find(({ at, carrier }) => carrier === null && foe?.systems.includes(at) && at !== foe.capital)?.at : undefined;
      if (act !== 'raiders' && (act !== 'take' || prize !== undefined) && war(this.prey(sight, mind, good, { pilot, at: prize }), true)) return;
    }
    if (kind === 'conqueror' && now >= mind.warUntil && squadron.length >= 3 && war(this.prey(sight, mind, good))) return;
    if (character === 'marrow' && sight.credits > BRIBES_FROM && this.random() < BRIBES && this.bribe(id, sight, mind, squadron, home)) return;
    if (character && sight.hunting && sight.held.length >= RELIC_HUNT_SYSTEMS && sight.ships.length >= RELIC_HUNT_SHIPS && !this.hasRelic(sight)) {
      const near = this.around(sight, ERRAND_STEPS);
      const [relic] = sight.relics.filter(({ at, carrier }) => carrier === null && near.has(at) && !mind.shunned.has(at) && sight.at(at).holder === null && !sight.at(at).barred && !sight.at(at).enemies)
        .sort((a, b) => near.get(a.at)! - near.get(b.at)!);
      if (relic && good(relic.at, 0.3) && send({ to: relic.at, kind: 'relic', until: now + paced(900_000, pace) })) return world.relicNews(id, 'setout', relic.power, relic.at);
    }
    if (temper.signals > 0 && squadron.length >= 3 && this.random() < temper.signals) {
      const near = this.around(sight, 4);
      const [signal] = sight.signals.filter(({ base, until, sites }) => near.has(base) && sites.length > 0 && until - now > 60_000).sort((a, b) => near.get(a.base)! - near.get(b.base)!);
      if (signal && world.expedition(id, squadron.map((ship) => ship.id), signal.id).ok) {
        mind.venture = { to: signal.base, kind: 'search', until: Math.min(signal.until, now + paced(180_000, pace)) + SEARCH_MS };
        return;
      }
    }
    if (sight.held.length < temper.enough) {
      const target = this.wanted(sight, temper, mind, good);
      if (target && send({ to: target, kind: 'take', until: now + paced(420_000, pace) })) return;
    }
    // There is a living to be made out in the outskirts nearby, as for anyone.
    const near = this.around(sight, 2);
    const [ground] = [...near.keys()].filter((system) => !mind.swept.has(system)).map(sight.at)
      .filter((place) => place.holder === null && !place.barred && !place.enemies && place.stance !== 'enemy' && place.stance !== null && place.wardens > 0 && place.raiders <= squadron.length + 1)
      .sort((a, b) => near.get(a.system)! - near.get(b.system)!);
    if (ground && send({ to: ground.system, kind: 'forage', until: now + paced(300_000, pace) + ROUND_MS })) mind.swept.set(ground.system, now + SWEPT_MS);
  }

  private hasRelic({ relics, ships, held }: Sight): boolean {
    return relics.some(({ at, carrier }) => (carrier === null ? held.includes(at) : ships.some(({ ship }) => ship.id === carrier)));
  }

  /** Whoever goes after relics takes one from wherever it rests to their capital. */
  private carry(id: string, sight: Sight, docked: ReadonlyMap<string, Ship[]>, home: string): void {
    const { world } = this;
    const carried = sight.relics.find(({ carrier }) => carrier !== null && docked.get(home)?.some((ship) => ship.id === carrier));
    if (carried && world.moveRelic(id, carried.carrier!, 'unload').ok) return world.relicNews(id, 'won', carried.power, home);
    if (sight.relics.some(({ at, carrier }) => carrier === null && at === home)) return;
    for (const { at, carrier } of sight.relics) {
      const ships = docked.get(at);
      if (carrier !== null || !ships || !sight.held.includes(at) || sight.at(at).enemies) continue;
      const share = (ship: Ship) => sight.ships.find((other) => other.ship.id === ship.id)!.share;
      world.moveRelic(id, [...ships].sort((a, b) => share(b) - share(a))[0]!.id, 'load');
    }
  }

  /** Sends a ship or two to a den nearby with money for its raiders, for them to leave them alone and, if there is somebody, to go for them instead. */
  private bribe(id: string, sight: Sight, mind: Mind, squadron: readonly Ship[], home: string, whose?: string): boolean {
    const near = this.around(sight, whose === undefined ? 3 : ERRAND_STEPS);
    const [den] = this.world.densAgainst(whose ?? id).filter((system) => system !== home && near.has(system) && !mind.shunned.has(system) && sight.at(system).stance !== 'enemy' && !sight.at(system).enemies && (whose !== undefined || !sight.at(system).paid))
      .sort((a, b) => near.get(a)! - near.get(b)!);
    if (den === undefined || !this.world.move(id, squadron.slice(0, 2).map((ship) => ship.id), den).ok) return false;
    mind.venture = { to: den, kind: 'bribe', until: sight.now + paced(600_000, sight.pace), ...(whose !== undefined && { whose }) };
    return true;
  }

  /** How many steps every system within so many of what they hold is from it. */
  private around({ held, next }: Sight, steps: number, through: (system: string) => boolean = () => true): Map<string, number> {
    const found = new Map(held.map((system) => [system, 0]));
    const queue = [...held];
    for (const system of queue) {
      const step = found.get(system)! + 1;
      if (step > steps) break;
      if (step > 1 && !through(system)) continue;
      for (const other of next(system)) if (!found.has(other)) (found.set(other, step), queue.push(other));
    }
    return found;
  }

  /** The free system they would most like to have, of those they could take. */
  private wanted(sight: Sight, temper: Temper, mind: Mind, good: (system: string) => boolean): string | null {
    // Supply passes through what is theirs and through their friends', and through nothing else.
    const choices = [...this.around(sight, temper.reach, (system) => sight.at(system).stance === 'ally' || sight.at(system).holder === sight.me.id)]
      .filter(([system, steps]) => steps > 0 && !mind.shunned.has(system))
      .map(([system, steps]) => ({ place: sight.at(system), steps }))
      .filter(({ place }) => place.holder === null && !place.barred && !place.enemies && !place.paid && (place.risen || place.stance === null || this.fair(place, temper)))
      .map(({ place, steps }) => ({ place, worth: (6 - place.tier) / (1 + place.wardens + place.raiders * 0.5 + (place.den ? 3 : 0)) / steps * (0.8 + this.random() * 0.4) }))
      .sort((a, b) => b.worth - a.worth);
    // Working out a battle takes a moment, so only the first few are looked into.
    return choices.slice(0, 6).find(({ place }) => good(place.system))?.place.system ?? null;
  }

  /** Whether they would go for a people by force: never their friends, and some only those who are their enemies already. */
  private fair({ stance }: Place, { gentle }: Temper): boolean {
    return stance === 'enemy' || (stance === 'neutral' && !gentle);
  }

  /**
   * Another pilot's system within reach that could be had. Capitals are left
   * alone, and so is anyone small, new or not here, and whoever they think well
   * of. Nobody comes for a person's relic but to settle a score: with a `score`
   * it is with that pilot, and for what is at a system if it says which.
   */
  private prey(sight: Sight, mind: Mind, good: (system: string) => boolean, score?: { pilot: string; at?: string }): { system: string; whose: string } | null {
    const near = this.around(sight, score ? ERRAND_STEPS : 3);
    const prized = new Set(sight.relics.flatMap(({ at, carrier }) => (carrier === null ? [at] : [])));
    const choices = sight.pilots
      .filter(({ id, here, ally, bot, since, systems, regard }) => here && !ally && systems.length >= (bot && !score ? BOT_PREY_FROM : BOT_WAR_FROM) && (bot || sight.now - since >= BOT_WAR_AFTER_MS) && (score ? id === score.pilot : regard < FRIENDLY_FROM))
      .flatMap(({ id, capital, bot, systems, regard }) => systems.filter((system) => system !== capital && near.has(system) && !mind.shunned.has(system) && (score?.at !== undefined ? system === score.at : bot || !prized.has(system)))
        .map((system) => ({ system, whose: id, by: near.get(system)! + this.random() - Number(regard <= WARY_FROM) })))
      .sort((a, b) => a.by - b.by);
    return choices.slice(0, 6).find(({ system }) => good(system)) ?? null;
  }

  /** Sees to ships docked somewhere: they fight, talk, or leave. */
  private deal(id: string, sight: Sight, temper: Temper, mind: Mind, system: string, ships: Ship[]): void {
    const { world } = this;
    const place = sight.at(system);
    const mine = place.holder === id;
    const home = sight.me.capital;
    const { venture } = mind;
    const means = venture?.to === system;
    if (mine && !place.enemies && !place.raided) return;
    if (!mine && !means) return;
    if (venture?.kind === 'forage' && means) return this.forage(id, sight, mind, place, ships);
    if (venture?.kind === 'aid' && means) {
      const threats = sight.threats(system);
      // Whoever is flying there is fought beside, and not decided for.
      if (sight.flown(system)) return void (threats.length > 0 && world.target(id, system, threats[Math.floor(this.random() * threats.length)]!));
      if (place.enemies || sight.calls.some((call) => call.system === system && call.tide === null)) world.autofight(id, system);
      return;
    }
    if (venture?.kind === 'bribe' && means) {
      if (!place.paid) world.payOff(id, system);
      if (venture.whose !== undefined && world.hire(id, system, venture.whose).ok) world.settledWith(id, venture.whose);
      else if (venture.whose !== undefined) mind.shunned.set(system, sight.now + paced(600_000, sight.pace));
      mind.venture = null;
      mind.restUntil = sight.now + paced(temper.restMs, sight.pace);
      if (home) world.move(id, ships.map((ship) => ship.id), home);
      return;
    }
    const { wins, left } = world.sizeUp(id, system, ships);
    const leave = () => {
      mind.shunned.set(system, sight.now + paced(600_000, sight.pace));
      if (means) mind.venture = null;
      if (home && home !== system) world.move(id, ships.map((ship) => ship.id), home);
    };
    if (place.holder === null) {
      if (venture?.kind === 'meet') {
        if (!world.invite(id, system).ok) leave();
        return;
      }
      if (venture?.kind !== 'take' && venture?.kind !== 'relic') return;
      if (place.stance !== null && place.stance !== 'enemy' && !place.risen) {
        // For a relic even the gentlest of them will fight.
        if (!wins || (venture.kind === 'take' && !this.fair(place, temper))) return leave();
        world.attack(id, system);
      }
      if (!wins || left < Math.max(1, Math.floor(ships.length * temper.careful * 0.5))) return leave();
      world.autofight(id, system);
      return;
    }
    const foes = sight.foes(system);
    if (!mine && foes.length === 0 && ships.some((ship) => ship.claim)) return;
    if (!wins && !(mine && system === home)) return leave();
    // Somebody flying their own ships there has to be flown against.
    if (!world.autofight(id, system).ok && foes.length > 0) world.target(id, system, foes[Math.floor(this.random() * foes.length)]!);
  }

  /** Has ships go round the outskirts of a free system, to whatever they come across. */
  private forage(id: string, sight: Sight, mind: Mind, place: Place, ships: Ship[]): void {
    const venture = mind.venture!;
    const all = sight.ships.filter(({ ship }) => ships.some((other) => other.id === ship.id));
    // One that is badly hurt goes home by itself, unless there are too few left without it.
    const failing = all.filter(({ share }) => share < 0.35);
    if (failing.length > 0 && failing.length * 3 <= all.length && sight.me.capital) this.world.move(id, failing.map(({ ship }) => ship.id), sight.me.capital);
    const spots = failing.length * 3 <= all.length ? all.filter((each) => !failing.includes(each)) : all;
    ships = spots.map(({ ship }) => ship);
    const leg = venture.leg ?? 0;
    const hurt = spots.some(({ share }) => share < 0.35);
    // Before it has set out if it knows of one, and otherwise once it has been all the way round, it goes for the den, if it is strong enough: that pays best, and wins the people over.
    const den = place.known.find(({ kind }) => kind === 'den');
    if (!hurt && den && !place.paid && (leg === 0 || leg >= LEGS) && place.raiders <= ships.length && (venture.aim === 'den' || spots.every(({ share }) => share > 0.8))) {
      const { wins, left } = this.world.sizeUp(id, place.system, ships, 'den');
      if (wins && left >= Math.ceil(ships.length * 0.5)) {
        if (venture.aim !== 'den') venture.until = sight.now + ROUND_MS;
        venture.aim = 'den';
        this.world.target(id, place.system, `d${den.id}`, ships.map((ship) => ship.id));
        return;
      }
    }
    if (hurt || leg >= LEGS || place.stance === 'enemy') {
      // A den that has been stirred is worth coming back to before it has filled up again.
      if (venture.aim === 'den' && den) mind.swept.delete(place.system);
      mind.venture = null;
      if (sight.me.capital) this.world.move(id, ships.map((ship) => ship.id), sight.me.capital);
      return;
    }
    const lead = spots[0]!.spot;
    if (!lead) return;
    const far = (at: Point) => Math.hypot(at.x - lead.x, at.y - lead.y);
    const [found] = place.known.filter(({ kind }) => kind === 'derelict').sort((a, b) => far(a) - far(b));
    const angle = (leg / LEGS) * Math.PI * 2;
    const on = { x: Math.cos(angle) * ROUND, y: Math.sin(angle) * ROUND };
    if (!found && far(on) < 30) venture.leg = leg + 1;
    const to = found ?? on;
    const aim = found ? `${found.id}` : `leg ${venture.leg ?? 0}`;
    if (aim === venture.aim && Math.hypot(lead.x - (venture.was?.x ?? Infinity), lead.y - (venture.was?.y ?? Infinity)) > 2) return void (venture.was = lead);
    venture.aim = aim;
    venture.was = lead;
    this.world.steer(id, place.system, to.x, to.y, ships.map((ship) => ship.id));
  }

  /** Has ships at a signal go from one thing there to the next, and home once there is nothing left. */
  private search(id: string, sight: Sight, mind: Mind): void {
    const there = new Map<string, Ship[]>();
    for (const { ship, camp } of sight.ships) if (camp !== null) there.set(camp, [...(there.get(camp) ?? []), ship]);
    for (const [camp, ships] of there) {
      const signal = sight.signals.find((other) => other.id === camp);
      const venture = mind.venture;
      const late = venture?.kind !== 'search' || sight.now >= venture.until;
      const [site] = signal?.sites ?? [];
      if (site && !late) this.world.steer(id, camp, site.x, site.y, ships.map((ship) => ship.id));
      else if (sight.me.capital) {
        this.world.move(id, ships.map((ship) => ship.id), sight.me.capital);
        mind.venture = null;
      }
    }
  }

  // What they build.

  private spend(id: string, sight: Sight, temper: Temper, mind: Mind): void {
    const { world } = this;
    const { me: { capital }, held, credits } = sight;
    if (!capital || !held.includes(capital)) return;
    const flying = sight.ships.length + sight.builds.filter(({ fit }) => fit !== 'rigger').length;
    const riggers = sight.riggers + sight.builds.filter(({ fit }) => fit === 'rigger').length;
    if (riggers < Math.min(rigLimit(held.length), 1 + Math.floor(held.length / 4))) world.build(id, capital, 'rigger');
    // No more ships than it can pay the crews of. One with credits to spare has found nothing it is strong enough to take, so it grows stronger.
    const spare = Math.min(MOST_SPARE, Math.floor(Math.max(0, credits - PLENTY) / 300));
    const wants = temper.fleet + Math.floor(held.length / temper.each) + spare;
    const more = flying < wants && sight.room > 0 && (flying < FREE_SHIPS || sight.income > 0.15) && sight.builds.length === 0;
    if (more && (flying < 2 || mind.saving === 'ship' || credits > PLENTY)) {
      // It waits until it can pay for one.
      if (!world.build(id, capital, this.choose(sight, temper, capital)).ok && !(flying < wants - 2 && world.build(id, capital, 'cutter').ok)) return;
      // The first few come before anything else.
      if (flying >= 5) mind.saving = 'place';
    }

    // Raiders come for whoever has more than one system, and a battery at home is worth more than another mine.
    if (held.length > 1 && sight.at(capital).batteries.length === 0 && !sight.at(capital).raided) return void world.fortify(id, capital);

    // Every system but the capital looks after itself, by what there is least of.
    for (const system of held) {
      if (system === capital || sight.role(system) !== null) continue;
      const roles = rolesAt(this.seed, this.systems.get(system)!).filter((role) => role !== 'watch');
      const role = roles.sort((a, b) => this.plenty(sight, GIVES[a as 'mining']) - this.plenty(sight, GIVES[b as 'mining']))[0] ?? 'watch';
      world.setRole(id, system, role);
      return;
    }
    // One that gives what there is plenty of turns to what there is none of.
    if (this.random() < 0.1) {
      const [least, , most] = [...(['mining', 'farming', 'fuel'] as const)].sort((a, b) => this.plenty(sight, GIVES[a]) - this.plenty(sight, GIVES[b]));
      const could = held.filter((system) => sight.role(system) === most && rolesAt(this.seed, this.systems.get(system)!).includes(least!));
      if (this.plenty(sight, GIVES[least!]) < 100 && this.plenty(sight, GIVES[most!]) > 600 && could[0]) world.setRole(id, could[0], least!);
    }
    // People who were taken by force need something built for them, or they rise.
    const [upset] = held.map(sight.at).filter((place) => place.restless > 0 && !place.risen && !place.dark && !place.enemies).sort((a, b) => b.restless - a.restless);
    if (upset && this.please(id, upset)) return;
    if (credits < mind.wish) return;
    if (this.improve(id, sight, temper, capital)) mind.saving = 'ship';
    // Batteries go where there are fewest.
    if (credits > 300 && this.random() < 0.3) {
      const [weakest] = [capital, ...held].filter((system) => !sight.at(system).enemies && !sight.at(system).dark).sort((a, b) => sight.at(a).batteries.length - sight.at(b).batteries.length);
      if (weakest) sight.at(weakest).batteries.length < MAX_DEFENCE ? world.fortify(id, weakest) : world.repair(id, weakest);
    }
  }

  /** Builds whatever there is room for in a system, the least first. */
  private please(id: string, { system: at, works, scanned }: Place): boolean {
    const system = this.systems.get(at)!;
    for (const role of rolesAt(this.seed, system)) {
      const next = nextForRole(this.seed, system, populationOf(system), works, role, scanned);
      if (next && this.world.raise(id, at, next.body, next.kind).ok) return true;
    }
    return false;
  }

  /** How well off they are for something: what is in store, and what more comes in over ten minutes. */
  private plenty({ stock, output }: Sight, what: Resource): number {
    return stock[what] + output[what] * 600;
  }

  /** The kind of ship they are shortest of, of those the shipyard there can build. */
  private choose(sight: Sight, { mix }: Temper, yard: string): Fit {
    const { works } = sight.at(yard);
    const has = (fit: Fit) => [...sight.ships.map(({ ship }) => ship), ...sight.builds].filter((ship) => ship.fit === fit).length;
    const can = (Object.keys(mix) as Fit[]).filter((fit) => FIT_PART[fit] === null || hasStation(works, FIT_PART[fit]!));
    return can.sort((a, b) => has(a) / mix[a]! - has(b) / mix[b]!)[0] ?? 'cutter';
  }

  /** Takes the next step at the capital: what it is short of first, then a larger city, and what that makes room for. Says whether it could, or had nothing left to do. */
  private improve(id: string, sight: Sight, temper: Temper, capital: string): boolean {
    const { world, seed } = this;
    const system = this.systems.get(capital)!;
    const detail = systemDetail(seed, system);
    const { works, scanned } = sight.at(capital);
    const main = detail.bodies.findIndex((body) => body.main);
    const city = works.find((work) => work.body === main && work.kind === 'city');
    if (!city) return world.raise(id, capital, main, 'city').ok;
    const wishes: { body: number; kind: WorkKind }[] = [];
    const scarce = (['farming', 'mining', 'fuel'] as const).filter((role) => rolesAt(seed, system).includes(role)).sort((a, b) => this.plenty(sight, GIVES[a]) - this.plenty(sight, GIVES[b]));
    const steps = scarce.flatMap((role) => {
      const next = nextForRole(seed, system, populationOf(system), works, role, scanned);
      return next ? [{ next, short: this.plenty(sight, GIVES[role]) < 250 }] : [];
    });
    if (steps[0]?.short) wishes.push(steps[0].next);
    if (city.level < 2) wishes.push(city);
    else if (partsTaken(works) < partRoom(detail, works)) wishes.push({ body: ORBIT, kind: temper.parts.find((kind) => !works.some((work) => work.kind === kind)) ?? temper.parts[0]! });
    else if (city.level < 3) wishes.push(city);
    else if (roomTaken(works, ORBIT) < roomAt(detail, ORBIT, works)) {
      const kind = temper.stations.find((station) => !works.some((work) => work.kind === station));
      if (kind) wishes.push({ body: ORBIT, kind });
    }
    if (steps[0]) wishes.push(steps[0].next);
    for (const { body, kind } of wishes) {
      const done = world.raise(id, capital, body, kind);
      // What it cannot pay for yet it saves for.
      if (done.ok || done.code === 'too-poor') return done.ok;
    }
    return true;
  }
}

const GIVES = { mining: 'ore', farming: 'food', fuel: 'fuel' } as const;
