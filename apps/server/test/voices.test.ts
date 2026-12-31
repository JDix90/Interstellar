import { describe, expect, it } from 'vitest';
import { findOn, fleetLog, outskirtsOf, systemDetail, type Voice } from '@galaxy/shared';
import type { SavedOutskirts } from '../src/store.ts';
import type { World } from '../src/world.ts';
import { capital, galaxy, line } from './line.ts';
import { signalled } from './signalled.ts';

/** What the world does when a log is found, without a ship having to fly to each. */
interface Inside {
  findLog(by: string, at: string, site: number, near: string, place: string): void;
  charts: Map<string, number[]>;
  surveys: Map<string, number[]>;
  outskirts: Map<string, SavedOutskirts>;
}
const systems = new Map(galaxy.systems.map((system) => [system.id, system]));

const listen = (world: World) => {
  const voices: Voice[] = [];
  world.onVoice = (_, voice) => voices.push(voice);
  return voices;
};

describe('a log in a derelict', () => {
  it('is in one ship of a dead fleet, and is kept in the log of whoever strips it', () => {
    const game = signalled('graves', ['lance', 'cutter', 'bulwark']);
    const { world, ada, arrive, tough, until, news, id } = game;
    const voices = listen(world);
    arrive();
    tough();
    const plan = (world as unknown as { camps: Map<string, { plan: { sites: { id: number; x: number; y: number }[] } }> }).camps.get(id)!.plan;
    const stripped = () => news.filter(({ text }) => /^Derelict stripped/.test(text)).length;
    for (const site of plan.sites) {
      const before = stripped();
      world.steer(ada, id, site.x, site.y);
      until(() => stripped() > before, 90_000);
      expect(voices.length).toBe(Number(plan.sites.slice(0, site.id + 1).some((other) => other.id === fleetLog(galaxy.seed, id, 6))));
    }
    const [voice] = voices as [Voice];
    expect(voice.from).toBe('A log aboard the dead fleet');
    expect(systems.has(voice.system)).toBe(true);
    const kept = world.logFor(ada).log.find(({ text }) => text.includes(voice.text))!;
    expect(kept.text).toContain(voice.who);
    expect(kept.system).toBe(voice.system);
  });

  it('says only what is true, and what its reader does not know', () => {
    const { world, inside, ada } = line();
    const voices = listen(world);
    const { charts } = inside as unknown as Inside;
    const told = new Set<string>();
    const sites = galaxy.systems.slice(0, 120).map(({ id }) => id);
    for (const [n, system] of sites.entries()) {
      const before = new Map([...charts].map(([key, found]) => [key, [...found]]));
      (inside as unknown as Inside).findLog(ada, system, 0, system, 'somewhere');
      world.tick();
      const { text, system: about } = voices[n]!;
      const place = systems.get(about)!;
      expect(text).toContain(place.name);
      const { bodies } = systemDetail(galaxy.seed, place);
      const worlds = bodies.flatMap((body, i) => (new RegExp(`${body.name}(?! [a-z]\\b)`).test(text) ? [findOn(galaxy.seed, place, i)] : []));
      const kinds = new Set(outskirtsOf(galaxy.seed, about).sites.map(({ kind }) => kind));
      const known = (kind: string) => outskirtsOf(galaxy.seed, about).sites.some((site) => site.kind === kind && !(before.get(`${ada}|${about}`) ?? []).includes(site.id) && charts.get(`${ada}|${about}`)!.includes(site.id));
      if (/not be back|buried the pay/.test(text)) expect(worlds, text).toContain('cache');
      else if (/under the rocks|not empty/.test(text)) expect(worlds, text).toContain('hideout');
      else if (/good ground|twice what you ask/.test(text)) expect(worlds, text).toContain('rich');
      else if (/There is a den|past the last world/.test(text)) expect(kinds.has('den') && known('den'), text).toBe(true);
      else if (/drydock/.test(text)) expect(kinds.has('drydock') && known('drydock'), text).toBe(true);
      else expect(text).toMatch(/what is at|what we saw at|on our way|leave a lamp/);
      told.add(about);
    }
    expect(told.size).toBeGreaterThan(50);
  });

  it('does not tell of what is not there any more', () => {
    const { world, inside, ada } = line();
    const voices = listen(world);
    const { surveys, outskirts } = inside as unknown as Inside;
    for (const { id } of galaxy.systems) {
      surveys.set(`somebody|${id}`, systemDetail(galaxy.seed, systems.get(id)!).bodies.map((_, i) => i));
      outskirts.set(id, { system: id, gone: outskirtsOf(galaxy.seed, id).sites.map((site) => site.id), downed: [], downedAt: 0, crew: null, out: [], loot: null, rescuer: null });
    }
    for (let n = 0; n < 20; n++) (inside as unknown as Inside).findLog(ada, capital, n, capital, 'somewhere');
    world.tick();
    for (const { text } of voices) expect(text).toMatch(/what is at|what we saw at|on our way|leave a lamp/);
  });
});
