import type { ChronicleEntry } from './chronicle.ts';
import { travelHoursFrom, type RouteGraph } from './route.ts';
import { hashString } from './rng.ts';
import type { GalaxyData } from './schema.ts';

// The story of a season: what the Tide is, in 24 fragments that pilots find
// while they do what they do anyway. Nobody can find them all while there are
// others to find the rest, so they have to be passed on or published. When
// all six chapters are known to everyone the Heart of the Tide shows itself,
// and everybody has a say in what is done with it. That ends the season, and
// decides what the next one, in a new galaxy, is like.

export const CHAPTERS = ['Where it comes from', 'What Breakers are', 'What it is looking for', 'Who met it before', 'Why it keeps coming back', 'How it could end'] as const;
/** How many fragments there are to each chapter. */
export const CHAPTER_LENGTH = 4;
export const FRAGMENTS = CHAPTERS.length * CHAPTER_LENGTH;

/** What a fragment is likeliest to turn up in. */
export type Source = 'derelict' | 'world' | 'beacon' | 'wreck' | 'signal' | 'stronghold';
export const SOURCE_TEXT: Record<Source, string> = {
  derelict: 'in derelicts',
  world: 'by scanning worlds with a Cutter',
  beacon: 'in old beacons',
  wreck: 'in what the Tide carried off',
  signal: 'at signals',
  stronghold: 'in raider dens and warlords’ fortresses',
};
/** How likely it is that there is one, each time. */
export const FIND_CHANCE = { derelict: 0.2, world: 0.2, beacon: 0.4, wreck: 1, signal: 0.5, den: 0.3, fortress: 1 } as const;
export type Find = keyof typeof FIND_CHANCE;
export const sourceOf = (find: Find): Source => (find === 'den' || find === 'fortress' ? 'stronghold' : find);

export type Ending = 'break' | 'harness' | 'leave';
export const ENDINGS: readonly Ending[] = ['break', 'harness', 'leave'];
export const isEnding = (value: unknown): value is Ending => ENDINGS.includes(value as Ending);

export const ENDING_INFO: Record<Ending, { name: string; done: string; next: string; trim: string }> = {
  break: { name: 'Break it', done: 'The Heart was broken', next: 'The next galaxy has no Tide. Raiders grow bolder, with nothing to sweep them away.', trim: 'ashlight' },
  harness: { name: 'Harness it', done: 'The Heart was given a master', next: 'In the next galaxy the Heart lies in a system. Whoever holds that system says when the Tide comes, and where.', trim: 'keeper' },
  leave: { name: 'Leave it be', done: 'The Heart was left to its watch', next: 'In the next galaxy the Tide is half as strong again, and holding against it earns twice the Renown.', trim: 'stillwater' },
};
/** The trim for whoever published any of the story. */
export const STORY_TRIM = 'storyteller';

export interface Fragment {
  id: number;
  chapter: number;
  source: Source;
  title: string;
  text: string;
}

type Telling = [source: Source, title: string, text: string | Record<Ending | 'first', string>];

