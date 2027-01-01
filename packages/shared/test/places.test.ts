import { describe, expect, it } from 'vitest';
import {
  BELT_HALF, DEN, DUST_SIGHT, FIELD_RADIUS, FIELD_STEP_MS, Field, GIVEN_AWAY_MS, HAVEN_RADIUS, MOST_BATTLE_WRECKS, RAIDERS, RELIC_RADIUS, SIGNAL_KINDS, SPACING, SUN_SIGHT, SURPRISE_MS, WORLD_SIZE,
  beltOf, dustAt, endsOf, generateGalaxy, inBelt, inTheSun, inTheWay, outskirtsOf, placesOf, relicPost, signalHeart, signalPlaces, standIn, sunOf, systemDetail, worldPost, wreckLeft, wreckPost,
  type Cover, type Dust, type FieldUnit, type GreatWreck, type Outskirts, type Point,
} from '../src/index.ts';

const galaxy = generateGalaxy(42);
const off = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const dust = (x: number, y: number, r = 25): Dust => ({ kind: 'dust', x, y, r, puffs: [{ x, y, r }] });
const wreck = (x: number, y: number, heading: number): GreatWreck => ({ kind: 'wreck', x, y, heading, r: 15 });

/** A field with raiders that keep to where they are put, until there is someone to go for. */
function scene(places: Cover[], raiders: Point[], more: Partial<Outskirts> = {}) {
  const field = new Field([], 0, { sites: [], raiders: raiders.map((at) => [at, at]), ...more });
  field.places = places;
  const clock = { t: 0 };
  const run = (ms: number, each: () => void = () => {}) => {
    for (const end = clock.t + ms; clock.t < end; each()) field.step((clock.t += FIELD_STEP_MS));
  };
  const unit = (id: string): FieldUnit | undefined => field.frame().find((other) => other.id === id);
  /** Puts ships of a player's somewhere. */
  const put = (owner: string, at: Point, ...ids: string[]) => ids.forEach((id, i) => field.add(id, owner, 100, 0, () => false, id.startsWith('lance') ? 'lance' : id.startsWith('tender') ? 'tender' : 'cutter', { x: at.x + i * 3, y: at.y }));
  const seen = (owner: string) => new Set(field.view(owner, []).units.map(({ id }) => id));
  return { field, clock, run, unit, put, seen };
}

