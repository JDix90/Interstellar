import { RIFT_COLOR, TIDE_COLOR } from './events.ts';
import { formatAgo } from './format.ts';
import { ownHistory, type OwnEntry } from './homecoming.ts';
import type { GreatAct, GreatPanel } from './greatworks.ts';
import { RELIC_COLOR, HEART_COLOR, SIGNAL_COLOR, drawShip } from './glyphs.ts';
import {
  PARTS,
  ROLE_INFO,
  type Role,
  BODY_LABEL,
  FITS,
  FIT_IDS,
  FIT_PART,
  oneOf,
  ECONOMY_GIFT,
  economyOf,
  WARDENS,
  wardenKindOf,
  wardenNames,
  gridLabel,
  searchSystems,
  type ChronicleEntry,
  type ChronicleKind,
  type Fit,
  type GalaxyData,
  type StarSystem,
  type SystemDetail,
} from '@galaxy/shared';
import type { PirateChoice } from './pirates.ts';
import type { GameStore } from './store.ts';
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
export function fitIcon(fit: Fit, color = '#dfe7f5'): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  const px = Math.max(2, Math.ceil(devicePixelRatio));
  canvas.width = canvas.height = 24 * px;
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d')!;
  ctx.scale(px, px);
  drawShip(ctx, 12, 13, -Math.PI / 2, 8, color, false, fit);
  return canvas;
}

/** The numbers behind a fit, in a line. */
function fitFigures(fit: Fit): string {
  const { hull, damage, range, handling, travel } = FITS[fit];
  if (fit === 'rigger') return '';
  const journeys = travel === 1 ? '' : `, journeys take ${Math.round(Math.abs(travel - 1) * 100)}% ${travel < 1 ? 'less' : 'more'} time`;
  return `Hull ${hull}, guns ${damage} at range ${range}, speed ${handling.speed}${journeys}.`;
}

/** Every kind there is to build. The last two only show where they can be built: a Rigger at a shipyard, and a flagship at a great yard. */
const FITS_SHOWN: Fit[] = [...FIT_IDS, 'rigger', 'flagship'];

/** One figure about a system: what it is, how much, and more about it. */
export interface Stat {
  label: string;
  value: string;
  note?: string;
  tone?: 'good' | 'danger';
}

export interface Tag {
  text: string;
  tone?: 'good' | 'warn' | 'danger';
}

