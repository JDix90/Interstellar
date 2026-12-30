import {
  CHAPTERS,
  CHAPTER_LENGTH,
  ENDINGS,
  ENDING_INFO,
  FRAGMENTS,
  HOLD_MOST,
  PUBLISH_RENOWN,
  SOURCE_TEXT,
  TRIM_PAINTS,
  signalAt,
  storyOf,
  weightOf,
  weigh,
  type Ending,
  type Fragment,
  type GalaxyData,
  type PastSeason,
  type Season,
  type SeasonResult,
  type Signal,
  type Standing,
} from '@galaxy/shared';
import { formatAgo, formatCountdown, formatSpan } from './format.ts';
import type { Alert } from './hud.ts';
import { setupRelicPage } from './relics.ts';
import type { GameStore } from './store.ts';

// The story of the season on the page: the second half of the chronicle, the
// card where a pilot says what should be done with the Heart, and the look
// back at a season that is over.

/** What an ending is called in the middle of a sentence. */
const TO: Record<Ending, string> = { break: 'break it', harness: 'harness it', leave: 'leave it be' };

/** What is different about this galaxy because of how the last season ended, or null if nothing is. */
export function ruleText({ after, home }: Season, nameOf: (system: string) => string): string | null {
  if (after === 'break') return 'The Heart was broken last season: there is no Tide here, and raiders are bolder.';
  if (after === 'harness') return `The Heart was given a master last season: it lies at ${home ? nameOf(home) : 'a system near the middle'}, and whoever holds that system calls the Tide.`;
  if (after === 'leave') return 'The Heart was left to its watch last season: the Tide is half as strong again here, and pays twice the Renown.';
  return null;
}

/** The Heart while it is open and nothing has been done with it, with its signal. */
export function openHeart(store: GameStore): { signal: Signal; left: number; mine: Ending | null } | null {
  const { heart = null, over = null } = store.season ?? {};
  const signal = heart && !over ? store.signals.get(heart.signal) : undefined;
  return signal ? { signal, left: Math.max(0, signal.until - store.now()), mine: heart!.backed[store.you ?? ''] ?? null } : null;
}

/** What each ending has behind it now. */
export const weightsNow = (store: GameStore): Record<Ending, number> => weigh(store.season!.heart!, (id) => store.players.get(id)?.renown ?? null);

/** Who has the Heart, in a sentence. */
export function holdingText(store: GameStore): string {
  const { holding, held } = store.season!.heart!;
  if (holding === null) return 'Nobody holds it. Beat its Breakers and keep ships beside it to add to your side.';
  const mine = store.season!.heart!.backed[store.you ?? ''] === holding;
  return `${mine ? 'Your side holds' : `Those who would ${TO[holding]} hold`} it, which has added ${held[holding]} of at most ${HOLD_MOST}.`;
}

/** The weights in a few words, the heaviest first. */
export const weightsText = (weights: Record<Ending, number>): string =>
  [...ENDINGS].sort((a, b) => weights[b] - weights[a]).map((ending) => `${weights[ending]} to ${TO[ending]}`).join(', ');

/** What needs doing about the story, for the list of alerts. */
export function storyAlerts(store: GameStore, heeded: (what: string) => boolean): Alert[] {
  const over = store.season?.over;
  if (over && !over.ready.includes(store.you ?? '')) return [{ key: 'season', tone: 'info', title: `Season ${store.season!.n} is over`, text: `${over.ending ? `${ENDING_INFO[over.ending].done}. ` : ''}Look back on it, then go on to the next galaxy.`, story: 'season', see: 'Look back' }];
  const open = openHeart(store);
  if (!open || (open.mine !== null && heeded(open.signal.id))) return [];
  const { signal, left, mine } = open;
  return [{
    key: `heart|${mine === null}`, tone: mine === null ? 'warn' : 'info', title: 'The Heart of the Tide is open',
    text: `Near ${store.nameOfSystem(signal.base)}. ${mine === null ? 'Say what should be done with it' : 'You can still send ships to hold it'}. It is settled in ${formatCountdown(left)}.`,
    story: 'heart', see: mine === null ? 'Choose' : 'See', signal: signal.id, enter: store.myShips.some((ship) => signalAt(ship.journey, store.now()) === signal.id),
  }];
}

