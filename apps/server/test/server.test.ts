import { afterEach, describe, expect, it } from 'vitest';
import { MOST_FLEET, PROTOCOL_VERSION, generateGalaxy, type Governor, type ServerMessage } from '@galaxy/shared';
import { startServer, type RunningServer } from '../src/server.ts';
import { MemoryStore } from '../src/store.ts';
import { World } from '../src/world.ts';

const galaxy = generateGalaxy(7, 200);
let server: RunningServer | null = null;
const sockets: WebSocket[] = [];

afterEach(async () => {
  for (const socket of sockets.splice(0)) socket.close();
  await server?.close();
  server = null;
});

async function boot(): Promise<string> {
  const world = new World(galaxy, new MemoryStore());
  server = await startServer({ world, port: 0, host: '127.0.0.1', allowedOrigins: ['http://localhost:5173'], tickMs: 20 });
  return `ws://127.0.0.1:${server.port}/ws`;
}

/** A client that queues what it receives, so tests can wait for a particular message. */
function client(url: string, options?: { headers: Record<string, string> }) {
  const socket = new WebSocket(url, options as never);
  sockets.push(socket);
  const inbox: ServerMessage[] = [];
  let wake = () => {};
  socket.addEventListener('message', (event) => {
    inbox.push(JSON.parse(String(event.data)) as ServerMessage);
    wake();
  });
  const opened = new Promise<void>((resolve, reject) => {
    socket.addEventListener('open', () => resolve());
    socket.addEventListener('error', () => reject(new Error('connection refused')));
  });
  const closed = new Promise<number>((resolve) => socket.addEventListener('close', (event) => resolve(event.code)));
  async function next<T extends ServerMessage['type']>(type: T, match: (m: Extract<ServerMessage, { type: T }>) => boolean = () => true) {
    const deadline = Date.now() + 3000;
    for (;;) {
      const i = inbox.findIndex((m) => m.type === type && match(m as never));
      if (i >= 0) return inbox.splice(i, 1)[0] as Extract<ServerMessage, { type: T }>;
      if (Date.now() > deadline) throw new Error(`no ${type} message arrived`);
      await new Promise<void>((resolve) => {
        wake = resolve;
        setTimeout(resolve, 50);
      });
    }
  }
  return { socket, opened, closed, next, send: (message: unknown) => socket.send(typeof message === 'string' ? message : JSON.stringify(message)) };
}

