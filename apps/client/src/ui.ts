import { RIFT_COLOR, TIDE_COLOR } from './events.ts';
import { formatAgo, formatCountdown, formatRate } from './format.ts';
import { RELIC_COLOR, drawShip } from './glyphs.ts';
import {
  BODY_LABEL,
  FITS,
  FIT_IDS,
  FIT_SOURCE,
  ECONOMY_GIFT,
  economyOf,
  WARDENS,
  wardenKindOf,
  wardenNames,
  goodsText,
  fleetText,
  LY_PER_SQUARE,
  NAME_MAX_LENGTH,
  WATCH_CYCLE_MS,
  WATCH_WINDOW_MS,
  gridLabel,
  nextWatch,
  paced,
  relicKind,
  searchSystems,
  type ChronicleEntry,
  type ChronicleKind,
  type Fit,
  type GalaxyData,
  type Route,
  type StarSystem,
  type SystemDetail,
} from '@galaxy/shared';
import type { BattleReport, GameStore } from './store.ts';
import { bodyColor } from './systemView.ts';

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

/** Turns an input and its list into a keyboard-navigable system picker. */
function attachAutocomplete(
  input: HTMLInputElement,
  list: HTMLUListElement,
  data: GalaxyData,
  onPick: (system: StarSystem) => void,
): void {
  const box = input.parentElement!;
  const regionName = new Map(data.regions.map((r) => [r.id, r.name]));
  let results: StarSystem[] = [];
  let active = 0;

  const close = () => {
    list.hidden = true;
    box.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
  };

  const choose = (system: StarSystem) => {
    input.value = system.name;
    close();
    input.blur();
    onPick(system);
  };

  const render = () => {
    list.replaceChildren();
    if (!input.value.trim()) return close();
    if (results.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'empty';
      empty.textContent = 'No systems found';
      list.append(empty);
    }
    results.forEach((system, i) => {
      const item = document.createElement('li');
      item.id = `${list.id}-${i}`;
      item.setAttribute('role', 'option');
      item.setAttribute('aria-selected', String(i === active));
      const name = document.createElement('span');
      name.textContent = system.name;
      const meta = document.createElement('small');
      meta.textContent = `${regionName.get(system.region) ?? ''} · ${gridLabel(system.gx, system.gy)}`;
      item.append(name, meta);
      // mousedown, not click, so it lands before the input's blur closes the list.
      item.addEventListener('mousedown', (e) => {
        e.preventDefault();
        choose(system);
      });
      list.append(item);
    });
    list.hidden = false;
    box.setAttribute('aria-expanded', 'true');
    if (results.length) input.setAttribute('aria-activedescendant', `${list.id}-${active}`);
  };

  input.addEventListener('input', () => {
    results = searchSystems(data.systems, input.value);
    active = 0;
    render();
  });
  input.addEventListener('focus', () => {
    if (input.value.trim()) {
      results = searchSystems(data.systems, input.value);
      render();
    }
  });
  input.addEventListener('blur', close);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!results.length) return;
      e.preventDefault();
      active = (active + (e.key === 'ArrowDown' ? 1 : -1) + results.length) % results.length;
      render();
    } else if (e.key === 'Enter' && !list.hidden && results[active]) {
      choose(results[active]!);
    } else if (e.key === 'Escape') {
      close();
      input.blur();
    }
  });
}

/** Main search box. Press "/" anywhere to focus it. */
export function setupSearch(data: GalaxyData, onPick: (system: StarSystem) => void): void {
  const input = el<HTMLInputElement>('search');
  attachAutocomplete(input, el<HTMLUListElement>('results'), data, onPick);
  window.addEventListener('keydown', (e) => {
    const typing = document.activeElement instanceof HTMLInputElement;
    if (e.key === '/' && !typing) {
      e.preventDefault();
      input.focus();
      input.select();
    }
  });
}

function flashButton(button: HTMLButtonElement, text: string): void {
  const original = button.dataset.label ?? button.textContent ?? '';
  button.dataset.label = original;
  button.textContent = text;
  setTimeout(() => (button.textContent = original), 1600);
}

async function copyLink(button: HTMLButtonElement, link: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(link);
    flashButton(button, 'Link copied');
  } catch {
    flashButton(button, 'Copy failed');
  }
}

/** A small picture of a fit's shape, pointing up. */
function fitIcon(fit: Fit): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const px = Math.max(2, Math.ceil(devicePixelRatio));
  canvas.width = canvas.height = 24 * px;
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d')!;
  ctx.scale(px, px);
  drawShip(ctx, 12, 13, -Math.PI / 2, 8, '#dfe7f5', false, fit);
  return canvas;
}

/** The numbers behind a fit, in a line. */
function fitFigures(fit: Fit): string {
  const { hull, damage, range, handling, travel } = FITS[fit];
  const journeys = travel === 1 ? '' : `, journeys take ${Math.round(Math.abs(travel - 1) * 100)}% ${travel < 1 ? 'less' : 'more'} time`;
  return `Hull ${hull}, guns ${damage} at range ${range}, speed ${handling.speed}${journeys}.`;
}

