import { createHash, randomBytes } from 'node:crypto';
import {
  CAPTURE_MS,
  CLAIM_MS,
  CREDIT_CAP,
  INCOME_BY_TIER,
  MAX_DEFENCE,
  MAX_FLEET,
  PLAYER_COLORS,
  RELOCATE_COST,
  STOCKPILE_MS,
  buildRouteGraph,
  cleanName,
  creditsAt,
  fortifyCost,
  paced,
  planJourney,
  redirectJourney,
  shipCost,
  supplyTree,
  travelHoursFrom,
  type Battle,
  type ErrorCode,
  type GalaxyData,
  type Holding,
  type Player,
  type RouteGraph,
  type Ship,
} from '@galaxy/shared';
import type { Account, Store } from './store.ts';

export type Outcome = { ok: true } | { ok: false; code: ErrorCode; message: string };

/** What changed since the last delta. */
export interface Delta {
  players?: Player[];
  ships?: Ship[];
  holdings?: Holding[];
  /** Ids of ships that no longer exist. */
  gone?: string[];
  battles?: Battle[];
}

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');
const newId = (prefix: string) => `${prefix}_${randomBytes(6).toString('hex')}`;
/** Ship ids start with the time they were made, so sorting by id lists a fleet oldest first. */
const newShipId = (t: number) => `s_${Math.floor(t).toString(36).padStart(9, '0')}${randomBytes(4).toString('hex')}`;
const fail = (code: ErrorCode, message: string): Outcome => ({ ok: false, code, message });

/**
 * The game itself: every player, ship, alliance and held system, and the only code
 * allowed to change them. It knows nothing about sockets, so tests can drive
 * it directly. Every public method ends by reporting what it changed.
 */
export class World {
  /** Called with each batch of changes, for sending on to connected players. */
  onDelta: (delta: Delta) => void = () => {};
  /** How much slower than the quick game this one runs; see the shared rules. */
  readonly pace: number;

  private readonly graph: RouteGraph;
  private readonly store: Store;
  private readonly now: () => number;
  private readonly random: () => number;
  private readonly tierOf = new Map<string, number>();
  private readonly accounts = new Map<string, Account>();
  private readonly idByTokenHash = new Map<string, string>();
  private readonly ships = new Map<string, Ship>();
  /** System id to the id of the player who holds it. */
  private readonly holdings = new Map<string, string>();
  /** Defence levels of held systems; systems with none are not listed. */
  private readonly defences = new Map<string, number>();
  /** Systems cut off from their holder's capital, and when their reserves run out. */
  private readonly darkAt = new Map<string, number>();
  /** Cut-off systems whose reserves have run out. They earn nothing. */
  private readonly dark = new Set<string>();
  /** Set when something that supply depends on has changed since it was last worked out. */
  private supplyStale = false;
  /** Travel hours from a system to every other, worked out once per system asked about. */
  private readonly hoursFrom = new Map<string, Float64Array>();
  /** Credits per second each player earns from the systems they hold that are not dark. */
  private readonly income = new Map<string, number>();
  /** Open connections per player; someone with two tabs open counts twice. */
  private readonly connections = new Map<string, number>();
  /** What has changed since the last delta went out. */
  private touched = { players: new Set<string>(), ships: new Set<string>(), holdings: new Set<string>(), gone: [] as string[], battles: [] as Battle[] };

