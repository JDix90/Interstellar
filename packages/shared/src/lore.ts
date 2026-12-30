import { FIELD_SCALE, WORLD_SIZE, beltOf, BELT_HALF, worldPost } from './belt.ts';
import { GREAT_ID, RING_ID, greatPost } from './greatworks.ts';
import { HAVEN_RADIUS, outskirtsOf } from './outskirts.ts';
import type { Relic, RelicPower } from './relics.ts';
import { RELICS } from './relics.ts';
import { hashString } from './rng.ts';
import type { StarSystem } from './schema.ts';
import { FOREBEARS, MAKERS } from './story.ts';
import { systemDetail } from './system.ts';

// What there is to learn of each relic, in five parts, and where. The first is
// there for anyone who goes and sees it. Two more are written on it, and read
// by holding a ship beside them. The fourth is told somewhere else altogether.
// The last lies in the middle of it, for whoever knows the rest: the names of
// those who had it before, down to the pilots of this galaxy.
//
// Whoever wields a relic and knows all of that can wake it: once in a while it
// does something that nothing else can.

/** How far a relic reaches from its middle, in field units, for each unit of its shape. */
export const RELIC_RADIUS = 34;
export const LORE_PARTS = 5;
/** Which part is told elsewhere, and which are the names of its keepers. */
export const ECHO = 3;
export const NAMES = 4;
/** How near a ship has to be to what is written, in field units, and for how long, in milliseconds. */
export const STUDY_REACH = 13;
export const STUDY_MS = 4000;
/** Renown for knowing all there is to know about one. */
export const LORE_RENOWN = 10;
/** The trim for whoever knows all of them. */
export const LORE_TRIM = 'lamplight';

/** Where the fourth part of a relic's story can turn up: on a world that is scanned, at a signal, or from a people who are fond of a pilot. */
export type EchoSource = 'world' | 'signal' | 'people';
/** How likely it is each time, for those who have not seen the relic and for those who have. */
export const ECHO_CHANCE: Record<EchoSource, readonly [unseen: number, seen: number]> = { world: [0.05, 0.25], signal: [0.2, 0.6], people: [0.35, 1] };
export const ECHO_WHERE: Record<EchoSource, string> = {
  world: 'Told on some other world. Have a Cutter scan any you have not.',
  signal: 'Told out in the dark. Answer signals.',
  people: 'Told by the old ones of a people. Win the trust of one.',
};

export interface Passage {
  title: string;
  text: string;
}

interface Telling {
  echo: EchoSource;
  parts: readonly [sight: Passage, first: Passage, second: Passage, echo: Passage, names: Passage];
  /** Where on it the second, third and fifth part are, in units of its shape: along it, and across. */
  marks: readonly [first: readonly [number, number], second: readonly [number, number], names: readonly [number, number]];
}

