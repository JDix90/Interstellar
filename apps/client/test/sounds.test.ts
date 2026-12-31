import { describe, expect, it } from 'vitest';
import { BED_RATE, Gate, LAYERS, LOOPS, SOUND_NAMES, SOUND_RATE, SWAY, heardFrom, makeSound, rateOf } from '../src/sounds.ts';

const peakOf = (samples: Float32Array) => samples.reduce((most, x) => Math.max(most, Math.abs(x)), 0);
/** The pitch of a stretch of a clean tone, from how often it crosses the middle going up. */
const pitchOf = (samples: Float32Array, from: number, to: number) => {
  let n = 0;
  for (let i = Math.round(from * SOUND_RATE) + 1; i < to * SOUND_RATE; i++) n += Number(samples[i - 1]! < 0 && samples[i]! >= 0);
  return n / (to - from);
};

describe('sounds', () => {
  it.each(SOUND_NAMES)('makes %s within what a speaker can take, with no clicks at its ends', (name) => {
    const samples = makeSound(name);
    expect(samples.every(Number.isFinite)).toBe(true);
    const peak = peakOf(samples);
    expect(peak).toBeGreaterThan(0.25);
    expect(peak).toBeLessThanOrEqual(0.901);
    expect(Math.abs(samples.reduce((sum, x) => sum + x, 0) / samples.length)).toBeLessThan(0.03);
    // It is the same every time.
    expect(makeSound(name)).toEqual(samples);
    if (LOOPS.has(name)) return;
    // Only the horn is long, and what calls from far off.
    expect(samples.length / SOUND_RATE).toBeLessThan({ horn: 7.2, far: 5.8, toll: 4.7 }[name as string] ?? 2.4);
    expect(Math.abs(samples[0]!)).toBeLessThan(peak * 0.2);
    expect(Math.abs(samples.at(-1)!)).toBeLessThan(0.001);
  });

  it.each([...LOOPS])('has %s go round without a jump', (name) => {
    const samples = makeSound(name);
    const steps = samples.slice(1).map((x, i) => Math.abs(x - samples[i]!)).sort();
    expect(Math.abs(samples[0]! - samples.at(-1)!)).toBeLessThanOrEqual(steps[Math.floor(steps.length * 0.99)]! * 1.5);
  });

  it('has a heavy shot fall and swell for just as long as it takes to land', () => {
    const samples = makeSound('incoming');
    expect(samples.length / SOUND_RATE).toBeCloseTo(2, 3);
    expect(peakOf(samples.slice(0, SOUND_RATE / 4))).toBeLessThan(peakOf(samples.slice(-SOUND_RATE / 4)) * 0.3);
  });

  it('has the clicking of a few come apart from one another, and that of many run together', () => {
    // The share of hundredths of a second with anything in them.
    const busy = (samples: Float32Array) => {
      const slot = SOUND_RATE / 100;
      const slots = Array.from({ length: Math.floor(samples.length / slot) }, (_, i) => peakOf(samples.slice(i * slot, (i + 1) * slot)));
      return slots.filter((peak) => peak > 0.01).length / slots.length;
    };
    expect(busy(makeSound('ticks'))).toBeLessThan(0.35);
    expect(busy(makeSound('hail'))).toBeGreaterThan(0.75);
  });

  it('has a background that is low, steady and long enough not to be noticed coming round', () => {
    for (const layer of LAYERS) {
      expect(rateOf(layer)).toBe(BED_RATE);
      const samples = makeSound(layer);
      expect(samples.length / BED_RATE).toBe(8);
      // No second of it is much louder than any other.
      const loud = Array.from({ length: 8 }, (_, i) => Math.hypot(...samples.slice(i * BED_RATE, (i + 1) * BED_RATE)));
      expect(Math.max(...loud) / Math.min(...loud)).toBeLessThan(layer === 'air' ? 14 : 3);
    }
    // What is made after it is made as finely as ever.
    expect(makeSound('hit').length / SOUND_RATE).toBeCloseTo(0.13, 2);
  });

  it('has no two layers of it come round together', () => {
    const all = LAYERS.map((layer) => SWAY[layer]);
    expect(new Set(all.map(({ rate }) => rate)).size).toBe(all.length);
    expect(new Set(all.map(({ every }) => every)).size).toBe(all.length);
    // But so little that a chord is still in tune: within a tenth of a semitone, but for the wind, which has no pitch.
    for (const layer of LAYERS) if (layer !== 'air') expect(Math.abs(12 * Math.log2(SWAY[layer].rate))).toBeLessThan(0.1);
  });

  it('says longer names for longer', () => {
    const lengths = (['said2', 'said3', 'said4', 'said5'] as const).map((name) => makeSound(name).length);
    expect(lengths).toEqual([...lengths].sort((a, b) => a - b));
    expect(new Set(lengths).size).toBe(4);
  });

  it('has a target chirp that rises', () => {
    const samples = makeSound('target');
    expect(pitchOf(samples, 0.05, 0.09)).toBeGreaterThan(pitchOf(samples, 0, 0.03));
  });
});

describe('hearing', () => {
  it('puts things to the side they are on, fainter off the screen and from far out', () => {
    expect(heardFrom(-0.8, 0, false, 60).pan).toBeLessThan(-0.4);
    expect(heardFrom(0.8, 0, false, 60).pan).toBeGreaterThan(0.4);
    const here = heardFrom(0, 0, false, 60).gain;
    expect(here).toBe(1);
    expect(heardFrom(2.5, 0, false, 60).gain).toBeLessThan(here * 0.3);
    expect(heardFrom(0, 0, false, 300).gain).toBeLessThan(here * 0.5);
    expect(heardFrom(0, 0, true, 60).gain).toBeLessThan(0.2);
    expect(heardFrom(0, 0, false, 5000).gain).toBeGreaterThan(0.05);
  });

  it('keeps a big battle from being a roar, but lets through what matters', () => {
    const gate = new Gate();
    let bolts = 0;
    for (let now = 0; now < 1000; now += 5) bolts += Number(gate.pass('bolt', now, 170));
    expect(bolts).toBeGreaterThan(15);
    expect(bolts).toBeLessThan(30);
    // With six going, a seventh waits.
    const full = new Gate();
    for (let i = 0; i < 6; i++) expect(full.pass('beam', i * 50, 5000)).toBe(true);
    expect(full.pass('beam', 400, 5000)).toBe(false);
    expect(full.pass('beam', 400, 5000, true)).toBe(true);
    expect(full.pass('beam', 410, 5000, true)).toBe(false);
    expect(full.pass('beam', 9000, 5000)).toBe(true);
  });
});