  constructor(galaxy: GalaxyData, store: Store, now: () => number = Date.now, random: () => number = Math.random, pace = 1) {
    this.pace = pace > 0 ? pace : 1;
    this.graph = buildRouteGraph(galaxy);
    this.store = store;
    this.now = now;
    this.random = random;
    for (const system of galaxy.systems) this.tierOf.set(system.id, system.tier);

    const saved = store.load();
    for (const account of saved.accounts) {
      this.accounts.set(account.id, account);
      this.idByTokenHash.set(account.tokenHash, account.id);
    }
    // An alliance counts only if both sides have it; an offer only if they are not yet allied.
    const mutual = new Map(saved.accounts.map((a) => [a.id, a.allies.filter((id) => id !== a.id && this.accounts.get(id)?.allies.includes(a.id))]));
    for (const account of this.accounts.values()) {
      account.allies = mutual.get(account.id)!;
      account.offers = account.offers.filter((id) => id !== account.id && this.accounts.has(id) && !account.allies.includes(id));
    }
    for (const { system, owner, defence, darkAt } of saved.holdings) {
      const account = this.accounts.get(owner);
      if (!this.tierOf.has(system) || !account) continue;
      this.holdings.set(system, owner);
      if (defence > 0) this.defences.set(system, Math.min(MAX_DEFENCE, Math.floor(defence)));
      if (darkAt === null) continue;
      this.darkAt.set(system, darkAt);
      // Going dark counts the holder's credits up to that moment, so if they
      // were counted at or after it, it has already happened.
      if (account.asOf >= darkAt) this.dark.add(system);
    }
    for (const account of this.accounts.values()) {
      // Saves from before capitals existed: the most prominent system held becomes the capital.
      if (account.capital === null || this.holdings.get(account.capital) !== account.id) {
        const held = [...this.holdings].filter(([, holder]) => holder === account.id).map(([system]) => system);
        const capital = held.sort((a, b) => this.tierOf.get(a)! - this.tierOf.get(b)! || a.localeCompare(b))[0] ?? null;
        if (capital !== account.capital) {
          account.capital = capital;
          this.store.saveAccount(account);
        }
      }
      this.income.set(account.id, this.earningsOf(account.id));
    }
    for (const ship of saved.ships) {
      // Skip ships the current map cannot place, such as after the map data changed.
      const placed = this.tierOf.has(ship.at) && (ship.journey?.stops.every((s) => this.tierOf.has(s.id)) ?? true);
      if (placed && this.accounts.has(ship.owner)) this.ships.set(ship.id, { ...ship, claim: ship.claim ?? null });
    }

    const t = now();
    for (const account of this.accounts.values()) {
      if (this.fleetOf(account.id).length === 0) this.launch(account.id, t);
    }
    // Ships saved before claiming existed, or docked by an older version, start claiming now.
    for (const ship of this.ships.values()) {
      if (ship.journey || ship.claim || this.dockedAt(ship.at).some((s) => this.hostile(s.owner, ship.owner))) continue;
      this.beginClaim(ship, t);
      if (ship.claim) this.store.saveShip(ship);
    }
    this.resupply(t);
    this.clearTouched();
  }

  /**
   * A player connects. A known token resumes that player; anything else makes
   * a new one. The token returned is what to present next time.
   */
  join(token: string | undefined, name: string | undefined): { playerId: string; token: string } {
    const now = this.now();
    this.advance(now);
    let account = token ? this.accounts.get(this.idByTokenHash.get(hashToken(token)) ?? '') : undefined;
    let issued = token;
    if (!account || !issued) {
      issued = randomBytes(24).toString('base64url');
      account = {
        id: newId('p'),
        name: cleanName(name) ?? `Pilot ${1000 + Math.floor(this.random() * 9000)}`,
        color: PLAYER_COLORS[this.accounts.size % PLAYER_COLORS.length]!,
        tokenHash: hashToken(issued),
        createdAt: now,
        credits: 0,
        asOf: now,
        allies: [],
        offers: [],
        capital: null,
      };
      this.accounts.set(account.id, account);
      this.idByTokenHash.set(account.tokenHash, account.id);
      this.store.saveAccount(account);
      this.launch(account.id, now);
      this.touched.players.add(account.id);
    }

    const open = (this.connections.get(account.id) ?? 0) + 1;
    this.connections.set(account.id, open);
    if (open === 1) this.touched.players.add(account.id);
    this.finish(now);
    return { playerId: account.id, token: issued };
  }

  /** One of a player's connections closed. */
  leave(playerId: string): void {
    const open = (this.connections.get(playerId) ?? 0) - 1;
    if (!this.accounts.has(playerId) || open < 0) return;
    if (open > 0) {
      this.connections.set(playerId, open);
      return;
    }
    this.connections.delete(playerId);
    this.touched.players.add(playerId);
    this.flush();
  }