export interface Panel {
  show(system: StarSystem): void;
  hide(): void;
  /** Sets the "send ship" button, or hides it with null when there is no ship to send. */
  setSend(state: { label: string; enabled: boolean } | null): void;
  /** Says what the system's population means in the game, under that fact. */
  setPopulation(text: string): void;
  /** Lists the ships this player has ordered here, with how each is getting on and what cancelling it gives back, and says anything that stands in the way of that. */
  setQueue(ordered: readonly { id: string; fit: Fit; text: string; refund: string; locked: boolean }[], note: string | null): void;
  /** Sets the "build a ship" button, or hides it with null where this player cannot build. */
  setBuild(state: { label: string; enabled: boolean } | null): void;
  /**
   * Shows the choice of fits for building or refitting, or hides it with null.
   * `need` says what the chosen one lacks here, and `source` labels the button
   * that shows the nearest system with it.
   */
  setFits(state: { chosen: Fit; rigger: boolean; flagship: boolean; keep: string; possible(fit: Fit): boolean; need: string | null; source: string | null } | null): void;
  /** The button that changes the selected ship's fit to the one chosen. */
  setRefit(state: { label: string; enabled: boolean } | null): void;
  /** Sets the button that has a Cutter scan the worlds here, or hides it with null. */
  setScan(state: { label: string; enabled: boolean } | null): void;
  /** Sets the "add defences" button, or hides it with null where this player cannot fortify. */
  setFortify(state: { label: string; enabled: boolean } | null): void;
  /** The button that mends damaged defences. */
  setRepair(state: { label: string; enabled: boolean } | null): void;
  /** The button that makes this system the player's capital. */
  setCapital(state: { label: string; enabled: boolean } | null): void;
  /** The button that gives the system up, or why it cannot be. */
  /** The button that calls the Tide to the system, for whoever holds the Heart. */
  setCall(state: { label: string; enabled: boolean; why: string } | null): void;
  setAbandon(state: { enabled: boolean; why: string } | null): void;
  /** Says who holds the system, what matters most about it in figures, and anything else in a few words each. Null hides it all when not in a game. */
  setOwner(owner: { text: string; color: string | null; stats: Stat[]; tags: Tag[] } | null): void;
  /** Who runs the system, and what it builds by itself. Null where there is nothing to decide. */
  setRun(state: { governor: { label: string; text: string } | null; roles: Role[]; role: Role | null; plan: string | null } | null): void;
  /** The great work there, or one that could be, and what can be done about it. */
  setGreat(state: GreatPanel | null): void;
  /** What a pirate can do about the system, or what is known of a pirate's den there. */
  setPirate(choice: PirateChoice | null): void;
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
    onSend(system: StarSystem): void;
    onBuild(system: StarSystem): void;
    onCancel(build: string): void;
    onPickFit(fit: Fit): void;
    onRefit(): void;
    onSource(): void;
    onFortify(system: StarSystem): void;
    onRepair(system: StarSystem): void;
    onScan(system: StarSystem): void;
    onCapital(system: StarSystem): void;
    onAbandon(system: StarSystem): void;
  /** Calls the Tide to a system. */
  onCall(system: StarSystem): void;
    onRelicMove(system: StarSystem): void;
    onPirate(system: StarSystem, act: NonNullable<PirateChoice['act']>['kind']): void;
    /** The button about whoever runs a system. */
    onGovernor(system: StarSystem): void;
    onRole(system: StarSystem, role: Role | null): void;
    onGreat(system: StarSystem, act: GreatAct): void;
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
  const send = el<HTMLButtonElement>('pSend');
  send.addEventListener('click', () => current && handlers.onSend(current));
  const build = el<HTMLButtonElement>('pBuild');
  build.addEventListener('click', () => current && handlers.onBuild(current));
  const queue = el('pQueue');
  const queueNote = el('pQueueNote');
  const refit = el<HTMLButtonElement>('pRefit');
  refit.addEventListener('click', handlers.onRefit);
  const fits = el('pFits');
  const fitSource = el<HTMLButtonElement>('pFitSource');
  fitSource.addEventListener('click', handlers.onSource);
  const fitButtons = FITS_SHOWN.map((fit) => {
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
  const scan = el<HTMLButtonElement>('pScan');
  scan.addEventListener('click', () => current && handlers.onScan(current));
  const capital = el<HTMLButtonElement>('pCapital');
  capital.addEventListener('click', () => current && handlers.onCapital(current));
  const call = el<HTMLButtonElement>('pCallAct');
  call.addEventListener('click', () => current && handlers.onCall(current));
  const abandon = el<HTMLButtonElement>('pAbandon');
  /** Giving a system up takes a second press, in time. */
  let sure: { system: string; until: number } | null = null;
  const abandoning = () => sure !== null && sure.system === current?.id && sure.until > Date.now();
  const nameAbandon = () => {
    const label = abandoning() ? 'Give it up for good?' : 'Abandon this system';
    if (abandon.textContent !== label) abandon.textContent = label;
    abandon.classList.toggle('sure', abandoning());
  };
  abandon.addEventListener('click', () => {
    if (!current) return;
    if (abandoning()) {
      handlers.onAbandon(current);
      sure = null;
    } else sure = { system: current.id, until: Date.now() + 4000 };
    nameAbandon();
  });
  const relicMove = el<HTMLButtonElement>('pRelicMove');
  relicMove.addEventListener('click', () => current && handlers.onRelicMove(current));
  const pirate = el<HTMLButtonElement>('pPirateAct');
  let pirateAct: PirateChoice['act'] = null;
  pirate.addEventListener('click', () => current && pirateAct && handlers.onPirate(current, pirateAct.kind));
  const governor = el<HTMLButtonElement>('pGovernor');
  governor.addEventListener('click', () => current && handlers.onGovernor(current));
  const roles = el('pRoles');
  /** What can be done about a great work, and which of that is about to be, if it is pressed again in time. */
  let greatButtons: GreatPanel['buttons'] = [];
  let greatSure: { i: number; until: number } | null = null;
  const nameGreat = () => {
    [...el('pGreatActs').children].forEach((child, i) => {
      const { label, enabled, why, sure: ask, act } = greatButtons[i]!;
      const asking = greatSure?.i === i && greatSure.until > Date.now();
      setButton(child as HTMLButtonElement, { label: asking ? ask! : label, enabled });
      child.classList.toggle('sure', asking);
      child.classList.toggle('quiet', act.do === 'dismantle');
      (child as HTMLElement).title = why;
    });
    // What each kind is for has to be known before one is chosen, on a phone too.
    const kinds = greatButtons.filter(({ act }) => act.do === 'begin');
    const told = kinds.length === 0 ? '' : greatSure && greatSure.until > Date.now() ? greatButtons[greatSure.i]!.why : 'Press one to read what it does.';
    if (el('pGreatWhy').textContent !== told) el('pGreatWhy').textContent = told;
    el('pGreatWhy').hidden = told === '';
  };
  const relic = el('pRelic');
  const owner = el('pOwner');
  const setButton = (button: HTMLButtonElement, state: { label: string; enabled: boolean } | null) => {
    button.hidden = state === null;
    if (!state) return;
    if (button.textContent !== state.label) button.textContent = state.label;
    button.disabled = !state.enabled;
  };
  /** Shows a part of the panel only while there is something in it. */
  const tidy = () => {
    el('pYard').hidden = fits.hidden && build.hidden && refit.hidden && queue.hidden;
    el('pWorks').hidden = [scan, repair, fortify, capital, relicMove].every((button) => button.hidden);
  };
  let told = '';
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
      el('pGrid').textContent = `${system.sector}, grid ${gridLabel(system.gx, system.gy)}`;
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
    setQueue(ordered, note) {
      queue.hidden = ordered.length === 0;
      queueNote.hidden = note === null;
      if (note !== null && queueNote.textContent !== note) queueNote.textContent = note;
      const key = ordered.map(({ id }) => id).join();
      if (queue.dataset.key !== key) {
        queue.dataset.key = key;
        queue.replaceChildren(
          ...ordered.map(({ id, fit, refund }) => {
            const item = document.createElement('li');
            const name = document.createElement('span');
            name.textContent = FITS[fit].name;
            const cancel = document.createElement('button');
            cancel.type = 'button';
            cancel.textContent = 'Cancel';
            cancel.title = `Cancel this ${FITS[fit].name} and get back ${refund}`;
            cancel.setAttribute('aria-label', cancel.title);
            // The next one moves up under the pointer, so the second half of a double click is not meant for it.
            cancel.addEventListener('click', (event) => event.detail < 2 && handlers.onCancel(id));
            item.append(fitIcon(fit), name, document.createElement('small'), cancel);
            return item;
          }),
        );
      }
      ordered.forEach(({ text, locked }, i) => {
        queue.children[i]!.querySelector('button')!.disabled = locked;
        const small = queue.children[i]!.querySelector('small')!;
        if (small.textContent !== text) small.textContent = text;
      });
      tidy();
    },
    setBuild(state) {
      setButton(build, state);
      tidy();
    },
    setPopulation(text) {
      if (populationNote && populationNote.textContent !== text) populationNote.textContent = text;
    },
    setRefit(state) {
      setButton(refit, state);
      tidy();
    },
    setFits(state) {
      fits.hidden = state === null;
      tidy();
      if (state === null) return;
      fitButtons.forEach((button, i) => {
        const fit = FITS_SHOWN[i]!;
        button.hidden = (fit === 'flagship' && !state.flagship) || (fit === 'rigger' && !state.rigger);
        const possible = state.possible(fit);
        button.setAttribute('aria-pressed', String(fit === state.chosen));
        button.classList.toggle('lacking', !possible);
        button.title = possible ? '' : `Needs ${FIT_PART[fit] ? oneOf(FIT_PART[fit]!) : 'a shipyard'}`;
      });
      fitButtons[0]!.parentElement!.classList.toggle('six', fitButtons.filter((button) => !button.hidden).length > 5);
      fitButtons[0]!.parentElement!.classList.toggle('seven', state.rigger && state.flagship);
      const text = `${FITS[state.chosen].text} ${fitFigures(state.chosen)} ${state.keep}`.trim();
      if (el('pFitText').textContent !== text) el('pFitText').textContent = text;
      const need = el('pFitNeed');
      need.hidden = state.need === null;
      if (state.need !== null && need.textContent !== state.need) need.textContent = state.need;
      setButton(fitSource, state.source === null ? null : { label: state.source, enabled: true });
    },
    setFortify(state) {
      setButton(fortify, state);
      tidy();
    },
    setRepair(state) {
      setButton(repair, state);
      tidy();
    },
    setScan(state) {
      setButton(scan, state);
      tidy();
    },
    setCapital(state) {
      setButton(capital, state);
      tidy();
    },
    setCall(state) {
      el('pCall').hidden = state === null;
      if (!state) return;
      setButton(call, state);
      const why = el('pCallWhy');
      if (why.textContent !== state.why) why.textContent = state.why;
    },
    setAbandon(state) {
      abandon.hidden = state === null;
      if (!state) return;
      abandon.disabled = !state.enabled;
      abandon.title = state.why;
      nameAbandon();
    },
    setRelicMove(state) {
      setButton(relicMove, state);
      tidy();
    },
    setPirate(choice) {
      el('pPirate').hidden = choice === null;
      pirateAct = choice?.act ?? null;
      setButton(pirate, pirateAct);
      if (!choice) return;
      if (el('pPirateTitle').textContent !== choice.title) el('pPirateTitle').textContent = choice.title;
      if (el('pPirateText').textContent !== choice.text) el('pPirateText').textContent = choice.text;
    },
    setRun(state) {
      el('pRun').hidden = state === null;
      if (!state) return;
      setButton(governor, state.governor && { label: state.governor.label, enabled: true });
      const about = state.governor?.text ?? '';
      if (el('pGovernorText').textContent !== about) el('pGovernorText').textContent = about;
      roles.hidden = state.roles.length === 0;
      const key = `${current?.id}|${state.roles.join()}`;
      if (roles.dataset.key !== key) {
        roles.dataset.key = key;
        roles.replaceChildren(
          ...[null, ...state.roles].map((role) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = role === null ? 'By hand' : ROLE_INFO[role].name;
            button.dataset.role = role ?? '';
            button.addEventListener('click', () => current && handlers.onRole(current, role));
            return button;
          }),
        );
      }
      for (const button of roles.querySelectorAll('button')) button.setAttribute('aria-pressed', String(button.dataset.role === (state.role ?? '')));
      const text = state.roles.length === 0 ? '' : state.role === null ? 'Give it a role and it builds by itself, from what you have to spare.' : `${ROLE_INFO[state.role].text} ${state.plan ?? ''}`;
      if (el('pRoleText').textContent !== text) el('pRoleText').textContent = text;
    },
    setGreat(state) {
      el('pGreat').hidden = state === null;
      if (!state) return;
      if (el('pGreatTitle').textContent !== state.title) el('pGreatTitle').textContent = state.title;
      if (el('pGreatText').textContent !== state.text) el('pGreatText').textContent = state.text;
      el('pGreatText').classList.toggle('need', state.tone === 'hurt');
      const bar = el('pGreatBar');
      bar.hidden = state.bar === null;
      if (state.bar) {
        const { parts, share } = state.bar;
        bar.setAttribute('aria-valuenow', String(parts));
        bar.setAttribute('aria-valuetext', `${parts} of ${PARTS} parts`);
        [...bar.children].forEach((part, i) => (part as HTMLElement).style.setProperty('--done', `${Math.round((i < parts ? 1 : i === parts ? share : 0) * 100)}%`));
      }
      greatButtons = state.buttons;
      const box = el('pGreatActs');
      const key = `${current?.id}|${state.buttons.map(({ act }) => JSON.stringify(act)).join()}`;
      if (box.dataset.key !== key) {
        box.dataset.key = key;
        greatSure = null;
        box.replaceChildren(
          ...state.buttons.map((_, i) => {
            const button = document.createElement('button');
            button.type = 'button';
            button.addEventListener('click', () => {
              const { act, sure: ask } = greatButtons[i]!;
              if (!current) return;
              if (ask && !(greatSure !== null && greatSure.i === i && greatSure.until > Date.now())) greatSure = { i, until: Date.now() + 4000 };
              else {
                greatSure = null;
                handlers.onGreat(current, act);
              }
              nameGreat();
            });
            return button;
          }),
        );
        box.classList.toggle('kinds', state.buttons.some(({ act }) => act.do === 'begin'));
      }
      nameGreat();
    },
    setRelic(state) {
      relic.hidden = state === null;
      if (!state) return;
      const [name, text] = [relic.querySelector('b')!, relic.querySelector('span')!];
      if (name.textContent !== state.name) name.textContent = state.name;
      if (text.textContent !== state.text) text.textContent = state.text;
    },
    setOwner(state) {
      owner.hidden = state === null;
      const [stats, tags] = [el('pStats'), el('pTags')];
      stats.hidden = !state?.stats.length;
      tags.hidden = !state?.tags.length;
      if (!state) return;
      const key = JSON.stringify([state.stats, state.tags]);
      if (key !== told) {
        told = key;
        stats.replaceChildren(
          ...state.stats.map(({ label, value, note, tone }) => {
            const [box, dt, dd] = [document.createElement('div'), document.createElement('dt'), document.createElement('dd')];
            if (tone) box.className = tone;
            dt.textContent = label;
            dd.textContent = value;
            box.append(dt, dd);
            if (note) {
              const small = document.createElement('small');
              small.textContent = note;
              box.append(small);
            }
            return box;
          }),
        );
        tags.replaceChildren(
          ...state.tags.map(({ text, tone }) => {
            const item = document.createElement('li');
            if (tone) item.className = tone;
            item.textContent = text[0]!.toUpperCase() + text.slice(1);
            return item;
          }),
        );
      }
      owner.querySelector('span')!.textContent = state.text;
      const swatch = owner.querySelector('i')!;
      swatch.style.background = state.color ?? 'transparent';
      swatch.style.borderColor = state.color ?? '';
    },
  };
}

