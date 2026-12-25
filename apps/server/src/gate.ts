import { createHash, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import { isIP } from 'node:net';
import type { ErrorCode } from '@galaxy/shared';

// Who may come in. A new pilot needs an invitation, if the server asks for
// them, and one address can only do so much. Addresses are held in memory for
// as long as that takes and are never saved.

/** Connections one address may have open: enough for a household, or a few friends in one place. */
export const MAX_OPEN = 20;
/** Connections one address may make in a minute. */
export const MAX_OPENED = 60;
/** New pilots one address may start in a day. */
export const MAX_NEW_PILOTS = 5;
/** Wrong invitations, or wrong keys, one address may give in an hour. */
export const MAX_WRONG = 10;
const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
/** With more addresses than this to remember, those with nothing recent are forgotten. */
const MANY = 5000;

/** Whether two secrets are the same, without giving away by how long it takes how close they are. */
export function sameSecret(a: string, b: string): boolean {
  const digest = (text: string) => createHash('sha256').update(text).digest();
  return timingSafeEqual(digest(a), digest(b));
}

/** Counts how often something has happened for each address within a length of time. */
export class Tally {
  private readonly times = new Map<string, number[]>();
  private readonly most: number;
  private readonly within: number;

  constructor(most: number, within: number) {
    this.most = most;
    this.within = within;
  }

  full(address: string, now: number): boolean {
    return this.recent(address, now).length >= this.most;
  }

  add(address: string, now: number): void {
    if (this.times.size >= MANY) for (const known of [...this.times.keys()]) this.recent(known, now);
    this.times.set(address, [...this.recent(address, now), now]);
  }

  private recent(address: string, now: number): number[] {
    const times = (this.times.get(address) ?? []).filter((at) => now - at < this.within);
    if (times.length > 0) this.times.set(address, times);
    else this.times.delete(address);
    return times;
  }
}

/** The part of an address that belongs to one household: all of an IPv4 one, or the first half of an IPv6 one. */
export function householdOf(address: string): string {
  const plain = address.replace(/^::ffff:(?=\d+\.)/i, '').replace(/%.*$/, '');
  if (isIP(plain) !== 6) return plain;
  const [head, tail] = plain.toLowerCase().split('::') as [string, string | undefined];
  const parts = head === '' ? [] : head.split(':');
  const rest = tail ? tail.split(':') : [];
  if (tail !== undefined) while (parts.length + rest.length < 8) parts.push('0');
  return `${[...parts, ...rest].slice(0, 4).map((part) => part.replace(/^0+(?=.)/, '')).join(':')}::/64`;
}

const isLocal = (address: string) => /^(127\.|::1$|::ffff:127\.)/i.test(address);

export interface GateOptions {
  /** Codes that let a new pilot in. With none, anyone may start one. */
  invites?: readonly string[];
  /** A header that the host sets to the visitor's own address, for a server that is reached through one. */
  addressHeader?: string;
  now?: () => number;
}

export class Gate {
  private readonly invites: readonly string[];
  private readonly header: string | undefined;
  private readonly now: () => number;
  private readonly open = new Map<string, number>();
  private readonly opened = new Tally(MAX_OPENED, MINUTE_MS);
  private readonly pilots = new Tally(MAX_NEW_PILOTS, DAY_MS);
  private readonly wrong = new Tally(MAX_WRONG, HOUR_MS);
  private warned = false;

  constructor({ invites = [], addressHeader, now = Date.now }: GateOptions = {}) {
    this.invites = invites.map((invite) => this.tidy(invite)).filter(Boolean);
    this.header = addressHeader?.toLowerCase();
    this.now = now;
  }

  /** Where a request comes from, or null for this machine itself, which is not limited. */
  addressOf(request: IncomingMessage): string | null {
    const direct = request.socket.remoteAddress ?? '';
    if (this.header) {
      // The last is the one added nearest to here; any before it could have been made up by the visitor.
      const given = String(request.headers[this.header] ?? '').split(',').at(-1)!.trim();
      return householdOf(isIP(given) ? given : direct);
    }
    if (request.headers['x-forwarded-for'] !== undefined && !this.warned) {
      this.warned = true;
      console.warn('Visitors are coming through a proxy, so they all seem to have one address and share its limits. Set ADDRESS_HEADER to the header that has their own.');
    }
    return isLocal(direct) ? null : householdOf(direct);
  }

  /** Whether an address may open another connection. */
  allows(address: string | null): boolean {
    return address === null || ((this.open.get(address) ?? 0) < MAX_OPEN && !this.opened.full(address, this.now()));
  }

  enter(address: string | null): void {
    if (address === null) return;
    this.open.set(address, (this.open.get(address) ?? 0) + 1);
    this.opened.add(address, this.now());
  }

  exit(address: string | null): void {
    if (address === null) return;
    const left = (this.open.get(address) ?? 1) - 1;
    if (left > 0) this.open.set(address, left);
    else this.open.delete(address);
  }

  /** Whether a new pilot may start, or why not. One that may is counted. */
  admit(address: string | null, invite: string | undefined): { code: ErrorCode; message: string } | null {
    const now = this.now();
    if (this.invites.length > 0) {
      if (address !== null && this.wrong.full(address, now)) return { code: 'too-many', message: 'Too many wrong codes. Try again in an hour.' };
      const given = this.tidy(invite ?? '');
      if (given === '') return { code: 'invite-needed', message: '' };
      // Every code is compared, so that the time taken says nothing.
      if (this.invites.filter((code) => sameSecret(code, given)).length === 0) {
        if (address !== null) this.wrong.add(address, now);
        return { code: 'invite-needed', message: 'That code is not one of ours. Check it and try again.' };
      }
    }
    if (address === null) return null;
    if (this.pilots.full(address, now)) return { code: 'too-many', message: 'Too many new pilots have started from your network today. Try again tomorrow.' };
    this.pilots.add(address, now);
    return null;
  }

  private tidy(code: string): string {
    return code.trim().toLowerCase();
  }
}
