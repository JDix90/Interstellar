import {
  type Deal, type Letter, type Regard,
  type Battlefield, type Cover, type Talk, type Voice, type Lore,   AMBUSH_RAIDERS, LETTERS_KEPT, craftOfRaider, levelsUp, packOf, raised, sameYard, isCruel, cityPays, PRESSED_PAY, DRIVEN_HUNGER, chronicleFor, type Plea, type Odds, type Reader, type Hazard, type RisenWorld, type Unrest, type AdminStanding, QUICK_PACE, GREAT_USES, greatInAction, shipsWorth, type GreatWork, reachFrom, trustOf, NO_PIRACY, PIRATE_FLEET, stanceToPirate, type Piracy, type LogEntry, type Snapshot, type Tally, withEntry, type Season, type PastSeason, type Governor, type GovernorStrength, isSignal, signalAt, type Signal, type SignalKind, type Wardens, FORTRESS, isFortress, hasStation, type StationKind, FIT_PART, type Fit, addStock, isLaden, pileAt, type Freighter, type Rigger, type Pile, isPost, type Stock, type Work, type Works, type Scans, cityLevels, fleetLimit, noStock, stockAt, type WardenKind, outskirtsOf, battleReasons, battleWinner, inWords, goodsAt, ANVIL_SHIPS, MAX_FLEET, peopleOf, stanceAt, populationOf, creditsAt, relicKind, relicWielder, type Battle, type Combatant, type Raiders, type Force, type Build, type Population, type ChronicleEntry, type FieldUnit, type FieldView, type Economy, type Goods, type SupplyLine, type People, type Stance, type Holding, type Player, type Relic, type RelicPower, type Rift, type ServerMessage, type Ship, type Tide, type Wild, empireUpkeep, fleetUpkeep, noCosts, sumCosts, tideTime, upkeepAt, type Costs } from '@galaxy/shared';
import { tideNews } from './tide.ts';
import { formatCountdown } from './format.ts';

/** `barred` is when the server will not let this player in as things are: see GameStore.barred. */
export type Link = 'connecting' | 'online' | 'offline' | 'barred';
/**
 * Why this browser is not playing: it has no pilot yet, wants another one, needs an invitation, has one the server
 * does not know, was signed out, or its pilot was removed; the server has had too much from this address; or the
 * galaxy is over.
 */
export type Shut = 'new' | 'switch' | 'invite' | 'lost' | 'signed-out' | 'removed' | 'busy' | 'moved';

/** A battle as told to one of the two who fought it. */
export interface BattleReport {
  title: string;
  where: string;
  /** This player's side first. */
  sides: { name: string; force: Force }[];
  why: string;
}

/** How many undismissed reports are kept. */
const REPORTS_KEPT = 5;

/** How much news is remembered, and how long it stays up by itself. */
const NEWS_KEPT = 6;
/** Messages are never this late, in milliseconds. */
const STOOD_STILL_MS = 4000;
export const NEWS_MS = 14_000;

/**
 * The client's copy of the game. Only messages from the server change it; the
 * map and panels read from it and are told when it changes. It has no network
 * or page code in it, so it can be tested alone.
 */
export class GameStore {
  link: Link = 'connecting';
  /** Why this browser is not playing, and what the server said of it, if anything. */
  shut: Shut | null = null;
  barred = '';
  /** The name this pilot is saved under, or null if only this browser can open them. */
  login: string | null = null;
  admin: AdminStanding = 'no';
  /** This player's id, once the server has said hello back. */
  you: string | null = null;
  readonly players = new Map<string, Player>();
  readonly ships = new Map<string, Ship>();
  /** Ships being built, by the id each will have. */
  readonly builds = new Map<string, Build>();
  /** System id to the id of the player who holds it. */
  readonly holdings = new Map<string, string>();
  /** Defence levels of held systems; systems with none are not listed. */
  readonly defences = new Map<string, number>();
  /** The hull left to each battery of a system, where any is damaged. */
  readonly batteryHulls = new Map<string, number[]>();
  /** Systems cut off from their holder's capital, and the server time their reserves run out. */
  readonly darkAt = new Map<string, number>();
  /** Alliances that are breaking: the break is still spreading across the map. */
  readonly rifts = new Map<string, Rift>();
  /** The latest of the galaxy's history, oldest first. */
  chronicle: ChronicleEntry[] = [];
  /** How leaving this player's ships to fight would go, at the system last asked about. */
  odds: (Odds & { system: string }) | null = null;
  /** Every relic on the map, by its power. */
  readonly relics = new Map<RelicPower, Relic>();
  /** The Tide rising or under way. */
  tide: Tide | null = null;
  /** What is built in each system where anything is or has been. */
  readonly works = new Map<string, Works>();
  /** Every great work on the map, by its system. */
  readonly greats = new Map<string, GreatWork>();
  /** What this player's cutters have found out about each system's worlds. */
  readonly scans = new Map<string, Scans>();
  /** What this player knows of each relic's story. */
  readonly lore = new Map<RelicPower, Lore>();
  /** Parts of those stories they have just learnt, for whoever shows them, who empties it. */
  readonly freshLore: { relic: RelicPower; part: number }[] = [];
  /** Logs this player has just found, until the page has shown them. */
  readonly freshVoices: Voice[] = [];
  /** Every freighter there is, and what waits in each system to be carried off. */
  readonly freighters = new Map<string, Freighter>();
  /** Every Rigger there is. */
  readonly riggers = new Map<string, Rigger>();
  readonly piles = new Map<string, Pile>();
  /** Whether free systems are guarded by wardens, and ships are flown by hand round them. */
  natives = false;
  /** Whether it matters here how far from home a place is. */
  dangers = false;
  /** Wardens left at systems where that is not what the map seeds. */
  readonly wardens = new Map<string, number>();
  /** When the next warden gives up, at systems whose wardens are being starved out. */
  readonly yields = new Map<string, number>();
  /** Signals there are now, and what each is where this player knows. */
  readonly signals = new Map<string, Signal>();
  /** Whether this game has dispatches, and the peoples who ask for help now, by their system. */
  dispatches = false;
  /** Whether what is still being tried out is there, and where an observatory sees the next Tide coming from, for whoever shares its view. */
  prototypes = false;
  foresight: string | null = null;
  readonly pleas = new Map<string, Plea>();
  /** Everyone who runs a system for somebody, waits to, or is held captive. */
  readonly governors = new Map<string, Governor>();
  readonly readings = new Map<string, SignalKind>();
  /** What this player's sensors warn of at signals they know. */
  readonly hazards = new Map<string, Hazard>();
  /** What has been said to this player at signals, and what they can answer. */
  readonly talks = new Map<string, Talk>();
  /** The season everyone is in, or null in a game without a story. */
  season: Season | null = null;
  /** The fragments of the story this player knows that are not public, and one just found, until the page has taken note of it. */
  readonly found = new Set<number>();
  freshFind: number | null = null;
  /** A season that is over, just asked for. */
  past: PastSeason | null = null;
  /** Whether this player can turn pirate, how they stand if they have, and the dens of others they have found. */
  piracy: Piracy = NO_PIRACY;
  /** Raiders at systems where they are not as the map seeds them. */
  private readonly raiders = new Map<string, Raiders>();
  private readonly seededRaiders = new Map<string, Raiders>();
  /** Systems the Tide has taken, while there is still something wild about them. */
  readonly wild = new Map<string, Wild>();
  /** What battles have left in systems, by system. */
  readonly battlefields = new Map<string, Battlefield>();
  /** Systems that are restless or have risen. */
  readonly unrest = new Map<string, Unrest>();
  /** What peoples think of this player, where that is not what the map seeds. */
  readonly trust = new Map<string, number>();
  /** What this player has agreed with the raiders of dens, by system. */
  readonly deals = new Map<string, Deal>();
  /** What each character among the computer's pilots thinks of this player, by pilot. */
  readonly regards = new Map<string, Regard>();
  /** What they have written to this player, by number. */
  readonly letters = new Map<number, Letter>();
  /** The map's seed, which says who lives where. Set once, by whoever loads the map. */
  seed = 0;
  /** What a system lives by. Set once, by whoever loads the map. */
  economyAt: (system: string) => Economy | null = () => null;
  /** Where a system or a signal is on the map. Set once, by whoever loads the map. */
  placeOf: (system: string) => { gx: number; gy: number } | null = () => null;
  /** How many live at a system, and what that means. Set once, by whoever loads the map. */
  populationAt: (system: string) => Population = () => populationOf({ tier: 4 });
  /** Whether a system is one that a warlord held to begin with. Set once, by whoever loads the map. */
  strongholdAt: (system: string) => boolean = () => false;
  /** How far a place is from this player's capital. Set once, by whoever loads the map. */
  offHome: (place: { gx: number; gy: number }) => number = () => 0;
  /** What the wardens of a system fly. Set once, by whoever loads the map. */
  wardenKindAt: (system: string) => WardenKind = () => 'sentry';
  /** The systems this player's capital supplies and what they give, worked out by the map from everything else here. */
  line: SupplyLine = { systems: new Set(), goods: {} };
  /**
   * The space round the system this player is watching, as last sent, with
   * the frame before it so that movement can be smoothed. Times are this
   * device's clock. Changes here do not wake listeners: it is drawn every frame.
   */
  field: { system: string; at: number; shells: FieldView['shells']; units: Map<string, FieldUnit>; prevAt: number; prev: Map<string, FieldUnit>; roused: boolean; truce: boolean; sites: FieldView['sites']; hidden: number; echo: FieldView['echo']; /** What there is to hide in and behind, at a signal. */ places?: readonly Cover[];
    /** When this player lost sight of it, with no ship left there, or null while they see it. What is left to draw is the last look. */
    over: number | null } | null = null;
  /** How much slower than the quick game the server runs; see the shared rules. */
  pace = 1;
  /** Accounts of battles this player's ships settled out of sight, newest last, until they are dismissed. */
  readonly reports: BattleReport[] = [];
  /** The latest battles anywhere, newest last, with the server time each was heard of. The map flashes them. */
  readonly battleLog: { battle: Battle; at: number }[] = [];
  /** News for this player, the oldest first. What was said last is `notice`. */
  news: { id: number; text: string; at: number }[] = [];
  /** This player's own log, the oldest first. What happened while they were away is unread. */
  log: LogEntry[] = [];
  /** What they had when they left, until they have read what has happened since. */
  left: Snapshot | null = null;
  /** What this player had done when this page was opened. */
  beganWith: Tally | null = null;
  /** This player has looked at what happened while they were away. */
  haveRead(): void {
    this.log = this.log.map((entry) => ({ ...entry, unread: false }));
    this.left = null;
  }
  private newsCount = 0;
  get notice(): string | null {
    return this.news.at(-1)?.text ?? null;
  }
  set notice(text: string) {
    // The same again, or the same with more to say, takes the place of what was said, but counts as new.
    const last = this.news.at(-1);
    const kept = last && text.startsWith(last.text) ? this.news.slice(0, -1) : this.news;
    this.news = [...kept, { id: ++this.newsCount, text, at: Date.now() }].slice(-NEWS_KEPT);
  }

