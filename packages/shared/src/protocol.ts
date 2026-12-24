import { NAME_MAX_LENGTH, type Battle, type Holding, type Player, type Ship } from './game.ts';

// Messages between the game client and server, as JSON text over a WebSocket.

export const PROTOCOL_VERSION = 4;
/** Largest message the server accepts from a client, in bytes. */
export const MAX_CLIENT_MESSAGE_BYTES = 1024;

export type ClientMessage =
  /** First message on every connection. A token resumes a saved player; without one a new player is made. */
  | { type: 'hello'; version: number; token?: string; name?: string }
  /** Send one of my ships to a system. */
  | { type: 'move'; ship: string; to: string }
  /** Buy a ship at a system I hold. */
  | { type: 'build'; at: string }
  /** Buy one defence level for a system I hold. */
  | { type: 'fortify'; at: string }
  /** Offer an alliance to another player, or accept the one they offered. */
  | { type: 'ally'; with: string }
  /** Withdraw my offer to a player, turn theirs down, or end our alliance. */
  | { type: 'unally'; with: string }
  /** Make a system I hold my capital. */
  | { type: 'capital'; at: string }
  | { type: 'rename'; name: string };

export type ErrorCode =
  | 'bad-message'
  | 'bad-version'
  | 'not-joined'
  | 'unknown-system'
  | 'unknown-ship'
  | 'already-there'
  | 'not-yours'
  | 'contested'
  | 'cut-off'
  | 'fleet-full'
  | 'max-defence'
  | 'unknown-player'
  | 'too-poor'
  | 'bad-name'
  | 'too-fast';

export type ServerMessage =
  /** Reply to hello: who you are, the token to resume with, the server's pace (see the game rules), and the whole game state. */
  | { type: 'welcome'; you: string; token: string; now: number; pace: number; players: Player[]; ships: Ship[]; holdings: Holding[] }
  /**
   * Only what changed. Each player, ship or holding listed replaces the copy
   * the client holds; `gone` lists ships that no longer exist.
   */
  | { type: 'delta'; now: number; players?: Player[]; ships?: Ship[]; holdings?: Holding[]; gone?: string[]; battles?: Battle[] }
  | { type: 'error'; code: ErrorCode; message: string };

const isShortString = (value: unknown, max: number): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= max;

/** Reads a message from a client. Returns null for anything malformed, so nothing unchecked reaches the game. */
export function parseClientMessage(raw: string): ClientMessage | null {
  if (raw.length > MAX_CLIENT_MESSAGE_BYTES) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return null;
  const message = data as Record<string, unknown>;
  switch (message.type) {
    case 'hello': {
      if (typeof message.version !== 'number') return null;
      if (message.token !== undefined && !isShortString(message.token, 128)) return null;
      // Names are tidied by the game; here they only need to be a sane size.
      if (message.name !== undefined && !isShortString(message.name, NAME_MAX_LENGTH * 4)) return null;
      return { type: 'hello', version: message.version, token: message.token, name: message.name };
    }
    case 'move':
      return isShortString(message.ship, 40) && isShortString(message.to, 80)
        ? { type: 'move', ship: message.ship, to: message.to }
        : null;
    case 'build':
    case 'fortify':
    case 'capital':
      return isShortString(message.at, 80) ? { type: message.type, at: message.at } : null;
    case 'ally':
    case 'unally':
      return isShortString(message.with, 40) ? { type: message.type, with: message.with } : null;
    case 'rename':
      return isShortString(message.name, NAME_MAX_LENGTH * 4) ? { type: 'rename', name: message.name } : null;
    default:
      return null;
  }
}