export interface Panel {
  show(system: StarSystem): void;
  hide(): void;
  /** Sets the "send ship" button, or hides it with null when there is no ship to send. */
  setSend(state: { label: string; enabled: boolean } | null): void;
  /** Says what the system's population means in the game, under that fact. */
  setPopulation(text: string): void;
  /** Sets the "build a ship" button, or hides it with null where this player cannot build. */
  setBuild(state: { label: string; enabled: boolean } | null): void;
  /**
   * Shows the choice of fits for building or refitting, or hides it with null.
   * `need` says what the chosen one lacks here, and `source` labels the button
   * that shows the nearest system with it.
   */
  setFits(state: { chosen: Fit; possible(fit: Fit): boolean; need: string | null; source: string | null } | null): void;
  /** The button that changes the selected ship's fit to the one chosen. */
  setRefit(state: { label: string; enabled: boolean } | null): void;
  /** Sets the "add defences" button, or hides it with null where this player cannot fortify. */
  setFortify(state: { label: string; enabled: boolean } | null): void;
  /** The button that mends damaged defences. */
  setRepair(state: { label: string; enabled: boolean } | null): void;
  /** The button that makes this system the player's capital. */
  setCapital(state: { label: string; enabled: boolean } | null): void;
  /** Says who holds the system, or hides the line with null when not in a game. */
  setOwner(owner: { text: string; color: string | null } | null): void;
  /** Describes the relic resting at the system, or hides the box with null. */
  setRelic(relic: { name: string; text: string } | null): void;
  /** The button that takes a relic aboard the selected ship or sets it down. */
  setRelicMove(state: { label: string; enabled: boolean } | null): void;
}

/** Details panel for the selected system. */
export function setupPanel(
  data: GalaxyData,
  handlers: {
    onClose(): void;
    onCentre(): void;
    onViewSystem(system: StarSystem): void;
    onRouteTo(system: StarSystem): void;
    onSend(system: StarSystem): void;
    onBuild(system: StarSystem): void;
    onPickFit(fit: Fit): void;
    onRefit(): void;
    onSource(): void;
    onFortify(system: StarSystem): void;
    onRepair(system: StarSystem): void;
    onCapital(system: StarSystem): void;
    onRelicMove(system: StarSystem): void;
    linkFor(system: StarSystem): string;
  },
): Panel {
  const panel = el<HTMLElement>('panel');
  const copy = el<HTMLButtonElement>('pCopy');
  const regions = new Map(data.regions.map((r) => [r.id, r]));
  let current: StarSystem | null = null;

  el('panelClose').addEventListener('click', handlers.onClose);
  el('pCentre').addEventListener('click', handlers.onCentre);
  el('pSystem').addEventListener('click', () => current && handlers.onViewSystem(current));
  el('pRoute').addEventListener('click', () => current && handlers.onRouteTo(current));
  const send = el<HTMLButtonElement>('pSend');
  send.addEventListener('click', () => current && handlers.onSend(current));
  const build = el<HTMLButtonElement>('pBuild');
  build.addEventListener('click', () => current && handlers.onBuild(current));
  const refit = el<HTMLButtonElement>('pRefit');
  refit.addEventListener('click', handlers.onRefit);
  const fits = el('pFits');
  const fitSource = el<HTMLButtonElement>('pFitSource');
  fitSource.addEventListener('click', handlers.onSource);
  const fitButtons = FIT_IDS.map((fit) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.append(fitIcon(fit), FITS[fit].name);
    button.addEventListener('click', () => handlers.onPickFit(fit));
    return button;
  });
  fits.querySelector('div')!.append(...fitButtons);
  const fortify = el<HTMLButtonElement>('pFortify');
  fortify.addEventListener('click', () => current && handlers.onFortify(current));
  const repair = el<HTMLButtonElement>('pRepair');
  repair.addEventListener('click', () => current && handlers.onRepair(current));
  const capital = el<HTMLButtonElement>('pCapital');
  capital.addEventListener('click', () => current && handlers.onCapital(current));
  const relicMove = el<HTMLButtonElement>('pRelicMove');
  relicMove.addEventListener('click', () => current && handlers.onRelicMove(current));
  const relic = el('pRelic');
  const owner = el('pOwner');
  const setButton = (button: HTMLButtonElement, state: { label: string; enabled: boolean } | null) => {
    button.hidden = state === null;
    if (!state) return;
    if (button.textContent !== state.label) button.textContent = state.label;
    button.disabled = !state.enabled;
  };
  copy.addEventListener('click', () => current && copyLink(copy, handlers.linkFor(current)));

  let populationNote: HTMLElement | null = null;

  return {
    show(system) {
      current = system;
      populationNote = null;
      const region = regions.get(system.region);
      el('pSwatch').style.background = region?.color ?? '#888';
      el('pRegion').textContent = region?.name ?? system.region;
      el('pName').textContent = system.name;
      el('pGrid').textContent = `Grid ${gridLabel(system.gx, system.gy)}`;
      el('pSector').textContent = system.sector;
      el('pDesc').textContent = system.desc ?? '';

      const facts = el('pFacts');
      facts.replaceChildren();
      const rows: [string, string | undefined][] = [
        ['Climate', system.facts?.climate],
        ['Terrain', system.facts?.terrain],
        ['Population', system.facts?.population],
        ['Economy', system.facts?.economy],
        ['Also known as', system.aliases?.join(', ')],
      ];
      for (const [label, value] of rows) {
        if (!value) continue;
        const dt = document.createElement('dt');
        dt.textContent = label;
        const dd = document.createElement('dd');
        dd.textContent = value;
        const economy = label === 'Economy' ? economyOf(system) : null;
        const kind = wardenKindOf(system);
        // What the fact means in the game.
        const meaning = economy
          ? `On your supply line: ${ECONOMY_GIFT[economy].replace(/^[A-Z]/, (first) => first.toLowerCase())}`
          : label === 'Terrain'
            ? `Wardens here are ${wardenNames(kind, 2)}: ${WARDENS[kind].text}`
            : null;
        if (meaning || label === 'Population') {
          const small = document.createElement('small');
          small.textContent = meaning ?? '';
          dd.append(small);
          // Its wording depends on the server's pace, so it is filled in from outside.
          if (label === 'Population') populationNote = small;
        }
        facts.append(dt, dd);
      }
      panel.hidden = false;
    },
    hide() {
      current = null;
      panel.hidden = true;
    },
    setSend: (state) => setButton(send, state),
    setBuild: (state) => setButton(build, state),
    setPopulation(text) {
      if (populationNote && populationNote.textContent !== text) populationNote.textContent = text;
    },
    setRefit: (state) => setButton(refit, state),
    setFits(state) {
      fits.hidden = state === null;
      if (state === null) return;
      fitButtons.forEach((button, i) => {
        const fit = FIT_IDS[i]!;
        const possible = state.possible(fit);
        button.setAttribute('aria-pressed', String(fit === state.chosen));
        button.classList.toggle('lacking', !possible);
        button.title = possible ? '' : `Needs ${FIT_SOURCE[fit]} on your supply line`;
      });
      const text = `${FITS[state.chosen].text} ${fitFigures(state.chosen)}`;
      if (el('pFitText').textContent !== text) el('pFitText').textContent = text;
      const need = el('pFitNeed');
      need.hidden = state.need === null;
      if (state.need !== null && need.textContent !== state.need) need.textContent = state.need;
      setButton(fitSource, state.source === null ? null : { label: state.source, enabled: true });
    },
    setFortify: (state) => setButton(fortify, state),
    setRepair: (state) => setButton(repair, state),
    setCapital: (state) => setButton(capital, state),
    setRelicMove: (state) => setButton(relicMove, state),
    setRelic(state) {
      relic.hidden = state === null;
      if (!state) return;
      const [name, text] = [relic.querySelector('b')!, relic.querySelector('span')!];
      if (name.textContent !== state.name) name.textContent = state.name;
      if (text.textContent !== state.text) text.textContent = state.text;
    },
    setOwner(state) {
      owner.hidden = state === null;
      if (!state) return;
      owner.querySelector('span')!.textContent = state.text;
      const swatch = owner.querySelector('i')!;
      swatch.style.background = state.color ?? 'transparent';
      swatch.style.borderColor = state.color ?? '';
    },
  };
}