  /** Server clock minus this device's clock, in milliseconds. */
  private offset = 0;
  /** What the server's clock stands at while an admin has paused the game, or null while it runs. */
  private stoppedAt: number | null = null;
  private readonly listeners = new Set<() => void>();
  private readonly systemName: (id: string) => string;

  /** `systemName` turns a system id into the name shown in notices. */
  constructor(systemName: (id: string) => string = (id) => id) {
    this.systemName = systemName;
  }

  nameOfSystem(system: string): string {
    return this.systemName(system);
  }

  /** Calls `listener` after every change. Returns a function that stops it. */
  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** The server's clock, which all journey, claim and credit times are measured on. */
  now(): number {
    return this.stoppedAt ?? Date.now() + this.offset;
  }

  /** What time it is for the Tide, whose clock stands still while nobody plays. */
  tideNow(): number {
    return tideTime(this.tide, this.now());
  }

  get paused(): boolean {
    return this.stoppedAt !== null;
  }

  /** The pace this player builds and flies at: the game's, or quicker while they are new to it. */
  get myPace(): number {
    return (this.me?.headStart ?? 0) > this.now() ? QUICK_PACE : this.pace;
  }

  get me(): Player | null {
    return this.you ? this.players.get(this.you) ?? null : null;
  }

  /** This player's ships, in a steady order. */
  get myShips(): Ship[] {
    return this.you ? this.shipsOf(this.you) : [];
  }

  /** This player's credits right now. */
  get myCredits(): number {
    const me = this.me;
    return me ? creditsAt(me, this.now()) : 0;
  }

  /** What this player has of each resource right now. */
  get myStock(): Stock {
    const me = this.me;
    return me ? stockAt(me, this.now()) : noStock();
  }

  /** Who the chronicle is read by, for finding what in it is about them. */
  get reader(): Reader | null {
    const me = this.me;
    return me && { id: me.id, name: me.name, allies: [...this.players.keys()].filter((id) => this.relation(id) === 'ally'), holds: (system) => this.holdings.get(system) === me.id };
  }

  /** What all this player's systems together make each second, wherever it has to be carried from. */
  get myMaking(): Stock {
    let sum = this.me?.output ?? noStock();
    for (const { system, output } of this.piles.values()) if (this.holdings.get(system) === this.you) sum = addStock(sum, output);
    return sum;
  }

  /** What everything this player has uses up each second, which is taken off what they earn and make. */
  get myUpkeep(): Costs {
    if (!this.natives || !this.me || this.me.pirate) return noCosts();
    const held = [...this.holdings].filter(([system, owner]) => owner === this.you && this.supplyOf(system) !== 'dark');
    return sumCosts([empireUpkeep(held.length), fleetUpkeep(shipsWorth(this.myShips)), ...[...this.greats.values()].filter((great) => greatInAction(great) && this.holdings.get(great.system) === this.you && this.supplyOf(great.system) !== 'dark').map(() => GREAT_USES), ...held.map(([system]) => upkeepAt(this.worksAt(system), this.defences.get(system) ?? 0, this.me!.short, this.runs(system, 'taskmaster') ? DRIVEN_HUNGER : 1))]);
  }

  /** What waits in a system to be carried off right now. */
  waitingAt(system: string): Stock {
    const pile = this.piles.get(system);
    return pile ? pileAt(pile, this.now()) : noStock();
  }

  /** What is waiting in all this player's systems, and what their freighters have aboard. */
  get myFreight(): { waiting: Stock; aboard: Stock } {
    let [waiting, aboard] = [noStock(), noStock()];
    for (const system of this.piles.keys()) if (this.holdings.get(system) === this.you) waiting = addStock(waiting, this.waitingAt(system), Infinity);
    for (const freighter of this.freighters.values()) if (freighter.owner === this.you) aboard = addStock(aboard, freighter.cargo, Infinity);
    return { waiting, aboard };
  }

