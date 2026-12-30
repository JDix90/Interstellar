import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { ADMIN_PATH, AWAY_FILL, CREDIT_CAP, PROTOCOL_VERSION, STOCK_CAP, creditsAt, generateGalaxy, type AdminReport, type GameSettings, type ServerMessage } from '@galaxy/shared';
import { Admin } from '../src/admin.ts';
import { GameClock } from '../src/clock.ts';
import { Controls, tideRhythmOf } from '../src/controls.ts';
import { Gate } from '../src/gate.ts';
import { startServer, type RunningServer } from '../src/server.ts';
import { SqliteStore } from '../src/store.ts';
import { World } from '../src/world.ts';

const galaxy = generateGalaxy(7, 200);
const HOUR = 3_600_000;
const usual: GameSettings = { paused: false, tide: 'clock', strength: 1, seasons: false };
const folders: string[] = [];
afterEach(() => {
  for (const folder of folders.splice(0)) rmSync(folder, { recursive: true, force: true });
});

/** A game on a save of its own, which can be stopped and started again. */
function played(seasons = false) {
  const folder = mkdtempSync(join(tmpdir(), 'controls-'));
  folders.push(folder);
  const wall = { now: Date.now() };
  const file = join(folder, 'atlas.db');
  const open = () => {
    const store = new SqliteStore(file);
    const set = { ...usual, seasons, ...store.settings() };
    const clock = new GameClock(store.alive()?.at, () => wall.now);
    const world = new World(galaxy, store, clock.now, () => 0.5, 1, tideRhythmOf(set.tide, 1) ?? false, true, true, true, true, set.seasons);
    const game = {
      store, clock, world, reopened: 0,
      controls: new Controls({ store, world, clock, usual: { ...usual, seasons }, reopen: (change) => (change(), game.reopened++), startOver: () => (store.turn(world.startOver()), 'nowhere') }),
      close: () => (world.rest(), store.close()),
      run: (ms: number) => {
        for (let left = ms; left > 0; left -= 1000) {
          wall.now += Math.min(1000, left);
          world.tick();
        }
      },
      credits: (id: string) => creditsAt(world.snapshot().players.find((player) => player.id === id)!, clock.now()),
    };
    return game;
  };
  return { wall, open };
}

describe('time the game stands still', () => {
  it('earns nobody anything, builds nothing and brings nothing nearer', () => {
    const { wall, open } = played();
    let game = open();
    const { playerId } = game.world.join(undefined, 'Ada');
    game.run(20_000);
    const then = JSON.stringify(game.world.snapshot());
    const at = game.clock.now();
    // Paused, for hours, while the server goes on asking.
    game.controls.pause(true);
    for (let i = 0; i < 200; i++) {
      wall.now += 60_000;
      game.world.tick();
    }
    expect(game.clock.now()).toBe(at);
    expect(JSON.stringify(game.world.snapshot())).toBe(then);
    // It is still paused when the server starts again.
    game.close();
    game = open();
    expect([game.clock.paused, game.controls.settings().paused]).toEqual([true, true]);
    game.controls.pause(false);
    const before = game.credits(playerId);
    game.close();
    wall.now += 300 * HOUR;
    game = open();
    expect(game.credits(playerId)).toBeCloseTo(before, 0);
    expect(game.world.snapshot().tide.tremorAt - game.clock.now()).toBeGreaterThan(HOUR);
    expect(game.world.snapshot().players).toHaveLength(1);
    game.close();
  });

  it('leaves watches where they are on the wall', () => {
    const { world, close } = played().open();
    const { playerId } = world.join(undefined, 'Ada');
    const watch = () => world.snapshot().players.find(({ id }) => id === playerId)!.watch;
    const before = watch();
    world.stoodStill(10_000);
    expect((before - watch() + 144_000) % 144_000).toBe(10_000);
    world.stoodStill(144_000);
    expect((before - watch() + 144_000) % 144_000).toBe(10_000);
    close();
  });
});

