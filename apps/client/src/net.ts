import { PROTOCOL_VERSION, type ClientMessage, type ServerMessage } from '@galaxy/shared';
import type { GameStore } from './store.ts';

const RETRY_MIN_MS = 1000;
const RETRY_MAX_MS = 15_000;

export interface GameLink {
  move(ship: string, to: string): void;
  build(at: string): void;
  fortify(at: string): void;
  capital(at: string): void;
  ally(playerId: string): void;
  unally(playerId: string): void;
  rename(name: string): void;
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

/**
 * Keeps a connection to the game server open, feeding what arrives into the
 * store and reconnecting with growing pauses when the connection drops.
 * `tokenKey` is where this browser keeps the token that identifies its pilot.
 */
export function connectGame(store: GameStore, url: string, tokenKey: string): GameLink {
  let socket: WebSocket | null = null;
  let retryMs = RETRY_MIN_MS;
  let stopped = false;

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
      }
      // An out-of-date page would be refused again on every retry.
      if (message.type === 'error' && message.code === 'bad-version') stopped = true;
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
    move: (ship, to) => send({ type: 'move', ship, to }),
    build: (at) => send({ type: 'build', at }),
    fortify: (at) => send({ type: 'fortify', at }),
    capital: (at) => send({ type: 'capital', at }),
    ally: (playerId) => send({ type: 'ally', with: playerId }),
    unally: (playerId) => send({ type: 'unally', with: playerId }),
    rename: (name) => send({ type: 'rename', name }),
  };
}
