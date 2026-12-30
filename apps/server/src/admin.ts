import type { IncomingMessage, ServerResponse } from 'node:http';
import { ANNOUNCE_MAX, BOT_INFO, isBotKind, TIDE_STRENGTHS, tideTime, type AdminReport, type AdminRequest, type Tide } from '@galaxy/shared';
import { GameClock } from './clock.ts';
import type { Controls } from './controls.ts';
import { MAX_WRONG, Tally, sameSecret, type Gate } from './gate.ts';
import type { Outcome, World } from './world.ts';

// What whoever looks after the game can see and do, over HTTP. Each request
// carries either the key to an admin's pilot, as the dashboard sends it from
// the browser they play in, or the server's own key if it was given one, as
// scripts/pilots.ts does. Neither is a cookie, so no other site can use them.

export const MIN_KEY_LENGTH = 16;
const MAX_BODY_BYTES = 4096;
/** Stretches of time the longest pause is kept for, and how many of them. */
const MINUTE_MS = 60_000;
const MINUTES = 10;

function parse(body: string): AdminRequest | null {
  try {
    const { action, id, name, on, text, tide, strength, kind } = JSON.parse(body) as Record<string, unknown>;
    if (action === 'backup' || action === 'surge' || action === 'restart') return { action };
    if (action === 'pause' || action === 'seasons') return typeof on === 'boolean' ? { action, on } : null;
    if (action === 'tide') return (tide === 'off' || tide === 'play' || tide === 'clock' || tide === 'fast') && typeof strength === 'number' ? { action, tide, strength } : null;
    if (action === 'bot') return isBotKind(kind) ? { action, kind } : null;
    if (action === 'announce') return typeof text === 'string' && text.trim() !== '' && text.length <= ANNOUNCE_MAX ? { action, text } : null;
    if (typeof id !== 'string') return null;
    if (action === 'remove' || action === 'reset' || action === 'signout') return { action, id };
    if (action === 'admin') return typeof on === 'boolean' ? { action, id, on } : null;
    return action === 'rename' && typeof name === 'string' ? { action, id, name } : null;
  } catch {
    return null;
  }
}

/** What only the program that runs the server knows. */
export interface Host {
  invited: boolean;
  keepDays: number | null;
  backups: () => { last: number | null; count: number };
  backUp: () => void;
  /** The clock the game goes by, and what an admin can change about the game. */
  clock?: GameClock;
  controls?: Controls;
}

/** What the Tide is doing, for someone who may want to change it. */
function tideNow({ n, origin, tremorAt, startAt, still }: Tide, clock: number): NonNullable<AdminReport['game']>['tideNow'] {
  if (tremorAt >= Number.MAX_SAFE_INTEGER) return { n, doing: 'none', ms: 0 };
  const now = tideTime({ still }, clock);
  if (origin === null) return { n, doing: 'calm', ms: Math.max(0, tremorAt - now) };
  return { n, doing: startAt > now ? 'coming' : 'striking', ms: Math.max(0, startAt - now) };
}

const no = (message: string): Outcome => ({ ok: false, code: 'unknown-player', message });

export class Admin {
  private readonly wrong = new Tally(MAX_WRONG, 3_600_000);
  private readonly world: World;
  private readonly gate: Gate;
  private readonly key: string | null;
  private readonly host: Host | null;
  private readonly startedAt = Date.now();
  /** The longest pause in each of the last minutes. */
  private pauses: { minute: number; ms: number }[] = [];
  /** How many connections there are, and closes those that may no longer play. The server sets both. */
  connections: () => number = () => 0;
  turnOut: () => void = () => {};

  constructor(world: World, gate: Gate, key: string | null = null, host: Host | null = null) {
    if (key !== null && key.length < MIN_KEY_LENGTH) throw new Error(`ADMIN_KEY must be at least ${MIN_KEY_LENGTH} characters long.`);
    this.world = world;
    this.gate = gate;
    this.key = key;
    this.host = host;
  }

  /** Notes how long the game stood still for. */
  paused(ms: number): void {
    const minute = Math.floor(Date.now() / MINUTE_MS);
    const last = this.pauses.at(-1);
    if (last?.minute === minute) last.ms = Math.max(last.ms, ms);
    else this.pauses = [...this.pauses, { minute, ms }].filter((pause) => pause.minute > minute - MINUTES);
  }

