import {
  AFTER_AMENDS, AFTER_GRUDGE, ANSWERS, ANSWER_MS, CHARACTERS, COSTS, FRIENDLY_FROM, FRIEND_FROM, GRUDGE_FROM, GRUDGE_LASTS_MS, GRUDGE_NOTICE_MS, LETTERS_KEPT, LETTER_STALE_MS, MEMORIES_KEPT,
  KEPT_BACK_MS, PACT_LASTS_MS, PROMISE_MS, THREATS, TOPIC_RANK, WARY_FROM,
  canAnswer, canWrite, clampRegard, fadeRegard, feelingOf, grievance, letterText, mayWrite, pressing, quietPrice, reasonFor, relicKind, worthOf,
  type CharacterId, type DeedKind, type Feeling, type Letter, type Regard, type RelicPower, type Topic, type Words,
} from '@galaxy/shared';
import type { Grudge, SavedLetter, SavedRegard, Store } from './store.ts';

// What the characters among the computer's pilots think of everybody else, and
// what they write. The world says what has been done, and by whom; how they act
// on it is in bots.ts. Nothing here gives an order.

/** Somebody a character might write to, and what about. */
export interface Draft {
  from: string;
  topic: Topic;
  system: string | null;
  at: number;
  words?: Words;
  price?: number;
  /** Until when it can be answered, where that is not as long as usual. */
  until?: number;
}

/** What the characters have to know of the galaxy, and can have happen in it. */
export interface Host {
  random: () => number;
  store: Pick<Store, 'saveRegard' | 'saveLetter' | 'deleteLetter'>;
  characterOf: (id: string) => CharacterId | null;
  /** Everyone who is one of them. */
  characters: () => string[];
  /** The people who are here now, and since when they have been in the galaxy. */
  people: () => { id: string; since: number }[];
  isPerson: (id: string) => boolean;
  nameOf: (id: string) => string;
  placeName: (system: string) => string;
  held: (id: string) => number;
  /** Whether nothing is going on that a letter would be in the way of. */
  calm: (id: string) => boolean;
  /** What a character could ask of somebody, or offer them, as things are. */
  openings: (from: string, to: string) => Draft[];
  /** The relic somebody has that a character would come for, if there is one they could. */
  prize: (from: string, of: string) => { relic: RelicPower; system: string } | null;
  /** Whether a character could do anything to somebody, and would: nobody goes for who is new, small or out of reach. */
  within: (from: string, of: string) => boolean;
  offer: (from: string, to: string) => void;
  onLetter: (player: string, letter: Letter) => void;
  onRegard: (player: string, regard: Regard) => void;
  /** Ends an alliance between two of them, if they have one. */
  lapse: (from: string, to: string, t: number) => void;
  /** Tells a player something in passing. */
  say: (player: string, text: string) => void;
}

/** How often they look up from what they are doing. */
const LOOK_MS = 5000;
/** How often what has faded is written down. */
const KEEP_MS = 5 * 60_000;
/** About how long after they could a character asks for something, when nothing has happened to write about. */
const ASKS_AFTER_MS = 10 * 60_000;
/** How long before the same thing is asked again. */
const ASKED_MS = 6 * 3_600_000;

const key = (who: string, pilot: string) => `${who}|${pilot}`;

export class Characters {
  private readonly regards = new Map<string, SavedRegard>();
  private readonly letters = new Map<string, Letter[]>();
  /** What has happened that somebody could be written to about. */
  private readonly drafts = new Map<string, Draft[]>();
  /** What each player was last told of each of them, so that they are told of changes only. */
  private readonly told = new Map<string, string>();
  private readonly host: Host;
  private due = 0;
  private seen = 0;
  private keepDue = 0;

  constructor(host: Host, saved: { regards: readonly SavedRegard[]; letters: readonly SavedLetter[] }) {
    this.host = host;
    for (const regard of saved.regards) this.regards.set(key(regard.player, regard.pilot), { ...regard, memories: [...regard.memories] });
    for (const { player, ...letter } of saved.letters) this.letters.set(player, [...(this.letters.get(player) ?? []), letter]);
  }

  // What they think.

  feeling(who: string, pilot: string): Feeling {
    const regard = this.regards.get(key(who, pilot));
    return regard ? feelingOf(regard.value, regard.grudge?.toldAt != null) : 'neutral';
  }

  value(who: string, pilot: string): number {
    return this.regards.get(key(who, pilot))?.value ?? 0;
  }

