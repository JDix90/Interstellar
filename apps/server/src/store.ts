import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync, type SQLInputValue, type StatementSync } from 'node:sqlite';
import { type Battlefield, type BattleWreck, type CharacterId, type Letter, type Memory, isCharacterId, type Deal, RAIDERS, SEQUEL_KINDS, type Sequel, type Plea, isBotKind, type BotKind, type AdminDeed, type GameSettings, type Hazard, TIDE_STRENGTHS, PARTS, isGreatKind, validateGalaxy, type GalaxyData, type PastSeason, type Season, type GreatWork, type Patrol, type Raid, type Hideout, type Pirate, CREEDS, DILEMMA_KINDS, CRUEL_STRENGTHS, GOVERNOR_STRENGTHS, isRole, type Governor, SIGNAL_KINDS, type Signal, type SignalKind, RELICS, isFit, type Freighter, type Rigger, type Pile, readLivery, type Livery, isDeed, type LogEntry, type Snapshot, type Tally, type Build, type ChronicleEntry, type ChronicleKind, type Claim, MAX_LEVEL, mostLevels, RESOURCES, isWorkKind, noStock, type Stock, type Work, type Works, type Holding, type Journey, type Order, type Relic, type Rift, type Ship, type Tide, type Trust, type Unrest, type Wild } from '@galaxy/shared';

/** A saved player. */
export interface Account {
  id: string;
  name: string;
  color: string;
  livery: Livery;
  /** The hash of the key they first came with. What opens a pilot now is in the keys. */
  tokenHash: string;
  createdAt: number;
  /** When this player was last connected, not counting time the server was down since. */
  seenAt: number;
  /** Whether they have ever given an order. */
  acted: boolean;
  /** Credits held at the moment `asOf`; see creditsAt() in the shared rules. */
  credits: number;
  stock: Stock;
  asOf: number;
  renown: number;
  tideRenown: number;
  /** What they have done, for what they are known for: see callings.ts. */
  tally: Tally;
  /** A server time at which one of this player's watches begins. */
  watch: number;
  /** When raiders next try one of this player's freighters. */
  raidDue: number;
  /** The system this player's supply runs from, or null. */
  capital: string | null;
  /** Ids of allied players. The world keeps this mutual. */
  allies: string[];
  /** Ids of players this one has offered an alliance to. */
  offers: string[];
  /** Set once they have lost everything, until they choose how to go on: the last system they lost, and the one they have been given a ship at, if any. */
  ruin: { from: string; start: string | null } | null;
  /** Trims earned in seasons that are over. */
  trims: string[];
  /** What kind of pilot the computer plays them as, or null for a person. */
  bot: BotKind | null;
  /** Which of the characters they are, if they are one: see characters.ts. */
  character: CharacterId | null;
  /** What they have run into, if anything. */
  troubles: Troubles;
  /** How they stand as a pirate, if they are one. */
  pirate: SavedPirate | null;
}

/** How many of the things admins did are remembered. */
export const DEEDS_KEPT = 100;

/** A key that opens a pilot in one browser. Only its hash is kept. */
export interface SavedKey {
  hash: string;
  player: string;
  madeAt: number;
  seenAt: number;
}

/** The name and password a pilot is saved under, so that they can be opened in any browser. See logins.ts. */
export interface SavedLogin {
  player: string;
  name: string;
  salt: string;
  hash: string;
  /** The hash of the recovery code. */
  recovery: string;
  madeAt: number;
  /** Whether they look after this galaxy: see admin.ts. */
  admin: boolean;
}

/** What stands in a player's way, or is after what they have. */
export interface Troubles {
  /** A patrol that has stopped some of their ships, with which those are, when that was, and how they were to go on. */
  patrol: (Patrol & { ships: string[]; stoppedAt: number; from: string; journey: Journey }) | null;
  /** Until when the patrols of each region let their ships through, by region. */
  passes: Record<string, number>;
  /** Raiders after something they have built, and when the next will look for something. */
  raid: Raid | null;
  sackDue: number;
}
export const noTroubles = (): Troubles => ({ patrol: null, passes: {}, raid: null, sackDue: 0 });

/** A pirate as the server keeps them. */
export interface SavedPirate extends Pirate, Hideout {
  /** The system they lost before they turned, which decides which dens are near. */
  from: string;
  /** Ids of the players who have found their den. */
  known: string[];
}

/** A rift as the server keeps it: with how many systems it has reached so far. */
export interface SavedRift extends Rift {
  done: number;
}

/** What players have changed in a system's outskirts. */
export interface SavedOutskirts {
  system: string;
  /** Structures stripped or destroyed, by number. */
  gone: number[];
  /** Raiders destroyed and not yet replaced, by number, and when the last of them was. */
  downed: number[];
  downedAt: number;
  /** How many are left inside the den, or null if nobody has disturbed them, and the numbers of those from it who are out. */
  crew: number | null;
  out: number[];
  /** What raiders have brought back to their den, or null if nothing. */
  loot: Stock | null;
  /** Who destroyed the den, if someone has. */
  rescuer: string | null;
}

/** How restless a system is, or how its worlds are fighting, as the server keeps it. */
export interface SavedUnrest extends Unrest {
  /** Ships its worlds can still send up, and how many are up. */
  hands: number;
  up: number;
  /** When they were last fought, or null if they have made up for that since. */
  foughtAt: number | null;
  /** How often a resistance there has been broken. */
  beaten?: number;
  /** Set once an enforcer has kept a lid on it and gone, so that a resistance forms with no cruel governor there. */
  angry?: true;
}

/** The story as the server keeps it. */
export interface SavedStory {
  season: Season;
  /** The fragments each player knows that were not public when they learnt them, by id. */
  found: Record<string, number[]>;
  /** When each fragment was first known to anybody. */
  firstAt: Record<string, number>;
  /** When each player was last here, by the clock on the wall. */
  seen: Record<string, number>;
  /** Players who have not been here since this galaxy began, and have nothing in it yet. */
  away: string[];
  /** When Breakers next come out of the Heart, or 0 before anyone has been there, and how long it has been held since that last counted. */
  waveAt: number;
  heldMs: number;
  /** Since when the game has been run without seasons, if it is: the season waits until they are back. */
  pausedAt?: number;
}

/** What it takes to go on in a new galaxy. */
export interface Turn {
  /** The map, or null to go on with the same one. */
  galaxy: GalaxyData | null;
  /** The season that is over, if one is. */
  past: PastSeason | null;
  story: SavedStory | null;
  /** Everyone, as they start out in it. */
  accounts: Account[];
  chronicle: ChronicleEntry;
}

/** A signal, with what the server alone knows of it. */
export interface SavedSignal extends Signal {
  kind: SignalKind;
  /** Structures used up, and raiders destroyed, by number. */
  gone: number[];
  downed: number[];
  /** Raiders left inside the den, and the numbers of those from it who are out, for a muster. */
  crew: number | null;
  out: number[];
  /** Breakers left, and whether what the Tide left is still there, for a remnant. */
  breakers: number;
  wreck: boolean;
  /** Players who know what it is. */
  known: string[];
  /** How lucky whoever goes there is, from 0 to 1, and what that has turned out to mean once somebody has: see hazardOf(). */
  luck?: number;
  hazard?: { kind: Hazard; size: number; /** When those who follow come in. */ comesAt: number | null; sprung: boolean; beaten: boolean } | null;
  /** Players whose sensors have warned them of it. */
  warned?: string[];
  /** Whom each player has heard out there, by the number of the structure, and who has had their one trade: see encounters.ts. */
  heard?: Record<string, number[]>;
  dealt?: string[];
  /** Structures that have gone away. */
  left?: number[];
  /** The ship that has gone in at the door, whose it is, and when it comes out if it does. */
  inside?: { ship: string; owner: string; until: number } | null;
  /** Mixed into where things are, so that nobody can work it out from what everyone is told. */
  secret: number;
}

/** The structures one player has found in one system's outskirts, by number. */
export interface Chart {
  player: string;
  system: string;
  found: number[];
}

/** What one system's people think of one player, where that is not what the map seeds. */
export interface SavedTrust extends Trust {
  player: string;
}

/** What a battle has left a ship with, where that is anything. */
export interface Damage {
  ship: string;
  /** Its hull, or null if it is whole. */
  hull: number | null;
  /** When it last had that hull and was not yet mending. */
  at: number;
  /** When it is fit to blockade again after breaking off; 0 if it is. */
  shaken: number;
}

/** A fight with the Tide that is not yet settled. */
export interface TideFight {
  system: string;
  /** The hull of each battery before the fight, to be put back if the system holds. */
  stood: number[] | null;
  /** Pilots who have lost a ship there. */
  fallen: string[];
  /** Set if its fortress was destroyed in it, to be put back too. */
  fort?: boolean;
}

export interface SavedTide extends Tide {
  fights?: TideFight[];
}

/** The worlds of a system that a player's cutters have scanned. */
/** What a pilot knows of a relic's story. */
export interface SavedLore {
  player: string;
  relic: string;
  parts: number[];
}

/** What a player has agreed with the raiders of a den. */
export type SavedDeal = Deal & { player: string };

/** What a character holds against somebody, and means to do about it. */
export interface Grudge {
  why: Memory;
  /** What they will do: attack a system, send raiders, or come for a relic. */
  act: 'attack' | 'raiders' | 'take';
  /** When whoever it is against was told of it, or null while they have not been. */
  toldAt: number | null;
}

/** What one of the characters thinks of another pilot, and why. */
export interface SavedRegard {
  player: string;
  pilot: string;
  value: number;
  memories: Memory[];
  grudge: Grudge | null;
  /** How often that pilot has made amends. */
  amends: number;
  /** When an alliance that lasts until the next Tide was made, if they have one. */
  pact: number | null;
}

export type SavedLetter = Letter & { player: string };

/** What a pilot played by the computer is about: see bots.ts. Only they read it. */
export interface SavedMind {
  player: string;
  mind: unknown;
}

export interface SavedSurvey {
  player: string;
  system: string;
  bodies: number[];
}

/** An entry in a player's log, with what kind of news it is. */
export type SavedEntry = LogEntry & { topic: string };
/** A player's log: its entries, the oldest first, how many there have ever been, and what they had when they left, until they have read what has happened since. */
export interface SavedLog {
  entries: SavedEntry[];
  count: number;
  left: Snapshot | null;
}

