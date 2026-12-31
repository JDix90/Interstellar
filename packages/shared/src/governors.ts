import { createRng, hashString, type Rng } from './rng.ts';
import type { Price, Stock, Work } from './works.ts';
import { WORK_YIELDS, inAction } from './works.ts';

// Governors: people who run a system for a pilot. Each has one strength, which
// is something that system (or its holder) can do only while they are there,
// and one creed, which decides what pleases them. Now and then one of them
// brings a dilemma, a choice between two ways out that each cost something.
// How they feel about their pilot is their loyalty; without any, they leave and
// take the system with them. A rival who takes the system takes them captive.
//
// Beside those who offer to serve there is always one who would rule: they get
// more out of a system than its people would give, and the people come to hate
// their pilot for it (see unrest.ts). What they bring they bring only while
// their pilot is there to see it, and none of them would do for a capital.
//
// Everything here is the same for the server and the map, down to who can be
// appointed where: nobody has to be sent a list of strangers.

export const GOVERNOR_STRENGTHS = ['builder', 'marshal', 'envoy', 'mender', 'pathfinder'] as const;
/** The strengths of those who rule by fear. */
export const CRUEL_STRENGTHS = ['taskmaster', 'pressganger', 'enforcer'] as const;
export type CruelStrength = (typeof CRUEL_STRENGTHS)[number];
export type GovernorStrength = (typeof GOVERNOR_STRENGTHS)[number] | CruelStrength;
export const isCruel = (strength: GovernorStrength): strength is CruelStrength => (CRUEL_STRENGTHS as readonly string[]).includes(strength);
export const CREEDS = ['people', 'strength', 'wealth'] as const;
export type Creed = (typeof CREEDS)[number];

export interface Governor {
  id: string;
  name: string;
  owner: string;
  /** The system they run. Null while they wait at court for one, or are held captive. */
  at: string | null;
  strength: GovernorStrength;
  creed: Creed;
  /** 0 to 100. */
  loyalty: number;
  /** The pilot who holds them captive, or null. */
  captor: string | null;
  /** The choice they have brought, and how long it waits, or null. */
  dilemma: { kind: DilemmaKind; until: number } | null;
  /** When they break away, or null if their loyalty is not gone. */
  leavesAt: number | null;
  /** When what they are good at begins to tell where they are: sent from one system to another, they need time to get there. */
  startsAt: number;
  /** For a press-ganger, how far they are towards the next crew, of PRESS_TURNS. */
  pressed?: number;
}

/** What a player is told of a governor. How content they are and what they ask is known only to whoever they serve, or who holds them. */
export const governorSeenBy = (governor: Governor, player: string | null): Governor =>
  player !== null && (governor.owner === player || governor.captor === player) ? governor : { ...governor, creed: 'people', loyalty: MAX_LOYALTY, dilemma: null, leavesAt: null, pressed: undefined };

/** Systems held for each governor, and the most governors of all. */
export const SYSTEMS_EACH = 3;
export const MOST_GOVERNORS = 5;
export const governorsFor = (systems: number): number => Math.min(MOST_GOVERNORS, Math.floor(systems / SYSTEMS_EACH));

export const APPOINT_COST = 100;
export const START_LOYALTY = 55;
export const MAX_LOYALTY = 100;
/** Below this a governor is wavering: the interface warns, and a captor can win them over. */
export const WAVERING = 40;
/** A gift from their pilot, and what it does. */
export const REWARD_COST = 100;
export const REWARD_LOYALTY = 10;
export const RANSOM = 200;

/** What changes how loyal a governor is, besides the choices made. */
export const LOYALTY = { pleased: 15, displeased: -15, heard: 3, ignored: -10, dark: -10, damaged: -10, saved: 10, ransomed: 15 } as const;

/** How long a governor whose loyalty is gone waits before breaking away. All of these are stretched by the game's pace. */
export const LAST_WARNING_MS = 3 * 60_000;
/** How long a dilemma waits for an answer, and how long after one the next comes. */
export const DILEMMA_MS = 5 * 60_000;
export const DILEMMA_GAP = { soonest: 3 * 60_000, latest: 5 * 60_000 };

