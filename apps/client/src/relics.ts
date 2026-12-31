import { ECHO, ECHO_WHERE, LORE_END, LORE_PARTS, NAMES, RELICS, STUDY_MS, WAKING, WRITTEN, echoOf, isAwake, keeperText, knowsAll, knowsRest, loreOf, markPost, relicKind, relicPost, type Passage, type Relic, type RelicPower, type StarSystem } from '@galaxy/shared';
import type { RelicMark } from './fieldScene.ts';
import { formatCountdown } from './format.ts';
import type { GameStore } from './store.ts';

// What is said of a relic: whose it is, how much of its story this player
// knows and where the rest is to be found, and what waking it would do. Also
// the words that appear when they learn another part of it, and the page of
// the chronicle where they can read it all again.

const the = (name: string): string => name.replace(/^The/, 'the');

/** Who has the use of a relic that rests at a system, as a sentence. */
export function wielderText(store: GameStore, relic: Relic): string {
  const wielder = store.wielderOf(relic);
  if (wielder !== null) return wielder === store.you ? 'You wield it.' : `${store.players.get(wielder)?.name ?? 'Another pilot'} wields it.`;
  return store.holdings.has(relic.at) ? 'This system has gone dark, so nobody wields it.' : 'Nobody holds this system, so nobody wields it.';
}

/** Whoever holds the system where a relic rests, if this player may not read what is written on it because of them. */
export function studyBar(store: GameStore, relic: Relic): string | null {
  const holder = store.holdings.get(relic.at);
  if (holder === undefined || holder === store.you || store.relation(holder) === 'ally') return null;
  return store.players.get(holder)?.name ?? 'Another pilot';
}

/** One part of a relic's story, as it is shown: told, or where to look for it. */
export interface StoryRow extends Passage {
  part: number;
  known: boolean;
  /** Whether ships that are here can be sent to read it. */
  go: boolean;
}

/** All five parts of a relic's story, as this player knows them. With `here`, they are where it rests and have ships there. */
export function storyRows(store: GameStore, seed: number, relic: Relic, here = false): StoryRow[] {
  const known = store.lore.get(relic.id)?.parts ?? [];
  const bar = studyBar(store, relic);
  const barred = bar && `Written on it. ${bar} holds this system, and lets only allies read it.`;
  const place = store.nameOfSystem(relic.at);
  return loreOf(seed, relic.id).map(({ title, text }, part) => {
    if (known.includes(part)) {
      const names = part === NAMES ? relic.keepers.map((keeper) => keeperText(keeper, store.now())) : [];
      return { part, title, text: [text, ...names].join(' '), known: true, go: false };
    }
    if (part === 0) return { part, title: 'Not seen yet', text: relic.carrier === null ? `It rests at ${place}. Send a ship to see it.` : 'It is aboard a ship. Whoever is where it is set down will see it.', known: false, go: false };
    if (part === ECHO) return { part, title: 'Not heard yet', text: ECHO_WHERE[echoOf(relic.id)], known: false, go: false };
    if (part === NAMES && !knowsRest(known)) return { part, title: 'Not read yet', text: 'In the middle of it, for whoever knows the rest.', known: false, go: false };
    return { part, title: 'Not read yet', text: barred ?? (part === NAMES ? 'In the middle of it. Fly in, and wait there.' : 'Written on it, where the light is. Fly there, and wait.'), known: false, go: here && !barred && relic.carrier === null };
  });
}

/** What waking a relic would do, and whether this player can. Null for whoever does not wield it. */
export interface WakeRow {
  text: string;
  label: string;
  enabled: boolean;
  /** For the Anchor: the systems it could hold fast, those the Tide is on its way to first. */
  among: { id: string; name: string }[] | null;
}