  handle(request: IncomingMessage, response: ServerResponse): void {
    const answer = (status: number, body: unknown) => {
      response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
      response.end(`${JSON.stringify(body)}\n`);
    };
    const from = this.gate.addressOf(request) ?? 'here';
    const now = Date.now();
    if (this.wrong.full(from, now)) return answer(429, { message: 'Too many wrong keys. Try again in an hour.' });
    const given = /^Bearer (.+)$/.exec(request.headers.authorization ?? '')?.[1];
    const who = given === undefined ? null : this.whoHas(given);
    if (!who) {
      // Someone's own key to their pilot is no guess at anybody else's.
      if (given === undefined || !this.world.knows(given)) this.wrong.add(from, now);
      return answer(401, { message: 'Only an admin of this galaxy can do that.' });
    }
    if (request.method === 'GET') return answer(200, this.report(who.login));
    if (request.method !== 'POST') return answer(405, { message: 'Only GET and POST are answered here.' });

    let body = '';
    request.setEncoding('utf8');
    request.on('data', (part: string) => {
      body += part;
      if (body.length > MAX_BODY_BYTES) request.destroy();
    });
    request.on('end', () => {
      const asked = parse(body);
      if (!asked) return answer(400, { message: 'That request could not be read.' });
      // They may have been signed out, or no longer be an admin, since the request began.
      if (!this.whoHas(given!)) return answer(401, { message: 'Only an admin of this galaxy can do that.' });
      try {
        const { outcome, more, after } = this.carryOut(asked, who.login);
        // Some things close this very connection.
        if (outcome.ok && after) response.on('finish', () => setImmediate(after));
        answer(outcome.ok ? 200 : 409, outcome.ok ? { ok: true, ...more } : { message: outcome.message });
      } catch (error) {
        console.error('An admin asked for something that could not be done.', error);
        answer(500, { message: 'That went wrong. The server has said why where it runs.' });
      }
    });
  }

  /** Whose a key is: an admin's, by the name they sign in with, or the server's own (null). */
  private whoHas(key: string): { login: string | null } | null {
    if (this.key !== null && sameSecret(key, this.key)) return { login: null };
    const { logins } = this.world;
    const player = logins.playerOf(key);
    return player !== undefined && logins.isAdmin(player) ? { login: logins.nameOf(player) } : null;
  }

  private report(you: string | null): AdminReport {
    const { galaxy, pilots, deeds } = this.world.overview();
    const { clock = new GameClock(), controls } = this.host ?? {};
    const minute = Math.floor(Date.now() / MINUTE_MS);
    return {
      now: Date.now(), you, galaxy, deeds,
      // The game does not count time it stood still, so neither does how long ago they were here.
      pilots: pilots.map((pilot) => ({ ...pilot, seenAt: clock.onWall(pilot.seenAt), createdAt: clock.onWall(pilot.createdAt) })),
      game: controls ? { ...controls.settings(), tideNow: tideNow(this.world.snapshot().tide, clock.now()), reopens: controls.canReopen } : null,
      server: {
        startedAt: this.startedAt,
        connections: this.connections(),
        longestMs: Math.max(0, ...this.pauses.filter((pause) => pause.minute > minute - MINUTES).map(({ ms }) => ms)),
        memoryMb: Math.round(process.memoryUsage().rss / 2 ** 20),
        invited: this.host?.invited ?? false,
        keepDays: this.host?.keepDays ?? null,
        backups: this.host?.backups() ?? null,
      },
    };
  }

