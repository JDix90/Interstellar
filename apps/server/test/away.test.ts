import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { AWAY_AFTER_MS, AWAY_FILL, AWAY_NOTICE_MS, CREDIT_CAP, LOG_KEPT, WATCH_CYCLE_MS, WATCH_WINDOW_MS, type Ship } from '@galaxy/shared';
import { MemoryStore, SqliteStore } from '../src/store.ts';
import { World } from '../src/world.ts';
import { capital, galaxy, line, middle, outpost } from './line.ts';

/** What of the world these reach into. */
interface Deep {
  beginClaim(ship: Ship, t: number): void;
  earn(player: string, credits: number, t: number): void;
  count(player: string, deed: string, n?: number): void;
  keepNews(player: string, text: string, note?: object): void;
  holding(system: string): { darkAt: number | null };
  accounts: Map<string, { credits: number; bot: string | null; tally: object }>;
}

function played(...args: Parameters<typeof line>) {
  const game = line(...args);
  const deep = game.world as unknown as Deep;
  /** Bob besieges one of Ada's systems, and how long it will take him. */
  const besiege = (at: string): number => {
    const { bob, sent } = game.rival(at, 'cutter');
    for (const ship of game.ships(game.ada)) if (ship.at === at) game.inside.destroy(game.inside.ships.get(ship.id)!);
    game.run(200);
    const ship = game.ships(bob).find(({ id }) => id === sent[0])!;
    return ship.claim!.doneAt - ship.claim!.startedAt;
  };
  return { ...game, deep, besiege };
}
const USUAL = WATCH_CYCLE_MS + WATCH_WINDOW_MS;

describe('taking a system from a pilot who is away', () => {
  it('takes as long as ever from one who is here, or has only just left', () => {
    const here = played();
    expect(here.besiege(middle)).toBeLessThanOrEqual(USUAL);
    const left = played();
    left.world.leave(left.ada);
    left.clock.now += AWAY_AFTER_MS - 60_000;
    expect(left.besiege(middle)).toBeLessThanOrEqual(USUAL);
  });

  it('takes a day from one who has been gone a while, whether or not they come back', () => {
    const { world, ada, clock, besiege, ships, deep } = played();
    const account = deep.accounts.get(ada)!;
    const token = world.join(undefined, 'Cy').token;
    expect(token).not.toBe('');
    world.leave(ada);
    clock.now += AWAY_AFTER_MS;
    expect(besiege(middle)).toBe(AWAY_NOTICE_MS);
    const claim = () => world.snapshot().ships.find((ship) => ship.claim && ship.at === middle)!.claim!.doneAt;
    const before = claim();
    // As when she joins again.
    (world as unknown as { connections: Map<string, number> }).connections.set(ada, 1);
    clock.now += 1000;
    world.tick();
    expect(claim()).toBe(before);
    expect(account).toBeDefined();
    expect(ships(ada).length).toBeGreaterThan(0);
  });

  it('leaves a system that is cut off its reserves for a day too', () => {
    const { world, ada, clock, inside, deep } = played();
    world.leave(ada);
    clock.now += AWAY_AFTER_MS;
    world.tick();
    inside.holdings.delete(middle);
    inside.supplyStale = true;
    world.tick();
    expect(deep.holding(outpost).darkAt! - clock.now).toBe(AWAY_NOTICE_MS);
    expect(world.logFor(ada).log.at(-1)).toMatchObject({ system: outpost, tone: 'bad', unread: true });
  });
});

describe('ships told to relieve', () => {
  const orders = (count: number, rivals: number) => {
    const { world, ada, inside, place, rival, ships, clock } = played();
    const mine = Array.from({ length: count }, () => place(ada, capital));
    for (const id of mine) inside.ships.get(id)!.order = { kind: 'relieve' };
    // The one she began with stays where it is.
    rival(outpost, ...Array<'cutter'>(rivals).fill('cutter'));
    clock.now += 100;
    world.tick();
    return ships(ada).filter((ship) => mine.includes(ship.id) && ship.journey).length;
  };

  it('go to a siege when there are enough of them in one place', () => {
    expect(orders(1, 1)).toBe(1);
    expect(orders(3, 2)).toBeGreaterThanOrEqual(2);
  });

  it('do not fly to a fleet that would destroy them', () => {
    expect(orders(1, 4)).toBe(0);
    expect(orders(2, 6)).toBe(0);
  });
});

describe('what comes in while a pilot is away', () => {
  it('fills their credits only as far as an absence does, and takes nothing away', () => {
    const { world, ada, clock, deep } = played();
    world.leave(ada);
    deep.accounts.get(ada)!.credits = CREDIT_CAP * AWAY_FILL - 10;
    deep.earn(ada, 100, clock.now);
    expect(deep.accounts.get(ada)!.credits).toBe(CREDIT_CAP * AWAY_FILL);
    deep.accounts.get(ada)!.credits = 4000;
    deep.earn(ada, 100, clock.now);
    expect(deep.accounts.get(ada)!.credits).toBe(4000);
  });
});

