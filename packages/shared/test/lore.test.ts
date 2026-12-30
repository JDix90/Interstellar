import { describe, expect, it } from 'vitest';
import {
  BELT_HALF, ECHO, HAVEN_RADIUS, LORE_PARTS, MAKERS, NAMES, RELICS, RELIC_RADIUS, STUDY_REACH, WORLD_SIZE, WRITTEN, beltOf, generateGalaxy, isAwake, keeperText, knowsAll, knowsRest, loreOf, markPost,
  outskirtsOf, parseClientMessage, readableAt, relicPost, relicSites, buildRouteGraph, storyOf, systemDetail, worldPost,
} from '../src/index.ts';

const galaxy = generateGalaxy(7, 200);
const { seed } = galaxy;

describe('the stories of the relics', () => {
  it('have five parts each, all different, with nothing left to fill in', () => {
    const all = RELICS.flatMap(({ power }) => loreOf(seed, power));
    expect(all).toHaveLength(RELICS.length * LORE_PARTS);
    expect(new Set(all.map(({ text }) => text)).size).toBe(all.length);
    for (const { title, text } of all) {
      expect(`${title} ${text}`).not.toMatch(/[{}]|undefined/);
      // Short enough to be read over the view.
      expect(text.length).toBeLessThan(330);
    }
  });

  it('name the same makers as the story of the Tide does, and never say outright what it is', () => {
    const makers = MAKERS.find((name) => storyOf(galaxy, null).some(({ text }) => text.includes(name)))!;
    for (const { power } of RELICS) {
      const parts = loreOf(seed, power);
      expect(parts[NAMES]!.text).toContain(makers);
      for (const { text } of parts) expect(text).not.toMatch(/\bTide\b|harbour|Breaker|the Heart/i);
    }
  });
});

describe('where a relic stands', () => {
  it('is the same place every time, out in the open, clear of worlds, rocks and what lies in the outskirts', () => {
    let rocks = 0;
    for (const system of galaxy.systems) {
      const post = relicPost(seed, system);
      expect(relicPost(seed, system)).toEqual(post);
      const out = Math.hypot(post.x, post.y);
      expect(out - RELIC_RADIUS).toBeGreaterThan(HAVEN_RADIUS);
      const detail = systemDetail(seed, system);
      detail.bodies.forEach((body, i) => {
        const at = worldPost(detail, i);
        expect(Math.hypot(at.x - post.x, at.y - post.y) - body.radius * WORLD_SIZE).toBeGreaterThan(RELIC_RADIUS);
      });
      for (const site of outskirtsOf(seed, system.id).sites) expect(Math.hypot(site.x - post.x, site.y - post.y)).toBeGreaterThan(RELIC_RADIUS + STUDY_REACH);
      const belt = beltOf(detail);
      if (belt && Math.abs(Math.hypot(post.x - belt.x, post.y - belt.y) - belt.radius) < BELT_HALF) rocks++;
    }
    expect(rocks).toBeLessThan(galaxy.systems.length * 0.05);
  });

  it('has its marks far enough apart that one place never does for two', () => {
    const graph = buildRouteGraph(galaxy);
    const [site] = relicSites(graph, () => 2, seed);
    const post = relicPost(seed, galaxy.systems.find(({ id }) => id === site)!);
    for (const { power } of RELICS) {
      const marks = WRITTEN.map((part) => markPost(power, post, part)!);
      expect(markPost(power, post, 0)).toBeNull();
      expect(markPost(power, post, ECHO)).toBeNull();
      marks.forEach((mark, i) => {
        expect(Math.hypot(mark.x - post.x, mark.y - post.y)).toBeLessThan(RELIC_RADIUS * 1.75);
        for (const other of marks.slice(i + 1)) expect(Math.hypot(mark.x - other.x, mark.y - other.y)).toBeGreaterThan(STUDY_REACH * 1.2);
      });
    }
  });

  it('keeps the names in the middle of it for whoever knows the rest', () => {
    const post = relicPost(seed, galaxy.systems[0]!);
    const middle = markPost('crown', post, NAMES)!;
    expect(readableAt('crown', post, [0, 1, 2], middle)).toBeNull();
    expect(readableAt('crown', post, [0, 1, 2, ECHO], middle)).toBe(NAMES);
    expect(readableAt('crown', post, [0, 1, 2, ECHO, NAMES], middle)).toBeNull();
    const first = markPost('crown', post, 1)!;
    expect(readableAt('crown', post, [], first)).toBe(1);
    expect(readableAt('crown', post, [1], first)).toBeNull();
    expect(readableAt('crown', post, [], { x: first.x + STUDY_REACH + 1, y: first.y + STUDY_REACH + 1 })).not.toBe(1);
    expect([knowsRest([0, 1, 2]), knowsRest([0, 1, 2, 3]), knowsAll([0, 1, 2, 3]), knowsAll([0, 1, 2, 3, 4])]).toEqual([false, true, false, true]);
  });
});

describe('those who have had one', () => {
  it('are told with how long they had it, and how they lost it', () => {
    const HOUR = 3_600_000;
    expect(keeperText({ name: 'Ada', since: 0, until: 3 * 24 * HOUR, end: 'Bob took it' }, 9 * 24 * HOUR)).toBe('Ada had it for 3 days, until Bob took it.');
    expect(keeperText({ name: 'Bob', since: 0, until: null, end: null }, 5 * HOUR)).toBe('Bob has had it for 5 hours.');
    expect(keeperText({ name: 'Cy', since: 0, until: 20_000, end: null }, HOUR)).toBe('Cy had it for a moment, until they lost it.');
  });
});

describe('waking one', () => {
  it('lasts until its time is up, or for as long as it takes', () => {
    expect(isAwake({ awake: null }, 5)).toBe(false);
    expect(isAwake({ awake: { by: 'a', until: 10 } }, 5)).toBe(true);
    expect(isAwake({ awake: { by: 'a', until: 10 } }, 10)).toBe(false);
    expect(isAwake({ awake: { by: 'a', until: null, at: 'x' } }, 1e15)).toBe(true);
  });

  it('is asked for by its name, and for the Anchor with a system', () => {
    const read = (message: unknown) => parseClientMessage(JSON.stringify(message));
    expect(read({ type: 'wake', relic: 'anvil' })).toEqual({ type: 'wake', relic: 'anvil' });
    expect(read({ type: 'wake', relic: 'anchor', at: 'tamn' })).toEqual({ type: 'wake', relic: 'anchor', at: 'tamn' });
    for (const bad of [{ relic: 'spoon' }, { relic: 'anchor', at: 7 }, {}]) expect(read({ type: 'wake', ...bad })).toBeNull();
  });
});