describe('where places are', () => {
  it('is the same every time, in the outskirts, and clear of everything else', () => {
    const counts = [0, 0, 0, 0];
    for (const system of galaxy.systems) {
      const places = placesOf(42, system);
      counts[places.length]!++;
      const detail = systemDetail(42, system);
      const belt = beltOf(detail);
      const plan = outskirtsOf(42, system.id);
      places.forEach((place, n) => {
        const out = Math.hypot(place.x, place.y);
        expect(out - place.r).toBeGreaterThan(HAVEN_RADIUS);
        expect(out + place.r).toBeLessThan(FIELD_RADIUS);
        detail.bodies.forEach((body, i) => expect(off(worldPost(detail, i), place)).toBeGreaterThan(body.radius * WORLD_SIZE + place.r));
        for (const site of plan.sites) expect(off(site, place)).toBeGreaterThan(place.r + (site.kind === 'den' ? DEN.range : 10));
        expect(off(sunOf(system, 42), place)).toBeGreaterThan(place.r + 20);
        expect(off(relicPost(42, system), place)).toBeGreaterThan(place.r + RELIC_RADIUS);
        if (belt) expect(Math.abs(off(belt, place) - belt.radius)).toBeGreaterThan(BELT_HALF + place.r - 1);
        for (const other of places.slice(0, n)) expect(off(other, place)).toBeGreaterThan(other.r + place.r + 10);
        if (place.kind === 'dust') {
          expect(place.r * 2).toBeGreaterThan(40);
          expect(place.r * 2).toBeLessThan(60);
          // Nobody who looks in from its edge sees as far as its middle.
          for (let a = 0; a < 6; a += 0.4) expect(dustAt([place], { x: place.x + Math.cos(a) * DUST_SIGHT, y: place.y + Math.sin(a) * DUST_SIGHT })).toBe(place);
        }
      });
    }
    // Most have one of each, and some have none.
    expect(counts[0]! / 800).toBeGreaterThan(0.06);
    expect(counts[0]! / 800).toBeLessThan(0.15);
    expect(counts[2]!).toBeGreaterThan(counts[0]!);
    expect(placesOf(43, galaxy.systems[0]!)).not.toEqual(placesOf(42, galaxy.systems[0]!));
  });

  it('gives whoever goes for a den something to use near it, nearly everywhere', () => {
    let [dens, near] = [0, 0];
    for (const system of galaxy.systems) {
      const den = outskirtsOf(42, system.id).sites.find(({ kind }) => kind === 'den');
      if (!den) continue;
      dens++;
      if (placesOf(42, system).some((place) => off(place, den) - place.r < 60)) near++;
    }
    expect(near / dens).toBeGreaterThan(0.75);
  });

  it('at signals is between whoever arrives and what they came for, where there is anything', () => {
    for (const kind of SIGNAL_KINDS) {
      for (let i = 0; i < 40; i++) {
        const heart = signalHeart(42, `x_${i}`);
        for (const place of signalPlaces(42, `x_${i}`, kind)) {
          expect(Math.hypot(place.x, place.y)).toBeLessThan(Math.hypot(heart.x, heart.y));
          expect(off(place, heart) - place.r).toBeGreaterThan(20);
        }
      }
    }
    expect(signalPlaces(42, 'x_1', 'graves').map(({ kind }) => kind)).toEqual(['wreck', 'wreck']);
    expect(signalPlaces(42, 'x_1', 'muster').map(({ kind }) => kind)).toEqual(['dust', 'wreck']);
    // Those that are not about fighting are left as they are.
    for (const kind of ['door', 'post', 'market', 'courier', 'adrift', 'heart'] as const) expect(signalPlaces(42, 'x_1', kind)).toEqual([]);
  });

  it('for the wreck a battle leaves is near where that was, out of the haven, and clear of the others', () => {
    for (const system of galaxy.systems.filter((_, i) => i % 40 === 0)) {
      const left: (Point & { heading: number })[] = [];
      for (const near of [{ x: 5, y: -3 }, { x: 130, y: 60 }, { x: 130, y: 62 }].slice(0, MOST_BATTLE_WRECKS + 1)) {
        const post = wreckPost(42, system, near, left, () => 0.3);
        expect(Math.hypot(post.x, post.y)).toBeGreaterThan(HAVEN_RADIUS + 15);
        expect(Math.hypot(post.x, post.y)).toBeLessThan(FIELD_RADIUS);
        for (const other of left) expect(off(other, post)).toBeGreaterThan(30);
        for (const place of placesOf(42, system)) expect(off(place, post)).toBeGreaterThan(place.r + 15);
        left.push(post);
      }
      expect(off(left[1]!, { x: 130, y: 60 })).toBeLessThan(90);
      expect(wreckLeft({ ...left[0]!, system: system.id, at: 0, lost: 7, who: [] }).kind).toBe('wreck');
    }
  });
});