export interface Saved {
  damage: Damage[];
  /** When a server last had this save open, or null if that is not known. */
  aliveAt: number | null;
  trust: SavedTrust[];
  outskirts: SavedOutskirts[];
  charts: Chart[];
  works: Works[];
  freighters: Freighter[];
  riggers: Rigger[];
  /** Whether the save is from before there were any Riggers. True only the first time it is loaded since. */
  beforeRiggers: boolean;
  piles: Pile[];
  signals: SavedSignal[];
  governors: Governor[];
  greats: GreatWork[];
  surveys: SavedSurvey[];
  deals: SavedDeal[];
  battlefields: Battlefield[];
  lore: SavedLore[];
  regards: SavedRegard[];
  letters: SavedLetter[];
  minds: SavedMind[];
  logs: (SavedLog & { player: string })[];
  tide: SavedTide | null;
  accounts: Account[];
  keys: SavedKey[];
  logins: SavedLogin[];
  /** What admins have done lately, the oldest first. */
  deeds: AdminDeed[];
  ships: Ship[];
  builds: Build[];
  holdings: Holding[];
  rifts: SavedRift[];
  relics: Relic[];
  /** Wardens left at systems where that differs from what the map seeds. */
  wardens: { system: string; left: number }[];
  wild: Wild[];
  unrest: SavedUnrest[];
  pleas: Plea[];
  /** What is still to come of what players chose at signals. */
  sequels: Sequel[];
  /** The latest entries of the chronicle, oldest first. */
  chronicle: ChronicleEntry[];
  story: SavedStory | null;
}

/**
 * Where game state is kept between runs. The world holds everything in memory
 * and writes each change through; it reads only once, at start-up. What is
 * written between two commits is kept as a whole or, after a crash, not at all.
 * Swapping SQLite for Postgres means writing one more class with these methods.
 */
export interface Store {
  load(): Saved;
  saveAccount(account: Account): void;
  /** Forgets a player, and what peoples think of them and what they have found. Their ships and systems must have gone first. */
  deleteAccount(id: string): void;
  saveKey(key: SavedKey): void;
  deleteKey(hash: string): void;
  saveLogin(login: SavedLogin): void;
  deleteLogin(player: string): void;
  saveDeed(deed: AdminDeed): void;
  saveStory(story: SavedStory): void;
  /** The galaxy this is played in, if it is not the first one, and what was written of an earlier season. */
  galaxy(): GalaxyData | null;
  past(season: number): PastSeason | null;
  /** Puts everyone in a new galaxy, with nothing left of the old one but what was written of it. */
  turn(turn: Turn): void;
  /** Notes that the game had got to a moment. */
  saveAlive(at: number): void;
  /** The latest moment the game is known to have got to, and when that was by the clock on the wall. Null for one that has not begun. */
  alive(): { at: number; wall: number } | null;
  /** What admins have changed about the game. */
  settings(): Partial<GameSettings>;
  saveSettings(settings: Partial<GameSettings>): void;
  saveShip(ship: Ship): void;
  deleteShip(id: string): void;
  saveBuild(build: Build): void;
  deleteBuild(id: string): void;
  saveHolding(holding: Holding): void;
  deleteHolding(system: string): void;
  saveDamage(damage: Damage): void;
  deleteDamage(ship: string): void;
  saveTide(tide: SavedTide): void;
  saveRift(rift: SavedRift): void;
  deleteRift(id: string): void;
  saveRelic(relic: Relic): void;
  saveWardens(system: string, left: number): void;
  saveWild(wild: Wild): void;
  deleteWild(system: string): void;
  saveUnrest(unrest: SavedUnrest): void;
  deleteUnrest(system: string): void;
  savePlea(plea: Plea): void;
  deletePlea(system: string): void;
  saveSequel(sequel: Sequel): void;
  deleteSequel(id: string): void;
  saveOutskirts(outskirts: SavedOutskirts): void;
  saveChart(chart: Chart): void;
  saveWorks(works: Works): void;
  saveFreighter(freighter: Freighter): void;
  saveRigger(rigger: Rigger): void;
  deleteRigger(id: string): void;
  deleteFreighter(id: string): void;
  saveSignal(signal: SavedSignal): void;
  saveGreat(great: GreatWork): void;
  deleteGreat(system: string): void;
  saveGovernor(governor: Governor): void;
  deleteGovernor(id: string): void;
  deleteSignal(id: string): void;
  savePile(pile: Pile): void;
  saveSurvey(survey: SavedSurvey): void;
  saveDeal(deal: SavedDeal): void;
  saveBattlefield(field: Battlefield): void;
  /** Forgets what anyone had agreed with the raiders of a den that is gone. */
  deleteDeals(system: string): void;
  saveLore(lore: SavedLore): void;
  saveRegard(regard: SavedRegard): void;
  saveLetter(letter: SavedLetter): void;
  deleteLetter(player: string, id: number): void;
  saveMind(mind: SavedMind): void;
  saveLog(log: SavedLog & { player: string }): void;
  saveTrust(trust: SavedTrust): void;
  saveChronicle(entry: ChronicleEntry): void;
  /** Everything written so far belongs together and is to be kept. */
  commit(): void;
  close(): void;
}

/** How much of the chronicle is read back at start-up. All of it stays saved. */
export const CHRONICLE_KEPT = 1000;
/** And how much of it goes into the record of a season that is over. */
export const PAST_KEPT = 200;

/** Keeps nothing between runs. For tests. */
export class MemoryStore implements Store {
  readonly accounts = new Map<string, Account>();
  readonly keys = new Map<string, SavedKey>();
  readonly logins = new Map<string, SavedLogin>();
  readonly deeds: AdminDeed[] = [];
  readonly ships = new Map<string, Ship>();
  readonly builds = new Map<string, Build>();
  readonly holdings = new Map<string, Holding>();
  readonly rifts = new Map<string, SavedRift>();
  readonly relics = new Map<string, Relic>();
  readonly wardens = new Map<string, number>();
  readonly wild = new Map<string, Wild>();
  readonly unrest = new Map<string, SavedUnrest>();
  readonly pleas = new Map<string, Plea>();
  readonly sequels = new Map<string, Sequel>();
  readonly outskirts = new Map<string, SavedOutskirts>();
  readonly charts = new Map<string, Chart>();
  readonly trust = new Map<string, SavedTrust>();
  readonly chronicle: ChronicleEntry[] = [];
  readonly damage = new Map<string, Damage>();
  readonly works = new Map<string, Works>();
  readonly freighters = new Map<string, Freighter>();
  readonly riggers = new Map<string, Rigger>();
  readonly piles = new Map<string, Pile>();
  readonly signals = new Map<string, SavedSignal>();
  readonly governors = new Map<string, Governor>();
  readonly greats = new Map<string, GreatWork>();
  readonly surveys = new Map<string, SavedSurvey>();
  readonly deals = new Map<string, SavedDeal>();
  readonly battlefields = new Map<string, Battlefield>();
  readonly lore = new Map<string, SavedLore>();
  readonly regards = new Map<string, SavedRegard>();
  readonly letters = new Map<string, SavedLetter>();
  readonly minds = new Map<string, SavedMind>();
  readonly logs = new Map<string, SavedLog & { player: string }>();
  aliveAt: number | null = null;
  chosen: Partial<GameSettings> = {};
  tide: SavedTide | null = null;
  story: SavedStory | null = null;
  map: GalaxyData | null = null;
  readonly seasons = new Map<number, PastSeason>();

  load(): Saved {
    return {
      story: structuredClone(this.story),
      accounts: [...this.accounts.values()].map((account) => structuredClone(account)),
      keys: [...this.keys.values()].map((key) => ({ ...key })),
      logins: [...this.logins.values()].map((login) => ({ ...login })),
      deeds: this.deeds.slice(-DEEDS_KEPT).map((deed) => ({ ...deed })),
      ships: [...this.ships.values()].map((ship) => structuredClone(ship)),
      builds: [...this.builds.values()].map((build) => ({ ...build })),
      holdings: [...this.holdings.values()].map((holding) => ({ ...holding })),
      rifts: [...this.rifts.values()].map((rift) => ({ ...rift })),
      relics: [...this.relics.values()].map((relic) => structuredClone(relic)),
      wardens: [...this.wardens].map(([system, left]) => ({ system, left })),
      wild: [...this.wild.values()].map((wild) => ({ ...wild })),
      unrest: [...this.unrest.values()].map((unrest) => structuredClone(unrest)),
      pleas: [...this.pleas.values()].map((plea) => structuredClone(plea)),
      sequels: [...this.sequels.values()].map((sequel) => ({ ...sequel })),
      outskirts: [...this.outskirts.values()].map((outskirts) => structuredClone(outskirts)),
      works: [...this.works.values()].map((works) => structuredClone(works)),
      freighters: [...this.freighters.values()].map((freighter) => structuredClone(freighter)),
      riggers: [...this.riggers.values()].map((rigger) => structuredClone(rigger)),
      beforeRiggers: false,
      piles: [...this.piles.values()].map((pile) => structuredClone(pile)),
      signals: [...this.signals.values()].map((signal) => structuredClone(signal)),
      governors: [...this.governors.values()].map((governor) => structuredClone(governor)),
      greats: [...this.greats.values()].map((great) => structuredClone(great)),
      surveys: [...this.surveys.values()].map((survey) => structuredClone(survey)),
      deals: [...this.deals.values()].map((deal) => structuredClone(deal)),
      battlefields: [...this.battlefields.values()].map((field) => structuredClone(field)),
      lore: [...this.lore.values()].map((lore) => structuredClone(lore)),
      regards: [...this.regards.values()].map((regard) => structuredClone(regard)),
      letters: [...this.letters.values()].map((letter) => structuredClone(letter)),
      minds: [...this.minds.values()].map((mind) => structuredClone(mind)),
      logs: [...this.logs.values()].map((log) => structuredClone(log)),
      charts: [...this.charts.values()].map((chart) => structuredClone(chart)),
      trust: [...this.trust.values()].map((trust) => ({ ...trust })),
      chronicle: this.chronicle.slice(-CHRONICLE_KEPT).map((entry) => ({ ...entry })),
      aliveAt: this.aliveAt,
      damage: [...this.damage.values()].map((damage) => ({ ...damage })),
      tide: this.tide && structuredClone(this.tide),
    };
  }