  /** What every one of them thinks of a player, as that player is told. */
  regardsFor(pilot: string): Regard[] {
    return this.host.characters().map((who) => this.shown(who, pilot));
  }

  private shown(who: string, pilot: string): Regard {
    const feeling = this.feeling(who, pilot);
    return { from: who, feeling, why: reasonFor(feeling, this.regards.get(key(who, pilot))?.memories ?? [], this.host.placeName) };
  }

  /** Something has been done to a character, which they know of. Nothing if it was done to somebody else. */
  did(deed: DeedKind, by: string, to: string | null, t: number, system: string | null = null, relic?: RelicPower): void {
    if (to === null || to === by) return;
    const who = this.host.characterOf(to);
    if (who) this.minds(to, who, deed, by, t, system, relic);
  }

  /** Something has been done that everyone hears of, and that some of them have a view on. */
  heard(deed: DeedKind, by: string, t: number, system: string | null = null, except: string | null = null): void {
    for (const id of this.host.characters()) {
      const who = this.host.characterOf(id)!;
      if (id !== by && id !== except && CHARACTERS[who].hears[deed] !== undefined) this.minds(id, who, deed, by, t, system);
    }
  }

  private minds(id: string, who: CharacterId, deed: DeedKind, by: string, t: number, system: string | null, relic?: RelicPower): void {
    const regard = this.regardOf(id, by);
    const worth = worthOf(who, deed, t, system, regard.memories);
    if (worth === 0) return;
    regard.value = clampRegard(regard.value + worth);
    // Ships lost in one fight are one thing to remember.
    const same = deed === 'ship' ? regard.memories.find((memory) => memory.deed === 'ship' && memory.system === system && memory.at === regard.memories.at(-1)?.at) : undefined;
    if (same) Object.assign(same, { worth: same.worth + worth });
    else regard.memories = [...regard.memories, { deed, at: t, system, worth, ...(relic && { relic }) }];
    // What weighed least goes first.
    if (regard.memories.length > MEMORIES_KEPT) {
      const least = regard.memories.slice(0, -1).reduce((a, b) => (Math.abs(b.worth) < Math.abs(a.worth) ? b : a));
      regard.memories = regard.memories.filter((memory) => memory !== least);
    }
    this.keep(regard);
    const topic = ABOUT[deed];
    if (topic && this.host.isPerson(by)) this.draft(by, { from: id, topic, system, at: t, ...(relic && { words: { relic: lower(relicKind(relic).name) } }) });
  }

  private regardOf(player: string, pilot: string): SavedRegard {
    let regard = this.regards.get(key(player, pilot));
    if (!regard) this.regards.set(key(player, pilot), (regard = { player, pilot, value: 0, memories: [], grudge: null, amends: 0, pact: null }));
    return regard;
  }

  private keep(regard: SavedRegard): void {
    this.host.store.saveRegard(regard);
    this.sayHow(regard.player, regard.pilot);
  }

  /** Tells a player what one of them thinks of them, if that is news. */
  private sayHow(who: string, pilot: string): void {
    if (!this.host.isPerson(pilot)) return;
    const shown = this.shown(who, pilot);
    const now = `${shown.feeling}|${shown.why}`;
    if (this.told.get(key(who, pilot)) === now) return;
    this.told.set(key(who, pilot), now);
    this.host.onRegard(pilot, shown);
  }

  // Grudges.

  /** Against whom a character can now do what they said they would. */
  dueGrudge(who: string, now: number): { pilot: string; act: Grudge['act'] } | null {
    for (const { player, pilot, grudge } of this.regards.values()) {
      if (player === who && grudge?.toldAt != null && now >= grudge.toldAt + GRUDGE_NOTICE_MS) return { pilot, act: grudge.act };
    }
    return null;
  }

  /** They have done it, and it is over between them. */
  acted(who: string, pilot: string): void {
    const regard = this.regards.get(key(who, pilot));
    if (!regard?.grudge) return;
    this.endGrudge(regard, AFTER_GRUDGE);
    const threat = this.lettersFor(pilot).reverse().find((letter) => letter.from === who && THREATS.has(letter.topic));
    const character = this.host.characterOf(who);
    if (threat && character) this.addTo(pilot, threat, letterText(character, 'over', threat.id));
  }

  private endGrudge(regard: SavedRegard, value: number): void {
    regard.grudge = null;
    regard.value = Math.max(regard.value, value);
    this.keep(regard);
  }

  /** What they would do about somebody they have had enough of. */
  private actOf(who: string, pilot: string): Grudge['act'] {
    const character = this.host.characterOf(who)!;
    if (CHARACTERS[character].relics && this.host.prize(who, pilot)) return 'take';
    return canWrite(character, 'raiders') ? 'raiders' : 'attack';
  }

