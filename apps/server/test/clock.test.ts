import { describe, expect, it } from 'vitest';
import { GameClock } from '../src/clock.ts';

const HOUR = 3_600_000;

describe('the clock of the game', () => {
  const started = (from: number | null = null) => {
    const wall = { now: 1_000 * HOUR };
    return { wall, clock: new GameClock(from, () => wall.now) };
  };

  it('goes on from where the game had got to, and then keeps time', () => {
    const { wall, clock } = started(990 * HOUR);
    expect(clock.now()).toBe(990 * HOUR);
    wall.now += 5000;
    expect(clock.now()).toBe(990 * HOUR + 5000);
    // By the clock on the wall that was just now.
    expect(clock.onWall(clock.now())).toBe(wall.now);
    expect(started().clock.now()).toBe(1_000 * HOUR);
  });

  it('stands still while it is paused, and says so once', () => {
    const { wall, clock } = started();
    const told: boolean[] = [];
    clock.onPause = (paused) => told.push(paused);
    clock.pause(true);
    clock.pause(true);
    const at = clock.now();
    for (let i = 0; i < 5; i++) {
      wall.now += i % 2 === 0 ? 100 : HOUR;
      expect(clock.now()).toBe(at);
    }
    expect(clock.takeHeld()).toBe(0);
    clock.pause(false);
    expect(clock.now()).toBe(at);
    wall.now += 70;
    expect(clock.now()).toBe(at + 70);
    expect([clock.takeHeld(), clock.takeHeld()]).toEqual([2 * HOUR + 300, 0]);
    expect(told).toEqual([true, false]);
  });

  it('takes no notice of the time its computer was asleep, or of the clock on the wall being put back', () => {
    const { wall, clock } = started();
    const at = clock.now();
    wall.now += 9 * HOUR;
    expect(clock.now()).toBe(at);
    expect(clock.takeHeld()).toBe(9 * HOUR);
    wall.now -= HOUR;
    expect(clock.now()).toBe(at);
    wall.now += 250;
    expect(clock.now()).toBe(at + 250);
  });
});