describe('a pilot’s log', () => {
  it('keeps what matters while they are here as read, and everything while they are away as unread', () => {
    const { world, ada, deep, inside, news } = played();
    const heard: string[] = [];
    world.onLog = (_, entry) => heard.push(entry.text);
    deep.keepNews(ada, 'Small talk.');
    deep.keepNews(ada, 'Something that matters.', { log: true, system: capital });
    world.tick();
    expect(world.logFor(ada).log.slice(-1).map(({ text, unread }) => [text, unread])).toEqual([['Something that matters.', false]]);
    expect(world.logFor(ada).log.some(({ text }) => text === 'Small talk.')).toBe(false);
    expect(heard).toEqual(['Something that matters.']);
    world.leave(ada);
    deep.keepNews(ada, 'Small talk.');
    expect(world.logFor(ada).log.at(-1)).toMatchObject({ text: 'Small talk.', unread: true });
    expect(news).toBeDefined();
    expect(inside).toBeDefined();
  });

  it('compares with what they had when they last looked, however often they come and go', () => {
    const { world, ada, clock, deep, inside } = played();
    const back = () => (world as unknown as { welcomeBack(account: unknown, now: number): void }).welcomeBack(deep.accounts.get(ada), clock.now);
    world.leave(ada);
    const { left } = world.logFor(ada);
    expect(left).toMatchObject({ at: clock.now, systems: 3, ships: 1 });
    clock.now += 3_600_000;
    deep.keepNews(ada, 'One.');
    // Back for a moment, and gone without having read a thing.
    (world as unknown as { connections: Map<string, number> }).connections.set(ada, 1);
    back();
    inside.holdings.delete(outpost);
    world.leave(ada);
    deep.keepNews(ada, 'Two.');
    expect(world.logFor(ada).left).toEqual(left);
    expect(world.logFor(ada).log.filter(({ unread }) => unread).map(({ text }) => text)).toEqual(expect.arrayContaining(['One.', 'Two.']));
    world.readLog(ada);
    expect(world.logFor(ada).left).toBeNull();
    expect(world.logFor(ada).log.some(({ unread }) => unread)).toBe(false);
  });

  it('takes loading the page again for no absence at all', () => {
    const { world, ada, clock, deep } = played();
    world.leave(ada);
    clock.now += 5000;
    (world as unknown as { welcomeBack(account: unknown, now: number): void }).welcomeBack(deep.accounts.get(ada), clock.now);
    expect(world.logFor(ada).left).toBeNull();
  });

  it('keeps only so many, and lets go of what has been read first', () => {
    const { world, ada, deep } = played();
    for (let n = 0; n < LOG_KEPT; n++) deep.keepNews(ada, `Read ${n}.`, { log: true });
    world.leave(ada);
    for (let n = 0; n < LOG_KEPT + 5; n++) deep.keepNews(ada, `Unread ${n}.`);
    const { log } = world.logFor(ada);
    expect(log).toHaveLength(LOG_KEPT);
    expect(log[0]!.text).toBe('Unread 5.');
    expect(new Set(log.map(({ id }) => id)).size).toBe(LOG_KEPT);
  });

  it('is none for those the computer plays', () => {
    const { world, ada, deep } = played();
    deep.accounts.get(ada)!.bot = 'trader';
    world.leave(ada);
    deep.keepNews(ada, 'Nobody reads this.');
    expect(world.logFor(ada).left).toBeNull();
    expect(world.logFor(ada).log.some(({ text }) => text === 'Nobody reads this.')).toBe(false);
  });

  it('outlasts a restart, and takes in what an older save had kept', () => {
    const dir = mkdtempSync(join(tmpdir(), 'log-'));
    try {
      const file = join(dir, 'game.db');
      const { world, ada, deep, clock } = played(new SqliteStore(file));
      world.leave(ada);
      deep.keepNews(ada, 'Kept.', { system: middle, tone: 'good' });
      deep.count(ada, 'signal', 3);
      const before = world.logFor(ada);
      (world as unknown as { store: SqliteStore }).store.close();
      const store = new SqliteStore(file);
      const again = new World(galaxy, store, () => clock.now, () => 0, 1, false, false, true);
      expect(again.logFor(ada)).toEqual(before);
      expect(again.snapshot().players.find(({ id }) => id === ada)!.tally).toEqual({ signal: 3 });
      store.close();
      // As it was before there were logs.
      const db = new DatabaseSync(file);
      db.exec('DROP TABLE logs');
      db.prepare('INSERT INTO missed (player, news) VALUES (?, ?)').run(ada, JSON.stringify([{ text: 'From before.', at: 5, times: 2, topic: 'x' }]));
      db.close();
      const older = new World(galaxy, new SqliteStore(file), () => clock.now, () => 0, 1, false, false, true);
      expect(older.logFor(ada)).toEqual({ log: [{ id: 1, text: 'From before.', at: 5, times: 2, system: null, tone: null, unread: true }], left: null });
      older.readLog(ada);
      expect(older.logFor(ada).log[0]!.unread).toBe(false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('what a pilot is known for', () => {
  it('is counted from what they do, told to them, and to everyone once they are known for it', () => {
    const { world, ada, deep, news, me } = played(new MemoryStore());
    deep.count(ada, 'signal', 3);
    world.tick();
    expect(news.at(-1)!.text).toBe('You are making a name for yourself as an explorer.');
    const written = world.chronicleOf(ada).length;
    deep.count(ada, 'signal', 10);
    world.tick();
    expect(me().tally).toEqual({ signal: 13 });
    expect(world.chronicleOf(ada)).toHaveLength(written + 1);
    expect(world.chronicleOf(ada).at(-1)).toMatchObject({ kind: 'calling', text: 'Ada is known as an explorer.', who: ada });
  });
});
