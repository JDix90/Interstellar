import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { RELICS, isFit, type Build, type ChronicleEntry, type ChronicleKind, type Claim, type Holding, type Journey, type Order, type Relic, type Rift, type Ship, type Tide, type Trust, type Wild } from '@galaxy/shared';

/** A saved player. The token itself is never stored, only its hash. */
export interface Account {
  id: string;
  name: string;
  color: string;
  tokenHash: string;
  createdAt: number;
  /** Credits held at the moment `asOf`; see creditsAt() in the shared rules. */
  credits: number;
  asOf: number;
  renown: number;
  tideRenown: number;
  /** A server time at which one of this player's watches begins. */
  watch: number;
  /** The system this player's supply runs from, or null. */
  capital: string | null;
  /** Ids of allied players. The world keeps this mutual. */
  allies: string[];
  /** Ids of players this one has offered an alliance to. */
  offers: string[];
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

export interface Saved {
  trust: SavedTrust[];
  outskirts: SavedOutskirts[];
  charts: Chart[];
  tide: Tide | null;
  accounts: Account[];
  ships: Ship[];
  builds: Build[];
  holdings: Holding[];
  rifts: SavedRift[];
  relics: Relic[];
  /** Wardens left at systems where that differs from what the map seeds. */
  wardens: { system: string; left: number }[];
  wild: Wild[];
  /** The latest entries of the chronicle, oldest first. */
  chronicle: ChronicleEntry[];
}

/**
 * Where game state is kept between runs. The world holds everything in memory
 * and writes each change through; it reads only once, at start-up. Swapping
 * SQLite for Postgres means writing one more class with these methods.
 */
export interface Store {
  load(): Saved;
  saveAccount(account: Account): void;
  saveShip(ship: Ship): void;
  deleteShip(id: string): void;
  saveBuild(build: Build): void;
  deleteBuild(id: string): void;
  saveHolding(holding: Holding): void;
  deleteHolding(system: string): void;
  saveTide(tide: Tide): void;
  saveRift(rift: SavedRift): void;
  deleteRift(id: string): void;
  saveRelic(relic: Relic): void;
  saveWardens(system: string, left: number): void;
  saveWild(wild: Wild): void;
  deleteWild(system: string): void;
  saveOutskirts(outskirts: SavedOutskirts): void;
  saveChart(chart: Chart): void;
  saveTrust(trust: SavedTrust): void;
  saveChronicle(entry: ChronicleEntry): void;
  close(): void;
}

/** How much of the chronicle is read back at start-up. All of it stays saved. */
export const CHRONICLE_KEPT = 200;

/** Keeps nothing between runs. For tests. */
export class MemoryStore implements Store {
  readonly accounts = new Map<string, Account>();
  readonly ships = new Map<string, Ship>();
  readonly builds = new Map<string, Build>();
  readonly holdings = new Map<string, Holding>();
  readonly rifts = new Map<string, SavedRift>();
  readonly relics = new Map<string, Relic>();
  readonly wardens = new Map<string, number>();
  readonly wild = new Map<string, Wild>();
  readonly outskirts = new Map<string, SavedOutskirts>();
  readonly charts = new Map<string, Chart>();
  readonly trust = new Map<string, SavedTrust>();
  readonly chronicle: ChronicleEntry[] = [];
  tide: Tide | null = null;

  load(): Saved {
    return {
      accounts: [...this.accounts.values()].map((account) => structuredClone(account)),
      ships: [...this.ships.values()].map((ship) => structuredClone(ship)),
      builds: [...this.builds.values()].map((build) => ({ ...build })),
      holdings: [...this.holdings.values()].map((holding) => ({ ...holding })),
      rifts: [...this.rifts.values()].map((rift) => ({ ...rift })),
      relics: [...this.relics.values()].map((relic) => ({ ...relic })),
      wardens: [...this.wardens].map(([system, left]) => ({ system, left })),
      wild: [...this.wild.values()].map((wild) => ({ ...wild })),
      outskirts: [...this.outskirts.values()].map((outskirts) => structuredClone(outskirts)),
      charts: [...this.charts.values()].map((chart) => structuredClone(chart)),
      trust: [...this.trust.values()].map((trust) => ({ ...trust })),
      chronicle: this.chronicle.slice(-CHRONICLE_KEPT).map((entry) => ({ ...entry })),
      tide: this.tide && structuredClone(this.tide),
    };
  }

