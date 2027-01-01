import { describe, expect, it } from 'vitest';
import { LOG_OPENINGS, LOG_SHARE, fleetLog, generateGalaxy, hasLog, logText, logWriter, nameInStatic, outskirtsOf } from '../src/index.ts';

const map = generateGalaxy(7, 800);
const derelicts = map.systems.flatMap(({ id }) => outskirtsOf(map.seed, id).sites.filter(({ kind }) => kind === 'derelict').map((site) => ({ system: id, site: site.id })));

describe('logs in derelicts', () => {
  it('are in about one derelict in four, always the same ones', () => {
    const logs = derelicts.filter(({ system, site }) => hasLog(map.seed, system, site));
    expect(derelicts.length).toBeGreaterThan(500);
    expect(logs.length / derelicts.length).toBeGreaterThan(0.75 / LOG_SHARE);
    expect(logs.length / derelicts.length).toBeLessThan(1.25 / LOG_SHARE);
    expect(derelicts.filter(({ system, site }) => hasLog(map.seed, system, site))).toEqual(logs);
  });

  it('are in one ship of a dead fleet, not always the same one', () => {
    const found = new Set(Array.from({ length: 60 }, (_, i) => fleetLog(map.seed, `x_${i}`, 6)));
    expect([...found].sort()).toEqual([0, 1, 2, 3, 4, 5]);
  });

  it('do not open the same way twice until there is no other way', () => {
    const told: string[] = [];
    for (const { system, site } of derelicts.slice(0, LOG_OPENINGS.length)) told.push(logText(map.seed, system, site, 'home', 'Cakri', told));
    expect(new Set(told.map((text) => LOG_OPENINGS.findIndex((opening) => text.startsWith(opening)))).size).toBe(LOG_OPENINGS.length);
    expect(logText(map.seed, 'Cakri', 0, 'home', 'Cakri', told)).toMatch(/Cakri/);
  });

  it('are short enough to be read in passing', () => {
    for (const { system, site } of derelicts.slice(0, 200)) for (const subject of ['cache', 'hideout', 'rich', 'den', 'drydock', 'relic', 'lamps', 'home'] as const) expect(logText(map.seed, system, site, subject, 'Ceitrol III b, at Ceitrol III').length).toBeLessThan(240);
  });
});

describe('names in the static', () => {
  const [{ id }, other] = map.systems as [(typeof map.systems)[number], (typeof map.systems)[number]];
  it('are read in the same order to everyone, and are others elsewhere', () => {
    const read = (system: string) => Array.from({ length: 12 }, (_, n) => nameInStatic(map.seed, system, n));
    expect(read(id)).toEqual(read(id));
    expect(read(id)).not.toEqual(read(other.id));
    expect(new Set(read(id)).size).toBeGreaterThan(9);
  });

  it('come to those who left a log near by, every so often', () => {
    const writer = logWriter(map.seed, id, 0);
    const read = Array.from({ length: 12 }, (_, n) => nameInStatic(map.seed, id, n, [writer]));
    expect(read.filter((name) => name === writer).length).toBeGreaterThanOrEqual(3);
    expect(read[0]).not.toBe(writer);
  });
});