/** How long a governor sent to another system takes to be of use there. */
export const POSTING_MS = 3 * 60_000;

/** What a strength does, as shares of the usual time or price. */
export const BUILDER_TIME = 0.5;
export const MARSHAL_TIME = 1 / 3;
export const MENDER_TIME = 1 / 3;
export const ENVOY_PRICE = 0.5;

/** What a taskmaster gets out of what is built in their system, and what its cities eat, as shares of the usual. */
export const DRIVEN_YIELD = 2;
export const DRIVEN_HUNGER = 2;
/** What the cities of a press-ganger's system still pay, and how many turns of UNREST_EVERY_MS each crew takes them. */
export const PRESSED_PAY = 0.5;
export const PRESS_TURNS = 5;
/** What free peoples near a system think less of whoever has it ruled by fear. It never makes an enemy of them, or ends an alliance. */
export const CRUEL_TRUST = 5;
export const CRUEL_STEPS = 2;

export const STRENGTH_INFO: Record<GovernorStrength, { name: string; text: string }> = {
  builder: { name: 'Builder', text: 'Everything built in their system takes half as long.' },
  marshal: { name: 'Marshal', text: 'Their system replaces lost wardens three times as fast, and its batteries mend by themselves.' },
  envoy: { name: 'Envoy', text: 'Allied peoples everywhere ask half as much to join you.' },
  mender: { name: 'Mender', text: 'What is damaged in their system is working again three times as soon.' },
  pathfinder: { name: 'Pathfinder', text: "Raiders never find their system's freighter." },
  taskmaster: { name: 'Taskmaster', text: 'Mines, farms and skimmers in their system make twice as much.' },
  pressganger: { name: 'Press-ganger', text: 'Every so often a crew is pressed into service: a free Cutter, while your fleet has room.' },
  enforcer: { name: 'Enforcer', text: 'A restless system never rises while they run it.' },
};
/** What each of those who rule by fear costs. */
export const CRUEL_COST: Record<CruelStrength, string> = {
  taskmaster: 'Its cities eat twice as much, and its people grow to hate you.',
  pressganger: 'Its cities cannot grow and pay half, and its people grow to hate you.',
  enforcer: 'Its anger builds unseen, and breaks out when they leave.',
};
export const CREED_INFO: Record<Creed, { name: string; text: string }> = {
  people: { name: 'People first', text: 'Kindness pleases them.' },
  strength: { name: 'Strength first', text: 'Firmness pleases them.' },
  wealth: { name: 'Wealth first', text: 'Profit pleases them.' },
};

// Who can be appointed.

/** Strangers offering to serve change this often, stretched by the game's pace. */
const COURT_MS = 10 * 60_000;
export const courtTurn = (now: number, pace: number): number => Math.floor(now / (COURT_MS * pace));

export interface Candidate {
  name: string;
  strength: GovernorStrength;
  creed: Creed;
}

const FIRST = ['Ilse', 'Oren', 'Tavi', 'Maro', 'Senna', 'Brec', 'Yusra', 'Kellan', 'Dov', 'Amira', 'Pell', 'Rhosyn', 'Ivo', 'Nadir', 'Quill', 'Hesper', 'Joss', 'Edda', 'Corin', 'Vesna', 'Anselm', 'Ondine', 'Tibor', 'Sabe'];
const LAST = ['Varga', 'Tolland', 'Aske', 'Merrow', 'Quist', 'Dunmore', 'Okoye', 'Halloran', 'Reyes', 'Lindqvist', 'Sorrel', 'Achterberg', 'Nakai', 'Fenwick', 'Castellane', 'Brandt', 'Osei', 'Winter', 'Marchetti', 'Thorne', 'Ibarra', 'Calloway', 'Novak', 'Hale'];

/** Somebody's name. */
export const personName = (rng: Rng): string => `${FIRST[rng.int(FIRST.length)]} ${LAST[rng.int(LAST.length)]}`;