/** In the order they are read. {a}, {b} and {c} are places on the map, {m} who made it, and {f} who met it before. */
const TELLINGS: readonly Telling[] = [
  ['derelict', 'A light in the dark', 'The last page of a ship’s log: “It rose near {a} tonight. It did not come from anywhere. It was already there, and it woke.”'],
  ['world', 'The buried roads', 'Under the dust of a dead world near {b} run grooves a thousand miles long. All of them point at the same empty place in the sky.'],
  ['beacon', 'A harbour signal', 'The beacon repeats a greeting older than the lanes. The {m} set it here to guide their ships home to a harbour. The harbour still answers.'],
  ['signal', 'The point that never moves', 'Plot where every Tide on record began, and they circle one place between the stars. Something sits at the middle of it, and has never moved.'],

  ['wreck', 'Tow marks', 'Inside a broken Breaker there are winches, clamps and a hold. It was never built to fight. It was built to tow.'],
  ['derelict', 'Every bolt', '“They took the station apart piece by piece, and wasted nothing. Each part was given a number before it was carried away.”'],
  ['stronghold', 'The trophy', 'A Breaker hangs in chains in a warlord’s hall. It has been trying to tidy the room for forty years.'],
  ['signal', 'Hands without a head', 'A Breaker cut off from the others goes on with its last order for ever. It chooses nothing. Something else does the choosing.'],

  ['beacon', 'The count', 'The harbour counted every ship of the {m} out, and every ship home again. One night none came home. It has been out looking for them ever since.'],
  ['world', 'No lamp may be seen', 'A city stood on this world for six hundred years, right in the Tide’s path, and was never touched. It had one law: no lamp may be seen from above.'],
  ['wreck', 'Found', 'The hold is full of lamps, reactors and engines, all still warm. Each has a number, and the same word beside it: found.'],
  ['derelict', 'It follows the light', '“We switched everything off, and it went by. The ship behind us lit its engines to run. It took that one home.”'],

  ['stronghold', 'The wall at {c}', 'The {f} built a wall of guns at {c} and held it against eleven Tides. More came with the twelfth. It had been counting them too.'],
  ['beacon', 'Nine worlds', '“This is the {f}. We were nine worlds, and it has taken four. We are going to the middle of it, to ask what it wants.”'],
  ['world', 'Over a door', 'Carved over a door, under a long list of names: “We reached it. It asked us for orders, and we could not agree on any.”'],
  ['signal', 'The last report', {
    first: 'The last report of the {f}: “It is not angry. It is not anything. It is waiting for somebody to tell it that the work is done.”',
    break: 'A burnt chart from another galaxy: “We broke it, and there was quiet, and raiders came to live in the quiet. The {m} built more than one harbour.”',
    harness: 'A letter from another galaxy: “We gave it a master. It did exactly as it was told. That was the trouble with it.”',
    leave: 'A log from another galaxy: “We shut the door and left it to its watch. It has had a long time since then to get better at it.”',
  }],

  ['wreck', 'Worn smooth', 'Its gears are worn smooth. So are the ones they replaced. It has mended itself more often than there are marks to count.'],
  ['signal', 'High water', 'It goes out, brings back what it finds, and rests while it sorts it. Then it looks again, and sees more lights than there were before.'],
  ['stronghold', 'A sum in chalk', 'Somebody worked it out on a wall: the more systems are lit, the more Breakers it sends. “We are not being punished. We are being answered.”'],
  ['beacon', 'The last of the watch', 'The last of the {m}: “There is nobody to relieve me, and I never learnt the words that send it to sleep. It will go on when I am gone.”'],

  ['world', 'Six locks', 'A drawing of a great lamp with a ring round it, and six locks. None of them takes a key. Each is something that whoever comes has to know.'],
  ['signal', 'A trader’s letter', '“Since the Tide went through there has not been a raider within ten days of here. I do not bless it. But I have noticed.”'],
  ['derelict', 'The empty chair', '“There is a seat at the Heart, made for one. Whoever sits there gives the orders. It will not ask whether they are good ones.”'],
  ['stronghold', 'Three ways', '“Put out the lamp. Or take the chair. Or close the door behind you, and let it keep its watch. It listens to the greater number.”'],
];

export const MAKERS = ['Ommari', 'Veshti', 'Talaqui', 'Oruen', 'Ishnal', 'Sarovai', 'Ulmek', 'Keth'];
export const FOREBEARS = ['Nine Houses', 'Lantern League', 'Grey Concord', 'Salt Republic', 'Far Assembly', 'Old Accord'];