export function wakeRow(store: GameStore, relic: Relic): WakeRow | null {
  if (store.wielderOf(relic) !== store.you || store.you === null) return null;
  const { does, awake } = WAKING[relic.id];
  const now = store.now();
  if (isAwake(relic, now) && relic.awake!.by === store.you) {
    const { until, at } = relic.awake!;
    return { text: `${awake}${at ? ` The next Tide passes ${store.nameOfSystem(at)} by.` : ''}`, label: until === null ? 'Awake' : `Awake · ${formatCountdown(Math.max(0, until - now))}`, enabled: false, among: null };
  }
  if (!knowsAll(store.lore.get(relic.id)?.parts ?? [])) return { text: 'It can be woken, by somebody who knows its whole story.', label: '', enabled: false, among: null };
  const rests = relic.restsUntil - now;
  // Nothing to finish, or no Tide to hold against.
  const idle = (relic.id === 'anvil' && ![...store.builds.values()].some((build) => build.owner === store.you)) || (relic.id === 'anchor' && (store.tide?.tremorAt ?? Number.MAX_SAFE_INTEGER) === Number.MAX_SAFE_INTEGER);
  const struck = new Set((store.tide?.strikes ?? []).map((strike) => strike.system));
  const among = relic.id !== 'anchor' ? null : [...store.holdings].filter(([, owner]) => owner === store.you).map(([id]) => ({ id, name: `${store.nameOfSystem(id)}${struck.has(id) ? ' (the Tide is coming)' : ''}` }))
    .sort((a, b) => Number(struck.has(b.id)) - Number(struck.has(a.id)) || a.name.localeCompare(b.name));
  return { text: does, label: rests > 0 ? `Resting · ${formatCountdown(rests)}` : 'Wake it', enabled: rests <= 0 && !idle && store.link === 'online', among };
}

/** What the card of a relic says. */
export function relicFacts(store: GameStore, relic: Relic): { title: string; effect: string; whose: string; mine: boolean } {
  const { name, effect } = relicKind(relic.id);
  const wielder = store.wielderOf(relic);
  const mine = wielder !== null && wielder === store.you;
  return { title: name, effect, whose: mine ? 'You wield it.' : `${wielder === null ? '' : `${wielderText(store, relic)} `}Hold this system, supplied, and it is yours.`, mine };
}

/** What is written on the relic at a system, for whoever draws it: only what this player can read, or has. */
export function relicMarks(store: GameStore, seed: number, relic: Relic, system: StarSystem): RelicMark[] {
  const { parts, reading } = store.lore.get(relic.id) ?? { parts: [] as number[], reading: null };
  if (studyBar(store, relic)) return [];
  const post = relicPost(seed, system);
  return WRITTEN.filter((part) => part !== NAMES || knowsRest(parts)).map((part) => ({
    part, ...markPost(relic.id, post, part)!, read: parts.includes(part),
    share: reading?.part === part ? Math.min(1, Math.max(0, 1 - (reading.doneAt - store.now()) / STUDY_MS)) : null,
  }));
}

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

/** How long words stay for somebody to read them, in milliseconds. */
export const readingTime = (text: string): number => 4500 + text.length * 62;

/**
 * Shows each new part of a story as it is learnt: a few words over the view, that go by themselves or at a press.
 * They wait for a quiet moment, and what there is to see at a relic until this player is looking at it: `inView` tells
 * of both, and is asked about nothing in particular for the rest.
 */
export function setupPassages(store: GameStore, seed: number, inView: (relic: Relic | null) => boolean, onShow: () => void): { /** Takes down what is up, when the view goes somewhere else. */ hush(): void } {
  const box = el('passage');
  const queue: { power: RelicPower | null; part: number; from: string; title: string; text: string }[] = [];
  let timer = 0;
  const ready = ({ power, part }: (typeof queue)[number]): boolean => inView(power === null || part > 0 ? null : store.relics.get(power)!);
  const next = () => {
    clearTimeout(timer);
    const i = queue.findIndex(ready);
    if (i < 0) {
      if (box.classList.contains('on')) {
        box.classList.remove('on');
        document.body.classList.remove('telling');
        timer = window.setTimeout(next, 700);
        return;
      }
      box.hidden = true;
      if (queue.length > 0) timer = window.setTimeout(next, 400);
      return;
    }
    const passage = queue.splice(i, 1)[0]!;
    el('passageFrom').textContent = passage.from;
    el('passageTitle').textContent = passage.title;
    el('passageText').textContent = passage.text;
    box.hidden = false;
    // It fades in anew for each.
    box.classList.remove('on');
    void box.offsetWidth;
    box.classList.add('on');
    document.body.classList.add('telling');
    if (passage.power) onShow();
    timer = window.setTimeout(next, readingTime(passage.text));
  };
  box.addEventListener('click', next);
  store.subscribe(() => {
    if (store.freshLore.length + store.freshVoices.length === 0) return;
    const idle = box.hidden || !box.classList.contains('on');
    for (const { relic: power, part } of store.freshLore.splice(0)) {
      const relic = store.relics.get(power);
      if (!relic) continue;
      const row = storyRows(store, seed, relic)[part]!;
      const { parts } = store.lore.get(power)!;
      queue.push({ power, part, from: `${relicKind(power).name} · ${parts.length} of ${LORE_PARTS}`, title: row.title, text: row.text });
      if (knowsAll(parts) && store.relics.size === RELICS.length && RELICS.every((kind) => knowsAll(store.lore.get(kind.power)?.parts ?? []))) queue.push({ power: null, part: LORE_PARTS, from: 'The relics', ...LORE_END });
    }
    // A log found aboard a derelict is read the same way, by itself.
    for (const { from, who, text } of store.freshVoices.splice(0)) queue.push({ power: null, part: 0, from, title: who, text });
    if (idle) next();
  });
  return {
    hush() {
      if (!box.classList.contains('on')) return;
      clearTimeout(timer);
      box.classList.remove('on');
      document.body.classList.remove('telling');
      timer = window.setTimeout(next, 700);
    },
  };
}