  rename(playerId: string, rawName: string): Outcome {
    const account = this.accounts.get(playerId);
    if (!account) return fail('not-joined', 'Join before renaming.');
    const name = cleanName(rawName);
    if (!name) return fail('bad-name', 'Use letters, numbers and spaces for a name.');
    if (name === account.name) return { ok: true };
    account.name = name;
    this.store.saveAccount(account);
    this.touched.players.add(playerId);
    this.flush();
    return { ok: true };
  }

  /** Orders one of a player's ships to a system. A ship already under way finishes its current hop first. */
  move(playerId: string, shipId: string, to: string): Outcome {
    const now = this.now();
    this.advance(now);
    const outcome = ((): Outcome => {
      if (!this.accounts.has(playerId)) return fail('not-joined', 'Join before moving.');
      const ship = this.ships.get(shipId);
      if (!ship || ship.owner !== playerId) return fail('unknown-ship', 'That ship is not yours to command.');
      if (!this.tierOf.has(to)) return fail('unknown-system', 'That system is not on the map.');

      if (!ship.journey) {
        if (ship.at === to) return fail('already-there', 'That ship is already there.');
        ship.journey = planJourney(this.graph, ship.at, to, now, this.blockadesAgainst(playerId), this.pace);
        // Leaving abandons a claim in progress; a fleetmate still docked there starts it afresh.
        if (ship.claim) {
          ship.claim = null;
          const heir = this.dockedAt(ship.at).find((s) => s.owner === playerId);
          if (heir) {
            this.beginClaim(heir, now);
            this.changed(heir);
          }
        }
      } else {
        const stops = ship.journey.stops;
        if (stops[stops.length - 1]!.id === to) return { ok: true };
        const redirected = redirectJourney(this.graph, ship.journey, to, now, this.blockadesAgainst(playerId), this.pace);
        if (!redirected) return fail('unknown-system', 'No route leads there.');
        ship.journey = redirected;
      }
      this.changed(ship);
      return { ok: true };
    })();
    this.finish(now);
    return outcome;
  }

  /** Buys a ship at a system the player holds. */
  build(playerId: string, at: string): Outcome {
    const now = this.now();
    this.advance(now);
    const outcome = ((): Outcome => {
      const account = this.accounts.get(playerId);
      if (!account) return fail('not-joined', 'Join before building.');
      if (this.holdings.get(at) !== playerId) return fail('not-yours', 'You can only build at a system you hold.');
      if (this.dockedAt(at).some((s) => this.hostile(s.owner, playerId))) return fail('contested', 'Enemy ships are docked there.');
      if (this.dark.has(at)) return fail('cut-off', 'That system is cut off from your capital and has gone dark.');
      const fleet = this.fleetOf(playerId).length;
      if (fleet >= MAX_FLEET) return fail('fleet-full', `A fleet can have at most ${MAX_FLEET} ships.`);
      const cost = shipCost(fleet);
      if (!this.pay(account, cost, now)) return fail('too-poor', `Your next ship costs ${cost} credits.`);
      this.changed({ id: newShipId(now), owner: playerId, at, journey: null, claim: null });
      return { ok: true };
    })();
    this.finish(now);
    return outcome;
  }

  /** Buys one defence level for a system the player holds. */
  fortify(playerId: string, at: string): Outcome {
    const now = this.now();
    this.advance(now);
    const outcome = ((): Outcome => {
      const account = this.accounts.get(playerId);
      if (!account) return fail('not-joined', 'Join before fortifying.');
      if (this.holdings.get(at) !== playerId) return fail('not-yours', 'You can only fortify a system you hold.');
      if (this.dockedAt(at).some((s) => this.hostile(s.owner, playerId))) return fail('contested', 'Enemy ships are docked there.');
      if (this.dark.has(at)) return fail('cut-off', 'That system is cut off from your capital and has gone dark.');
      const level = this.defences.get(at) ?? 0;
      if (level >= MAX_DEFENCE) return fail('max-defence', 'Its defences are already at full strength.');
      let owned = 0;
      for (const [system, levels] of this.defences) {
        if (this.holdings.get(system) === playerId) owned += levels;
      }
      const cost = fortifyCost(owned);
      if (!this.pay(account, cost, now)) return fail('too-poor', `The next defence level costs ${cost} credits.`);
      this.setDefence(at, level + 1);
      return { ok: true };
    })();
    this.finish(now);
    return outcome;
  }