  private tendGrudges(now: number): void {
    for (const regard of this.regards.values()) {
      const { player, pilot, grudge } = regard;
      if (!this.host.characterOf(player)) continue;
      if (grudge) {
        // Nobody is held to account for ever. What has faded before they were told of it is let go.
        if (grudge.toldAt === null ? regard.value > GRUDGE_FROM : now >= grudge.toldAt + GRUDGE_LASTS_MS) this.endGrudge(regard, grudge.toldAt === null ? regard.value : AFTER_GRUDGE);
        else if (grudge.toldAt === null && !this.host.isPerson(pilot)) this.tellOf(regard, now);
      } else if (regard.value <= GRUDGE_FROM) {
        const [why] = [...regard.memories].filter(({ worth }) => worth < 0).sort((a, b) => a.worth - b.worth);
        if (!why || !this.host.within(player, pilot)) continue;
        regard.grudge = { why, act: this.actOf(player, pilot), toldAt: null };
        this.keep(regard);
      }
    }
  }

  private tellOf(regard: SavedRegard, now: number): void {
    regard.grudge!.toldAt = now;
    regard.pact = null;
    this.keep(regard);
    // Nobody goes for somebody they are allied with.
    this.host.lapse(regard.player, regard.pilot, now);
  }

  // Letters.

  lettersFor(player: string): Letter[] {
    return [...(this.letters.get(player) ?? [])];
  }

  private draft(player: string, draft: Draft): void {
    const all = (this.drafts.get(player) ?? []).filter((other) => other.from !== draft.from || other.topic !== draft.topic);
    this.drafts.set(player, [...all, draft].slice(-12));
  }

  /** Something that a character would tell somebody of, if they have anything to say about it. */
  couldTell(player: string, draft: Draft): void {
    const who = this.host.characterOf(draft.from);
    if (who && canWrite(who, draft.topic) && this.host.isPerson(player)) this.draft(player, draft);
  }

  /** What somebody could be written to about now, the most pressing first. */
  private waiting(player: string, now: number): Draft[] {
    const drafts = (this.drafts.get(player) ?? []).filter(({ from, at, topic }) => now - at < LETTER_STALE_MS && this.host.characterOf(from) !== null && canWrite(this.host.characterOf(from)!, topic));
    this.drafts.set(player, drafts);
    // Whoever means to do something about it says that, and not that they mind.
    const grudges = [...this.regards.values()].filter(({ pilot, grudge, player: who }) => pilot === player && grudge !== null && this.host.characterOf(who) !== null);
    const angry = new Set(grudges.map(({ player: who }) => who));
    const busy = grudges.some(({ grudge }) => grudge!.toldAt !== null);
    const threats = busy ? [] : grudges.map(({ player: from, grudge }): Draft => {
      const prize = grudge!.act === 'take' ? this.host.prize(from, player) : null;
      const topic = grudge!.act === 'take' && !prize ? 'attack' : grudge!.act;
      return { from, topic, system: prize?.system ?? grudge!.why.system, at: now, words: { why: grievance(grudge!.why, this.host.placeName), ...(prize && { relic: lower(relicKind(prize.relic).name) }) } };
    });
    const events = [...threats, ...drafts.filter(({ from, topic }) => !angry.has(from) || topic === 'warning')];
    if (events.length > 0) return events.sort((a, b) => TOPIC_RANK[b.topic] - TOPIC_RANK[a.topic] || b.at - a.at);
    const writers = this.host.characters();
    if (writers.length === 0 || this.host.random() >= LOOK_MS / ASKS_AFTER_MS) return [];
    const had = this.letters.get(player) ?? [];
    const asked = had.filter(({ at }) => now - at < ASKED_MS);
    const last = had.some(({ at }) => now - at < KEPT_BACK_MS);
    return writers
      .filter((from) => !['wary', 'grudge'].includes(this.feeling(from, player)))
      .flatMap((from) => this.host.openings(from, player))
      .filter(({ from, topic, system }) => canWrite(this.host.characterOf(from)!, topic) && (!last || pressing(topic)) && !asked.some((letter) => letter.from === from && letter.topic === topic && (letter.system === system || topic === 'alliance')))
      .map((opening) => ({ opening, by: TOPIC_RANK[opening.topic] + this.host.random() * 3 }))
      .sort((a, b) => b.by - a.by)
      .map(({ opening }) => opening);
  }

