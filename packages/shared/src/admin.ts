// What whoever looks after a galaxy sees and can do, as the dashboard
// (apps/client/admin.html) and scripts/pilots.ts ask for it over HTTP.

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

export interface AdminReport {
  now: number;
  /** Who is asking: a sign-in name, or null for whoever has the server's key. */
  you: string | null;
  pilots: AdminPilot[];
  galaxy: { systems: number; held: number; pace: number; season: number | null };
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
  | { action: 'announce'; text: string }
  | { action: 'backup' };
