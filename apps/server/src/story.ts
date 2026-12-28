import {
  ABOUT_MS,
  FIND_CHANCE,
  FRAGMENTS,
  HOLD_AGREED,
  HOLD_MOST,
  HOLD_MS,
  SECRET_MS,
  isFragment,
  meantFor,
  noWeights,
  paced,
  sourceOf,
  sourceOfFragment,
  type Ending,
  type Find,
  type Season,
} from '@galaxy/shared';
import type { SavedStory } from './store.ts';

// The bookkeeping of a season's story: who knows which fragment, who may yet
// find which, and how holding the Heart adds up. What comes of it in the
// galaxy is up to the world.

const newSeason = (now: number, lasts: number | null): Season => ({ n: 1, after: null, startedAt: now, endsAt: lasts === null ? null : now + lasts, published: [], heart: null, over: null, home: null });

export class Story {
  readonly state: SavedStory;
  private readonly seed: number;
  private readonly pace: number;

  /** `lasts` is how long a season goes on at the most, or null for as long as it takes. `down` is how long the server was not running. */
  constructor(saved: SavedStory | null, seed: number, pace: number, now: number, lasts: number | null, down = 0) {
    this.seed = seed;
    this.pace = pace;
    this.state = saved ?? { season: newSeason(now, lasts), found: {}, firstAt: {}, seen: {}, away: [], waveAt: 0, heldMs: 0 };
    const { season } = this.state;
    if (season.endsAt === null) season.endsAt = lasts === null ? null : season.startedAt + lasts;
    if (lasts === null) season.endsAt = null;
    this.putOff(down);
  }

  get season(): Season {
    return this.state.season;
  }

  /** Nobody can play while the server is down, so nothing is any nearer for it. */
  putOff(ms: number): void {
    const { season } = this.state;
    if (season.endsAt !== null && !season.over) season.endsAt += ms;
    if (season.over) season.over.nextAt += ms;
    if (this.state.waveAt > 0) this.state.waveAt += ms;
    for (const fragment of Object.keys(this.state.firstAt)) this.state.firstAt[fragment]! += ms;
  }

  /** Whether a player has been here lately enough to be counted on. */
  about(player: string, now: number): boolean {
    return now - (this.state.seen[player] ?? -Infinity) < ABOUT_MS;
  }

  isPublic(fragment: number): boolean {
    return this.season.published.some((other) => other.fragment === fragment);
  }

  knows(player: string, fragment: number): boolean {
    return this.isPublic(fragment) || (this.state.found[player]?.includes(fragment) ?? false);
  }

  /** What a player knows that not everyone does. */
  knownTo(player: string): number[] {
    return (this.state.found[player] ?? []).filter((fragment) => !this.isPublic(fragment));
  }

  /**
   * Whether a player could come on a fragment: one that is meant for them, or
   * for nobody else who is about, or that somebody has kept to themselves for long.
   */
  within(player: string, fragment: number, now: number): boolean {
    const others = Object.keys(this.state.seen).filter((id) => id !== player && this.about(id, now));
    const meant = (id: string) => meantFor(this.seed, this.season.n, id, fragment, others.length + 1);
    const first = this.state.firstAt[fragment];
    return meant(player) || !others.some(meant) || (first !== undefined && now - first >= paced(SECRET_MS, this.pace));
  }

  /** The fragment a player finds in something, if there is one there for them. */
  search(player: string, find: Find, now: number, random: () => number): number | null {
    if (this.season.heart || this.season.over || random() >= FIND_CHANCE[find]) return null;
    const open = Array.from({ length: FRAGMENTS }, (_, id) => id).filter((id) => !this.knows(player, id) && this.within(player, id, now));
    const likely = open.filter((id) => sourceOfFragment(id) === sourceOf(find));
    // With nothing left of the kind it usually holds, it may still hold something else.
    const list = likely.length > 0 ? likely : random() < 0.5 ? open : [];
    return list[Math.floor(random() * list.length)] ?? null;
  }

  learn(player: string, fragment: number, now: number): boolean {
    if (this.knows(player, fragment)) return false;
    (this.state.found[player] ??= []).push(fragment);
    this.state.firstAt[fragment] ??= now;
    return true;
  }

  /** Adds a step of one side having the Heart to itself, or nobody. Returns whether that is news to anyone. */
  hold(by: Ending | null, ms: number): boolean {
    const heart = this.season.heart!;
    const changed = heart.holding !== by;
    if (changed) this.state.heldMs = 0;
    heart.holding = by;
    if (by === null || heart.held[by] >= HOLD_MOST) return changed;
    this.state.heldMs += ms;
    if (this.state.heldMs < paced(HOLD_MS, this.pace)) return changed;
    this.state.heldMs = 0;
    heart.held[by]++;
    return true;
  }

  /** Whether everyone who is about is of one mind, and has shown it by holding the Heart. */
  agreed(now: number, players: Iterable<string>): boolean {
    const heart = this.season.heart!;
    const about = [...players].filter((id) => this.about(id, now));
    const [first] = about;
    const ending = first === undefined ? undefined : heart.backed[first];
    return ending !== undefined && about.every((id) => heart.backed[id] === ending) && heart.held[ending] >= HOLD_AGREED;
  }

  openHeart(signal: string): void {
    this.season.heart = { signal, backed: {}, held: noWeights(), holding: null };
    this.state.waveAt = 0;
    this.state.heldMs = 0;
  }

  /** Forgets a player who has left for good. */
  forget(player: string): void {
    delete this.state.found[player];
    delete this.state.seen[player];
    this.state.away = this.state.away.filter((id) => id !== player);
    const { heart, over } = this.season;
    if (heart) delete heart.backed[player];
    if (over) over.ready = over.ready.filter((id) => id !== player);
  }
}

/** Fragments a save says are known, with anything that is not one left out. */
export const readFound = (found: Record<string, number[]>, players: ReadonlySet<string>): Record<string, number[]> =>
  Object.fromEntries(Object.entries(found).filter(([id]) => players.has(id)).map(([id, list]) => [id, list.filter(isFragment)]));