  /** Writes to whoever can be written to, if there is anything to say. */
  private write(now: number): void {
    for (const { id, since } of this.host.people()) {
      const had = this.letters.get(id) ?? [];
      if (!mayWrite(had.map(({ at }) => at), since, now) || !this.host.calm(id)) continue;
      const [draft] = this.waiting(id, now);
      if (draft) this.send(id, draft, now);
    }
  }

  private send(player: string, { from, topic, system, words, price, until }: Draft, now: number): void {
    const who = this.host.characterOf(from)!;
    const regard = this.regardOf(from, player);
    const had = this.letters.get(player) ?? [];
    const id = (had.at(-1)?.id ?? 0) + 1;
    const cost = COSTS.has(topic) ? (price ?? quietPrice(this.host.held(player), regard.amends)) : undefined;
    const letter: Letter = {
      id, from, name: this.host.nameOf(from), at: now, topic,
      text: letterText(who, topic, id, { ...(system !== null && { place: this.host.placeName(system) }), ...words, ...(cost !== undefined && { price: cost }) }),
      system, ...(cost !== undefined && { price: cost }),
      until: ANSWERS[topic] ? (until ?? (THREATS.has(topic) ? now + GRUDGE_LASTS_MS : now + ANSWER_MS)) : null,
      answer: null, read: false,
    };
    this.letters.set(player, [...had, letter]);
    for (const old of this.letters.get(player)!.splice(0, Math.max(0, had.length + 1 - LETTERS_KEPT))) this.host.store.deleteLetter(player, old.id);
    this.drafts.set(player, (this.drafts.get(player) ?? []).filter((draft) => draft.from !== from || draft.topic !== topic));
    this.changed(player, letter);
    this.host.say(player, `${letter.name} has written to you.`);
    if (THREATS.has(topic) && regard.grudge) this.tellOf(regard, now);
    if (topic === 'alliance') this.host.offer(from, player);
  }

  private changed(player: string, letter: Letter): void {
    this.host.store.saveLetter({ ...letter, player });
    this.host.onLetter(player, { ...letter });
  }

  /** Its writer adds something to a letter, which is then news again. */
  private addTo(player: string, letter: Letter, reply: string): void {
    Object.assign(letter, { reply, read: false });
    this.changed(player, letter);
    this.host.say(player, `${letter.name} has written back.`);
  }

  /** The letter a player can still answer, or null. */
  unanswered(player: string, id: number, now: number): Letter | null {
    const letter = this.letters.get(player)?.find((other) => other.id === id);
    return letter && canAnswer(letter, now) && this.host.characterOf(letter.from) ? letter : null;
  }

  /** A player has answered a letter, and whatever that called for has been done. `words` are for what its writer says to that. */
  answered(player: string, letter: Letter, answer: 0 | 1, now: number, words: Words = {}, until: number = now + PROMISE_MS): void {
    const who = this.host.characterOf(letter.from)!;
    const { topic, from, id } = letter;
    Object.assign(letter, { answer, reply: letterText(who, answer === 0 ? (topic === 'study' ? 'read' : 'yes') : 'no', id, words) });
    // There was nothing in it that the player did not know.
    if (answer === 0 && topic === 'study' && !words.part) letter.reply = letterText(who, 'yes', id);
    if (answer === 0 && (topic === 'tide' || topic === 'den')) Object.assign(letter, { promise: 'open', until });
    if (answer === 0 && COSTS.has(topic) && topic !== 'cost') {
      const regard = this.regardOf(from, player);
      regard.amends += 1;
      this.endGrudge(regard, AFTER_AMENDS);
    }
    letter.read = true;
    this.changed(player, letter);
  }

  /** An offer of an alliance has been taken up or turned down, by letter or not: the letter about it is answered with that. */
  offerSettled(player: string, from: string, made: boolean, now: number): void {
    const letter = this.letters.get(player)?.find((other) => other.topic === 'alliance' && other.from === from && canAnswer(other, now));
    if (letter && this.host.characterOf(from)) this.answered(player, letter, made ? 0 : 1, now);
  }

  /** A player has looked at their letters. */
  read(player: string): void {
    for (const letter of this.letters.get(player) ?? []) {
      if (letter.read) continue;
      letter.read = true;
      this.host.store.saveLetter({ ...letter, player });
    }
  }

  /** Whether somebody has said they would come to a system, and to whom. */
  private promises(system: string, topic: Topic): { player: string; letter: Letter }[] {
    return [...this.letters].flatMap(([player, all]) => all.filter((letter) => letter.promise === 'open' && letter.system === system && letter.topic === topic).map((letter) => ({ player, letter })));
  }

