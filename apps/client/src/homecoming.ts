import { AWAY_AFTER_MS, concerns, RESOURCES, type ChronicleEntry, type LogEntry, type LogTone } from '@galaxy/shared';
import { formatAgo, formatSpan } from './format.ts';
import type { Pointer } from './guide.ts';
import type { Alert } from './hud.ts';
import type { GameStore } from './store.ts';

// Coming back: what has changed since the pilot left, what happened, what
// needs them and what they could do next. All of it is what the server kept;
// nothing here is made up.

/** Whoever has been gone at least this long is told how things stand even if nothing happened. */
const LONG_AWAY_MS = 60 * 60_000;
/** How much of what happened is listed before the rest is asked for. */
const LISTED = 5;

export interface Change {
  name: string;
  /** What there was and is, or how much more or less there is. */
  text: string;
  tone: LogTone;
}

export interface Homecoming {
  title: string;
  /** How long they were away, and how it went in a sentence. */
  text: string;
  changes: Change[];
  /** What happened, what matters most first. */
  news: LogEntry[];
}

const WEIGHT = (entry: LogEntry): number => (entry.tone === 'bad' ? 0 : entry.tone === 'good' ? 1 : 2);
const signed = (n: number): string => (n > 0 ? `+${n}` : `−${-n}`);

/** What to show a pilot who is back, or null if there is nothing that needs a page of its own. */
export function homecoming(store: GameStore): Homecoming | null {
  const { me, left } = store;
  if (store.link !== 'online' || !me) return null;
  const unread = store.log.filter((entry) => entry.unread);
  const gone = left ? store.now() - left.at : 0;
  if (gone < AWAY_AFTER_MS ? unread.length < 3 : gone < LONG_AWAY_MS && unread.length === 0) return null;
  const news = [...unread].sort((a, b) => WEIGHT(a) - WEIGHT(b) || b.at - a.at);
  const changes: Change[] = [];
  let how = '';
  if (left) {
    const systems = store.systemsOf(me.id);
    const ships = store.myShips.length;
    const compare = (name: string, was: number, is: number) => changes.push({ name, text: was === is ? String(is) : `${was} → ${is}`, tone: is > was ? 'good' : is < was ? 'bad' : null });
    compare('Systems', left.systems, systems);
    compare('Ships', left.ships, ships);
    const more = (name: string, by: number, neutral = false) => by !== 0 && changes.push({ name, text: signed(by), tone: neutral ? null : by > 0 ? 'good' : 'bad' });
    more('Renown', me.renown - left.renown);
    more('Credits', Math.floor(store.myCredits) - left.credits);
    for (const resource of RESOURCES) more(resource.charAt(0).toUpperCase() + resource.slice(1), Math.floor(store.myStock[resource]) - left.stock[resource]);
    const lost = left.systems - systems;
    how = lost > 0 ? ` You lost ${lost === 1 ? 'a system' : `${lost} systems`}${systems > 0 ? ', and hold the rest' : ''}.` : left.systems > 0 ? ` Everything you held is still yours.` : '';
  }
  return { title: `Welcome back, ${me.name}`, text: `${gone >= AWAY_AFTER_MS ? `You were away ${formatSpan(gone)}.` : 'While you were away:'}${how}`, changes, news };
}

/** One line of what is about this pilot, from their own log or the galaxy's chronicle. */
export interface OwnEntry {
  key: string;
  at: number;
  text: string;
  system: string | null;
  tone: LogTone;
  /** The entry of the chronicle it is, if it is one. */
  entry: ChronicleEntry | null;
}

/** Everything about this pilot, the oldest first: their log, with what the chronicle says of them and theirs besides. What is in both is told once, in the words of their log. */
export function ownHistory(store: GameStore): OwnEntry[] {
  const reader = store.reader;
  if (!reader) return [];
  const own = store.log.map((entry): OwnEntry => ({ key: `l${entry.id}`, at: entry.at, text: entry.text, system: entry.system, tone: entry.tone, entry: null }));
  const told = (entry: ChronicleEntry) => entry.system !== null && store.log.some(({ system, at }) => system === entry.system && Math.abs(at - entry.at) < 5000);
  const others = store.chronicle.filter((entry) => concerns(entry, reader) && !told(entry)).map((entry): OwnEntry => ({ key: `c${entry.id}`, at: entry.at, text: entry.text, system: entry.system, tone: null, entry }));
  return [...own, ...others].sort((a, b) => a.at - b.at);
}