export type LayerId = 'regions' | 'lanes' | 'names' | 'grid';
export type LayerState = Record<LayerId, boolean>;

const LAYER_KEY = 'atlas.layers';
const LAYER_DEFAULTS: LayerState = { regions: true, lanes: true, names: true, grid: false };

/** Layer toggle chips. The choice is remembered in this browser. */
export function setupLayers(onChange: (layers: LayerState) => void): void {
  const layers = { ...LAYER_DEFAULTS };
  try {
    const saved = JSON.parse(localStorage.getItem(LAYER_KEY) ?? '{}') as Partial<LayerState>;
    for (const id of Object.keys(layers) as LayerId[]) {
      if (typeof saved[id] === 'boolean') layers[id] = saved[id];
    }
  } catch {
    // Unreadable or blocked storage: keep the defaults.
  }

  const buttons = [...document.querySelectorAll<HTMLButtonElement>('.layers button[data-layer]')];
  const sync = () => {
    for (const button of buttons) {
      button.setAttribute('aria-pressed', String(layers[button.dataset.layer as LayerId]));
    }
    onChange({ ...layers });
  };
  for (const button of buttons) {
    button.addEventListener('click', () => {
      const id = button.dataset.layer as LayerId;
      layers[id] = !layers[id];
      try {
        localStorage.setItem(LAYER_KEY, JSON.stringify(layers));
      } catch {
        // Not saved; the toggle still applies for this visit.
      }
      sync();
    });
  }
  sync();
}

export function formatDistance(squares: number): string {
  return `${(Math.round((squares * LY_PER_SQUARE) / 100) * 100).toLocaleString('en')} ly`;
}

