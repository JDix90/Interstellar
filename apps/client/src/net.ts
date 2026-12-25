import { PROTOCOL_VERSION, type ClientMessage, type Fit, type ServerMessage } from '@galaxy/shared';
import type { GameStore } from './store.ts';

const RETRY_MIN_MS = 1000;
const RETRY_MAX_MS = 15_000;
const RELOADED_KEY = 'atlas.reloaded';

export interface GameLink {
  move(ships: string[], to: string): void;
  build(at: string, fit: Fit): void;
  /** Changes the fit of a docked ship. */
  refit(ship: string, fit: Fit): void;
  fortify(at: string): void;
  capital(at: string): void;
  ally(playerId: string): void;
  /** `at` is where a break of an alliance starts; it is not needed to withdraw or decline an offer. */
  unally(playerId: string, at?: string): void;
  order(ship: string, order: 'guard' | 'relieve' | 'patrol', to?: string): void;
  /** Moves this player's watch so that one begins at server time `at`. */
  watch(at: number): void;
  /** Has a docked ship take aboard the relic where it is, or set down the one it carries. */
  relic(ship: string, action: 'load' | 'unload'): void;
  /** Gives credits to the people of a free system where this player has a ship, or attacks them. */
  gift(at: string): void;
  attack(at: string): void;
  /** Leaves this player's ships at a system to fight its enemies there by themselves. */
  autofight(at: string): void;
  /** Mends the batteries of a system this player holds. */
  repair(at: string): void;
  rename(name: string): void;
  /** Starts watching the space round a system, or stops (null). Asked again by itself after a reconnection. */
  view(system: string | null): void;
  /** Sends the ships listed, at a system, to a point in the space round it. */
  steer(system: string, x: number, y: number, ships: string[]): void;
  /** Flies the ships listed by hand in a direction, at most 1 long; 0, 0 lets go. Says nothing if there is no connection. */
  helm(system: string, x: number, y: number, ships: string[]): void;
}

// Storage can be blocked, for example in private windows; the game still
// works, it just starts a new pilot each visit.
function readToken(key: string): string | undefined {
  try {
    return localStorage.getItem(key) ?? undefined;
  } catch {
    return undefined;
  }
}

function writeToken(key: string, token: string): void {
  try {
    localStorage.setItem(key, token);
  } catch {
    // See above.
  }
}

/** Loads the page afresh when the server has moved on to a newer version of the game. Once only for each version, in case that does not help. */
function reloadOnce(): void {
  try {
    if (sessionStorage.getItem(RELOADED_KEY) === String(PROTOCOL_VERSION)) return;
    sessionStorage.setItem(RELOADED_KEY, String(PROTOCOL_VERSION));
  } catch {
    // Without storage there is no telling whether it has been tried, so leave it to the player.
    return;
  }
  location.reload();
}

/**
 * Keeps a connection to the game server open, feeding what arrives into the
 * store and reconnecting with growing pauses when the connection drops.
 * `tokenKey` is where this browser keeps the token that identifies its pilot.
 */
export function connectGame(store: GameStore, url: string, tokenKey: string): GameLink {
  let socket: WebSocket | null = null;
  let retryMs = RETRY_MIN_MS;
  let stopped = false;
  let viewing: string | null = null;

  const send = (message: ClientMessage) => {
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
    else store.setNotice('Not connected to the game server.');
  };

  const open = () => {
    const ws = new WebSocket(url);
    socket = ws;
    ws.addEventListener('open', () => {
      ws.send(JSON.stringify({ type: 'hello', version: PROTOCOL_VERSION, token: readToken(tokenKey) } satisfies ClientMessage));
    });
    ws.addEventListener('message', (event) => {
      let message: ServerMessage;
      try {
        message = JSON.parse(String(event.data)) as ServerMessage;
      } catch {
        return;
      }
      if (message.type === 'welcome') {
        writeToken(tokenKey, message.token);
        retryMs = RETRY_MIN_MS;
        if (viewing) ws.send(JSON.stringify({ type: 'view', system: viewing } satisfies ClientMessage));
      }
      // An out-of-date page would be refused again on every retry.
      if (message.type === 'error' && message.code === 'bad-version') {
        stopped = true;
        reloadOnce();
      }
      store.apply(message);
    });
    ws.addEventListener('close', () => {
      if (socket !== ws) return;
      socket = null;
      store.setLink('offline');
      if (stopped) return;
      setTimeout(open, retryMs);
      retryMs = Math.min(retryMs * 2, RETRY_MAX_MS);
    });
  };
  open();

  return {
    move: (ships, to) => send({ type: 'move', ships, to }),
    build: (at, fit) => send({ type: 'build', at, fit }),
    refit: (ship, fit) => send({ type: 'refit', ship, fit }),
    fortify: (at) => send({ type: 'fortify', at }),
    capital: (at) => send({ type: 'capital', at }),
    ally: (playerId) => send({ type: 'ally', with: playerId }),
    unally: (playerId, at) => send(at ? { type: 'unally', with: playerId, at } : { type: 'unally', with: playerId }),
    order: (ship, order, to) => send(order === 'patrol' ? { type: 'order', ship, order, to } : { type: 'order', ship, order }),
    watch: (at) => send({ type: 'watch', at }),
    relic: (ship, action) => send({ type: 'relic', ship, action }),
    gift: (at) => send({ type: 'gift', at }),
    attack: (at) => send({ type: 'attack', at }),
    autofight: (at) => send({ type: 'autofight', at }),
    repair: (at) => send({ type: 'repair', at }),
    rename: (name) => send({ type: 'rename', name }),
    view: (system) => {
      viewing = system;
      if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'view', system } satisfies ClientMessage));
    },
    steer: (system, x, y, ships) => send({ type: 'steer', system, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, ships }),
    helm: (system, x, y, ships) => {
      const message: ClientMessage = { type: 'helm', system, x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100, ships };
      if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
    },
  };
}
