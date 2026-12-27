import { describe, expect, it } from 'vitest';
import { formatCountdown, formatRate, formatSpan } from '../src/format.ts';
import { STEPS, type Progress } from '../src/tutorial.ts';

const start: Progress = { systems: 0, ships: 1, works: 1, defences: 0, standing: 0, moving: false, lookingElsewhere: false };
const step = (title: string) => STEPS.find((s) => s.title === title)!;

describe('tutorial steps', () => {
  it('gives every task a way to finish, and every step something to read', () => {
    for (const s of STEPS) {
      expect(s.title.length).toBeGreaterThan(0);
      expect(s.body(1).length).toBeGreaterThan(40);
      expect(Boolean(s.task)).toBe(Boolean(s.done));
    }
    expect(STEPS.filter((s) => !s.task).length).toBeGreaterThan(0);
  });

  it('finishes each task only when the player has done it', () => {
    const home = { ...start, systems: 1 };
    expect(step('Your first system').done!(start, start)).toBe(false);
    expect(step('Your first system').done!(home, start)).toBe(true);

    expect(step('Build up your worlds').done!(home, home)).toBe(false);
    expect(step('Build up your worlds').done!({ ...home, works: 2 }, home)).toBe(true);

    expect(step('Pick a destination').done!(home, home)).toBe(false);
    expect(step('Pick a destination').done!({ ...home, lookingElsewhere: true }, home)).toBe(true);

    expect(step('Send your ships').done!(home, home)).toBe(false);
    expect(step('Send your ships').done!({ ...home, moving: true }, home)).toBe(true);

    const under = { ...home, moving: true };
    expect(step('Take it').done!(under, under)).toBe(false);
    expect(step('Take it').done!({ ...home, systems: 2 }, under)).toBe(true);

    const two = { ...home, systems: 2 };
    expect(step('Build a second ship').done!(two, two)).toBe(false);
    expect(step('Build a second ship').done!({ ...two, ships: 2 }, two)).toBe(true);

    expect(step('Defend what you hold').done!(two, two)).toBe(false);
    expect(step('Defend what you hold').done!({ ...two, defences: 1 }, two)).toBe(true);

    expect(step('Standing orders').done!(two, two)).toBe(false);
    expect(step('Standing orders').done!({ ...two, standing: 1 }, two)).toBe(true);
  });

  it('covers everything the game has', () => {
    const titles = STEPS.map((s) => s.title);
    // Taking a system is explained as it now works: by destroying its wardens and then its raiders, for which it takes two ships.
    expect(step('Take it').body(1)).toContain('Destroying every warden is only half of it');
    expect(titles.indexOf('Build a second ship')).toBeLessThan(titles.indexOf('Send your ships'));
    // Or by making friends of the people there.
    expect(step('Win them over').body(1)).toContain('their wardens fight beside you');
    expect(step('Fights and blockades').body(1)).toContain('Lost ships are not replaced');
    for (const title of ['Supply lines', 'Sieges and your watch', 'Allies, and breaking with them', 'Relics', 'The Tide', 'The chronicle']) expect(titles).toContain(title);
    // Betrayal is explained as it now works: from one system, spreading.
    expect(step('Allies, and breaking with them').body(1)).toContain('spreads from there at ship speed');
  });

  it('does not make a player who already has things do them again to pass', () => {
    // Someone reopening the tutorial with an empire still has to act for the action steps.
    const veteran: Progress = { systems: 9, ships: 4, works: 5, defences: 3, standing: 2, moving: false, lookingElsewhere: false };
    expect(step('Your first system').done!(veteran, veteran)).toBe(true);
    expect(step('Take it').done!(veteran, veteran)).toBe(true);
    expect(step('Build a second ship').done!(veteran, veteran)).toBe(false);
    expect(step('Defend what you hold').done!(veteran, veteran)).toBe(false);
    expect(step('Standing orders').done!(veteran, veteran)).toBe(false);
  });

  it('words durations for the pace of the game', () => {
    expect(step('Supply lines').body(1)).toContain('20 seconds');
    expect(step('Supply lines').body(600)).toContain('3.3 hours');
  });
});

describe('formatting', () => {
  it('counts down in minutes, and in hours when there are any', () => {
    expect(formatCountdown(7_400)).toBe('0:08');
    expect(formatCountdown(125_000)).toBe('2:05');
    expect(formatCountdown(3_725_000)).toBe('1:02:05');
  });

  it('picks units that suit the size', () => {
    expect(formatSpan(8000)).toBe('8 seconds');
    expect(formatSpan(4_800_000)).toBe('80 minutes');
    expect(formatSpan(2 * 86_400_000)).toBe('2 days');
    expect(formatRate(4.5)).toBe('+270/min');
    expect(formatRate(4 / 600)).toBe('+24/h');
    expect(formatRate(0.05)).toBe('+3/min');
    expect(formatRate(0.0625)).toBe('+3.8/min');
    expect(formatRate(0)).toBe('+0/min');
  });
});