export function formatHours(hours: number): string {
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))} min`;
  if (hours < 10) return `${hours.toFixed(1)} h`;
  if (hours < 48) return `${Math.round(hours)} h`;
  const days = Math.floor(hours / 24);
  const rest = Math.round(hours - days * 24);
  return rest ? `${days} d ${rest} h` : `${days} d`;
}

export interface RoutePlanner {
  readonly isOpen: boolean;
  open(): void;
  /** Fills whichever end is empty (start first). Returns false if both are set. */
  fillEmpty(system: StarSystem): boolean;
  set(from: StarSystem | null, to: StarSystem | null): void;
  /** Shows a computed route, or a message when there is none. */
  show(route: Route | null, message?: string): void;
}

/** Route planner: two system pickers, a summary and a leg-by-leg breakdown. */
export function setupRoutePlanner(
  data: GalaxyData,
  handlers: {
    onChange(from: StarSystem | null, to: StarSystem | null): void;
    linkFor(from: StarSystem, to: StarSystem): string;
  },
): RoutePlanner {
  const toggle = el<HTMLButtonElement>('routeBtn');
  const panel = el<HTMLElement>('routePanel');
  const fromInput = el<HTMLInputElement>('routeFrom');
  const toInput = el<HTMLInputElement>('routeTo');
  const help = el('routeHelp');
  const result = el('routeResult');
  const copy = el<HTMLButtonElement>('routeCopy');
  const nameById = new Map(data.systems.map((s) => [s.id, s.name]));
  let from: StarSystem | null = null;
  let to: StarSystem | null = null;

  const setOpen = (open: boolean) => {
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    document.body.classList.toggle('planning', open);
  };

  const apply = (nextFrom: StarSystem | null, nextTo: StarSystem | null) => {
    from = nextFrom;
    to = nextTo;
    fromInput.value = from?.name ?? '';
    toInput.value = to?.name ?? '';
    handlers.onChange(from, to);
  };

  toggle.addEventListener('click', () => setOpen(Boolean(panel.hidden)));
  attachAutocomplete(fromInput, el<HTMLUListElement>('routeFromList'), data, (s) => apply(s, to));
  attachAutocomplete(toInput, el<HTMLUListElement>('routeToList'), data, (s) => apply(from, s));
  // Clearing a field by hand clears that end of the route.
  fromInput.addEventListener('input', () => {
    if (!fromInput.value && from) apply(null, to);
  });
  toInput.addEventListener('input', () => {
    if (!toInput.value && to) apply(from, null);
  });

  el('routeSwap').addEventListener('click', () => apply(to, from));
  el('routeClear').addEventListener('click', () => apply(null, null));
  copy.addEventListener('click', () => {
    if (from && to) void copyLink(copy, handlers.linkFor(from, to));
    else flashButton(copy, 'No route yet');
  });

  return {
    get isOpen() {
      return !panel.hidden;
    },
    open: () => setOpen(true),
    fillEmpty(system) {
      if (!from && system !== to) apply(system, to);
      else if (!to && system !== from) apply(from, system);
      else return false;
      return true;
    },
    set(nextFrom, nextTo) {
      apply(nextFrom, nextTo);
    },
    show(route, message) {
      result.hidden = !route;
      help.hidden = route !== null;
      help.textContent = message ?? 'Search for two systems, or click them on the map.';
      if (!route) return;

      el('routeTime').textContent = formatHours(route.hours);
      el('routeDist').textContent = formatDistance(route.distance);
      el('routeJumps').textContent = String(route.jumps);

      const legs = el('routeLegs');
      legs.replaceChildren();
      for (const leg of route.legs) {
        const item = document.createElement('li');
        const swatch = document.createElement('i');
        swatch.style.background = leg.color ?? '#5d6b82';
        const title = document.createElement('span');
        const end = nameById.get(leg.path[leg.path.length - 1]!) ?? '';
        const hops = leg.path.length - 1;
        const label =
          leg.kind === 'open' ? `Open space, ${hops} ${hops === 1 ? 'jump' : 'jumps'}` : leg.kind === 'minor' ? 'Minor lane' : leg.name;
        title.textContent = `${label} to ${end}`;
        const meta = document.createElement('small');
        meta.textContent = `${formatDistance(leg.distance)} · ${formatHours(leg.hours)}`;
        item.append(swatch, title, meta);
        legs.append(item);
      }
    },
  };
}

export interface SystemPanel {
  show(system: StarSystem, detail: SystemDetail): void;
  hide(): void;
  /** Marks the followed world in the list, or none with -1. */
  setFocus(body: number): void;
}

/** Side panel for the star-system close-up: its suns and a list of worlds. */
export function setupSystemPanel(
  data: GalaxyData,
  handlers: { onBack(): void; onFocus(body: number): void },
): SystemPanel {
  const panel = el<HTMLElement>('systemPanel');
  const list = el('sysBodies');
  const regionName = new Map(data.regions.map((r) => [r.id, r.name]));
  let buttons: HTMLButtonElement[] = [];
  let focused = -1;

  el('sysBack').addEventListener('click', handlers.onBack);
  const more = el('sysMore');
  /** On a phone, whether everything about the system is shown while flying there, or only what matters now. */
  const setMore = (open: boolean) => {
    document.body.classList.toggle('system-open', open);
    more.setAttribute('aria-expanded', String(open));
    more.textContent = open ? 'Less' : 'More';
    if (!open) panel.scrollTop = 0;
  };
  more.addEventListener('click', () => setMore(!document.body.classList.contains('system-open')));

  const setFocus = (body: number) => {
    focused = body;
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === body)));
  };

  return {
    show(system, detail) {
      el('sysName').textContent = `${system.name} system`;
      el('sysMeta').textContent = `${regionName.get(system.region) ?? system.region} · Grid ${gridLabel(system.gx, system.gy)}`;
      const kinds = detail.stars.map((star) => star.kind.toLowerCase());
      el('sysStars').textContent =
        detail.stars.length === 1 ? `One sun: ${/^[aeiou]/.test(kinds[0]!) ? 'an' : 'a'} ${kinds[0]}.` : `${detail.stars.length} suns: ${kinds.join(', ')}.`;

      list.replaceChildren();
      buttons = detail.bodies.map((body, i) => {
        const button = document.createElement('button');
        button.type = 'button';
        const swatch = document.createElement('i');
        swatch.style.background = bodyColor(body);
        const name = document.createElement('b');
        name.textContent = body.name;
        if (body.main) name.className = 'main';
        const meta = document.createElement('small');
        const parts = [BODY_LABEL[body.kind], `${body.orbit} AU`];
        if (body.moons) parts.push(`${body.moons} ${body.moons === 1 ? 'moon' : 'moons'}`);
        if (body.rings) parts.push('rings');
        meta.textContent = parts.join(' · ');
        button.append(swatch, name, meta);
        // Clicking the followed world again returns to the overview.
        button.addEventListener('click', () => handlers.onFocus(focused === i ? -1 : i));
        const item = document.createElement('li');
        item.append(button);
        list.append(item);
        return button;
      });
      if (detail.beltAfter !== null) {
        const note = document.createElement('li');
        const small = document.createElement('small');
        small.textContent = `Asteroid belt beyond ${detail.bodies[detail.beltAfter]!.name}. Its rocks wear down ships that fly through it, all but Bulwarks.`;
        note.append(small);
        note.style.padding = '6px 8px';
        list.append(note);
      }
      setFocus(-1);
      setMore(false);
      panel.hidden = false;
    },
    hide() {
      panel.hidden = true;
    },
    setFocus,
  };
}

const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`;
const MAX_STANDINGS = 6;