  saveAccount(account: Account): void {
    this.accounts.set(account.id, structuredClone(account));
  }

  deleteAccount(id: string): void {
    this.accounts.delete(id);
    this.logs.delete(id);
    for (const map of [this.trust, this.charts, this.surveys, this.deals, this.lore, this.regards, this.letters, this.minds]) for (const [key, { player }] of map) if (player === id) map.delete(key);
    for (const [key, { pilot }] of this.regards) if (pilot === id) this.regards.delete(key);
  }

  saveKey(key: SavedKey): void {
    this.keys.set(key.hash, { ...key });
  }

  deleteKey(hash: string): void {
    this.keys.delete(hash);
  }

  saveLogin(login: SavedLogin): void {
    this.logins.set(login.player, { ...login });
  }

  deleteLogin(player: string): void {
    this.logins.delete(player);
  }

  saveDeed(deed: AdminDeed): void {
    this.deeds.push({ ...deed });
  }

  saveStory(story: SavedStory): void {
    this.story = structuredClone(story);
  }

  galaxy(): GalaxyData | null {
    return this.map && structuredClone(this.map);
  }

  past(season: number): PastSeason | null {
    return structuredClone(this.seasons.get(season)) ?? null;
  }

  turn({ galaxy, past, story, accounts, chronicle }: Turn): void {
    const { aliveAt, seasons, keys, logins, deeds, chosen, map, lore } = this;
    Object.assign(this, new MemoryStore(), { aliveAt, seasons, keys, logins, deeds, chosen, map: galaxy ? structuredClone(galaxy) : map, ...(past && { lore }) });
    if (past) this.seasons.set(past.n, structuredClone(past));
    if (story) this.saveStory(story);
    for (const account of accounts) this.saveAccount(account);
    this.saveChronicle(chronicle);
  }

  saveAlive(at: number): void {
    this.aliveAt = at;
  }

  alive(): { at: number; wall: number } | null {
    return this.aliveAt === null ? null : { at: this.aliveAt, wall: this.aliveAt };
  }

  settings(): Partial<GameSettings> {
    return { ...this.chosen };
  }

  saveSettings(settings: Partial<GameSettings>): void {
    this.chosen = { ...settings };
  }

  saveShip(ship: Ship): void {
    this.ships.set(ship.id, structuredClone(ship));
  }

  deleteShip(id: string): void {
    this.ships.delete(id);
  }

  saveBuild(build: Build): void {
    this.builds.set(build.id, { ...build });
  }

  deleteBuild(id: string): void {
    this.builds.delete(id);
  }

  saveHolding(holding: Holding): void {
    this.holdings.set(holding.system, { ...holding });
  }

  deleteHolding(system: string): void {
    this.holdings.delete(system);
  }

  saveDamage(damage: Damage): void {
    this.damage.set(damage.ship, { ...damage });
  }

  deleteDamage(ship: string): void {
    this.damage.delete(ship);
  }

  saveTide(tide: SavedTide): void {
    this.tide = structuredClone(tide);
  }

  saveRift(rift: SavedRift): void {
    const { id, by, with: other, origin, at, done } = rift;
    this.rifts.set(id, { id, by, with: other, origin, at, done });
  }

  deleteRift(id: string): void {
    this.rifts.delete(id);
  }

  saveRelic(relic: Relic): void {
    this.relics.set(relic.id, structuredClone(relic));
  }

  saveWardens(system: string, left: number): void {
    this.wardens.set(system, left);
  }

  saveBattlefield(field: Battlefield): void {
    this.battlefields.set(field.system, structuredClone(field));
  }

  saveWild(wild: Wild): void {
    this.wild.set(wild.system, { ...wild });
  }

  deleteWild(system: string): void {
    this.wild.delete(system);
  }

  saveUnrest(unrest: SavedUnrest): void {
    this.unrest.set(unrest.system, structuredClone(unrest));
  }

  deleteUnrest(system: string): void {
    this.unrest.delete(system);
  }

  savePlea(plea: Plea): void {
    this.pleas.set(plea.system, structuredClone(plea));
  }

  deletePlea(system: string): void {
    this.pleas.delete(system);
  }

  saveSequel(sequel: Sequel): void {
    this.sequels.set(sequel.id, { ...sequel });
  }

  deleteSequel(id: string): void {
    this.sequels.delete(id);
  }

  saveOutskirts(outskirts: SavedOutskirts): void {
    this.outskirts.set(outskirts.system, structuredClone(outskirts));
  }

  saveChart(chart: Chart): void {
    this.charts.set(`${chart.player}|${chart.system}`, structuredClone(chart));
  }

  saveRigger(rigger: Rigger): void {
    this.riggers.set(rigger.id, structuredClone(rigger));
  }

  deleteRigger(id: string): void {
    this.riggers.delete(id);
  }

  saveFreighter(freighter: Freighter): void {
    this.freighters.set(freighter.id, structuredClone(freighter));
  }

  deleteFreighter(id: string): void {
    this.freighters.delete(id);
  }

  saveGreat(great: GreatWork): void {
    this.greats.set(great.system, structuredClone(great));
  }

  deleteGreat(system: string): void {
    this.greats.delete(system);
  }

  saveGovernor(governor: Governor): void {
    this.governors.set(governor.id, structuredClone(governor));
  }

  deleteGovernor(id: string): void {
    this.governors.delete(id);
  }

  saveSignal(signal: SavedSignal): void {
    this.signals.set(signal.id, structuredClone(signal));
  }

  deleteSignal(id: string): void {
    this.signals.delete(id);
  }

  savePile(pile: Pile): void {
    this.piles.set(pile.system, structuredClone(pile));
  }

  saveWorks(works: Works): void {
    this.works.set(works.system, structuredClone(works));
  }

  saveLog(log: SavedLog & { player: string }): void {
    this.logs.set(log.player, structuredClone(log));
  }

  saveSurvey(survey: SavedSurvey): void {
    this.surveys.set(`${survey.player}|${survey.system}`, structuredClone(survey));
  }

  saveDeal(deal: SavedDeal): void {
    this.deals.set(`${deal.player}|${deal.system}`, structuredClone(deal));
  }

  deleteDeals(system: string): void {
    for (const [key, deal] of this.deals) if (deal.system === system) this.deals.delete(key);
  }

  saveLore(lore: SavedLore): void {
    this.lore.set(`${lore.player}|${lore.relic}`, structuredClone(lore));
  }

  saveRegard(regard: SavedRegard): void {
    this.regards.set(`${regard.player}|${regard.pilot}`, structuredClone(regard));
  }

  saveLetter(letter: SavedLetter): void {
    this.letters.set(`${letter.player}|${letter.id}`, structuredClone(letter));
  }

  deleteLetter(player: string, id: number): void {
    this.letters.delete(`${player}|${id}`);
  }

  saveMind(mind: SavedMind): void {
    this.minds.set(mind.player, structuredClone(mind));
  }

  saveTrust(trust: SavedTrust): void {
    this.trust.set(`${trust.player}|${trust.system}`, { ...trust });
  }

  saveChronicle(entry: ChronicleEntry): void {
    this.chronicle.push({ ...entry });
  }

  commit(): void {}

  close(): void {}
}

/** What is built in a system. Colonies, as they were kept before there were cities, become cities as large as they had grown. */
function parseWorks(text: unknown): Work[] {
  try {
    const list = JSON.parse(String(text)) as (Work & { size?: number })[];
    if (!Array.isArray(list)) return [];
    const works = list.map((work): Work => (work.size === undefined ? work : { body: work.body, kind: 'city', level: Math.min(MAX_LEVEL, Math.max(1, work.size)), doneAt: null, hurt: false, mendsAt: null }));
    const when = (value: unknown) => value === null || typeof value === 'number';
    return works.filter((work) => Number.isInteger(work.body) && isWorkKind(work.kind) && Number.isInteger(work.level) && work.level >= 0 && work.level <= mostLevels(work.kind) && when(work.doneAt) && when(work.mendsAt));
  } catch {
    return [];
  }
}

const parseObject = (value: unknown): Record<string, unknown> | null => {
  if (typeof value !== 'string') return null;
  try {
    const data: unknown = JSON.parse(value);
    return typeof data === 'object' && data !== null && !Array.isArray(data) ? (data as Record<string, unknown>) : null;
  } catch {
    return null;
  }
};
const textOrNull = (value: unknown): string | null => (typeof value === 'string' ? value : null);
const count = (value: unknown): number => (Number.isFinite(value) ? Math.max(0, value as number) : 0);

function parseTroubles(value: unknown): Troubles {
  const saved = parseObject(value);
  // Only the server writes this, all of it at once.
  return saved ? { ...noTroubles(), ...(saved as Partial<Troubles>) } : noTroubles();
}

function parseRuin(value: unknown): Account['ruin'] {
  const ruin = parseObject(value);
  return ruin && typeof ruin.from === 'string' ? { from: ruin.from, start: textOrNull(ruin.start) } : null;
}

function parsePirate(value: unknown): SavedPirate | null {
  const pirate = parseObject(value);
  if (!pirate || typeof pirate.from !== 'string') return null;
  return {
    from: pirate.from,
    den: textOrNull(pirate.den),
    settling: textOrNull(pirate.settling),
    prey: textOrNull(pirate.prey),
    readyAt: count(pirate.readyAt),
    plunder: count(pirate.plunder),
    bounty: count(pirate.bounty),
    known: Array.isArray(pirate.known) ? pirate.known.filter((id) => typeof id === 'string') : [],
  };
}

function parseStock(text: unknown): Stock {
  const stock = noStock();
  try {
    const saved = JSON.parse(String(text)) as Partial<Stock> | null;
    for (const resource of RESOURCES) if (Number.isFinite(saved?.[resource])) stock[resource] = Math.max(0, saved![resource]!);
  } catch {
    // Accounts from before there were resources have none.
  }
  return stock;
}

/** A freighter as it was saved, or null if that cannot be read. */
function parseSignal(text: unknown): SavedSignal | null {
  try {
    const saved = JSON.parse(String(text)) as SavedSignal;
    return (saved.kind === 'heart' || SIGNAL_KINDS.includes(saved.kind)) && [saved.gx, saved.gy, saved.startedAt, saved.until].every(Number.isFinite) && Array.isArray(saved.known) ? { ...saved, secret: Number.isFinite(saved.secret) ? saved.secret : 0 } : null;
  } catch {
    return null;
  }
}

