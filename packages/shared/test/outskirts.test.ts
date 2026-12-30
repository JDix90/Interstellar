import { describe, expect, it } from 'vitest';
import {
  DEN,
  ENTRY_RADIUS,
  FITS,
  FIELD_RADIUS,
  FIELD_STEP_MS,
  Field,
  HAVEN_RADIUS,
  HELM_MS,
  SALVAGE_MS,
  SENSOR_RANGE,
  SHIP_HANDLING,
  SHIP_HULL,
  UNATTENDED_MS,
  WARDENS,
  WARDEN_KINDS,
  createRng,
  generateGalaxy,
  outskirtsOf,
  populationOf,
  wardenPosts,
  type FieldEvents,
  type Outskirts,
  type SiteKind,
} from '../src/index.ts';

const site = (id: number, kind: SiteKind, x: number, y: number, worth = 0) => ({ id, kind, x, y, worth });
const at = (field: Field, id: string) => field.frame().find((unit) => unit.id === id)!;
const away = (field: Field, id: string) => Math.hypot(at(field, id).x, at(field, id).y);

/** Plays a field for a while with its pilots watching, and gathers what happened. */
function play(field: Field, from: number, ms: number, watching: string[] = ['ada']): FieldEvents[] {
  const events: FieldEvents[] = [];
  for (let t = from + FIELD_STEP_MS; t <= from + ms; t += FIELD_STEP_MS) {
    for (const player of watching) field.attend(player, t);
    events.push(field.step(t));
  }
  return events;
}

describe('the last raider', () => {
  const far = { sites: [], raiders: [[{ x: -150, y: 0 }, { x: -150, y: 10 }]] };

  it('comes looking for whoever flies out, and leaves those in the haven alone', () => {
    const out = new Field([], 0, far);
    out.add('s1', 'ada', SHIP_HULL, 0);
    out.steer('ada', 110, 0);
    play(out, 0, 30_000);
    const last = out.frame().find(({ owner }) => owner === null);
    // It has crossed the system to them, or been destroyed there.
    if (last) expect(Math.hypot(last.x - at(out, 's1').x, last.y - at(out, 's1').y)).toBeLessThan(45);

    const home = new Field([], 0, far);
    home.add('s1', 'ada', SHIP_HULL, 0);
    play(home, 0, 30_000);
    expect(home.frame().find(({ owner }) => owner === null)!.x).toBeLessThan(-140);
  });

  it('keeps to its beat while there are others', () => {
    const two = new Field([], 0, { sites: [], raiders: [...far.raiders, [{ x: -150, y: 60 }, { x: -150, y: 70 }]] });
    two.add('s1', 'ada', SHIP_HULL, 0);
    two.steer('ada', 110, 0);
    play(two, 0, 30_000);
    expect(two.frame().filter(({ owner }) => owner === null).every(({ x }) => x < -140)).toBe(true);
  });
});