/** What the fragments say in a galaxy, given how the season before it ended. */
export function storyOf({ seed, systems }: Pick<GalaxyData, 'seed' | 'systems'>, after: Ending | null): Fragment[] {
  const pick = <T>(list: readonly T[], what: string): T => list[hashString(`story|${what}|${seed}`) % list.length]!;
  const words: Record<string, string> = { m: pick(MAKERS, 'makers'), f: pick(FOREBEARS, 'forebears') };
  const left = [...systems];
  for (const place of ['a', 'b', 'c']) {
    const at = hashString(`story|${place}|${seed}`) % left.length;
    words[place] = left.splice(at, 1)[0]?.name ?? 'the middle';
  }
  const fill = (text: string) => text.replace(/\{(\w)\}/g, (_, key: string) => words[key]!);
  return TELLINGS.map(([source, title, text], id) => ({ id, chapter: Math.floor(id / CHAPTER_LENGTH), source, title: fill(title), text: fill(typeof text === 'string' ? text : text[after ?? 'first']) }));
}

export const sourceOfFragment = (id: number): Source => TELLINGS[id]![0];
export const chapterOf = (id: number): number => Math.floor(id / CHAPTER_LENGTH);
export const isFragment = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < FRAGMENTS;

/** What share of the fragments one pilot can find, by how many are about: all of them alone, and half with three others or more. */
export const shareFor = (pilots: number): number => [1, 1, 0.75, 0.6][pilots] ?? 0.5;

/** Whether a fragment is among those a pilot can find when there are so many about. */
export const meantFor = (seed: number, season: number, pilot: string, fragment: number, pilots: number): boolean =>
  hashString(`${fragment}|${pilot}|${season}|${seed}|meant`) / 2 ** 32 < shareFor(pilots);

/** One that has been known to somebody for this long can be found by everyone, so that nobody can keep the story from being told. Stretched by the game's pace. */
export const SECRET_MS = 15 * 60_000;
/** A pilot who has not been here for this long is not counted on, for finding things or for having a say. In real time. */
export const ABOUT_MS = 2 * 86_400_000;

/** Renown for being the first to publish a fragment. */
export const PUBLISH_RENOWN = 5;

/** How much a pilot's word counts for: a little, and more with Renown up to ten times as much. */
export const weightOf = (renown: number): number => 1 + Math.min(9, Math.floor(Math.max(0, renown) / 10));

/** How long everybody has to choose, once the Heart shows itself. Stretched by the game's pace: about six days in a slow game. */
export const HEART_MS = 15 * 60_000;
/** Each time one side has held the Heart for this long, that counts for 1, up to HOLD_MOST. Stretched by the game's pace. */
export const HOLD_MS = 20_000;
export const HOLD_MOST = 20;
/** With every pilot who is about of one mind, this is enough to settle it. */
export const HOLD_AGREED = 3;
/** How near to the Heart a ship has to be to hold it. */
export const HEART_REACH = 40;
/** How often Breakers come out of the Heart. Stretched by the game's pace. */
export const HEART_WAVE_MS = 90_000;
/** How many come the first time, for so many ships, and how many each time after. */
export const heartGuard = (ships: number): number => Math.min(14, Math.max(5, Math.round(ships * 1.35) + 1));
export const heartWave = (ships: number): number => Math.max(2, Math.ceil(heartGuard(ships) / 3));

/** How long a season can go on if its story is never told. */
export const SEASON_MS = 56 * 86_400_000;
/** How long there is to look back once it has been settled, unless everybody is ready sooner. In real time. */
export const REST_MS = 2 * 86_400_000;

/** With no Tide to sweep them away, raiders come this much sooner, and with one more ship. */
export const BOLD_GAP = 0.6;
/** After a season that left it be, how much stronger the Tide is, and how much more Renown it pays. */
export const FIERCE_BREAKERS = 1.5;
export const FIERCE_RENOWN = 2;

export interface Published {
  fragment: number;
  /** Who published it first: their id, and their name then. */
  by: string;
  name: string;
  at: number;
}

/** The Heart, from when it shows itself until something is done with it. Where it is, and until when, is in the signal of the same id. */
export interface Heart {
  signal: string;
  /** What each pilot backs, by id. */
  backed: Record<string, Ending>;
  /** What holding it has added for each ending. */
  held: Record<Ending, number>;
  /** Whose side holds it now. */
  holding: Ending | null;
}