  get myRiggers(): Rigger[] {
    return [...this.riggers.values()].filter((rigger) => rigger.owner === this.you);
  }

  /** Whether something of this player's can be built for want of nothing but a Rigger: they have one with nothing to do. */
  get freeRigger(): boolean {
    return this.freeRiggers > 0;
  }

  /** How many of this player's Riggers have nothing to do. */
  get freeRiggers(): number {
    return this.myRiggers.filter((rigger) => rigger.job === null && !rigger.journey).length;
  }

  /** The Riggers with nothing to do that wait in a system. */
  waitingRiggers(system: string): Rigger[] {
    return [...this.riggers.values()].filter((rigger) => rigger.at === system && rigger.job === null && !rigger.journey);
  }

  /** The Riggers building something in a system, and those on their way to it, the first to arrive first. */
  crewOf(system: string, { body, kind }: Pick<Work, 'body' | 'kind'>): { here: Rigger[]; coming: Rigger[] } {
    const crew = [...this.riggers.values()].filter(({ job }) => job?.system === system && job.body === body && job.kind === kind);
    const due = (rigger: Rigger) => rigger.journey!.stops.at(-1)!.at;
    return { here: crew.filter((rigger) => !rigger.journey), coming: crew.filter((rigger) => rigger.journey).sort((a, b) => due(a) - due(b)) };
  }

  /** The freighter that carries for a system, if one does, or takes materials from there to a great work with `any`. */
  freighterOf(system: string, any = false): Freighter | null {
    const owner = this.holdings.get(system);
    return [...this.freighters.values()].find((freighter) => freighter.home === system && freighter.owner === owner && !freighter.gift && (any || !freighter.to)) ?? null;
  }

  /** The freighters lying at a system, those with something aboard first. */
  freightersAt(system: string): Freighter[] {
    return [...this.freighters.values()].filter((freighter) => !freighter.journey && freighter.at === system).sort((a, b) => Number(isLaden(b)) - Number(isLaden(a)) || a.id.localeCompare(b.id));
  }

  /** The freighters raiders have stopped at a system, or everywhere. */
  raided(system?: string): Freighter[] {
    return [...this.freighters.values()].filter((freighter) => freighter.raid !== null && (system === undefined || freighter.at === system)).sort((a, b) => a.until - b.until);
  }

  /** Whose den a system has in it, as far as this player knows: a pirate's id, or null. */
  lairAt(system: string): string | null {
    if (this.piracy.mine?.den === system) return this.you;
    return this.piracy.known.find((known) => known.system === system)?.owner ?? null;
  }

  /** All letters have been looked at. Nobody is told of the change: whoever shows them does this. */
  lettersRead(): void {
    for (const [id, letter] of this.letters) if (!letter.read) this.letters.set(id, { ...letter, read: true });
  }

  private setDeals(deals: readonly Deal[]): void {
    this.deals.clear();
    for (const deal of deals) this.deals.set(deal.system, deal);
  }

  /** How much longer the raiders of a den, paid to, leave this player alone. */
  quietFor(system: string): number {
    return Math.max(0, (this.deals.get(system)?.until ?? 0) - this.now());
  }

  /** Whether the raiders at a system leave this player alone. They do so for pirates, until fired on or until the pirate means to settle there, and for whoever has paid them. */
  raidersAtPeace(system: string): boolean {
    const { mine } = this.piracy;
    const lair = this.lairAt(system);
    if (!mine && lair === null && this.quietFor(system) > 0) return this.field?.system !== system || this.field.truce;
    if (!mine || lair !== null) return mine !== null && lair === this.you;
    return mine.settling !== system && (this.field?.system !== system || this.field.truce);
  }

  shipsOf(playerId: string): Ship[] {
    return [...this.ships.values()].filter((s) => s.owner === playerId).sort((a, b) => a.id.localeCompare(b.id));
  }

  /** How many systems a player holds. */
  systemsOf(playerId: string): number {
    let count = 0;
    for (const owner of this.holdings.values()) {
      if (owner === playerId) count++;
    }
    return count;
  }

  /** How many of a player's systems are cut off from their capital. */
  cutOffOf(playerId: string): number {
    let count = 0;
    for (const system of this.darkAt.keys()) {
      if (this.holdings.get(system) === playerId) count++;
    }
    return count;
  }

  /** Whether a held system is supplied, cut off and running on reserves, or dark. */
  supplyOf(system: string): 'supplied' | 'cut' | 'dark' {
    const darkAt = this.darkAt.get(system);
    return darkAt === undefined ? 'supplied' : this.now() >= darkAt ? 'dark' : 'cut';
  }

  /** What is built on the worlds of a system. */
  worksAt(system: string): readonly Work[] {
    return this.works.get(system)?.works ?? [];
  }

  /** Whether a system has a station of a kind that works, for whoever holds it. */
  stationAt(system: string, kind: StationKind): boolean {
    return this.natives && this.holdings.has(system) && this.supplyOf(system) !== 'dark' && hasStation(this.worksAt(system), kind);
  }

  /** Whether a held system has what its shipyard needs to build a fit. */
  partFor(system: string, fit: Fit): boolean {
    const part = FIT_PART[fit];
    return part === null || !this.natives || hasStation(this.worksAt(system), part);
  }

  /** Whether ships can be built at a held system by its holder and their allies: a capital always has a shipyard, and anywhere else needs one that works. */
  shipyardAt(system: string): boolean {
    const holder = this.holdings.get(system);
    if (holder === undefined || this.supplyOf(system) === 'dark') return false;
    return !this.natives || this.players.get(holder)?.capital === system || this.stationAt(system, 'shipyard');
  }

  /** Whether this player can order ships at a system: at such a yard of theirs or an ally's, at their den, or from a people who are allies. */
  buildsShipsAt(system: string): boolean {
    if (this.me?.pirate) return this.lairAt(system) === this.you;
    if (this.peopleAt(system)?.stance === 'ally') return true;
    const holder = this.holdings.get(system);
    return holder !== undefined && this.friendly(holder, system) && this.shipyardAt(system);
  }

  /** Whether this player has the use of a station of a kind at a system: their own, or an ally's. */
  hasUse(system: string, kind: StationKind): boolean {
    const holder = this.holdings.get(system);
    return holder !== undefined && this.stationAt(system, kind) && this.friendly(holder, system);
  }

  /** The hull of a system's fortress, as far as it can be seen. */
  fortHull(system: string): number {
    return (this.field?.system === system ? [...this.field.units.values()].find((unit) => isFortress(unit.id))?.hull : undefined) ?? FORTRESS.hull;
  }

  /** Whether a pilot is no enemy at a system. The map knows better, once it has worked out how far a broken alliance has spread. */
  friendly: (playerId: string, system: string) => boolean = (playerId) => playerId === this.you || this.relation(playerId) === 'ally';

  /** The systems one step from another, which the map knows. */
  near: (system: string) => readonly string[] = () => [];

  /** Whoever serves this player and is not held captive. */
  get myGovernors(): Governor[] {
    return [...this.governors.values()].filter(({ owner, captor }) => owner === this.you && captor === null).sort((a, b) => a.id.localeCompare(b.id));
  }

  governorAt(system: string): Governor | null {
    return [...this.governors.values()].find(({ at }) => at === system) ?? null;
  }

  /** Whether a system has the use of a governor's strength. */
  runs(system: string, strength: GovernorStrength): boolean {
    const governor = this.governorAt(system);
    return governor?.strength === strength && governor.startsAt <= this.now() && this.supplyOf(system) !== 'dark';
  }