describe('game server', () => {
  it('lets two players join and shows each the other moving', async () => {
    const url = await boot();
    const ada = client(url);
    await ada.opened;
    ada.send({ type: 'hello', version: PROTOCOL_VERSION, name: 'Ada' });
    const adaWelcome = await ada.next('welcome');
    expect(adaWelcome.players).toHaveLength(1);

    const bob = client(url);
    await bob.opened;
    bob.send({ type: 'hello', version: PROTOCOL_VERSION, name: 'Bob' });
    const bobWelcome = await bob.next('welcome');
    expect(bobWelcome.players.map((p) => p.name).sort()).toEqual(['Ada', 'Bob']);
    expect(bobWelcome.ships).toHaveLength(2);
    expect(bobWelcome.holdings).toEqual([]);
    expect(bobWelcome.token).not.toBe(adaWelcome.token);

    // Ada hears about Bob arriving.
    const joined = await ada.next('delta', (m) => m.players?.some((p) => p.id === bobWelcome.you) ?? false);
    expect(joined.ships?.[0]?.owner).toBe(bobWelcome.you);

    // Bob orders a move; Ada sees the journey.
    const bobShip = bobWelcome.ships.find((s) => s.owner === bobWelcome.you)!;
    const target = galaxy.systems.find((s) => s.id !== bobShip.at)!.id;
    bob.send({ type: 'move', ships: [bobShip.id], to: target });
    const moved = await ada.next('delta', (m) => m.ships?.some((s) => s.id === bobShip.id && s.journey !== null) ?? false);
    expect(moved.ships![0]!.journey!.stops.at(-1)!.id).toBe(target);

    // Bob leaves; Ada sees him go offline.
    bob.socket.close();
    const left = await ada.next('delta', (m) => m.players?.some((p) => p.id === bobWelcome.you && !p.online) ?? false);
    expect(left.players).toHaveLength(1);
  });

  it('tells only the pilot they serve what a governor thinks and asks', async () => {
    const world = new World(galaxy, new MemoryStore());
    server = await startServer({ world, port: 0, host: '127.0.0.1', allowedOrigins: [], tickMs: 20 });
    const url = `ws://127.0.0.1:${server.port}/ws`;
    const join = async (name: string) => {
      const player = client(url);
      await player.opened;
      player.send({ type: 'hello', version: PROTOCOL_VERSION, name });
      return { ...player, welcome: await player.next('welcome') };
    };
    const ada = await join('Ada');
    const bob = await join('Bob');
    const inside = world as unknown as { governors: Map<string, Governor>; changedGovernor(governor: Governor): void };
    const governor: Governor = { id: 'g_1', name: 'Ilse Varga', owner: ada.welcome.you, at: null, strength: 'envoy', creed: 'strength', loyalty: 12, captor: null, dilemma: null, leavesAt: Date.now() + 60_000, startsAt: 0 };
    inside.governors.set('g_1', governor);
    inside.changedGovernor(governor);
    const heard = async ({ next }: typeof ada) => (await next('delta', (m) => m.governors !== undefined)).governors![0]!;
    expect(await heard(ada)).toMatchObject({ loyalty: 12, creed: 'strength', leavesAt: governor.leavesAt });
    const rumour = { id: 'g_1', owner: ada.welcome.you, loyalty: 100, creed: 'people', leavesAt: null, dilemma: null };
    expect(await heard(bob)).toMatchObject(rumour);
    expect((await join('Cy')).welcome.governors[0]).toMatchObject(rumour);
  });

  it('offers a den to whoever has lost everything, and tells nobody else where it is', async () => {
    const world = new World(galaxy, new MemoryStore(), Date.now, Math.random, 1, true, false, true);
    server = await startServer({ world, port: 0, host: '127.0.0.1', allowedOrigins: [], tickMs: 20 });
    const url = `ws://127.0.0.1:${server.port}/ws`;
    const [ada, bob] = [client(url), client(url)];
    await Promise.all([ada.opened, bob.opened]);
    const heard: string[] = [];
    ada.socket.addEventListener('message', (event) => heard.push(String(event.data)));
    ada.send({ type: 'hello', version: PROTOCOL_VERSION, name: 'Ada' });
    bob.send({ type: 'hello', version: PROTOCOL_VERSION, name: 'Bob' });
    await ada.next('welcome');
    const { you, piracy } = await bob.next('welcome');
    expect(piracy).toEqual({ offer: null, mine: null, known: [] });
    await bob.next('delta', (m) => m.holdings?.some(({ owner }) => owner === you) ?? false);
    const inside = world as unknown as { ruined(account: unknown, from: string): void; free(system: string, t: number): void; accounts: Map<string, unknown>; holdings: Map<string, string> };
    const last = [...inside.holdings].find(([, owner]) => owner === you)![0];
    inside.free(last, Date.now());
    inside.ruined(inside.accounts.get(you), last);
    const { offer } = await bob.next('piracy', (m) => m.offer !== null);
    const den = offer!.dens[0]!;
    bob.send({ type: 'den', at: den });
    await bob.next('piracy', (m) => m.mine?.den === den);
    await ada.next('delta', (m) => m.players?.some((p) => p.id === you && p.pirate !== undefined) ?? false);
    bob.send({ type: 'build', at: den, fit: 'cutter' });
    await bob.next('delta', (m) => m.builds?.some((build) => build.at === den) ?? false);
    // Someone who only now arrives is told no more than the rest.
    const cat = client(url);
    await cat.opened;
    cat.send({ type: 'hello', version: PROTOCOL_VERSION, name: 'Cat' });
    const welcome = await cat.next('welcome');
    // The outskirts of a system say nothing of whose den is in them.
    for (const { ships, builds, chronicle, ...rest } of [welcome]) {
      expect(ships.some(({ owner }) => owner === you)).toBe(false);
      expect(builds).toEqual([]);
      expect(JSON.stringify([chronicle, rest.piracy, rest.players])).not.toContain(`"${den}"`);
    }
    const told = heard.map((text) => JSON.parse(text) as ServerMessage).filter((message) => message.type !== 'welcome');
    for (const message of told) {
      expect(message.type).not.toBe('piracy');
      if (message.type === 'delta') expect(JSON.stringify([message.ships, message.builds, message.battles, message.chronicle, message.players])).not.toContain(`"${den}"`);
    }
  });

  it('answers bad input with errors instead of acting on it', async () => {
    const url = await boot();
    const eve = client(url);
    await eve.opened;
    eve.send({ type: 'move', ships: ['s_1'], to: galaxy.systems[0]!.id });
    expect((await eve.next('error')).code).toBe('not-joined');
    eve.send('this is not json');
    expect((await eve.next('error')).code).toBe('bad-message');
    eve.send({ type: 'hello', version: PROTOCOL_VERSION });
    const welcome = await eve.next('welcome');
    eve.send({ type: 'move', ships: [welcome.ships[0]!.id], to: 'no-such-system' });
    expect((await eve.next('error')).code).toBe('unknown-system');
    eve.send({ type: 'build', at: galaxy.systems[0]!.id, fit: 'cutter' });
    expect((await eve.next('error')).code).toBe('not-yours');
  });

  it('turns away out-of-date clients, floods and other sites', async () => {
    const url = await boot();
    const old = client(url);
    await old.opened;
    old.send({ type: 'hello', version: PROTOCOL_VERSION + 1 });
    expect((await old.next('error')).code).toBe('bad-version');
    expect(await old.closed).toBe(1008);

    const flood = client(url);
    await flood.opened;
    for (let i = 0; i < 300; i++) flood.send({ type: 'move', ships: ['s'], to: 'x' });
    expect((await flood.next('error', (m) => m.code === 'too-fast')).code).toBe('too-fast');
    expect(await flood.closed).toBe(1008);

    const elsewhere = client(url, { headers: { origin: 'https://evil.example' } });
    await expect(elsewhere.opened).rejects.toThrow();
    const ours = client(url, { headers: { origin: 'http://localhost:5173' } });
    await expect(ours.opened).resolves.toBeUndefined();
  });

  it('takes one order after another for the largest fleet without cutting its pilot off', async () => {
    const ada = client(await boot());
    await ada.opened;
    ada.send({ type: 'hello', version: PROTOCOL_VERSION });
    await ada.next('welcome');
    let cut = false;
    void ada.closed.then(() => (cut = true));
    for (let i = 0; i < 4 * MOST_FLEET; i++) ada.send({ type: 'order', ship: 's', order: 'guard' });
    for (let i = 0; i < 4 * MOST_FLEET; i++) expect((await ada.next('error')).code).not.toBe('too-fast');
    expect(cut).toBe(false);
  });

  it('lets in the page it is reached from, on whatever address that is', async () => {
    const url = await boot();
    const own = client(url, { headers: { origin: url.replace('ws:', 'http:').replace('/ws', '') } });
    await expect(own.opened).resolves.toBeUndefined();
    const port = client(url, { headers: { origin: 'http://127.0.0.1:1' } });
    await expect(port.opened).rejects.toThrow('refused');
  });
});

