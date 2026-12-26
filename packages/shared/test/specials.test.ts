import { describe, expect, it } from 'vitest';
import { BRACE, BREAKER, FIELD_STEP_MS, FITS, Field, PIERCE_DAMAGE, RESTORE_HULL, SHELL_MS, SHELL_RADIUS, SPECIALS, TENDER_RANGE, WARDENS, parseClientMessage, type Fit, type WardenKind } from '../src/index.ts';

const foes = (a: string, b: string) => a !== b;
/** A field with a clock of its own, and ships put just where they are wanted. */
function arena(kind: WardenKind = 'sentry', posts: { x: number; y: number }[] = []) {
  const field = new Field(posts, posts.length, undefined, undefined, undefined, undefined, kind);
  let t = 0;
  const run = (ms: number, hostile: (a: string, b: string) => boolean = foes) => {
    const lost: string[] = [];
    for (const end = t + ms; t < end; ) lost.push(...field.step((t += FIELD_STEP_MS), hostile).lostShips.map((ship) => ship.id));
    return lost;
  };
  const put = (id: string, owner: string, fit: Fit, x: number, y: number, hull = FITS[fit].hull) => {
    field.add(id, owner, hull, 0, () => false, fit);
    Object.assign((field as unknown as { ships: Map<string, object> }).ships.get(id)!, { x, y, vx: 0, vy: 0 });
    field.steer(owner, x, y, [id]);
  };
  const unit = (id: string) => field.frame().find((u) => u.id === id)!;
  return { field, run, put, unit, now: () => t };
}

describe('naming a target', () => {
  it('has ships go after it, past what is nearer, and keep to it while flown by hand', () => {
    const { field, run, put, unit, now } = arena();
    put('s1', 'ada', 'cutter', 0, 0);
    put('near', 'bob', 'cutter', 10, 0);
    put('far', 'bob', 'cutter', 40, 0);
    run(100);
    expect(unit('s1').aim).toBe('near');
    expect(field.pursue('ada', 'far')).toBe(true);
    run(4000);
    expect(unit('s1')).toMatchObject({ aim: 'far', target: 'far' });
    field.helm('ada', 0, 0.1, now());
    run(500);
    expect(unit('s1').aim).toBe('far');
    // Sent elsewhere, it goes back to choosing for itself.
    field.steer('ada', unit('near').x, unit('near').y);
    expect(unit('s1').target).toBeNull();
  });

  it('does not get past a bulwark, and ends when the target does', () => {
    const { field, run, put, unit } = arena();
    put('s1', 'ada', 'cutter', 0, 0);
    put('weak', 'bob', 'runner', 8, 0, 5);
    put('wall', 'bob', 'bulwark', 9, 3);
    field.pursue('ada', 'weak');
    run(300);
    expect(unit('s1').aim).toBe('wall');
    field.remove('wall');
    expect(run(2000)).toEqual(['weak']);
    run(200);
    expect(unit('s1').target).toBeNull();
    run(5000);
    expect(field.owns('ada')).toBe(true);
  });

  it('takes only what the player can see and does not own, and nothing that is no enemy', () => {
    const { field, run, put, unit } = arena('lurker', [{ x: -60, y: 0 }]);
    put('s1', 'ada', 'cutter', 30, 0);
    put('s2', 'ada', 'cutter', 36, 0);
    put('friend', 'cat', 'cutter', 40, 0);
    put('hidden', 'bob', 'cutter', 200, 0);
    run(100, () => false);
    for (const id of ['s2', 'hidden', 'w0', 'nothing']) expect(field.pursue('ada', id)).toBe(false);
    expect(field.pursue('ada', 'friend')).toBe(true);
    run(200, () => false);
    expect(unit('s1')).toMatchObject({ aim: null, target: null });
  });
});