  /** Who rules a system by fear, if someone does. Its people feel it from the day they get there. */
  rulerAt(system: string): Governor | null {
    const governor = this.governorAt(system);
    return governor && isCruel(governor.strength) && governor.startsAt <= this.now() ? governor : null;
  }

  /** What the cities of a system pay a second at pace 1, given who runs it. */
  cityPaysAt(system: string): number {
    return cityPays(this.worksAt(system)) * (this.runs(system, 'pressganger') ? PRESSED_PAY : 1);
  }

  /** Whether those after something in a system are no raiders, but have come to help its people against whoever holds it. */
  rebelsAt(system: string | null): boolean {
    const raid = this.players.get(this.holdings.get(system ?? '') ?? '')?.raid;
    return raid?.system === system && raid?.rebels === true && raid.here === true;
  }

  /** Whether a system is a watch post that is working. */
  watchPost(system: string): boolean {
    return this.works.get(system)?.role === 'watch' && this.supplyOf(system) !== 'dark';
  }

  /** The systems of this player's that they are warned about: watch posts, where a sensor array is, and those next to one. */
  get watched(): Set<string> {
    const systems = new Set<string>();
    for (const [system, holder] of this.holdings) {
      if (holder !== this.you) continue;
      if (this.watchPost(system)) systems.add(system);
      if (this.stationAt(system, 'sensors')) for (const at of [system, ...this.near(system)]) if (this.holdings.get(at) === this.you) systems.add(at);
    }
    return systems;
  }

  /** How many wardens of its cities defend a system. */
  guardsAt(system: string): number {
    return this.holdings.has(system) ? this.works.get(system)?.guards ?? 0 : 0;
  }

  /** Whether any ship hostile to this player is docked at a system. */
  enemiesAt(system: string): boolean {
    return [...this.ships.values()].some((ship) => !ship.journey && ship.at === system && !this.friendly(ship.owner, system));
  }

  /** Whether one is that no defences keep at the edge: ships, defences and capitals have to wait until it is gone. */
  contested(system: string): boolean {
    return [...this.ships.values()].some((ship) => !ship.journey && ship.at === system && !this.friendly(ship.owner, system) && !this.heldOff(ship.owner, system));
  }

  /** Systems where enemies sit, which journeys go round. */
  get blockades(): Set<string> {
    const systems = new Set<string>();
    for (const ship of this.ships.values()) if (!ship.journey && !this.friendly(ship.owner, ship.at) && !this.heldOff(ship.owner, ship.at)) systems.add(ship.at);
    return systems;
  }

  /** Defence levels a player has across all their systems, which sets the price of their next one. */
  defenceLevelsOf(playerId: string): number {
    let levels = 0;
    for (const [system, level] of this.defences) {
      if (this.holdings.get(system) === playerId) levels += level;
    }
    return levels;
  }

  /** The relic resting at a system, if there is one. */
  relicAt(system: string): Relic | null {
    for (const relic of this.relics.values()) {
      if (relic.carrier === null && relic.at === system) return relic;
    }
    return null;
  }

  /** The relic a ship is carrying, if any. */
  cargoOf(shipId: string): Relic | null {
    for (const relic of this.relics.values()) {
      if (relic.carrier === shipId) return relic;
    }
    return null;
  }

  /** Who wields a relic right now: see relicWielder() in the shared rules. */
  wielderOf(relic: Relic): string | null {
    return relicWielder(relic, (system) => this.holdings.get(system), (system) => this.supplyOf(system) === 'dark');
  }

  /** The relics a player wields. */
  relicsOf(playerId: string): Relic[] {
    return [...this.relics.values()].filter((relic) => this.wielderOf(relic) === playerId);
  }

  /** How many ships this player's fleet counts as, with those being built. */
  get myFleetWorth(): number {
    return shipsWorth([...this.myShips, ...this.myBuilds]);
  }

  /** The most ships a player may have. */
  fleetCapOf(playerId: string): number {
    if (this.players.get(playerId)?.pirate) return PIRATE_FLEET;
    const anvil = this.relics.get('anvil');
    const levels = [...this.works.values()].reduce((sum, { system, works }) => sum + (this.holdings.get(system) === playerId ? cityLevels(works) : 0), 0);
    return (this.natives ? fleetLimit(levels) : MAX_FLEET) + (anvil && this.wielderOf(anvil) === playerId ? ANVIL_SHIPS : 0);
  }

  /** How this player stands with another: allied, an offer waiting either way, or nothing. */
  relation(playerId: string): 'ally' | 'offered' | 'invited' | 'none' {
    const me = this.me;
    if (!me || playerId === me.id) return 'none';
    if (me.allies.includes(playerId)) return 'ally';
    if (me.offers.includes(playerId)) return 'offered';
    return this.players.get(playerId)?.offers.includes(me.id) ? 'invited' : 'none';
  }

  setLink(link: Link): void {
    if (this.link === link) return;
    this.link = link;
    this.changed();
  }

  bar(shut: Shut, why = ''): void {
    this.shut = shut;
    this.barred = why;
    this.link = 'barred';
    this.changed();
  }

  /** Takes in how the season stands. Everyone knows what the Heart is. */
  private enterSeason(season: Season | null): void {
    this.season = season;
    for (const { fragment } of season?.published ?? []) this.found.delete(fragment);
    if (season?.heart) this.readings.set(season.heart.signal, 'heart');
  }

  setNotice(notice: string | null): void {
    if (notice === null) this.news = [];
    else this.notice = notice;
    this.changed();
  }