  /**
   * Makes a system the player holds their capital. Moving a capital costs
   * credits, and the new one must not have gone dark: a player whose capital
   * is surrounded has until their reserves run out to move it. A player who
   * has lost their capital plants a new one anywhere they hold, for nothing.
   */
  setCapital(playerId: string, at: string): Outcome {
    const now = this.now();
    this.advance(now);
    const outcome = ((): Outcome => {
      const account = this.accounts.get(playerId);
      if (!account) return fail('not-joined', 'Join before choosing a capital.');
      if (this.holdings.get(at) !== playerId) return fail('not-yours', 'Your capital must be a system you hold.');
      if (account.capital === at) return { ok: true };
      if (this.dockedAt(at).some((s) => this.hostile(s.owner, playerId))) return fail('contested', 'Enemy ships are docked there.');
      if (account.capital !== null) {
        if (this.dark.has(at)) return fail('cut-off', 'That system has gone dark. Link it to your capital first.');
        if (!this.pay(account, RELOCATE_COST, now)) return fail('too-poor', `Moving your capital costs ${RELOCATE_COST} credits.`);
      }
      account.capital = at;
      this.store.saveAccount(account);
      this.touched.players.add(playerId);
      this.supplyStale = true;
      return { ok: true };
    })();
    this.finish(now);
    return outcome;
  }

  /** Offers another player an alliance, or accepts the one they offered. */
  ally(playerId: string, otherId: string): Outcome {
    const now = this.now();
    this.advance(now);
    const outcome = ((): Outcome => {
      const me = this.accounts.get(playerId);
      const other = this.accounts.get(otherId);
      if (!me) return fail('not-joined', 'Join before making alliances.');
      if (!other || other === me) return fail('unknown-player', 'There is no such pilot to ally with.');
      if (me.allies.includes(otherId) || me.offers.includes(otherId)) return { ok: true };
      if (!other.offers.includes(playerId)) {
        me.offers.push(otherId);
      } else {
        other.offers = other.offers.filter((id) => id !== playerId);
        me.allies.push(otherId);
        other.allies.push(playerId);
        this.supplyStale = true;
        // Allies do not take each other's systems: claims under way on them stop.
        for (const ship of this.ships.values()) {
          const holder = this.holdings.get(ship.at);
          if (ship.claim && holder && [me.id, other.id].includes(ship.owner) && !this.hostile(ship.owner, holder)) {
            ship.claim = null;
            this.changed(ship);
          }
        }
      }
      for (const account of [me, other]) {
        this.store.saveAccount(account);
        this.touched.players.add(account.id);
      }
      return { ok: true };
    })();
    this.finish(now);
    return outcome;
  }

