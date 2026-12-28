import { describe, expect, it } from 'vitest';
import {
  CHAPTERS, CHAPTER_LENGTH, FRAGMENTS, buildRouteGraph, chapterOf, generateGalaxy, heartSite, heaviest, meantFor, nextSeed, noWeights, parseClientMessage, relicSites, shareFor,
  sourceOfFragment, storyOf, travelHoursFrom, validateGalaxy, weigh, weightOf, TRIM_PAINTS, ENDING_INFO, STORY_TRIM, TIDE_TRIM, liveryBar, DEFAULT_LIVERY,
} from '../src/index.ts';

const galaxy = generateGalaxy(7, 200);

describe('the story', () => {
  it('has six chapters of four fragments, with nothing left to fill in, and speaks of places on the map', () => {
    for (const after of [null, 'break', 'harness', 'leave'] as const) {
      const story = storyOf(galaxy, after);
      expect(story).toHaveLength(FRAGMENTS);
      expect(FRAGMENTS).toBe(24);
      for (const { id, chapter, title, text, source } of story) {
        expect(chapter).toBe(chapterOf(id));
        expect(`${title} ${text}`).not.toMatch(/[{}]|undefined/);
        expect(text.length).toBeLessThan(200);
        expect(source).toBe(sourceOfFragment(id));
      }
      expect(new Set(story.map(({ title }) => title)).size).toBe(FRAGMENTS);
      expect(galaxy.systems.some(({ name }) => story[0]!.text.includes(name))).toBe(true);
    }
    expect(CHAPTERS.length * CHAPTER_LENGTH).toBe(FRAGMENTS);
  });

  it('remembers how the last season ended', () => {
    const texts = [null, 'break', 'harness', 'leave'] as const;
    expect(new Set(texts.map((after) => storyOf(galaxy, after).map(({ text }) => text).join())).size).toBe(4);
  });

  it('can be found whole by one pilot alone, and about half of it by each of many', () => {
    expect([1, 2, 3, 4, 40].map(shareFor)).toEqual([1, 0.75, 0.6, 0.5, 0.5]);
    const count = (pilots: number) => {
      const each = Array.from({ length: 200 }, (_, p) => Array.from({ length: FRAGMENTS }, (_, id) => meantFor(9, 1, `p_${p}`, id, pilots)).filter(Boolean).length);
      return each.reduce((sum, n) => sum + n, 0) / each.length;
    };
    expect(count(1)).toBe(24);
    expect(count(2)).toBeCloseTo(18, -0.3);
    expect(count(8)).toBeCloseTo(12, -0.3);
  });
});

describe('the choice', () => {
  it('counts a new pilot for little, and nobody for more than ten times as much', () => {
    expect([0, 9, 10, 45, 90, 5000].map(weightOf)).toEqual([1, 1, 2, 5, 10, 10]);
  });

  it('goes to the ending with the most behind it, counting who has held the Heart', () => {
    const renown: Record<string, number> = { a: 50, b: 20, c: 0 };
    const heart = { backed: { a: 'break', b: 'leave', c: 'leave', gone: 'harness' } as const, held: { ...noWeights(), leave: 1 } };
    const weights = weigh(heart, (id) => renown[id] ?? null);
    expect(weights).toEqual({ break: 6, harness: 0, leave: 5 });
    expect(heaviest(weights, heart.held)).toBe('break');
    expect(heaviest({ break: 5, harness: 5, leave: 5 }, { break: 0, harness: 3, leave: 1 })).toBe('harness');
    expect(heaviest(noWeights(), noWeights())).toBe('leave');
  });

  it('is made far from everyone, and as near as can be to being fair', () => {
    const graph = buildRouteGraph(galaxy);
    const homes = [graph.ids[0]!, graph.ids[50]!];
    const site = heartSite(graph, homes, new Set(homes), 7);
    expect(homes).not.toContain(site);
    const hours = homes.map((home) => travelHoursFrom(graph, home)!);
    const nearest = (id: string) => Math.min(...hours.map((list) => list[graph.index.get(id)!]!));
    expect(graph.ids.filter((id) => nearest(id) > nearest(site)).length).toBeLessThan(graph.ids.length / 3);
    expect(graph.index.has(heartSite(graph, [], new Set(), 7))).toBe(true);
    expect(graph.index.has(heartSite(graph, homes, new Set(graph.ids), 7))).toBe(true);
  });
});

describe('the next galaxy', () => {
  it('is a sound one, whatever came before it', () => {
    let seed = 20261223;
    const seeds = new Set([seed]);
    for (let n = 1; n <= 12; n++) {
      seed = nextSeed(seed, n);
      expect(Number.isSafeInteger(seed) && seed > 0).toBe(true);
      const next = validateGalaxy(JSON.parse(JSON.stringify(generateGalaxy(seed))));
      expect(next.systems).toHaveLength(800);
      const tiers = new Map(next.systems.map(({ id, tier }) => [id, tier]));
      expect(relicSites(buildRouteGraph(next), (id) => tiers.get(id) ?? 4, seed).length).toBe(relicSites(buildRouteGraph(generateGalaxy(42)), (id) => tiers.get(id) ?? 4, 42).length);
      seeds.add(seed);
    }
    expect(seeds.size).toBe(13);
  });

  it('is one where trims that were earned stay earned', () => {
    for (const trim of [STORY_TRIM, TIDE_TRIM, ...Object.values(ENDING_INFO).map((info) => info.trim)]) {
      expect(TRIM_PAINTS.find(({ id }) => id === trim)?.earned).toBeTruthy();
      expect(liveryBar({ ...DEFAULT_LIVERY, trim }, { renown: 0 })).not.toBeNull();
      expect(liveryBar({ ...DEFAULT_LIVERY, trim }, { renown: 0, trims: [trim] })).toBeNull();
    }
    expect(liveryBar({ ...DEFAULT_LIVERY, trim: STORY_TRIM }, { renown: 50 })).not.toBeNull();
  });
});

describe('what pilots can say about it', () => {
  const read = (message: unknown) => parseClientMessage(JSON.stringify(message));
  it('is read, and nothing else is', () => {
    for (const message of [{ type: 'share', fragment: 3, with: 'p_1' }, { type: 'publish', fragment: 23 }, { type: 'back', ending: 'leave' }, { type: 'onward' }, { type: 'call', at: 's1' }, { type: 'past', season: 1 }]) expect(read(message)).toEqual(message);
    for (const message of [{ type: 'share', fragment: 3 }, { type: 'publish', fragment: 24 }, { type: 'publish', fragment: 1.5 }, { type: 'back', ending: 'eat' }, { type: 'call' }, { type: 'past', season: 0 }]) expect(read(message)).toBeNull();
  });
});