/**
 * A list whose rows are rebuilt only when `key` changes, so buttons keep
 * their hover and focus while the text inside them is updated in place.
 */
function keyedList(list: HTMLElement, onPick: (id: string) => void, onAction?: (id: string) => void, onSecond?: (id: string) => void) {
  let built = '';
  type Action = { label: string; hint: string } | null;
  /** `action` and `second` label small buttons beside the row; null hides one. */
  return (rows: { id: string; color: string; title: string; detail: string; pressed?: boolean; dim?: boolean; action?: Action; second?: Action }[]) => {
    const key = rows.map((r) => `${r.id}|${r.color}`).join('\n');
    if (key !== built) {
      built = key;
      list.replaceChildren(
        ...rows.map((row) => {
          const button = document.createElement('button');
          button.type = 'button';
          const swatch = document.createElement('i');
          swatch.style.background = row.color;
          button.append(swatch, document.createElement('span'), document.createElement('small'));
          button.addEventListener('click', () => onPick(row.id));
          const item = document.createElement('li');
          item.append(button);
          if (onAction) {
            const action = document.createElement('button');
            action.type = 'button';
            action.className = 'pact';
            action.addEventListener('click', () => onAction(row.id));
            item.append(action);
          }
          if (onSecond) {
            const second = document.createElement('button');
            second.type = 'button';
            second.className = 'pact';
            second.addEventListener('click', () => onSecond(row.id));
            item.append(second);
          }
          return item;
        }),
      );
    }
    rows.forEach((row, i) => {
      const item = list.children[i] as HTMLElement;
      const button = item.firstElementChild as HTMLButtonElement;
      const [, title, detail] = button.children as unknown as HTMLElement[];
      if (title!.textContent !== row.title) title!.textContent = row.title;
      if (detail!.textContent !== row.detail) detail!.textContent = row.detail;
      if (row.pressed !== undefined) button.setAttribute('aria-pressed', String(row.pressed));
      item.classList.toggle('offline', row.dim === true);
      [row.action, row.second].forEach((wanted, n) => {
        const action = item.children[n + 1] as HTMLButtonElement | undefined;
        if (!action) return;
        action.hidden = !wanted;
        if (wanted && action.textContent !== wanted.label) {
          action.textContent = wanted.label;
          action.title = wanted.hint;
        }
      });
    });
  };
}

/**
 * The multiplayer card: connection state, this pilot's name, credits and
 * ships, and the standings. It only reads the store; orders go out through
 * `handlers`.
 */
/** The card that asks for an invitation when the server will not let this player in without one. */
export function setupGate(store: GameStore, onEnter: (invite: string) => void): void {
  const card = el('gate');
  const code = el<HTMLInputElement>('gateCode');
  const why = el('gateWhy');
  el<HTMLFormElement>('gateForm').addEventListener('submit', (event) => {
    event.preventDefault();
    onEnter(code.value);
  });
  store.subscribe(() => {
    // It stays while a code is being tried, so that it does not flicker.
    if (store.link === 'connecting') return;
    const barred = store.link === 'barred';
    if (!barred && card.hidden) return;
    document.body.classList.toggle('barred', barred);
    card.hidden = !barred;
    if (!barred) return;
    el('gateTitle').textContent = store.uninvited ? 'This galaxy is by invitation' : 'You are not in the game';
    el('gateText').textContent = store.uninvited
      ? 'Enter the code you were given to start playing. You can look round the map without one.'
      : 'To start a new pilot, press Join. If this galaxy is by invitation, enter your code first.';
    why.textContent = store.barred;
    why.hidden = store.barred === '';
  });
}