  /**
   * Withdraws an offer to a player, turns theirs down, or ends an alliance with
   * them. When an alliance ends, ships of the two sides that are docked
   * together, or at each other's systems, are treated as having just arrived:
   * defences fire on them and they fight.
   */
  unally(playerId: string, otherId: string): Outcome {
    const now = this.now();
    this.advance(now);
    const outcome = ((): Outcome => {
      const me = this.accounts.get(playerId);
      const other = this.accounts.get(otherId);
      if (!me) return fail('not-joined', 'Join before ending alliances.');
      if (!other || other === me) return fail('unknown-player', 'There is no such pilot.');
      const wereAllies = me.allies.includes(otherId);
      if (!wereAllies && !me.offers.includes(otherId) && !other.offers.includes(playerId)) return { ok: true };
      me.offers = me.offers.filter((id) => id !== otherId);
      other.offers = other.offers.filter((id) => id !== playerId);
      me.allies = me.allies.filter((id) => id !== otherId);
      other.allies = other.allies.filter((id) => id !== playerId);
      for (const account of [me, other]) {
        this.store.saveAccount(account);
        this.touched.players.add(account.id);
      }
      if (!wereAllies) return { ok: true };
      this.supplyStale = true;

      // Ships sitting at the other side's systems face them first, then ships
      // docked together elsewhere; within each, the side that ended it moves first.
      const visiting = (ship: Ship) => this.holdings.get(ship.at) === (ship.owner === playerId ? otherId : playerId);
      const docked = [...this.fleetOf(playerId), ...this.fleetOf(otherId)]
        .filter((ship) => !ship.journey)
        .sort((x, y) => Number(visiting(y)) - Number(visiting(x)) || Number(y.owner === playerId) - Number(x.owner === playerId) || x.id.localeCompare(y.id));
      for (const ship of docked) {
        if (!this.ships.has(ship.id)) continue;
        const theirs = ship.owner === playerId ? otherId : playerId;
        const exposed = visiting(ship) || this.dockedAt(ship.at).some((s) => s.owner === theirs);
        if (!exposed || !this.engage(ship, ship.at, now, false)) continue;
        if (!ship.claim) {
          this.beginClaim(ship, now);
          if (ship.claim) this.changed(ship);
        }
      }
      return { ok: true };
    })();
    this.finish(now);
    return outcome;
  }

  /** Brings the game up to the present: arrivals, battles and finished claims. Call it regularly. */
  tick(): void {
    const now = this.now();
    this.advance(now);
    this.finish(now);
  }

  /** The whole game state, for a player who has just joined. */
  snapshot(): { players: Player[]; ships: Ship[]; holdings: Holding[] } {
    return {
      players: [...this.accounts.values()].map((account) => this.player(account)),
      ships: [...this.ships.values()],
      holdings: [...this.holdings.keys()].map((system) => this.holding(system)),
    };
  }

  /**
   * Plays out everything due by `now`, oldest first, so that what happened
   * does not depend on how often this is called.
   */
  private advance(now: number): void {
    for (;;) {
      let due: Ship | null = null;
      let dueAt = Infinity;
      for (const ship of this.ships.values()) {
        const at = ship.journey ? ship.journey.stops[(ship.journey.passed ?? 0) + 1]!.at : ship.claim ? ship.claim.doneAt : Infinity;
        if (at <= now && at < dueAt) {
          due = ship;
          dueAt = at;
        }
      }
      // Reserves running out. On a tie this goes first, so that a system's
      // holder is never counted as paid past the moment it went dark.
      let fading: string | null = null;
      for (const [system, at] of this.darkAt) {
        if (at <= now && at <= dueAt && !this.dark.has(system)) {
          fading = system;
          dueAt = at;
        }
      }
      if (fading) {
        this.dark.add(fading);
        this.reprice(this.holdings.get(fading)!, dueAt);
        continue;
      }
      if (!due) return;
      if (!due.journey) this.completeClaim(due, dueAt);
      else if ((due.journey.passed ?? 0) + 2 < due.journey.stops.length) this.pass(due, dueAt);
      else this.arrive(due, dueAt);
      if (this.supplyStale) this.resupply(dueAt);
    }
  }

  /**
   * Works out afresh which systems each player's capital supplies. A system
   * newly cut off starts running down its reserves; one reconnected is
   * supplied again at once, with its reserves full.
   */
  private resupply(t: number): void {
    this.supplyStale = false;
    const blockers = new Map<string, string[]>();
    for (const ship of this.ships.values()) {
      if (ship.journey) continue;
      const docked = blockers.get(ship.at);
      if (docked) docked.push(ship.owner);
      else blockers.set(ship.at, [ship.owner]);
    }
    const held = new Map<string, string[]>();
    for (const [system, holder] of this.holdings) {
      const systems = held.get(holder);
      if (systems) systems.push(system);
      else held.set(holder, [system]);
    }
    for (const [owner, systems] of held) {
      const account = this.accounts.get(owner)!;
      const tree = supplyTree(
        this.graph,
        account.capital !== null && this.holdings.get(account.capital) === owner ? account.capital : null,
        (system) => {
          const holder = this.holdings.get(system);
          return holder !== undefined && !this.hostile(holder, owner);
        },
        (system) => blockers.get(system)?.some((other) => this.hostile(other, owner)) ?? false,
      );
      let relit = false;
      for (const system of systems) {
        const cut = this.darkAt.has(system);
        if (tree.has(system) === !cut) continue;
        if (cut) {
          this.darkAt.delete(system);
          if (this.dark.delete(system)) relit = true;
        } else {
          this.darkAt.set(system, t + paced(STOCKPILE_MS, this.pace));
        }
        this.store.saveHolding(this.holding(system));
        this.touched.holdings.add(system);
      }
      if (relit) this.reprice(owner, t);
    }
  }