describe('a pilot who is away', () => {
  it('earns a quarter as much, uses nothing up, and never fills a store past half', () => {
    const { world, run, clock, close } = played().open();
    const { playerId } = world.join(undefined, 'Ada');
    run(5000);
    const me = () => world.snapshot().players.find(({ id }) => id === playerId)!;
    const here = me().income;
    expect(here).toBeGreaterThan(0);
    expect(me().output.food).toBeLessThan(0);
    const account = (world as unknown as { accounts: Map<string, { credits: number; stock: { ore: number; fuel: number; food: number }; asOf: number }> }).accounts.get(playerId)!;
    world.leave(playerId);
    expect(me().income).toBeCloseTo(here / 4);
    expect(me().output.food).toBe(0);
    const roster = () => world.roster()[0]!.credits;
    account.credits = CREDIT_CAP * AWAY_FILL - 1;
    account.asOf = clock.now();
    run(60_000);
    expect(roster()).toBe(CREDIT_CAP * AWAY_FILL);
    // What they had beyond that is still theirs.
    account.credits = CREDIT_CAP - 10;
    account.stock.ore = STOCK_CAP - 10;
    account.asOf = clock.now();
    run(60_000);
    expect(roster()).toBe(CREDIT_CAP - 10);
    world.join(undefined, 'Bob');
    expect(me().stock.ore).toBe(STOCK_CAP - 10);
    close();
  });
});

describe('the Tide in the hands of an admin', () => {
  it('can be hurried, turned off and on, made stronger, and sent', () => {
    const { wall, open } = played();
    let game = open();
    game.world.join(undefined, 'Ada');
    game.run(2000);
    const tide = () => game.world.snapshot().tide;
    const calm = tide().tremorAt - game.clock.now();
    expect(calm).toBeGreaterThan(HOUR);
    expect(game.controls.tide('fast', 2)).toEqual({ ok: true });
    expect(tide().tremorAt - game.clock.now()).toBeCloseTo(calm / 360, -1);
    expect(tide().strength).toBe(2);
    expect(game.controls.tide('fast', 7)).toMatchObject({ ok: false });
    // What was chosen is kept, and counts over what the server was started with.
    game.close();
    game = open();
    expect(game.controls.settings()).toEqual({ ...usual, tide: 'fast', strength: 2 });
    expect(game.controls.tide('off', 1)).toEqual({ ok: true });
    expect(tide()).toMatchObject({ origin: null, tremorAt: Number.MAX_SAFE_INTEGER });
    expect(tide().strength).toBeUndefined();
    game.run(30_000);
    // One can be sent all the same, and none follows it.
    expect(game.controls.surge()).toEqual({ ok: true });
    expect(tide().origin).not.toBeNull();
    expect(tide().startAt - game.clock.now()).toBeLessThanOrEqual(90_000);
    expect(game.controls.surge()).toMatchObject({ ok: false, message: 'A Tide is on its way already.' });
    game.run(320_000);
    expect(tide()).toMatchObject({ n: 2, origin: null, tremorAt: Number.MAX_SAFE_INTEGER });
    game.close();
    wall.now += HOUR;
    game = open();
    expect(tide()).toMatchObject({ n: 2, tremorAt: Number.MAX_SAFE_INTEGER });
    expect(game.controls.tide('clock', 1)).toEqual({ ok: true });
    expect(tide().tremorAt - game.clock.now()).toBeCloseTo(240_000 * 360, -2);
    game.close();
  });

  it('goes away when it is turned off half way, and leaves everything standing', () => {
    const game = played().open();
    const { playerId } = game.world.join(undefined, 'Ada');
    game.run(2000);
    expect(game.controls.surge()).toEqual({ ok: true });
    game.run(100_000);
    expect(game.world.snapshot().tide.strikes.some(({ breakers }) => breakers !== null)).toBe(true);
    game.controls.tide('off', 1);
    game.run(60_000);
    expect(game.world.snapshot().tide.strikes).toEqual([]);
    expect(game.world.snapshot().holdings.filter(({ owner }) => owner === playerId)).toHaveLength(1);
    game.close();
  });

  it('has nothing to come for in an empty galaxy', () => {
    const game = played().open();
    expect(game.controls.surge()).toMatchObject({ ok: false });
    game.close();
  });
});