  apply(message: ServerMessage, receivedAt = Date.now()): void {
    switch (message.type) {
      case 'welcome':
        this.you = message.you;
        this.login = message.login;
        this.admin = message.admin;
        this.offset = message.now - receivedAt;
        this.stoppedAt = message.paused ? message.now : null;
        this.pace = message.pace;
        this.darkAt.clear();
        this.players.clear();
        this.ships.clear();
        this.builds.clear();
        this.holdings.clear();
        this.defences.clear();
        this.batteryHulls.clear();
        this.rifts.clear();
        this.relics.clear();
        this.wardens.clear();
        this.raiders.clear();
        this.seededRaiders.clear();
        for (const raiders of message.raiders) this.raiders.set(raiders.system, raiders);
        this.works.clear();
        for (const works of message.works) this.works.set(works.system, works);
        this.greats.clear();
        for (const great of message.greats) this.greats.set(great.system, great);
        this.riggers.clear();
        for (const rigger of message.riggers) this.riggers.set(rigger.id, rigger);
        this.freighters.clear();
        for (const freighter of message.freighters) this.freighters.set(freighter.id, freighter);
        this.piles.clear();
        for (const pile of message.piles) this.piles.set(pile.system, pile);
        this.scans.clear();
        for (const scans of message.scans) this.scans.set(scans.system, scans);
        this.setDeals(message.deals ?? []);
        this.regards.clear();
        for (const regard of message.regards ?? []) this.regards.set(regard.from, regard);
        this.letters.clear();
        for (const letter of message.letters ?? []) this.letters.set(letter.id, letter);
        this.lore.clear();
        this.freshLore.length = 0;
        this.freshVoices.length = 0;
        for (const lore of message.lore ?? []) this.lore.set(lore.relic, lore);
        this.wild.clear();
        for (const wild of message.wild) this.wild.set(wild.system, wild);
        this.battlefields.clear();
        for (const field of message.battlefields ?? []) this.battlefields.set(field.system, field);
        this.unrest.clear();
        for (const unrest of message.unrest) this.unrest.set(unrest.system, unrest);
        this.trust.clear();
        for (const { system, trust } of message.trust) this.trust.set(system, trust);
        this.field = null;
        this.natives = message.natives;
        this.dangers = message.dangers;
        this.yields.clear();
        this.helpComing.clear();
        for (const wardens of message.wardens) this.guard(wardens);
        this.dispatches = message.dispatches;
        this.prototypes = message.prototypes;
        this.foresight = message.foresight;
        this.pleas.clear();
        for (const plea of message.pleas) this.pleas.set(plea.system, plea);
        this.signals.clear();
        for (const signal of message.signals) this.signals.set(signal.id, signal);
        this.governors.clear();
        for (const governor of message.governors) this.governors.set(governor.id, governor);
        this.readings.clear();
        this.hazards.clear();
        this.talks.clear();
        for (const { id, kind, hazard, talk } of message.readings) {
          this.readings.set(id, kind);
          if (hazard) this.hazards.set(id, hazard);
          if (talk) this.talks.set(id, talk);
        }
        this.found.clear();
        for (const id of message.found) this.found.add(id);
        this.enterSeason(message.season);
        this.piracy = message.piracy;
        this.chronicle = [...message.chronicle];
        this.battleLog.length = 0;
        this.log = [...message.log];
        this.left = message.left;
        this.beganWith ??= message.players.find(({ id }) => id === message.you)?.tally ?? {};
        for (const relic of message.relics) this.relics.set(relic.id, relic);
        this.tide = message.tide;
        for (const rift of message.rifts) this.rifts.set(rift.id, rift);
        for (const player of message.players) this.players.set(player.id, player);
        for (const ship of message.ships) this.ships.set(ship.id, ship);
        for (const build of message.builds) this.builds.set(build.id, build);
        for (const holding of message.holdings) this.hold(holding);
        this.link = 'online';
        this.news = [];
        break;
      case 'delta':
        // Every message is a little late, so the largest gap seen is the closest to the truth.
        // One far behind means that the server's clock has stood still, as it does while its computer is asleep.
        const gap = message.now - receivedAt;
        this.offset = gap < this.offset - STOOD_STILL_MS ? gap : Math.max(this.offset, gap);
        const renownBefore = this.me?.renown ?? 0;
        for (const player of message.players ?? []) {
          this.reportDiplomacy(this.players.get(player.id), player, message);
          this.players.set(player.id, player);
        }
        for (const id of message.healed ?? []) this.rifts.delete(id);
        for (const rift of message.rifts ?? []) {
          this.rifts.set(rift.id, rift);
          const where = this.systemName(rift.origin);
          if (rift.by === this.you) this.notice = `You have broken with ${this.nameOf(rift.with)} at ${where}. The break spreads from there at ship speed.`;
          else if (rift.with === this.you) this.notice = `${this.nameOf(rift.by)} has broken your alliance at ${where}. The break is spreading from there.`;
        }
        for (const build of message.builds ?? []) this.builds.set(build.id, build);
        for (const id of message.unbuilt ?? []) this.builds.delete(id);
        for (const ship of message.ships ?? []) {
          this.reportSiege(this.ships.get(ship.id), ship);
          this.ships.set(ship.id, ship);
        }
        // Before ships that were lost are forgotten: one of them may have been carrying it.
        for (const relic of message.relics ?? []) {
          this.reportRelic(this.relics.get(relic.id), relic);
          this.relics.set(relic.id, relic);
        }
        for (const id of [...(message.gone ?? []), ...(message.hidden ?? [])]) this.ships.delete(id);
        this.reportSupply(message.holdings ?? []);
        const tideBefore = this.tide;
        if (message.tide) this.tide = message.tide;
        const wasMine = new Set([...this.holdings].filter(([, owner]) => owner === this.you).map(([system]) => system));
        const fromTide = tideNews(this, tideBefore, (system) => wasMine.has(system), message.freed ?? [], (this.me?.renown ?? 0) - renownBefore);
        for (const system of message.freed ?? []) {
          this.holdings.delete(system);
          this.defences.delete(system);
          this.batteryHulls.delete(system);
          this.darkAt.delete(system);
        }
        for (const holding of message.holdings ?? []) {
          const relic = this.relicAt(holding.system);
          if (relic && holding.owner === this.you && this.holdings.get(holding.system) !== this.you) {
            const kind = relicKind(relic.id);
            this.notice = `You hold ${this.systemName(holding.system)}, where ${kind.name} rests. While it is supplied: ${kind.effect}`;
          }
          this.hold(holding);
        }
        // News of a cut that has since been mended is no longer news.
        if (this.you && this.cutOffOf(this.you) === 0) this.news = this.news.filter(({ text }) => !text.endsWith('cut off from your capital.'));
        for (const battle of message.battles ?? []) {
          this.battleLog.push({ battle, at: this.now() });
          this.report(battle);
        }
        // Ships that destroy each other at once are one piece of news, or the second would hide the first.
        for (const battle of message.battles ?? []) {
          const both = battle.by === 'guns' && battle.attacker === this.you && message.battles!.some((other) => other.by === 'guns' && other.at === battle.at && other.attacker === battle.defender && other.defender === this.you);
          if (both) this.notice = `Your ship and ${this.nameOf(battle.defender)}'s destroyed each other at ${this.systemName(battle.at)}. ${this.gone}`;
        }
        // What the Tide has done is bigger news than the cuts and losses that came of it.
        if (fromTide) {
          // The end of a Tide does not hide what it did here just before.
          const { outcome } = this;
          const ended = (message.tide?.n ?? 0) > (tideBefore?.n ?? Infinity);
          this.notice = ended && outcome && outcome.text === this.notice && this.now() - outcome.at < 30_000 ? `${outcome.text} ${fromTide}` : fromTide;
          if (/ held against the Tide|The Tide took /.test(fromTide)) this.outcome = { text: this.notice, at: this.now() };
        }
        // Nor do any of them hide how an ally's stand went, said just before.
        if (this.stand !== null) this.notice = fromTide ? `${this.stand} ${fromTide}` : this.stand;
        this.stand = null;
        this.battleLog.splice(0, Math.max(0, this.battleLog.length - 24));
        if (message.chronicle?.length) this.chronicle = chronicleFor([...this.chronicle, ...message.chronicle], this.reader);
        for (const wardens of message.wardens ?? []) this.guard(wardens);
        for (const plea of message.pleas ?? []) this.pleas.set(plea.system, plea);
        for (const system of message.answered ?? []) if (!message.pleas?.some((plea) => plea.system === system)) this.pleas.delete(system);
        for (const signal of message.signals ?? []) this.signals.set(signal.id, signal);
        if (message.season) this.enterSeason(message.season);
        for (const id of message.faded ?? []) {
          this.signals.delete(id);
          this.readings.delete(id);
          this.hazards.delete(id);
          this.talks.delete(id);
        }
        for (const governor of message.governors ?? []) this.governors.set(governor.id, governor);
        for (const id of message.resigned ?? []) this.governors.delete(id);
        for (const raiders of message.raiders ?? []) this.raiders.set(raiders.system, raiders);
        for (const works of message.works ?? []) this.works.set(works.system, works);
        for (const system of message.dismantled ?? []) this.greats.delete(system);
        for (const great of message.greats ?? []) this.greats.set(great.system, great);
        for (const id of message.scrapped ?? []) this.riggers.delete(id);
        for (const rigger of message.riggers ?? []) this.riggers.set(rigger.id, rigger);
        for (const id of message.retired ?? []) this.freighters.delete(id);
        for (const freighter of message.freighters ?? []) this.freighters.set(freighter.id, freighter);
        for (const pile of message.piles ?? []) this.piles.set(pile.system, pile);
        for (const wild of message.wild ?? []) this.wild.set(wild.system, wild);
        for (const system of message.tamed ?? []) this.wild.delete(system);
        for (const field of message.battlefields ?? []) this.battlefields.set(field.system, field);
        for (const unrest of message.unrest ?? []) this.stir(unrest);
        // Last, as the news above may still name them.
        for (const id of message.left ?? []) this.players.delete(id);
        break;
      case 'field': {
        const same = this.field?.system === message.system;
        const units = new Map(message.units.map((unit) => [unit.id, unit]));
        // What the interface shows of a field in words: who is there, what has been found and what state it is in.
        const gist = (units: Iterable<string>, sites: FieldView['sites'], hidden: number) => `${[...units].join()}|${sites.map((site) => site.id + (site.spent ? 'x' : '')).join()}|${hidden}`;
        const wasRoused = this.field?.roused;
        const hadTruce = this.field?.truce;
        const before = this.field && gist(this.field.units.keys(), this.field.sites, this.field.hidden);
        this.field = { system: message.system, at: receivedAt, shells: message.shells, units, prevAt: same ? this.field!.at : receivedAt - 100, prev: same ? this.field!.units : units, roused: message.roused, truce: message.truce, sites: message.sites, hidden: message.hidden, echo: message.echo, places: message.places, over: null };
        if (same && wasRoused === message.roused && hadTruce === message.truce && before === gist(units.keys(), message.sites, message.hidden)) return;
        break;
      }
      case 'unseen':
        if (this.field?.system !== message.system) return;
        {
          // The last look: what was there without this player's ships, no longer doing anything. It fades a moment later.
          const units = new Map([...this.field.units].filter(([id, unit]) => unit.owner !== this.you || isPost(id)).map(([id, unit]) => [id, { ...unit, aim: null, burn: false, mends: null, special: false }]));
          this.field = { ...this.field, at: receivedAt, prevAt: receivedAt - 100, units, prev: units, shells: [], sites: this.field.sites.map((site) => ({ ...site, aim: null, progress: 0 })), roused: false, echo: null, over: receivedAt };
        }
        break;
      case 'piracy':
        this.piracy = { offer: message.offer, mine: message.mine, known: message.known };
        break;
      case 'reading':
        this.readings.set(message.id, message.kind);
        if (message.hazard) this.hazards.set(message.id, message.hazard);
        if (message.talk) this.talks.set(message.id, message.talk);
        else this.talks.delete(message.id);
        break;
      case 'voice':
        this.freshVoices.push({ from: message.from, who: message.who, text: message.text, system: message.system });
        break;
      case 'foresight':
        this.foresight = message.origin;
        break;
      case 'found':
        this.found.add(message.fragment);
        this.freshFind = message.fragment;
        break;
      case 'odds':
        this.odds = message.odds && { ...message.odds, system: message.at };
        break;
      case 'past':
        this.past = message.season;
        break;
      case 'pause':
        this.stoppedAt = message.paused ? message.now : null;
        this.offset = message.now - receivedAt;
        break;
      case 'lore': {
        const { relic, parts, reading } = message;
        const before = this.lore.get(relic)?.parts ?? [];
        this.lore.set(relic, { relic, parts, reading });
        this.freshLore.push(...parts.filter((part) => !before.includes(part)).map((part) => ({ relic, part })));
        break;
      }
      case 'scans':
        this.scans.set(message.system, { system: message.system, bodies: message.bodies, scanning: message.scanning });
        break;
      case 'deals':
        this.setDeals(message.deals);
        break;
      case 'letter':
        this.letters.set(message.letter.id, message.letter);
        while (this.letters.size > LETTERS_KEPT) this.letters.delete(Math.min(...this.letters.keys()));
        break;
      case 'regard':
        this.regards.set(message.regard.from, message.regard);
        break;
      case 'trust':
        this.trust.set(message.system, message.trust);
        break;
      case 'log':
        this.log = withEntry(this.log, message.entry);
        break;
      case 'news':
        this.notice = message.text;
        // The changes that it is about come next.
        if (/^(You helped hold .+ against the Tide|Your ships fought the Tide)/.test(message.text)) this.stand = message.text;
        break;
      case 'login':
        this.login = message.name;
        this.admin = message.admin;
        break;
      case 'error':
        this.notice = message.message;
        break;
    }
    this.changed();
  }