  /** What somebody was asked to come for is over: `came` are those who were there. Nobody is blamed for what was over before they could be. */
  settled(topic: 'tide' | 'den', system: string, came: readonly string[], now: number, blame = true): void {
    for (const [player, all] of this.letters) {
      for (const letter of all) if (letter.topic === topic && letter.system === system && canAnswer(letter, now)) this.changed(player, Object.assign(letter, { until: Math.round(now) }));
    }
    for (const { player, letter } of this.promises(system, topic)) this.keepsWord(player, letter, came.includes(player) ? 'kept' : blame ? 'failed' : 'void', now);
  }

  private keepsWord(player: string, letter: Letter, how: 'kept' | 'failed' | 'void', now: number): void {
    letter.promise = how;
    const who = this.host.characterOf(letter.from);
    if (!who || how === 'void') return this.changed(player, letter);
    this.did(how, player, letter.from, now, letter.system);
    this.drafts.set(player, (this.drafts.get(player) ?? []).filter((draft) => draft.from !== letter.from || draft.topic !== 'helped'));
    this.addTo(player, letter, letterText(who, how === 'failed' ? 'failed' : letter.topic === 'den' ? 'done' : 'helped', letter.id, { place: this.host.placeName(letter.system!) }));
  }

  // Alliances that are only until the next Tide.

  /** An alliance has been made with a character who only makes them for so long. */
  pact(who: string, pilot: string, now: number): void {
    const regard = this.regardOf(who, pilot);
    regard.pact = now;
    this.keep(regard);
  }

  /** A Tide has come and gone, or an alliance has been broken. */
  private lapse(regard: SavedRegard, now: number): void {
    regard.pact = null;
    this.keep(regard);
    this.host.lapse(regard.player, regard.pilot, now);
    this.couldTell(regard.pilot, { from: regard.player, topic: 'lapsed', system: null, at: now });
  }

  hasPact(who: string, pilot: string): boolean {
    return this.regards.get(key(who, pilot))?.pact != null;
  }

  noPact(who: string, pilot: string): void {
    const regard = this.regards.get(key(who, pilot));
    if (regard?.pact != null) this.keep(Object.assign(regard, { pact: null }));
  }

  tideOver(now: number): void {
    for (const regard of [...this.regards.values()]) if (regard.pact !== null) this.lapse(regard, now);
  }

  // All of it.

  /** Somebody is gone for good, or somebody new has come. */
  forget(id: string): void {
    for (const [at, { player, pilot }] of this.regards) if (player === id || pilot === id) (this.regards.delete(at), this.told.delete(at));
    for (const map of [this.letters, this.drafts]) map.delete(id);
  }

  /** Looks at what there is to do. Nothing is, while nobody is playing. */
  tick(now: number): void {
    if (now < this.due) return;
    this.due = now + LOOK_MS;
    if (this.host.people().length === 0) return void (this.seen = now);
    const since = this.seen === 0 ? 0 : Math.min(now - this.seen, 4 * LOOK_MS);
    this.seen = now;
    const keep = now >= this.keepDue;
    if (keep) this.keepDue = now + KEEP_MS;
    for (const regard of [...this.regards.values()]) {
      regard.value = fadeRegard(regard.value, since);
      if (regard.pact !== null && now >= regard.pact + PACT_LASTS_MS) this.lapse(regard, now);
      if (keep) this.host.store.saveRegard(regard);
      this.sayHow(regard.player, regard.pilot);
    }
    this.tendGrudges(now);
    for (const [player, all] of this.letters) for (const letter of all) if (letter.promise === 'open' && letter.topic === 'den' && letter.until !== null && letter.until <= now) this.keepsWord(player, letter, 'failed', now);
    this.write(now);
  }
}

/** What a character writes about what has been done to them, if they do. */
const ABOUT: Partial<Record<DeedKind, Topic>> = { helped: 'helped', freighter: 'freighter', system: 'system', relic: 'relic', paid: 'paid', broke: 'broke', cruel: 'cruel' };

const lower = (name: string) => name.replace(/^The /, 'the ');

/** Whether one of them would take up an offer of an alliance from somebody, going by what they think of them. */
export const accepts = (kind: 'settler' | 'explorer' | 'conqueror', value: number): boolean => value >= FRIENDLY_FROM || (kind !== 'conqueror' && value > WARY_FROM);
export const wouldOffer = (value: number): boolean => value >= FRIEND_FROM;
