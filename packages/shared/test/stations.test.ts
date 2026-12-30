import { describe, expect, it } from 'vitest';
import { FIELD_STEP_MS, FORTRESS, Field, HAVEN_RADIUS, ORBIT, PART_KINDS, STATION_KINDS, isPart, partRoom, partsTaken, roomTaken, WORK_YIELDS, depotId, depotPost, fleetText, generateGalaxy, hasStation, isDepot, isFortress, isStation, mostLevels, parseClientMessage, populationOf, readDepot, roomAt, systemDetail, workKindsAt, workMs, workPost, workPrice, workersUsed, sameYard, yardFree, yieldsOf, type Work, type WorkKind } from '../src/index.ts';

const galaxy = generateGalaxy(20261223, 60);
const work = (body: number, kind: WorkKind, level: number, more: Partial<Work> = {}): Work => ({ body, kind, level, doneAt: null, hurt: false, mendsAt: null, ...more });
const few = populationOf({ tier: 4 });

describe('stations', () => {
  it('need a city, and there is room for one with each level of the largest', () => {
    const detail = systemDetail(galaxy.seed, galaxy.systems[0]!);
    const room = (...works: Work[]) => roomAt(detail, ORBIT, works);
    expect(room()).toBe(0);
    expect(room(work(0, 'city', 0, { doneAt: 5 }))).toBe(0);
    expect(room(work(0, 'city', 1), work(1, 'city', 3), work(2, 'mine', 3))).toBe(3);
    expect(workKindsAt(galaxy.seed, galaxy.systems[0]!, ORBIT)).toEqual([...STATION_KINDS, ...PART_KINDS]);
    for (let i = 0; i <= detail.bodies.length; i++) for (const kind of STATION_KINDS) expect(workKindsAt(galaxy.seed, galaxy.systems[0]!, i)).not.toContain(kind);
  });

  it('have one level, cost credits, ore and fuel, and take no workers and make nothing', () => {
    for (const kind of STATION_KINDS) {
      expect([isStation(kind), mostLevels(kind), WORK_YIELDS[kind], workMs(1, kind)]).toEqual([true, 1, null, kind === 'shipyard' ? 45_000 : 120_000]);
      const price = workPrice(kind, 1);
      expect([price.credits > 0, price.ore! > 0]).toEqual([true, true]);
      const works = [work(0, 'mine', 1), work(ORBIT, kind, 1)];
      expect(workersUsed(works)).toBe(workersUsed(works.slice(0, 1)));
      expect(yieldsOf(few, works)).toEqual(yieldsOf(few, works.slice(0, 1)));
    }
  });

  it('make room on a shipyard with the city below it, and take up none in orbit', () => {
    const detail = systemDetail(galaxy.seed, galaxy.systems[0]!);
    const main = detail.bodies.findIndex((body) => body.main);
    expect([1, 2, 3].map((level) => partRoom(detail, [work(main, 'city', level)]))).toEqual([0, 1, 2]);
    // Another world's city is not the one below it.
    expect(partRoom(detail, [work(main === 0 ? 1 : 0, 'city', 3)])).toBe(0);
    const added = PART_KINDS.map((kind) => work(ORBIT, kind, 1));
    expect([partsTaken(added), roomTaken(added, ORBIT), added.every(({ kind }) => isPart(kind) && isStation(kind))]).toEqual([3, 0, true]);
    // They are close to the shipyard and clear of each other, whichever way it faces.
    const yard = workPost(galaxy.seed, galaxy.systems[0]!, { body: ORBIT, kind: 'shipyard' });
    const posts = PART_KINDS.map((kind) => workPost(galaxy.seed, galaxy.systems[0]!, { body: ORBIT, kind }));
    for (const [i, post] of posts.entries()) {
      expect(Math.hypot(post.x - yard.x, post.y - yard.y)).toBeLessThan(7);
      for (const other of [yard, ...posts.slice(i + 1)]) expect(Math.hypot(post.x - other.x, post.y - other.y)).toBeGreaterThan(4.5);
    }
  });

  it('do what they are for only once finished and while they work', () => {
    expect(hasStation([work(ORBIT, 'relay', 1)], 'relay')).toBe(true);
    expect(hasStation([work(ORBIT, 'relay', 1)], 'shipyard')).toBe(false);
    expect(hasStation([work(ORBIT, 'relay', 0, { doneAt: 9 })], 'relay')).toBe(false);
    expect(hasStation([work(ORBIT, 'relay', 1, { hurt: true, mendsAt: 9 })], 'relay')).toBe(false);
  });

  it('can be named in a message, as nothing else below the first world can', () => {
    const read = (message: object) => parseClientMessage(JSON.stringify(message));
    expect(read({ type: 'raise', at: 'alpha', body: ORBIT, kind: 'relay' })).toMatchObject({ body: ORBIT, kind: 'relay' });
    expect(read({ type: 'raise', at: 'alpha', body: -2, kind: 'relay' })).toBeNull();
    expect(read({ type: 'scan', at: 'alpha', body: ORBIT })).toBeNull();
  });

  it('can be given to one Rigger by name', () => {
    const read = (message: object) => parseClientMessage(JSON.stringify(message));
    for (const type of ['raise', 'rig'] as const) {
      expect(read({ type, at: 'alpha', body: 1, kind: 'mine', by: 'k_1' })).toEqual({ type, at: 'alpha', body: 1, kind: 'mine', by: 'k_1' });
      expect(read({ type, at: 'alpha', body: 1, kind: 'mine' })).toEqual({ type, at: 'alpha', body: 1, kind: 'mine' });
      for (const by of ['', 7, null, 'k'.repeat(41)]) expect(read({ type, at: 'alpha', body: 1, kind: 'mine', by })).toBeNull();
    }
    expect(read({ type: 'raze', at: 'alpha', body: 1, kind: 'mine', by: 'k_1' })).toEqual({ type: 'raze', at: 'alpha', body: 1, kind: 'mine' });
  });

  it('stand clear of each other and of the haven, each known by its id', () => {
    const posts = STATION_KINDS.map((kind) => workPost(galaxy.seed, galaxy.systems[0]!, { body: ORBIT, kind }));
    posts.forEach((post, i) => {
      expect(Math.hypot(post.x, post.y)).toBeLessThan(HAVEN_RADIUS);
      for (const other of posts.slice(i + 1)) expect(Math.hypot(post.x - other.x, post.y - other.y)).toBeGreaterThan(8);
    });
    for (const kind of STATION_KINDS) {
      const id = depotId({ body: ORBIT, kind });
      expect([isDepot(id), readDepot(id), isFortress(id)]).toEqual([true, { body: ORBIT, kind }, kind === 'fortress']);
    }
  });

  it('have a yard build one ship at a time, and flagships somewhere else', () => {
    expect(yardFree(100, [])).toBe(100);
    expect(yardFree(100, [50])).toBe(100);
    expect(yardFree(100, [500])).toBe(500);
    expect(yardFree(100, [900, 500])).toBe(900);
    expect(sameYard({ fit: 'cutter' }, { fit: 'rigger' })).toBe(true);
    expect(sameYard({ fit: 'cutter' }, { fit: 'flagship' })).toBe(false);
  });
});

