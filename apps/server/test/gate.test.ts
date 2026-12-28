import type { IncomingMessage } from 'node:http';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ADMIN_PATH, PROTOCOL_VERSION, generateGalaxy, type ServerMessage } from '@galaxy/shared';
import { Admin } from '../src/admin.ts';
import { Gate, MAX_NEW_PILOTS, MAX_OPEN, MAX_OPENED, MAX_WRONG, householdOf } from '../src/gate.ts';
import { startServer, type RunningServer } from '../src/server.ts';
import { MemoryStore } from '../src/store.ts';
import { World } from '../src/world.ts';

const from = (remoteAddress: string, headers: Record<string, string> = {}) => ({ socket: { remoteAddress }, headers }) as unknown as IncomingMessage;

describe('addresses', () => {
  it('are taken household by household', () => {
    expect(householdOf('203.0.113.9')).toBe('203.0.113.9');
    expect(householdOf('::ffff:203.0.113.9')).toBe('203.0.113.9');
    expect(householdOf('2001:db8:0:12:aaaa::1')).toBe(householdOf('2001:0db8:0000:0012:bbbb:1:2:3'));
    expect(householdOf('2001:db8:0:12::1')).not.toBe(householdOf('2001:db8:0:13::1'));
    expect(householdOf('2001:db8::1')).toBe('2001:db8:0:0::/64');
    expect(householdOf('fe80::1%eth0')).toBe('fe80:0:0:0::/64');
  });

  it('come from the header the host sets, and not from anything a visitor can add to it', () => {
    const gate = new Gate({ addressHeader: 'X-Forwarded-For' });
    expect(gate.addressOf(from('10.0.0.1', { 'x-forwarded-for': '1.1.1.1, 203.0.113.9' }))).toBe('203.0.113.9');
    expect(gate.addressOf(from('10.0.0.1', { 'x-forwarded-for': 'rubbish' }))).toBe('10.0.0.1');
    // Unless there is such a header it counts for nothing, and this machine itself is not limited.
    expect(new Gate().addressOf(from('203.0.113.5', { 'cf-connecting-ip': '1.1.1.1' }))).toBe('203.0.113.5');
    expect(new Gate().addressOf(from('::ffff:127.0.0.1'))).toBeNull();
    expect(gate.addressOf(from('127.0.0.1', { 'x-forwarded-for': '203.0.113.9' }))).toBe('203.0.113.9');
  });
});

describe('the gate', () => {
  it('lets in new pilots with a code, however it is typed, and stops guessing', () => {
    let now = 0;
    const gate = new Gate({ invites: ['Red-Giant-7', 'second-code'], now: () => now });
    expect(gate.admit('a', undefined)).toEqual({ code: 'invite-needed', message: '' });
    expect(gate.admit('a', ' red-giant-7 ')).toBeNull();
    expect(gate.admit('a', 'second-code')).toBeNull();
    for (let i = 0; i < MAX_WRONG; i++) expect(gate.admit('b', `guess${i}`)?.code).toBe('invite-needed');
    // Even the right one does not work then, or guessing could go on.
    expect(gate.admit('b', 'red-giant-7')?.code).toBe('too-many');
    expect(gate.admit('c', 'red-giant-7')).toBeNull();
    now += 3_600_000;
    expect(gate.admit('b', 'red-giant-7')).toBeNull();
  });

  it('limits how many pilots an address starts in a day, and how many connections it has and makes', () => {
    let now = 0;
    const gate = new Gate({ now: () => now });
    for (let i = 0; i < MAX_NEW_PILOTS; i++) expect(gate.admit('a', undefined)).toBeNull();
    expect(gate.admit('a', undefined)?.code).toBe('too-many');
    expect(gate.admit('b', undefined)).toBeNull();
    now += 86_400_000;
    expect(gate.admit('a', undefined)).toBeNull();
    for (let i = 0; i < 100; i++) expect(gate.admit(null, undefined)).toBeNull();

    for (let i = 0; i < MAX_OPEN; i++) gate.enter('a');
    expect(gate.allows('a')).toBe(false);
    expect(gate.allows('b')).toBe(true);
    gate.exit('a');
    expect(gate.allows('a')).toBe(true);
    for (let i = MAX_OPEN; i < MAX_OPENED; i++) {
      gate.enter('a');
      gate.exit('a');
    }
    expect(gate.allows('a')).toBe(false);
    now += 60_000;
    expect(gate.allows('a')).toBe(true);
  });
});