describe('a server that closes', () => {
  it('lets nothing more reach the world, whose save may be shut by then', async () => {
    const world = new World(galaxy, new MemoryStore());
    const closing = await startServer({ world, port: 0, host: '127.0.0.1', allowedOrigins: [], tickMs: 20 });
    const ada = client(`ws://127.0.0.1:${closing.port}/ws`);
    await ada.opened;
    ada.send({ type: 'hello', version: PROTOCOL_VERSION, name: 'Ada' });
    await ada.next('welcome');
    let late = 0;
    const shut = closing.close();
    world.leave = world.join = (() => late++) as never;
    await shut;
    await ada.closed;
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(late).toBe(0);
  });
});

describe('a game that stands still', () => {
  it('is reported, with how much it had to play out', async () => {
    const world = new World(galaxy, new MemoryStore());
    const told: string[] = [];
    const { tick } = world;
    let slow = true;
    world.tick = function () {
      tick.call(this);
      if (!slow) return;
      slow = false;
      const until = Date.now() + 1100;
      while (Date.now() < until);
    };
    const still = await startServer({ world, port: 0, host: '127.0.0.1', allowedOrigins: [], tickMs: 20, onStill: (text) => told.push(text) });
    await new Promise((resolve) => setTimeout(resolve, 1400));
    await still.close();
    expect(told).toHaveLength(1);
    expect(told[0]).toMatch(/^The game stood still for 1\.\d seconds, playing out 0 things/);
  });
});
