import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PROTOCOL_VERSION, generateGalaxy, type ServerMessage } from '@galaxy/shared';
import { MAX_KEYS, MAX_WRONG_HERE, MAX_WRONG_NAME, hashToken } from '../src/logins.ts';
import { startServer, type RunningServer } from '../src/server.ts';
import { MemoryStore, SqliteStore } from '../src/store.ts';
import { World } from '../src/world.ts';

const galaxy = generateGalaxy(7, 200);
const DAY = 86_400_000;

describe('saved pilots', () => {
  let now = 1_000_000;
  let store: MemoryStore;
  let world: World;
  beforeEach(() => {
    now = 1_000_000;
    store = new MemoryStore();
    world = new World(galaxy, store, () => now);
  });
  const ada = async () => {
    const joined = world.join(undefined, 'Ada');
    const saved = await world.logins.secure(joined.playerId, 'Ada', 'four green hills');
    if (!saved.ok) throw new Error(saved.message);
    return { ...joined, recovery: saved.recovery };
  };

  it('open on another device with a name and password, however the name is written', async () => {
    const { playerId, token } = await ada();
    const signed = await world.logins.signIn('phone', ' aDa ', 'four green hills');
    if (!signed.ok) throw new Error(signed.message);
    expect(signed.token).not.toBe(token);
    expect(world.join(signed.token, undefined).playerId).toBe(playerId);
    expect(world.join(token, undefined).playerId).toBe(playerId);
    expect(store.accounts.size).toBe(1);
  });

  it('keep only hashes of what opens them', async () => {
    const { token, recovery } = await ada();
    const kept = JSON.stringify([[...store.keys.values()], [...store.logins.values()], [...store.accounts.values()]]);
    for (const secret of [token, recovery, recovery.replaceAll('-', ''), 'four green hills']) expect(kept).not.toContain(secret);
  });

  it('refuse a wrong password and an unknown name in the same words', async () => {
    await ada();
    const wrong = await world.logins.signIn('x', 'Ada', 'four green hill');
    expect(wrong).toMatchObject({ ok: false, code: 'wrong-login' });
    expect(await world.logins.signIn('x', 'Nobody', 'four green hills')).toEqual(wrong);
  });

  it('stop guesses from one address, and for one name from many', async () => {
    await ada();
    for (let i = 0; i < MAX_WRONG_HERE; i++) await world.logins.signIn('a', 'Ada', `wrong guess ${i}`);
    expect(await world.logins.signIn('a', 'Ada', 'four green hills')).toMatchObject({ code: 'too-many' });
    expect(await world.logins.signIn('b', 'Ada', 'four green hills')).toMatchObject({ ok: true });
    for (let i = MAX_WRONG_HERE; i < MAX_WRONG_NAME; i++) await world.logins.recover(`c${i}`, 'ada', 'AAAA', 'another good one');
    expect(await world.logins.signIn('d', 'Ada', 'four green hills')).toMatchObject({ code: 'too-many' });
    now += 3_600_001;
    expect(await world.logins.signIn('a', 'Ada', 'four green hills')).toMatchObject({ ok: true });
  }, 20_000);

  it('want a name nobody has and a password that is not plain to guess', async () => {
    await ada();
    const bob = world.join(undefined, 'Bob').playerId;
    expect(await world.logins.secure(bob, 'ADA', 'some long words')).toMatchObject({ code: 'name-taken' });
    expect(await world.logins.secure(bob, 'b', 'some long words')).toMatchObject({ code: 'bad-name' });
    for (const weak of ['short', 'password', 'aaaaaaaaaaa']) expect(await world.logins.secure(bob, 'Bob', weak)).toMatchObject({ code: 'bad-password' });
    const both = await Promise.all([world.logins.secure(bob, 'Bob', 'some long words'), world.logins.secure(world.join(undefined, 'Bo').playerId, 'bob', 'other long words')]);
    expect(both.map(({ ok }) => ok)).toEqual([true, false]);
    expect(await world.logins.secure(bob, 'Bobby', 'some long words')).toMatchObject({ ok: false });
  });

  it('get a new password with the recovery code, which works once and signs every device out', async () => {
    const { token, recovery, playerId } = await ada();
    const done = await world.logins.recover('x', 'Ada', recovery.toLowerCase().replaceAll('-', ' '), 'three red boats');
    if (!done.ok) throw new Error(done.message);
    expect(world.knows(token)).toBe(false);
    expect(world.join(done.token, undefined).playerId).toBe(playerId);
    expect(await world.logins.signIn('x', 'Ada', 'four green hills')).toMatchObject({ ok: false });
    expect(await world.logins.signIn('x', 'Ada', 'three red boats')).toMatchObject({ ok: true });
    expect(await world.logins.recover('x', 'Ada', recovery, 'two blue birds')).toMatchObject({ ok: false });
    expect(done.recovery).not.toBe(recovery);
    const reset = world.logins.reset(playerId)!;
    expect(await world.logins.recover('x', 'Ada', done.recovery, 'two blue birds')).toMatchObject({ ok: false });
    expect(await world.logins.recover('x', 'Ada', reset.recovery, 'two blue birds')).toMatchObject({ ok: true });
  });

  it('change their password only for whoever knows it, and stay open where it was changed', async () => {
    const { token, playerId } = await ada();
    const phone = await world.logins.signIn('x', 'Ada', 'four green hills');
    if (!phone.ok) throw new Error(phone.message);
    expect(await world.logins.change('x', playerId, hashToken(token), 'not it at all', 'three red boats')).toMatchObject({ ok: false });
    expect(await world.logins.change('x', playerId, hashToken(token), 'four green hills', 'three red boats')).toMatchObject({ ok: true });
    expect([world.knows(token), world.knows(phone.token)]).toEqual([true, false]);
  });

  it('can be signed out of, but not while nothing else would open them', async () => {
    const guest = world.join(undefined, 'Bob');
    expect(world.logins.signOut(guest.playerId, hashToken(guest.token))).toMatchObject({ ok: false });
    const { playerId, token } = await ada();
    expect(world.logins.signOut(playerId, hashToken(token))).toEqual({ ok: true });
    expect(world.knows(token)).toBe(false);
    // Nor does the first key come back when the server starts again.
    expect(new World(galaxy, store, () => now).knows(token)).toBe(false);
  });

  it('are still there after a long time away, though what they held is not', async () => {
    const { playerId, token } = await ada();
    const guest = world.join(undefined, 'Bob');
    for (const id of [playerId, guest.playerId]) world.leave(id);
    world.keepFor = DAY;
    now += 2 * DAY;
    world.tick();
    expect(store.accounts.size).toBe(0);
    expect(world.knows(guest.token)).toBe(false);
    const back = world.join(token, undefined);
    expect(back.playerId).toBe(playerId);
    expect(store.accounts.get(playerId)!.name).toBe('Ada');
    expect([...store.ships.values()].filter(({ owner }) => owner === playerId)).not.toHaveLength(0);
  });

  it('are gone once removed', async () => {
    const { playerId, token } = await ada();
    expect(world.remove(playerId)).toEqual({ ok: true });
    expect([world.knows(token), store.keys.size, store.logins.size]).toEqual([false, 0, 0]);
    expect(await world.logins.signIn('x', 'Ada', 'four green hills')).toMatchObject({ code: 'wrong-login' });
  });

  it('have a limited number of keys, of which the longest unused goes first', async () => {
    const { playerId, token } = await ada();
    const keys = Array.from({ length: MAX_KEYS }, () => ((now += 1000), world.logins.issue(playerId)));
    expect(world.knows(token)).toBe(false);
    expect(keys.every((key) => world.knows(key))).toBe(true);
  });

  it('are kept in a save file, and pilots from before there were keys keep theirs', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'tide-'));
    try {
      const file = join(dir, 'save.db');
      let saves = new SqliteStore(file);
      let kept = new World(galaxy, saves, () => now);
      const one = kept.join(undefined, 'Ada');
      const two = kept.join(undefined, 'Bob');
      expect(await kept.logins.secure(one.playerId, 'Ada', 'four green hills')).toMatchObject({ ok: true });
      kept.rest();
      // As an older version of the game would have left Bob.
      saves.deleteKey(hashToken(two.token));
      saves.commit();
      saves.close();
      saves = new SqliteStore(file);
      kept = new World(galaxy, saves, () => now);
      expect(kept.join(one.token, undefined).playerId).toBe(one.playerId);
      expect(kept.join(two.token, undefined).playerId).toBe(two.playerId);
      const signed = await kept.logins.signIn('x', 'ada', 'four green hills');
      expect(signed.ok && kept.join(signed.token, undefined).playerId).toBe(one.playerId);
      saves.close();
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  it('write nothing once the server is stopping', async () => {
    const { playerId } = world.join(undefined, 'Ada');
    const saving = world.logins.secure(playerId, 'Ada', 'four green hills');
    world.rest();
    expect(await saving).toMatchObject({ ok: false });
    expect(store.logins.size).toBe(0);
  });
});

