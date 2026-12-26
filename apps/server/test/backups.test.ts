import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { generateGalaxy } from '@galaxy/shared';
import { askToRestore, backUp, backupFolder, checkSave, listBackups, openSave, worthKeeping } from '../src/backups.ts';
import { World } from '../src/world.ts';

const galaxy = generateGalaxy(7, 200);
const NOON = Date.parse('2026-12-25T12:00:00Z');
const HOUR = 3_600_000;
let folder: string;
let dbFile: string;
let backups: string;
let logged: string[];
const log = { log: (text: string) => logged.push(text), error: (text: string) => logged.push(`! ${text}`) };
const open = (now: number) => openSave(dbFile, backups, now, log);

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'atlas-backups-'));
  dbFile = join(folder, 'atlas.db');
  backups = backupFolder(dbFile);
  logged = [];
});
afterEach(() => rmSync(folder, { recursive: true }));

describe('backups', () => {
  it('brings back the game as it was, pilots and all, and keeps the one it replaces', () => {
    let now = NOON;
    let store = open(now);
    expect(logged).toEqual([]);
    let world = new World(galaxy, store, () => now, () => 0, 1, false);
    const ada = world.join(undefined, 'Ada');
    now += 60_000;
    world.tick();
    const then = world.snapshot();
    // Made while the game is running.
    const file = backUp(backups, (to) => store.copyTo(to), now);
    expect(checkSave(file)).toEqual({ pilots: 1, ships: 1 });

    now += 60_000;
    world.join(undefined, 'Bob');
    world.rename(ada.playerId, 'Eve');
    askToRestore(file, dbFile);
    // Nothing changes until the server restarts.
    expect(world.snapshot().players).toHaveLength(2);
    world.rest();
    store.close();

    store = open(now);
    world = new World(galaxy, store, () => now, () => 0, 1, false);
    expect(world.snapshot().players.map((player) => player.name)).toEqual(['Ada']);
    expect(world.snapshot().holdings).toEqual(then.holdings);
    expect(world.snapshot().ships).toEqual(then.ships);
    // Her browser still knows her.
    expect(world.join(ada.token, undefined).playerId).toBe(ada.playerId);
    store.close();
    const replaced = readdirSync(folder).find((name) => name.startsWith('atlas-replaced-') && name.endsWith('.db'))!;
    expect(checkSave(join(folder, replaced)).pilots).toBe(2);
    // It happens once.
    store = open(now + HOUR);
    expect(store.load().accounts).toHaveLength(1);
    store.close();
  });

  it('can bring the game back when the save itself is damaged', () => {
    let store = open(NOON);
    new World(galaxy, store, () => NOON, () => 0, 1, false).join(undefined, 'Ada');
    const file = backUp(backups, (to) => store.copyTo(to), NOON);
    store.close();
    writeFileSync(dbFile, 'this is not a database, or not any more '.repeat(200));
    askToRestore(file, dbFile);
    store = open(NOON + HOUR);
    expect(store.load().accounts.map((account) => account.name)).toEqual(['Ada']);
    store.close();
    expect(logged[0]).toMatch(/^! The save could not be backed up/);
  });

  it('are made before a new version of the server touches the save', () => {
    open(NOON).close();
    open(NOON + 5000).close();
    expect(listBackups(backups).map((backup) => backup.at)).toEqual([NOON + 5000]);
  });

  it('will not open, or replace, a save that another server is using', () => {
    const store = open(NOON);
    expect(() => open(NOON + HOUR)).toThrow('Another game server');
    const file = backUp(backups, (to) => store.copyTo(to), NOON);
    askToRestore(file, dbFile);
    expect(() => open(NOON + HOUR)).toThrow('Another game server');
    expect(existsSync(`${dbFile}.restore`)).toBe(true);
    store.close();
  });

  it('refuse a damaged file, and leave nothing behind when one cannot be made', () => {
    const bad = join(folder, 'bad.db');
    writeFileSync(bad, 'nonsense '.repeat(1000));
    expect(() => askToRestore(bad, dbFile)).toThrow();
    expect(existsSync(`${dbFile}.restore`)).toBe(false);
    expect(() => backUp(backups, () => { throw new Error('disk full'); }, NOON)).toThrow('disk full');
    expect(() => backUp(backups, (to) => writeFileSync(to, 'half a copy'), NOON)).toThrow();
    expect(readdirSync(backups)).toEqual([]);
  });

  it('thin out with age: every hour for a day, every day for two weeks', () => {
    const all = Array.from({ length: 24 * 40 }, (_, i) => ({ file: String(i), at: NOON + 60_000 - i * HOUR }));
    const kept = [...worthKeeping(all, NOON + 60_000)];
    expect(kept.filter((backup) => backup.at > NOON - 24 * HOUR)).toHaveLength(24);
    expect(kept.length).toBe(24 + 13);
    expect(Math.min(...kept.map((backup) => backup.at))).toBeGreaterThan(NOON - 14 * 24 * HOUR);
  });

  it('keep the first of each hour, however often a failing server restarts', () => {
    const all = Array.from({ length: 50 }, (_, i) => ({ file: String(i), at: NOON + (50 - i) * 10_000 }));
    const kept = [...worthKeeping(all, NOON + 600_000)].map((backup) => backup.at);
    expect(kept).toEqual([NOON + 500_000, NOON + 490_000, NOON + 480_000, NOON + 10_000]);
  });
});
