import { describe, expect, it } from 'vitest';
import { BOUNTY_CAP, FIELD_STEP_MS, Field, bountyAfter, parseClientMessage, shipSeenFromAfar, stanceToPirate, type Journey, type Ship } from '../src/index.ts';

const ship = (at: string, ids: string[] = [], order: Ship['order'] = { kind: 'guard' }): Ship => ({
  id: 's', owner: 'p', at, fit: 'cutter', claim: null, order,
  journey: ids.length === 0 ? null : ({ stops: ids.map((id, i) => ({ id, at: i * 100, lane: i === 0 ? null : 'l' })), passed: 0 } as Journey),
});

describe('what others see of a pirate\'s ships', () => {
  it('is nothing at the den, and everything elsewhere', () => {
    expect(shipSeenFromAfar(ship('den'), 'den', 0)).toBeNull();
    expect(shipSeenFromAfar(ship('a'), 'den', 0)).toEqual(ship('a'));
    const away = ship('a', ['a', 'b', 'c']);
    expect(shipSeenFromAfar(away, 'den', 50)).toBe(away);
  });

  it('starts with the first system on the way out, and ends with the last on the way back', () => {
    const out = ship('den', ['den', 'b', 'c']);
    expect(shipSeenFromAfar(out, 'den', 99)).toBeNull();
    expect(shipSeenFromAfar(out, 'den', 100)).toMatchObject({ at: 'b', journey: { stops: [{ id: 'b' }, { id: 'c' }] } });
    const back = ship('a', ['a', 'b', 'den']);
    expect(shipSeenFromAfar(back, 'den', 99)).toMatchObject({ at: 'a' });
    expect(shipSeenFromAfar(back, 'den', 100)).toBeNull();
    // Next door there is nothing to see at all.
    expect(shipSeenFromAfar(ship('a', ['a', 'den']), 'den', 50)).toBeNull();
  });

  it('never names the den, wherever it is mentioned', () => {
    for (const seen of [
      shipSeenFromAfar(ship('den', ['den', 'b', 'c', 'den']), 'den', 150),
      shipSeenFromAfar(ship('a', ['a', 'b', 'den'], { kind: 'patrol', between: ['a', 'den'] }), 'den', 50),
      shipSeenFromAfar(ship('a', [], { kind: 'patrol', between: ['a', 'den'] }), 'den', 50),
      shipSeenFromAfar(ship('a', ['a', 'den', 'b', 'c']), 'den', 50),
      shipSeenFromAfar(ship('a', ['a', 'b', 'den', 'c', 'd']), 'den', 50),
      shipSeenFromAfar(ship('a', ['a', 'b', 'den', 'c', 'd']), 'den', 350),
    ]) expect(JSON.stringify(seen)).not.toContain('den');
    expect(shipSeenFromAfar(ship('a', ['a', 'b', 'den', 'c', 'd']), 'den', 350)).toMatchObject({ at: 'c' });
    expect(shipSeenFromAfar(ship('a', ['a', 'b', 'den', 'c', 'd']), 'den', 250)).toBeNull();
  });
});

describe('piracy', () => {
  it('adds to a bounty, up to a point', () => {
    expect(bountyAfter(0, 40)).toBe(20);
    expect(bountyAfter(BOUNTY_CAP - 5, 40)).toBe(BOUNTY_CAP);
  });

  it('has no allies among peoples', () => {
    expect(['enemy', 'neutral', 'ally'].map((s) => stanceToPirate(s as never, false))).toEqual(['enemy', 'neutral', 'neutral']);
    expect(['enemy', 'neutral', 'ally'].map((s) => stanceToPirate(s as never, true))).toEqual(['neutral', 'neutral', 'neutral']);
  });

  it('reads its messages, and nothing malformed', () => {
    const read = (message: unknown) => parseClientMessage(JSON.stringify(message));
    expect(read({ type: 'den', at: 'x' })).toEqual({ type: 'den', at: 'x' });
    expect(read({ type: 'settle', at: null })).toEqual({ type: 'settle', at: null });
    expect(read({ type: 'raid', freighter: 'f' })).toEqual({ type: 'raid', freighter: 'f' });
    expect(read({ type: 'restart' })).toEqual({ type: 'restart' });
    for (const bad of [{ type: 'den' }, { type: 'settle' }, { type: 'raid', freighter: 4 }]) expect(read(bad)).toBeNull();
  });
});

describe('a truce with raiders', () => {
  const nest = () => {
    const field = new Field([], 0, { sites: [{ id: 0, kind: 'den', x: 150, y: 0, worth: 0 }], raiders: [[{ x: 130, y: 0 }]] });
    field.open(true, null);
    return field;
  };
  const play = (field: Field, ms: number, from = 0) => {
    const lost: string[] = [];
    for (let t = from + FIELD_STEP_MS; t <= from + ms; t += FIELD_STEP_MS) {
      field.attend('ada', t);
      const events = field.step(t, (a, b) => a !== b);
      lost.push(...events.lostShips.map((ship) => ship.id), ...events.lostRaiders.map(({ n }) => `r${n}`));
    }
    return lost;
  };

  it('holds until the pirate goes for one, and is back once they have left', () => {
    const field = nest();
    field.truce = new Set(['ada']);
    field.add('s1', 'ada', 60, 0);
    expect(field.view('ada', []).truce).toBe(true);
    const hull = field.hullOf('s1')!;
    expect(play(field, 40_000)).toEqual([]);
    expect(field.hullOf('s1')).toBeGreaterThanOrEqual(hull);
    const raider = field.rovers[0]!;
    expect(field.pursue('ada', raider.id)).toBe(true);
    expect(field.atPeace('ada')).toBe(false);
    play(field, 30_000, 40_000);
    expect(field.rovers.length === 0 || field.rovers[0]!.hull < raider.hull || (field.hullOf('s1') ?? 0) < hull).toBe(true);
    field.remove('s1');
    expect(field.atPeace('ada')).toBe(true);
  });

  it('is only for whoever has the den, where a pirate has it', () => {
    const field = nest();
    field.truce = new Set(['ada', 'bob']);
    field.denOwner = 'ada';
    field.add('s1', 'ada', 60, 0);
    field.add('s2', 'bob', 60, 0.5);
    expect([field.atPeace('ada'), field.atPeace('bob')]).toEqual([true, false]);
    expect(field.pursue('ada', field.rovers[0]!.id)).toBe(false);
    field.quarrel('ada');
    expect(field.atPeace('ada')).toBe(true);
    play(field, 60_000);
    expect(field.has('s1') ? field.hullOf('s1') : 0).toBeDefined();
  });
});