describe('dust', () => {
  const cloud = dust(150, 0);

  it('hides a ship from raiders until they are close', () => {
    const open = scene([], [{ x: 150, y: 35 }]);
    open.put('ada', { x: 150, y: 0 }, 's1');
    open.run(500);
    expect(open.field.raidersAfter('s1')).toBe(1);
    const hid = scene([cloud], [{ x: 150, y: 35 }]);
    hid.put('ada', { x: 150, y: 0 }, 's1');
    hid.run(20_000);
    expect(hid.field.raidersAfter('s1')).toBe(0);
    expect(hid.unit('s1')).toMatchObject({ hull: 100, hidden: true });
    const near = scene([cloud], [{ x: 150, y: 13 }]);
    near.put('ada', { x: 150, y: 0 }, 's1');
    near.run(500);
    expect(near.field.raidersAfter('s1')).toBe(1);
    expect(near.unit('s1')!.hidden).toBeUndefined();
  });

  it('hides it from other pilots as well, but not from friends of its own', () => {
    const { field, put, run, seen } = scene([cloud], []);
    put('ada', { x: 150, y: 0 }, 's1');
    put('bo', { x: 150, y: 40 }, 's2');
    run(300);
    expect(seen('bo').has('s1')).toBe(false);
    expect(seen('ada').has('s2')).toBe(true);
    expect(seen('ada').has('s1')).toBe(true);
    field.friends = () => true;
    expect(seen('bo').has('s1')).toBe(true);
    field.friends = () => false;
    field.steer('bo', 150, 10);
    run(6000);
    expect(seen('bo').has('s1')).toBe(true);
  });

  it('has ships in it hold their fire until they are sent at something, and gives them the first of the fight', () => {
    const { field, put, run, unit, clock } = scene([cloud], [{ x: 150, y: 27 }]);
    put('ada', { x: 144, y: 7 }, 's1', 's2', 's3', 's4');
    run(5000);
    expect(unit('r0')!.hull).toBe(RAIDERS.raider.hull);
    for (const id of ['s1', 's2', 's3', 's4']) expect(unit(id)).toMatchObject({ aim: null, hidden: true });
    expect(field.pursue('ada', 'r0')).toBe(true);
    const from = clock.t;
    let answered: number | null = null;
    run(4000, () => (answered ??= unit('r0')?.aim ? clock.t - from : null));
    // It was gone before it knew where that came from.
    expect(unit('r0')).toBeUndefined();
    expect(answered).toBeNull();
  });

  it('does not hide a ship for long once it is firing', () => {
    const { field, put, seen, clock } = scene([dust(150, 0, 20)], []);
    put('ada', { x: 150, y: 0 }, 'lance');
    put('bo', { x: 150, y: 24 }, 's2');
    const foes = (a: string, b: string) => a !== b;
    for (let i = 0; i < 5; i++) field.step((clock.t += FIELD_STEP_MS), foes);
    field.pursue('ada', 's2');
    let shown: number | null = null;
    for (let i = 0; i < 40; i++) {
      field.step((clock.t += FIELD_STEP_MS), foes);
      if (shown === null && seen('bo').has('lance')) shown = i * FIELD_STEP_MS;
    }
    expect(shown).toBeGreaterThanOrEqual(SURPRISE_MS - 200);
    expect(shown).toBeLessThanOrEqual(SURPRISE_MS + 300);
  });

  it('loses a chase: raiders go to where they last saw it, look round, and go back to their round', () => {
    const { field, put, run, unit } = scene([dust(170, 0, 28)], [{ x: 96, y: 0 }]);
    put('ada', { x: 132, y: 0 }, 's1');
    field.steer('ada', 188, 0);
    run(1500);
    expect(field.raidersAfter('s1')).toBe(1);
    run(8000);
    expect(field.raidersAfter('s1')).toBe(0);
    expect(unit('s1')!.hidden).toBe(true);
    expect(off(unit('r0')!, { x: 96, y: 0 })).toBeGreaterThan(15);
    run(15_000);
    expect(off(unit('r0')!, { x: 96, y: 0 })).toBeLessThan(2);
  });

  it('has whoever is shot at out of it come and look, even if that stops at once', () => {
    const { field, put, run, unit } = scene([dust(150, 0, 18)], [{ x: 150, y: 21 }]);
    put('ada', { x: 150, y: 0 }, 's1');
    run(500);
    field.pursue('ada', 'r0');
    run(1000);
    field.steer('ada', 150, -14);
    run(3000);
    expect(unit('r0')!.y).toBeLessThan(17);
  });

  it('can be followed into: ships go to where they last saw what they were after, and on with the fight if they find it', () => {
    const { field, put, run, unit } = scene([dust(150, 0, 28)], []);
    put('bo', { x: 150, y: 20 }, 'b1');
    put('ada', { x: 150, y: 48 }, 's1', 's2');
    const clock = { t: 0 };
    const foes = (ms: number) => { for (const end = clock.t + ms; clock.t < end;) field.step((clock.t += FIELD_STEP_MS), (a, b) => a !== b); };
    foes(100);
    // Seen while it fires from in there.
    field.pursue('bo', 's1');
    foes(4200);
    expect(field.pursue('ada', 'b1')).toBe(true);
    field.steer('bo', 150, 8);
    foes(GIVEN_AWAY_MS + 200);
    expect(unit('s1')!.target).toBe('b1');
    foes(7000);
    expect((unit('b1')?.hull ?? 0)).toBeLessThan(60);
    void run;
  });

  it('never hides the Tide', () => {
    const { field, put, run, seen } = scene([dust(150, 0)], []);
    put('ada', { x: 90, y: 0 }, 's1');
    field.storm(2, { x: 150, y: 0 }, false);
    run(500);
    expect([...seen('ada')].filter((id) => id.startsWith('t'))).toHaveLength(2);
    expect(field.pursue('ada', [...seen('ada')].find((id) => id.startsWith('t'))!)).toBe(true);
  });

  it('hides ships from the Tide, and Breakers that chased them go back', () => {
    const { field, put, run, unit } = scene([dust(150, 40, 28)], []);
    field.storm(2, { x: 150, y: -45 }, false);
    put('ada', { x: 150, y: -12 }, 's1');
    run(300);
    field.steer('ada', 150, 58);
    run(25_000);
    expect(unit('s1')!.hidden).toBe(true);
    expect(off(unit('t0')!, { x: 150, y: -45 })).toBeLessThan(12);
  });

  it('draws ships sent into it together until all of them are in it', () => {
    const cloud = placesOf(42, galaxy.systems.find((system) => placesOf(42, system)[0]?.kind === 'dust')!)[0] as Dust;
    for (const count of [1, 3, 6, 9]) {
      const field = new Field([], 0);
      field.places = [cloud];
      for (let i = 0; i < count; i++) field.add(`s${i}`, 'ada', 100, 0, () => false, 'cutter', { x: 90, y: i * 7 });
      // Pressed near the edge of it, not in the middle.
      const puff = cloud.puffs[1]!;
      const at = { x: cloud.x + (puff.x - cloud.x) * 1.5, y: cloud.y + (puff.y - cloud.y) * 1.5 };
      expect(dustAt([cloud], at)).toBe(cloud);
      field.steer('ada', at.x, at.y);
      for (let t = FIELD_STEP_MS; t <= 40_000; t += FIELD_STEP_MS) {
        field.attend('ada', t);
        field.step(t);
      }
      const ships = field.frame();
      expect(ships.filter(({ hidden }) => hidden)).toHaveLength(count);
      for (const ship of ships) for (const other of ships) if (ship !== other) expect(off(ship, other)).toBeGreaterThan(3);
    }
  });
});