  /** Counts a player's credits up to `t`, then works out their income afresh. Call it after what they earn from has changed. */
  private reprice(owner: string, t: number): void {
    const account = this.accounts.get(owner);
    if (!account) return;
    this.settleCredits(account, t);
    this.income.set(owner, this.earningsOf(owner));
    this.store.saveAccount(account);
    this.touched.players.add(owner);
  }

  /** Credits per second from the systems a player holds that are not dark. */
  private earningsOf(owner: string): number {
    let total = 0;
    for (const [system, holder] of this.holdings) {
      if (holder === owner && !this.dark.has(system)) total += this.yieldOf(system);
    }
    return total;
  }

  /** Ends a public call: brings supply up to date, then sends out what changed. */
  private finish(now: number): void {
    if (this.supplyStale) this.resupply(now);
    this.flush();
  }

  /** A ship flies through a system on its way elsewhere. An enemy ship docked there stops it. */
  private pass(ship: Ship, t: number): void {
    const journey = ship.journey!;
    journey.passed = (journey.passed ?? 0) + 1;
    // Saved so a restart knows which stops are behind it, but not sent: clients go by the clock.
    if (this.engage(ship, journey.stops[journey.passed]!.id, t, true)) this.store.saveShip(ship);
  }

  /** A ship reaches its destination. If nothing destroys it, it docks and starts a claim. */
  private arrive(ship: Ship, t: number): void {
    ship.at = ship.journey!.stops[ship.journey!.stops.length - 1]!.id;
    ship.journey = null;
    if (!this.engage(ship, ship.at, t, false)) return;
    this.beginClaim(ship, t);
    this.changed(ship);
  }

  /**
   * Plays out a ship meeting whatever enemies are at a system. A ship that
   * means to dock is first fired on by the system's defences. Either way it
   * then fights an enemy ship docked there, and both are lost. Returns whether
   * the ship survived.
   */
  private engage(ship: Ship, at: string, t: number, passing: boolean): boolean {
    const holder = this.holdings.get(at);
    const level = this.defences.get(at) ?? 0;
    if (!passing && holder && level > 0 && !this.dark.has(at) && this.hostile(ship.owner, holder)) {
      this.touched.battles.push({ at, attacker: ship.owner, defender: holder, by: 'defences', passing });
      this.setDefence(at, level - 1);
      this.destroy(ship);
      this.relaunch(t, ship.owner);
      return false;
    }
    const enemy = this.dockedAt(at).find((s) => this.hostile(s.owner, ship.owner));
    if (!enemy) return true;
    this.touched.battles.push({ at, attacker: ship.owner, defender: enemy.owner, by: 'ship', passing });
    this.destroy(ship);
    this.destroy(enemy);
    this.relaunch(t, ship.owner, enemy.owner);
    return false;
  }

  /** Nobody is knocked out for good: a player with no ships gets one. */
  private relaunch(t: number, ...owners: string[]): void {
    for (const owner of owners) {
      if (this.fleetOf(owner).length === 0) this.launch(owner, t);
    }
  }