export interface HomecomingHandlers {
  onGo(system: string): void;
  /** What needs the pilot now, and what they could do. */
  alerts(): Alert[];
  ways(): Pointer[];
  onAlert(alert: Alert): void;
  onWay(way: Pointer): void;
  /** They have seen it. */
  onRead(): void;
}

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = ''): HTMLElementTagNameMap[K] => Object.assign(document.createElement(tag), { textContent: text, className });

/** Shows a pilot who is back how things stand, once. */
export function setupHomecoming(store: GameStore, handlers: HomecomingHandlers): void {
  const dialog = document.getElementById('missed') as HTMLDialogElement;
  const body = document.getElementById('missedBody')!;
  /** What was told so far, so that a connection that comes and goes does not tell it twice. */
  let told = 0;
  dialog.addEventListener('close', () => {
    told = store.log.at(-1)?.id ?? told;
    handlers.onRead();
  });
  for (const button of dialog.querySelectorAll('button')) button.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => event.target === dialog && dialog.close());

  const act = (label: string, name: string, go: () => void): HTMLButtonElement => {
    const button = make('button', label);
    button.type = 'button';
    button.setAttribute('aria-label', `${label}: ${name}`);
    button.addEventListener('click', () => {
      dialog.close();
      go();
    });
    return button;
  };
  const row = (tone: string | null, text: string, small: string, button: HTMLButtonElement | null): HTMLLIElement => {
    const item = make('li', '', tone ?? '');
    const words = make('span', text);
    if (small) words.append(make('small', small));
    item.append(words);
    if (button) item.append(button);
    return item;
  };

  const render = () => {
    if (dialog.open || document.body.classList.contains('prologue-on')) return;
    const unread = store.log.filter((entry) => entry.unread && entry.id > told);
    if (store.link !== 'online' || !store.me || (unread.length === 0 && store.left === null)) return;
    const back = homecoming(store);
    if (!back) {
      // Too little for a page of its own.
      for (const { text } of unread) store.notice = `While you were away: ${text}`;
      told = store.log.at(-1)?.id ?? told;
      store.left = null;
      return handlers.onRead();
    }
    document.getElementById('missedTitle')!.textContent = back.title;
    const parts: HTMLElement[] = [make('p', back.text, 'back-how')];
    if (back.changes.length > 0) {
      const list = make('dl', '', 'back-changes');
      for (const { name, text, tone } of back.changes) {
        const box = make('div', '', tone ?? '');
        box.append(make('dt', name), make('dd', text));
        list.append(box);
      }
      parts.push(list);
    }
    if (back.news.length > 0) {
      parts.push(make('h3', 'What happened'));
      const list = make('ol', '', 'back-list');
      const lines = back.news.map((entry) => row(entry.tone, entry.text, `${formatAgo(store.now() - entry.at)}${entry.times > 1 ? ` · the last of ${entry.times} like it` : ''}`, entry.system === null ? null : act('Show', entry.text, () => handlers.onGo(entry.system!))));
      list.append(...lines.slice(0, LISTED));
      parts.push(list);
      if (lines.length > LISTED) {
        const more = make('button', `${lines.length - LISTED} more`, 'back-more');
        more.type = 'button';
        more.addEventListener('click', () => {
          list.append(...lines.slice(LISTED));
          more.remove();
        });
        parts.push(more);
      }
    }
    const needs = handlers.alerts().filter(({ tone, system }) => tone !== 'info' && system !== undefined).slice(0, 3);
    if (needs.length > 0) {
      parts.push(make('h3', 'Needs you now'));
      const list = make('ol', '', 'back-list');
      list.append(...needs.map((alert) => row('bad', alert.title, alert.text, act(alert.enter ? 'Enter' : 'Show', alert.title, () => handlers.onAlert(alert)))));
      parts.push(list);
    }
    const ways = handlers.ways();
    if (ways.length > 0) {
      parts.push(make('h3', 'What now'));
      const list = make('div', '', 'guide-ways');
      list.append(...ways.map((way) => act(way.title, way.text, () => handlers.onWay(way))));
      for (const button of list.children) button.removeAttribute('aria-label');
      parts.push(list);
    }
    body.replaceChildren(...parts);
    dialog.showModal();
    body.scrollTop = 0;
  };
  store.subscribe(render);
  render();
}
