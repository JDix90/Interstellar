import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BOARD_MS, CALM_MS, PARTS, REFUGE_CREDITS, SHARE_FROM, SURVIVOR_SITE, refugeAt, type GreatWork, type Strike, type Tide, type Wild, type Work } from '@galaxy/shared';
import { MemoryStore, SqliteStore, type SavedSignal, type Store } from '../src/store.ts';
import { World } from '../src/world.ts';
import { capital, detail, galaxy, graph, line, middle, outpost, told } from './line.ts';

const city = (id: string, level: number): Work => ({ body: detail(id).bodies.findIndex((b) => b.main), kind: 'city', level, doneAt: null, hurt: false, mendsAt: null });
interface Deep {
  tide: Tide;
  wild: Map<string, Wild>;
  greats: Map<string, GreatWork>;
  signals: Map<string, SavedSignal>;
  fall(strike: Strike, t: number): void;
  tremor(): void;
  changeWild(wild: Wild): void;
  changeGreat(system: string, change: Partial<GreatWork>): GreatWork;
  greatDone(great: GreatWork, holder: string, t: number): void;
  greatFell(system: string, id: string, by: string | null, t: number): void;
}
const cityOf = (game: ReturnType<typeof line>, at: string) => game.world.snapshot().works.find((works) => works.system === at)?.works.find((work) => work.kind === 'city')?.level ?? 0;

function tried(store: Store = new MemoryStore(), prototypes = true, signals = false) {
  const game = line(store, () => 0, signals, false, true, false, { prototypes });
  game.quiet(capital, middle, outpost);
  const deep = game.world as unknown as Deep;
  /** The Tide takes a system of somebody's now. */
  const drown = (system: string) => {
    deep.fall({ system, gathersAt: 0, landsAt: 0, breakers: 1, outcome: null }, game.clock.now);
    game.world.tick();
    // Those who guard the wreck are not what this is about.
    deep.changeWild({ ...deep.wild.get(system)!, breakers: 0 });
  };
  const waiting = (system: string) => deep.wild.get(system)?.survivors === true;
  return { ...game, deep, drown, waiting };
}