  saveAccount(account: Account): void {
    this.accounts.set(account.id, structuredClone(account));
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

  saveTide(tide: Tide): void {
    this.tide = structuredClone(tide);
  }

  saveRift(rift: SavedRift): void {
    const { id, by, with: other, origin, at, done } = rift;
    this.rifts.set(id, { id, by, with: other, origin, at, done });
  }

  deleteRift(id: string): void {
    this.rifts.delete(id);
  }

  saveRelic({ id, at, carrier }: Relic): void {
    this.relics.set(id, { id, at, carrier });
  }

  saveWardens(system: string, left: number): void {
    this.wardens.set(system, left);
  }

  saveWild(wild: Wild): void {
    this.wild.set(wild.system, { ...wild });
  }

  deleteWild(system: string): void {
    this.wild.delete(system);
  }

  saveOutskirts(outskirts: SavedOutskirts): void {
    this.outskirts.set(outskirts.system, structuredClone(outskirts));
  }

  saveChart(chart: Chart): void {
    this.charts.set(`${chart.player}|${chart.system}`, structuredClone(chart));
  }

  saveTrust(trust: SavedTrust): void {
    this.trust.set(`${trust.player}|${trust.system}`, { ...trust });
  }

  saveChronicle(entry: ChronicleEntry): void {
    this.chronicle.push({ ...entry });
  }

  close(): void {}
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
    if (order.kind === 'patrol' && Array.isArray(order.between) && order.between.length === 2 && order.between.every((id) => typeof id === 'string')) {
      return { kind: 'patrol', between: [order.between[0], order.between[1]] };
    }
  } catch {
    // Anything unreadable is the default.
  }
  return { kind: 'guard' };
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

/** One SQLite file, using the database built into Node. */
export class SqliteStore implements Store {
  private readonly db: DatabaseSync;

