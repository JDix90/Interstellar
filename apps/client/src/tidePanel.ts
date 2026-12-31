import { MAX_DEFENCE, PLAY_RHYTHM, fortifyCost, inWords, mostStruck, tidePhase } from '@galaxy/shared';
import { formatCountdown, formatSpan } from './format.ts';
import type { GameStore } from './store.ts';
import { breakersText, callerOf, defendersText, readiness, threatsToMe, tideStatus, type Friendly } from './tide.ts';
import { plural } from './ui.ts';

// The panel that says what the Tide is doing, what it means for this player,
// and what they can do about it. What is known is said outright, and what is
// only reckoned is called that. Why it comes is nobody's to tell here.

/** A system in the list, with how it stands. */
export interface TideRow {
  system: string;
  text: string;
  /** Reckoned, and so never put as a promise. */
  state: 'Undefended' | 'Likely to fall' | 'Should hold' | 'Under attack' | 'In its way';
}
/** Something to do about it. `system` is where the button leads. */
export interface TideDeed {
  text: string;
  system?: string;
}

export interface TideView {
  /** Which of the steps along the top it is at. */
  step: 0 | 1 | 2;
  title: string;
  text: string;
  rowsTitle: string;
  rows: TideRow[];
  /** The free worlds still in its way, and what has become of the others. */
  worlds: TideRow[];
  gone: string;
  more: string;
  deeds: TideDeed[];
  last: string;
  /** The wrecks left within reach, the nearest first. */
  wrecks: { system: string; text: string }[];
}

const MOST_ROWS = 4;