describe('a galaxy that is started again', () => {
  it.each([[false], [true]])('keeps its pilots and nothing they did (seasons: %s)', async (seasons) => {
    const { open } = played(seasons);
    let game = open();
    const { playerId, token } = game.world.join(undefined, 'Ada');
    expect(await game.world.logins.secure(playerId, 'Ada', 'Ada has a long password')).toMatchObject({ ok: true });
    game.world.join(undefined, 'Bob');
    const home = game.world.snapshot().holdings.find(({ owner }) => owner === playerId)!.system;
    game.run(60_000);
    expect(game.world.raise(playerId, home, 0, 'farm')).toBeDefined();
    game.controls.restart()();
    expect(game.reopened).toBe(1);
    game.store.close();
    game = open();
    expect(game.world.join(token, undefined).playerId).toBe(playerId);
    expect(game.world.logins.nameOf(playerId)).toBe('Ada');
    const { players } = game.world.snapshot();
    expect(players.map(({ name }) => name)).toEqual(['Ada', 'Bob']);
    expect(players.find(({ id }) => id === playerId)!.credits).toBeCloseTo(150, 0);
    game.run(2000);
    const { ships, holdings, chronicle, builds } = game.world.snapshot();
    expect([ships.filter(({ owner }) => owner === playerId).length, holdings.filter(({ owner }) => owner === playerId).length, builds.length]).toEqual([1, 1, 0]);
    expect(chronicle.map(({ text }) => text)).toContain('The galaxy began again.');
    expect(game.world.snapshot().season?.n).toBe(seasons ? 1 : undefined);
    game.close();
  });
});

describe('the dashboard', () => {
  let server: RunningServer | null = null;
  afterEach(async () => {
    await server?.close();
    server = null;
  });

  it('pauses the game for everyone, and changes what it is set to', async () => {
    const { open } = played();
    const game = open();
    const { world, clock, controls } = game;
    const { playerId, token } = world.join(undefined, 'Ada');
    await world.logins.secure(playerId, 'Ada', 'Ada has a long password');
    world.logins.claimAdmin(null, playerId, world.logins.offerAdmin()!);
    const gate = new Gate();
    server = await startServer({ world, port: 0, host: '127.0.0.1', allowedOrigins: [], tickMs: 20, gate, clock, admin: new Admin(world, gate, null, { invited: false, keepDays: null, backups: () => ({ last: null, count: 0 }), backUp: () => {}, clock, controls }) });
    const ask = async (request?: object) => {
      const response = await fetch(`http://127.0.0.1:${server!.port}${ADMIN_PATH}`, { method: request ? 'POST' : 'GET', headers: { authorization: `Bearer ${token}` }, body: request && JSON.stringify(request) });
      return { status: response.status, body: (await response.json()) as AdminReport & { message: string } };
    };
    const socket = new WebSocket(`ws://127.0.0.1:${server.port}/ws`);
    const inbox: ServerMessage[] = [];
    socket.addEventListener('message', (event) => inbox.push(JSON.parse(String(event.data)) as ServerMessage));
    await new Promise((resolve) => socket.addEventListener('open', resolve));
    const send = (message: object) => socket.send(JSON.stringify(message));
    send({ type: 'hello', version: PROTOCOL_VERSION, token });
    await expect.poll(() => inbox.find(({ type }) => type === 'welcome')).toMatchObject({ paused: false });
    expect((await ask({ action: 'pause', on: true })).status).toBe(200);
    await expect.poll(() => inbox.find(({ type }) => type === 'pause')).toMatchObject({ paused: true });
    send({ type: 'capital', at: 'anywhere' });
    await expect.poll(() => inbox.find(({ type }) => type === 'error')).toMatchObject({ code: 'paused' });
    expect((await ask()).body.game).toMatchObject({ paused: true, tide: 'clock', seasons: false, reopens: true, tideNow: { n: 1, doing: 'calm' } });
    expect((await ask({ action: 'surge' })).status).toBe(409);
    expect((await ask({ action: 'pause', on: false })).status).toBe(200);
    await expect.poll(() => inbox.filter(({ type }) => type === 'pause').at(-1)).toMatchObject({ paused: false });
    expect((await ask({ action: 'tide', tide: 'fast', strength: 1.5 })).status).toBe(200);
    expect((await ask({ action: 'tide', tide: 'sideways', strength: 1 })).status).toBe(400);
    expect((await ask({ action: 'seasons', on: true })).status).toBe(200);
    await expect.poll(() => game.reopened).toBe(1);
    expect(game.controls.settings()).toEqual({ paused: false, tide: 'fast', strength: 1.5, seasons: true });
    expect((await ask()).body.deeds.map(({ what }) => what)).toEqual(['Turned seasons on.', 'Set the Tide to come fast, and its strength to strong.', 'Let the game go on.', 'Paused the game.']);
    socket.close();
  });
});