describe('specials', () => {
  it('waits its time between uses, and only its own pilot is told how long', () => {
    const { field, run, put, now } = arena();
    put('s1', 'ada', 'runner', 0, 0);
    put('s2', 'bob', 'cutter', 60, 0);
    run(100);
    expect(field.special('ada', now())).toBe(1);
    expect(field.special('ada', now())).toBe(0);
    run(1000);
    const seen = (by: string) => field.view(by, []).units.find((u) => u.id === 's1')!;
    expect(seen('ada')).toMatchObject({ special: true, wait: SPECIALS.runner.waitMs / 1000 - 1 });
    expect(seen('bob')).toMatchObject({ special: true, wait: 0 });
    run(SPECIALS.runner.lastsMs);
    expect(seen('ada').special).toBe(false);
    run(SPECIALS.runner.waitMs);
    expect(field.special('ada', now())).toBe(1);
  });

  it('doubles a cutter’s fire, and lets a bulwark shrug off most of it', () => {
    const dealt = (fit: Fit, attack: boolean, defend: boolean) => {
      const { field, run, put, now } = arena();
      put('s1', 'ada', 'cutter', 0, 0);
      put('s2', 'bob', fit, 8, 0);
      run(100);
      const before = field.hullOf('s2')!;
      if (attack) field.special('ada', now());
      if (defend) field.special('bob', now());
      run(1000);
      return before - field.hullOf('s2')!;
    };
    expect(dealt('cutter', true, false)).toBeCloseTo(2 * dealt('cutter', false, false));
    expect(dealt('bulwark', false, true)).toBeCloseTo(BRACE * dealt('bulwark', false, false));
  });

  it('sends a lance’s beam past a bulwark, to the target its pilot named', () => {
    const { field, run, put, now } = arena();
    put('s1', 'ada', 'lance', 0, 0);
    put('c1', 'ada', 'cutter', -40, 0);
    // With nothing in reach there is nothing to spend them on.
    expect(field.special('ada', now())).toBe(0);
    field.remove('c1');
    put('prey', 'bob', 'cutter', 14, 0);
    put('wall', 'bob', 'bulwark', 12, 4);
    field.pursue('ada', 'prey');
    run(100);
    const before = field.hullOf('prey')!;
    expect(field.special('ada', now())).toBe(1);
    run(SPECIALS.lance.lastsMs);
    const took = before - field.hullOf('prey')!;
    expect(took).toBeGreaterThan(PIERCE_DAMAGE * 0.8);
    expect(took).toBeLessThan(PIERCE_DAMAGE * 1.2);
  });

  it('has a runner outrun itself, and a tender mend all of its pilot’s ships beside it', () => {
    const { field, run, put, unit, now } = arena();
    put('s1', 'ada', 'runner', 0, 0);
    field.helm('ada', 1, 0, now());
    field.special('ada', now());
    run(1400);
    const at = unit('s1').x;
    run(100);
    expect((unit('s1').x - at) * 10).toBeGreaterThan(FITS.runner.handling.speed * 1.3);

    const yard = arena();
    yard.put('t1', 'ada', 'tender', 0, 0);
    expect(yard.field.special('ada', 0)).toBe(0);
    yard.put('hurt', 'ada', 'cutter', 5, 0, 40);
    yard.put('away', 'ada', 'cutter', TENDER_RANGE + 5, 0, 40);
    yard.put('other', 'bob', 'cutter', 0, 5, 40);
    expect(yard.field.special('ada', 0, ['t1'])).toBe(1);
    expect(['hurt', 'away', 'other'].map((id) => yard.field.hullOf(id))).toEqual([40 + RESTORE_HULL, 40, 40]);
  });
});

