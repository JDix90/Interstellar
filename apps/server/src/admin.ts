import type { IncomingMessage, ServerResponse } from 'node:http';
import { MAX_WRONG, Tally, sameSecret, type Gate } from './gate.ts';
import type { Outcome, World } from './world.ts';

// What whoever runs the game can do to its pilots, over HTTP at /admin/pilots.
// It is there only if the server was given a key, which each request must
// carry. scripts/pilots.ts is the way to use it.

export const ADMIN_PATH = '/admin/pilots';
export const MIN_KEY_LENGTH = 16;
const MAX_BODY_BYTES = 1024;

export type AdminRequest = { action: 'rename'; id: string; name: string } | { action: 'remove'; id: string } | { action: 'reset'; id: string };

function parse(body: string): AdminRequest | null {
  try {
    const { action, id, name } = JSON.parse(body) as Record<string, unknown>;
    if (typeof id !== 'string') return null;
    if (action === 'remove' || action === 'reset') return { action, id };
    return action === 'rename' && typeof name === 'string' ? { action, id, name } : null;
  } catch {
    return null;
  }
}

export class Admin {
  private readonly wrong = new Tally(MAX_WRONG, 3_600_000);
  private readonly world: World;
  private readonly gate: Gate;
  private readonly key: string;

  constructor(world: World, gate: Gate, key: string) {
    if (key.length < MIN_KEY_LENGTH) throw new Error(`ADMIN_KEY must be at least ${MIN_KEY_LENGTH} characters long.`);
    this.world = world;
    this.gate = gate;
    this.key = key;
  }

  handle(request: IncomingMessage, response: ServerResponse): void {
    const answer = (status: number, body: unknown) => {
      response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
      response.end(`${JSON.stringify(body)}\n`);
    };
    const from = this.gate.addressOf(request) ?? 'here';
    const now = Date.now();
    if (this.wrong.full(from, now)) return answer(429, { message: 'Too many wrong keys. Try again in an hour.' });
    const given = /^Bearer (.+)$/.exec(request.headers.authorization ?? '')?.[1];
    if (given === undefined || !sameSecret(given, this.key)) {
      this.wrong.add(from, now);
      return answer(401, { message: 'That is not the key.' });
    }
    if (request.method === 'GET') return answer(200, { pilots: this.world.roster() });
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
      if (asked.action === 'reset') {
        const reset = this.world.logins.reset(asked.id);
        return reset ? answer(200, { ok: true, ...reset }) : answer(409, { message: 'That pilot is not saved under a name, so there is nothing to reset.' });
      }
      const outcome = this.carryOut(asked);
      answer(outcome.ok ? 200 : 409, outcome.ok ? { ok: true } : { message: outcome.message });
    });
  }

  private carryOut(asked: Exclude<AdminRequest, { action: 'reset' }>): Outcome {
    if (asked.action === 'remove') return this.world.remove(asked.id);
    if (!this.world.roster().some((pilot) => pilot.id === asked.id)) return { ok: false, code: 'unknown-player', message: 'There is no such pilot.' };
    const outcome = this.world.rename(asked.id, asked.name);
    if (outcome.ok) this.world.onNews(asked.id, `Your pilot has been renamed ${this.world.roster().find((pilot) => pilot.id === asked.id)!.name} by whoever runs this galaxy.`);
    return outcome;
  }
}
