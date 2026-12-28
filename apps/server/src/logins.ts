import { createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto';
import { PASSWORD_MIN, SIGN_IN_NAME_MIN, cleanName, type AdminStanding, type ErrorCode } from '@galaxy/shared';
import { Tally } from './gate.ts';
import type { SavedKey, SavedLogin, Store } from './store.ts';

// How a player shows which pilot is theirs. Every browser that plays has a key
// of its own, a long random token it presents when it connects. A pilot can
// also be saved under a name and password, which get any other browser a key.
// There is no email here, so a lost password is replaced with a recovery code,
// given once when the pilot is saved. Of all these only hashes are kept.

/** Wrong passwords or codes one address may give in an hour, and for one name from anywhere. */
export const MAX_WRONG_HERE = 10;
export const MAX_WRONG_NAME = 30;
/** Browsers one pilot can be open to. The one longest unused makes way for another. */
export const MAX_KEYS = 12;
/** Passwords waiting to be worked through at once. Each takes a moment, and memory. */
const MAX_WAITING = 20;
const HOUR_MS = 3_600_000;
const COST = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
/** Letters and figures that cannot be taken for one another: 32 of them, so 16 are 80 bits. */
const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
/** Those that anyone would try first. */
const COMMON = new Set(['password', 'password1', 'passw0rd', '12345678', '123456789', '1234567890', '11111111', '00000000', 'qwertyui', 'qwertyuiop', 'qwerty123', 'iloveyou', 'abcd1234', '1q2w3e4r', 'letmein1', 'sunshine', 'princess', 'football', 'baseball', 'superman', 'trustno1', 'longtide', 'thelongtide']);

export const hashToken = (token: string): string => createHash('sha256').update(token).digest('hex');
const newCode = (): string => Array.from({ length: 16 }, (_, i) => (i > 0 && i % 4 === 0 ? '-' : '') + CODE_LETTERS[randomInt(CODE_LETTERS.length)]!).join('');
/** However it is typed: without its dashes, or in small letters. */
const hashCode = (code: string): string => hashToken(code.toUpperCase().replace(/[^A-Z0-9]/g, ''));
const same = (a: string, b: string): boolean => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const nameKey = (name: string): string => name.toLowerCase();

type Failed = { ok: false; code: ErrorCode; message: string };
type Result<T = object> = Promise<({ ok: true } & T) | Failed>;
const fail = (code: ErrorCode, message: string): Failed => ({ ok: false, code, message });
const WRONG = fail('wrong-login', 'That name and password do not go together.');
const BUSY = fail('too-many', 'Too many people are signing in right now. Try again in a moment.');
const SHUT = fail('too-many', 'The game server is stopping. Try again in a moment.');

export class Logins {
  private readonly store: Store;
  private readonly now: () => number;
  private readonly keys = new Map<string, SavedKey>();
  private readonly byName = new Map<string, SavedLogin>();
  private readonly byPlayer = new Map<string, SavedLogin>();
  private readonly wrongHere = new Tally(MAX_WRONG_HERE, HOUR_MS);
  private readonly wrongName = new Tally(MAX_WRONG_NAME, HOUR_MS);
  private waiting = 0;
  private turn: Promise<unknown> = Promise.resolve();
  private closed = false;
  /** The hash of the code that makes the first admin, while there is none. */
  private adminCode: string | null = null;
  /** Told when someone becomes an admin, or stops being one. */
  onAdmin: (player: string) => void = () => {};

  constructor(store: Store, saved: { keys: SavedKey[]; logins: SavedLogin[] }, now: () => number) {
    this.store = store;
    this.now = now;
    for (const key of saved.keys) this.keys.set(key.hash, key);
    for (const login of saved.logins) this.enter(login);
  }

  /** Nothing is written from here on: the save is about to be shut. */
  close(): void {
    this.closed = true;
  }

  // --- Keys ---

  /** Whose key a token is. */
  playerOf(token: string | undefined): string | undefined {
    return token === undefined ? undefined : this.keys.get(hashToken(token))?.player;
  }

  /** Whether a key, by its hash, still opens anything. */
  holds(hash: string): boolean {
    return this.keys.has(hash);
  }

  /** Whether a player has a key at all. */
  hasKey(player: string): boolean {
    return [...this.keys.values()].some((key) => key.player === player);
  }

  newToken(): string {
    return randomBytes(24).toString('base64url');
  }

  /** Makes a key to a pilot for one browser. */
  issue(player: string): string {
    const token = this.newToken();
    this.add(hashToken(token), player);
    return token;
  }

  add(hash: string, player: string): void {
    const now = this.now();
    const theirs = [...this.keys.values()].filter((key) => key.player === player).sort((a, b) => a.seenAt - b.seenAt);
    for (const { hash: oldest } of theirs.slice(0, Math.max(0, theirs.length - MAX_KEYS + 1))) this.drop(oldest);
    const key = { hash, player, madeAt: now, seenAt: now };
    this.keys.set(hash, key);
    this.store.saveKey(key);
  }

  /** Notes that a key has been used. */
  used(token: string): void {
    const key = this.keys.get(hashToken(token));
    if (!key || this.now() - key.seenAt < HOUR_MS) return;
    key.seenAt = this.now();
    this.store.saveKey(key);
  }

  private drop(hash: string): void {
    this.keys.delete(hash);
    this.store.deleteKey(hash);
  }

  private dropAll(player: string, but?: string): void {
    for (const { hash, player: whose } of [...this.keys.values()]) if (whose === player && hash !== but) this.drop(hash);
  }

  // --- Names and passwords ---

  /** The name a pilot is saved under, or null if only their browser can open them. */
  nameOf(player: string): string | null {
    return this.byPlayer.get(player)?.name ?? null;
  }

  // --- Admins ---

  isAdmin(player: string): boolean {
    return this.byPlayer.get(player)?.admin ?? false;
  }

  admins(): number {
    return [...this.byPlayer.values()].filter(({ admin }) => admin).length;
  }

  setAdmin(player: string, on: boolean): void {
    const login = this.byPlayer.get(player);
    if (!login || login.admin === on) return;
    this.save({ ...login, admin: on });
    this.onAdmin(player);
  }

  /** A player's standing: an admin, someone who could still become the first with the code, or neither. */
  standing(player: string): AdminStanding {
    return this.isAdmin(player) ? 'yes' : this.adminCode !== null && this.admins() === 0 ? 'open' : 'no';
  }

  /** A code that makes whoever gives it the first admin, to be shown only where the server runs. Null if there is an admin. */
  offerAdmin(): string | null {
    if (this.admins() > 0) return null;
    const code = newCode();
    this.adminCode = hashCode(code);
    return code;
  }

  /** Makes a player the first admin, if they have the code. It works once. */
  claimAdmin(address: string | null, player: string, code: string): { ok: true } | Failed {
    const login = this.byPlayer.get(player);
    if (!login) return fail('wrong-login', 'Save your pilot first.');
    // Counted apart from passwords, so that neither shuts the other out.
    const name = `admin ${login.name}`;
    const full = this.tried(address, name);
    if (full) return full;
    if (this.standing(player) !== 'open' || !same(hashCode(code), this.adminCode!)) {
      this.gotWrong(address, name);
      return fail('wrong-login', 'That is not the code. It is in the window the game server runs in, and changes each time it starts.');
    }
    this.adminCode = null;
    this.setAdmin(player, true);
    return { ok: true };
  }

  /** How many browsers can open a player. */
  devices(player: string): number {
    return [...this.keys.values()].filter((key) => key.player === player).length;
  }

  /** Has every browser forget a saved player. */
  signOutAll(player: string): void {
    this.dropAll(player);
    this.store.commit();
  }

  /** Forgets a player altogether. */
  forget(player: string): void {
    this.dropAll(player);
    const login = this.byPlayer.get(player);
    if (!login) return;
    this.byPlayer.delete(player);
    this.byName.delete(nameKey(login.name));
    this.store.deleteLogin(player);
  }

  /** Saves a pilot under a name and password. Gives the recovery code, which is never shown again. */
  async secure(player: string, rawName: string, password: string): Result<{ name: string; recovery: string }> {
    const name = cleanName(rawName);
    if (!name || name.length < SIGN_IN_NAME_MIN) return fail('bad-name', `Choose a sign-in name of at least ${SIGN_IN_NAME_MIN} letters or numbers.`);
    const weak = this.weakness(name, password);
    if (weak) return weak;
    const bar = (): Failed | null =>
      this.byPlayer.has(player) ? fail('bad-name', `This pilot is already saved, as ${this.nameOf(player)}.`)
      : this.byName.has(nameKey(name)) ? fail('name-taken', 'Somebody else signs in with that name. Choose another.')
      : null;
    const barred = bar();
    if (barred) return barred;
    const salt = randomBytes(16).toString('hex');
    const hash = await this.stretch(password, salt);
    if (hash === null) return this.closed ? SHUT : BUSY;
    // Someone else may have taken the name meanwhile.
    const late = bar();
    if (late) return late;
    const recovery = newCode();
    this.save({ player, name, salt, hash, recovery: hashCode(recovery), madeAt: this.now(), admin: false });
    return { ok: true, name, recovery };
  }

  /** Gives a key to whoever knows a name and its password. */
  async signIn(address: string | null, rawName: string, password: string): Result<{ token: string; name: string; recovery: null }> {
    const name = cleanName(rawName) ?? '';
    const full = this.tried(address, name);
    if (full) return full;
    const login = this.byName.get(nameKey(name));
    // As long is spent on a name that nobody has, so that the time taken says nothing.
    const hash = await this.stretch(password, login?.salt ?? '00');
    if (hash === null) return this.closed ? SHUT : BUSY;
    if (!login || !same(hash, login.hash) || this.byPlayer.get(login.player) !== login) {
      this.gotWrong(address, name);
      return WRONG;
    }
    const token = this.issue(login.player);
    this.store.commit();
    return { ok: true, token, name: login.name, recovery: null };
  }

  /** Sets a new password with the recovery code, and signs every other browser out. The code is used up, and a new one given. */
  async recover(address: string | null, rawName: string, code: string, password: string): Result<{ token: string; name: string; recovery: string }> {
    const name = cleanName(rawName) ?? '';
    const full = this.tried(address, name);
    if (full) return full;
    const login = this.byName.get(nameKey(name));
    if (!login || !same(hashCode(code), login.recovery)) {
      this.gotWrong(address, name);
      return fail('wrong-login', 'That name and recovery code do not go together.');
    }
    const weak = this.weakness(login.name, password);
    if (weak) return weak;
    const salt = randomBytes(16).toString('hex');
    const hash = await this.stretch(password, salt);
    if (hash === null) return this.closed ? SHUT : BUSY;
    // Used by someone else, or the pilot removed, in the meantime.
    if (this.byPlayer.get(login.player) !== login) return fail('wrong-login', 'That name and recovery code do not go together.');
    const recovery = newCode();
    this.save({ ...login, salt, hash, recovery: hashCode(recovery) });
    this.dropAll(login.player);
    const token = this.issue(login.player);
    this.store.commit();
    return { ok: true, token, name: login.name, recovery };
  }

  /** Changes a password, and signs every browser out but the one with the key given. */
  async change(address: string | null, player: string, key: string, old: string, password: string): Result<{ name: string; recovery: null }> {
    const login = this.byPlayer.get(player);
    if (!login) return fail('wrong-login', 'Save this pilot first.');
    const full = this.tried(address, login.name);
    if (full) return full;
    const weak = this.weakness(login.name, password);
    if (weak) return weak;
    const was = await this.stretch(old, login.salt);
    if (was === null) return this.closed ? SHUT : BUSY;
    if (!same(was, login.hash)) {
      this.gotWrong(address, login.name);
      return fail('wrong-login', 'That is not your password now.');
    }
    const salt = randomBytes(16).toString('hex');
    const hash = await this.stretch(password, salt);
    if (hash === null) return this.closed ? SHUT : BUSY;
    if (this.byPlayer.get(player) !== login || !this.holds(key)) return fail('wrong-login', 'That is not your password now.');
    this.save({ ...login, salt, hash });
    this.dropAll(player, key);
    this.store.commit();
    return { ok: true, name: login.name, recovery: null };
  }

  /** Has one browser forget its pilot. Only one that is saved: nobody could open it again otherwise. */
  signOut(player: string, key: string): { ok: true } | Failed {
    if (!this.byPlayer.has(player)) return fail('wrong-login', 'Save this pilot first, or nobody could open it again.');
    this.drop(key);
    this.store.commit();
    return { ok: true };
  }

  /** A new recovery code for a pilot whose player has lost theirs and their password, for whoever runs the game to pass on. */
  reset(player: string): { name: string; recovery: string } | null {
    const login = this.byPlayer.get(player);
    if (!login) return null;
    const recovery = newCode();
    this.save({ ...login, recovery: hashCode(recovery) });
    return { name: login.name, recovery };
  }

  private enter(login: SavedLogin): void {
    this.byName.set(nameKey(login.name), login);
    this.byPlayer.set(login.player, login);
  }

  private save(login: SavedLogin): void {
    this.enter(login);
    this.store.saveLogin(login);
    this.store.commit();
  }

  private weakness(name: string, password: string): Failed | null {
    const plain = password.normalize('NFKC').toLowerCase();
    if (password.length < PASSWORD_MIN) return fail('bad-password', `Use a password of at least ${PASSWORD_MIN} characters.`);
    if (COMMON.has(plain) || plain === nameKey(name) || new Set(plain).size < 3) return fail('bad-password', 'That password would be guessed at once. Choose another.');
    return null;
  }

  private tried(address: string | null, name: string): Failed | null {
    const now = this.now();
    const full = (address !== null && this.wrongHere.full(address, now)) || this.wrongName.full(nameKey(name), now);
    return full ? fail('too-many', 'Too many wrong tries. Try again in an hour.') : null;
  }

  private gotWrong(address: string | null, name: string): void {
    if (address !== null) this.wrongHere.add(address, this.now());
    this.wrongName.add(nameKey(name), this.now());
  }

  /** Works a password through a slow hash, one at a time and off the game's own thread. Null if there are too many waiting, or the server has stopped. */
  private async stretch(password: string, salt: string): Promise<string | null> {
    if (this.closed || this.waiting >= MAX_WAITING) return null;
    this.waiting++;
    const mine = this.turn.then(() => new Promise<string>((resolve, reject) => {
      scrypt(password.normalize('NFKC'), Buffer.from(salt, 'hex'), 32, COST, (error, made) => (error ? reject(error) : resolve(made.toString('hex'))));
    }));
    this.turn = mine.catch(() => {});
    try {
      const hash = await mine;
      return this.closed ? null : hash;
    } finally {
      this.waiting--;
    }
  }
}