describe('a great wreck', () => {
  it('stops shots that would cross it, and no others', () => {
    const across = wreck(0, 0, Math.PI / 2);
    expect(inTheWay([across], { x: -10, y: 0 }, { x: 10, y: 0 })).toBe(across);
    expect(inTheWay([across], { x: -10, y: 14 }, { x: 10, y: 14 })).toBe(across);
    expect(inTheWay([across], { x: -10, y: 16 }, { x: 10, y: 16 })).toBeNull();
    expect(inTheWay([across], { x: -10, y: 0 }, { x: -2, y: 0 })).toBeNull();
    expect(inTheWay([dust(0, 0)], { x: -10, y: 0 }, { x: 10, y: 0 })).toBeNull();
    for (const end of endsOf(across)) expect(off(end, across)).toBeCloseTo(15);
  });

  it('protects both sides alike, until one comes over or round it', () => {
    const { field, put, run, unit } = scene([wreck(150, 0, 0)], [{ x: 150, y: 10 }]);
    put('ada', { x: 150, y: -9 }, 's1');
    run(100);
    // Each is well within the other's range.
    expect(unit('s1')!.aim).toBeNull();
    expect(unit('r0')!.aim).toBeNull();
    run(4000);
    expect(unit('s1')!.aim).toBe('r0');
    expect(unit('r0')!.aim).toBe('s1');
    void field;
  });

  it('never leaves a fight standing still', () => {
    for (let i = 0; i < 24; i++) {
      const angle = (i / 24) * Math.PI;
      for (const sent of [false, true]) {
        const { field, put, run, unit } = scene([wreck(150, 0, angle)], [{ x: 150, y: 14 }, { x: 156, y: 17 }]);
        put('ada', { x: 146, y: -14 }, 's1', 's2', 's3');
        run(200);
        if (sent) field.pursue('ada', 'r0');
        run(45_000);
        expect(unit('r0') === undefined && unit('r1') === undefined).toBe(true);
      }
    }
  });

  it('has ships sent at something behind it come round for a clear shot', () => {
    const { field, put, run, unit, clock } = scene([wreck(150, 0, 0)], [], {});
    put('ada', { x: 150, y: -20 }, 's1');
    field.storm(1, { x: 150, y: 20 }, false);
    run(100);
    expect(field.pursue('ada', 't0')).toBe(true);
    let first: number | null = null;
    run(8000, () => (first ??= unit('s1')?.aim ? clock.t : null));
    expect(first).not.toBeNull();
  });

  it('is no cover from a heavy shot that lands on the same side', () => {
    const { field, put, run, unit } = scene([wreck(150, 30, 0)], []);
    field.storm(3, { x: 150, y: -6 }, false);
    put('ada', { x: 150, y: 8 }, 's1');
    run(8000);
    expect(unit('s1')?.hull ?? 0).toBeLessThan(60);
    void field;
  });
});