// {m} are those who made the Tide, and {f} those who met it before: see story.ts.
const TELLINGS: Record<RelicPower, Telling> = {
  lantern: {
    echo: 'world',
    parts: [
      { title: 'The light', text: 'A caged star, lit before the first ships flew. The cage is open on one side only. That side faces no world and no sun, just an empty stretch of the dark.' },
      { title: 'Cut into the frame', text: 'One rule, cut deep enough to outlast the metal: NEVER LET IT GO OUT. Under it, smaller and much later, somebody has cut: why? There was an answer once. It has been filed away.' },
      { title: 'The tally', text: 'Short strokes run round the inside of the ring, one for each night that somebody sat up with the light. There are more than four million. The last one was begun, and not finished.' },
      { title: 'A drawing in a school', text: 'Children here drew the night sky on a wall, over and over. One star is always bigger than the rest, with a line from it to every ship. Under it, in a child’s hand: “so they can find the door”.' },
      { title: 'Those who kept it', text: 'The {m} lit it, and left no names. The Tallow Order fed it oil for nine hundred years. It never needed any. The {f} built a wall round it. The wall is gone.' },
    ],
    marks: [[1.22, 0], [-0.62, -1.05], [0.05, 0.74]],
  },
  anvil: {
    echo: 'signal',
    parts: [
      { title: 'The hammer', text: 'The hammer comes down on nothing, rises, and comes down again. It has not missed a stroke in as long as anyone has listened.' },
      { title: 'The cradle', text: 'The bed is worn to the shape of one kind of hull. No ship that flies today would fit it. Whatever was mended here was as long as a city is wide, and it came back often.' },
      { title: 'The work order', text: 'A slate beside the hammer is still lit. SHIPS EXPECTED: 3,114. SHIPS IN: 0. Somebody has written under it, very small: keep it warm.' },
      { title: 'A voice in the static', text: 'Somebody is reading out names. After each one they wait, about as long as you would for an answer. Then they read the next.' },
      { title: 'Those who kept it', text: 'The {m} set it going. The Ashwrights built eleven fleets on it, and lost them all in one afternoon. Idra of Sull had it stopped. It was quiet for a day, and it was she who begged them to start it again.' },
    ],
    marks: [[1.3, 0.1], [-0.75, 0.62], [0, 0]],
  },
  crown: {
    echo: 'people',
    parts: [
      { title: 'The seat', text: 'A ring of spires round an empty seat. Each people that found it added a spire, and each was sure that it had been made for them. The seat faces outwards. Thrones do not.' },
      { title: 'Under the gold', text: 'Under the gold of the oldest spire is plain grey metal, with one word stamped in it, as on a tool: MASTER. Not the kind with a kingdom. The kind who says which berth is free.' },
      { title: 'The arm of the seat', text: 'Twelve keys in the arm of the seat, worn hollow by one pair of hands. Eleven still move. The twelfth is down, and will not come up again.' },
      { title: 'What the old ones say', text: '“We do not sit in it. My grandmother’s people let a man sit there for one night. Nothing happened to him. In the morning the sky asked him, very politely, what he would like done. He never told us what he said.”' },
      { title: 'Those who sat there', text: 'The {m} had it first, and one of them was the last to leave. Eight rulers followed. Each of them asked, near the end, to have it taken away. The {f} kept it empty, and kept a guard on it to be sure.' },
    ],
    marks: [[1.16, 0.16], [0.36, 0.3], [-0.55, 0.05]],
  },
  compass: {
    echo: 'signal',
    parts: [
      { title: 'The rings', text: 'Three great rings, always turning, that never point the same way twice. Watch for long enough and you will see that it is not broken. It is following something, and whatever it is following moves.' },
      { title: 'Round the outer ring', text: 'The names of ships run right round the ring, thousands of them, each with a small lamp beside it. Every lamp is out. One, near the end, is warm to the touch.' },
      { title: 'The way in', text: 'Each course cut into the inner ring starts somewhere different. They all end at the same point between the stars. There is nothing there on any chart.' },
      { title: 'A pilot, very calm', text: '“We can see the light from here. We have talked about it, and this time we are not going to answer. Put the lamps out. Everyone. Hers too.” After that there is only the sound of somebody breathing.' },
      { title: 'Those who steered by it', text: 'The {m} came home by it, until they did not. The Long Walkers followed it outwards, and wrote that they were nearly there. That was three hundred years ago. Another letter came this spring.' },
    ],
    marks: [[1.62, 0], [0, -0.78], [0.05, 0.42]],
  },
  anchor: {
    echo: 'world',
    parts: [
      { title: 'The chain', text: 'A weight on a chain that ends in empty space. The chain is tight.' },
      { title: 'The plate', text: 'A maker’s plate: DO NOT LET GO UNTIL THE LAST IS IN. There is a lever under it. It has been welded where it stands, more than once, by different hands.' },
      { title: 'The links', text: 'The links nearest the weight are old, and pitted by dust. Further along they are newer. The furthest one you can reach was made this year.' },
      { title: 'Marks on a cliff', text: 'Lines are cut into a cliff here, one above another, each with a date, as people do to show how high the water came. There has never been water on this world. The highest is level with the doors.' },
      { title: 'Those who had it', text: 'The {m} let it down, and tied something to it. A salvage crew once tried to cut the chain. They were found quite well, and very polite, and would not talk about it. The {f} asked it for shelter, and were given it.' },
    ],
    marks: [[0.24, 0.52], [0.44, -0.36], [-0.5, 0.05]],
  },
};