/** The Heart in a few words for the bar along the top, or null while it is shut. */
export function heartChip(store: GameStore): string | null {
  const open = openHeart(store);
  return open && `Heart · ${formatCountdown(open.left)}`;
}

/** Whether this player can call the Tide, and to a system, as a button. Null where there is no such thing. */
export function callState(store: GameStore, system: string): { label: string; enabled: boolean; why: string } | null {
  const home = store.season?.home;
  if (!home || store.season!.over || store.holdings.get(home) !== store.you || store.supplyOf(home) === 'dark' || !store.holdings.has(system)) return null;
  const { tide } = store;
  const wait = (tide?.tremorAt ?? 0) - store.tideNow();
  const mine = store.holdings.get(system) === store.you;
  const why = !tide || tide.origin !== null ? 'The Tide is out already.' : wait > 0 ? `It has to rest for ${formatCountdown(wait)} more.` : mine ? 'This is yours: it would come for you as well.' : 'It strikes others round here too, but spares you and your allies.';
  return { label: 'Call the Tide here', enabled: tide !== null && tide.origin === null && wait <= 0, why };
}

export type Page = 'news' | 'relics' | 'story';
const PAGES: readonly Page[] = ['news', 'relics', 'story'];

export interface StoryHandlers {
  onPublish(fragment: number): void;
  onShare(fragment: number, to: string): void;
  onBack(ending: Ending): void;
  onOnward(): void;
  onPast(season: number): void;
  /** Shows the Heart on the map. */
  onShow(signal: string): void;
  /** Shows the system a relic rests at. */
  onRelic(system: string): void;
}

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
function make<K extends keyof HTMLElementTagNameMap>(tag: K, text = '', name = ''): HTMLElementTagNameMap[K] {
  const made = document.createElement(tag);
  if (text) made.textContent = text;
  if (name) made.className = name;
  return made;
}
const button = (label: string, press: () => void, name = ''): HTMLButtonElement => {
  const made = make('button', label, name);
  made.type = 'button';
  made.addEventListener('click', press);
  return made;
};
const say = (node: Element, text: string) => node.textContent !== text && (node.textContent = text);

/** Three bars, one for each ending, with what it has behind it. */
function bars(weights: Record<Ending, number>): HTMLElement {
  const box = make('div', '', 'season-bars');
  const most = Math.max(1, ...ENDINGS.map((ending) => weights[ending]));
  for (const ending of ENDINGS) {
    const row = make('p');
    const bar = make('i');
    bar.style.setProperty('--share', `${Math.round((weights[ending] / most) * 100)}%`);
    row.append(make('span', ENDING_INFO[ending].name), bar, make('b', String(weights[ending])));
    box.append(row);
  }
  return box;
}

function standingsList(standings: readonly Standing[], you: string | null): HTMLElement {
  const list = make('ol', '', 'season-standings');
  for (const { id, name, color, renown, published, backed } of standings) {
    const row = make('li');
    const swatch = make('i');
    swatch.style.background = color;
    row.append(swatch, make('b', id === you ? `${name} (you)` : name), make('small', [`${renown} Renown`, ...(published > 0 ? [`published ${published}`] : []), ...(backed ? [`backed “${ENDING_INFO[backed].name.toLowerCase()}”`] : [])].join(' · ')));
    list.append(row);
  }
  return list;
}