  constructor(file: string) {
    if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
    this.db = new DatabaseSync(file);
    this.db.exec(`
      PRAGMA journal_mode = WAL;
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
    this.db.exec('CREATE TABLE IF NOT EXISTS outskirts (system TEXT PRIMARY KEY, gone TEXT NOT NULL, downed TEXT NOT NULL, downed_at INTEGER NOT NULL);');
    this.db.exec('CREATE TABLE IF NOT EXISTS charts (player TEXT NOT NULL, system TEXT NOT NULL, found TEXT NOT NULL, PRIMARY KEY (player, system));');
    this.db.exec('CREATE TABLE IF NOT EXISTS trust (player TEXT NOT NULL, system TEXT NOT NULL, trust INTEGER NOT NULL, PRIMARY KEY (player, system));');
    this.db.exec('CREATE TABLE IF NOT EXISTS chronicle (id INTEGER PRIMARY KEY, at INTEGER NOT NULL, kind TEXT NOT NULL, text TEXT NOT NULL, system TEXT, who TEXT);');
  }

  private addColumn(table: string, column: string, definition: string): void {
    const columns = this.db.prepare(`PRAGMA table_info(${table})`).all();
    if (!columns.some((row) => row.name === column)) this.db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }

  load(): Saved {
    const accounts = this.db
      .prepare('SELECT id, name, color, token_hash, created_at, credits, as_of, allies, offers, capital, watch, renown, tide_renown FROM accounts ORDER BY created_at')
      .all()
      .map((row) => ({
        id: String(row.id),
        name: String(row.name),
        color: String(row.color),
        tokenHash: String(row.token_hash),
        createdAt: Number(row.created_at),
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
      .prepare('SELECT id, owner, at_system, fit, started_at, done_at FROM builds')
      .all()
      .map((row) => ({
        id: String(row.id),
        owner: String(row.owner),
        at: String(row.at_system),
        fit: isFit(row.fit) ? row.fit : ('cutter' as const),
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
    let tide: Tide | null = null;
    try {
      const row = this.db.prepare('SELECT state FROM tide WHERE id = 1').get();
      if (row) tide = JSON.parse(String(row.state)) as Tide;
    } catch {
      // An unreadable Tide is started afresh.
    }
    const known = new Set<string>(RELICS.map((kind) => kind.power));
    const relics = this.db
      .prepare('SELECT id, at_system, carrier FROM relics')
      .all()
      .filter((row) => known.has(String(row.id)))
      .map((row) => ({ id: String(row.id) as Relic['id'], at: String(row.at_system), carrier: typeof row.carrier === 'string' ? row.carrier : null }));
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
      .prepare('SELECT system, tide, worth, breakers, taken FROM wild')
      .all()
      .map((row) => ({ system: String(row.system), tide: Number(row.tide), worth: Number(row.worth), breakers: Number(row.breakers), taken: Number(row.taken) !== 0 }));
    const outskirts = this.db
      .prepare('SELECT system, gone, downed, downed_at FROM outskirts')
      .all()
      .map((row) => ({ system: String(row.system), gone: parseNumbers(row.gone), downed: parseNumbers(row.downed), downedAt: Number(row.downed_at) }));
    const charts = this.db
      .prepare('SELECT player, system, found FROM charts')
      .all()
      .map((row) => ({ player: String(row.player), system: String(row.system), found: parseNumbers(row.found) }));
    const trust = this.db
      .prepare('SELECT player, system, trust FROM trust')
      .all()
      .map((row) => ({ player: String(row.player), system: String(row.system), trust: Number(row.trust) }));
    return { accounts, ships, builds, holdings, rifts, tide, relics, chronicle, wardens, wild, outskirts, charts, trust };
  }

  saveAccount(account: Account): void {
    this.db
      .prepare(
        `INSERT INTO accounts (id, name, color, token_hash, created_at, credits, as_of, allies, offers, capital, watch, renown, tide_renown) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (id) DO UPDATE SET name = excluded.name, color = excluded.color, credits = excluded.credits,
           as_of = excluded.as_of, allies = excluded.allies, offers = excluded.offers, capital = excluded.capital, watch = excluded.watch,
           renown = excluded.renown, tide_renown = excluded.tide_renown`,
      )
      .run(
        account.id, account.name, account.color, account.tokenHash, account.createdAt, account.credits, account.asOf,
        JSON.stringify(account.allies), JSON.stringify(account.offers), account.capital, account.watch, account.renown, account.tideRenown,
      );
  }

  saveShip(ship: Ship): void {
    this.db
      .prepare(
        `INSERT INTO ships (id, owner, at_system, journey, claim, standing, fit) VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (id) DO UPDATE SET at_system = excluded.at_system, journey = excluded.journey, claim = excluded.claim, standing = excluded.standing, fit = excluded.fit`,
      )
      .run(
        ship.id, ship.owner, ship.at, ship.journey ? JSON.stringify(ship.journey) : null, ship.claim ? JSON.stringify(ship.claim) : null,
        JSON.stringify(ship.order), ship.fit,
      );
  }

  deleteShip(id: string): void {
    this.db.prepare('DELETE FROM ships WHERE id = ?').run(id);
  }

  saveBuild({ id, owner, at, fit, startedAt, doneAt }: Build): void {
    this.db
      .prepare('INSERT OR REPLACE INTO builds (id, owner, at_system, fit, started_at, done_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(id, owner, at, fit, Math.round(startedAt), Math.round(doneAt));
  }

  deleteBuild(id: string): void {
    this.db.prepare('DELETE FROM builds WHERE id = ?').run(id);
  }

  saveHolding(holding: Holding): void {
    this.db
      .prepare(
        `INSERT INTO holdings (system, owner, defence, hulls, dark_at) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (system) DO UPDATE SET owner = excluded.owner, defence = excluded.defence, hulls = excluded.hulls, dark_at = excluded.dark_at`,
      )
      .run(holding.system, holding.owner, holding.defence, holding.hulls ? JSON.stringify(holding.hulls) : null, holding.darkAt);
  }

  deleteHolding(system: string): void {
    this.db.prepare('DELETE FROM holdings WHERE system = ?').run(system);
  }

  saveTide(tide: Tide): void {
    this.db
      .prepare('INSERT INTO tide (id, state) VALUES (1, ?) ON CONFLICT (id) DO UPDATE SET state = excluded.state')
      .run(JSON.stringify(tide));
  }

  saveRift(rift: SavedRift): void {
    this.db
      .prepare(
        `INSERT INTO rifts (id, by_player, with_player, origin, at, done) VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT (id) DO UPDATE SET done = excluded.done`,
      )
      .run(rift.id, rift.by, rift.with, rift.origin, rift.at, rift.done);
  }

  deleteRift(id: string): void {
    this.db.prepare('DELETE FROM rifts WHERE id = ?').run(id);
  }

  saveWardens(system: string, left: number): void {
    this.db.prepare('INSERT INTO wardens (system, remaining) VALUES (?, ?) ON CONFLICT (system) DO UPDATE SET remaining = excluded.remaining').run(system, left);
  }

  saveRelic(relic: Relic): void {
    this.db
      .prepare('INSERT INTO relics (id, at_system, carrier) VALUES (?, ?, ?) ON CONFLICT (id) DO UPDATE SET at_system = excluded.at_system, carrier = excluded.carrier')
      .run(relic.id, relic.at, relic.carrier);
  }

  saveWild({ system, tide, worth, breakers, taken }: Wild): void {
    this.db.prepare('INSERT OR REPLACE INTO wild (system, tide, worth, breakers, taken) VALUES (?, ?, ?, ?, ?)').run(system, tide, worth, breakers, Number(taken));
  }

  deleteWild(system: string): void {
    this.db.prepare('DELETE FROM wild WHERE system = ?').run(system);
  }

  saveOutskirts({ system, gone, downed, downedAt }: SavedOutskirts): void {
    this.db
      .prepare('INSERT INTO outskirts (system, gone, downed, downed_at) VALUES (?, ?, ?, ?) ON CONFLICT (system) DO UPDATE SET gone = excluded.gone, downed = excluded.downed, downed_at = excluded.downed_at')
      .run(system, JSON.stringify(gone), JSON.stringify(downed), Math.round(downedAt));
  }

  saveChart({ player, system, found }: Chart): void {
    this.db
      .prepare('INSERT INTO charts (player, system, found) VALUES (?, ?, ?) ON CONFLICT (player, system) DO UPDATE SET found = excluded.found')
      .run(player, system, JSON.stringify(found));
  }

  saveTrust({ player, system, trust }: SavedTrust): void {
    this.db
      .prepare('INSERT INTO trust (player, system, trust) VALUES (?, ?, ?) ON CONFLICT (player, system) DO UPDATE SET trust = excluded.trust')
      .run(player, system, trust);
  }

  saveChronicle(entry: ChronicleEntry): void {
    this.db
      .prepare('INSERT OR REPLACE INTO chronicle (id, at, kind, text, system, who) VALUES (?, ?, ?, ?, ?, ?)')
      .run(entry.id, entry.at, entry.kind, entry.text, entry.system, entry.who);
  }

  close(): void {
    this.db.close();
  }
}
