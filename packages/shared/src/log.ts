import type { Stock } from './works.ts';

// A pilot's own log: what has happened to them, kept by the server. The
// chronicle is everybody's; this is one pilot's. What happened while they were
// away is unread until they have looked at it, however often they come and go.

export type LogTone = 'good' | 'bad' | null;

export interface LogEntry {
  /** Counts up for the life of the pilot. */
  id: number;
  /** When it happened, or last did. */
  at: number;
  text: string;
  /** Where, if it was somewhere to go and see. */
  system: string | null;
  tone: LogTone;
  /** How often it has happened, for what is kept once however often it does. */
  times: number;
  unread: boolean;
}

/** What a pilot had at a moment, to tell afterwards what has changed. */
export interface Snapshot {
  at: number;
  systems: number;
  ships: number;
  credits: number;
  renown: number;
  stock: Stock;
}

/** How many entries are kept of each pilot. */
export const LOG_KEPT = 60;

/** The log as it is with one more entry in it, and with no more of them than are kept. What has been read goes first, and then the oldest. */
export function withEntry<E extends LogEntry>(log: readonly E[], entry: E): E[] {
  const next = [...log.filter(({ id }) => id !== entry.id), entry];
  while (next.length > LOG_KEPT) {
    const read = next.findIndex(({ unread }) => !unread);
    next.splice(read < 0 ? 0 : read, 1);
  }
  return next;
}

// --- Being away ---------------------------------------------------------------
//
// These are lengths of real play, whatever the game's pace: they are there for
// people, who sleep and work at one speed.

/** How long a pilot has to have been gone before they count as away in these. Until then, leaving changes nothing: nobody gets out of a fight by closing the page. */
export const AWAY_AFTER_MS = 10 * 60_000;
/** The least that taking a supplied system takes from somebody who is away, and that its reserves last once it is cut off: long enough to be noticed by anyone who looks in once a day. */
export const AWAY_NOTICE_MS = 24 * 60 * 60_000;
/** When a siege is over that began at `start`, in place of `usual`, for a holder last seen at `seenAt`, or null if they are here. It is settled as the siege begins, and coming back does not change it: nobody is worse off for looking in. */
export const awayNotice = (usual: number, start: number, seenAt: number | null): number => (seenAt === null || start - seenAt < AWAY_AFTER_MS ? usual : Math.max(usual, start + AWAY_NOTICE_MS));
