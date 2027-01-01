import { createServer, type IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';
import { WebSocketServer, type WebSocket } from 'ws';
import {
  ADMIN_PATH,
  MAX_CLIENT_MESSAGE_BYTES,
  PROTOCOL_VERSION,
  governorSeenBy,
  parseClientMessage,
  type ClientMessage,
  type ErrorCode,
  type ServerMessage,
} from '@galaxy/shared';
import type { Admin } from './admin.ts';
import type { Bots } from './bots.ts';
import { GameClock } from './clock.ts';
import { Gate } from './gate.ts';
import { hashToken } from './logins.ts';
import { MAP_PATH, servePage, type Page } from './page.ts';
import type { Outcome, World } from './world.ts';

const HELLO_TIMEOUT_MS = 5000;
const HEARTBEAT_MS = 30_000;
const MAX_CONNECTIONS = 500;
/** A connection with more than this waiting to be sent has stopped listening. In bytes. */
const MAX_WAITING = 4_000_000;
/** A tick longer than this is felt as the game standing still, so whoever runs the server is told of it. */
const STILL_MS = 1000;
/** Each connection may send this many messages a second, with a burst allowed: orders to a whole fleet go out one for each ship. */
const RATE_PER_SECOND = 25;
const RATE_BURST = 120;

/** What can be done while the game is paused: nothing that changes anything in it. */
const LOOKING = new Set<ClientMessage['type']>(['view', 'rename', 'paint']);

export interface ServerOptions {
  world: World;
  port: number;
  host: string;
  /** Web pages allowed to connect besides any served from the server's own address, as origins such as http://localhost:5173. */
  allowedOrigins: string[];
  /** The built page, if this server is to deliver that too. */
  page?: Page;
  /** The map this is played on, for pages that come from elsewhere: see mapPage(). */
  map?: Page;
  /** Who may come in. Without one, anyone may, within the limits for each address. */
  gate?: Gate;
  /** Has the pilots the computer plays think, if there can be any. */
  bots?: Bots;
  /** What whoever runs the game can do, if anything. */
  admin?: Admin;
  /** The clock the world goes by. It can be paused, and then takes no orders. */
  clock?: GameClock;
  /** How often arrivals are settled, in milliseconds. */
  tickMs?: number;
  /** Told when the game has stood still. */
  onStill?: (text: string) => void;
}

export interface RunningServer {
  port: number;
  close(): Promise<void>;
}

interface Session {
  /** Tells this connection from any other that the same player has open. */
  device: string;
  playerId: string | null;
  /** The hash of the key it came in with, and the system it is showing. */
  key: string | null;
  viewing: string | null;
  /** Whether a password of its is being worked through: one at a time. */
  asking: boolean;
  alive: boolean;
  /** Messages this connection may still send right now. */
  allowance: number;
  refilledAt: number;
}

/** Whether a page came from the address it is now connecting to. */
function sameHost(origin: string, host: string | undefined): boolean {
  try {
    return host !== undefined && new URL(origin).host === host.toLowerCase();
  } catch {
    return false;
  }
}

/** Puts a world on the network: one WebSocket per player, JSON messages, changes sent to everyone. */
export function startServer(options: ServerOptions): Promise<RunningServer> {
  const { world, admin, bots, gate = new Gate(), clock = new GameClock() } = options;
  const sessions = new Map<WebSocket, Session>();

  const http = createServer((request, response) => {
    // For a host to ask whether the server is well.
    const health = request.url === '/health';
    if (admin && request.url === ADMIN_PATH) return admin.handle(request, response);
    // The map this is played on, which is a new one each season.
    if (options.map && request.url === MAP_PATH) {
      // It is no secret, and the page may come from somewhere else.
      response.setHeader('access-control-allow-origin', '*');
      return servePage(options.map, request, response);
    }
    if (options.page && !health) return servePage(options.page, request, response);
    // Anyone who opens the address in a browser gets a plain answer rather than an error.
    response.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' });
    response.end(health ? 'ok\n' : 'The Long Tide game server. It is running; open the map to play.\n');
  });

  const wss = new WebSocketServer({
    server: http,
    path: '/ws',
    maxPayload: MAX_CLIENT_MESSAGE_BYTES,
    // Browsers always say which page is connecting; only ours may. Other
    // programs send no origin and are let in.
    verifyClient: ({ origin, req }: { origin?: string; req: IncomingMessage }) =>
      sessions.size < MAX_CONNECTIONS && gate.allows(gate.addressOf(req)) && (!origin || options.allowedOrigins.includes(origin) || sameHost(origin, req.headers.host)),
  });

  let devices = 0;
  /** Once it is closing nothing more reaches the world: its save may be shut before the last connection is. */
  let closing = false;
  const pass = (socket: WebSocket, text: string) => {
    if (socket.readyState !== socket.OPEN) return;
    if (socket.bufferedAmount > MAX_WAITING) socket.terminate();
    else socket.send(text);
  };
  const send = (socket: WebSocket, message: ServerMessage) => {
    pass(socket, JSON.stringify(message));
  };
  const refuse = (socket: WebSocket, code: ErrorCode, message: string, close = false) => {
    send(socket, { type: 'error', code, message });
    if (close) socket.close(1008, code);
  };

  world.onDelta = (delta) => {
    const now = clock.now();
    const textFor = (playerId: string | null) => JSON.stringify({ type: 'delta', now, ...world.seenBy(delta, playerId), ...(delta.governors && { governors: delta.governors.map((governor) => governorSeenBy(governor, playerId)) }) } satisfies ServerMessage);
    const text = textFor(null);
    const concerned = new Set([...(delta.governors ?? []).flatMap(({ owner, captor }) => [owner, captor]), ...(delta.ships || delta.builds || delta.battles ? world.insiders() : [])]);
    for (const [socket, { playerId }] of sessions) {
      if (playerId) pass(socket, concerned.has(playerId) ? textFor(playerId) : text);
    }
  };

  /** Sends a message to every connection one player has open. */
  const tell = (playerId: string, message: ServerMessage) => {
    const text = JSON.stringify(message);
    for (const [socket, session] of sessions) {
      if (session.playerId === playerId) pass(socket, text);
    }
  };
  /** The same, for only those that are showing a system. */
  const show = (playerId: string, system: string, message: ServerMessage) => {
    const text = JSON.stringify(message);
    for (const [socket, session] of sessions) {
      if (session.playerId === playerId && session.viewing === system) pass(socket, text);
    }
  };
  /** Closes every connection whose key no longer opens anything. */
  const turnOut = () => {
    for (const [socket, session] of sessions) {
      if (!session.playerId || !session.key || world.logins.holds(session.key)) continue;
      world.leave(session.playerId, session.device);
      session.playerId = null;
      refuse(socket, 'signed-out', 'This browser has been signed out. Sign in to carry on.', true);
    }
  };
  const loginOf = (playerId: string): ServerMessage => ({ type: 'login', name: world.logins.nameOf(playerId)!, recovery: null, admin: world.logins.standing(playerId) });
  world.logins.onAdmin = (playerId) => tell(playerId, loginOf(playerId));
  if (admin) {
    admin.connections = () => sessions.size;
    admin.turnOut = turnOut;
  }
  world.onField = (system, view, playerId) => show(playerId, system, { type: 'field', system, now: clock.now(), ...view });
  world.onRemoved = (playerId) => {
    for (const [socket, session] of sessions) {
      if (session.playerId !== playerId) continue;
      session.playerId = null;
      refuse(socket, 'removed', 'Your pilot has been removed from this galaxy.', true);
    }
  };
  clock.onPause = (paused) => {
    for (const [socket, { playerId }] of sessions) if (playerId) send(socket, { type: 'pause', now: clock.now(), paused });
  };
  world.onNews = (playerId, text) => tell(playerId, { type: 'news', text });
  world.onLog = (playerId, entry) => tell(playerId, { type: 'log', entry });
  world.onUnseen = (playerId, system) => show(playerId, system, { type: 'unseen', system });
  world.onScans = (playerId, scans) => tell(playerId, { type: 'scans', ...scans });
  world.onDeals = (playerId, deals) => tell(playerId, { type: 'deals', deals });
  world.onLetter = (playerId, letter) => tell(playerId, { type: 'letter', letter });
  world.onRegard = (playerId, regard) => tell(playerId, { type: 'regard', regard });
  world.onLore = (playerId, lore) => tell(playerId, { type: 'lore', ...lore });
  world.onVoice = (playerId, voice) => tell(playerId, { type: 'voice', ...voice });
  world.onFound = (playerId, fragment, from) => tell(playerId, { type: 'found', fragment, from });
  world.onReading = (playerId, reading) => tell(playerId, { type: 'reading', ...reading });
  world.onForesight = (playerId, origin) => tell(playerId, { type: 'foresight', origin });
  world.onPiracy = (playerId, piracy) => tell(playerId, { type: 'piracy', ...piracy });
  world.onTrust = (playerId, trust) => tell(playerId, { type: 'trust', ...trust });

  /** Deals with a name and password. It takes a moment, in which anything may have happened to the connection or the player. */
  const answer = async (socket: WebSocket, session: Session, address: string | null, message: Extract<ClientMessage, { type: 'signin' | 'recover' | 'secure' | 'password' }>): Promise<void> => {
    const { logins } = world;
    if (message.type === 'signin' || message.type === 'recover') {
      const done = message.type === 'signin' ? await logins.signIn(address, message.name, message.password) : await logins.recover(address, message.name, message.code, message.password);
      if (!done.ok) return refuse(socket, done.code, done.message);
      send(socket, { type: 'signed', token: done.token, name: done.name, recovery: done.recovery });
      return turnOut();
    }
    const { playerId, key } = session;
    if (!playerId || !key) return refuse(socket, 'not-joined', 'Say hello first.');
    const done = message.type === 'secure' ? await logins.secure(playerId, message.name, message.password) : await logins.change(address, playerId, key, message.old, message.password);
    if (!done.ok) return refuse(socket, done.code, done.message);
    // Only the one that asked is shown the code.
    for (const [other, { playerId: whose }] of sessions) {
      if (whose === playerId && other !== socket) send(other, loginOf(playerId));
    }
    send(socket, { ...loginOf(playerId), recovery: done.recovery } as ServerMessage);
    turnOut();
  };

  wss.on('connection', (socket, request) => {
    const address = gate.addressOf(request);
    gate.enter(address);
    const session: Session = { device: `d${++devices}`, playerId: null, key: null, viewing: null, asking: false, alive: true, allowance: RATE_BURST, refilledAt: Date.now() };
    sessions.set(socket, session);
    const helloTimer = setTimeout(() => {
      if (!session.playerId) socket.close(1008, 'no hello');
    }, HELLO_TIMEOUT_MS);

    socket.on('pong', () => {
      session.alive = true;
    });
    socket.on('error', () => socket.terminate());
    socket.on('close', () => {
      clearTimeout(helloTimer);
      gate.exit(address);
      sessions.delete(socket);
      if (session.playerId && !closing) world.leave(session.playerId, session.device);
    });

    socket.on('message', (data, isBinary) => {
      if (closing) return;
      const now = Date.now();
      session.allowance = Math.min(RATE_BURST, session.allowance + ((now - session.refilledAt) / 1000) * RATE_PER_SECOND);
      session.refilledAt = now;
      if (session.allowance < 1) return refuse(socket, 'too-fast', 'Too many messages.', true);
      session.allowance -= 1;

      const message = isBinary ? null : parseClientMessage(data.toString());
      if (!message) return refuse(socket, 'bad-message', 'That message could not be read.');

      if (message.type === 'signin' || message.type === 'recover' || message.type === 'secure' || message.type === 'password') {
        if (session.asking) return refuse(socket, 'too-fast', 'One moment.');
        session.asking = true;
        return void answer(socket, session, address, message)
          .catch((error) => {
            console.error('A sign-in went wrong.', error);
            refuse(socket, 'too-many', 'That did not work. Try again in a moment.');
          })
          .finally(() => (session.asking = false));
      }

      if (message.type === 'hello') {
        if (session.playerId) return refuse(socket, 'bad-message', 'Already joined.');
        if (message.version !== PROTOCOL_VERSION) {
          return refuse(socket, 'bad-version', 'This page is out of date. Reload it.', true);
        }
        if (!world.knows(message.token)) {
          // Nobody is given a new pilot in place of theirs without being asked: this may be the wrong server, or save.
          if (message.token) return refuse(socket, 'no-pilot', "This browser's pilot is not in this galaxy.", true);
          const refusal = gate.admit(address, message.invite);
          if (refusal) return refuse(socket, refusal.code, refusal.message, true);
        }
        // Joining tells everyone else first; the newcomer then gets the full state.
        const joined = world.join(message.token, message.name);
        session.playerId = joined.playerId;
        session.key = hashToken(joined.token);
        const { governors, ...state } = world.snapshot();
        return send(socket, { type: 'welcome', you: joined.playerId, token: joined.token, login: world.logins.nameOf(joined.playerId), admin: world.logins.standing(joined.playerId), now: clock.now(), paused: clock.paused, pace: world.pace, ...world.seenBy(state, joined.playerId), chronicle: world.chronicleOf(joined.playerId), governors: governors.map((governor) => governorSeenBy(governor, joined.playerId)), readings: world.readingsOf(joined.playerId), foresight: world.foresightOf(joined.playerId), trust: world.trustIn(joined.playerId), scans: world.scansOf(joined.playerId), lore: world.loreFor(joined.playerId), regards: world.regardsFor(joined.playerId), letters: world.lettersFor(joined.playerId), ...world.logFor(joined.playerId), piracy: world.piracyOf(joined.playerId), deals: world.dealsOf(joined.playerId), found: world.foundBy(joined.playerId) });
      }

      if (!session.playerId) return refuse(socket, 'not-joined', 'Say hello first.');
      if (message.type === 'past') {
        const season = world.past(message.season);
        return season ? send(socket, { type: 'past', season }) : refuse(socket, 'no-story', 'There is nothing to read about that season.');
      }
      const playerId = session.playerId;
      if (message.type === 'odds') return send(socket, { type: 'odds', at: message.at, odds: world.oddsAt(playerId, message.at) });
      if (message.type === 'read') return world.readLog(playerId);
      if (message.type === 'letters') return world.readLetters(playerId);
      if (message.type === 'here') return clock.paused ? undefined : world.stir(playerId);
      if (message.type === 'signout') {
        const done = world.logins.signOut(playerId, session.key!);
        return done.ok ? turnOut() : refuse(socket, done.code, done.message);
      }
      if (message.type === 'claim') {
        const done = world.logins.claimAdmin(address, playerId, message.code);
        if (done.ok) world.keepDeed({ at: Date.now(), by: world.logins.nameOf(playerId)!, what: 'Became the first admin, with the code from the server.' });
        return done.ok ? undefined : refuse(socket, done.code, done.message);
      }
      if (clock.paused && !LOOKING.has(message.type)) return refuse(socket, 'paused', 'The game is paused.');
      const outcome = ((): Outcome => {
        switch (message.type) {
          case 'move':
            return world.move(playerId, message.ships, message.to);
          case 'build':
            return world.build(playerId, message.at, message.fit);
          case 'rob':
            return world.rob(playerId, message.ships, message.freighter);
          case 'den':
            return world.takeDen(playerId, message.at);
          case 'payoff':
            return world.payOff(playerId, message.at);
          case 'hire':
            return world.hire(playerId, message.at, message.on);
          case 'restart':
            return world.restart(playerId);
          case 'settle':
            return world.settleAt(playerId, message.at);
          case 'raid':
            return world.sendRaiders(playerId, message.freighter);
          case 'cancel':
            return world.cancel(playerId, message.build);
          case 'refit':
            return world.refit(playerId, message.ship, message.fit);
          case 'fortify':
            return world.fortify(playerId, message.at);
          case 'capital':
            return world.setCapital(playerId, message.at);
          case 'ally':
            return world.ally(playerId, message.with);
          case 'unally':
            return world.unally(playerId, message.with, message.at);
          case 'order':
            return world.setOrder(playerId, message.ship, message.order, message.to);
          case 'relic':
            return world.moveRelic(playerId, message.ship, message.action);
          case 'watch':
            return world.setWatch(playerId, message.at);
          case 'view':
            session.viewing = message.system;
            return world.view(playerId, message.system, session.device);
          case 'steer':
            return world.steer(playerId, message.system, message.x, message.y, message.ships, message.formation);
          case 'form':
            return world.form(playerId, message.system, message.formation, message.ships);
          case 'target':
            return world.target(playerId, message.system, message.target, message.ships);
          case 'special':
            return world.special(playerId, message.system, message.ships);
          case 'helm':
            return world.helm(playerId, message.system, message.x, message.y, message.ships);
          case 'repair':
            return world.repair(playerId, message.at);
          case 'autofight':
            return world.autofight(playerId, message.at);
          case 'gift':
            return world.gift(playerId, message.at);
          case 'invite':
            return world.invite(playerId, message.at);
          case 'explore':
            return world.expedition(playerId, message.ships, message.signal);
          case 'attack':
            return world.attack(playerId, message.at);
          case 'wake':
            return world.wake(playerId, message.relic, message.at);
          case 'scan':
            return world.scan(playerId, message.at, message.body);
          case 'survey':
            return world.survey(playerId, message.at);
          case 'raise':
            return world.raise(playerId, message.at, message.body, message.kind, message.by);
          case 'rig':
            return world.rig(playerId, message.at, message.body, message.kind, message.by);
          case 'reply':
            return world.reply(playerId, message.signal, message.reply);
          case 'patrol':
            return world.answerPatrol(playerId, message.act);
          case 'abandon':
            return world.abandon(playerId, message.at);
          case 'raze':
            return world.raze(playerId, message.at, message.body, message.kind);
          case 'great':
            return world.begin(playerId, message.at, message.kind);
          case 'aid':
            return world.aid(playerId, message.at, message.on);
          case 'gate':
            return world.setGate(playerId, message.at, message);
          case 'dismantle':
            return world.dismantle(playerId, message.at);
          case 'role':
            return world.setRole(playerId, message.at, message.role);
          case 'appoint':
            return world.appoint(playerId, message.at, message.name);
          case 'post':
            return world.post(playerId, message.governor, message.at);
          case 'writeback':
            return world.answerLetter(playerId, message.letter, message.choice);
          case 'answer':
            return world.answer(playerId, message.governor, message.choice);
          case 'govern':
            return world.govern(playerId, message.governor, message.act);
          case 'rename':
            return world.rename(playerId, message.name);
          case 'share':
            return world.share(playerId, message.fragment, message.with);
          case 'publish':
            return world.publish(playerId, message.fragment);
          case 'back':
            return world.back(playerId, message.ending);
          case 'onward':
            return world.onward(playerId);
          case 'call':
            return world.call(playerId, message.at);
          case 'paint':
            return world.paint(playerId, message.livery);
        }
      })();
      if (!outcome.ok) refuse(socket, outcome.code, outcome.message);
      else if (message.type !== 'view') world.acted(playerId);
    });
  });

  // While the game is paused its clock stands still, so there is nothing for these to do.
  const tick = setInterval(() => {
    const ticked = Date.now();
    const now = clock.now();
    const held = clock.takeHeld();
    if (held > 0) world.stoodStill(held);
    world.tick();
    if (!clock.paused) bots?.tick(now);
    const took = Date.now() - ticked;
    admin?.paused(took);
    if (took < STILL_MS) return;
    const { events, since } = world.caughtUp;
    (options.onStill ?? console.warn)(`The game stood still for ${(took / 1000).toFixed(1)} seconds, playing out ${events} things due over the last ${Math.round((now - since) / 60_000)} minutes.`);
  }, options.tickMs ?? (world.natives ? 100 : 250));
  // Drop connections that stopped answering, so their players show as offline.
  const heartbeat = setInterval(() => {
    for (const [socket, session] of sessions) {
      if (!session.alive) {
        socket.terminate();
        continue;
      }
      session.alive = false;
      socket.ping();
    }
  }, HEARTBEAT_MS);

  return new Promise((resolve, reject) => {
    http.once('error', reject);
    http.listen(options.port, options.host, () => {
      resolve({
        port: (http.address() as AddressInfo).port,
        close: () =>
          new Promise<void>((done) => {
            closing = true;
            clearInterval(tick);
            clearInterval(heartbeat);
            for (const socket of sessions.keys()) socket.terminate();
            wss.close();
            http.close(() => done());
            http.closeAllConnections();
          }),
      });
    });
  });
}
