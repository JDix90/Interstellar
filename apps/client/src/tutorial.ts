import { CALM_MS, CLAIM_MS, MAX_DEFENCE, RELOCATE_COST, STOCKPILE_MS, TIDE_MS, TREMOR_MS, WATCH_CYCLE_MS, WATCH_WINDOW_MS, fortifyCost, shipCost } from '@galaxy/shared';
import { formatSpan } from './format.ts';
import type { GameStore } from './store.ts';

/** What the tutorial needs to know about the player to tell whether a step is done. */
export interface Progress {
  /** Systems this player holds. */
  systems: number;
  ships: number;
  /** Defence levels this player owns. */
  defences: number;
  /** True while one of their ships is travelling. */
  moving: boolean;
  /** True while the details panel shows a system this player does not hold. */
  lookingElsewhere: boolean;
}

export interface Step {
  title: string;
  /** What to read. `pace` is how much slower than the quick game the server runs, for wording how long things take. */
  body: (pace: number) => string;
  /** What to do now, shown with a tick once done. Steps without one are only read. */
  task?: string;
  done?: (now: Progress, atStart: Progress) => boolean;
  /** CSS selector of the control this step is about, which is outlined while it shows. */
  spot?: string;
}

/** The tutorial, in order. Each step with a task finishes when the player has really done it. */
export const STEPS: Step[] = [
  {
    title: 'Your first system',
    body: (pace) => `The arrow in your colour is your ship. A ship docked at a system nobody holds claims it, which takes ${formatSpan(CLAIM_MS * pace)}: watch the arc fill in around it. A ring in your colour marks a system you hold, and the double ring is your capital.`,
    task: 'Wait for your ship to claim a system.',
    done: (now) => now.systems >= 1,
  },
  {
    title: 'Pick a destination',
    body: () => 'Every system you hold pays credits, and prominent ones pay most. To grow, choose another system close to one you hold: click it on the map, or look one up in the search box.',
    task: 'Select a system you do not hold.',
    done: (now) => now.lookingElsewhere,
    spot: '#search',
  },
  {
    title: 'Send your ship',
    body: () => 'Ships follow the travel lanes where they can, because open space is slow. The dashed line shows the course. You can change your mind on the way: a ship turns at its next stop.',
    task: 'Press "Send ship here" in the details panel.',
    done: (now, atStart) => now.moving || now.systems > atStart.systems,
    spot: '#pSend',
  },
  {
    title: 'Claim it',
    body: () => 'When the ship docks it starts the claim by itself. If it leaves early the claim is lost, so let it finish. The card on the left counts down the journey and then the claim.',
    task: 'Hold a second system.',
    done: (now, atStart) => now.systems >= 2 && (now.systems > atStart.systems || !now.moving),
  },
  {
    title: 'Supply lines',
    body: (pace) => `A system pays only while a chain of your systems links it to your capital, each one a lane or a short jump from the next. The faint lines show the chain. A system off it has a broken ring: it runs on reserves for ${formatSpan(STOCKPILE_MS * pace)}, then goes dark. A dark system earns nothing, cannot build, loses its defences and is taken as fast as a free one. So grow outwards from what you hold. You can move your capital for ${RELOCATE_COST} credits.`,
  },
  {
    title: 'Build a second ship',
    body: () => `Credits buy ships. The first extra one costs ${shipCost(1)} and each one after costs more. Select a system you hold to see the button; it lights up when you can afford it. Pick which ship takes orders in the Ships list, or by clicking it on the map.`,
    task: 'Select a system you hold and press "Build a ship here".',
    done: (now, atStart) => now.ships > atStart.ships,
    spot: '#pBuild',
  },
  {
    title: 'Defend what you hold',
    body: (pace) => `Another pilot's ship can take a system from you by siege. A siege lasts until your next watch is over: a watch comes round every ${formatSpan(WATCH_CYCLE_MS * pace)} and lasts ${formatSpan(WATCH_WINDOW_MS * pace)}, and you choose when it starts. Send a ship to break the siege, or give one the "Relieve" order and it goes by itself. A defence level destroys one enemy ship that tries to dock, and is used up doing it. A system takes up to ${MAX_DEFENCE}. Your first level costs ${fortifyCost(0)} credits and each further one costs more.`,
    task: 'Select a system you hold and press "Add defences".',
    done: (now, atStart) => now.defences > atStart.defences,
    spot: '#pFortify',
  },
  {
    title: 'Fights and blockades',
    body: () => 'A ship that reaches a system where an enemy ship is docked fights it, and both are lost. That is true even if it was only flying through, so a docked ship blockades its system. It also stops supply passing through, which cuts off everything beyond it: one ship in the right place can starve a whole region. If your capital falls, plant a new one at any system you still hold. Nobody is knocked out: lose your last ship and you get a new one.',
  },
  {
    title: 'Allies',
    body: () => 'Standings lists the other pilots. Press "Ally" beside one to offer an alliance; it starts when they accept. Allies do not fight, block or take from each other, and supply runs through an ally\'s systems as if they were yours. Either side can break it, and ships then docked together fight at once, so choose where you park.',
    spot: '#fleetPilots',
  },
  {
    title: 'The Tide',
    body: (pace) => `Nothing here lasts. Every so often a Tide rises at a system nobody can predict and sweeps the whole galaxy in ${formatSpan(TIDE_MS * pace)}, spreading along the routes ships fly. A tremor names its origin ${formatSpan(TREMOR_MS * pace)} before. Each system it reaches is swallowed: its holder banks Renown for it, which is never lost, and the system is free again for anyone, defences gone. A system that has gone dark banks nothing. Ships are not harmed, and one docked there starts claiming at once. So hold as much as you can, well supplied, in the Tide's path, then settle again behind it. After ${formatSpan(CALM_MS * pace)} of calm the next one comes. Standings rank pilots by Renown. That is everything: go and take the galaxy.`,
    spot: '#fleetTide',
  },
];