describe('the sun', () => {
  const sun = { x: 0, y: 108 };
  const from = { x: 0, y: 175 };

  it('hides what comes straight out of it from raiders on their round, until it is close', () => {
    expect(inTheSun(sun, from, { x: 2, y: 140 })).toBe(true);
    expect(inTheSun(sun, from, { x: 25, y: 150 })).toBe(false);
    expect(inTheSun(sun, { x: 0, y: 60 }, { x: 0, y: 80 })).toBe(false);
    expect(inTheSun(null, from, { x: 2, y: 140 })).toBe(false);
    const notices = (at: Point) => {
      // One that is left alone goes looking for whoever there is, sun or no sun.
      const { field, put, run } = scene([], [from, { x: 0, y: -200 }]);
      field.sun = sun;
      put('ada', at, 's1');
      run(200);
      return field.raidersAfter('s1') === 1;
    };
    expect(notices({ x: 0, y: 145 })).toBe(false);
    expect(notices({ x: 30, y: 175 })).toBe(true);
    expect(notices({ x: 0, y: 175 - SUN_SIGHT + 1 })).toBe(true);
  });

  it('gives a ship that fires out of it a moment before anyone answers', () => {
    const { field, put, run, unit, clock } = scene([], [from, { x: 0, y: -200 }]);
    field.sun = sun;
    put('ada', { x: 0, y: 153 }, 's1');
    run(100);
    expect(unit('s1')!.aim).toBe('r0');
    let answered: number | null = null;
    run(4000, () => (answered ??= unit('r0')?.aim ? clock.t : null));
    expect(answered).toBeGreaterThan(SURPRISE_MS - 300);
    expect(answered).toBeLessThan(SURPRISE_MS + 1500);
  });
});