const parsed = (text: unknown): unknown => {
  try {
    return JSON.parse(String(text));
  } catch {
    return null;
  }
};

function parseLog(text: unknown): SavedLog {
  const saved = parsed(text) as Partial<SavedLog> | null;
  const entries = (Array.isArray(saved?.entries) ? saved.entries : []).filter((entry) => typeof entry?.text === 'string' && Number.isFinite(entry.at) && Number.isInteger(entry.id));
  const left = saved?.left && Number.isFinite(saved.left.at) && saved.left.stock ? saved.left : null;
  return { entries, count: Math.max(0, ...entries.map(({ id }) => id), Number(saved?.count) || 0), left };
}

/** What was kept for a player who was away before there were logs: none of it has been read. */
function parseMissed(text: unknown): SavedLog {
  const saved = parsed(text);
  const news = (Array.isArray(saved) ? saved : []).filter((item) => typeof item?.text === 'string' && Number.isFinite(item.at));
  return { entries: news.map(({ text, at, times, topic }, i): SavedEntry => ({ id: i + 1, at, text, system: null, tone: null, times: Number(times) || 1, unread: true, topic: String(topic ?? text) })), count: news.length, left: null };
}

const parseTally = (text: unknown): Tally => Object.fromEntries(Object.entries((parsed(text) as Tally | null) ?? {}).filter(([deed, n]) => isDeed(deed) && Number.isFinite(n) && n > 0));

/** How restless a system was when it was saved, or null if that cannot be read. */
function parseUnrest(text: unknown): SavedUnrest | null {
  try {
    const saved = JSON.parse(String(text)) as SavedUnrest;
    const sound = typeof saved.system === 'string' && [saved.level, saved.hands, saved.up].every(Number.isFinite) && (saved.worlds === null || (Array.isArray(saved.worlds) && saved.worlds.length > 0 && saved.worlds.every((world) => Number.isInteger(world.body) && world.hull > 0 && world.max > 0)));
    return sound ? saved : null;
  } catch {
    return null;
  }
}

/** What is to come of something a player chose, as it was saved, or null if that cannot be read. */
function parseSequel(text: unknown): Sequel | null {
  const saved = parsed(text) as Sequel | null;
  return saved && [saved.id, saved.player, saved.who, saved.base].every((id) => typeof id === 'string') && Number.isFinite(saved.at) && SEQUEL_KINDS.includes(saved.kind) ? saved : null;
}

/** What a people ask for help with, as it was saved, or null if that cannot be read. */
function parsePlea(text: unknown): Plea | null {
  try {
    const saved = JSON.parse(String(text)) as Plea;
    const sound = [saved.system, saved.from].every((id) => typeof id === 'string') && [saved.comesAt, saved.until].every(Number.isFinite) && Array.isArray(saved.band) && saved.band.length > 0 && saved.band.every((kind) => kind in RAIDERS);
    return sound ? saved : null;
  } catch {
    return null;
  }
}

/** A great work as it was saved, or null if that cannot be read. */
function parseGreat(text: unknown): GreatWork | null {
  try {
    const saved = JSON.parse(String(text)) as GreatWork;
    if (typeof saved.system !== 'string' || !isGreatKind(saved.kind) || !Number.isInteger(saved.parts) || !Array.isArray(saved.givers) || !Array.isArray(saved.builders)) return null;
    return { ...saved, parts: Math.max(0, Math.min(PARTS, saved.parts)), stock: parseStock(JSON.stringify(saved.stock)) };
  } catch {
    return null;
  }
}

/** The story as it was saved, or null if that cannot be read. */
function parseStory(text: unknown): SavedStory | null {
  try {
    const saved = JSON.parse(String(text)) as SavedStory;
    if (!Number.isInteger(saved.season.n) || !Array.isArray(saved.season.published) || ![saved.found, saved.firstAt, saved.seen].every((map) => typeof map === 'object' && map !== null) || !Array.isArray(saved.away)) return null;
    return saved;
  } catch {
    return null;
  }
}

function parseGovernor(text: unknown): Governor | null {
  try {
    const saved = JSON.parse(String(text)) as Governor;
    if (!([...GOVERNOR_STRENGTHS, ...CRUEL_STRENGTHS] as string[]).includes(saved.strength) || !CREEDS.includes(saved.creed) || !Number.isFinite(saved.loyalty) || typeof saved.owner !== 'string') return null;
    const governor = { ...saved, startsAt: Number.isFinite(saved.startsAt) ? saved.startsAt : 0 };
    return governor.dilemma && !DILEMMA_KINDS.includes(governor.dilemma.kind) ? { ...governor, dilemma: null } : governor;
  } catch {
    return null;
  }
}

function parseRigger(text: unknown): Rigger | null {
  try {
    const saved = JSON.parse(String(text)) as Rigger;
    if (![saved.id, saved.owner, saved.at].every((id) => typeof id === 'string')) return null;
    const { job } = saved;
    return { ...saved, journey: saved.journey && parseJourney(JSON.stringify(saved.journey)), job: job && typeof job.system === 'string' && Number.isInteger(job.body) && isWorkKind(job.kind) ? job : null };
  } catch {
    return null;
  }
}

function parseFreighter(text: unknown): Freighter | null {
  try {
    const saved = JSON.parse(String(text)) as Freighter;
    if (![saved.id, saved.owner, saved.home, saved.at].every((id) => typeof id === 'string') || !Number.isFinite(saved.until) || !Number.isFinite(saved.since)) return null;
    return { ...saved, journey: saved.journey && parseJourney(JSON.stringify(saved.journey)), cargo: parseStock(JSON.stringify(saved.cargo)) };
  } catch {
    return null;
  }
}

function parseClaim(text: unknown): Claim | null {
  if (typeof text !== 'string') return null;
  try {
    const claim = JSON.parse(text) as Claim;
    return typeof claim.startedAt === 'number' && typeof claim.doneAt === 'number' ? claim : null;
  } catch {
    return null;
  }
}

function parseOrder(text: unknown): Order {
  try {
    const order = JSON.parse(String(text)) as Order;
    if (order.kind === 'relieve') return { kind: 'relieve' };
    if (order.kind === 'escort' && typeof order.of === 'string') return { kind: 'escort', of: order.of };
    if (order.kind === 'patrol' && Array.isArray(order.between) && order.between.length === 2 && order.between.every((id) => typeof id === 'string')) {
      return { kind: 'patrol', between: [order.between[0], order.between[1]] };
    }
  } catch {
    // Anything unreadable is the default.
  }
  return { kind: 'guard' };
}

function parseLivery(text: unknown): Livery {
  try {
    return readLivery(JSON.parse(String(text)));
  } catch {
    return readLivery(null);
  }
}

