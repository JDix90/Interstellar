import { ANSWERS, CHARACTERS, FEELING_NAME, canAnswer, type Letter } from '@galaxy/shared';
import { formatAgo } from './format.ts';
import type { GameStore } from './store.ts';

// What the characters among the computer's pilots think of this player, and
// what they have written. Both are in the Pilots panel, and nowhere else: a
// letter never opens by itself.

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

/** How many letters are shown before asking for the earlier ones. */
const SHOWN = 3;
/** A place that a letter is about can be gone to this long after. */
const PLACE_MS = 45 * 60_000;

/** The line under a pilot's name: how a character feels about this player and why, or who they are while there is nothing to say. Null for anybody else. */
export function feelingNote(store: Pick<GameStore, 'players' | 'regards'>, pilot: string): { text: string; tone: 'good' | 'bad' | '' } | null {
  const character = store.players.get(pilot)?.character;
  if (!character) return null;
  const regard = store.regards.get(pilot);
  if (!regard || regard.feeling === 'neutral') return { text: CHARACTERS[character].text, tone: '' };
  const { feeling, why } = regard;
  return { text: `${FEELING_NAME[feeling]}.${why ? ` ${why}` : ''}`, tone: feeling === 'friend' || feeling === 'friendly' ? 'good' : 'bad' };
}

export interface LetterRow {
  id: number;
  from: string;
  title: string;
  text: string;
  /** What came of it, or null. */
  after: string | null;
  unread: boolean;
  /** The two answers there are, while it can be answered. */
  answers: readonly [string, string] | null;
  /** Where it is about, while that is worth going to. */
  show: string | null;
}

/** A player's letters as they are listed, the latest first. */
export function letterRows(letters: Iterable<Letter>, now: number): LetterRow[] {
  return [...letters].sort((a, b) => b.id - a.id).map((letter) => {
    const { id, from, name, at, topic, text, system, answer, reply, promise, read } = letter;
    const open = canAnswer(letter, now);
    const going = promise === 'open' || (topic === 'warning' && now - at < PLACE_MS);
    return {
      id, from, title: `${name} · ${formatAgo(Math.max(0, now - at))}`, text,
      after: reply ?? (answer === null && ANSWERS[topic] && !open ? 'You did not answer.' : null),
      unread: !read,
      answers: open ? ANSWERS[topic]! : null,
      show: !open && going ? system : null,
    };
  });
}

export interface LetterHandlers {
  onAnswer(letter: number, choice: 0 | 1): void;
  onRead(): void;
  onGo(system: string): void;
}

/** The letters in the Pilots panel, and the mark on its button when one has not been read. */
export function setupLetters(store: GameStore, handlers: LetterHandlers): void {
  const panel = el('pilots');
  const list = el('letterList');
  const more = el<HTMLButtonElement>('lettersMore');
  let all = false;
  let built = '';
  /** Those that were new when the panel was opened, which stay marked until it is opened again. */
  let fresh = new Set<number>();
  const unread = () => [...store.letters.values()].filter(({ read }) => !read);

  const button = (label: string, press: () => void) => {
    const made = document.createElement('button');
    made.type = 'button';
    made.textContent = label;
    made.addEventListener('click', press);
    return made;
  };
  const make = (tag: string, text: string, className = '') => Object.assign(document.createElement(tag), { textContent: text, className });

  const render = () => {
    const online = store.link === 'online';
    const waiting = online ? unread() : [];
    if (!panel.hidden && waiting.length > 0) {
      for (const letter of waiting) fresh.add(letter.id);
      store.lettersRead();
      handlers.onRead();
    }
    el('pilotsBtn').classList.toggle('unread', panel.hidden && waiting.length > 0);
    if (panel.hidden) return;
    const rows = online ? letterRows(store.letters.values(), store.now()) : [];
    // One that waits for an answer is never among the earlier ones.
    const shown = rows.filter((row, n) => all || n < SHOWN || row.answers !== null);
    el('letters').hidden = rows.length === 0;
    more.hidden = rows.length <= shown.length && !all;
    more.textContent = all ? 'Fewer' : 'Earlier letters';
    const key = JSON.stringify(shown.map(({ title: _, ...row }) => [row, fresh.has(row.id)]));
    if (key !== built) {
      built = key;
      list.replaceChildren(...shown.map((row) => {
        const item = document.createElement('li');
        item.classList.toggle('fresh', fresh.has(row.id));
        item.style.borderColor = store.players.get(row.from)?.color ?? '';
        item.append(make('small', ''), make('p', row.text));
        if (row.after) item.append(make('p', row.after, 'after'));
        const acts = make('div', '', 'acts');
        row.answers?.forEach((label, n) => acts.append(button(label, () => handlers.onAnswer(row.id, n as 0 | 1))));
        if (row.show) acts.append(button('Show', () => handlers.onGo(row.show!)));
        if (acts.childElementCount > 0) item.append(acts);
        return item;
      }));
    }
    shown.forEach(({ title }, n) => {
      const when = list.children[n]!.firstElementChild!;
      if (when.textContent !== title) when.textContent = title;
    });
  };

  panel.addEventListener('opened', () => {
    all = false;
    fresh = new Set();
    render();
  });
  more.addEventListener('click', () => {
    all = !all;
    render();
  });
  store.subscribe(render);
  setInterval(render, 1000);
  render();
}