describe('an asteroid belt', () => {
  const belt = { x: 0, y: -100, radius: 250 };
  const among = { x: 0, y: 150 };

  it('hides ships that keep still in it, but not those on their way through', () => {
    const { field, put, run, unit } = scene([], [{ x: 0, y: 180 }]);
    field.belt = belt;
    put('ada', among, 's1');
    run(5000);
    expect(field.raidersAfter('s1')).toBe(0);
    expect(unit('s1')!.hidden).toBe(true);
    field.steer('ada', 40, 148);
    run(3000);
    expect(field.raidersAfter('s1')).toBe(1);
  });

  it('does nothing of the sort in the haven', () => {
    const { field, put, run, unit } = scene([], []);
    field.belt = { x: 0, y: -200, radius: 250 };
    expect(inBelt(field.belt, { x: 0, y: 50 })).toBe(true);
    put('ada', { x: 0, y: 50 }, 's1');
    run(1000);
    expect(unit('s1')!.hidden).toBeUndefined();
  });

  it('has ships sent into it stand along it, all of them among the rocks', () => {
    const offsets = [{ x: 0, y: 7 }, { x: -7, y: -7 }, { x: 7, y: -7 }, { x: -14, y: -14 }, { x: 14, y: -14 }];
    const stood = standIn({ places: [], belt }, { x: 3, y: 153 }, offsets);
    const at = stood.offsets.map(({ x, y }) => ({ x: stood.at.x + x, y: stood.at.y + y }));
    for (const place of at) expect(Math.abs(off(place, belt) - belt.radius)).toBeLessThan(0.5);
    for (const place of at) for (const other of at) if (place !== other) expect(off(place, other)).toBeGreaterThan(SPACING * 0.95);
    // Whoever was on the left still is.
    expect(at[3]!.x).toBeLessThan(at[1]!.x);
    expect(at[2]!.x).toBeLessThan(at[4]!.x);
    expect(standIn({ places: [], belt }, { x: 3, y: 190 }, offsets)).toEqual({ at: { x: 3, y: 190 }, offsets });
  });
});

describe('raiders who know the ground', () => {
  const pack = (kind: string) => {
    for (let seed = 1; ; seed++) if (new Field([], 0, { sites: [], raiders: [[{ x: 150, y: 0 }]], pack: seed }).rovers[0]!.fit === kind) return seed;
  };

  it('fly their rounds by way of a cloud near it, but not near a beginner', () => {
    const round = Array.from({ length: 10 }, (_, i) => ({ x: Math.cos((i / 5) * Math.PI) * 160, y: Math.sin((i / 5) * Math.PI) * 160 }));
    for (const wily of [true, false]) {
      const field = new Field([], 0, { sites: [], raiders: [round] });
      field.places = [dust(200, 20, 24)];
      field.wily = () => wily;
      field.add('s1', 'ada', 100, 0.5);
      let nearest = Infinity;
      for (let t = FIELD_STEP_MS; t <= 120_000; t += FIELD_STEP_MS) {
        field.step(t);
        nearest = Math.min(nearest, off(field.frame().find(({ id }) => id === 'r0')!, field.places[0]!));
      }
      if (wily) expect(nearest).toBeLessThan(7);
      else expect(nearest).toBeGreaterThan(20);
    }
  });

  it('run for one once, if they are Darters and badly hurt', () => {
    const { field, put, run, unit } = scene([dust(150, 60)], [{ x: 150, y: 10 }], { pack: pack('darter') });
    field.wily = () => true;
    put('ada', { x: 150, y: -6 }, 'tender1');
    let [into, out] = [0, 0];
    let was = false;
    run(60_000, () => {
      const darter = unit('r0');
      if (!darter) return;
      const now = dustAt(field.places, darter) !== null;
      if (now && !was) into++;
      if (!now && was) out++;
      was = now;
    });
    expect(into).toBe(1);
    expect(out).toBe(1);
  });

  it('fire from the end of a wreck, if they are Snipers', () => {
    const { field, put, run, unit } = scene([wreck(150, 24, 0)], [{ x: 150, y: 36 }], { pack: pack('sniper') });
    field.wily = () => true;
    put('ada', { x: 150, y: 5 }, 's1');
    let at: Point | null = null;
    run(8000, () => (at ??= unit('r0')?.aim ? unit('r0')! : null));
    expect(Math.min(...endsOf(field.places[0] as GreatWreck).map((end) => off(end, at!)))).toBeLessThan(8);
  });
});