describe('a server with a gate', () => {
  const KEY = 'a-key-nobody-would-guess';
  let server: RunningServer;
  let world: World;
  let base: string;
  const sockets: WebSocket[] = [];

  beforeEach(async () => {
    world = new World(generateGalaxy(7, 200), new MemoryStore());
    const gate = new Gate({ invites: ['red-giant-7'], addressHeader: 'x-visitor' });
    server = await startServer({ world, port: 0, host: '127.0.0.1', allowedOrigins: [], gate, admin: new Admin(world, gate, KEY), tickMs: 20 });
    base = `http://127.0.0.1:${server.port}`;
  });
  afterEach(async () => {
    for (const socket of sockets.splice(0)) socket.close();
    await server.close();
  });

  /** Says hello from an address, and gives the first answer and whatever closes the connection. */
  async function hello(address: string, more: object = {}) {
    const socket = new WebSocket(`${base.replace('http', 'ws')}/ws`, { headers: { 'x-visitor': address } } as never);
    sockets.push(socket);
    const messages: ServerMessage[] = [];
    const closed = new Promise<number>((resolve) => socket.addEventListener('close', (event) => resolve(event.code)));
    const first = new Promise<ServerMessage>((resolve, reject) => {
      socket.addEventListener('message', (event) => {
        messages.push(JSON.parse(String(event.data)) as ServerMessage);
        resolve(messages[0]!);
      });
      socket.addEventListener('error', () => reject(new Error('refused')));
    });
    socket.addEventListener('open', () => socket.send(JSON.stringify({ type: 'hello', version: PROTOCOL_VERSION, ...more })));
    return { socket, first: await first, closed, messages };
  }
  const admin = (body?: object, key = KEY, address = '203.0.113.1') =>
    fetch(base + ADMIN_PATH, { method: body ? 'POST' : 'GET', headers: { authorization: `Bearer ${key}`, 'x-visitor': address }, body: body && JSON.stringify(body) });

  it('asks new pilots for an invitation, and never old ones', async () => {
    const stranger = await hello('203.0.113.1');
    expect(stranger.first).toMatchObject({ type: 'error', code: 'invite-needed' });
    expect(await stranger.closed).toBe(1008);
    expect(world.snapshot().players).toHaveLength(0);
    const { first } = await hello('203.0.113.1', { invite: 'RED-GIANT-7' });
    if (first.type !== 'welcome') throw new Error('not let in');
    const back = await hello('203.0.113.2', { token: first.token });
    expect(back.first).toMatchObject({ type: 'welcome', you: first.you });
  });

  it('refuses more connections than one address may have, and lets others in', async () => {
    const { first } = await hello('203.0.113.1', { invite: 'red-giant-7' });
    const { token } = first as { token: string };
    await Promise.all(Array.from({ length: MAX_OPEN - 1 }, () => hello('203.0.113.1', { token })));
    await expect(hello('203.0.113.1', { token })).rejects.toThrow('refused');
    expect((await hello('203.0.113.2', { token })).first.type).toBe('welcome');
  });

  it('lets whoever has the key see, rename and remove pilots', async () => {
    const ada = await hello('203.0.113.1', { invite: 'red-giant-7', name: 'Ada' });
    const { you: id, token } = ada.first as { you: string; token: string };
    const { pilots } = (await (await admin()).json()) as { pilots: object[] };
    expect(pilots).toMatchObject([{ id, name: 'Ada', online: true, ships: 1, acted: false }]);
    expect(JSON.stringify(pilots)).not.toMatch(/token|203\.0/i);
    expect(await (await admin({ action: 'rename', id, name: 'Nicer <Name>' })).json()).toEqual({ ok: true });
    expect(world.roster()[0]!.name).toBe('Nicer Name');
    expect((await admin({ action: 'rename', id: 'p_none', name: 'X' })).status).toBe(409);
    expect((await admin({ action: 'explode', id })).status).toBe(400);
    // There is nothing to reset until a pilot is saved.
    expect((await admin({ action: 'reset', id })).status).toBe(409);
    await world.logins.secure(id, 'Ada', 'four green hills');
    expect(await (await admin({ action: 'reset', id })).json()).toMatchObject({ ok: true, name: 'Ada', recovery: expect.stringMatching(/-/) });
    expect((await admin({ action: 'remove', id: 'x'.repeat(5000) }).catch(() => ({ status: 0 }))).status).not.toBe(200);

    expect(await (await admin({ action: 'remove', id })).json()).toEqual({ ok: true });
    expect(await ada.closed).toBe(1008);
    expect(ada.messages).toContainEqual(expect.objectContaining({ type: 'news', text: expect.stringContaining('renamed Nicer Name') }));
    expect(ada.messages.at(-1)).toMatchObject({ type: 'error', code: 'removed' });
    expect(world.snapshot().players).toEqual([]);
    // Their key opens nothing now, and without the invitation they cannot simply start again.
    expect((await hello('203.0.113.1', { token })).first).toMatchObject({ code: 'no-pilot' });
    expect((await hello('203.0.113.1')).first).toMatchObject({ code: 'invite-needed' });
  });

  it('keeps everyone else out of that', async () => {
    expect((await fetch(base + ADMIN_PATH)).status).toBe(401);
    for (let i = 1; i < MAX_WRONG; i++) expect((await admin(undefined, `wrong${i}`, '203.0.113.9')).status).toBe(401);
    expect((await admin(undefined, 'wrong', '203.0.113.9')).status).toBe(401);
    expect((await admin(undefined, KEY, '203.0.113.9')).status).toBe(429);
    expect((await admin()).status).toBe(200);
    expect(() => new Admin(world, new Gate(), 'short')).toThrow('at least 16');
  });
});