/** What the panel says now, or null in a game without the Tide. */
export function tideView(store: GameStore, friendly: Friendly): TideView | null {
  const { tide, me } = store;
  if (!tide || !me || tide.tremorAt >= Number.MAX_SAFE_INTEGER) return null;
  const now = store.tideNow();
  const name = (system: string) => store.nameOfSystem(system);
  const held = store.systemsOf(me.id);
  const threats = threatsToMe(store, friendly);
  const phase = tidePhase(tide, now);
  const known = tide.origin !== null;
  // One by itself comes in the calm.
  const lone = !known && threats[0]?.strike.from ? threats[0].strike : null;
  const ready = readiness(store, friendly);
  const weak = ready.filter(({ holds }) => !holds);
  const most = mostStruck(held, tide.byPlay ? PLAY_RHYTHM.most : undefined);

  const rows: TideRow[] = known || lone
    ? threats.map((threat) => ({
        system: threat.strike.system,
        text: `${threat.stage === 'coming' && !lone ? `About ${breakersText(threat.breakers)}` : breakersText(threat.breakers)} ${threat.stage === 'coming' ? `in ${formatCountdown(threat.left)}` : threat.stage === 'gathering' ? `gathering. They attack in ${formatCountdown(threat.left)}` : 'attacking now'}. ${defendersText(threat) === null ? 'Nothing is there.' : `There: ${defendersText(threat)}.`}`,
        state: threat.stage === 'in' ? 'Under attack' : defendersText(threat) === null ? 'Undefended' : threat.wouldHold ? 'Should hold' : 'Likely to fall',
      }))
    : weak.map(({ system, bare }) => ({ system, text: system === me.capital ? 'Your capital.' : bare ? 'Nothing is there to defend it.' : 'What is there would not be enough.', state: bare ? 'Undefended' : 'Likely to fall' }));

  const inWay = tide.overrun ?? [];
  const worlds = inWay.filter(({ outcome }) => outcome === null).map(({ system, landsAt, breakers }): TideRow =>
    ({ system, text: `${breakers === null ? 'Falls' : `${breakersText(breakers)} there. It falls`} in ${formatCountdown(Math.max(0, landsAt - now))}.`, state: 'In its way' }));
  const became = (outcome: string) => inWay.filter((world) => world.outcome === outcome).map(({ system }) => name(system));
  const [dark, saved] = [became('fell'), became('held')];

  const deeds: TideDeed[] = [];
  if (!known && store.foresight !== null) deeds.push({ text: `Look at ${name(store.foresight)}, where it will come from.`, system: store.foresight });
  const worst = known || lone ? threats.find(({ wouldHold, stage }) => !wouldHold && stage !== 'in')?.strike.system : weak[0]?.system;
  if (worst !== undefined) {
    const room = (store.defences.get(worst) ?? 0) < MAX_DEFENCE && store.supplyOf(worst) !== 'dark';
    const price = fortifyCost(store.defenceLevelsOf(me.id), store.goodsAt(worst));
    if (room) deeds.push({ text: store.myCredits >= price ? `Add a battery at ${name(worst)}, for ${price} credits.` : `A battery at ${name(worst)} would cost ${price} credits.`, system: worst });
    if (known || lone) deeds.push({ text: `Send ${lone ? 'a ship' : 'ships'} to ${name(worst)}. ${lone ? 'One Cutter is a match for one Breaker, and better flown by hand.' : 'Flown by hand they do far better than by themselves.'}`, system: worst });
  }
  // Orders are what stand in for a pilot who is not there.
  const idle = store.myShips.filter((ship) => ship.order.kind === 'guard' && !ship.claim);
  if (held > 1 && idle.length > 0 && !store.myShips.some((ship) => ship.order.kind === 'relieve')) deeds.push({ text: `Give some ships the order Relieve: they fly to whatever is attacked, even while you are away.` });
  if (me.allies.length === 0 && [...store.players.values()].some((player) => player.id !== me.id && !player.pirate)) deeds.push({ text: 'Make an ally. Their ships can help hold what is yours, and earn Renown for it.' });

  const caller = callerOf(store);
  const status = tideStatus(store, friendly).text;
  const calm = !known && caller === null && !lone;
  // What an observatory has seen is certain as to where, and says nothing of whom.
  const seen = calm ? store.foresight : null;
  const wrecks = [...store.wild.values()]
    .filter(({ worth, survivors }) => worth > 0 || survivors)
    .map((wild) => ({ wild, off: store.offHome(store.placeOf(wild.system) ?? { gx: 0, gy: 0 }) }))
    // People come before cargo.
    .sort((a, b) => Number(b.wild.survivors ?? false) - Number(a.wild.survivors ?? false) || a.off - b.off)
    .slice(0, 2)
    .map(({ wild }) => ({ system: wild.system, text: `${wild.survivors ? `People who got away from ${name(wild.system)} wait to be fetched until the next tremor.` : `A wreck at ${name(wild.system)}:`}${wild.worth > 0 ? ` ${wild.survivors ? 'A wreck there holds ' : ''}${wild.worth} credits${wild.breakers > 0 ? `, guarded by ${breakersText(wild.breakers)}` : ''}.` : ''}` }));
  const { last } = tide;
  return {
    step: lone ? (threats[0]!.stage === 'coming' ? 1 : 2) : calm || !known ? 0 : phase === 'striking' ? 2 : 1,
    title: lone ? `A Breaker is ${threats[0]!.stage === 'coming' ? 'coming for' : 'at'} ${name(lone.system)}` : calm ? `Calm for ${formatCountdown(tide.tremorAt - now)}${tide.byPlay ? ' of play' : ''}` : !known ? 'It waits to be called' : threats.length === 0 ? 'Not coming for you' : `Tide ${tide.n} is coming for ${inWords(threats.map(({ strike }) => name(strike.system)))}`,
    text: lone
      ? `It came out of the dark at ${name(lone.from!)}, by itself. If nothing stops it, it takes something you built and tows it away. A whole Tide takes systems.`
      : calm && seen !== null
      ? `The observatory has seen that Tide ${tide.n} will come from ${name(seen)}. Which systems it strikes shows at the tremor, ${formatSpan(tide.startAt - tide.tremorAt)} ahead: those near ${name(seen)} are the likeliest.`
      : calm
      ? `Then a tremor shows where Tide ${tide.n} comes from and every system it will strike, ${formatSpan(tide.startAt - tide.tremorAt)} ahead. Until then nobody knows${tide.byPlay ? ', and its clock stands still while nobody plays' : ''}.${held === 0 ? '' : held === 1 ? ' It may pass you by.' : ` It can strike ${most === 1 ? 'one' : `at most ${most}`} of your ${plural(held, 'system')}.`}`
      : !known ? status : threats.length === 0 ? `Tide ${tide.n} comes from ${name(tide.origin!)} and strikes ${plural(tide.strikes.length, 'system')}, none of them yours or an ally's.` : `It comes from ${name(tide.origin!)}. A system that holds is kept whole and earns you Renown. One that falls goes wild, and has to be won back.`,
    rowsTitle: known || lone ? (rows.length > 0 ? 'In its path' : '') : held === 0 ? '' : held === 1 ? `If it came now, ${name(ready[0]!.system)} ${weak.length === 0 ? 'should hold' : 'would likely fall'}` : `If it came now, ${weak.length === 0 ? 'all' : held - weak.length} of ${held} should hold`,
    rows: rows.slice(0, MOST_ROWS),
    worlds,
    gone: [dark.length && `${inWords(dark)} ${dark.length === 1 ? 'has' : 'have'} gone dark.`, saved.length && `${inWords(saved)} ${saved.length === 1 ? 'was' : 'were'} saved.`].filter(Boolean).join(' '),
    more: rows.length > MOST_ROWS ? `And ${rows.length - MOST_ROWS} more.` : '',
    deeds: rows.length === 0 && seen === null ? [] : deeds.slice(0, 3),
    last: last ? `Tide ${last.n}: ${last.held} held and ${last.fell} fell${last.dark ? `, and ${plural(last.dark, 'free world')} went dark` : ''}.${last.winner === null ? '' : ` ${last.winner === me.id ? 'You' : store.players.get(last.winner)?.name ?? 'Another pilot'} earned the most, ${last.renown} Renown.`}` : '',
    wrecks,
  };
}

const STEPS = ['Calm', 'Warning', 'Attack'];
const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const make = (tag: string, text = '', kind = '') => Object.assign(document.createElement(tag), { textContent: text, className: kind });

