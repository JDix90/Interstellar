import { describe, expect, it } from 'vitest';
import { CLEAR_ENTRY, ENTRY_RADIUS, FIELD_RADIUS, FIELD_STEP_MS, Field, REPAIR_DELAY_MS, SHIP_HANDLING, SHIP_HULL, SPACING, WARDENS, wardenPosts } from '../src/index.ts';

/** Plays a field for a while. Returns everything lost in that time. */
function play(field: Field, from: number, ms: number) {
  const lost = { ships: [] as string[], wardens: 0 };
  for (let t = from + FIELD_STEP_MS; t <= from + ms; t += FIELD_STEP_MS) {
    const { lostShips, lostWardens } = field.step(t);
    lost.ships.push(...lostShips.map((loss) => loss.id));
    lost.wardens += lostWardens;
  }
  return lost;
}
const unit = (field: Field, id: string) => field.frame().find((u) => u.id === id)!;

describe('wardenPosts', () => {
  it('gives each system the same posts every time, as many as asked for', () => {
    for (const count of [1, 2, 3, 5]) {
      const posts = wardenPosts(7, 'alpha', count);
      expect(posts).toEqual(wardenPosts(7, 'alpha', count));
      expect(posts).toHaveLength(count);
      for (const post of posts) expect(Math.hypot(post.x, post.y)).toBeLessThan(30);
    }
    expect(wardenPosts(7, 'alpha', 1)).not.toEqual(wardenPosts(7, 'beta', 1));
    expect(wardenPosts(7, 'alpha', 1)).not.toEqual(wardenPosts(8, 'alpha', 1));
  });
});

