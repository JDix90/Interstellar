import { describe, expect, it } from 'vitest';
import { FIRST_SYSTEMS, RUSH_MS, entranceFor, readEntered, rushAt, withEntered, type Entered, type Place } from '../src/entrance.ts';

const none: Entered = { systems: [], relics: [], signals: [] };
const system = (id: string, relic: string | null = null): Place => ({ system: id, signal: null, relic });

describe('the rush of stars on the way in', () => {
  it('is for the first few systems, once each, and then no more', () => {
    let been = none;
    for (let i = 0; i < FIRST_SYSTEMS; i++) {
      expect(entranceFor(been, system(`s${i}`))).toBe('system');
      been = withEntered(been, system(`s${i}`));
      expect(entranceFor(been, system(`s${i}`))).toBeNull();
    }
    expect(entranceFor(been, system('another'))).toBeNull();
    expect(withEntered(been, system('another')).systems).toHaveLength(FIRST_SYSTEMS);
  });

  it('is for each relic the first time, wherever it is by then', () => {
    let been: Entered = { ...none, systems: ['a', 'b', 'c'] };
    expect(entranceFor(been, system('d', 'compass'))).toBe('relic');
    been = withEntered(been, system('d', 'compass'));
    expect(entranceFor(been, system('d', 'compass'))).toBeNull();
    expect(entranceFor(been, system('e', 'compass'))).toBeNull();
    expect(entranceFor(been, system('d', 'anchor'))).toBe('relic');
  });

  it('is for each signal, shorter, and does not remember them for ever', () => {
    let been = none;
    for (let i = 0; i < 60; i++) {
      const signal = { system: `x_${i}`, signal: `x_${i}`, relic: null };
      expect(entranceFor(been, signal)).toBe('signal');
      been = withEntered(been, signal);
      expect(entranceFor(been, signal)).toBeNull();
    }
    expect(been.signals.length).toBeLessThan(40);
    expect(been.systems).toEqual([]);
    expect(RUSH_MS.signal).toBeLessThan(RUSH_MS.system * 0.7);
  });

  it('starts over if what was kept makes no sense', () => {
    for (const text of [null, '', 'nonsense', '7', '[]', '{"systems":3}']) expect(readEntered(text)).toEqual(none);
    const been: Entered = { systems: ['a'], relics: ['crown'], signals: ['x_1'] };
    expect(readEntered(JSON.stringify(been))).toEqual(been);
  });

  it('gets going, and has stopped by the time there is something to see', () => {
    expect(rushAt(0)).toBe(0);
    expect(rushAt(0.5)).toBe(1);
    expect(rushAt(1)).toBe(0);
    expect(rushAt(0.95)).toBeLessThan(0.1);
  });
});