/** The page of the chronicle about the relics. Returns whether there is anything on it. */
export function setupRelicPage(store: GameStore, seed: number, onFind: (system: string) => void): { render(): void } {
  const list = el('relicList');
  let open: RelicPower | null = null;
  let built = '';
  const render = () => {
    const relics = RELICS.flatMap(({ power }) => store.relics.get(power) ?? []);
    const rows = relics.map((relic) => ({ relic, story: storyRows(store, seed, relic) }));
    const key = JSON.stringify([open, rows.map(({ relic, story }) => [relic.at, relic.carrier, store.holdings.get(relic.at), relic.id === open ? story : story.filter(({ known }) => known).length])]);
    const all = relics.length === RELICS.length && rows.every(({ story }) => story.every(({ known }) => known));
    el('relicEnd').textContent = all ? LORE_END.text : '';
    if (key === built) return;
    built = key;
    list.replaceChildren(...rows.map(({ relic, story }) => {
      const item = document.createElement('li');
      const head = document.createElement('button');
      head.type = 'button';
      head.setAttribute('aria-expanded', String(open === relic.id));
      const known = story.filter((row) => row.known).length;
      const { name } = relicKind(relic.id);
      head.setAttribute('aria-label', `${name}. ${known} of ${LORE_PARTS} parts of its story known to you.`);
      const [label, pips] = [document.createElement('span'), document.createElement('span')];
      label.textContent = name;
      pips.className = 'pips';
      pips.append(...story.map((row) => {
        const pip = document.createElement('i');
        pip.className = row.known ? 'known' : '';
        return pip;
      }));
      head.append(label, pips);
      head.addEventListener('click', () => {
        open = open === relic.id ? null : relic.id;
        render();
      });
      item.append(head);
      if (open === relic.id) {
        const parts = document.createElement('ul');
        parts.append(...story.map(storyItem));
        const find = document.createElement('button');
        find.type = 'button';
        find.textContent = 'Show it on the map';
        find.addEventListener('click', () => onFind(relic.at));
        item.append(parts, find);
      }
      return item;
    }));
  };
  return { render };
}

/** One part of a story as an item of a list. `onGo` is for those that ships can be sent to. */
export function storyItem({ title, text, known, part, go }: StoryRow, _i = 0, _all: readonly StoryRow[] = [], onGo?: (part: number) => void): HTMLElement {
  const item = document.createElement('li');
  item.className = known ? '' : 'lost';
  const [head, words] = [document.createElement('b'), document.createElement('p')];
  head.textContent = title;
  words.textContent = text;
  item.append(head, words);
  if (go && onGo) {
    const act = document.createElement('button');
    act.type = 'button';
    act.textContent = 'Fly there';
    act.addEventListener('click', () => onGo(part));
    item.append(act);
  }
  return item;
}

/** What there is to do about the relic at a system, for the list of goals there. Null when there is nothing. */
export function relicGoal(store: GameStore, system: string): { text: string; value: string } | null {
  const relic = store.relicAt(system);
  if (!relic) return null;
  const { parts } = store.lore.get(relic.id) ?? { parts: [] as number[] };
  const readable = WRITTEN.filter((part) => !parts.includes(part) && (part !== NAMES || knowsRest(parts)));
  if (readable.length === 0) return null;
  const bar = studyBar(store, relic);
  return { text: `Read ${the(relicKind(relic.id).name)}`, value: bar ? `ally with ${bar}` : `${parts.length} of ${LORE_PARTS}` };
}
