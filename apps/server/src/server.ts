import { createServer, type IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';
import { WebSocketServer, type WebSocket } from 'ws';
import {
  MAX_CLIENT_MESSAGE_BYTES,
  PROTOCOL_VERSION,
  parseClientMessage,
  type ErrorCode,
  type ServerMessage,
} from '@galaxy/shared';
import { servePage, type Page } from './page.ts';
import type { Outcome, World } from './world.ts';

const HELLO_TIMEOUT_MS = 5000;
const HEARTBEAT_MS = 30_000;
const MAX_CONNECTIONS = 500;
/** A gap this long between ticks means the machine was asleep. */
const ASLEEP_MS = 30_000;
/** Each connection may send this many messages a second, with a short burst allowed. */
const RATE_PER_SECOND = 10;
const RATE_BURST = 20;

export interface ServerOptions {
  world: World;
  port: number;
  host: string;
  /** Web pages allowed to connect besides any served from the server's own address, as origins such as http://localhost:5173. */
  allowedOrigins: string[];
  /** The built page, if this server is to deliver that too. */
  page?: Page;
  /** How often arrivals are settled, in milliseconds. */
  tickMs?: number;
}

export interface RunningServer {
  port: number;
  close(): Promise<void>;
}

interface Session {
  playerId: string | null;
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
  const { world } = options;
  const sessions = new Map<WebSocket, Session>();

  const http = createServer((request, response) => {
    // For a host to ask whether the server is well.
    const health = request.url === '/health';
    if (options.page && !health) return servePage(options.page, request, response);
    // Anyone who opens the address in a browser gets a plain answer rather than an error.
    response.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' });
    response.end(health ? 'ok\n' : 'Galaxy Atlas game server. It is running; open the map to play.\n');
  });

  const wss = new WebSocketServer({
    server: http,
    path: '/ws',
    maxPayload: MAX_CLIENT_MESSAGE_BYTES,
    // Browsers always say which page is connecting; only ours may. Other
    // programs send no origin and are let in.
    verifyClient: ({ origin, req }: { origin?: string; req: IncomingMessage }) =>
      sessions.size < MAX_CONNECTIONS && (!origin || options.allowedOrigins.includes(origin) || sameHost(origin, req.headers.host)),
  });

  const send = (socket: WebSocket, message: ServerMessage) => {
    if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(message));
  };
  const refuse = (socket: WebSocket, code: ErrorCode, message: string, close = false) => {
    send(socket, { type: 'error', code, message });
    if (close) socket.close(1008, code);
  };

  world.onDelta = (delta) => {
    const text = JSON.stringify({ type: 'delta', now: Date.now(), ...delta } satisfies ServerMessage);
    for (const [socket, session] of sessions) {
      if (session.playerId && socket.readyState === socket.OPEN) socket.send(text);
    }
  };

  /** Sends a message to every connection one player has open. */
  const tell = (playerId: string, message: ServerMessage) => {
    const text = JSON.stringify(message);
    for (const [socket, session] of sessions) {
      if (session.playerId === playerId && socket.readyState === socket.OPEN) socket.send(text);
    }
  };
  world.onField = (system, view, playerId) => tell(playerId, { type: 'field', system, now: Date.now(), ...view });
  world.onNews = (playerId, text) => tell(playerId, { type: 'news', text });
  world.onTrust = (playerId, trust) => tell(playerId, { type: 'trust', ...trust });

  wss.on('connection', (socket) => {
    const session: Session = { playerId: null, alive: true, allowance: RATE_BURST, refilledAt: Date.now() };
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
      sessions.delete(socket);
      if (session.playerId) world.leave(session.playerId);
    });

    socket.on('message', (data, isBinary) => {
      const now = Date.now();
      session.allowance = Math.min(RATE_BURST, session.allowance + ((now - session.refilledAt) / 1000) * RATE_PER_SECOND);
      session.refilledAt = now;
      if (session.allowance < 1) return refuse(socket, 'too-fast', 'Too many messages.', true);
      session.allowance -= 1;

      const message = isBinary ? null : parseClientMessage(data.toString());
      if (!message) return refuse(socket, 'bad-message', 'That message could not be read.');

      if (message.type === 'hello') {
        if (session.playerId) return refuse(socket, 'bad-message', 'Already joined.');
        if (message.version !== PROTOCOL_VERSION) {
          return refuse(socket, 'bad-version', 'This page is out of date. Reload it.', true);
        }
        // Joining tells everyone else first; the newcomer then gets the full state.
        const joined = world.join(message.token, message.name);
        session.playerId = joined.playerId;
        return send(socket, { type: 'welcome', you: joined.playerId, token: joined.token, now: Date.now(), pace: world.pace, ...world.snapshot(), trust: world.trustIn(joined.playerId) });
      }

      if (!session.playerId) return refuse(socket, 'not-joined', 'Say hello first.');
      const playerId = session.playerId;
      const outcome = ((): Outcome => {
        switch (message.type) {
          case 'move':
            return world.move(playerId, message.ships, message.to);
          case 'build':
            return world.build(playerId, message.at, message.fit);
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
            return world.view(playerId, message.system);
          case 'steer':
            return world.steer(playerId, message.system, message.x, message.y, message.ships);
          case 'helm':
            return world.helm(playerId, message.system, message.x, message.y, message.ships);
          case 'repair':
            return world.repair(playerId, message.at);
          case 'autofight':
            return world.autofight(playerId, message.at);
          case 'gift':
            return world.gift(playerId, message.at);
          case 'attack':
            return world.attack(playerId, message.at);
          case 'rename':
            return world.rename(playerId, message.name);
        }
      })();
      if (!outcome.ok) refuse(socket, outcome.code, outcome.message);
    });
  });

  // The Tide waits for as long as this machine was asleep.
  let ticked = Date.now();
  const tick = setInterval(() => {
    const gap = Date.now() - ticked;
    if (gap > ASLEEP_MS) world.delayTide(gap);
    ticked = Date.now();
    world.tick();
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