export function setupFleet(
  data: GalaxyData,
  store: GameStore,
  handlers: {
    onRename(name: string): void;
    /** A ship row was clicked. */
    onPickShip(shipId: string): void;
    /** A pilot in the standings was clicked. */
    onFind(playerId: string): void;
    /** The alliance button beside a pilot was clicked. */
    onPact(playerId: string): void;
    /** The button to turn down a pilot's offer was clicked. */
    onDecline(playerId: string): void;
    onOrder(shipId: string, order: 'guard' | 'relieve' | 'patrol'): void;
    /** "Start now" beside the watch was clicked. */
    onWatch(): void;
    selectedShip(): string | null;
    /** Every ship the next order to fly somewhere goes to: the selected one and those going with it. */
    convoy(): ReadonlySet<string>;
    /** Adds a ship docked beside the selected one to the convoy, or leaves it out again. */
    onJoinConvoy(shipId: string): void;
    /** Adds every ship docked beside the selected one, or leaves them all out again if they are in already. */
    onWholeConvoy(): void;
    /** What the Tide means for this player now: see tideStatus() in tide.ts. */
    tideStatus(): { text: string; clock: string; near: boolean };
    /** The system selected on the map, which a patrol would run to. */
    selectedSystem(): string | null;
  },
): void {
  const systemName = new Map(data.systems.map((s) => [s.id, s.name]));
  const nameOf = (id: string) => systemName.get(id) ?? 'an unknown system';
  const dot = el('fleetDot');
  const link = el('fleetLink');
  const body = el('fleetBody');
  const form = el<HTMLFormElement>('fleetNameForm');
  const input = el<HTMLInputElement>('fleetNameInput');
  input.maxLength = NAME_MAX_LENGTH;
  const shipList = keyedList(el('fleetShips'), handlers.onPickShip, (shipId) => {
    handlers.onJoinConvoy(shipId);
    render();
  });
  const report = el('fleetBattle');
  let reported: BattleReport | null = null;
  el('battleDismiss').addEventListener('click', () => store.dismissReport());
  el('fleetConvoyAll').addEventListener('click', () => {
    handlers.onWholeConvoy();
    render();
  });
  const standings = keyedList(el('fleetPilots'), handlers.onFind, handlers.onPact, handlers.onDecline);
  const pactButton = {
    none: { label: 'Ally', hint: 'Offer an alliance' },
    invited: { label: 'Accept', hint: 'Accept their offer of an alliance' },
    offered: { label: 'Withdraw', hint: 'Withdraw your offer of an alliance' },
    ally: { label: 'Break', hint: 'Break your alliance. The break starts at the system you have selected if you hold it or have a ship there, otherwise where your selected ship is docked or at your capital, and spreads from there at ship speed.' },
  };
  const orders = el('fleetOrders');
  const orderButtons = [...orders.querySelectorAll<HTMLButtonElement>('button[data-order]')];
  for (const button of orderButtons) {
    button.addEventListener('click', () => {
      const ship = handlers.selectedShip();
      if (ship) handlers.onOrder(ship, button.dataset.order as 'guard' | 'relieve' | 'patrol');
    });
  }
  el('fleetWatchSet').addEventListener('click', handlers.onWatch);
  const toggle = el<HTMLButtonElement>('fleetToggle');
  const summary = el('fleetSummary');
  toggle.addEventListener('click', () => {
    const open = !document.body.classList.contains('fleet-open');
    document.body.classList.toggle('fleet-open', open);
    toggle.setAttribute('aria-expanded', String(open));
  });
  const pactNote = { none: '', invited: 'Offers an alliance · ', offered: 'Offer sent · ', ally: 'Ally · ' };

  const render = () => {
    const online = store.link === 'online';
    const me = store.me;
    dot.classList.toggle('online', online);
    el('fleet').classList.toggle('down', store.link === 'offline');
    body.hidden = !online || !me;
    if (!online || !me) {
      link.textContent =
        store.link === 'connecting'
          ? 'Connecting…'
          : store.link === 'barred'
            ? 'Not in the game yet.'
            : 'Game server not reachable. Your ships and systems are safe and will reappear when it is back. Retrying…';
      summary.textContent = store.link === 'connecting' ? 'Connecting…' : 'Game server not reachable';
      return;
    }

    const now = store.now();
    const pilotsOnline = [...store.players.values()].filter((p) => p.online).length;
    link.textContent = pilotsOnline <= 1 ? 'Online · only you so far' : `Online · ${pilotsOnline} pilots`;
    el('fleetName').textContent = me.name;
    const held = store.systemsOf(me.id);
    const cutOff = store.cutOffOf(me.id);
    const supply = held > 0 && me.capital === null ? ' · no capital' : cutOff > 0 ? ` · ${cutOff} cut off` : '';
    el('fleetWealth').textContent = `${Math.floor(store.myCredits)} credits · ${formatRate(me.income)} · ${plural(held, 'system')}${supply} · ${me.renown} Renown`;
    const gives = goodsText(store.line.goods, (fit) => FITS[fit].name);
    const goodsLine = gives.length === 0 ? '' : `Supply line: ${gives.join(', ')}.`;
    if (el('fleetGoods').textContent !== goodsLine) el('fleetGoods').textContent = goodsLine;
    const wielded = store.relicsOf(me.id).map((r) => relicKind(r.id).name.replace(/^The/, 'the'));
    const relicText = wielded.length === 0 ? '' : `You wield ${wielded.length === 1 ? wielded[0] : `${wielded.slice(0, -1).join(', ')} and ${wielded.at(-1)}`}.`;
    if (el('fleetRelics').textContent !== relicText) el('fleetRelics').textContent = relicText;
    const tideLine = el('fleetTide');
    const { text: tideText, clock, near } = handlers.tideStatus();
    if (tideLine.textContent !== tideText) tideLine.textContent = tideText;
    // The strip a phone shows: what this pilot has, and the one clock that matters most.
    const brief = `${Math.floor(store.myCredits)} cr · ${plural(held, 'system')} · ${plural(store.myShips.length, 'ship')}${clock}`;
    if (summary.textContent !== brief) summary.textContent = brief;
    toggle.classList.toggle('near', near);
    tideLine.classList.toggle('near', near);
    el('fleetNotice').textContent = store.notice ?? '';
    const latest = store.reports.at(-1) ?? null;
    if (latest !== reported) {
      reported = latest;
      report.hidden = latest === null;
      if (latest) {
        el('battleTitle').textContent = latest.title;
        el('battleWhere').textContent = latest.where;
        el('battleWhy').textContent = latest.why;
        el('battleSides').replaceChildren(
          ...latest.sides.flatMap(({ name, force }) => {
            const who = document.createElement('dt');
            who.textContent = name;
            const what = document.createElement('dd');
            const all = force.lost.length === force.ships.length;
            const share = Math.max(1, Math.round((force.hullLeft / force.hull) * 100));
            what.textContent = `${fleetText(force.ships)} · lost ${all ? (force.ships.length === 1 ? 'it' : 'them all') : force.lost.length === 0 ? 'none' : fleetText(force.lost)}${all ? '' : ` · ${share}% of its hull left`}`;
            return [who, what];
          }),
        );
      }
    }
    const cycle = paced(WATCH_CYCLE_MS, store.pace);
    const next = nextWatch(me.watch, now, store.pace);
    const open = next - cycle + paced(WATCH_WINDOW_MS, store.pace) - now;
    el('fleetWatch').textContent = open > 0 ? `On watch · ${formatCountdown(open)} left` : `Next watch in ${formatCountdown(next - now)}`;

    const ships = store.myShips;
    el('fleetShipsTitle').textContent = `Ships · ${ships.length} of ${store.fleetCapOf(me.id)}${store.myBuilds.length > 0 ? ` · ${store.myBuilds.length} being built` : ''}`;
    const selected = handlers.selectedShip();
    const convoy = handlers.convoy();
    const lead = ships.find((ship) => ship.id === selected);
    shipList([
      ...ships.map((ship, i) => {
        let detail = `Docked at ${nameOf(ship.at)}`;
        if (ship.journey) {
          const last = ship.journey.stops[ship.journey.stops.length - 1]!;
          detail = `To ${nameOf(last.id)} · ${formatCountdown(last.at - now)}`;
        } else if (ship.claim) {
          const besieging = store.holdings.has(ship.at) && !store.darkAt.has(ship.at);
          detail = `${besieging ? 'Besieging' : 'Claiming'} ${nameOf(ship.at)} · ${formatCountdown(ship.claim.doneAt - now)}`;
        }
        if (ship.order.kind === 'relieve') detail += ' · relieves sieges';
        else if (ship.order.kind === 'patrol') detail += ' · on patrol';
        const cargo = store.cargoOf(ship.id);
        if (cargo) detail += ` · carrying ${relicKind(cargo.id).name.replace(/^The/, 'the')}`;
        return { id: ship.id, color: me.color, title: `Ship ${i + 1} · ${FITS[ship.fit].name}`, detail, pressed: ship.id === selected,
          // Ships docked beside the selected one can be sent along with it.
          action: !lead || lead.journey || ship.journey || ship === lead || ship.at !== lead.at ? null : convoy.has(ship.id) ? { label: 'Leave out', hint: 'Do not send this ship with the selected one' } : { label: 'Add', hint: 'Send this ship with the selected one, as a convoy' },
        };
      }),
      ...store.myBuilds.map((build) => {
        const { left, held } = store.buildState(build);
        const wait = held === 'dark' ? 'finished, held until it is supplied' : held === 'enemy' ? 'finished, held while enemies are there' : `ready in ${formatCountdown(left)}`;
        return { id: build.id, color: me.color, title: `${FITS[build.fit].name} being built`, detail: `At ${nameOf(build.at)} · ${wait}`, pressed: false };
      }),
    ]);
    const chosen = ships.findIndex((ship) => ship.id === selected);
    // The convoy the next order goes to, and a shortcut to everything docked beside the selected ship.
    const beside = lead && !lead.journey ? ships.filter((ship) => !ship.journey && ship.at === lead.at) : [];
    el('fleetConvoy').hidden = convoy.size < 2 && beside.length < 2;
    if (!el('fleetConvoy').hidden) {
      const members = ships.filter((ship) => convoy.has(ship.id));
      const slowest = members.reduce((a, b) => (FITS[b.fit].travel > FITS[a.fit].travel ? b : a), members[0]!);
      const mixed = members.some((ship) => FITS[ship.fit].travel !== FITS[slowest.fit].travel);
      const pace = mixed ? `, at the pace of a ${FITS[slowest.fit].name}` : '';
      const text = members.length < 2 ? 'Ships sent together fly and fight as a convoy.' : `Convoy of ${members.length}: ${fleetText(members.map((ship) => ship.fit))}${pace}`;
      if (el('fleetConvoyText').textContent !== text) el('fleetConvoyText').textContent = text;
      const all = el('fleetConvoyAll');
      all.hidden = beside.length < 2;
      const label = convoy.size === beside.length ? 'Just the selected ship' : `All ${beside.length} at ${nameOf(lead!.at)}`;
      if (all.textContent !== label) all.textContent = label;
    }
    orders.hidden = chosen < 0;
    if (chosen >= 0) {
      const ship = ships[chosen]!;
      const stops = ship.journey?.stops;
      const base = stops ? stops[stops.length - 1]!.id : ship.at;
      const target = handlers.selectedSystem();
      const patrol = ship.order.kind === 'patrol' ? ship.order.between : null;
      el('fleetOrdersFor').textContent = `Standing order for Ship ${chosen + 1}${patrol ? `: patrolling ${nameOf(patrol[0])} to ${nameOf(patrol[1])}` : ''}`;
      for (const button of orderButtons) {
        const kind = button.dataset.order!;
        button.setAttribute('aria-pressed', String(ship.order.kind === kind));
        if (kind !== 'patrol') continue;
        button.disabled = !target || target === base;
        const label = button.disabled ? 'Patrol: select a system' : `Patrol to ${nameOf(target!)}`;
        if (button.textContent !== label) button.textContent = label;
      }
    }

    // Everyone who holds something, has banked Renown or is here now: most Renown first, then biggest holdings.
    const ranked = [...store.players.values()]
      .map((p) => ({ p, systems: store.systemsOf(p.id) }))
      .filter(({ p, systems }) => systems > 0 || p.renown > 0 || p.online || store.relation(p.id) !== 'none')
      .sort((a, b) => b.p.renown - a.p.renown || b.systems - a.systems || a.p.name.localeCompare(b.p.name))
      .slice(0, MAX_STANDINGS);
    standings(
      ranked.map(({ p, systems }) => {
        const relation = store.relation(p.id);
        const breaking = store.riftWith(p.id) !== null;
        return {
          id: p.id,
          color: p.color,
          title: p.id === me.id ? `${p.name} (you)` : p.name,
          detail: `${breaking ? 'Alliance breaking · ' : pactNote[relation]}${p.renown} Renown · ${plural(systems, 'system')} · ${plural(store.shipsOf(p.id).length, 'ship')}${store.relicsOf(p.id).length ? ` · ${plural(store.relicsOf(p.id).length, 'relic')}` : ''}${p.online ? '' : ' · away'}`,
          dim: !p.online,
          // No new alliance can be made with someone while a break with them is still spreading.
          action: p.id === me.id || breaking ? null : pactButton[relation],
          second: relation === 'invited' ? { label: 'Decline', hint: 'Turn down their offer of an alliance' } : null,
        };
      }),
    );
  };

  el('fleetRename').addEventListener('click', () => {
    form.hidden = !form.hidden;
    if (form.hidden) return;
    input.value = store.me?.name ?? '';
    input.select();
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (input.value.trim()) handlers.onRename(input.value);
    form.hidden = true;
  });

  store.subscribe(render);
  // Countdowns and credits tick even when nothing arrives from the server.
  setInterval(render, 500);
  render();
}