/** What the last line of all says, to somebody who knows the stories of all five. */
export const LORE_END: Passage = {
  title: 'All five',
  text: 'A light to come in by. A chart. A mooring. A slip to be mended in, and somebody to say which berth is free. It was never five things. It was a harbour, and harbours wait for ships.',
};

export const echoOf = (power: RelicPower): EchoSource => TELLINGS[power].echo;

/** The five parts of a relic's story, as they are told in a galaxy. */
export function loreOf(seed: number, power: RelicPower): Passage[] {
  const pick = (list: readonly string[], what: string): string => list[hashString(`story|${what}|${seed}`) % list.length]!;
  const words: Record<string, string> = { m: pick(MAKERS, 'makers'), f: pick(FOREBEARS, 'forebears') };
  return TELLINGS[power].parts.map(({ title, text }) => ({ title, text: text.replace(/\{(\w)\}/g, (_, key: string) => words[key]!) }));
}

// --- Where it all is -----------------------------------------------------------

export interface RelicPost {
  x: number;
  y: number;
  /** Which way its shape faces, in radians. */
  heading: number;
}

/** How far out they stand, in field units: in open space, beyond the haven. */
const OUT = [128, 138, 148, 158];
/** What a relic keeps clear of itself. */
const ROOM = RELIC_RADIUS * 1.75;
const posts = new Map<string, RelicPost>();

/** Where a relic stands in a system: the same place every time, for a given map, as clear as can be of worlds, of what is built and of what lies in the outskirts. */
export function relicPost(seed: number, system: StarSystem): RelicPost {
  const key = `${seed}|${system.id}`;
  let post = posts.get(key);
  if (post) return post;
  const detail = systemDetail(seed, system);
  const belt = beltOf(detail);
  const taken = [
    ...detail.bodies.map((body, i) => ({ ...worldPost(detail, i), r: body.radius * WORLD_SIZE + 6 })),
    ...outskirtsOf(seed, system.id).sites.map(({ x, y }) => ({ x, y, r: 12 })),
    ...[GREAT_ID, RING_ID].map((id) => ({ ...greatPost(seed, system, id), r: 8 })),
  ];
  let best = -Infinity;
  for (const out of OUT) {
    for (let i = 0; i < 60; i++) {
      const at = { x: Math.cos((i / 30) * Math.PI) * out, y: Math.sin((i / 30) * Math.PI) * out };
      const clear = Math.min(...taken.map((other) => Math.hypot(other.x - at.x, other.y - at.y) - other.r));
      // Out of the rocks too, if there is anywhere else, and no further out than it has to be.
      const rocks = belt && Math.abs(Math.hypot(at.x - belt.x, at.y - belt.y) - belt.radius) < BELT_HALF + STUDY_REACH ? 24 : 0;
      const worth = Math.min(clear, ROOM) - rocks - (out - HAVEN_RADIUS) * 0.05;
      if (worth > best + 0.01) [best, post] = [worth, { ...at, heading: 0 }];
    }
  }
  post!.heading = ((hashString(`relic|${key}`) % 360) / 180) * Math.PI;
  posts.set(key, post!);
  return post!;
}

/** Which parts are written on the relic itself, in the order of its marks. */
export const WRITTEN = [1, 2, NAMES] as const;

/** Where a part that is written on a relic is, or null for one that is not. */
export function markPost(power: RelicPower, { x, y, heading }: RelicPost, part: number): { x: number; y: number } | null {
  const mark = TELLINGS[power].marks[WRITTEN.indexOf(part as (typeof WRITTEN)[number])];
  if (!mark) return null;
  const [along, across] = [mark[0] * RELIC_RADIUS, mark[1] * RELIC_RADIUS];
  return { x: x + along * Math.cos(heading) - across * Math.sin(heading), y: y + along * Math.sin(heading) + across * Math.cos(heading) };
}