  private hold({ system, owner, defence, hulls, darkAt }: Holding): void {
    this.holdings.set(system, owner);
    if (darkAt === null) this.darkAt.delete(system);
    else this.darkAt.set(system, darkAt);
    if (hulls) this.batteryHulls.set(system, hulls);
    else this.batteryHulls.delete(system);
    if (defence > 0) this.defences.set(system, defence);
    else this.defences.delete(system);
  }

  /** Whether a pilot's ships at a system are held off by its batteries or its cities' wardens: there, but doing it no harm until those are gone. */
  heldOff(owner: string, system: string): boolean {
    const holder = this.holdings.get(system);
    if (!this.natives || holder === undefined || holder === owner) return false;
    if (this.guardsAt(system) === 0 && !this.stationAt(system, 'fortress') && (!this.defences.has(system) || this.supplyOf(system) === 'dark')) return false;
    return !this.players.get(holder)?.allies.includes(owner);
  }

  /** The break under way between this player and another, if there is one. */
  riftWith(playerId: string): Rift | null {
    for (const rift of this.rifts.values()) {
      if ((rift.by === this.you && rift.with === playerId) || (rift.with === this.you && rift.by === playerId)) return rift;
    }
    return null;
  }

  /** The last news of a system of this player's holding or falling, and when it came. */
  private outcome: { text: string; at: number } | null = null;
  /** News of this player's ships helping an ally against the Tide, until the changes that came of it have arrived. */
  private stand: string | null = null;

  /** Tells this player when a relic they had a hand in is taken aboard, set down or lost. Call before lost ships are forgotten. */
  private reportRelic(before: Relic | undefined, after: Relic): void {
    const kind = relicKind(after.id);
    const ownerOf = (shipId: string | null | undefined) => (shipId ? this.ships.get(shipId)?.owner : undefined);
    if (after.carrier !== null) {
      if (ownerOf(after.carrier) === this.you) this.notice = `${kind.name} is aboard your ship. It does nothing until it is set down at a system you hold.`;
      else if (this.holdings.get(after.at) === this.you) this.notice = `${this.nameOf(ownerOf(after.carrier) ?? '')} has carried ${kind.name} off from ${this.systemName(after.at)}.`;
      return;
    }
    const holder = this.holdings.get(after.at);
    const where = this.systemName(after.at);
    if (holder === this.you) this.notice = `${kind.name} rests at ${where}, which you hold. ${kind.effect}`;
    else if (ownerOf(before?.carrier) === this.you) this.notice = holder ? `${kind.name} has fallen at ${where}, which ${this.nameOf(holder)} holds.` : `${kind.name} has fallen at ${where}. Whoever holds that system wields it.`;
  }