export type LayerId = 'regions' | 'lanes' | 'names' | 'reach' | 'grid';
export type LayerState = Record<LayerId, boolean>;

const LAYER_KEY = 'atlas.layers';
const LAYER_DEFAULTS: LayerState = { regions: true, lanes: true, names: true, reach: true, grid: false };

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

export interface SystemPanel {
  /** Without a detail there are no worlds to list: it is a signal in empty space. */
  show(system: StarSystem, detail: SystemDetail | null): void;
  hide(): void;
  /** Marks the followed world in the list, or none with -1. */
  setFocus(body: number): void;
  /** A few words beside each world, and the belt after the last: what is built there, or that it has been scanned. `orbit` is the same for its stations, or null where there can be none. */
  setMarks(marks: readonly { text: string; good: boolean }[], orbit: string | null): void;
  /** Folds the list away, on a phone, where it covers what is behind it. */
  fold(): void;
  /** Names the relic that rests here, or null. */
  setRelic(name: string | null): void;
}

/** The list of a system's worlds, and its name and the way back in the bar along the top. */
export function setupSystemPanel(handlers: { onBack(): void; onFocus(body: number): void; onOrbit(): void; onRelic(): void }): SystemPanel {
  const panel = el<HTMLElement>('systemPanel');
  const list = el('sysBodies');
  let buttons: HTMLButtonElement[] = [];
  // Stations come first: they are nearest to where ships fly.
  const orbit = document.createElement('button');
  orbit.type = 'button';
  orbit.title = 'What stands in orbit here';
  const ring = document.createElement('i');
  ring.className = 'orbit';
  const label = document.createElement('b');
  label.className = 'main';
  label.textContent = 'Orbit';
  const what = document.createElement('span');
  what.textContent = 'Stations';
  orbit.append(ring, label, what, document.createElement('small'));
  orbit.addEventListener('click', handlers.onOrbit);
  const orbitRow = document.createElement('li');
  orbitRow.append(orbit);
  // So does a relic, which is what most who come here have come to see.
  const relic = document.createElement('button');
  relic.type = 'button';
  relic.title = 'What rests here, and what it does';
  const sign = document.createElement('i');
  sign.className = 'relic-sign';
  const called = document.createElement('b');
  called.className = 'main';
  const sort = document.createElement('span');
  sort.textContent = 'Relic';
  relic.append(sign, called, sort);
  relic.addEventListener('click', handlers.onRelic);
  const relicRow = document.createElement('li');
  relicRow.append(relic);

  el('sysBack').addEventListener('click', handlers.onBack);
  // Where there is no room for the list beside the ships, it is there when asked for.
  const toggle = el('worldsBtn');
  const setOpen = (open: boolean) => {
    document.body.classList.toggle('worlds-open', open);
    toggle.setAttribute('aria-expanded', String(open));
  };
  toggle.addEventListener('click', () => setOpen(!document.body.classList.contains('worlds-open')));

  const setFocus = (body: number) => {
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === body)));
  };

  return {
    show(system, detail) {
      el('sysName').textContent = system.name;
      el('worldsBtn').hidden = el('sysMeta').parentElement!.hidden = detail === null;
      if (!detail) {
        list.replaceChildren();
        buttons = [];
        setOpen(false);
        el<HTMLDetailsElement>('missionMore').open = false;
        panel.hidden = false;
        return;
      }
      const kinds = detail.stars.map((star) => star.kind.toLowerCase());
      el('sysMeta').textContent = kinds[0]!.replace(/^./, (c) => c.toUpperCase()) + kinds.slice(1).map((kind) => `, ${kind}`).join('');
      list.replaceChildren(orbitRow, relicRow);
      let belt: HTMLButtonElement | null = null;
      buttons = detail.bodies.map((body, i) => {
        const button = document.createElement('button');
        button.type = 'button';
        const swatch = document.createElement('i');
        swatch.style.background = bodyColor(body);
        // They all share the system's name, so what tells them apart comes first.
        const name = document.createElement('b');
        name.textContent = body.main ? 'Main' : body.name.startsWith(`${system.name} `) ? body.name.slice(system.name.length + 1) : body.name;
        if (body.main) name.className = 'main';
        const kind = document.createElement('span');
        kind.textContent = BODY_LABEL[body.kind];
        button.title = body.name;
        button.append(swatch, name, kind, document.createElement('small'));
        button.addEventListener('click', () => handlers.onFocus(i));
        const item = document.createElement('li');
        item.append(button);
        list.append(item);
        if (i === detail.beltAfter) {
          belt = document.createElement('button');
          belt.type = 'button';
          belt.title = 'Its rocks wear down ships that fly through it, all but Bulwarks';
          const rocks = document.createElement('i');
          rocks.className = 'rocks';
          const what = document.createElement('span');
          what.textContent = 'Asteroid belt';
          belt.append(rocks, what, document.createElement('small'));
          belt.addEventListener('click', () => handlers.onFocus(detail.bodies.length));
          const row = document.createElement('li');
          row.append(belt);
          list.append(row);
        }
        return button;
      });
      // It comes after the last world in number, wherever it lies.
      if (belt) buttons.push(belt);
      setFocus(-1);
      setOpen(false);
      el<HTMLDetailsElement>('missionMore').open = false;
      panel.hidden = false;
    },
    hide() {
      setOpen(false);
      panel.hidden = true;
    },
    setFocus,
    fold: () => setOpen(false),
    setRelic(name) {
      relicRow.hidden = name === null;
      if (name !== null && called.textContent !== name) called.textContent = name;
    },
    setMarks(marks, stations) {
      orbitRow.hidden = stations === null;
      const note = orbit.querySelector('small')!;
      if (note.textContent !== (stations ?? '')) note.textContent = stations ?? '';
      note.className = stations ? 'good' : '';
      what.hidden = Boolean(stations);
      buttons.forEach((button, i) => {
        const small = button.querySelector('small')!;
        const { text, good } = marks[i] ?? { text: '', good: false };
        if (small.textContent !== text) small.textContent = text;
        small.classList.toggle('good', good);
      });
    },
  };
}