/** The three people who would run a system for a player just now, each with a different strength. */
export function candidatesAt(seed: number, player: string, system: string, turn: number): Candidate[] {
  const rng = createRng((hashString(`court|${player}|${system}|${turn}`) ^ seed) >>> 0);
  const strengths = [...GOVERNOR_STRENGTHS];
  return Array.from({ length: 3 }, () => ({
    name: personName(rng),
    strength: strengths.splice(rng.int(strengths.length), 1)[0]!,
    creed: CREEDS[rng.int(CREEDS.length)]!,
  }));
}

/** The one beside them who would rule it by fear. An enforcer is only of use where people are restless, and there they are the likeliest to come. */
export function tyrantAt(seed: number, player: string, system: string, turn: number, restless: boolean): Candidate {
  const rng = createRng((hashString(`tyrant|${player}|${system}|${turn}|${restless}`) ^ seed) >>> 0);
  const name = personName(rng);
  const strength = restless && rng.int(2) === 0 ? 'enforcer' : rng.int(2) === 0 ? 'taskmaster' : 'pressganger';
  return { name, strength, creed: rng.int(2) === 0 ? 'strength' : 'wealth' };
}

// Dilemmas.

export const DILEMMA_KINDS = ['strike', 'refugees', 'offer', 'deserters', 'festival', 'guns', 'hoard', 'spy', 'fever', 'smugglers'] as const;
export type DilemmaKind = (typeof DILEMMA_KINDS)[number];

/** Things a choice does besides paying or costing. */
export type Upshot =
  /** One mine, farm or skimmer stops until it mends. */
  | 'stoppage'
  /** So does the largest city. */
  | 'quarantine'
  /** A Cutter joins the fleet, if it has room. */
  | 'cutter'
  /** Another battery goes up, if there is room. */
  | 'battery'
  /** The pilot learns what every signal is. */
  | 'readings'
  /** Even odds of getting WAGER_WON, or nothing. */
  | 'wager';

export interface Choice {
  label: string;
  /** What it means, before what it costs and brings. */
  text: string;
  costs?: Partial<Price>;
  brings?: Partial<Price>;
  upshot?: Upshot;
  pleases: Creed;
  displeases: Creed;
}

export const WAGER_WON: Partial<Stock> = { ore: 100, fuel: 100 };

