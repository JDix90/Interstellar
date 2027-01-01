import type { BotKind } from './bots.ts';
import type { Livery } from './livery.ts';
import type { RelicPower } from './relics.ts';

// Six pilots played by the computer who are somebody: each has a name, a way of
// playing and things they care about, and remembers what every other pilot has
// done to them or where they could hear of it. That is their regard. It decides
// whom they ally with, whom they come to the help of and against whom they bear
// a grudge. They follow every rule that others do. What they write is in
// letters.ts, and how they think in bots.ts on the server.

export const CHARACTER_IDS = ['halloran', 'ione', 'tamsin', 'quill', 'vesper', 'marrow'] as const;
export type CharacterId = (typeof CHARACTER_IDS)[number];
export const isCharacterId = (value: unknown): value is CharacterId => CHARACTER_IDS.includes(value as CharacterId);

/** What somebody has done that changes how a character thinks of them. */
export type DeedKind =
  /** Helped hold a system of theirs, or saved a freighter of theirs. */
  | 'helped' | 'freighter'
  /** Came when they had said they would, or did not. */
  | 'kept' | 'failed'
  /** Let them read a relic, or would not. */
  | 'shared' | 'shut'
  /** Destroyed a ship of theirs, or took a system or a relic from them. */
  | 'ship' | 'system' | 'relic'
  /** Paid raiders to go for them, or broke an alliance with them. */
  | 'paid' | 'broke'
  /** Beat them off a system of their own, which some think the better of them for. */
  | 'stood'
  // What was done to others, or to nobody, and heard of.
  | 'hired' | 'cruel' | 'turned' | 'joined' | 'faithless' | 'rescue' | 'carried' | 'learnt' | 'called' | 'bargain';

/** What each thing done to a character does to their regard. */
export const REGARD: Partial<Record<DeedKind, number>> = { helped: 25, kept: 15, shared: 15, freighter: 10, failed: -5, ship: -5, system: -30, paid: -35, broke: -40, relic: -40 };
/** The most that ships destroyed in one fight count for, and how long one lasts. */
export const SHIPS_AT_MOST = -20;
export const ONE_FIGHT_MS = 10 * 60_000;
/** Good that is only heard of counts once in this long, however often it is done. */
export const HEARD_AGAIN_MS = 3_600_000;

export interface Character {
  id: CharacterId;
  name: string;
  kind: BotKind;
  color: string;
  livery: Livery;
  /** Who they are, for an admin. */
  text: string;
  /** What counts double with them. */
  hates: readonly DeedKind[];
  /** What matters to them although it is not done to them, and how much. */
  hears: Partial<Record<DeedKind, number>>;
  /** Whether they go after relics. */
  relics?: true;
}

export const CHARACTERS: Record<CharacterId, Character> = {
  halloran: {
    id: 'halloran', name: 'Halloran', kind: 'settler', color: '#e0b25c', livery: { hull: 'bone', trim: 'amber', mark: 'bands', fins: 'none' },
    text: 'Builds, trades and keeps accounts. Cannot stand anyone who pays raiders.',
    hates: ['paid'], hears: { hired: -10, carried: 3 },
  },
  ione: {
    id: 'ione', name: 'Ione', kind: 'explorer', color: '#8fd0ff', livery: { hull: 'survey', trim: 'ice', mark: 'plain', fins: 'crest' },
    text: 'Goes after signals and relics, and wants to read all five.',
    hates: ['shut', 'relic'], hears: { shut: -5, learnt: 10 }, relics: true,
  },
  tamsin: {
    id: 'tamsin', name: 'Tamsin', kind: 'conqueror', color: '#ff6b6b', livery: { hull: 'oxide', trim: 'signal', mark: 'stripe', fins: 'blades' },
    text: 'Takes systems, and says so first. Cannot stand a broken word.',
    hates: ['broke', 'failed'], hears: { stood: 10, faithless: -10 }, relics: true,
  },
  quill: {
    id: 'quill', name: 'Quill', kind: 'settler', color: '#8fe08a', livery: { hull: 'teal', trim: 'lime', mark: 'twin', fins: 'none' },
    text: 'Lives close to the free peoples. Cannot stand those who rule by fear or turn on friends.',
    hates: ['broke'], hears: { cruel: -15, turned: -20, joined: 5 },
  },
  vesper: {
    id: 'vesper', name: 'Vesper', kind: 'explorer', color: '#b99cff', livery: { hull: 'indigo', trim: 'violet', mark: 'tips', fins: 'twin' },
    text: 'Lost everything to the Tide once, and stands beside friends it comes for.',
    hates: ['failed'], hears: { rescue: 10, called: -30 },
  },
  marrow: {
    id: 'marrow', name: 'Marrow', kind: 'conqueror', color: '#d99a6c', livery: { hull: 'void', trim: 'gold', mark: 'checks', fins: 'twin' },
    text: 'Bargains with anyone, raiders too, and allies only until the next Tide.',
    hates: ['failed', 'broke'], hears: { bargain: 5 }, relics: true,
  },
};

/** The first of a kind who is not in the galaxy yet, and whose name nobody there has, if there is one. */
export const nextCharacter = (kind: BotKind, there: readonly { name: string; character: CharacterId | null }[]): CharacterId | null =>
  CHARACTER_IDS.find((id) => CHARACTERS[id].kind === kind && !there.some(({ name, character }) => character === id || name === CHARACTERS[id].name)) ?? null;
export const characterNamed = (name: string): CharacterId | null => CHARACTER_IDS.find((id) => CHARACTERS[id].name === name) ?? null;