  /** Tells this player when a siege of one of their systems begins. Call before the ship is stored. */
  private reportSiege(before: Ship | undefined, after: Ship): void {
    // Enemies share a system until one side is destroyed, and cannot take it before then.
    const arrived = !after.journey && (before === undefined || before.journey !== null || before.at !== after.at);
    const enemy = after.owner !== this.you && this.relation(after.owner) !== 'ally' && !this.riftWith(after.owner);
    if (this.natives && arrived && enemy && !after.claim && this.myShips.some((ship) => !ship.journey && ship.at === after.at)) {
      this.notice = `${this.nameOf(after.owner)}'s ship has reached ${this.systemName(after.at)}, where yours are. Open the system to fight it.`;
      return;
    }
    if (arrived && enemy && this.holdings.get(after.at) === this.you && this.heldOff(after.owner, after.at)) {
      this.notice = `${this.nameOf(after.owner)}'s ship has reached ${this.systemName(after.at)}. Its defences hold it off for now.`;
      return;
    }
    if (!after.claim || before?.claim || after.owner === this.you || this.holdings.get(after.at) !== this.you) return;
    this.notice = `${this.nameOf(after.owner)} is besieging ${this.systemName(after.at)}. It falls in ${formatCountdown(after.claim.doneAt - this.now())} unless the siege is broken.`;
  }

  /** What to say of a ship that is lost: that it stays lost, and where to build another. */
  private get gone(): string {
    return `It is gone for good: build another at ${this.me?.pirate ? 'your den' : 'a system you or an ally holds'}.`;
  }

  private nameOf(playerId: string): string {
    return this.players.get(playerId)?.name ?? 'Another pilot';
  }

  /** Tells this player when an alliance of theirs starts or ends, or when one is offered. */
  private reportDiplomacy(before: Player | undefined, after: Player, { holdings = [], freed = [] }: { holdings?: Holding[]; freed?: string[] }): void {
    if (!this.you || !before) return;
    if (after.id === this.you && before.capital && !after.capital) {
      // With nothing left to choose from there is another choice to make, which has a card of its own.
      const lost = new Set([...freed, ...holdings.filter(({ owner }) => owner !== this.you).map(({ system }) => system)]);
      if (![...this.holdings].some(([system, owner]) => owner === this.you && !lost.has(system))) return;
      this.notice = 'Your capital has fallen. Choose a system you hold and plant a new one.';
      return;
    }
    if (after.id !== this.you) {
      if (after.offers.includes(this.you) && !before.offers.includes(this.you)) this.notice = `${after.name} offers you an alliance.`;
      return;
    }
    const gained = after.allies.find((id) => !before.allies.includes(id));
    const lost = before.allies.find((id) => !after.allies.includes(id));
    if (gained) this.notice = `You and ${this.nameOf(gained)} are now allies.`;
    else if (lost) this.notice = `Your alliance with ${this.nameOf(lost)} has ended.`;
  }

  /** Tells this player when systems of theirs are newly cut off from their capital. Call before the holdings are stored. */
  private reportSupply(holdings: Holding[]): void {
    const cut = holdings.filter((h) => h.owner === this.you && h.darkAt !== null && !(this.holdings.get(h.system) === this.you && this.darkAt.has(h.system)));
    if (cut.length === 1) this.notice = `${this.systemName(cut[0]!.system)} is cut off from your capital.`;
    else if (cut.length > 1) this.notice = `${cut.length} of your systems are cut off from your capital.`;
  }

  /** Tells this player about a battle they were in. */
  private report(battle: Battle): void {
    const where = this.systemName(battle.at);
    const mine = battle.attacker === this.you;
    if (!mine && battle.defender !== this.you) return;
    const them = battle.by === 'tide' ? 'the Tide' : battle.by === 'patrol' ? 'the patrol' : mine && (battle.by === 'wardens' || battle.by === 'raiders') ? `the ${battle.by}` : this.nameOf(mine ? battle.defender : battle.attacker);
    if (battle.forces) {
      const account = this.account(battle, them, mine);
      this.reports.push(account);
      // Said in the system view too, where the pilot card is out of sight.
      if (!battle.between && !battle.passing) this.notice = `${account.title} at ${where}. ${account.why}`;
      this.reports.splice(0, Math.max(0, this.reports.length - REPORTS_KEPT));
      return;
    }
    if (battle.by === 'raiders') {
      const last = this.raidersHold(battle.at) && !this.myShips.some((ship) => !ship.journey && ship.at === battle.at);
      this.notice = last
        ? `Raiders destroyed your last ship at ${where}, and hold the system now. To take it, send more ships.`
        : `Raiders destroyed your ship at ${where}. ${this.gone}`;
    } else if (battle.by === 'tide') {
      this.notice = `The Tide destroyed your ship at ${where}. ${this.gone}`;
    } else if (battle.by === 'patrol') {
      this.notice = `The patrol destroyed your ship at ${where}. ${this.gone}`;
    } else if (battle.by === 'wardens') {
      this.notice = `The wardens of ${where} destroyed your ship. ${this.gone}`;
    } else if (battle.by === 'guns') {
      this.notice = mine ? `${them} destroyed your ship at ${where}. ${this.gone}` : `Your ships destroyed one of ${them}'s at ${where}.`;
    } else {
      this.notice = mine ? `${them}'s defences at ${where} destroyed your ship.` : `Your defences at ${where} destroyed ${them}'s ship.`;
    }
  }

  /** Puts a battle in words for one of the two who fought it. */
  private account(battle: Battle, them: string, attacked: boolean): BattleReport {
    const { attacker, defender } = battle.forces!;
    const [mine, theirs] = attacked ? [attacker, defender] : [defender, attacker];
    const winner = battleWinner(mine, theirs);
    const title =
      winner === 'a' ? (theirs.fled ? `You drove ${them} off` : `You beat ${them}`)
      : winner === 'b' ? `${them[0]!.toUpperCase()}${them.slice(1)} ${mine.fled ? 'drove you off' : 'beat you'}`
      : mine.fled ? `You and ${them} both broke off`
      : `You and ${them} destroyed each other`;
    const at = this.systemName(battle.at);
    const where = battle.between
      ? `In flight between ${this.systemName(battle.between[0])} and ${this.systemName(battle.between[1])}.`
      : battle.passing
        ? attacked ? `Your ships ran into their blockade at ${at}.` : `They ran into your blockade at ${at}.`
        : `At ${at}, with nobody flying.`;
    const reasons = winner === null ? [] : winner === 'a' ? battleReasons(mine, theirs) : battleReasons(theirs, mine);
    const why = winner === null ? 'The two sides were an even match.' : reasons.length === 0 ? 'There was little between the two sides.' : `${winner === 'a' ? 'You' : 'They'} had ${inWords(reasons)}.`;
    const left = mine.ships.length - mine.lost.length;
    const next =
      left === 0 ? 'Ships lost are gone for good.'
      : !mine.fled ? (mine.hullLeft < mine.hull ? (battle.between || battle.passing ? 'Damage mends once your ships dock.' : 'Damage to your ships mends while they are docked.') : '')
      : battle.between || battle.passing && attacked ? 'What is left is heading back to its last stop.'
      : !battle.passing ? this.fellBack(battle.at)
      : 'What is left stays there, but let them pass.';
    return { title, where, sides: [{ name: 'You', force: mine }, { name: them, force: theirs }], why: [why, next].filter(Boolean).join(' ') };
  }

  /** Where what is left of this player's ships has gone from a battle at a system that they broke off. */
  private fellBack(system: string): string {
    const refuge = this.myShips.filter((ship) => ship.journey?.stops[0]!.id === system).sort((a, b) => b.journey!.stops[0]!.at - a.journey!.stops[0]!.at)[0]?.journey!.stops.at(-1)!.id;
    const stayed = this.myShips.some((ship) => !ship.journey && ship.at === system);
    return refuge && !stayed ? `What is left is falling back to ${this.systemName(refuge)}.` : 'What is left has fallen back to the edge of the system, out of reach.';
  }