export const DILEMMAS: Record<DilemmaKind, { title: string; text: string; choices: readonly [Choice, Choice] }> = {
  strike: {
    title: 'The workers have downed tools',
    text: 'They want better pay, and will not work until they have an answer.',
    choices: [
      { label: 'Pay them', text: 'Work goes on.', costs: { credits: 80 }, pleases: 'people', displeases: 'wealth' },
      { label: 'Send in the guards', text: 'One works stands idle for a while.', upshot: 'stoppage', pleases: 'strength', displeases: 'people' },
    ],
  },
  refugees: {
    title: 'Refugees are asking for shelter',
    text: 'A hundred families have come in on failing ships. They have nothing with them.',
    choices: [
      { label: 'Take them in', text: 'They have to be fed.', costs: { food: 40 }, pleases: 'people', displeases: 'wealth' },
      { label: 'Send them on', text: 'Their ships need fuel to leave.', costs: { fuel: 20 }, pleases: 'strength', displeases: 'people' },
    ],
  },
  offer: {
    title: 'A trader has a doubtful offer',
    text: 'A sealed hold, going cheap, and no questions answered. It may be full of ore and fuel, or of nothing.',
    choices: [
      { label: 'Buy it unseen', text: 'Even odds of 100 ore and 100 fuel.', costs: { credits: 70 }, upshot: 'wager', pleases: 'wealth', displeases: 'strength' },
      { label: 'Turn them out', text: 'It costs nothing, and wins nothing.', pleases: 'strength', displeases: 'wealth' },
    ],
  },
  deserters: {
    title: 'A raider crew wants to surrender',
    text: 'They have had enough of their den, and offer you their ship. There is a price on their heads.',
    choices: [
      { label: 'Give them a berth', text: 'A Cutter joins your fleet, if there is room.', costs: { credits: 40 }, upshot: 'cutter', pleases: 'people', displeases: 'strength' },
      { label: 'Collect the bounty', text: 'They will not be seen again.', brings: { credits: 80 }, pleases: 'strength', displeases: 'people' },
    ],
  },
  festival: {
    title: 'The city wants its festival',
    text: 'It has been held every year anyone remembers. This year the stores are low.',
    choices: [
      { label: 'Pay for it', text: 'The whole city turns out.', costs: { credits: 40, food: 20 }, pleases: 'people', displeases: 'strength' },
      { label: 'Sell the stores', text: 'There is no festival.', brings: { credits: 40 }, pleases: 'wealth', displeases: 'people' },
    ],
  },
  guns: {
    title: 'The watch wants new guns',
    text: 'Your governor has plans for another battery, and a smith who will build it for the ore alone.',
    choices: [
      { label: 'Give them the ore', text: 'Another battery goes up.', costs: { ore: 60 }, upshot: 'battery', pleases: 'strength', displeases: 'people' },
      { label: 'Sell the plans', text: 'Someone will want them.', brings: { credits: 50 }, pleases: 'wealth', displeases: 'strength' },
    ],
  },
  hoard: {
    title: 'A hoard has been found',
    text: 'Diggers have broken into a storehouse from before the first Tide. Everyone has an idea whose it is.',
    choices: [
      { label: 'Share it out', text: 'Every household gets some, and the rest is yours.', brings: { food: 50 }, pleases: 'people', displeases: 'strength' },
      { label: 'Sell it all', text: 'It fetches a good price.', brings: { credits: 90 }, pleases: 'wealth', displeases: 'people' },
    ],
  },
  spy: {
    title: 'A spy has been caught',
    text: 'They have been selling what the galaxy says to itself, and would sell it to you.',
    choices: [
      { label: 'Buy what they know', text: 'You learn what every signal on the map is.', costs: { credits: 60 }, upshot: 'readings', pleases: 'wealth', displeases: 'strength' },
      { label: 'Make an example', text: 'The trial is public, and short.', costs: { credits: 20 }, pleases: 'strength', displeases: 'people' },
    ],
  },
  fever: {
    title: 'There is fever in the city',
    text: 'It can be treated, at a price, or shut in until it burns out.',
    choices: [
      { label: 'Send medicine', text: 'The city stays open.', costs: { credits: 90 }, pleases: 'people', displeases: 'wealth' },
      { label: 'Close the city', text: 'The largest city does nothing for a while.', upshot: 'quarantine', pleases: 'strength', displeases: 'people' },
    ],
  },
  smugglers: {
    title: 'Smugglers are using your port',
    text: 'They have offered your governor a share to look away.',
    choices: [
      { label: 'Take the share', text: 'Nobody has seen anything.', brings: { credits: 70 }, pleases: 'wealth', displeases: 'strength' },
      { label: 'Hunt them down', text: 'Patrols burn fuel.', costs: { fuel: 25 }, pleases: 'strength', displeases: 'wealth' },
    ],
  },
};

/** What could happen at a system, going by what is built there and how well it is defended. */
export function dilemmasAt(works: readonly Work[], roomForGuns: boolean): DilemmaKind[] {
  const working = works.some((work) => WORK_YIELDS[work.kind] !== null && inAction(work));
  const city = works.some((work) => work.kind === 'city' && inAction(work));
  return DILEMMA_KINDS.filter((kind) => (kind === 'strike' ? working : kind === 'fever' || kind === 'festival' ? city : kind === 'guns' ? roomForGuns : true));
}

/** What a choice does to a governor's loyalty, by their creed. */
export const moodAfter = ({ pleases, displeases }: Choice, creed: Creed): number => (creed === pleases ? LOYALTY.pleased : creed === displeases ? LOYALTY.displeased : LOYALTY.heard);

