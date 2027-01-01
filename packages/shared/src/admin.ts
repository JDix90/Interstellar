// What whoever looks after a galaxy sees and can do, as the dashboard
// (apps/client/admin.html) and scripts/pilots.ts ask for it over HTTP.

import type { BotKind } from './bots.ts';
import type { CharacterId } from './characters.ts';

export const ADMIN_PATH = '/admin/pilots';
/** The most characters in a message to everyone. */
export const ANNOUNCE_MAX = 240;

export interface AdminPilot {
  id: string;
  name: string;
  /** The name they sign in with, or null if they have not been saved. */
  login: string | null;
  admin: boolean;
  /** How many browsers can open them. */
  devices: number;
  online: boolean;
  /** What kind of pilot the computer plays them as, or null for a person. */
  bot: BotKind | null;
  /** Which of the characters they are, if any. */
  character: CharacterId | null;
  createdAt: number;
  seenAt: number;
  /** Whether they ever gave an order. */
  acted: boolean;
  capital: string | null;
  systems: number;
  ships: number;
  credits: number;
  renown: number;
}

/** How the game itself is set, as far as an admin can change it while it runs. */
export interface GameSettings {
  /** Whether everything stands still, for everyone. */
  paused: boolean;
  /** When the Tide comes, if at all: after about three hours of play, every day and a half by the clock, or every few minutes. */
  tide: 'off' | 'play' | 'clock' | 'fast';
  /** How many breakers come, as a share of the usual: one of TIDE_STRENGTHS. */
  strength: number;
  seasons: boolean;
}
export const TIDE_STRENGTHS = [
  { is: 0.5, name: 'Gentle' },
  { is: 1, name: 'Usual' },
  { is: 1.5, name: 'Strong' },
  { is: 2, name: 'Fierce' },
] as const;
/** What has to be typed to start the galaxy again. */
export const RESTART_WORD = 'restart';

export interface AdminReport {
  now: number;
  /** Who is asking: a sign-in name, or null for whoever has the server's key. */
  you: string | null;
  pilots: AdminPilot[];
  galaxy: { systems: number; held: number; pace: number; season: number | null };
  /** Null on a server where the game cannot be changed. */
  game: (GameSettings & { /** What the Tide is doing, and how long until it does the next thing. */ tideNow: { n: number; doing: 'none' | 'calm' | 'coming' | 'striking'; ms: number }; /** Whether seasons can be switched and the galaxy started again. */ reopens: boolean }) | null;
  server: {
    startedAt: number;
    connections: number;
    /** The longest the game stood still at once over the last ten minutes, in milliseconds. */
    longestMs: number;
    memoryMb: number;
    /** Whether new pilots need an invitation, and after how many days away pilots leave, or null if never. */
    invited: boolean;
    keepDays: number | null;
    /** When the last copy of the save was made, and how many there are; null if none are made here. */
    backups: { last: number | null; count: number } | null;
  };
  /** What admins have done, the latest first. */
  deeds: AdminDeed[];
}

export interface AdminDeed {
  at: number;
  by: string;
  what: string;
}

export type AdminRequest =
  | { action: 'rename'; id: string; name: string }
  /** For good, with all they have. */
  | { action: 'remove'; id: string }
  /** A new recovery code, for someone who has lost their password. */
  | { action: 'reset'; id: string }
  /** Has every browser forget them. */
  | { action: 'signout'; id: string }
  | { action: 'admin'; id: string; on: boolean }
  /** Adds a pilot played by the computer. They are removed as anyone is. */
  | { action: 'bot'; kind: BotKind }
  | { action: 'announce'; text: string }
  | { action: 'backup' }
  | { action: 'pause'; on: boolean }
  | { action: 'tide'; tide: GameSettings['tide']; strength: number }
  /** Sends a Tide at once, at its quickest. */
  | { action: 'surge' }
  | { action: 'seasons'; on: boolean }
  /** Everyone starts again from the beginning, on the same map. A copy of the galaxy as it was is kept. */
  | { action: 'restart' };