/** The part written on it that somebody can read next to a place, given what they know. The last is only there for whoever knows the rest. */
export function readableAt(power: RelicPower, post: RelicPost, known: readonly number[], at: { x: number; y: number }): number | null {
  return WRITTEN.find((part) => {
    if (known.includes(part) || (part === NAMES && !knowsRest(known))) return false;
    const mark = markPost(power, post, part)!;
    return Math.hypot(mark.x - at.x, mark.y - at.y) <= STUDY_REACH;
  }) ?? null;
}

export const knowsRest = (known: readonly number[]): boolean => [0, 1, 2, ECHO].every((part) => known.includes(part));
export const knowsAll = (known: readonly number[]): boolean => known.length >= LORE_PARTS;

// --- What each pilot knows, and who has had it ----------------------------------

/** What one pilot knows of a relic, and what they are reading, with when they will have read it. */
export interface Lore {
  relic: RelicPower;
  parts: number[];
  reading: { part: number; doneAt: number } | null;
}

/** Somebody who has held the system where a relic rests, for as long as they did. Names are those of the time. */
export interface Keeper {
  name: string;
  since: number;
  /** When they lost it, or null if they have it still. */
  until: number | null;
  /** Who took it, or what became of it, in a few words that go after "until". */
  end: string | null;
}
/** How many of them are remembered. */
export const KEEPERS_KEPT = 12;

const DAY = 86_400_000;
const span = (ms: number): string => {
  if (ms >= 2 * DAY) return `${Math.round(ms / DAY)} days`;
  if (ms >= 2 * 3_600_000) return `${Math.round(ms / 3_600_000)} hours`;
  return ms >= 120_000 ? `${Math.round(ms / 60_000)} minutes` : 'a moment';
};

/** One of the names of those who have had it, as a sentence. */
export const keeperText = ({ name, since, until, end }: Keeper, now: number): string =>
  until === null ? `${name} has had it for ${span(now - since)}.` : `${name} had it for ${span(until - since)}, until ${end ?? 'they lost it'}.`;

// --- Waking one ------------------------------------------------------------------

/** How long a relic rests once it has been woken, in milliseconds. Stretched by the game's pace. */
export const RELIC_REST_MS = 45 * 60_000;
/** How long one stays awake if what it does has not been used by then. Stretched by the game's pace. */
export const RELIC_AWAKE_MS = 10 * 60_000;
/** How long the Compass's crossing takes, however far it is. */
export const CROSSING_MS = 6000;
/** How far from a pilot's own systems the Lantern shows everything, in steps. */
export const LANTERN_STEPS = 2;

/** What waking each does, as a sentence, and what is said while it is awake. */
export const WAKING: Record<RelicPower, { does: string; awake: string }> = {
  lantern: { does: `Everything hidden within ${LANTERN_STEPS} steps of your systems shows itself, and for ten minutes no signal keeps its secret from you.`, awake: 'It is awake. You know what every signal is.' },
  anvil: { does: 'Every ship being built for you is finished at once.', awake: '' },
  crown: { does: 'The next people you ask to join you will not refuse, and will ask nothing for it.', awake: 'It is awake. The next people you ask to join you will not refuse.' },
  compass: { does: 'The next ships you send somewhere are there in a moment, however far it is.', awake: 'It is awake. The next ships you send somewhere are there in a moment.' },
  anchor: { does: 'Choose a system of yours. The next Tide will pass it by.', awake: 'It is awake, and holds one of your systems fast.' },
};

/** Whether a relic is awake: for somebody who wields it, until it has been used or its time is up. */
export const isAwake = ({ awake }: Pick<Relic, 'awake'>, now: number): boolean => awake !== null && (awake.until === null || awake.until > now);

export const isRelicPower = (value: unknown): value is RelicPower => RELICS.some(({ power }) => power === value);

/** How much of the field a shape of so many units covers on the map, for whoever draws it. */
export const RELIC_SPAN = RELIC_RADIUS * FIELD_SCALE;
