import { describe, expect, it } from 'vitest';
import { DEFAULT_LIVERY, TIDE_TRIM, TRIM_PAINTS, isLivery, liveryBar, parseClientMessage, readLivery } from '../src/index.ts';

const red = { hull: 'oxide', trim: 'white', mark: 'stripe', fins: 'twin' };

describe('liveries', () => {
  it('reads one from anywhere, with the yard’s own for whatever is missing or unknown', () => {
    expect(readLivery(red)).toEqual(red);
    expect(readLivery({ ...red, hull: 'invisible', extra: 1 })).toEqual({ ...red, hull: DEFAULT_LIVERY.hull });
    for (const nothing of [null, undefined, 'oxide', 7, []]) expect(readLivery(nothing)).toEqual(DEFAULT_LIVERY);
  });

  it('takes only whole ones from players', () => {
    const say = (livery: unknown) => parseClientMessage(JSON.stringify({ type: 'paint', livery }));
    expect(say(red)).toEqual({ type: 'paint', livery: red });
    expect(say({ ...red, note: 'x'.repeat(200) })).toEqual({ type: 'paint', livery: red });
    for (const bad of [undefined, null, 'oxide', { hull: 'oxide' }, { ...red, fins: 'constructor' }, { ...red, trim: 3 }]) expect(say(bad)).toBeNull();
    expect(isLivery(DEFAULT_LIVERY)).toBe(true);
  });

  it('keeps earned trims for those with renown', () => {
    const earned = TRIM_PAINTS.filter((paint) => paint.earned);
    expect(earned.length).toBeGreaterThan(0);
    for (const { id } of earned) {
      expect(liveryBar({ ...red, trim: id }, { renown: 0 })).not.toBeNull();
      expect(liveryBar({ ...red, trim: id }, { renown: 2 }) === null).toBe(id === TIDE_TRIM);
    }
    expect(liveryBar(red, { renown: 0 })).toBeNull();
  });
});