function parseIds(text: unknown): string[] {
  if (typeof text !== 'string') return [];
  try {
    const ids: unknown = JSON.parse(text);
    return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

function parseNumbers(text: unknown): number[] {
  try {
    const numbers: unknown = JSON.parse(String(text));
    return Array.isArray(numbers) ? numbers.filter((n): n is number => Number.isInteger(n)) : [];
  } catch {
    return [];
  }
}

function parseJourney(text: unknown): Journey | null {
  if (typeof text !== 'string') return null;
  try {
    const journey = JSON.parse(text) as Journey;
    return Array.isArray(journey.stops) && journey.stops.length >= 2 ? journey : null;
  } catch {
    return null;
  }
}

/** Settings from a save, leaving out any that make no sense. */
function parseSettings(state: unknown): Partial<GameSettings> {
  try {
    const { paused, tide, strength, seasons } = JSON.parse(String(state)) as Record<string, unknown>;
    return {
      ...(typeof paused === 'boolean' && { paused }),
      // What was called slow, and was the usual, came before it could keep time by play.
      ...(tide === 'slow' && { tide: 'play' as const }),
      ...((tide === 'off' || tide === 'play' || tide === 'clock' || tide === 'fast') && { tide }),
      ...(TIDE_STRENGTHS.some(({ is }) => is === strength) && { strength: strength as number }),
      ...(typeof seasons === 'boolean' && { seasons }),
    };
  } catch {
    return {};
  }
}

/** Reads something kept as JSON, or null if it makes no sense. */
function parseState<T>(text: unknown, read: (state: Record<string, unknown>) => T | null): T | null {
  try {
    const state: unknown = JSON.parse(String(text));
    return typeof state === 'object' && state !== null ? read(state as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

const readBattlefield = (system: string, wrecks: unknown): Battlefield => ({
  system,
  left: (Array.isArray(wrecks) ? (wrecks as Partial<BattleWreck>[]) : []).flatMap(({ x, y, heading, at, lost, who }) =>
    [x, y, heading, at, lost].every(Number.isFinite) && Array.isArray(who) ? [{ system, x: x!, y: y!, heading: heading!, at: at!, lost: lost!, who: who.map(String) }] : []),
});

const readRegard = (state: Record<string, unknown>): SavedRegard | null =>
  typeof state.player === 'string' && typeof state.pilot === 'string' && typeof state.value === 'number'
    ? { player: state.player, pilot: state.pilot, value: state.value, memories: Array.isArray(state.memories) ? (state.memories as Memory[]) : [], grudge: (state.grudge as Grudge | null | undefined) ?? null, amends: Number(state.amends ?? 0), pact: typeof state.pact === 'number' ? state.pact : null }
    : null;

const readLetter = (state: Record<string, unknown>): SavedLetter | null =>
  typeof state.player === 'string' && typeof state.id === 'number' && typeof state.text === 'string' && typeof state.from === 'string' ? (state as unknown as SavedLetter) : null;

/** What a new galaxy leaves as it is. */
const KEPT_TABLES = new Set(['accounts', 'keys', 'logins', 'deeds', 'alive', 'galaxy', 'seasons', 'story', 'settings', 'lore']);

export class SaveInUse extends Error {}

/** Keeps an open save to this program alone: two servers on one would each undo the other's changes. */
export function holdSave(db: DatabaseSync, file: string): void {
  try {
    db.exec('PRAGMA locking_mode = EXCLUSIVE; PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; BEGIN IMMEDIATE; COMMIT;');
  } catch (error) {
    if (/locked|busy/i.test(String(error))) throw new SaveInUse(`Another game server is already using ${file}. Stop it first.`);
    throw error;
  }
}

/** Writes a copy of an open save to a file that does not exist yet. It holds only what has been committed. */
export function copySave(db: DatabaseSync, file: string): void {
  db.prepare('VACUUM INTO ?').run(file);
}

/** One SQLite file, using the database built into Node. */
export class SqliteStore implements Store {
  /** Set when a save from before there were any Riggers is opened, until it is loaded. */
  private beforeRiggers = false;
  private readonly db: DatabaseSync;
  private readonly statements = new Map<string, StatementSync>();
  /** Whether there are writes that have not been committed. */
  private pending = false;

  constructor(file: string) {
    if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
    this.db = new DatabaseSync(file);
    try {
      holdSave(this.db, file);
    } catch (error) {
      this.db.close();
      throw error;
    }
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS accounts (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        color TEXT NOT NULL,
        token_hash TEXT NOT NULL UNIQUE,
        created_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS ships (
        id TEXT PRIMARY KEY,
        owner TEXT NOT NULL REFERENCES accounts (id),
        at_system TEXT NOT NULL,
        journey TEXT
      );
      CREATE TABLE IF NOT EXISTS holdings (
        system TEXT PRIMARY KEY,
        owner TEXT NOT NULL REFERENCES accounts (id)
      );
    `);
    // Columns added after the first version; files made before then gain them here.
    this.addColumn('accounts', 'credits', 'REAL NOT NULL DEFAULT 0');
    this.addColumn('accounts', 'as_of', 'INTEGER NOT NULL DEFAULT 0');
    this.addColumn('ships', 'claim', 'TEXT');
    this.addColumn('accounts', 'allies', "TEXT NOT NULL DEFAULT '[]'");
    this.addColumn('accounts', 'offers', "TEXT NOT NULL DEFAULT '[]'");
    this.addColumn('holdings', 'defence', 'INTEGER NOT NULL DEFAULT 0');
    this.addColumn('holdings', 'hulls', 'TEXT');
    this.addColumn('accounts', 'capital', 'TEXT');
    this.addColumn('holdings', 'dark_at', 'INTEGER');
    this.addColumn('accounts', 'watch', 'INTEGER');
    this.addColumn('ships', 'standing', 'TEXT');
    // Ships from before fits existed are what they always were: cutters.
    this.addColumn('ships', 'fit', "TEXT NOT NULL DEFAULT 'cutter'");
    this.addColumn('accounts', 'renown', 'REAL NOT NULL DEFAULT 0');
    this.addColumn('accounts', 'tide_renown', 'REAL NOT NULL DEFAULT 0');
    this.addColumn('accounts', 'seen_at', 'INTEGER');
    // Nothing says whether pilots from before this was kept ever did anything, so they are taken to have.
    this.addColumn('accounts', 'acted', 'INTEGER NOT NULL DEFAULT 1');
    this.addColumn('accounts', 'livery', 'TEXT');
    this.addColumn('accounts', 'stock', 'TEXT');
    this.addColumn('accounts', 'raid_due', 'INTEGER');
    this.addColumn('accounts', 'ruin', 'TEXT');
    this.addColumn('accounts', 'troubles', 'TEXT');
    this.addColumn('accounts', 'pirate', 'TEXT');
    this.db.exec('CREATE TABLE IF NOT EXISTS alive (id INTEGER PRIMARY KEY CHECK (id = 1), at INTEGER NOT NULL);');
    this.db.exec('CREATE TABLE IF NOT EXISTS tide (id INTEGER PRIMARY KEY CHECK (id = 1), state TEXT NOT NULL);');
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS rifts (
        id TEXT PRIMARY KEY,
        by_player TEXT NOT NULL,
        with_player TEXT NOT NULL,
        origin TEXT NOT NULL,
        at INTEGER NOT NULL,
        done INTEGER NOT NULL
      );
    `);
    this.db.exec('CREATE TABLE IF NOT EXISTS relics (id TEXT PRIMARY KEY, at_system TEXT NOT NULL, carrier TEXT);');
    this.db.exec('CREATE TABLE IF NOT EXISTS builds (id TEXT PRIMARY KEY, owner TEXT NOT NULL, at_system TEXT NOT NULL, fit TEXT NOT NULL, started_at INTEGER NOT NULL, done_at INTEGER NOT NULL);');
    this.db.exec('CREATE TABLE IF NOT EXISTS wardens (system TEXT PRIMARY KEY, remaining INTEGER NOT NULL);');
    this.db.exec('CREATE TABLE IF NOT EXISTS wild (system TEXT PRIMARY KEY, tide INTEGER NOT NULL, worth INTEGER NOT NULL, breakers INTEGER NOT NULL, taken INTEGER NOT NULL);');
    this.addColumn('wild', 'survivors', 'INTEGER NOT NULL DEFAULT 0');
    this.db.exec('CREATE TABLE IF NOT EXISTS outskirts (system TEXT PRIMARY KEY, gone TEXT NOT NULL, downed TEXT NOT NULL, downed_at INTEGER NOT NULL);');
    this.db.exec('CREATE TABLE IF NOT EXISTS charts (player TEXT NOT NULL, system TEXT NOT NULL, found TEXT NOT NULL, PRIMARY KEY (player, system));');
    this.db.exec('CREATE TABLE IF NOT EXISTS trust (player TEXT NOT NULL, system TEXT NOT NULL, trust INTEGER NOT NULL, PRIMARY KEY (player, system));');
    this.db.exec('CREATE TABLE IF NOT EXISTS damage (ship TEXT PRIMARY KEY, hull REAL, at INTEGER NOT NULL, shaken INTEGER NOT NULL);');
    this.db.exec('CREATE TABLE IF NOT EXISTS chronicle (id INTEGER PRIMARY KEY, at INTEGER NOT NULL, kind TEXT NOT NULL, text TEXT NOT NULL, system TEXT, who TEXT);');
    this.db.exec('CREATE TABLE IF NOT EXISTS colonies (system TEXT PRIMARY KEY, worlds TEXT NOT NULL, guards INTEGER NOT NULL, returns_at INTEGER);');
    // What was kept for whoever was away, until it went into their log.
    this.db.exec('CREATE TABLE IF NOT EXISTS missed (player TEXT PRIMARY KEY, news TEXT NOT NULL);');
    this.db.exec('CREATE TABLE IF NOT EXISTS logs (player TEXT PRIMARY KEY, log TEXT NOT NULL);');
    this.db.exec('CREATE TABLE IF NOT EXISTS lore (player TEXT NOT NULL, relic TEXT NOT NULL, parts TEXT NOT NULL, PRIMARY KEY (player, relic));');
    this.db.exec('CREATE TABLE IF NOT EXISTS deals (player TEXT NOT NULL, system TEXT NOT NULL, until INTEGER NOT NULL, times INTEGER NOT NULL, sent INTEGER NOT NULL, PRIMARY KEY (player, system));');
    this.db.exec('CREATE TABLE IF NOT EXISTS battlefields (system TEXT PRIMARY KEY, wrecks TEXT NOT NULL);');
    this.db.exec('CREATE TABLE IF NOT EXISTS regards (player TEXT NOT NULL, pilot TEXT NOT NULL, state TEXT NOT NULL, PRIMARY KEY (player, pilot));');
    this.db.exec('CREATE TABLE IF NOT EXISTS letters (player TEXT NOT NULL, id INTEGER NOT NULL, state TEXT NOT NULL, PRIMARY KEY (player, id));');
    this.db.exec('CREATE TABLE IF NOT EXISTS minds (player TEXT PRIMARY KEY, mind TEXT NOT NULL);');
    this.db.exec('CREATE TABLE IF NOT EXISTS surveys (player TEXT NOT NULL, system TEXT NOT NULL, bodies TEXT NOT NULL, PRIMARY KEY (player, system));');
    // Nothing says what ships ordered before this was kept cost, so cancelling them gives nothing back.
    this.addColumn('builds', 'paid', 'INTEGER NOT NULL DEFAULT 0');
    this.addColumn('builds', 'locked', 'INTEGER NOT NULL DEFAULT 0');
    this.db.exec('CREATE TABLE IF NOT EXISTS freighters (id TEXT PRIMARY KEY, state TEXT NOT NULL);');
    this.beforeRiggers = this.db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'riggers'").get() === undefined;
    this.db.exec('CREATE TABLE IF NOT EXISTS riggers (id TEXT PRIMARY KEY, state TEXT NOT NULL);');
    this.db.exec('CREATE TABLE IF NOT EXISTS piles (system TEXT PRIMARY KEY, stock TEXT NOT NULL, output TEXT NOT NULL, as_of INTEGER NOT NULL);');
    this.db.exec('CREATE TABLE IF NOT EXISTS signals (id TEXT PRIMARY KEY, state TEXT NOT NULL);');
    this.db.exec('CREATE TABLE IF NOT EXISTS greats (system TEXT PRIMARY KEY, state TEXT NOT NULL);');
    this.db.exec('CREATE TABLE IF NOT EXISTS unrest (system TEXT PRIMARY KEY, state TEXT NOT NULL);');
    this.db.exec('CREATE TABLE IF NOT EXISTS pleas (system TEXT PRIMARY KEY, state TEXT NOT NULL);');
    this.db.exec('CREATE TABLE IF NOT EXISTS sequels (id TEXT PRIMARY KEY, state TEXT NOT NULL);');
    this.db.exec('CREATE TABLE IF NOT EXISTS governors (id TEXT PRIMARY KEY, state TEXT NOT NULL);');
    this.db.exec('CREATE TABLE IF NOT EXISTS story (id INTEGER PRIMARY KEY CHECK (id = 1), state TEXT NOT NULL);');
    this.db.exec('CREATE TABLE IF NOT EXISTS galaxy (id INTEGER PRIMARY KEY CHECK (id = 1), state TEXT NOT NULL);');
    this.db.exec('CREATE TABLE IF NOT EXISTS seasons (n INTEGER PRIMARY KEY, state TEXT NOT NULL);');
    this.db.exec('CREATE TABLE IF NOT EXISTS keys (hash TEXT PRIMARY KEY, player TEXT NOT NULL, made_at INTEGER NOT NULL, seen_at INTEGER NOT NULL);');
    this.db.exec('CREATE TABLE IF NOT EXISTS logins (player TEXT PRIMARY KEY, name TEXT NOT NULL, salt TEXT NOT NULL, hash TEXT NOT NULL, recovery TEXT NOT NULL, made_at INTEGER NOT NULL);');
    this.addColumn('logins', 'admin', 'INTEGER NOT NULL DEFAULT 0');
    this.db.exec('CREATE TABLE IF NOT EXISTS deeds (n INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, by_whom TEXT NOT NULL, what TEXT NOT NULL);');
    this.addColumn('accounts', 'bot', 'TEXT');
    this.addColumn('accounts', 'character', 'TEXT');
    this.addColumn('accounts', 'tally', 'TEXT');
    this.addColumn('accounts', 'trims', "TEXT NOT NULL DEFAULT '[]'");
    this.addColumn('colonies', 'role', 'TEXT');
    this.addColumn('outskirts', 'loot', 'TEXT');
    this.addColumn('outskirts', 'rescuer', 'TEXT');
    this.addColumn('outskirts', 'crew', 'INTEGER');
    this.addColumn('outskirts', 'sorties', "TEXT NOT NULL DEFAULT '[]'");
    this.addColumn('alive', 'wall', 'INTEGER');
    this.addColumn('relics', 'keepers', "TEXT NOT NULL DEFAULT '[]'");
    this.addColumn('relics', 'awake', 'TEXT');
    this.addColumn('relics', 'rests_until', 'INTEGER NOT NULL DEFAULT 0');
    this.db.exec('CREATE TABLE IF NOT EXISTS settings (id INTEGER PRIMARY KEY CHECK (id = 1), state TEXT NOT NULL);');
  }

  private addColumn(table: string, column: string, definition: string): void {
    const columns = this.db.prepare(`PRAGMA table_info(${table})`).all();
    if (!columns.some((row) => row.name === column)) this.db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }

  /** Makes a change, as part of whatever is committed next. */
  private write(sql: string, ...values: SQLInputValue[]): void {
    if (!this.pending) this.db.exec('BEGIN');
    this.pending = true;
    let statement = this.statements.get(sql);
    if (!statement) this.statements.set(sql, (statement = this.db.prepare(sql)));
    statement.run(...values);
  }

  commit(): void {
    if (!this.pending) return;
    this.db.exec('COMMIT');
    this.pending = false;
  }

  /** Writes a copy of the whole save, as it is now, to a file that does not exist yet. */
  copyTo(file: string): void {
    this.commit();
    copySave(this.db, file);
  }

  load(): Saved {
    const accounts = this.db
      .prepare('SELECT id, name, color, token_hash, created_at, credits, as_of, allies, offers, capital, watch, renown, tide_renown, seen_at, acted, livery, stock, raid_due, ruin, troubles, pirate, trims, bot, tally, character FROM accounts ORDER BY created_at')
      .all()
      .map((row) => ({
        id: String(row.id),
        name: String(row.name),
        color: String(row.color),
        tally: parseTally(row.tally),
        livery: parseLivery(row.livery),
        stock: parseStock(row.stock),
        // Pilots from before there were freighters are left alone for a while: see the world.
        raidDue: Number(row.raid_due ?? 0),
        tokenHash: String(row.token_hash),
        createdAt: Number(row.created_at),
        // Those from before this was kept have their time away counted from now.
        seenAt: row.seen_at === null ? Date.now() : Number(row.seen_at),
        acted: Number(row.acted) !== 0,
        credits: Number(row.credits),
        // Accounts from before credits existed start earning from when they were made.
        asOf: Number(row.as_of) || Number(row.created_at),
        allies: parseIds(row.allies),
        offers: parseIds(row.offers),
        capital: typeof row.capital === 'string' ? row.capital : null,
        // Accounts from before watches existed keep watch at the hour they first joined.
        watch: row.watch === null ? Number(row.created_at) : Number(row.watch),
        renown: Number(row.renown),
        tideRenown: Number(row.tide_renown),
        ruin: parseRuin(row.ruin),
        trims: parseIds(row.trims),
        bot: isBotKind(row.bot) ? row.bot : null,
        character: isBotKind(row.bot) && isCharacterId(row.character) ? row.character : null,
        troubles: parseTroubles(row.troubles),
        pirate: parsePirate(row.pirate),
      }));
    const ships = this.db
      .prepare('SELECT id, owner, at_system, journey, claim, standing, fit FROM ships')
      .all()
      .map((row) => ({
        id: String(row.id),
        owner: String(row.owner),
        at: String(row.at_system),
        journey: parseJourney(row.journey),
        claim: parseClaim(row.claim),
        order: parseOrder(row.standing),
        fit: isFit(row.fit) ? row.fit : 'cutter',
      }));
    const builds = this.db
      .prepare('SELECT id, owner, at_system, fit, paid, locked, started_at, done_at FROM builds ORDER BY done_at')
      .all()
      .map((row) => ({
        id: String(row.id),
        owner: String(row.owner),
        at: String(row.at_system),
        fit: isFit(row.fit) ? row.fit : ('cutter' as const),
        paid: Number(row.paid),
        locked: Number(row.locked) !== 0,
        startedAt: Number(row.started_at),
        doneAt: Number(row.done_at),
      }));
    const holdings = this.db
      .prepare('SELECT system, owner, defence, hulls, dark_at FROM holdings')
      .all()
      .map((row) => ({
        system: String(row.system),
        owner: String(row.owner),
        defence: Number(row.defence),
        ...(typeof row.hulls === 'string' && { hulls: parseNumbers(row.hulls) }),
        darkAt: row.dark_at === null ? null : Number(row.dark_at),
      }));
    const rifts = this.db
      .prepare('SELECT id, by_player, with_player, origin, at, done FROM rifts')
      .all()
      .map((row) => ({ id: String(row.id), by: String(row.by_player), with: String(row.with_player), origin: String(row.origin), at: Number(row.at), done: Number(row.done) }));
    let tide: SavedTide | null = null;
    try {
      const row = this.db.prepare('SELECT state FROM tide WHERE id = 1').get();
      if (row) tide = JSON.parse(String(row.state)) as SavedTide;
    } catch {
      // An unreadable Tide is started afresh.
    }
    const known = new Set<string>(RELICS.map((kind) => kind.power));
    const relics = this.db
      .prepare('SELECT id, at_system, carrier, keepers, awake, rests_until FROM relics')
      .all()
      .filter((row) => known.has(String(row.id)))
      .map((row): Relic => ({
        id: String(row.id) as Relic['id'],
        at: String(row.at_system),
        carrier: typeof row.carrier === 'string' ? row.carrier : null,
        keepers: JSON.parse(String(row.keepers)) as Relic['keepers'],
        awake: typeof row.awake === 'string' ? (JSON.parse(row.awake) as Relic['awake']) : null,
        restsUntil: Number(row.rests_until),
      }));
    const chronicle = this.db
      .prepare('SELECT id, at, kind, text, system, who FROM chronicle ORDER BY id DESC LIMIT ?')
      .all(CHRONICLE_KEPT)
      .map((row) => ({
        id: Number(row.id),
        at: Number(row.at),
        kind: String(row.kind) as ChronicleKind,
        text: String(row.text),
        system: typeof row.system === 'string' ? row.system : null,
        who: typeof row.who === 'string' ? row.who : null,
      }))
      .reverse();
    const wardens = this.db
      .prepare('SELECT system, remaining FROM wardens')
      .all()
      .map((row) => ({ system: String(row.system), left: Number(row.remaining) }));
    const wild = this.db
      .prepare('SELECT system, tide, worth, breakers, taken, survivors FROM wild')
      .all()
      .map((row) => ({ system: String(row.system), tide: Number(row.tide), worth: Number(row.worth), breakers: Number(row.breakers), taken: Number(row.taken) !== 0, ...(Number(row.survivors) !== 0 && { survivors: true as const }) }));
    const outskirts = this.db
      .prepare('SELECT system, gone, downed, downed_at, crew, sorties, loot, rescuer FROM outskirts')
      .all()
      .map((row) => ({ system: String(row.system), gone: parseNumbers(row.gone), downed: parseNumbers(row.downed), downedAt: Number(row.downed_at), crew: row.crew === null ? null : Number(row.crew), out: parseNumbers(row.sorties), loot: typeof row.loot === 'string' ? parseStock(row.loot) : null, rescuer: typeof row.rescuer === 'string' ? row.rescuer : null }));
    const charts = this.db
      .prepare('SELECT player, system, found FROM charts')
      .all()
      .map((row) => ({ player: String(row.player), system: String(row.system), found: parseNumbers(row.found) }));
    // Kept in the table that colonies were in.
    const works = this.db
      .prepare('SELECT system, worlds, guards, returns_at, role FROM colonies')
      .all()
      .map((row) => ({ system: String(row.system), works: parseWorks(row.worlds), guards: Number(row.guards), returnsAt: row.returns_at === null ? null : Number(row.returns_at), ...(isRole(row.role) && { role: row.role }) }));
    const freighters = this.db.prepare('SELECT state FROM freighters').all().map((row) => parseFreighter(row.state)).filter((freighter) => freighter !== null);
    const greats = this.db.prepare('SELECT state FROM greats').all().map((row) => parseGreat(row.state)).filter((great) => great !== null);
    const riggers = this.db.prepare('SELECT state FROM riggers').all().map((row) => parseRigger(row.state)).filter((rigger) => rigger !== null);
    const governors = this.db.prepare('SELECT state FROM governors').all().map((row) => parseGovernor(row.state)).filter((governor) => governor !== null);
    const unrest = this.db.prepare('SELECT state FROM unrest').all().map((row) => parseUnrest(row.state)).filter((one) => one !== null);
    const pleas = this.db.prepare('SELECT state FROM pleas').all().map((row) => parsePlea(row.state)).filter((plea) => plea !== null);
    const sequels = this.db.prepare('SELECT state FROM sequels').all().map((row) => parseSequel(row.state)).filter((sequel) => sequel !== null);
    const signals = this.db.prepare('SELECT state FROM signals').all().map((row) => parseSignal(row.state)).filter((signal) => signal !== null);
    const piles = this.db
      .prepare('SELECT system, stock, output, as_of FROM piles')
      .all()
      .map((row) => ({ system: String(row.system), stock: parseStock(row.stock), output: parseStock(row.output), asOf: Number(row.as_of) }));
    const kept = new Map(this.db.prepare('SELECT player, log FROM logs').all().map((row) => [String(row.player), parseLog(row.log)]));
    const logs = [...kept, ...this.db.prepare('SELECT player, news FROM missed').all().map((row): [string, SavedLog] => [String(row.player), parseMissed(row.news)]).filter(([player]) => !kept.has(player))].map(([player, log]) => ({ player, ...log }));
    const lore = this.db
      .prepare('SELECT player, relic, parts FROM lore')
      .all()
      .map((row): SavedLore => ({ player: String(row.player), relic: String(row.relic), parts: JSON.parse(String(row.parts)) as number[] }));
    const states = <T>(sql: string, read: (state: Record<string, unknown>) => T | null): T[] => this.db.prepare(sql).all().flatMap((row) => parseState(row.state, read) ?? []);
    const regards = states('SELECT state FROM regards', readRegard);
    const letters = states('SELECT state FROM letters ORDER BY player, id', readLetter);
    const minds = this.db.prepare('SELECT player, mind FROM minds').all().flatMap((row) => parseState(row.mind, (mind): SavedMind => ({ player: String(row.player), mind })) ?? []);
    const surveys = this.db
      .prepare('SELECT player, system, bodies FROM surveys')
      .all()
      .map((row) => ({ player: String(row.player), system: String(row.system), bodies: parseNumbers(row.bodies) }));
    const deals = this.db
      .prepare('SELECT player, system, until, times, sent FROM deals')
      .all()
      .map((row): SavedDeal => ({ player: String(row.player), system: String(row.system), until: Number(row.until), times: Number(row.times), ...(Number(row.sent) !== 0 && { sent: true }) }));
    const battlefields = this.db.prepare('SELECT system, wrecks FROM battlefields').all().flatMap((row) => parseState(row.wrecks, (wrecks): Battlefield => readBattlefield(String(row.system), wrecks)) ?? []);
    const trust = this.db
      .prepare('SELECT player, system, trust FROM trust')
      .all()
      .map((row) => ({ player: String(row.player), system: String(row.system), trust: Number(row.trust) }));
    const damage = this.db
      .prepare('SELECT ship, hull, at, shaken FROM damage')
      .all()
      .map((row) => ({ ship: String(row.ship), hull: row.hull === null ? null : Number(row.hull), at: Number(row.at), shaken: Number(row.shaken) }));
    const alive = this.db.prepare('SELECT at FROM alive WHERE id = 1').get();
    const keys = this.db.prepare('SELECT hash, player, made_at, seen_at FROM keys').all().map((row) => ({ hash: String(row.hash), player: String(row.player), madeAt: Number(row.made_at), seenAt: Number(row.seen_at) }));
    const logins = this.db.prepare('SELECT player, name, salt, hash, recovery, made_at, admin FROM logins').all().map((row) => ({ player: String(row.player), name: String(row.name), salt: String(row.salt), hash: String(row.hash), recovery: String(row.recovery), madeAt: Number(row.made_at), admin: Number(row.admin) !== 0 }));
    const deeds = this.db.prepare('SELECT at, by_whom, what FROM deeds ORDER BY n DESC LIMIT ?').all(DEEDS_KEPT).reverse().map((row) => ({ at: Number(row.at), by: String(row.by_whom), what: String(row.what) }));
    const { beforeRiggers } = this;
    this.beforeRiggers = false;
    return { beforeRiggers, regards, letters, minds, aliveAt: alive ? Number(alive.at) : null, damage, accounts, keys, logins, deeds, ships, builds, holdings, rifts, tide, relics, chronicle, wardens, wild, unrest, pleas, sequels, outskirts, charts, works, freighters, riggers, piles, signals, governors, greats, surveys, deals, battlefields, lore, logs, trust, story: parseStory(this.db.prepare('SELECT state FROM story WHERE id = 1').get()?.state) };
  }

  saveAccount(account: Account): void {
    this.write(
      `INSERT INTO accounts (id, name, color, token_hash, created_at, credits, as_of, allies, offers, capital, watch, renown, tide_renown, seen_at, acted, livery, stock, raid_due, ruin, troubles, pirate, trims, bot, tally, character) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET name = excluded.name, color = excluded.color, created_at = excluded.created_at, credits = excluded.credits,
         as_of = excluded.as_of, allies = excluded.allies, offers = excluded.offers, capital = excluded.capital, watch = excluded.watch,
         renown = excluded.renown, tide_renown = excluded.tide_renown, seen_at = excluded.seen_at, acted = excluded.acted, livery = excluded.livery, stock = excluded.stock, raid_due = excluded.raid_due, ruin = excluded.ruin, troubles = excluded.troubles, pirate = excluded.pirate, trims = excluded.trims, tally = excluded.tally, bot = excluded.bot, character = excluded.character`,
      account.id, account.name, account.color, account.tokenHash, account.createdAt, account.credits, account.asOf,
      JSON.stringify(account.allies), JSON.stringify(account.offers), account.capital, account.watch, account.renown, account.tideRenown,
      account.seenAt, Number(account.acted), JSON.stringify(account.livery), JSON.stringify(account.stock), Math.round(account.raidDue),
      account.ruin && JSON.stringify(account.ruin), JSON.stringify(account.troubles), account.pirate && JSON.stringify(account.pirate), JSON.stringify(account.trims), account.bot, JSON.stringify(account.tally), account.character,
    );
  }

  deleteAccount(id: string): void {
    this.write('DELETE FROM trust WHERE player = ?', id);
    this.write('DELETE FROM charts WHERE player = ?', id);
    this.write('DELETE FROM surveys WHERE player = ?', id);
    this.write('DELETE FROM deals WHERE player = ?', id);
    this.write('DELETE FROM lore WHERE player = ?', id);
    this.write('DELETE FROM regards WHERE player = ? OR pilot = ?', id, id);
    this.write('DELETE FROM letters WHERE player = ?', id);
    this.write('DELETE FROM minds WHERE player = ?', id);
    this.write('DELETE FROM missed WHERE player = ?', id);
    this.write('DELETE FROM logs WHERE player = ?', id);
    this.write('DELETE FROM accounts WHERE id = ?', id);
  }

  saveKey({ hash, player, madeAt, seenAt }: SavedKey): void {
    this.write('INSERT OR REPLACE INTO keys (hash, player, made_at, seen_at) VALUES (?, ?, ?, ?)', hash, player, Math.round(madeAt), Math.round(seenAt));
  }

  deleteKey(hash: string): void {
    this.write('DELETE FROM keys WHERE hash = ?', hash);
  }

  saveLogin({ player, name, salt, hash, recovery, madeAt, admin }: SavedLogin): void {
    this.write('INSERT OR REPLACE INTO logins (player, name, salt, hash, recovery, made_at, admin) VALUES (?, ?, ?, ?, ?, ?, ?)', player, name, salt, hash, recovery, Math.round(madeAt), Number(admin));
  }

  deleteLogin(player: string): void {
    this.write('DELETE FROM logins WHERE player = ?', player);
  }

  saveDeed({ at, by, what }: AdminDeed): void {
    this.write('INSERT INTO deeds (at, by_whom, what) VALUES (?, ?, ?)', Math.round(at), by, what);
    this.write('DELETE FROM deeds WHERE n <= (SELECT max(n) FROM deeds) - ?', DEEDS_KEPT);
  }

  saveStory(story: SavedStory): void {
    this.write('INSERT OR REPLACE INTO story (id, state) VALUES (1, ?)', JSON.stringify(story));
  }

  galaxy(): GalaxyData | null {
    const row = this.db.prepare('SELECT state FROM galaxy WHERE id = 1').get();
    return row ? validateGalaxy(JSON.parse(String(row.state))) : null;
  }

  past(season: number): PastSeason | null {
    const row = this.db.prepare('SELECT state FROM seasons WHERE n = ?').get(season);
    return row ? (JSON.parse(String(row.state)) as PastSeason) : null;
  }

  /** All of it at once: a server that stops halfway starts again in the old galaxy, with the season still over. */
  turn({ galaxy, past, story, accounts, chronicle }: Turn): void {
    this.commit();
    try {
      this.turnAll({ galaxy, past, story, accounts, chronicle });
    } catch (error) {
      if (this.pending) this.db.exec('ROLLBACK');
      this.pending = false;
      throw error;
    }
  }

  private turnAll({ galaxy, past, story, accounts, chronicle }: Turn): void {
    for (const row of this.db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all()) {
      if (!KEPT_TABLES.has(String(row.name))) this.write(`DELETE FROM "${String(row.name)}"`);
    }
    // In a galaxy that starts again, everybody is as new to it as on their first day.
    if (!past) this.write('DELETE FROM lore');
    if (galaxy) this.write('INSERT OR REPLACE INTO galaxy (id, state) VALUES (1, ?)', JSON.stringify(galaxy));
    if (past) this.write('INSERT OR REPLACE INTO seasons (n, state) VALUES (?, ?)', past.n, JSON.stringify(past));
    if (story) this.saveStory(story);
    else this.write('DELETE FROM story');
    for (const account of accounts) this.saveAccount(account);
    this.saveChronicle(chronicle);
    this.commit();
  }

  saveAlive(at: number): void {
    this.write('INSERT OR REPLACE INTO alive (id, at, wall) VALUES (1, ?, ?)', Math.round(at), Date.now());
  }

  alive(): { at: number; wall: number } | null {
    const row = this.db.prepare('SELECT at, wall FROM alive WHERE id = 1').get();
    if (!row) return null;
    // One that stopped without warning may have counted someone's credits since it last said so.
    const counted = this.db.prepare('SELECT max(as_of) AS at FROM accounts').get();
    const at = Number(row.at);
    // Until the game had a clock of its own the two were the same.
    return { at: Math.max(at, Number(counted?.at ?? 0)), wall: row.wall === null ? at : Number(row.wall) };
  }

  settings(): Partial<GameSettings> {
    return parseSettings(this.db.prepare('SELECT state FROM settings WHERE id = 1').get()?.state);
  }

  saveSettings(settings: Partial<GameSettings>): void {
    this.write('INSERT OR REPLACE INTO settings (id, state) VALUES (1, ?)', JSON.stringify(settings));
  }

  saveShip(ship: Ship): void {
    this.write(
      `INSERT INTO ships (id, owner, at_system, journey, claim, standing, fit) VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET at_system = excluded.at_system, journey = excluded.journey, claim = excluded.claim, standing = excluded.standing, fit = excluded.fit`,
      ship.id, ship.owner, ship.at, ship.journey ? JSON.stringify(ship.journey) : null, ship.claim ? JSON.stringify(ship.claim) : null,
      JSON.stringify(ship.order), ship.fit,
    );
  }

  deleteShip(id: string): void {
    this.write('DELETE FROM ships WHERE id = ?', id);
  }

  saveBuild({ id, owner, at, fit, paid, locked, startedAt, doneAt }: Build): void {
    this.write('INSERT OR REPLACE INTO builds (id, owner, at_system, fit, paid, locked, started_at, done_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', id, owner, at, fit, paid, Number(locked), Math.round(startedAt), Math.round(doneAt));
  }

  deleteBuild(id: string): void {
    this.write('DELETE FROM builds WHERE id = ?', id);
  }

  saveHolding(holding: Holding): void {
    this.write(
      `INSERT INTO holdings (system, owner, defence, hulls, dark_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (system) DO UPDATE SET owner = excluded.owner, defence = excluded.defence, hulls = excluded.hulls, dark_at = excluded.dark_at`,
      holding.system, holding.owner, holding.defence, holding.hulls ? JSON.stringify(holding.hulls) : null, holding.darkAt,
    );
  }

  deleteHolding(system: string): void {
    this.write('DELETE FROM holdings WHERE system = ?', system);
  }

  saveDamage({ ship, hull, at, shaken }: Damage): void {
    this.write('INSERT OR REPLACE INTO damage (ship, hull, at, shaken) VALUES (?, ?, ?, ?)', ship, hull, Math.round(at), Math.round(shaken));
  }

  deleteDamage(ship: string): void {
    this.write('DELETE FROM damage WHERE ship = ?', ship);
  }

  saveTide(tide: SavedTide): void {
    this.write('INSERT INTO tide (id, state) VALUES (1, ?) ON CONFLICT (id) DO UPDATE SET state = excluded.state', JSON.stringify(tide));
  }

  saveRift(rift: SavedRift): void {
    this.write(
      `INSERT INTO rifts (id, by_player, with_player, origin, at, done) VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET done = excluded.done`,
      rift.id, rift.by, rift.with, rift.origin, rift.at, rift.done,
    );
  }

  deleteRift(id: string): void {
    this.write('DELETE FROM rifts WHERE id = ?', id);
  }

  saveWardens(system: string, left: number): void {
    this.write('INSERT INTO wardens (system, remaining) VALUES (?, ?) ON CONFLICT (system) DO UPDATE SET remaining = excluded.remaining', system, left);
  }

  saveRelic(relic: Relic): void {
    this.write(
      `INSERT INTO relics (id, at_system, carrier, keepers, awake, rests_until) VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET at_system = excluded.at_system, carrier = excluded.carrier, keepers = excluded.keepers, awake = excluded.awake, rests_until = excluded.rests_until`,
      relic.id, relic.at, relic.carrier, JSON.stringify(relic.keepers), relic.awake && JSON.stringify(relic.awake), Math.round(relic.restsUntil),
    );
  }

  saveBattlefield({ system, left }: Battlefield): void {
    this.write('INSERT OR REPLACE INTO battlefields (system, wrecks) VALUES (?, ?)', system, JSON.stringify(left));
  }

  saveWild({ system, tide, worth, breakers, taken, survivors }: Wild): void {
    this.write('INSERT OR REPLACE INTO wild (system, tide, worth, breakers, taken, survivors) VALUES (?, ?, ?, ?, ?, ?)', system, tide, worth, breakers, Number(taken), Number(survivors ?? false));
  }

  deleteWild(system: string): void {
    this.write('DELETE FROM wild WHERE system = ?', system);
  }

  saveUnrest(unrest: SavedUnrest): void {
    this.write('INSERT OR REPLACE INTO unrest (system, state) VALUES (?, ?)', unrest.system, JSON.stringify(unrest));
  }

  deleteUnrest(system: string): void {
    this.write('DELETE FROM unrest WHERE system = ?', system);
  }

  savePlea(plea: Plea): void {
    this.write('INSERT OR REPLACE INTO pleas (system, state) VALUES (?, ?)', plea.system, JSON.stringify(plea));
  }

  deletePlea(system: string): void {
    this.write('DELETE FROM pleas WHERE system = ?', system);
  }

  saveSequel(sequel: Sequel): void {
    this.write('INSERT OR REPLACE INTO sequels (id, state) VALUES (?, ?)', sequel.id, JSON.stringify(sequel));
  }

  deleteSequel(id: string): void {
    this.write('DELETE FROM sequels WHERE id = ?', id);
  }

  saveOutskirts({ system, gone, downed, downedAt, crew, out, loot, rescuer }: SavedOutskirts): void {
    this.write('INSERT INTO outskirts (system, gone, downed, downed_at, crew, sorties, loot, rescuer) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (system) DO UPDATE SET gone = excluded.gone, downed = excluded.downed, downed_at = excluded.downed_at, crew = excluded.crew, sorties = excluded.sorties, loot = excluded.loot, rescuer = excluded.rescuer', system, JSON.stringify(gone), JSON.stringify(downed), Math.round(downedAt), crew, JSON.stringify(out), loot && JSON.stringify(loot), rescuer);
  }

  saveChart({ player, system, found }: Chart): void {
    this.write('INSERT INTO charts (player, system, found) VALUES (?, ?, ?) ON CONFLICT (player, system) DO UPDATE SET found = excluded.found', player, system, JSON.stringify(found));
  }

  saveGreat(great: GreatWork): void {
    this.write('INSERT OR REPLACE INTO greats (system, state) VALUES (?, ?)', great.system, JSON.stringify(great));
  }

  deleteGreat(system: string): void {
    this.write('DELETE FROM greats WHERE system = ?', system);
  }

  saveGovernor(governor: Governor): void {
    this.write('INSERT OR REPLACE INTO governors (id, state) VALUES (?, ?)', governor.id, JSON.stringify(governor));
  }

  deleteGovernor(id: string): void {
    this.write('DELETE FROM governors WHERE id = ?', id);
  }

  saveSignal(signal: SavedSignal): void {
    this.write('INSERT OR REPLACE INTO signals (id, state) VALUES (?, ?)', signal.id, JSON.stringify(signal));
  }

  deleteSignal(id: string): void {
    this.write('DELETE FROM signals WHERE id = ?', id);
  }

  saveRigger(rigger: Rigger): void {
    this.write('INSERT OR REPLACE INTO riggers (id, state) VALUES (?, ?)', rigger.id, JSON.stringify(rigger));
  }

  deleteRigger(id: string): void {
    this.write('DELETE FROM riggers WHERE id = ?', id);
  }

  saveFreighter(freighter: Freighter): void {
    this.write('INSERT OR REPLACE INTO freighters (id, state) VALUES (?, ?)', freighter.id, JSON.stringify(freighter));
  }

  deleteFreighter(id: string): void {
    this.write('DELETE FROM freighters WHERE id = ?', id);
  }

  savePile({ system, stock, output, asOf }: Pile): void {
    this.write('INSERT OR REPLACE INTO piles (system, stock, output, as_of) VALUES (?, ?, ?, ?)', system, JSON.stringify(stock), JSON.stringify(output), Math.round(asOf));
  }

  saveWorks({ system, works, guards, returnsAt, role }: Works): void {
    this.write('INSERT OR REPLACE INTO colonies (system, worlds, guards, returns_at, role) VALUES (?, ?, ?, ?, ?)', system, JSON.stringify(works), guards, returnsAt === null ? null : Math.round(returnsAt), role ?? null);
  }

  saveLog({ player, ...log }: SavedLog & { player: string }): void {
    this.write('INSERT OR REPLACE INTO logs (player, log) VALUES (?, ?)', player, JSON.stringify(log));
  }

  saveLore({ player, relic, parts }: SavedLore): void {
    this.write('INSERT OR REPLACE INTO lore (player, relic, parts) VALUES (?, ?, ?)', player, relic, JSON.stringify(parts));
  }

  saveRegard(regard: SavedRegard): void {
    this.write('INSERT OR REPLACE INTO regards (player, pilot, state) VALUES (?, ?, ?)', regard.player, regard.pilot, JSON.stringify(regard));
  }

  saveLetter(letter: SavedLetter): void {
    this.write('INSERT OR REPLACE INTO letters (player, id, state) VALUES (?, ?, ?)', letter.player, letter.id, JSON.stringify(letter));
  }

  deleteLetter(player: string, id: number): void {
    this.write('DELETE FROM letters WHERE player = ? AND id = ?', player, id);
  }

  saveMind({ player, mind }: SavedMind): void {
    this.write('INSERT OR REPLACE INTO minds (player, mind) VALUES (?, ?)', player, JSON.stringify(mind));
  }

  saveSurvey({ player, system, bodies }: SavedSurvey): void {
    this.write('INSERT OR REPLACE INTO surveys (player, system, bodies) VALUES (?, ?, ?)', player, system, JSON.stringify(bodies));
  }

  saveDeal({ player, system, until, times, sent }: SavedDeal): void {
    this.write('INSERT OR REPLACE INTO deals (player, system, until, times, sent) VALUES (?, ?, ?, ?, ?)', player, system, until, times, sent ? 1 : 0);
  }

  deleteDeals(system: string): void {
    this.write('DELETE FROM deals WHERE system = ?', system);
  }

  saveTrust({ player, system, trust }: SavedTrust): void {
    this.write('INSERT INTO trust (player, system, trust) VALUES (?, ?, ?) ON CONFLICT (player, system) DO UPDATE SET trust = excluded.trust', player, system, trust);
  }

  saveChronicle(entry: ChronicleEntry): void {
    this.write('INSERT OR REPLACE INTO chronicle (id, at, kind, text, system, who) VALUES (?, ?, ?, ?, ?, ?)', entry.id, entry.at, entry.kind, entry.text, entry.system, entry.who);
  }

  close(): void {
    this.commit();
    this.db.close();
  }
}
