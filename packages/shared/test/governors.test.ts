import { describe, expect, it } from 'vitest';
import {
  CREEDS, DILEMMAS, DILEMMA_KINDS, GOVERNOR_STRENGTHS, LOYALTY, MOST_GOVERNORS, ROLES, SPARE,
  canSpare, candidatesAt, courtTurn, dilemmasAt, generateGalaxy, governorsFor, moodAfter, nextForRole, noStock, parseClientMessage, populationOf, rolesAt, roomAt, systemDetail, workKindsAt, workersOf, workersUsed, type Work,
} from '@galaxy/shared';

const galaxy = generateGalaxy(7, 200);
const done = (work: Partial<Work> & Pick<Work, 'body' | 'kind'>): Work => ({ level: 1, doneAt: null, hurt: false, mendsAt: null, ...work });

describe('governors', () => {
  it('come one for every three systems, up to five', () => {
    expect([0, 2, 3, 5, 6, 15, 40].map(governorsFor)).toEqual([0, 0, 1, 1, 2, 5, MOST_GOVERNORS]);
  });

  it('are offered three at a time, each with another strength, the same for everyone who asks', () => {
    const seen = new Set<string>();
    for (let turn = 0; turn < 60; turn++) {
      const offer = candidatesAt(7, 'p1', 'x', turn);
      expect(offer).toEqual(candidatesAt(7, 'p1', 'x', turn));
      expect(new Set(offer.map((c) => c.strength)).size).toBe(3);
      for (const c of offer) seen.add(c.strength).add(c.creed);
    }
    expect(seen.size).toBe(GOVERNOR_STRENGTHS.length + CREEDS.length);
    expect(courtTurn(600_000, 1)).toBe(1);
    expect(courtTurn(600_000, 60)).toBe(0);
  });

  it('bring only what could happen where they are', () => {
    expect(dilemmasAt([], false)).not.toContain('strike');
    expect(dilemmasAt([], false)).not.toContain('guns');
    expect(dilemmasAt([done({ body: 0, kind: 'mine' })], true)).toEqual(expect.arrayContaining(['strike', 'guns']));
    expect(dilemmasAt([done({ body: 0, kind: 'mine', hurt: true })], true)).not.toContain('strike');
    expect(dilemmasAt([done({ body: 0, kind: 'city' })], true)).toEqual(expect.arrayContaining(['fever', 'festival']));
  });

  it('never ask a question with one answer: each way pleases one creed and displeases another', () => {
    const pleased = new Set<string>();
    for (const kind of DILEMMA_KINDS) {
      const { choices } = DILEMMAS[kind];
      expect(choices[0].pleases).not.toBe(choices[1].pleases);
      for (const choice of choices) {
        expect(choice.pleases).not.toBe(choice.displeases);
        pleased.add(choice.pleases);
        expect(moodAfter(choice, choice.pleases)).toBe(LOYALTY.pleased);
        expect(moodAfter(choice, choice.displeases)).toBe(LOYALTY.displeased);
      }
    }
    expect(pleased.size).toBe(CREEDS.length);
  });
});

describe('roles', () => {
  it('are those that a system has a world for, and a watch post anywhere', () => {
    const all = new Set(galaxy.systems.flatMap((s) => rolesAt(galaxy.seed, s)));
    expect(all.size).toBe(ROLES.length);
    for (const s of galaxy.systems) expect(rolesAt(galaxy.seed, s)).toContain('watch');
  });

  it('build only what may be built, until there is nothing left to want', () => {
    let steps = 0;
    for (const s of galaxy.systems) {
      const population = populationOf(s);
      const detail = systemDetail(galaxy.seed, s);
      for (const role of rolesAt(galaxy.seed, s)) {
        const works: Work[] = [];
        for (let n = 0; ; n++) {
          const next = nextForRole(galaxy.seed, s, population, works, role, detail.bodies.map((_, i) => i));
          if (!next) break;
          expect(n).toBeLessThan(80);
          steps++;
          expect(workKindsAt(galaxy.seed, s, next.body)).toContain(next.kind);
          const was = works.find((work) => work.body === next.body && work.kind === next.kind);
          expect(next.level).toBe((was?.level ?? 0) + 1);
          if (was) was.level++;
          else {
            expect(works.filter((work) => work.body === next.body).length).toBeLessThan(roomAt(detail, next.body, works));
            works.push(done(next));
          }
          expect(workersUsed(works)).toBeLessThanOrEqual(workersOf(population, works));
        }
      }
    }
    expect(steps).toBeGreaterThan(500);
  });

  it('spend only what there is to spare', () => {
    const full = { ore: 100, fuel: 100, food: 100 };
    expect(canSpare({ credits: 50, ore: 40 }, SPARE.credits + 50, full)).toBe(true);
    expect(canSpare({ credits: 51, ore: 40 }, SPARE.credits + 50, full)).toBe(false);
    expect(canSpare({ credits: 50, ore: 41 }, SPARE.credits + 50, full)).toBe(false);
    // What is not asked for does not matter.
    expect(canSpare({ credits: 50 }, SPARE.credits + 50, noStock())).toBe(true);
  });
});

it('reads the messages about them', () => {
  const read = (message: object) => parseClientMessage(JSON.stringify(message));
  for (const good of [{ type: 'role', at: 'a', role: 'watch' }, { type: 'role', at: 'a', role: null }, { type: 'appoint', at: 'a', name: 'Ilse Varga' }, { type: 'post', governor: 'g', at: 'a' }, { type: 'answer', governor: 'g', choice: 1 }, { type: 'govern', governor: 'g', act: 'turn' }]) expect(read(good)).toEqual(good);
  for (const bad of [{ type: 'role', at: 'a', role: 'idle' }, { type: 'role', at: 'a' }, { type: 'appoint', at: 'a' }, { type: 'answer', governor: 'g', choice: 2 }, { type: 'govern', governor: 'g', act: 'hang' }]) expect(read(bad)).toBeNull();
});