/** Something one of them remembers of somebody. */
export interface Memory {
  deed: DeedKind;
  at: number;
  system: string | null;
  worth: number;
  /** For a relic, which. */
  relic?: RelicPower;
}
/** How many they remember of each pilot. */
export const MEMORIES_KEPT = 8;

/** What one thing does to a character's regard, given what they remember already. */
export function worthOf(who: CharacterId, deed: DeedKind, at: number, system: string | null, memories: readonly Memory[]): number {
  const { hates, hears } = CHARACTERS[who];
  const worth = (REGARD[deed] ?? hears[deed] ?? 0) * (hates.includes(deed) ? 2 : 1);
  // Being beaten off is only as good as the fight, however many ships went in it.
  if (deed === 'stood' && memories.some((memory) => memory.deed === 'stood' && memory.system === system && at - memory.at < ONE_FIGHT_MS)) return 0;
  if (worth > 0 && REGARD[deed] === undefined && deed !== 'stood' && memories.some((memory) => memory.deed === deed && at - memory.at < HEARD_AGAIN_MS)) return 0;
  if (deed !== 'ship') return worth;
  const spent = memories.filter((memory) => memory.deed === 'ship' && memory.system === system && at - memory.at < ONE_FIGHT_MS).reduce((sum, memory) => sum + memory.worth, 0);
  return Math.min(0, Math.max(worth, SHIPS_AT_MOST - spent));
}

export const clampRegard = (value: number): number => Math.min(100, Math.max(-100, value));
/** What is long past matters less: half of it is gone after this much play. */
export const REGARD_HALVES_MS = 5 * 3_600_000;
export const fadeRegard = (value: number, ms: number): number => value * 0.5 ** (ms / REGARD_HALVES_MS);

export type Feeling = 'friend' | 'friendly' | 'neutral' | 'wary' | 'grudge';
export const FRIEND_FROM = 40;
export const FRIENDLY_FROM = 15;
export const WARY_FROM = -25;
export const GRUDGE_FROM = -50;
/** Where they stand once a grudge has been acted on or has run out, which is wary for a few hours yet, and once amends are made. */
export const AFTER_GRUDGE = -35;
export const AFTER_AMENDS = -10;

export const feelingOf = (value: number, grudge = false): Feeling =>
  grudge ? 'grudge' : value >= FRIEND_FROM ? 'friend' : value >= FRIENDLY_FROM ? 'friendly' : value <= GRUDGE_FROM ? 'grudge' : value <= WARY_FROM ? 'wary' : 'neutral';

export const FEELING_NAME: Record<Feeling, string> = { friend: 'Friend', friendly: 'Friendly', neutral: 'Neutral', wary: 'Wary', grudge: 'Grudge' };

/** Why a character thinks of a player as they do: what has weighed most with them, of what they remember, that way. */
export function reasonFor(feeling: Feeling, memories: readonly Memory[], place: (system: string) => string): string | null {
  if (feeling === 'neutral') return null;
  const good = feeling === 'friend' || feeling === 'friendly';
  const [most] = memories.filter(({ worth }) => (good ? worth > 0 : worth < 0)).sort((a, b) => Math.abs(b.worth) - Math.abs(a.worth) || b.at - a.at);
  return most ? because(most, place) : null;
}

function because({ deed, system }: Memory, place: (system: string) => string): string {
  const at = system === null ? '' : ` at ${place(system)}`;
  const it = system === null ? 'a system' : place(system);
  switch (deed) {
    case 'helped': return `You helped hold ${it}.`;
    case 'freighter': return `You saved a freighter${at}.`;
    case 'kept': return 'You came when you said you would.';
    case 'failed': return 'You said you would come, and did not.';
    case 'shared': return 'You let them read a relic.';
    case 'shut': return 'You keep a relic shut away.';
    case 'ship': return `You destroyed ships of theirs${at}.`;
    case 'system': return `You took ${it} from them.`;
    case 'relic': return 'You took a relic from them.';
    case 'paid': return `You paid raiders to go for ${it}.`;
    case 'broke': return 'You broke your alliance.';
    case 'stood': return `You beat them off${at}.`;
    case 'hired': return 'You pay raiders to go for others.';
    case 'cruel': return 'You rule by fear.';
    case 'turned': return `You turned on friends${at}.`;
    case 'joined': return `The people of ${it} chose to join you.`;
    case 'faithless': return 'You broke your word to another pilot.';
    case 'rescue': return `You saved ${it} from the Tide.`;
    case 'carried': return 'You look after freighters.';
    case 'learnt': return 'You know a relic’s whole story.';
    case 'called': return 'You called the Tide.';
    case 'bargain': return 'You came to terms with raiders.';
  }
}

/** What a character thinks of a player, as that player is told. */
export interface Regard {
  /** The character, by the id of their pilot. */
  from: string;
  feeling: Feeling;
  why: string | null;
}

/** How long there is between being told of a grudge and anything coming of it, and how long after that it runs out. */
export const GRUDGE_NOTICE_MS = 10 * 60_000;
export const GRUDGE_LASTS_MS = 3 * 3_600_000;
/** How long an alliance with somebody who only allies until the next Tide lasts if no Tide comes. */
export const PACT_LASTS_MS = 6 * 3_600_000;

/** How many steps at most from what they hold characters go to help a friend, to settle a score or for a relic. */
export const ERRAND_STEPS = 6;

/** When characters begin to go after relics, with how many systems and ships, and how many relics they have between them at the most. */
export const RELIC_HUNT_FROM_MS = 2 * 3_600_000;
export const RELIC_HUNT_SYSTEMS = 5;
export const RELIC_HUNT_SHIPS = 8;
export const RELICS_BETWEEN = 2;