  /** Puts the newest report away, which shows the one before it. */
  dismissReport(): void {
    this.reports.pop();
    this.changed();
  }

  /** The ships being built for this player, in the order they were begun. */
  /** How many ships this player has, with those being built. Riggers are not part of a fleet. */
  get myFleetSize(): number {
    return this.myShips.length + this.myBuilds.filter((build) => build.fit !== 'rigger').length;
  }

  get myBuilds(): Build[] {
    return [...this.builds.values()].filter((build) => build.owner === this.you).sort((a, b) => a.startedAt - b.startedAt);
  }

  /** What is happening to a ship being built: `left` is the time until it is done, and `held` what it waits for once it is. */
  buildState(build: Build): { left: number; held: 'dark' | 'enemy' | null; queued: boolean } {
    // Those it follows.
    const before = this.queueOf(build.owner, build.at).filter((other) => other !== build && sameYard(other, build) && other.doneAt <= build.startedAt);
    const queued = before.length > 0 || build.startedAt > this.now();
    // One that is finished but held keeps those behind it waiting.
    const late = before.length > 0 ? Math.max(0, this.now() - before[0]!.doneAt) : 0;
    const left = Math.max(0, build.doneAt + late - this.now());
    return { left, queued, held: left > 0 || queued ? null : this.supplyOf(build.at) === 'dark' ? 'dark' : 'enemy' };
  }

  /** The ships a player has ordered at a system, the one being built first. */
  queueOf(owner: string, system: string): Build[] {
    return [...this.builds.values()].filter((build) => build.owner === owner && build.at === system).sort((a, b) => a.doneAt - b.doneAt);
  }

  /** How many wardens still guard a system. */
  wardensAt(system: string): number {
    if (!this.natives || this.holdings.has(system) || isSignal(system)) return 0;
    return this.wardens.get(system) ?? this.populationAt(system).wardens;
  }

  /** The raiders at a system, and whether their den stands. */
  raidersOf(system: string): Raiders {
    if (!this.natives || isSignal(system)) return { system, left: 0, den: false };
    let raiders = this.raiders.get(system) ?? this.seededRaiders.get(system);
    if (!raiders) {
      const plan = outskirtsOf(this.seed, system);
      this.seededRaiders.set(system, (raiders = { system, left: plan.raiders.length, den: plan.sites.some((site) => site.kind === 'den') }));
    }
    return raiders;
  }

  /** How many raiders are left at a system of those who were hiding on a world there until somebody scanned it. */
  wokenAt(system: string): number {
    return (this.raidersOf(system).who ?? []).filter((n) => n > AMBUSH_RAIDERS).length;
  }

  /** What raiders have at a system, at the level they are for whoever is playing. */
  raiderForce(system: string): Combatant[] {
    const { left, who = Array.from({ length: left }, (_, n) => n), den } = this.raidersOf(system);
    const pack = packOf(this.seed, system);
    const up = levelsUp(this.reachOf(system), this.you === null ? 0 : this.systemsOf(this.you));
    return [...who.map((n): Combatant => raised(craftOfRaider(n, pack), up)), ...(den ? ['den' as const] : [])];
  }

  /** Takes note of how things stand in a system that is restless, or no longer is. */
  private stir(unrest: Unrest): void {
    if (unrest.level === 0 && unrest.worlds === null && unrest.hushed === undefined) this.unrest.delete(unrest.system);
    else this.unrest.set(unrest.system, unrest);
  }

  /** The worlds of a system that have risen, or null if none have. Nobody can take it until they give in. */
  risenAt(system: string): readonly RisenWorld[] | null {
    return this.unrest.get(system)?.worlds ?? null;
  }

  /** Whether raiders have a system: nobody holds or guards it, so they have come in for it. */
  raidersHold(system: string): boolean {
    return !this.holdings.has(system) && this.wardensAt(system) === 0 && this.risenAt(system) === null && this.raiderForce(system).length > 0;
  }

  /** Every system raiders have. */
  get raiderHeld(): string[] {
    return [...this.wardens.keys()].filter((system) => this.raidersHold(system));
  }

  /** Whether a system's wardens are tougher and deal with nobody: the Tide has had it, or it is a warlord's. */
  isWild(system: string): boolean {
    return this.wild.get(system)?.taken === false || this.isWarlords(system);
  }

  /** Whether a free system is still as a warlord had it, and not as the Tide left it. */
  private unbroken(system: string): boolean {
    return this.natives && this.strongholdAt(system) && !this.holdings.has(system) && !this.wild.has(system);
  }

  /** Whether a warlord's wardens guard a system. */
  isWarlords(system: string): boolean {
    return this.unbroken(system) && this.wardensAt(system) > 0;
  }

  /** Whether a warlord's fortress still stands at a system. Nobody can take it until it does not. */
  warlordsFort(system: string): boolean {
    return this.unbroken(system) && hasStation(this.worksAt(system), 'fortress');
  }

  /** How many ships of its friends are still on their way to the help of a people. */
  readonly helpComing = new Map<string, number>();

  private guard({ system, left, yieldsAt, coming }: Wardens): void {
    this.wardens.set(system, left);
    if (coming) this.helpComing.set(system, coming);
    else this.helpComing.delete(system);
    if (yieldsAt === undefined) this.yields.delete(system);
    else this.yields.set(system, yieldsAt);
  }

  /** Whether a ship is at a place, and not on its way: docked at a system, or at a signal. */
  isAt(ship: Ship, place: string): boolean {
    return isSignal(place) ? signalAt(ship.journey, this.now()) === place : !ship.journey && ship.at === place;
  }

  /** Where this player is at home: their capital, or a pirate's den. */
  get home(): { gx: number; gy: number } | null {
    const home = this.me?.capital ?? this.piracy.mine?.den;
    return home ? this.placeOf(home) : null;
  }

  /** How far from home a system or a signal is, as an index of REACHES. */
  reachOf(system: string): number {
    const [from, to] = [this.home, this.placeOf(system)];
    return from && to && this.dangers ? reachFrom(from, to) : 0;
  }

  /** The people of a free system, with their trust in this player, or null if it has none. */
  peopleAt(system: string): (People & { stance: Stance }) | null {
    if (this.wardensAt(system) === 0 || this.isWild(system)) return null;
    const people = peopleOf(this.seed, system, this.economyAt(system));
    const trust = this.trust.get(system) ?? trustOf(people.temper, this.reachOf(system));
    const stance = stanceAt(trust);
    return { ...people, trust, stance: this.me?.pirate ? stanceToPirate(stance, this.lairAt(system) === this.you) : stance };
  }

  /** Whether a system's economy works for this player when it is on their supply line. */
  worksForMe(system: string): boolean {
    return this.holdings.get(system) === this.you || this.alliedPeoples.includes(system);
  }

  /** What this player has to work with at a system: see goodsAt() in the shared rules. */
  goodsAt(system: string): Goods {
    return goodsAt(this.line, system, this.economyAt(system), this.worksForMe(system));
  }

  /** The systems whose people are this player's allies. */
  get alliedPeoples(): string[] {
    if (!this.natives || this.me?.pirate) return [];
    // Nobody starts out as an ally, so all of them have been heard of from the server.
    return [...this.trust].filter(([system, trust]) => stanceAt(trust) === 'ally' && !this.holdings.has(system) && this.wardens.get(system) !== 0 && !this.isWild(system)).map(([system]) => system);
  }

  /** Stops showing a field, when this player looks away from it. */
  clearField(): void {
    this.field = null;
  }

  private changed(): void {
    for (const listener of this.listeners) listener();
  }
}