describe('a server that pilots sign in to', () => {
  let server: RunningServer;
  let world: World;
  const sockets: WebSocket[] = [];
  beforeEach(async () => {
    world = new World(galaxy, new MemoryStore());
    server = await startServer({ world, port: 0, host: '127.0.0.1', allowedOrigins: [], tickMs: 20 });
  });
  afterEach(async () => {
    for (const socket of sockets.splice(0)) socket.close();
    await server.close();
  });

  async function client() {
    const socket = new WebSocket(`ws://127.0.0.1:${server.port}/ws`);
    sockets.push(socket);
    const inbox: ServerMessage[] = [];
    socket.addEventListener('message', (event) => inbox.push(JSON.parse(String(event.data)) as ServerMessage));
    await new Promise((resolve) => socket.addEventListener('open', resolve));
    const next = async <T extends ServerMessage['type']>(type: T) => {
      for (const from = Date.now(); Date.now() - from < 3000; await new Promise((resolve) => setTimeout(resolve, 10))) {
        const i = inbox.findIndex((message) => message.type === type);
        if (i >= 0) return inbox.splice(i, 1)[0] as Extract<ServerMessage, { type: T }>;
      }
      throw new Error(`no ${type}`);
    };
    const send = (message: object) => socket.send(JSON.stringify(message));
    const hello = (token?: string) => (send({ type: 'hello', version: PROTOCOL_VERSION, token }), next('welcome'));
    return { send, next, hello, inbox };
  }

  it('never makes a new pilot for a key it does not know', async () => {
    const lost = await client();
    lost.send({ type: 'hello', version: PROTOCOL_VERSION, token: 'from-another-save' });
    expect((await lost.next('error')).code).toBe('no-pilot');
    expect(world.roster()).toHaveLength(0);
  });

  it('gives a second device the same pilot, and signs others out when the password changes', async () => {
    const computer = await client();
    const { you, login } = await computer.hello();
    expect(login).toBeNull();
    computer.send({ type: 'secure', name: 'Ada', password: 'four green hills' });
    expect((await computer.next('login')).recovery).toMatch(/^[A-Z2-9]{4}(-[A-Z2-9]{4}){3}$/);

    const door = await client();
    door.send({ type: 'signin', name: 'ada', password: 'four green hills' });
    const { token } = await door.next('signed');
    const phone = await client();
    expect(await phone.hello(token)).toMatchObject({ you, login: 'Ada' });
    expect(world.roster()).toHaveLength(1);

    computer.send({ type: 'password', old: 'four green hills', password: 'three red boats' });
    expect(await computer.next('login')).toMatchObject({ name: 'Ada', recovery: null });
    expect((await phone.next('error')).code).toBe('signed-out');
    expect(world.roster()[0]!.online).toBe(true);
  });

  it('shows each device the system it is looking at', async () => {
    await server.close();
    world = new World(galaxy, new MemoryStore(), Date.now, Math.random, 1, false, true, true);
    server = await startServer({ world, port: 0, host: '127.0.0.1', allowedOrigins: [], tickMs: 20 });
    const computer = await client();
    const { you, token } = await computer.hello();
    const home = world.snapshot().ships.find(({ owner }) => owner === you)!.at;
    const phone = await client();
    await phone.hello(token);
    computer.send({ type: 'view', system: home });
    expect((await computer.next('field')).system).toBe(home);
    phone.send({ type: 'view', system: galaxy.systems.find(({ id }) => id !== home)!.id });
    phone.send({ type: 'view', system: null });
    await new Promise((resolve) => setTimeout(resolve, 100));
    computer.inbox.length = 0;
    expect((await computer.next('field')).system).toBe(home);
    expect(phone.inbox.some(({ type }) => type === 'field')).toBe(false);
  });
});