export function setupStory(store: GameStore, data: GalaxyData, handlers: StoryHandlers): { open(what: 'heart' | 'season'): void; news(): void } {
  const panel = el('chronicle');
  const pages: Record<Page, HTMLElement> = { news: el('chronicleNews'), relics: el('relicPage'), story: el('storyPage') };
  const tabs: Record<Page, HTMLButtonElement> = { news: el('chronicleTab'), relics: el('relicTab'), story: el('storyTab') };
  const relics = setupRelicPage(store, data.seed, handlers.onRelic);
  let page: Page = 'news';
  /** The chapter that is open. */
  let chapter: number | null = null;
  let built = '';

  let told: { after: Ending | null; fragments: Fragment[] } | null = null;
  const fragments = (): Fragment[] => {
    const after = store.season?.after ?? null;
    if (!told || told.after !== after) told = { after, fragments: storyOf(data, after) };
    return told.fragments;
  };

  const turnTo = (next: Page) => {
    page = next;
    for (const name of PAGES) {
      pages[name].hidden = name !== page;
      tabs[name].setAttribute('aria-selected', String(name === page));
      tabs[name].tabIndex = name === page ? 0 : -1;
    }
    panel.scrollTop = 0;
    render();
  };
  for (const name of PAGES) {
    tabs[name].addEventListener('click', () => turnTo(name));
    tabs[name].addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      const there = PAGES.filter((other) => !tabs[other].hidden);
      const other = there[(there.indexOf(name) + (event.key === 'ArrowRight' ? 1 : there.length - 1)) % there.length]!;
      turnTo(other);
      tabs[other].focus();
    });
  }

  /** One fragment, as it stands for this player. */
  const fragmentRow = ({ id, title, text, source }: Fragment): HTMLElement => {
    const season = store.season!;
    const published = season.published.find(({ fragment }) => fragment === id);
    const mine = store.found.has(id);
    if (!published && !mine) return make('li', `Not found yet. It is ${SOURCE_TEXT[source]}.`, 'lost');
    const row = make('li');
    row.append(make('b', title), make('p', text));
    if (published) {
      row.append(make('small', `Published by ${published.by === store.you ? 'you' : published.name}`));
      return row;
    }
    row.classList.add('mine');
    if (season.over) return row;
    row.append(make('small', 'Not public yet.'));
    const acts = make('div', '', 'story-acts');
    acts.append(button(`Publish it · ${PUBLISH_RENOWN} Renown`, () => handlers.onPublish(id), 'primary'));
    const others = [...store.players.values()].filter((player) => player.id !== store.you && !player.bot).sort((a, b) => Number(b.online) - Number(a.online) || a.name.localeCompare(b.name));
    if (others.length > 0) {
      const to = make('select');
      to.setAttribute('aria-label', `Give a copy of “${title}” to`);
      to.append(new Option('Give a copy to…', ''), ...others.map((player) => new Option(player.name, player.id)));
      to.addEventListener('change', () => {
        if (to.value) handlers.onShare(id, to.value);
        to.value = '';
        to.blur();
      });
      acts.append(to);
    }
    row.append(acts);
    return row;
  };

  /** Something new was found since the story was last open. */
  let fresh = false;
  const render = () => {
    const season = store.link === 'online' ? store.season : null;
    tabs.story.hidden = season === null;
    tabs.relics.hidden = store.relics.size === 0;
    tabs.news.parentElement!.hidden = tabs.story.hidden && tabs.relics.hidden;
    if (tabs[page].hidden && page !== 'news') return turnTo('news');
    if (!panel.hidden && page === 'relics') relics.render();
    if (store.freshFind !== null) {
      fresh = true;
      chapter = Math.floor(store.freshFind / CHAPTER_LENGTH);
      store.freshFind = null;
    }
    const showing = !panel.hidden && page === 'story';
    if (showing) fresh = false;
    el('chronicleBtn').classList.toggle('found', fresh);
    tabs.story.classList.toggle('fresh', fresh);
    if (!season || !showing) return;

    const all = fragments();
    const known = new Set(season.published.map(({ fragment }) => fragment));
    const people = [...store.players.values()].filter((player) => player.id !== store.you).map((player) => `${player.id}${player.name}`);
    const key = JSON.stringify([season.n, season.after, season.home, season.over !== null, chapter, [...known], [...store.found], people]);
    say(el('storyLine'), `Season ${season.n}. ${known.size} of ${FRAGMENTS} fragments published. ${season.heart ? 'All of the story is known.' : 'When all are, the Heart of the Tide opens, and everyone decides what is done with it.'}${!season.heart && !season.over && season.endsAt !== null ? ` Without that the season ends in ${formatSpan(Math.max(0, season.endsAt - store.now()))}.` : ''}`);
    const open = openHeart(store);
    const act = el<HTMLButtonElement>('storyAct');
    act.hidden = !open && !season.over;
    say(act, season.over ? 'Look back on the season' : open ? `The Heart is open · ${formatCountdown(open.left)}` : '');
    if (key === built) return;
    // A list being chosen from is left alone until it has been.
    if (document.activeElement instanceof HTMLSelectElement && pages.story.contains(document.activeElement)) return;
    built = key;
    say(el('storyRule'), ruleText(season, store.nameOfSystem) ?? '');
    const focus = document.activeElement?.closest<HTMLElement>('[data-chapter]')?.dataset.chapter;
    el('storyChapters').replaceChildren(
      ...CHAPTERS.map((name, i) => {
        const row = make('li');
        const parts = all.filter((fragment) => fragment.chapter === i);
        const have = parts.filter(({ id }) => known.has(id) || store.found.has(id)).length;
        const head = button('', () => {
          chapter = chapter === i ? null : i;
          render();
        });
        head.dataset.chapter = String(i);
        head.setAttribute('aria-expanded', String(chapter === i));
        head.setAttribute('aria-label', `Chapter ${i + 1}: ${name}. ${have} of ${CHAPTER_LENGTH} known to you.`);
        const pips = make('span', '', 'pips');
        pips.append(...parts.map(({ id }) => make('i', '', known.has(id) ? 'known' : store.found.has(id) ? 'mine' : '')));
        head.append(make('span', name), pips);
        row.append(head);
        if (chapter === i) {
          const list = make('ul');
          list.append(...parts.map(fragmentRow));
          row.append(list);
        }
        return row;
      }),
    );
    const past = el('storyPast');
    past.replaceChildren(...Array.from({ length: season.n - 1 }, (_, i) => {
      const row = make('li');
      row.append(button(`Look back on season ${season.n - 1 - i}`, () => handlers.onPast(season.n - 1 - i)));
      return row;
    }));
    el('storyPastTitle').hidden = season.n === 1;
    if (focus !== undefined) el('storyChapters').querySelector<HTMLElement>(`[data-chapter="${focus}"]`)?.focus();
  };
  el('storyAct').addEventListener('click', () => open(store.season?.over ? 'season' : 'heart'));
  panel.addEventListener('opened', () => {
    // It opens on what is new.
    if (fresh) turnTo('story');
    else render();
  });

  // --- What to do with the Heart ---
  const heart = el<HTMLDialogElement>('heart');
  const options = ENDINGS.map((ending) => {
    const made = button('', () => handlers.onBack(ending));
    made.append(make('b'), make('small'));
    const row = make('li');
    row.append(made);
    return { ending, made, row };
  });
  el('heartChoices').append(...options.map(({ row }) => row));
  el('heartShow').addEventListener('click', () => {
    const now = openHeart(store);
    heart.close();
    if (now) handlers.onShow(now.signal.id);
  });
  const renderHeart = () => {
    if (!heart.open) return;
    const now = openHeart(store);
    if (!now) return heart.close();
    const weights = weightsNow(store);
    const mine = store.me ? weightOf(store.me.renown) : 1;
    say(el('heartText'), `It lies near ${store.nameOfSystem(now.signal.base)}. Say what should be done with it. You can think again until it is settled. Your word counts for ${mine}, and grows with Renown to 10 at most.`);
    for (const { ending, made } of options) {
      const chosen = now.mine === ending;
      made.setAttribute('aria-pressed', String(chosen));
      say(made.children[0]!, `${ENDING_INFO[ending].name} · ${weights[ending]}${chosen ? ' · your choice' : ''}`);
      say(made.children[1]!, ENDING_INFO[ending].next);
    }
    say(el('heartHeld'), holdingText(store));
    say(el('heartClock'), `Settled in ${formatCountdown(now.left)}, or sooner if everyone wants the same and holds it.`);
  };

  // --- A season that is over ---
  const end = el<HTMLDialogElement>('season');
  let looking: PastSeason | null = null;
  let shown = '';
  const showEnd = ({ n, over, chronicle }: { n: number; over: Pick<SeasonResult, 'ending' | 'weights' | 'standings'>; chronicle: PastSeason['chronicle'] | null }) => {
    say(el('seasonTitle'), `Season ${n} ${chronicle ? '' : 'is over'}`.trim());
    say(el('seasonDone'), over.ending ? `${ENDING_INFO[over.ending].done}.` : 'It ran out before its story was told.');
    const body = el('seasonBody');
    body.replaceChildren(
      ...(over.ending ? [bars(over.weights)] : []),
      ...(over.standings.length > 0 ? [make('h3', 'Most Renown'), standingsList(over.standings, store.you)] : []),
    );
    if (!chronicle) {
      const trims = TRIM_PAINTS.filter(({ id }) => store.me?.trims?.includes(id));
      body.append(make('h3', 'What comes next'), make('p', over.ending ? ENDING_INFO[over.ending].next : 'Another galaxy, with a story of its own.'), make('p', `Everyone starts again there with one ship. You keep your name and paint${trims.length > 0 ? `, and these trims: ${trims.map(({ name }) => name).join(', ')}` : ''}.`));
      return;
    }
    const list = make('ol', '', 'missed-list');
    list.append(...[...chronicle].reverse().map((entry) => {
      const row = make('li', entry.text);
      row.append(make('small', formatAgo(store.now() - entry.at)));
      return row;
    }));
    body.append(make('h3', 'Its chronicle'), list);
  };
  const renderEnd = () => {
    if (!end.open) return;
    const over = store.season?.over;
    if (!looking && !over) return end.close();
    const key = looking ? `past${looking.n}` : `${store.season!.n}|${store.me?.trims?.join()}`;
    if (key !== shown) {
      shown = key;
      showEnd(looking ? { n: looking.n, over: looking, chronicle: looking.chronicle } : { n: store.season!.n, over: over!, chronicle: null });
    }
    const ready = !looking && over!.ready.includes(store.you ?? '');
    const go = el<HTMLButtonElement>('seasonGo');
    say(go, looking ? 'Close' : ready ? 'Waiting for the others' : 'On to the next galaxy');
    go.disabled = ready;
    say(el('seasonClock'), looking ? '' : `${over!.ready.length === 0 ? 'Nobody is' : over!.ready.length === 1 ? '1 pilot is' : `${over!.ready.length} pilots are`} ready. It opens once everyone who has played lately is, or in ${formatSpan(Math.max(0, over!.nextAt - store.now()))}.`);
  };
  el('seasonGo').addEventListener('click', () => (looking ? end.close() : handlers.onOnward()));

  for (const dialog of [heart, end]) {
    dialog.querySelector('.icon')!.addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', (event) => event.target === dialog && dialog.close());
  }
  end.addEventListener('close', () => {
    looking = null;
    shown = '';
  });

  const open = (what: 'heart' | 'season') => {
    const dialog = what === 'heart' ? heart : end;
    if (!dialog.open) dialog.showModal();
    if (what === 'heart') renderHeart();
    else renderEnd();
    dialog.scrollTop = 0;
  };

  /** The season whose end has been shown by itself, which happens once. */
  let announced = 0;
  store.subscribe(() => {
    const season = store.link === 'online' ? store.season : null;
    if (store.past) {
      looking = store.past;
      store.past = null;
      open('season');
    }
    if (season?.over && announced !== season.n) {
      announced = season.n;
      if (!season.over.ready.includes(store.you ?? '')) {
        heart.close();
        open('season');
      }
    }
    render();
    renderHeart();
    renderEnd();
  });
  setInterval(() => {
    render();
    renderHeart();
    renderEnd();
  }, 1000);
  render();
  return { open, news: () => turnTo('news') };
}