describe('outskirtsOf', () => {
  const galaxy = generateGalaxy(5, 300);

  it('gives every system something to find, the same each time, well outside the haven', () => {
    const kinds = new Set<SiteKind>();
    for (const { id } of galaxy.systems) {
      const plan = outskirtsOf(galaxy.seed, id);
      expect(plan).toEqual(outskirtsOf(galaxy.seed, id));
      expect(plan.sites.length).toBeGreaterThanOrEqual(2);
      expect(plan.sites.filter((s) => s.kind === 'derelict').length).toBeGreaterThan(0);
      for (const kind of ['beacon', 'drydock', 'den']) expect(plan.sites.filter((s) => s.kind === kind).length).toBeLessThanOrEqual(1);
      plan.sites.forEach((s, i) => {
        kinds.add(s.kind);
        expect(s.id).toBe(i);
        expect(Math.hypot(s.x, s.y)).toBeGreaterThan(HAVEN_RADIUS + 40);
        expect(Math.hypot(s.x, s.y)).toBeLessThan(FIELD_RADIUS - 20);
        // Nothing can be seen from the haven without going to look.
        for (const other of plan.sites) if (other !== s) expect(Math.hypot(other.x - s.x, other.y - s.y)).toBeGreaterThan(25);
      });
      expect(plan.raiders.length).toBeGreaterThan(0);
      // No raider's beat crosses the haven, even between its corners.
      for (const beat of plan.raiders) {
        beat.forEach((a, i) => {
          const b = beat[(i + 1) % beat.length]!;
          for (let k = 0; k <= 10; k++) expect(Math.hypot(a.x + ((b.x - a.x) * k) / 10, a.y + ((b.y - a.y) * k) / 10)).toBeGreaterThan(HAVEN_RADIUS);
        });
      }
    }
    expect(kinds.size).toBe(4);
  });

  it('has ships arrive where no warden on the map would wake', () => {
    for (const system of galaxy.systems) {
      for (const post of wardenPosts(galaxy.seed, system.id, populationOf(system).wardens)) expect(ENTRY_RADIUS - Math.hypot(post.x, post.y)).toBeGreaterThan(Math.max(...WARDEN_KINDS.map((kind) => WARDENS[kind].aggro)) + 5);
    }
  });
});

describe('flying by hand', () => {
  it('flies the ships named, and only those, and lets them glide to a stop', () => {
    const field = new Field([], 0);
    for (const id of ['s1', 's2', 's3']) field.add(id, 'ada', SHIP_HULL, 0);
    // They settle into formation first.
    play(field, 0, 10_000);
    const start = at(field, 's3');
    let t = 10_000;
    for (; t < 13_000; t += 500) {
      expect(field.helm('ada', 0, 1, t, ['s1', 's2'])).toBe(true);
      play(field, t, 500);
    }
    expect(at(field, 's1').y).toBeGreaterThan(20);
    expect(at(field, 's2').y).toBeGreaterThan(20);
    expect(at(field, 's3')).toMatchObject({ x: start.x, y: start.y });
    // Let go: on it glides, slower and slower, with its engine off, and stops.
    const released = at(field, 's1').y;
    field.helm('ada', 0, 0, t, ['s1', 's2']);
    play(field, t, 1000);
    const glided = at(field, 's1').y - released;
    expect(glided).toBeGreaterThan(SHIP_HANDLING.speed * 0.6);
    expect(at(field, 's1').burn).toBe(false);
    play(field, t + 1000, 10_000);
    const rest = at(field, 's1');
    expect(rest.y - released).toBeGreaterThan(glided * 2);
    play(field, t + 11_000, 5000);
    expect(at(field, 's1')).toMatchObject({ x: rest.x, y: rest.y });
    expect(field.helm('ada', 1, 0, t, ['someone-else'])).toBe(false);
  });

  it('flies no faster for a longer direction, and lets go if the pilot falls silent', () => {
    const field = new Field([], 0);
    field.add('s1', 'ada', SHIP_HULL, 0);
    field.helm('ada', -50, 0, 0);
    play(field, 0, HELM_MS);
    const x = at(field, 's1').x;
    expect(ENTRY_RADIUS - x).toBeLessThan((SHIP_HANDLING.speed * HELM_MS) / 1000);
    play(field, HELM_MS, 20_000);
    expect(at(field, 's1').burn).toBe(false);
    expect(away(field, 's1')).toBeLessThan(FIELD_RADIUS);
    const rest = at(field, 's1');
    play(field, 30_000, 3000);
    expect(at(field, 's1')).toMatchObject({ x: rest.x, y: rest.y });
  });

  it('sends the ships named to a point, leaving the rest', () => {
    const field = new Field([], 0);
    field.add('s1', 'ada', SHIP_HULL, 0);
    field.add('s2', 'ada', SHIP_HULL, 0);
    // They make room for each other as they arrive.
    play(field, 0, 5000);
    const stays = at(field, 's1');
    expect(field.steer('ada', 0, 0, ['s2'])).toBe(true);
    play(field, 5000, 15_000);
    expect(at(field, 's2')).toMatchObject({ x: 0, y: 0 });
    expect(at(field, 's1')).toMatchObject({ x: stays.x, y: stays.y });
  });

  it('brings ships home from the outskirts when nobody is watching them', () => {
    const field = new Field([], 0);
    field.add('s1', 'ada', SHIP_HULL, 0);
    field.steer('ada', 200, 0);
    play(field, 0, 20_000);
    expect(field.away).toBe(true);
    expect(field.outside('s1')).toBe(true);
    // Still out there for a while after its pilot looks away, then on its way back.
    play(field, 20_000, UNATTENDED_MS - 1000, []);
    expect(away(field, 's1')).toBeCloseTo(200, 0);
    const crossings = play(field, 20_000 + UNATTENDED_MS, 20_000, []).filter((e) => e.crossed);
    expect(crossings).toHaveLength(1);
    expect(away(field, 's1')).toBeCloseTo(ENTRY_RADIUS, 0);
    expect(field.away).toBe(false);
  });
});