export interface Standing {
  id: string;
  name: string;
  color: string;
  renown: number;
  published: number;
  backed: Ending | null;
}

/** How a season came out. */
export interface SeasonResult {
  /** Null if it ran out before its story was told. */
  ending: Ending | null;
  weights: Record<Ending, number>;
  at: number;
  /** When the next one begins, and who is ready for it now. */
  nextAt: number;
  ready: string[];
  /** The pilots with the most Renown, the first first. */
  standings: Standing[];
}

/** The season everyone is in. All of it is public. */
export interface Season {
  /** Counts from 1. */
  n: number;
  /** How the one before it ended, which decides the rules of this one. Null if it was the first, or the last was never settled. */
  after: Ending | null;
  startedAt: number;
  /** When it is over even if its story has not been told, or null for never. */
  endsAt: number | null;
  published: Published[];
  heart: Heart | null;
  over: SeasonResult | null;
  /** The system the Heart lies in, after a season that harnessed it. */
  home: string | null;
}

/** A season that is over, for whoever wants to read about it. */
export interface PastSeason {
  n: number;
  after: Ending | null;
  startedAt: number;
  endedAt: number;
  ending: Ending | null;
  weights: Record<Ending, number>;
  standings: Standing[];
  chronicle: ChronicleEntry[];
}

export const noWeights = (): Record<Ending, number> => ({ break: 0, harness: 0, leave: 0 });

/** What each ending has behind it: the word of the pilots who back it, and what holding the Heart has added. */
export function weigh({ backed, held }: Pick<Heart, 'backed' | 'held'>, renownOf: (pilot: string) => number | null): Record<Ending, number> {
  const weights = { ...held };
  for (const [pilot, ending] of Object.entries(backed)) {
    const renown = renownOf(pilot);
    if (renown !== null) weights[ending] += weightOf(renown);
  }
  return weights;
}

/** Which ending wins. On a tie it goes to whichever held the Heart for longer, and with nothing in it at all, it is left be. */
export const heaviest = (weights: Record<Ending, number>, held: Record<Ending, number>): Ending =>
  (['leave', 'break', 'harness'] as const).reduce((best, ending) => (weights[ending] > weights[best] || (weights[ending] === weights[best] && held[ending] > held[best]) ? ending : best));

/**
 * The system the Heart shows itself by: well away from what anyone holds, and
 * no further from the pilot furthest from it than it has to be. `homes` are
 * the places pilots start from, and `held` the systems they hold.
 */
export function heartSite(graph: RouteGraph, homes: readonly string[], held: ReadonlySet<string>, seed: number): string {
  const free = graph.ids.map((id, i) => ({ id, i })).filter(({ id }) => !held.has(id));
  const places = free.length > 0 ? free : graph.ids.map((id, i) => ({ id, i }));
  const from = homes.map((home) => travelHoursFrom(graph, home)).filter((hours) => hours !== null);
  if (from.length === 0) return places[hashString(`heart|${seed}`) % places.length]!.id;
  const far = places.map(({ id, i }) => {
    const hours = from.map((list) => list[i]!);
    return { id, nearest: Math.min(...hours), furthest: Math.max(...hours) };
  }).filter(({ furthest }) => Number.isFinite(furthest));
  if (far.length === 0) return places[0]!.id;
  // Among the third of the map that is furthest from every home.
  const away = [...far].sort((a, b) => b.nearest - a.nearest || a.id.localeCompare(b.id)).slice(0, Math.max(1, Math.ceil(far.length / 3)));
  return away.sort((a, b) => a.furthest - b.furthest || a.id.localeCompare(b.id))[0]!.id;
}

/** The seed of the galaxy after this one. */
export const nextSeed = (seed: number, season: number): number => 1 + (hashString(`galaxy|${season + 1}|${seed}`) % 2_000_000_000);
