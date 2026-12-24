import { describe, expect, it } from 'vitest';
import {
  ALLY_REPAIR_RATE,
  ALLY_TRUST,
  DEN_TRUST,
  FIELD_STEP_MS,
  Field,
  GIFT_TRUST,
  REPAIR_DELAY_MS,
  SHIP_HULL,
  WARDENS,
  generateGalaxy,
  peopleOf,
  economyOf,
  shipPrice,
  stanceAt,
  type FieldEvents,
  type Stance,
} from '../src/index.ts';

const post = { x: 10, y: 0 };
const unit = (field: Field, id: string) => field.frame().find((u) => u.id === id)!;
const enemies = (a: string, b: string) => a !== b;

function play(field: Field, from: number, ms: number, stances: Record<string, Stance>): FieldEvents[] {
  const events: FieldEvents[] = [];
  for (let t = from + FIELD_STEP_MS; t <= from + ms; t += FIELD_STEP_MS) {
    for (const player of Object.keys(stances)) field.attend(player, t);
    events.push(field.step(t, enemies, (player) => stances[player]!));
  }
  return events;
}

describe('peopleOf', () => {
  it('gives each system the same people every time, of every craft and temper across a map', () => {
    const galaxy = generateGalaxy(5, 800);
    const crafts = new Map<string, number>();
    const stances = new Map<string, number>();
    for (const system of galaxy.systems) {
      const { id } = system;
      const people = peopleOf(galaxy.seed, id, economyOf(system));
      expect(people).toEqual(peopleOf(galaxy.seed, id, economyOf(system)));
      crafts.set(people.craft, (crafts.get(people.craft) ?? 0) + 1);
      const temper = people.trust > 0 ? 'warm' : people.trust === 0 ? 'wary' : 'hostile';
      stances.set(temper, (stances.get(temper) ?? 0) + 1);
      // Nobody is an ally before they have been met.
      expect(stanceAt(people.trust)).not.toBe('ally');
    }
    for (const craft of ['traders', 'shipwrights', 'wayfarers']) expect(crafts.get(craft)!).toBeGreaterThan(200);
    expect(stances.get('warm')!).toBeGreaterThan(150);
    expect(stances.get('wary')!).toBeGreaterThan(260);
    expect(stances.get('hostile')!).toBeGreaterThan(220);
  });

  it('is won over by one gift where warm, and by clearing out a den even where hostile', () => {
    expect(stanceAt(7 + GIFT_TRUST)).toBe('ally');
    expect(stanceAt(-6)).toBe('enemy');
    expect(stanceAt(-6 + DEN_TRUST)).toBe('neutral');
    expect(stanceAt(ALLY_TRUST - 1)).toBe('neutral');
  });

  it('has shipwrights build for less', () => {
    expect(shipPrice(2, null, {})).toBe(100);
    expect(shipPrice(2, 'traders', {})).toBe(100);
    expect(shipPrice(2, 'shipwrights', {})).toBe(75);
  });
});

describe('Field: wardens and what their people think', () => {
  it('leaves neutral pilots and wardens in peace, until one is an enemy', () => {
    const field = new Field([post], 1);
    field.add('s1', 'ada', SHIP_HULL, 0);
    field.steer('ada', 10, 0);
    play(field, 0, 20_000, { ada: 'neutral' });
    expect(unit(field, 's1')).toMatchObject({ x: 10, y: 0, hull: SHIP_HULL, aim: null });
    expect(unit(field, 'w0')).toMatchObject({ hull: WARDENS.sentry.hull, aim: null });
    expect(field.view('ada', []).roused).toBe(false);
    // Once she attacks them, both sides fire at once.
    const events = play(field, 20_000, 20_000, { ada: 'enemy' });
    expect(events.some((e) => e.lostWardens === 1 && e.wardenKillers.join() === 'ada')).toBe(true);
    expect(unit(field, 's1').hull).toBeLessThan(SHIP_HULL);
  });

  it('has wardens fight beside an ally against an enemy of theirs', () => {
    const field = new Field([post], 1);
    field.add('s1', 'ada', SHIP_HULL, 0);
    field.steer('ada', 14, 0);
    play(field, 0, 15_000, { ada: 'ally' });
    field.add('s2', 'bob', SHIP_HULL, 0.5, enemies);
    field.steer('bob', 14, 0);
    // Even numbers of ships would be a draw. The warden decides it.
    const events = play(field, 15_000, 30_000, { ada: 'ally', bob: 'neutral' });
    expect(events.flatMap((e) => e.lostShips.map((loss) => loss.id))).toEqual(['s2']);
    expect(unit(field, 's1')).toBeDefined();
  });

  it('has them leave a neutral pilot alone when their ally is not there, and stay out of a fight between two allies', () => {
    const alone = new Field([post], 1);
    alone.add('s2', 'bob', SHIP_HULL, 0);
    alone.steer('bob', 10, 0);
    play(alone, 0, 15_000, { ada: 'ally', bob: 'neutral' });
    expect(unit(alone, 's2').hull).toBe(SHIP_HULL);

    const both = new Field([post], 1);
    both.add('s1', 'ada', SHIP_HULL, 0);
    both.add('s2', 'bob', SHIP_HULL, 0.5, enemies);
    both.steer('ada', 10, 0);
    both.steer('bob', 10, 0);
    let aimed = false;
    for (const _ of play(both, 0, 100, { ada: 'ally', bob: 'ally' }));
    for (let t = 100; t < 30_000; t += 100) {
      play(both, t, 100, { ada: 'ally', bob: 'ally' });
      aimed ||= unit(both, 'w0').aim !== null;
    }
    expect(aimed).toBe(false);
    expect(unit(both, 'w0').hull).toBe(WARDENS.sentry.hull);
  });

  it('mends ships docked with allies faster', () => {
    const mended = (stance: Stance) => {
      const field = new Field([post], 1);
      field.add('s1', 'ada', 10, 0);
      play(field, 0, 3000, { ada: stance });
      return unit(field, 's1').hull - 10;
    };
    expect(mended('ally')).toBeCloseTo(ALLY_REPAIR_RATE * 3, -1);
    expect(mended('neutral')).toBeLessThan(mended('ally') / 2);
    expect(REPAIR_DELAY_MS).toBeGreaterThan(0);
  });
});