describe('heavy shots', () => {
  /** What a hulk does to a lone bulwark in 40 seconds, sitting still or moving out of the way of each. */
  const taken = (dodge: boolean) => {
    const { field, run, put, now } = arena('hulk', [{ x: 0, y: 0 }]);
    put('s1', 'ada', 'bulwark', 10, 0);
    // Neither side can end it, and nobody mends.
    let hull = field.hullOf('s1')!;
    let total = 0;
    let shells = 0;
    let known = -1;
    for (let i = 0; i < 400; i++) {
      const [shell] = field.view('ada', []).shells;
      if (shell && shell.id !== known) {
        known = shell.id;
        shells++;
        expect(shell.in).toBeLessThanOrEqual(SHELL_MS);
      }
      if (dodge) {
        // To and fro across its line of fire.
        const side = shells % 2 === 0 ? 7 : -7;
        field.steer('ada', 7, side);
      }
      run(FIELD_STEP_MS);
      total += hull - field.hullOf('s1')!;
      field.setHull('s1', 200);
      hull = field.hullOf('s1')!;
      field.settle('wardens', new Map([['w0', WARDENS.hulk.hull]]));
    }
    expect(now()).toBe(40_000);
    expect(shells).toBeGreaterThan(4);
    return total / 40;
  };

  it('come to no more than the guns they replace, against a ship that sits still, and to less against one that moves', () => {
    const still = taken(false);
    expect(still).toBeGreaterThan(WARDENS.hulk.damage * 0.85);
    expect(still).toBeLessThan(WARDENS.hulk.damage * 1.15);
    expect(taken(true)).toBeLessThan(still * 0.65);
  });

  it('are shown where they will land, hit everything there, and spare friends of the wardens', () => {
    const { field, put, now } = arena('hulk', [{ x: 0, y: 0 }]);
    put('s1', 'ada', 'bulwark', 9, 0);
    put('s2', 'ada', 'bulwark', 9, SHELL_RADIUS - 2);
    put('s3', 'cat', 'bulwark', 9, -(SHELL_RADIUS - 2));
    const stance = (player: string) => (player === 'ada' ? ('enemy' as const) : ('neutral' as const));
    let t = now();
    const before = () => ['s1', 's2', 's3'].map((id) => field.hullOf(id)!);
    while (field.view('ada', []).shells.length === 0) field.step((t += FIELD_STEP_MS), () => false, stance);
    const [shell] = field.view('ada', []).shells;
    while (field.view('ada', []).shells.length > 0) {
      const was = before();
      field.step((t += FIELD_STEP_MS), () => false, stance);
      if (field.view('ada', []).shells.length > 0) continue;
      const lost = before().map((hull, i) => was[i]! - hull);
      expect(Math.hypot(shell!.x - 9, shell!.y)).toBeLessThan(SHELL_RADIUS);
      expect(lost[0]).toBeGreaterThan(15);
      expect(lost[1]).toBeGreaterThan(15);
      expect(lost[2]).toBe(0);
    }
  });

  it('come from hulks, longeyes and breakers, and make up only part of what they do', () => {
    expect((Object.keys(WARDENS) as WardenKind[]).filter((kind) => WARDENS[kind].shells)).toEqual(['hulk', 'longeye']);
    for (const { shells } of [WARDENS.hulk, WARDENS.longeye, BREAKER]) {
      expect(shells!.share).toBeLessThan(1);
      expect(shells!.everyMs).toBeGreaterThan(SHELL_MS);
    }
  });
});

describe('the orders for them', () => {
  it('are read, and refused if they make no sense', () => {
    const say = (message: object) => parseClientMessage(JSON.stringify(message));
    expect(say({ type: 'target', system: 'a', target: 'w0', ships: ['s1'] })).toEqual({ type: 'target', system: 'a', target: 'w0', ships: ['s1'] });
    expect(say({ type: 'special', system: 'a' })).toEqual({ type: 'special', system: 'a' });
    for (const bad of [{ type: 'target', system: 'a' }, { type: 'target', system: 'a', target: 'x'.repeat(41) }, { type: 'special' }, { type: 'special', system: 'a', ships: 's1' }]) expect(say(bad)).toBeNull();
  });
});