export const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`;

/**
 * A list whose rows are rebuilt only when `key` changes, so buttons keep
 * their hover and focus while the text inside them is updated in place.
 */
export function keyedList(list: HTMLElement, onPick: (id: string) => void, onAction?: (id: string) => void, onSecond?: (id: string) => void) {
  let built = '';
  type Action = { label: string; hint: string } | null;
  /** `action` and `second` label small buttons beside the row; null hides one. */
  return (rows: { id: string; color: string; title: string; detail: string; /** A line of its own under the detail. */ note?: { text: string; tone: string } | null; pressed?: boolean; dim?: boolean; action?: Action; second?: Action }[]) => {
    const key = rows.map((r) => `${r.id}|${r.color}|${Boolean(r.note)}`).join('\n');
    if (key !== built) {
      built = key;
      list.replaceChildren(
        ...rows.map((row) => {
          const button = document.createElement('button');
          button.type = 'button';
          const swatch = document.createElement('i');
          swatch.style.background = row.color;
          button.append(swatch, document.createElement('span'), document.createElement('small'));
          if (row.note) button.append(document.createElement('small'));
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
      const [, title, detail, note] = button.children as unknown as HTMLElement[];
      if (title!.textContent !== row.title) title!.textContent = row.title;
      if (detail!.textContent !== row.detail) detail!.textContent = row.detail;
      if (note && row.note) {
        if (note.textContent !== row.note.text) note.textContent = row.note.text;
        note.className = `feeling ${row.note.tone}`;
      }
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

const TONE_COLOR = { good: '#58c98a', bad: '#ff7a68' };
const CHRONICLE_LABEL: Record<ChronicleKind, string> = {
  arrival: 'Arrival',
  tide: 'The Tide',
  capital: 'A capital falls',
  conquest: 'Conquest',
  alliance: 'Alliance',
  betrayal: 'Betrayal',
  battle: 'Battle',
  discovery: 'Discovery',
  governor: 'Governor',
  relic: 'Relic',
  departure: 'Departure',
  pirate: 'Pirates',
  great: 'Great work',
  story: 'The story',
  calling: 'A name made',
};

/**
 * The chronicle: the galaxy's history as the server wrote it, newest first.
 * It opens from its button in the bar along the top, which shows a dot while
 * there is something this player has not read. `seenKey` is where this
 * browser remembers how far they have read.
 */
export function setupChronicle(store: GameStore, seenKey: string, onGo: (entry: Pick<ChronicleEntry, 'system' | 'who'>) => void): void {
  const panel = el('chronicle');
  const list = el('chronicleList');
  const button = el<HTMLButtonElement>('chronicleBtn');
  const empty = el('chronicleEmpty');
  const tabs = { all: el('chronicleAll'), mine: el('chronicleMine') };
  /** Whether only what is about this player, their allies and their systems is listed. */
  let mine = false;
  const turnTo = (only: boolean) => {
    mine = only;
    tabs.all.setAttribute('aria-pressed', String(!mine));
    tabs.mine.setAttribute('aria-pressed', String(mine));
    render();
  };
  tabs.all.addEventListener('click', () => turnTo(false));
  tabs.mine.addEventListener('click', () => turnTo(true));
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
    if (entry.kind === 'discovery') return SIGNAL_COLOR;
    if (entry.kind === 'story') return HEART_COLOR;
    return store.players.get(entry.who ?? '')?.color ?? '';
  };

  const render = () => {
    const written = store.link === 'online' ? store.chronicle : [];
    const latest = written.at(-1)?.id ?? 0;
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
    const entries = mine && store.link === 'online' ? ownHistory(store) : written.map((entry): OwnEntry => ({ key: `c${entry.id}`, at: entry.at, text: entry.text, system: entry.system, tone: null, entry }));
    empty.hidden = entries.length > 0;
    empty.textContent = mine ? 'Nothing has happened to you, your allies or your systems yet.' : 'Nothing has happened yet.';
    const now = store.now();
    // Rows are rebuilt only when the entries change; the times beside them are brought up to date in place.
    const key = `${mine}|${entries.map(({ key }) => key).join()}`;
    if (key !== built) {
      built = key;
      list.replaceChildren(
        ...[...entries].reverse().map(({ entry, text: words, system, tone }) => {
          const row = document.createElement('button');
          row.type = 'button';
          const bar = document.createElement('i');
          const color = entry ? colorOf(entry) : tone ? TONE_COLOR[tone] : '';
          if (color) bar.style.background = color;
          const text = document.createElement('span');
          text.textContent = words;
          row.append(bar, text, document.createElement('small'));
          // What happened nowhere in particular is only there to be read.
          if (entry || system !== null) row.addEventListener('click', () => onGo(entry ?? { system, who: null }));
          const item = document.createElement('li');
          item.append(row);
          return item;
        }),
      );
    }
    [...entries].reverse().forEach(({ entry, at }, i) => {
      const small = list.children[i]?.querySelector('small');
      const when = `${entry ? CHRONICLE_LABEL[entry.kind] : 'Your log'} · ${formatAgo(now - at)}`;
      if (small && small.textContent !== when) small.textContent = when;
    });
  };

  panel.addEventListener('opened', render);
  store.subscribe(render);
  setInterval(render, 20_000);
  render();
}

/** Fades out the bottom of something that scrolls while there is more of it below, so that it can be seen to go on. */
export function markMore(target: HTMLElement): void {
  const mark = () => {
    const more = target.scrollHeight - target.scrollTop - target.clientHeight > 6;
    if (target.classList.contains('more-below') !== more) target.classList.toggle('more-below', more);
  };
  target.addEventListener('scroll', mark, { passive: true });
  setInterval(mark, 400);
  mark();
}