  /** Starts a docked ship claiming the system it is at, unless its owner or an ally holds it or a fleetmate is already at it. */
  private beginClaim(ship: Ship, t: number): void {
    const holder = this.holdings.get(ship.at);
    const friendly = holder !== undefined && !this.hostile(holder, ship.owner);
    const underWay = this.dockedAt(ship.at).some((s) => s !== ship && s.owner === ship.owner && s.claim);
    // A dark system puts up no more resistance than a free one.
    const takes = holder && !this.dark.has(ship.at) ? CAPTURE_MS : CLAIM_MS;
    ship.claim = friendly || underWay ? null : { startedAt: t, doneAt: t + paced(takes, this.pace) };
  }

  private completeClaim(ship: Ship, t: number): void {
    ship.claim = null;
    this.changed(ship);
    const previous = this.holdings.get(ship.at);
    // An ally may have claimed it first; allies do not take from each other.
    if (previous && !this.hostile(previous, ship.owner)) return;
    this.holdings.set(ship.at, ship.owner);
    // Whether it is supplied is worked out afresh for its new holder.
    this.darkAt.delete(ship.at);
    this.dark.delete(ship.at);
    this.supplyStale = true;
    const loser = previous ? this.accounts.get(previous) : undefined;
    if (loser?.capital === ship.at) loser.capital = null;
    // A player's first system, or their first after losing their capital, becomes their capital.
    const winner = this.accounts.get(ship.owner)!;
    if (winner.capital === null) winner.capital = ship.at;
    if (previous) this.reprice(previous, t);
    this.reprice(ship.owner, t);
    // Defences do not change sides: a captured system starts with none.
    this.setDefence(ship.at, 0);
    // Allies docked alongside were claiming it too; they stop.
    for (const other of this.dockedAt(ship.at)) {
      if (!other.claim) continue;
      other.claim = null;
      this.changed(other);
    }
  }

  /** Sets a held system's defence level, saves it and queues it for the next delta. */
  private setDefence(system: string, level: number): void {
    if (level > 0) this.defences.set(system, level);
    else this.defences.delete(system);
    this.store.saveHolding(this.holding(system));
    this.touched.holdings.add(system);
  }

  private holding(system: string): Holding {
    return { system, owner: this.holdings.get(system)!, defence: this.defences.get(system) ?? 0, darkAt: this.darkAt.get(system) ?? null };
  }

  /** Two different players who are not allied. */
  private hostile(a: string, b: string): boolean {
    return a !== b && !this.accounts.get(a)?.allies.includes(b);
  }

  /** Systems where a ship hostile to this player is docked. Routes go round them. */
  private blockadesAgainst(playerId: string): Set<string> {
    const systems = new Set<string>();
    for (const ship of this.ships.values()) {
      if (!ship.journey && this.hostile(ship.owner, playerId)) systems.add(ship.at);
    }
    return systems;
  }

  /**
   * Gives a player a ship: at their capital or another system of theirs that
   * is not under attack, or failing that at a free one far from everyone else.
   */
  private launch(owner: string, t: number): void {
    const occupied = new Map<string, string>();
    for (const ship of this.ships.values()) {
      if (!ship.journey) occupied.set(ship.at, ship.owner);
    }
    const pick = (systems: string[]) => systems[Math.floor(this.random() * systems.length)]!;
    const safe = (system: string) => (occupied.get(system) ?? owner) === owner;
    const capital = this.accounts.get(owner)?.capital;
    let candidates = [...this.holdings].filter(([system, holder]) => holder === owner && safe(system)).map(([system]) => system);
    if (capital && candidates.includes(capital)) candidates = [capital];
    // New players and players with nothing left start at the most prominent
    // kind of free system, at the one furthest from the other players.
    for (let tier = 1; tier <= 4 && candidates.length === 0; tier++) {
      candidates = this.furthestFromOthers(
        owner,
        [...this.tierOf].filter(([system, tr]) => tr === tier && !this.holdings.has(system) && !occupied.has(system)).map(([system]) => system),
      );
    }
    if (candidates.length === 0) candidates = [...this.tierOf.keys()].filter(safe);
    if (candidates.length === 0) candidates = [...this.tierOf.keys()];
    const ship: Ship = { id: newShipId(t), owner, at: pick(candidates), journey: null, claim: null };
    this.ships.set(ship.id, ship);
    this.beginClaim(ship, t);
    this.changed(ship);
  }

