import { personName } from './governors.ts';
import { createRng, hashString } from './rng.ts';

// The voices of people who are not there any more. Some derelicts still have a
// log aboard: a few words from whoever was last to leave, and something they
// knew that is true, about a place near by. And near a beacon that has been
// read, somebody can be heard in the static, reading out names.
//
// Nothing in the game says who is reading, or why.

const rngFor = (what: string, seed: number, id: string) => createRng((hashString(`${what}|${id}`) ^ seed) >>> 0);

/** One derelict in this many has a log aboard. A dead fleet always has one, in one of its ships. */
export const LOG_SHARE = 4;
export const hasLog = (seed: number, system: string, site: number): boolean => rngFor('log', seed, `${system}|${site}`).int(LOG_SHARE) === 0;
/** Which of so many derelicts in a dead fleet has the log. */
export const fleetLog = (seed: number, signal: string, ships: number): number => rngFor('fleet log', seed, signal).int(ships);
/** Who kept it. */
export const logWriter = (seed: number, system: string, site: number): string => personName(rngFor('writer', seed, `${system}|${site}`));

/**
 * What a log can tell of, all of it true when it is read.
 * cache, hideout, rich: something on a world nobody has scanned.
 * den, drydock: something in the dark round a system.
 * relic: a relic at rest.
 * lamps: a people who know what to do when the Tide is about: see lamps.ts.
 * home: only where they were going.
 */
export type LogSubject = 'cache' | 'hideout' | 'rich' | 'den' | 'drydock' | 'relic' | 'lamps' | 'home';

/** A log as it is read. */
export interface Voice {
  from: string;
  who: string;
  text: string;
  system: string;
}

/** How they come to be writing. */
export const LOG_OPENINGS: readonly string[] = [
  'Day nineteen. The engine is cold, and we have stopped talking about it.',
  'There were six of us. I am writing this for the other five.',
  'We are not lost. We know exactly where we are. Nobody is coming.',
  'I wind the clock every morning. It is the last thing here that needs me.',
  'It took the others. It went round us twice, very slowly, and left us.',
  'All the lamps went out at the same moment, on every ship. Then it sounded like rain.',
  'Somebody has been reading names on the radio for two days. This morning they read mine.',
  'We woke, and the hold had been tidied. None of us had been in there.',
  'The others went across to look for help. They took the good suits, which was right.',
  'If you are reading this, you are standing where I sat. Mind the third step.',
  'We drew lots for who would write this. I would have liked to lose.',
  'We could see the lights of home from here. It was six days before we knew they were not lights.',
];

/** What they knew. `where` is the world or the system, as people say it. */
const TELLINGS: Record<LogSubject, readonly ((where: string) => string)[]> = {
  cache: [
    (where) => `What we could not carry is on ${where}. Take it. We will not be back.`,
    (where) => `We buried the pay on ${where}, and drew no map.`,
  ],
  hideout: [
    (where) => `Do not land on ${where} alone. There are raiders under the rocks.`,
    (where) => `We only went down to ${where} for water. It is not empty.`,
  ],
  rich: [
    (where) => `Go and see ${where}. The ground there gives twice what you ask of it.`,
    (where) => `We found good ground on ${where}. We were going to go back.`,
  ],
  den: [
    (where) => `There is a den in the dark round ${where}. We counted its lamps, and then stopped counting.`,
    (where) => `They come out of the dark round ${where}. Look past the last world.`,
  ],
  drydock: [
    (where) => `There is a drydock in the dark round ${where} that still works. We were one day short of it.`,
    (where) => `If your ship can still fly, there is a drydock outside ${where}. Nobody runs it. It runs.`,
  ],
  relic: [
    (where) => `We only went to look at what is at ${where}. I would go again.`,
    (where) => `None of us can agree on what we saw at ${where}. We all saw it.`,
  ],
  lamps: [
    (where) => `When the horn sounds they put out every lamp at ${where}, and sit still. Do as they do.`,
    (where) => `They told us at ${where} how to let it go by. It is not hard. It only comes to a light.`,
  ],
  home: [
    (where) => `Tell them at ${where} that we were on our way.`,
    (where) => `If you are ever at ${where}, leave a lamp on for us.`,
  ],
};

/**
 * What a log says. `told` are texts its reader has kept already: a log does not
 * open the way another of theirs did, for as long as there are others.
 */
export function logText(seed: number, system: string, site: number, subject: LogSubject, where: string, told: readonly string[] = []): string {
  const rng = rngFor('log text', seed, `${system}|${site}`);
  const first = rng.int(LOG_OPENINGS.length);
  const order = LOG_OPENINGS.map((_, i) => LOG_OPENINGS[(first + i) % LOG_OPENINGS.length]!);
  const opening = order.find((text) => !told.some((other) => other.includes(text))) ?? order[0]!;
  return `${opening} ${rng.pick(TELLINGS[subject])(where)}`;
}

// Names in the static.

/** One name in this many is that of somebody who left a log near by, if anybody did. */
const KNOWN_NAME = 4;
/** The names read out near a beacon, one by one. The same for everyone who listens there, from the first. */
export function nameInStatic(seed: number, system: string, n: number, writers: readonly string[] = []): string {
  const rng = rngFor('static', seed, `${system}|${n}`);
  return writers.length > 0 && n % KNOWN_NAME === KNOWN_NAME - 1 ? rng.pick(writers) : personName(rng);
}
/** One in this many is that of whoever is listening, if it may be at all: see StaticEar. */
export const OWN_NAME = 50;
export const callsYou = (seed: number, player: string, n: number): boolean => rngFor('calls', seed, `${player}|${n}`).int(OWN_NAME) === 0;
