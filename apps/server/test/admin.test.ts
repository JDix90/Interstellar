import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ADMIN_PATH, PROTOCOL_VERSION, generateGalaxy, type AdminReport, type ServerMessage } from '@galaxy/shared';
import { Admin } from '../src/admin.ts';
import { Gate } from '../src/gate.ts';
import { hashToken } from '../src/logins.ts';
import { startServer, type RunningServer } from '../src/server.ts';
import { MemoryStore } from '../src/store.ts';
import { World } from '../src/world.ts';

const galaxy = generateGalaxy(7, 200);

describe('the admin of a galaxy', () => {
  let store: MemoryStore;
  let world: World;
  let server: RunningServer;
  let copies = 0;
  const sockets: WebSocket[] = [];
  beforeEach(async () => {
    copies = 0;
    store = new MemoryStore();
    world = new World(galaxy, store, Date.now, Math.random, 1, false, false, true);
    const gate = new Gate({ addressHeader: 'x-visitor' });
    const admin = new Admin(world, gate, null, { invited: true, keepDays: 14, backups: () => ({ last: 5, count: copies }), backUp: () => void copies++ });
    server = await startServer({ world, port: 0, host: '127.0.0.1', allowedOrigins: [], tickMs: 20, gate, admin });
  });
  afterEach(async () => {
    for (const socket of sockets.splice(0)) socket.close();
    await server.close();
  });

  const pilot = async (name: string, saved = true) => {
    const { playerId, token } = world.join(undefined, name);
    if (saved) expect(await world.logins.secure(playerId, name, `${name} has a long password`)).toMatchObject({ ok: true });
    return { id: playerId, token };
  };
  const first = async () => {
    const ada = await pilot('Ada');
    expect(world.logins.claimAdmin(null, ada.id, world.logins.offerAdmin()!)).toEqual({ ok: true });
    return ada;
  };
  const ask = async (token: string | null, request?: object, from = '203.0.113.1') => {
    const response = await fetch(`http://127.0.0.1:${server.port}${ADMIN_PATH}`, { method: request ? 'POST' : 'GET', headers: { 'x-visitor': from, ...(token !== null && { authorization: `Bearer ${token}` }) }, body: request && JSON.stringify(request) });
    return { status: response.status, body: (await response.json()) as AdminReport & { message: string; recovery: string } };
  };

  it('is whoever is saved and has the code the server shows, which works once', async () => {
    const code = world.logins.offerAdmin()!;
    const guest = await pilot('Guest', false);
    expect(world.logins.standing(guest.id)).toBe('open');
    expect(world.logins.claimAdmin(null, guest.id, code)).toMatchObject({ ok: false });
    const [ada, bob] = [await pilot('Ada'), await pilot('Bob')];
    expect(world.logins.claimAdmin(null, ada.id, 'AAAA-AAAA-AAAA-AAAA')).toMatchObject({ ok: false });
    expect(world.logins.claimAdmin(null, ada.id, code.toLowerCase())).toEqual({ ok: true });
    expect(world.logins.claimAdmin(null, bob.id, code)).toMatchObject({ ok: false });
    expect([ada, bob, guest].map(({ id }) => world.logins.standing(id))).toEqual(['yes', 'no', 'no']);
    expect(world.logins.offerAdmin()).toBeNull();
    // It is still so when the server starts again, and nothing of the code is kept.
    const later = new World(galaxy, store);
    expect([later.logins.isAdmin(ada.id), later.logins.offerAdmin()]).toEqual([true, null]);
    expect(JSON.stringify([...store.logins.values()])).not.toContain(code);
  });

  it('cannot be found by guessing', async () => {
    const code = world.logins.offerAdmin()!;
    const ada = await pilot('Ada');
    for (let i = 0; i < 10; i++) world.logins.claimAdmin('a', ada.id, `guess ${i}`);
    expect(world.logins.claimAdmin('a', ada.id, code)).toMatchObject({ code: 'too-many' });
    // Which does not keep anyone from signing in elsewhere.
    expect(await world.logins.signIn('b', 'Ada', 'Ada has a long password')).toMatchObject({ ok: true });
  });

  it('is told over the connection they play on', async () => {
    const code = world.logins.offerAdmin()!;
    const { token } = await pilot('Ada');
    const socket = new WebSocket(`ws://127.0.0.1:${server.port}/ws`);
    sockets.push(socket);
    const inbox: ServerMessage[] = [];
    socket.addEventListener('message', (event) => inbox.push(JSON.parse(String(event.data)) as ServerMessage));
    await new Promise((resolve) => socket.addEventListener('open', resolve));
    socket.send(JSON.stringify({ type: 'hello', version: PROTOCOL_VERSION, token }));
    socket.send(JSON.stringify({ type: 'claim', code }));
    await expect.poll(() => inbox.find(({ type }) => type === 'login')).toMatchObject({ name: 'Ada', admin: 'yes' });
    expect(inbox.find(({ type }) => type === 'welcome')).toMatchObject({ admin: 'open' });
    expect((await ask(token)).body.deeds).toHaveLength(1);
  });

  it('sees every pilot and how the game is running, and nobody else does', async () => {
    const ada = await first();
    const bob = await pilot('Bob', false);
    const { status, body } = await ask(ada.token);
    expect(status).toBe(200);
    expect(body).toMatchObject({ you: 'Ada', galaxy: { systems: 200, season: null }, server: { invited: true, keepDays: 14, backups: { last: 5, count: 0 } } });
    expect(body.pilots.map(({ name, login, admin, devices }) => [name, login, admin, devices])).toEqual([['Ada', 'Ada', true, 1], ['Bob', null, false, 1]]);
    // Nothing that would open anyone is in it.
    const text = JSON.stringify(body);
    for (const secret of [ada.token, hashToken(ada.token), bob.token, hashToken(bob.token), store.logins.get(ada.id)!.hash, store.logins.get(ada.id)!.salt]) expect(text).not.toContain(secret);

    for (const [token, request] of [[bob.token], [null], ['made-up'], [bob.token, { action: 'admin', id: bob.id, on: true }], [bob.token, { action: 'remove', id: ada.id }]] as const) {
      const refused = await ask(token, request);
      expect(refused.status).toBe(401);
      expect(Object.keys(refused.body)).toEqual(['message']);
    }
    expect(world.roster()).toHaveLength(2);
    for (let i = 0; i < 10; i++) await ask(`guess ${i}`, undefined, '203.0.113.9');
    expect((await ask(ada.token, undefined, '203.0.113.9')).status).toBe(429);
  });

  it('can add pilots played by the computer, and remove them like anyone', async () => {
    const ada = await first();
    expect((await ask(ada.token, { action: 'bot', kind: 'tyrant' })).status).toBe(400);
    expect((await ask(ada.token, { action: 'bot', kind: 'settler' })).status).toBe(200);
    const { pilots, deeds } = (await ask(ada.token)).body;
    const bot = pilots.find((pilot) => pilot.bot !== null)!;
    expect(bot).toMatchObject({ bot: 'settler', login: null, admin: false });
    expect(pilots.find(({ id }) => id === ada.id)!.bot).toBeNull();
    expect(deeds.some(({ what }) => what === `Added a computer pilot: ${bot.name}, settler.`)).toBe(true);
    expect((await ask(ada.token, { action: 'remove', id: bot.id })).status).toBe(200);
    expect(world.bots()).toEqual([]);
  });

  it('can rename, sign out, help back in and remove, and it is all written down', async () => {
    const ada = await first();
    const bob = await pilot('Bob');
    expect((await ask(ada.token, { action: 'rename', id: bob.id, name: 'Robert' })).status).toBe(200);
    expect((await ask(ada.token, { action: 'signout', id: bob.id })).status).toBe(200);
    expect(world.knows(bob.token)).toBe(false);
    const { recovery } = (await ask(ada.token, { action: 'reset', id: bob.id })).body;
    expect(await world.logins.recover('x', 'Bob', recovery, 'a new long password')).toMatchObject({ ok: true });
    expect((await ask(ada.token, { action: 'backup' })).status).toBe(200);
    expect(copies).toBe(1);
    expect((await ask(ada.token, { action: 'remove', id: bob.id })).status).toBe(200);
    expect(world.roster().map(({ name }) => name)).toEqual(['Ada']);
    const { deeds } = (await ask(ada.token)).body;
    expect(deeds.map(({ what }) => what)).toEqual(['Removed Robert.', 'Backed up the save.', 'Gave Robert a new recovery code.', 'Signed Robert out everywhere.', 'Renamed Bob to Robert.']);
    expect(JSON.stringify(deeds)).not.toContain(recovery);
    expect(new World(galaxy, store).overview().deeds).toHaveLength(5);
    const guest = await pilot('Guest', false);
    expect((await ask(ada.token, { action: 'signout', id: guest.id })).status).toBe(409);
    for (const nonsense of [{}, { action: 'admin', id: bob.id }, { action: 'announce', text: '  ' }, { action: 'announce', text: 'x'.repeat(241) }]) expect((await ask(ada.token, nonsense)).status).toBe(400);
  });

  it('can share the work, but never leave the galaxy without an admin', async () => {
    const [ada, bob] = [await first(), await pilot('Bob')];
    expect((await ask(ada.token, { action: 'admin', id: ada.id, on: false })).status).toBe(409);
    expect((await ask(ada.token, { action: 'remove', id: ada.id })).status).toBe(409);
    expect((await ask(ada.token, { action: 'admin', id: bob.id, on: true })).status).toBe(200);
    expect((await ask(bob.token)).status).toBe(200);
    // Nor can one take over another by way of their recovery code.
    expect((await ask(bob.token, { action: 'reset', id: ada.id })).status).toBe(409);
    expect((await ask(ada.token, { action: 'admin', id: bob.id, on: false })).status).toBe(200);
    expect((await ask(bob.token)).status).toBe(401);
  });

  it('can tell everyone something, whether they are here or not', async () => {
    const ada = await first();
    const bob = await pilot('Bob', false);
    const heard: string[] = [];
    world.onNews = (id, text) => heard.push(`${id}|${text}`);
    world.leave(bob.id);
    expect((await ask(ada.token, { action: 'announce', text: ' Back  at nine. ' })).status).toBe(200);
    await expect.poll(() => heard).toContain(`${ada.id}|From the admin: Back at nine.`);
    expect(world.logFor(bob.id).log.filter((entry) => entry.unread).some(({ text }) => text === 'From the admin: Back at nine.')).toBe(true);
  });
});