  /**
   * Of some systems, the ones whose nearest other player is furthest away in
   * travel time. A player is wherever their capital is, or their ships if
   * they have none. With nobody else about, every system qualifies.
   */
  private furthestFromOthers(owner: string, systems: string[]): string[] {
    const others = new Set<string>();
    for (const account of this.accounts.values()) {
      if (account.id === owner) continue;
      if (account.capital !== null) others.add(account.capital);
      else for (const ship of this.fleetOf(account.id)) others.add(ship.journey ? ship.journey.stops[ship.journey.stops.length - 1]!.id : ship.at);
    }
    if (others.size === 0) return systems;
    const fields = [...others].map((system) => {
      let hours = this.hoursFrom.get(system);
      if (!hours) this.hoursFrom.set(system, (hours = travelHoursFrom(this.graph, system)!));
      return hours;
    });
    let best: string[] = [];
    let bestHours = -1;
    for (const system of systems) {
      const index = this.graph.index.get(system)!;
      const nearest = Math.min(...fields.map((hours) => hours[index]!));
      if (nearest > bestHours) {
        best = [system];
        bestHours = nearest;
      } else if (nearest === bestHours) best.push(system);
    }
    return best;
  }

  private destroy(ship: Ship): void {
    this.supplyStale = true;
    this.ships.delete(ship.id);
    this.store.deleteShip(ship.id);
    this.touched.ships.delete(ship.id);
    this.touched.gone.push(ship.id);
  }

  /** Records a new or altered ship: keeps it, saves it and queues it for the next delta. */
  private changed(ship: Ship): void {
    this.supplyStale = true;
    this.ships.set(ship.id, ship);
    this.store.saveShip(ship);
    this.touched.ships.add(ship.id);
  }

  /** Moves a player's credit count up to time `t`. */
  private settleCredits(account: Account, t: number): void {
    const earned = ((this.income.get(account.id) ?? 0) * Math.max(0, t - account.asOf)) / 1000;
    account.credits = Math.min(CREDIT_CAP, account.credits + earned);
    account.asOf = Math.max(account.asOf, t);
  }

  /** Takes a price from a player's credits if they have it. Changes nothing if they do not. */
  private pay(account: Account, cost: number, t: number): boolean {
    const income = this.income.get(account.id) ?? 0;
    if (creditsAt({ credits: account.credits, income, asOf: account.asOf }, t) < cost) return false;
    this.settleCredits(account, t);
    account.credits -= cost;
    this.store.saveAccount(account);
    this.touched.players.add(account.id);
    return true;
  }

  private yieldOf(system: string): number {
    return (INCOME_BY_TIER[this.tierOf.get(system) ?? 0] ?? 0) / this.pace;
  }

  private fleetOf(owner: string): Ship[] {
    return [...this.ships.values()].filter((s) => s.owner === owner);
  }

  private dockedAt(system: string): Ship[] {
    return [...this.ships.values()].filter((s) => !s.journey && s.at === system);
  }

  private player(account: Account): Player {
    return {
      id: account.id,
      name: account.name,
      color: account.color,
      online: this.connections.has(account.id),
      credits: account.credits,
      income: this.income.get(account.id) ?? 0,
      asOf: account.asOf,
      capital: account.capital,
      allies: [...account.allies],
      offers: [...account.offers],
    };
  }

  private clearTouched(): void {
    this.touched = { players: new Set(), ships: new Set(), holdings: new Set(), gone: [], battles: [] };
  }

  /** Sends out everything changed since the last call, as one delta. */
  private flush(): void {
    const { players, ships, holdings, gone, battles } = this.touched;
    this.clearTouched();
    const delta: Delta = {};
    if (players.size) delta.players = [...players].map((id) => this.player(this.accounts.get(id)!));
    if (ships.size) delta.ships = [...ships].map((id) => this.ships.get(id)!);
    if (holdings.size) delta.holdings = [...holdings].map((system) => this.holding(system));
    if (gone.length) delta.gone = gone;
    if (battles.length) delta.battles = battles;
    if (Object.keys(delta).length > 0) this.onDelta(delta);
  }
}