describe('people who get away from the Tide', () => {
  it('are not there unless what is being tried out is', () => {
    const game = tried(undefined, false);
    game.drown(outpost);
    expect(game.waiting(outpost)).toBe(false);
    expect(game.world.snapshot().prototypes).toBe(false);
  });

  it('get away only from a system that had a city', () => {
    const game = tried();
    game.drown(middle);
    expect(game.waiting(middle)).toBe(false);
    game.drown(outpost);
    expect(game.waiting(outpost)).toBe(true);
    expect(game.world.logFor(game.ada).log.some(({ text }) => /got away, and are waiting/.test(text))).toBe(true);
  });

  it('are fetched by whoever stays beside them, once, and are moved and not made', () => {
    const game = tried();
    game.inside.changeWorks(capital, { works: [city(capital, 1)] }, game.clock.now);
    const ship = game.place(game.ada, outpost);
    game.drown(outpost);
    const before = [cityOf(game, capital), cityOf(game, outpost)];
    const spot = refugeAt(galaxy.seed, outpost, game.deep.wild.get(outpost)!.tide);
    expect(game.world.steer(game.ada, outpost, spot.x, spot.y)).toEqual({ ok: true });
    game.until(() => !game.waiting(outpost), 120_000);
    expect([cityOf(game, capital), cityOf(game, outpost)]).toEqual([before[0]! + 1, before[1]! - 1]);
    expect(told(game.news, game.ada, /is safe, and makes a new home with you\. .+ has reached level 2/)).toBe(true);
    expect(game.inside.ships.has(ship)).toBe(true);
    game.run(BOARD_MS * 2);
    expect(cityOf(game, capital)).toBe(before[0]! + 1);
    expect(game.world.snapshot().chronicle.some(({ text }) => /brought the people who got away from .+ to safety/.test(text))).toBe(true);
  });

  it('are in plain sight of anybody there, and thank those who have no city for them', () => {
    const game = tried();
    const { bob } = game.rival(outpost, 'cutter');
    game.drown(outpost);
    game.world.view(bob, outpost);
    game.run(500);
    expect(game.views.filter(({ to }) => to === bob).at(-1)!.view.sites).toContainEqual(expect.objectContaining({ id: SURVIVOR_SITE, kind: 'survivors' }));
    const spot = refugeAt(galaxy.seed, outpost, game.deep.wild.get(outpost)!.tide);
    game.world.steer(bob, outpost, spot.x, spot.y);
    const credits = game.credits(bob);
    game.until(() => !game.waiting(outpost), 120_000);
    expect(game.credits(bob)).toBeGreaterThanOrEqual(credits + REFUGE_CREDITS);
    expect(cityOf(game, outpost)).toBe(2);
  });

  it('are gone at the next tremor, with their city as it was', () => {
    const game = tried();
    game.drown(outpost);
    game.deep.tremor();
    expect(game.waiting(outpost)).toBe(false);
    expect(cityOf(game, outpost)).toBe(3);
  });

  it('go home when somebody takes the system back', () => {
    const game = tried();
    game.drown(outpost);
    game.inside.setWardens(outpost, 0);
    game.place(game.ada, outpost);
    game.until(() => game.inside.holdings.get(outpost) === game.ada, 400_000);
    expect(game.waiting(outpost)).toBe(false);
    expect(cityOf(game, outpost)).toBe(3);
    expect(told(game.news, game.ada, /are coming home/)).toBe(true);
  });

  it('are still waiting after a restart', () => {
    const dir = mkdtempSync(join(tmpdir(), 'tide-'));
    const store = new SqliteStore(join(dir, 'a.db'));
    try {
      const game = tried(store);
      game.drown(outpost);
      const again = new World(galaxy, store, () => game.clock.now, () => 0, 1, true, false, true, false, false, false, { prototypes: true });
      expect(again.snapshot().wild.find(({ system }) => system === outpost)).toMatchObject({ survivors: true });
    } finally {
      store.close();
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('an observatory', () => {
  /** Ada's, finished, at her capital. */
  function watching(store?: Store, signals = false) {
    const game = tried(store, true, signals);
    game.inside.changeWorks(capital, { works: [city(capital, 3)] }, game.clock.now);
    Object.assign(game.inside.accounts.get(game.ada)!, { credits: 5000 });
    Object.assign(game.inside.accounts.get(game.ada)!.stock, { fuel: 1000 });
    const seen: { to: string; origin: string | null }[] = [];
    game.world.onForesight = (to, origin) => seen.push({ to, origin });
    expect(game.world.begin(game.ada, capital, 'observatory')).toEqual({ ok: true });
    const finish = (shares: Record<string, number> = {}) => {
      game.deep.greatDone(game.deep.changeGreat(capital, { parts: PARTS, shares }), game.ada, game.clock.now);
      game.run(3000);
    };
    return { ...game, seen, finish };
  }

  it('cannot be begun unless what is being tried out is there', () => {
    const game = tried(undefined, false);
    game.inside.changeWorks(capital, { works: [city(capital, 3)] }, game.clock.now);
    expect(game.world.begin(game.ada, capital, 'observatory')).toMatchObject({ ok: false });
  });

  it('sees where the next Tide comes from, and that is where it does come from', () => {
    const game = watching();
    game.run(3000);
    expect(game.world.foresightOf(game.ada)).toBeNull();
    game.finish();
    const origin = game.world.foresightOf(game.ada);
    expect(graph.index.has(origin!)).toBe(true);
    expect(game.seen).toEqual([{ to: game.ada, origin }]);
    expect(told(game.news, game.ada, /^The observatory has seen Tide 1: it will come from/)).toBe(true);
    game.clock.now = 1_000_000 + CALM_MS;
    game.world.tick();
    expect(game.world.snapshot().tide.origin).toBe(origin);
    game.run(3000);
    expect(game.world.foresightOf(game.ada)).toBeNull();
    expect(game.seen.at(-1)).toEqual({ to: game.ada, origin: null });
  });

  it('shares its view with those who had a real part in it, and with nobody else', () => {
    const game = watching();
    const bob = game.world.join(undefined, 'Bob').playerId;
    const cy = game.world.join(undefined, 'Cy').playerId;
    game.finish({ [bob]: SHARE_FROM, [cy]: SHARE_FROM - 1 });
    expect(game.world.foresightOf(bob)).toBe(game.world.foresightOf(game.ada));
    expect(game.world.foresightOf(bob)).not.toBeNull();
    expect(game.world.foresightOf(cy)).toBeNull();
    // Nor does what everyone is sent give it away.
    const { tide, chronicle } = game.world.snapshot();
    expect(tide.origin).toBeNull();
    expect(tide).not.toHaveProperty('foreseen');
    expect(game.deltas.flatMap((delta) => (delta.tide ? [delta.tide] : [])).every((sent) => !('foreseen' in sent))).toBe(true);
    expect(chronicle.some(({ text }) => /will come from/.test(text))).toBe(false);
    // It is lost to all of them once it is out of action.
    game.deep.greatFell(capital, 'great', null, game.clock.now);
    game.run(3000);
    expect(game.world.foresightOf(bob)).toBeNull();
    expect(game.seen.filter(({ to }) => to === bob).at(-1)).toEqual({ to: bob, origin: null });
  });

  it('counts what each has brought', () => {
    const game = watching();
    const need = { ore: 1000, fuel: 1000, food: 1000 };
    Object.assign(game.inside.accounts.get(game.ada)!.stock, need);
    expect(game.world.aid(game.ada, capital, true)).toEqual({ ok: true });
    game.until(() => (game.deep.greats.get(capital)!.shares?.[game.ada] ?? 0) > 0, 600_000);
    const great = game.deep.greats.get(capital)!;
    expect(great.shares![game.ada]).toBe(great.stock.ore + great.stock.fuel + great.stock.food);
  });

  it('knows what every signal is', () => {
    const game = watching(undefined, true);
    const base = middle;
    game.deep.signals.set('far', { id: 'far', kind: 'vault', base, gx: 0, gy: 0, until: game.clock.now + 1e9, known: [] } as unknown as SavedSignal);
    const read: string[] = [];
    game.world.onReading = (to, { id }) => read.push(`${to} ${id}`);
    game.finish();
    expect(read).toContain(`${game.ada} far`);
  });

  it('says it once, and sees the same after a restart', () => {
    const store = new MemoryStore();
    const game = watching(store);
    game.finish();
    const origin = game.world.foresightOf(game.ada);
    const again = new World(galaxy, store, () => game.clock.now, () => 0.9, 1, true, false, true, false, false, false, { prototypes: true });
    const news: string[] = [];
    again.onNews = (_to, text) => news.push(text);
    for (let i = 0; i < 40; i++) {
      game.clock.now += 100;
      again.tick();
    }
    expect(again.foresightOf(game.ada)).toBe(origin);
    expect(news.filter((text) => /observatory/.test(text))).toEqual([]);
  });
});