describe('Field', () => {
  const post = { x: 10, y: 0 };

  it('puts an arriving ship at the edge, where the wardens leave it alone', () => {
    const field = new Field([post], 1);
    field.add('s1', 'ada', SHIP_HULL, 0.25);
    expect(play(field, 0, 20_000)).toEqual({ ships: [], wardens: 0 });
    expect(Math.hypot(unit(field, 's1').x, unit(field, 's1').y)).toBeCloseTo(ENTRY_RADIUS);
    expect(unit(field, 's1').hull).toBe(SHIP_HULL);
    expect(unit(field, 'w0')).toMatchObject({ x: 10, y: 0, hull: WARDENS.sentry.hull, aim: null });
  });

  it('has a whole squadron wait inside the edge, out of reach, with none of it pushed out into the outskirts', () => {
    for (const bearing of [0, 0.2, 0.45, 0.7]) {
      for (const count of [2, 4, 8, 12]) {
        const field = new Field(wardenPosts(7, 'alpha', 5), 5);
        const ids = Array.from({ length: count }, (_, i) => `s${i}`);
        // They do not all get there at once, and turn as they take their places.
        let t = 0;
        for (const id of ids) {
          field.add(id, 'ada', SHIP_HULL, bearing);
          play(field, t, 1000);
          t += 1000;
        }
        expect(play(field, t, 20_000)).toEqual({ ships: [], wardens: 0 });
        for (const id of ids) {
          expect(field.outside(id)).toBe(false);
          expect(unit(field, id).hull).toBe(SHIP_HULL);
          expect(Math.hypot(unit(field, id).x, unit(field, id).y)).toBeCloseTo(ENTRY_RADIUS, 0);
        }
        // Formed up there by hand, the back of them still counts as being here. Sent out, they do not.
        field.form('ada', 'wedge');
        play(field, t + 20_000, 4000);
        for (const id of ids) expect(field.outside(id)).toBe(false);
        field.steer('ada', Math.cos(bearing * Math.PI * 2) * 140, Math.sin(bearing * Math.PI * 2) * 140);
        for (let i = 0; i < 15; i++) {
          field.attend('ada', t + 24_000 + i * 1000);
          play(field, t + 24_000 + i * 1000, 1000);
        }
        for (const id of ids) expect(field.outside(id)).toBe(true);
      }
    }
  });

  it('lets one ship beat one warden, at a cost', () => {
    const field = new Field([post], 1);
    field.add('s1', 'ada', SHIP_HULL, 0);
    field.steer('ada', 10, 0);
    expect(play(field, 0, 20_000)).toEqual({ ships: [], wardens: 1 });
    expect(unit(field, 's1').hull).toBeLessThan(SHIP_HULL - 20);
    expect(unit(field, 's1').hull).toBeGreaterThan(20);
  });

  it('does not let one ship beat two', () => {
    const field = new Field([post, { x: 12, y: 3 }], 2);
    field.add('s1', 'ada', SHIP_HULL, 0);
    field.steer('ada', 10, 0);
    const lost = play(field, 0, 40_000);
    expect(lost.ships).toEqual(['s1']);
    expect(lost.wardens).toBe(1);
    expect(field.shipCount).toBe(0);
  });

  it('flies a group in formation, and brings later arrivals to it', () => {
    const field = new Field([], 0);
    field.add('s1', 'ada', SHIP_HULL, 0);
    field.add('s2', 'ada', SHIP_HULL, 0.5);
    field.add('s3', 'bob', SHIP_HULL, 0.5);
    // The second ship joined the first rather than appearing across the field.
    expect(unit(field, 's2').x).toBeGreaterThan(0);
    field.steer('ada', 0, 0);
    play(field, 0, 10_000);
    // Side by side, with the point they were sent to between them.
    const [one, two] = [unit(field, 's1'), unit(field, 's2')];
    expect(Math.hypot(one.x - two.x, one.y - two.y)).toBeCloseTo(SPACING, 1);
    expect(Math.hypot(one.x + two.x, one.y + two.y)).toBeCloseTo(0, 1);
    // Bob's ship was not ordered anywhere.
    expect(unit(field, 's3').x).toBeCloseTo(-ENTRY_RADIUS);
    expect(field.steer('cy', 0, 0)).toBe(false);
  });

  it('keeps ships inside the field', () => {
    const field = new Field([], 0);
    field.add('s1', 'ada', SHIP_HULL, 0);
    field.steer('ada', 500, 0);
    field.attend('ada', 0);
    play(field, 0, 25_000);
    expect(unit(field, 's1').x).toBeCloseTo(FIELD_RADIUS);
  });

  it('has a warden give up the chase, go home and mend', () => {
    const field = new Field([post], 1);
    field.add('s1', 'ada', SHIP_HULL, 0);
    field.steer('ada', 22, 0);
    play(field, 0, 5000);
    expect(unit(field, 'w0').hull).toBeLessThan(WARDENS.sentry.hull);
    // The ship runs. It is faster, and the warden will not follow past its leash.
    field.steer('ada', FIELD_RADIUS, 0);
    play(field, 5000, 8000);
    const warden = unit(field, 'w0');
    expect(Math.hypot(warden.x - post.x, warden.y - post.y)).toBeLessThan(WARDENS.sentry.leash);
    expect(warden.aim).toBeNull();
    play(field, 13_000, REPAIR_DELAY_MS + 30_000);
    expect(unit(field, 'w0')).toMatchObject({ x: 10, y: 0, hull: WARDENS.sentry.hull });
    expect(unit(field, 's1').hull).toBe(SHIP_HULL);
  });

  it('gives ships momentum: they build up speed, coast on when turned back, and slow to a stop', () => {
    const field = new Field([], 0);
    field.add('s1', 'ada', SHIP_HULL, 0);
    field.steer('ada', 0, 0);
    const xs = [ENTRY_RADIUS];
    const burns: boolean[] = [];
    const run = (steps: number) => {
      for (let i = 0; i < steps; i++) {
        field.step(xs.length * FIELD_STEP_MS);
        xs.push(unit(field, 's1').x);
        burns.push(unit(field, 's1').burn);
      }
    };
    run(30);
    // Slow away, then faster, up to a top speed it does not pass, where the engine stops burning.
    expect(xs[0]! - xs[1]!).toBeLessThan(0.3);
    expect(xs[29]! - xs[30]!).toBeCloseTo(SHIP_HANDLING.speed * 0.1, 0);
    expect(burns[0]).toBe(true);
    expect(burns.at(-1)).toBe(false);
    // Ordered back, it slides on the way it was going while it comes round.
    const turnedAt = xs.at(-1)!;
    field.steer('ada', ENTRY_RADIUS, 0);
    run(100);
    expect(Math.min(...xs)).toBeLessThan(turnedAt - 8);
    expect(unit(field, 's1')).toMatchObject({ x: ENTRY_RADIUS, y: 0, burn: false });
    // It never went far past where it was sent.
    expect(Math.max(...xs)).toBeLessThan(ENTRY_RADIUS + 2);
  });

  it('has ships of enemies fire on each other when in range, and only then', () => {
    const hostile = (a: string, b: string) => a !== b;
    const field = new Field([], 0);
    field.add('a1', 'ada', SHIP_HULL, 0, hostile);
    field.add('a2', 'ada', SHIP_HULL, 0, hostile);
    // Bob asks to arrive on top of them, and is put elsewhere.
    field.add('b1', 'bob', SHIP_HULL, 0, hostile);
    const apart = Math.hypot(unit(field, 'b1').x - unit(field, 'a1').x, unit(field, 'b1').y - unit(field, 'a1').y);
    expect(apart).toBeGreaterThan(CLEAR_ENTRY - 5);
    let t = 0;
    for (; t < 10_000; t += FIELD_STEP_MS) expect(field.step(t, hostile).lostShips).toEqual([]);
    expect(field.frame().every((u) => u.aim === null && u.hull === SHIP_HULL)).toBe(true);

    // Two against one: Bob, who does nothing, still shoots back, and loses.
    field.steer('ada', unit(field, 'b1').x, unit(field, 'b1').y);
    const lost = [];
    let shotBack = false;
    for (; t < 60_000; t += FIELD_STEP_MS) {
      lost.push(...field.step(t, hostile).lostShips);
      shotBack ||= field.frame().some((u) => u.owner === 'bob' && u.aim !== null);
    }
    expect(lost).toEqual([{ id: 'b1', to: 'guns', by: 'ada' }]);
    expect(shotBack).toBe(true);
    expect(field.shipCount).toBe(2);
  });

  it('does not have allies fire on each other', () => {
    const field = new Field([], 0);
    field.add('a1', 'ada', SHIP_HULL, 0);
    field.add('b1', 'bob', SHIP_HULL, 0);
    expect(play(field, 0, 20_000)).toEqual({ ships: [], wardens: 0 });
    expect(field.frame().every((u) => u.aim === null)).toBe(true);
  });
});