const CHRONICLE_LABEL: Record<ChronicleKind, string> = {
  arrival: 'Arrival',
  tide: 'The Tide',
  capital: 'A capital falls',
  conquest: 'Conquest',
  alliance: 'Alliance',
  betrayal: 'Betrayal',
  battle: 'Battle',
  relic: 'Relic',
  departure: 'Departure',
};

/**
 * The chronicle: the galaxy's history as the server wrote it, newest first.
 * It opens from its button among the map controls, which shows a dot while
 * there is something this player has not read. `seenKey` is where this
 * browser remembers how far they have read.
 */
export function setupChronicle(store: GameStore, seenKey: string, onGo: (entry: ChronicleEntry) => void): void {
  const panel = el('chronicle');
  const list = el('chronicleList');
  const button = el<HTMLButtonElement>('chronicleBtn');
  const empty = el('chronicleEmpty');
  let built = '';
  let seen = 0;
  try {
    seen = Number(localStorage.getItem(seenKey)) || 0;
  } catch {
    // Without storage everything counts as unread on each visit.
  }
  const colorOf = (entry: ChronicleEntry): string => {
    if (entry.kind === 'tide') return TIDE_COLOR;
    if (entry.kind === 'betrayal') return RIFT_COLOR;
    if (entry.kind === 'relic') return RELIC_COLOR;
    return store.players.get(entry.who ?? '')?.color ?? '';
  };

  const render = () => {
    const entries = store.link === 'online' ? store.chronicle : [];
    const latest = entries.at(-1)?.id ?? 0;
    const open = !panel.hidden;
    if (open && latest > seen) {
      seen = latest;
      try {
        localStorage.setItem(seenKey, String(seen));
      } catch {
        // See above.
      }
    }
    button.classList.toggle('unread', latest > seen);
    if (!open) return;
    empty.hidden = entries.length > 0;
    const now = store.now();
    // Rows are rebuilt only when the entries change; the times beside them are brought up to date in place.
    const key = `${entries[0]?.id ?? 0}-${latest}`;
    if (key !== built) {
      built = key;
      list.replaceChildren(
        ...[...entries].reverse().map((entry) => {
          const row = document.createElement('button');
          row.type = 'button';
          const bar = document.createElement('i');
          const color = colorOf(entry);
          if (color) bar.style.background = color;
          const text = document.createElement('span');
          text.textContent = entry.text;
          row.append(bar, text, document.createElement('small'));
          row.addEventListener('click', () => onGo(entry));
          const item = document.createElement('li');
          item.append(row);
          return item;
        }),
      );
    }
    [...entries].reverse().forEach((entry, i) => {
      const small = list.children[i]?.querySelector('small');
      const when = `${CHRONICLE_LABEL[entry.kind]} · ${formatAgo(now - entry.at)}`;
      if (small && small.textContent !== when) small.textContent = when;
    });
  };

  const setOpen = (open: boolean) => {
    panel.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
    document.body.classList.toggle('chronicling', open);
    render();
  };
  button.addEventListener('click', () => setOpen(Boolean(panel.hidden)));
  el('chronicleClose').addEventListener('click', () => setOpen(false));
  store.subscribe(render);
  setInterval(render, 20_000);
  render();
}