  private carryOut(asked: AdminRequest, login: string | null): { outcome: Outcome; more?: object; after?: () => void } {
    const { world } = this;
    const { logins } = world;
    const by = login ?? 'The server key';
    const done = (what: string, more?: object) => (world.keepDeed({ at: Date.now(), by, what }), { outcome: { ok: true } as Outcome, more });
    if (asked.action === 'backup') {
      if (!this.host) return { outcome: no('No copies of the save are made here.') };
      this.host.backUp();
      return done('Backed up the save.');
    }
    if (asked.action === 'pause' || asked.action === 'tide' || asked.action === 'surge' || asked.action === 'seasons' || asked.action === 'restart') {
      const controls = this.host?.controls;
      if (!controls) return { outcome: no('This game cannot be changed from here.') };
      const { paused, tide, strength, seasons } = controls.settings();
      switch (asked.action) {
        case 'pause':
          return paused === asked.on ? { outcome: { ok: true } } : (controls.pause(asked.on), done(asked.on ? 'Paused the game.' : 'Let the game go on.'));
        case 'tide': {
          if (tide === asked.tide && strength === asked.strength) return { outcome: { ok: true } };
          const outcome = controls.tide(asked.tide, asked.strength);
          const named = TIDE_STRENGTHS.find(({ is }) => is === asked.strength)?.name.toLowerCase();
          return outcome.ok ? done(asked.tide === 'off' ? 'Turned the Tide off.' : `Set the Tide to come ${{ play: 'by play', clock: 'by the clock', fast: 'fast' }[asked.tide]}, and its strength to ${named}.`) : { outcome };
        }
        case 'surge': {
          const outcome = controls.surge();
          return outcome.ok ? done('Sent a Tide.') : { outcome };
        }
        default: {
          if (!controls.canReopen) return { outcome: no('This game has neither seasons nor a way to start again.') };
          if (asked.action === 'restart') return { ...done('Started the galaxy again from the beginning.'), after: controls.restart() };
          return asked.on === seasons ? { outcome: { ok: true } } : { ...done(asked.on ? 'Turned seasons on.' : 'Turned seasons off.'), after: controls.seasons(asked.on) };
        }
      }
    }
    if (asked.action === 'bot') {
      const outcome = world.addBot(asked.kind);
      return outcome.ok ? done(`Added a computer pilot: ${world.roster().at(-1)!.name}, ${BOT_INFO[asked.kind].name.toLowerCase()}.`) : { outcome };
    }
    if (asked.action === 'announce') {
      const text = asked.text.replace(/\s+/g, ' ').trim();
      world.announce(`From the admin: ${text}`);
      return done(`Told everyone: "${text}"`);
    }

    const pilot = world.roster().find(({ id }) => id === asked.id);
    if (!pilot) return { outcome: no('There is no such pilot.') };
    const { id, name } = pilot;
    switch (asked.action) {
      case 'remove': {
        if (logins.isAdmin(id)) return { outcome: no(`${name} is an admin. Take that away first.`) };
        const outcome = world.remove(id);
        return outcome.ok ? done(`Removed ${name}.`) : { outcome };
      }
      case 'rename': {
        const outcome = world.rename(id, asked.name);
        if (!outcome.ok) return { outcome };
        const now = world.roster().find((other) => other.id === id)!.name;
        world.onNews(id, `Your pilot has been renamed ${now} by whoever runs this galaxy.`);
        return done(`Renamed ${name} to ${now}.`);
      }
      case 'reset': {
        // Another admin's code would open everything an admin can do.
        if (logins.isAdmin(id) && login !== null && logins.nameOf(id) !== login) return { outcome: no(`${name} is an admin, whose code only they or the server's own key can replace.`) };
        const reset = logins.reset(id);
        return reset ? done(`Gave ${name} a new recovery code.`, reset) : { outcome: no('That pilot is not saved under a name, so there is nothing to reset.') };
      }
      case 'signout': {
        if (logins.nameOf(id) === null) return { outcome: no(`${name} is not saved, and could not be opened again.`) };
        logins.signOutAll(id);
        this.turnOut();
        return done(`Signed ${name} out everywhere.`);
      }
      case 'admin': {
        if (logins.nameOf(id) === null) return { outcome: no(`${name} must be saved under a sign-in name first.`) };
        if (logins.isAdmin(id) === asked.on) return { outcome: { ok: true } };
        // Otherwise nobody could look after the game until it is started again.
        if (!asked.on && logins.admins() === 1) return { outcome: no('This is the only admin. Make someone else one first.') };
        logins.setAdmin(id, asked.on);
        return done(asked.on ? `Made ${name} an admin.` : `${name} is no longer an admin.`);
      }
    }
  }
}