describe('a fortress in a field', () => {
  const at = depotPost(1, 'alpha', { body: ORBIT, kind: 'fortress' });
  const id = depotId({ body: ORBIT, kind: 'fortress' });
  const field = () => {
    const made = new Field([], 1);
    made.supply('ada', [{ id, ...at }]);
    return made;
  };
  const play = (on: Field, ms: number, from = 0) => {
    const lost = { ships: [] as string[], fell: [] as { id: string; by: string | null }[] };
    for (let t = from + FIELD_STEP_MS; t <= from + ms; t += FIELD_STEP_MS) {
      const step = on.step(t, (a, b) => a !== b);
      lost.ships.push(...step.lostShips.map((ship) => ship.id));
      lost.fell.push(...step.lostDepots);
    }
    return lost;
  };

  it('fires on enemies who come near without being asked to, and beats two cutters', () => {
    const on = field();
    for (const ship of ['s1', 's2']) on.add(ship, 'bob', 100, 0);
    on.steer('bob', at.x, at.y);
    expect(play(on, 60_000).ships.sort()).toEqual(['s1', 's2']);
    expect(on.fortified[0]!.hull).toBeGreaterThan(FORTRESS.hull / 2);
  });

  it('falls to enough ships, and leaves its holder\u2019s own alone', () => {
    const on = field();
    on.add('mine', 'ada', 100, 0);
    for (let i = 0; i < 12; i++) on.add(`s${i}`, 'bob', 100, 0.5);
    on.steer('bob', at.x, at.y);
    const lost = play(on, 90_000);
    expect(lost.fell).toEqual([{ id, by: 'bob' }]);
    expect(on.fortified).toEqual([]);
  });

  it('can be told to be a target, and is hunted down from the edge', () => {
    const on = field();
    for (let i = 0; i < 12; i++) on.add(`s${i}`, 'bob', 100, 0.5);
    expect(on.pursue('ada', id)).toBe(false);
    expect(on.pursue('bob', id)).toBe(true);
    expect(play(on, 90_000).fell).toEqual([{ id, by: 'bob' }]);
  });

  it('counts as a fortress in words', () => {
    expect(fleetText(['cutter', 'fortress'])).toBe('1 Cutter and 1 Fortress');
  });
});

describe('a drydock', () => {
  it('mends its friends four times as fast', () => {
    const mended = (dock: string | null) => {
      const on = new Field([], 1);
      on.add('s1', 'ada', 20, 0);
      on.steer('ada', 0, 0);
      on.dock = dock;
      for (let t = FIELD_STEP_MS; t <= 14_000; t += FIELD_STEP_MS) on.step(t, (a, b) => a !== b);
      return on.frame().find((unit) => unit.id === 's1')!.hull;
    };
    expect(mended('ada')).toBeGreaterThan(mended(null) + 10);
    expect(mended('bob')).toBe(mended(null));
  });
});