const COUNT_KEY = 'atlas.count';
/** How fast the number at the foot goes down to where it is by now, and the most of its way there that is shown. */
const COUNT_EVERY_MS = 170;
const MOST_COUNTED = 40;

/** Where the number at the foot starts from when the panel is opened, given what it was when it was last looked at. */
export const countFrom = (last: number | null, now: number): number => (last === null || last <= now ? now : Math.min(last, now + MOST_COUNTED));

/** Keeps the panel up to date while it is open. `onGo` shows a system on the map, and `onCount` is told each time the number at its foot goes down by one. */
export function setupTidePanel(store: GameStore, friendly: Friendly, onGo: (system: string) => void, onCount: () => void): void {
  const panel = el('tide');
  const box = el('tideBody');
  let shown = '';
  // What stands at the foot of it. Nothing says what it is of.
  const foot = make('p', '', 'tide-count');
  let counted: number | null = null;
  const count = () => {
    const now = store.tide?.count;
    if (panel.hidden || now === undefined) return;
    if (counted === null) {
      let last: number | null = null;
      try {
        last = Number(localStorage.getItem(COUNT_KEY) ?? NaN) || null;
      } catch {
        // Blocked storage: it just stands where it is.
      }
      counted = countFrom(last, now);
    } else if (counted > now) {
      counted--;
      onCount();
    } else counted = now;
    const text = counted.toLocaleString('en-US');
    if (foot.textContent === text) return;
    foot.textContent = text;
    try {
      localStorage.setItem(COUNT_KEY, String(counted));
    } catch {
      // Not kept.
    }
  };
  const go = (label: string, system: string) => {
    const button = make('button', label);
    button.setAttribute('type', 'button');
    button.addEventListener('click', () => onGo(system));
    return button;
  };
  const render = () => {
    if (panel.hidden) return;
    const view = tideView(store, friendly);
    if (!view) return;
    // Everything but the clocks says when to build it afresh, so that a button is not taken from under a finger.
    const key = JSON.stringify([view.step, view.rowsTitle, [...view.rows, ...view.worlds].map(({ system, state }) => [system, state]), view.more, view.deeds, view.gone, view.last, view.wrecks]);
    if (key !== shown) {
      shown = key;
      const steps = make('ol', '', 'tide-steps');
      steps.append(...STEPS.map((step, i) => {
        const item = make('li', step, i < view.step ? 'past' : '');
        if (i === view.step) item.setAttribute('aria-current', 'step');
        return item;
      }));
      const list = (all: TideRow[]) => {
        const rows = make('ul', '', 'tide-rows');
        rows.append(...all.map((row) => {
          const item = make('li');
          const words = make('div');
          const head = make('b', store.nameOfSystem(row.system));
          const state = make('span', row.state, `tide-state ${row.state === 'Should hold' ? 'good' : 'bad'}`);
          words.append(head, state, make('small'));
          item.append(words, go('Show', row.system));
          return item;
        }));
        return rows;
      };
      const deeds = make('ul', '', 'tide-deeds');
      deeds.append(...view.deeds.map(({ text, system }) => {
        const item = make('li');
        item.append(make('span', text), ...(system ? [go('Show', system)] : []));
        return item;
      }));
      const after = make('ul', '', 'tide-deeds');
      after.append(...view.wrecks.map(({ text, system }) => {
        const item = make('li');
        item.append(make('span', text), go('Show', system));
        return item;
      }));
      box.replaceChildren(
        steps, make('h3', '', 'tide-title'), make('p', '', 'tide-text'),
        ...(view.rowsTitle ? [make('h3', view.rowsTitle)] : []), ...(view.rows.length ? [list(view.rows)] : []), ...(view.more ? [make('p', view.more)] : []),
        ...(view.deeds.length ? [make('h3', 'What you can do'), deeds] : []),
        ...(view.worlds.length || view.gone ? [make('h3', 'Free worlds in its way')] : []), ...(view.gone ? [make('p', view.gone)] : []),
        ...(view.worlds.length ? [make('p', 'You lose nothing if they fall. Destroy the Breakers at one in time, and its people will trust you more.'), list(view.worlds)] : []),
        ...(view.last || view.wrecks.length ? [make('h3', 'What it left behind')] : []), ...(view.last ? [make('p', view.last)] : []), ...(view.wrecks.length ? [after] : []),
        foot,
      );
    }
    const say = (target: Element | null | undefined, text: string) => target && target.textContent !== text && (target.textContent = text);
    say(box.querySelector('.tide-title'), view.title);
    say(box.querySelector('.tide-text'), view.text);
    const notes = box.querySelectorAll('.tide-rows small');
    [...view.rows, ...view.worlds].forEach((row, i) => say(notes[i], row.text));
  };
  panel.addEventListener('opened', () => {
    shown = '';
    counted = null;
    render();
    count();
  });
  setInterval(count, COUNT_EVERY_MS);
  store.subscribe(render);
  setInterval(render, 500);
}