describe('the outskirts', () => {
  const lurking = (x: number, y: number): Outskirts => ({ sites: [], raiders: [[{ x, y }, { x, y: y + 7 }]] });

  it('has raiders leave ships in the haven alone, and go for those outside it', () => {
    const field = new Field([], 0, lurking(100, 0));
    field.add('s1', 'ada', SHIP_HULL, 0);
    // Well within the raider's sight, but home.
    field.steer('ada', 76, 0);
    // It may be shot at from there, so hold just out of range.
    field.steer('ada', 70, 0);
    play(field, 0, 30_000);
    expect(at(field, 's1').hull).toBe(SHIP_HULL);
    field.steer('ada', 100, 0);
    const events = play(field, 30_000, 15_000);
    expect(events.flatMap((e) => e.lostRaiders)).toMatchObject([{ n: 0, by: 'ada' }]);
    expect(events.flatMap((e) => e.lostShips)).toEqual([]);
    // One ship beats one raider, and is hurt doing it.
    expect(at(field, 's1').hull).toBeLessThan(SHIP_HULL);
  });

  it('loses a ship to a pack of them, and says raiders did it', () => {
    const beats = [0, 1, 2, 3].map((i) => [{ x: 150, y: i * 5 }, { x: 150, y: i * 5 + 7 }]);
    const field = new Field([], 0, { sites: [], raiders: beats });
    field.add('s1', 'ada', SHIP_HULL, 0);
    field.steer('ada', 150, 5);
    expect(play(field, 0, 30_000).flatMap((e) => e.lostShips)).toEqual([{ id: 's1', to: 'raiders', by: null }]);
  });

  it('shows a player only what is near their ships out there', () => {
    const field = new Field([{ x: 20, y: 0 }], 1, { sites: [site(0, 'derelict', 150, 0, 30), site(1, 'drydock', -150, 0)], raiders: [[{ x: 200, y: 0 }]] });
    field.add('s1', 'ada', SHIP_HULL, 0);
    field.add('s2', 'bob', SHIP_HULL, 0.5);
    const ids = (player: string) => field.view(player, []).units.map((u) => u.id).sort();
    // Everyone sees all of the haven.
    expect(ids('ada')).toEqual(['s1', 's2', 'w0']);
    // An echo gives a rough direction to the nearest thing unfound, and no more.
    const { echo, hidden, sites } = field.view('ada', []);
    expect(sites).toEqual([]);
    expect(hidden).toBe(2);
    expect(echo).toMatchObject({ ship: 's1', bearing: 0 });
    expect(echo!.strength).toBeCloseTo(1 - (150 - ENTRY_RADIUS) / 110, 1);

    field.steer('ada', 170, 0);
    const events = play(field, 0, 20_000, ['ada', 'bob']);
    expect(events.flatMap((e) => e.sighted).some((s) => s.site === 0 && s.by === 'ada')).toBe(true);
    expect(events.flatMap((e) => e.sighted).some((s) => s.by === 'bob')).toBe(false);
    expect(ids('ada')).toContain('s1');
    expect(ids('bob')).toEqual(['s2', 'w0']);
    expect(Math.hypot(at(field, 's1').x - 150, at(field, 's1').y)).toBeLessThan(SENSOR_RANGE);
    expect(field.view('ada', [0]).sites).toMatchObject([{ id: 0, kind: 'derelict' }]);
  });

  it('pays out a derelict once, to whoever stays beside it long enough', () => {
    const field = new Field([], 0, { sites: [site(0, 'derelict', 120, 0, 30)], raiders: [] });
    field.add('s1', 'ada', SHIP_HULL, 0);
    field.steer('ada', 120, 0);
    let t = 0;
    while (Math.hypot(at(field, 's1').x - 120, at(field, 's1').y) > 9) play(field, (t += 100) - 100, 100);
    play(field, t, SALVAGE_MS / 2);
    expect(field.view('ada', [0]).sites[0]!.progress).toBeGreaterThan(0.4);
    const events = play(field, t + SALVAGE_MS / 2, 20_000);
    expect(events.flatMap((e) => e.stripped)).toEqual([{ site: 0, by: 'ada', tended: false }]);
    expect(field.view('ada', [0]).sites[0]).toMatchObject({ spent: true, progress: 0 });
  });

  it('has a beacon answer each player once, and a drydock mend quickly', () => {
    const field = new Field([], 0, { sites: [site(0, 'beacon', 120, 0), site(1, 'drydock', 0, 120)], raiders: [] });
    field.add('s1', 'ada', 10, 0);
    field.steer('ada', 120, 0);
    expect(play(field, 0, 30_000).flatMap((e) => e.read)).toEqual(['ada']);
    const hurt = new Field([], 0, { sites: [site(0, 'drydock', ENTRY_RADIUS + 5, 0)], raiders: [] });
    hurt.add('s1', 'ada', 10, 0);
    play(hurt, 0, 4500);
    expect(at(hurt, 's1').hull).toBe(SHIP_HULL);
  });

  it('sends out new raiders while the den stands, and none once it is destroyed', () => {
    const plan: Outskirts = { sites: [site(0, 'den', 150, 0)], raiders: [[{ x: 150, y: 20 }]] };
    const field = new Field([], 0, plan, [], [0]);
    expect(field.frame()).toEqual([]);
    field.restock();
    expect(field.frame()).toMatchObject([{ id: 'r0', x: 150, y: 0 }]);
    field.restock();
    expect(field.frame()).toHaveLength(1);

    const ids = ['s1', 's2', 's3', 's4', 's5', 's6'];
    for (const id of ids) field.add(id, 'ada', SHIP_HULL, 0);
    field.steer('ada', 150, 0);
    expect(field.view('ada', [0]).sites[0]!.hull).toBe(DEN.hull);
    const events = play(field, 0, 60_000);
    // The raiders first: a den is left until there is nothing else in range.
    const raider = events.findIndex((e) => e.lostRaiders.length > 0);
    const den = events.findIndex((e) => e.lostDen !== null);
    expect(raider).toBeGreaterThan(-1);
    expect(den).toBeGreaterThan(raider);
    expect(events.map((e) => e.lostDen).filter(Boolean)).toMatchObject([{ site: 0, by: 'ada' }]);
    expect(field.view('ada', [0]).sites[0]).toMatchObject({ spent: true, hull: 0 });
    field.restock();
    expect(field.frame().map((u) => u.id)).toEqual(ids);
    // Built afresh from what was saved, it is still gone.
    expect(new Field([], 0, plan, [0], [0]).denStands).toBe(false);
  });

  describe('a raider den', () => {
    const plan: Outskirts = { sites: [site(0, 'den', 150, 0)], raiders: [] };
    /** A field with a den and so many ships beside it, whose every random choice is `luck`. */
    const besieged = (ships: number, luck: () => number) => {
      const field = new Field([], 0, plan, [], [], luck);
      for (let i = 0; i < ships; i++) field.add(`s${i}`, 'ada', SHIP_HULL, 0);
      return field;
    };

    it('fires on ships that come in range, and stirs only once it is hit', () => {
      const field = besieged(1, () => 0);
      field.steer('ada', 150 - DEN.range - 4, 0);
      expect(play(field, 0, 40_000).every((e) => e.stirred === null)).toBe(true);
      expect(at(field, 's0').hull).toBe(SHIP_HULL);
      expect(field.view('ada', [0]).sites[0]!.aim).toBeNull();
      // Inside its range and outside their own, ships are hit and cannot hit back.
      expect(DEN.range).toBeGreaterThan(FITS.cutter.range);
      field.steer('ada', 150 - (DEN.range + FITS.cutter.range) / 2, 0);
      const events = play(field, 40_000, 6000);
      expect(at(field, 's0').hull).toBeLessThan(SHIP_HULL);
      expect(field.view('ada', [0]).sites[0]!.aim).toBe('s0');
      expect(events.every((e) => e.stirred === null && e.sortied === 0)).toBe(true);
      expect(field.crew).toBeNull();
    });

    it('sends out 2 to 10 raiders once hit, at most 3 at a time, 5 to 10 seconds apart', () => {
      const totals = new Set<number>();
      for (let seed = 1; seed <= 60; seed++) {
        const rng = createRng(seed);
        const field = besieged(1, () => rng.range(0, 1));
        // Kept alive, along with the den, to see all of them come out.
        const { ships, den } = field as unknown as { ships: Map<string, { hull: number }>; den: { hull: number } };
        field.steer('ada', 150, 0);
        const waves: { t: number; n: number }[] = [];
        let stirred = 0;
        for (let t = 0; t < 140_000; t += FIELD_STEP_MS) {
          ships.get('s0')!.hull = SHIP_HULL;
          den.hull = DEN.hull;
          const e = field.step(t);
          if (e.stirred !== null) stirred++;
          if (e.sortied > 0) waves.push({ t, n: e.sortied });
        }
        expect(stirred).toBe(1);
        const total = waves.reduce((sum, wave) => sum + wave.n, 0);
        totals.add(total);
        expect(field.crew).toBe(0);
        for (const { n } of waves) expect(n).toBeGreaterThanOrEqual(1);
        for (const { n } of waves) expect(n).toBeLessThanOrEqual(3);
        waves.slice(1).forEach((wave, i) => {
          expect(wave.t - waves[i]!.t).toBeGreaterThanOrEqual(5000);
          expect(wave.t - waves[i]!.t).toBeLessThanOrEqual(10_000 + FIELD_STEP_MS);
        });
      }
      expect(Math.min(...totals)).toBe(2);
      expect(Math.max(...totals)).toBe(10);
    });

    it('can be named from out of sight by a pilot who has it on their chart', () => {
      const field = besieged(1, () => 0);
      expect(field.pursue('ada', 'd0')).toBe(false);
      expect(field.pursue('ada', 'd0', undefined, true)).toBe(true);
      const events = play(field, 0, 40_000);
      expect(events.some((e) => e.stirred === 'ada')).toBe(true);
    });

    it('takes whoever is still inside with it', () => {
      const field = besieged(8, () => 0.99);
      field.steer('ada', 150, 0);
      const events = play(field, 0, 90_000);
      const sent = events.reduce((sum, e) => sum + e.sortied, 0);
      const { inside } = events.find((e) => e.lostDen)!.lostDen!;
      expect(inside).toBeGreaterThan(0);
      expect(sent + inside).toBe(10);
      expect(events.flatMap((e) => e.lostRaiders)).toHaveLength(sent);
    });
  });
});