/** Reads what the tutorial watches from the game. */
export function progressOf(store: GameStore, selectedSystem: string | null): Progress {
  const me = store.you;
  const fleet = store.myShips;
  return {
    systems: me ? store.systemsOf(me) : 0,
    ships: fleet.length,
    defences: me ? store.defenceLevelsOf(me) : 0,
    moving: fleet.some((ship) => ship.journey !== null),
    lookingElsewhere: selectedSystem !== null && store.holdings.get(selectedSystem) !== me,
  };
}

const AUTO_ADVANCE_MS = 1400;
const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

/**
 * The tutorial card. It opens by itself on a first visit and from the "?"
 * button after that. It never blocks the game: every step can be skipped, and
 * steps with a task move on by themselves once the task is done.
 */
export function setupTutorial(store: GameStore, selectedSystem: () => string | null, storageKey: string): void {
  const card = el('tutorial');
  const task = el('tutorialTask');
  const next = el<HTMLButtonElement>('tutorialNext');
  const back = el<HTMLButtonElement>('tutorialBack');
  let index = -1;
  let atStart: Progress | null = null;
  let advancing: ReturnType<typeof setTimeout> | null = null;
  let spotted: Element | null = null;

  const seen = (): boolean => {
    try {
      return localStorage.getItem(storageKey) === 'done';
    } catch {
      return false;
    }
  };
  const remember = () => {
    try {
      localStorage.setItem(storageKey, 'done');
    } catch {
      // Without storage the tutorial simply opens again next visit.
    }
  };

  const spot = (selector: string | undefined) => {
    spotted?.classList.remove('tutorial-spot');
    spotted = selector ? document.querySelector(selector) : null;
    spotted?.classList.add('tutorial-spot');
  };

  function show(step: number): void {
    if (advancing) clearTimeout(advancing);
    advancing = null;
    index = step;
    atStart = null;
    if (step < 0 || step >= STEPS.length) {
      index = -1;
      card.hidden = true;
      document.body.classList.remove('learning');
      spot(undefined);
      remember();
      return;
    }
    const current = STEPS[step]!;
    card.hidden = false;
    document.body.classList.add('learning');
    el('tutorialCount').textContent = `How to play · ${step + 1} of ${STEPS.length}`;
    el('tutorialTitle').textContent = current.title;
    el('tutorialBody').textContent = current.body(store.pace);
    back.hidden = step === 0;
    next.textContent = step === STEPS.length - 1 ? 'Finish' : current.task ? 'Skip step' : 'Next';
    spot(current.spot);
    check();
  }

  /** Ticks the task off when the player has done it, then moves on after a moment. */
  function check(): void {
    if (index < 0) return;
    const current = STEPS[index]!;
    task.hidden = !current.task;
    if (!current.task || !current.done) return;
    const offline = store.link !== 'online' || !store.me;
    const now = progressOf(store, selectedSystem());
    // Progress is measured from when the step opened, once the game has loaded.
    if (!offline) atStart ??= now;
    const done = !offline && atStart !== null && current.done(now, atStart);
    task.classList.toggle('done', done);
    task.textContent = done ? `Done: ${current.task}` : offline ? 'The game server is not reachable, so ships and orders are paused. This step continues when it is back.' : current.task;
    if (done && !advancing) {
      next.textContent = 'Next';
      const from = index;
      advancing = setTimeout(() => index === from && show(from + 1), AUTO_ADVANCE_MS);
    }
  }

  next.addEventListener('click', () => show(index + 1));
  back.addEventListener('click', () => show(index - 1));
  el('tutorialClose').addEventListener('click', () => show(-1));
  el('helpBtn').addEventListener('click', () => show(index < 0 ? 0 : -1));
  let pace = store.pace;
  store.subscribe(() => {
    // The server's pace arrives after the card first opens; reword the step when it does.
    if (store.pace !== pace && index >= 0) el('tutorialBody').textContent = STEPS[index]!.body((pace = store.pace));
    check();
  });
  // Selecting a system and controls appearing are not store changes, so look regularly too.
  setInterval(() => {
    check();
    if (index >= 0 && STEPS[index]!.spot && !spotted?.isConnected) spot(STEPS[index]!.spot);
  }, 400);

  if (!seen()) show(0);
}
