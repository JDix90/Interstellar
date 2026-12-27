import { DILEMMA_MS, SYSTEMS_EACH, BASE_FLEET, MOST_FLEET, GIFT_COST, MAX_DEFENCE, REFIT_COST, RELICS, RELOCATE_COST, POPULATIONS, SIGNAL_MS, STOCKPILE_MS, WATCH_CYCLE_MS, WATCH_WINDOW_MS, fortifyCost, shipCost } from '@galaxy/shared';
import { formatSpan } from './format.ts';
import type { GameStore } from './store.ts';

/** What the tutorial needs to know about the player to tell whether a step is done. */
export interface Progress {
  /** Systems this player holds. */
  systems: number;
  /** Ships they have, or are having built. */
  ships: number;
  /** What they have built on worlds, or are building. */
  works: number;
  /** Defence levels this player owns. */
  defences: number;
  /** Ships of theirs with a standing order other than to guard. */
  standing: number;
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
    body: () => 'The dart in your colour is your ship. It starts at a system nobody guards, which is yours as soon as it docks. A ring in your colour marks a system you hold, and the double ring is your capital. A small city of yours stands on its main world.',
    task: 'Wait for your ship to take its first system.',
    done: (now) => now.systems >= 1,
  },
  {
    title: 'Build up your worlds',
    body: () => `Select your capital, press "Enter system", then click a world, or its name in the list on the right, to see what can be built on it. Farms on green worlds grow food, mines dig ore, and skimmers over gas giants draw fuel; the bar along the top shows how much you have. Each needs workers, who live in cities. Cities also pay you, let you have more ships (${BASE_FLEET} without any, ${MOST_FLEET} at most) and from level 2 put up wardens. Everything has three levels, and a system builds one thing at a time. To build a city on another world, scan it with a Cutter first. A city also makes room for a station in orbit with each level: a shipyard, a relay, a fortress, sensors or a drydock. Enemies can fly in and destroy the depots of what you have built, which stops it until it mends.`,
    task: 'Enter your capital and build a farm or a mine.',
    done: (now, atStart) => now.works > atStart.works,
    spot: '#pSystem',
  },
  {
    title: 'Build a second ship',
    body: (pace) => `Credits buy ships, at a system you hold. Your next one costs ${shipCost(1)}, and each after it more. Your systems pay slowly, so go out for credits too: raiders, their dens and derelicts all pay when you fly into a system. Order several ships at one system and they are built one after another. Each takes from ${formatSpan(POPULATIONS.at(-1)!.buildMs * pace)} where most people live to ${formatSpan(POPULATIONS[0]!.buildMs * pace)} at the smallest outposts. Two ships together can take what one cannot; where raiders have a den, bring four or more. A Cutter does a bit of everything and can be built anywhere, for credits alone; the others also take ore or fuel. Runners explore, Lances hit hard, Bulwarks draw fire and Tenders mend, but each of those needs the right system on your supply line: the panel names the nearest. A docked ship can be refitted later for ${REFIT_COST} credits. New ships show up in the dock along the bottom, by where they are.`,
    task: 'Select a system you hold, choose a fit and press "Build".',
    done: (now, atStart) => now.ships > atStart.ships,
    spot: '#pBuild',
  },
  {
    title: 'Pick a destination',
    body: () => 'Every system you hold pays credits, and the more people live there, the more it pays: the details panel says how much. It also says whether raiders have a den there; for your first, look for one where they do not. To grow, choose another system close to one you hold: select it on the map, or look one up in the search box. Move round the map with W, A, S and D, turn it with Q and E or by dragging with the right button, and scroll to zoom; on a phone, drag and pinch.',
    task: 'Select a system you do not hold.',
    done: (now) => now.lookingElsewhere,
    spot: '#search',
  },
  {
    title: 'Send your ships',
    body: () => 'First choose who goes. In the dock along the bottom, press the name of a place for all the ships there, or a ship to add it or leave it out. On the map, click ships or drag a box round them (on a phone, hold a finger down before you drag). Ships that leave from the same place fly together. Then select where to send them: the button says how long they would take, and a line shows the way. A right-click on a system sends them straight there. Ships follow the travel lanes where they can, because open space is slow. You can change your mind on the way: a ship turns at its next stop. The dock counts down the journey.',
    task: 'Choose your ships, select another system and press "Send".',
    done: (now, atStart) => now.moving || now.systems > atStart.systems,
    spot: '#pSend',
  },
  {
    title: 'Take it',
    body: () => `Every other free system has a people, guarded by wardens: ${POPULATIONS[0]!.wardens} where few live, ${POPULATIONS.at(-1)!.wardens} where most do. When your ships have docked, press "Enter system" and click or tap where they should fly. The card at the top left lists what stands between you and the system, one step at a time. Your ships fire by themselves at enemies in range. A hostile warden wakes when you come inside its red ring; neutral peoples leave you alone until you press "Attack them". Destroying every warden is only half of it: then the raiders in its outskirts come in for the system, usually four or five of them, a few at a time. Destroy those too, and their den if they have one, and it is yours at once. If you lose your ships or leave, the raiders keep it until somebody beats them. A ship that is destroyed is gone for good, so start with a system that has one warden and no den, and bring two Cutters.`,
    task: 'Hold a second system.',
    done: (now, atStart) => now.systems >= 2 && (now.systems > atStart.systems || !now.moving),
  },
  {
    title: 'Fly and explore',
    body: () => 'In a system, W, A, S and D fly your ships by hand, or the round thumb control on a phone; let go and they glide to a stop. With several there, drag a box round some, click one, or use the cards along the bottom, and only those chosen take orders; on a phone, hold a finger down before you drag. Form up, or F, brings them back together in the formation you pick. Inside the dotted ring your ships are safe from raiders, except at a system that nobody holds or guards. Beyond it lie the outskirts, where you see only what is near your ships: wrecks to strip for credits, beacons that show where everything is, drydocks that mend you, and raider dens worth a bounty. A den fires on ships inside its red ring, and once you hit it more raiders come out, a few at a time, so bring several ships. The radar shows all of it, and a press on it sends your ships there. Ripples off a ship, and a faint beam on the radar, point roughly towards something you have not found. Rocks in an asteroid belt wear down whatever flies through them, except Bulwarks. A ship out there does not hold or defend the system, and flies back in by itself if you leave it for long.',
  },
  {
    title: 'Fight by hand',
    body: () => 'Your ships fire by themselves on whatever comes in range. Click an enemy, or press T for the nearest, and the ships chosen go after it and fire on it first; only a Bulwark can draw their fire away. Each kind of ship also has a special, set off with Space or the Specials button beside your ships, and a dot on its card shows when it is ready: a Cutter fires twice as hard for a while, a Runner surges ahead, a Lance pierces, a Bulwark braces, and a Tender mends all beside it at once. A red circle is where a heavy shot is about to land. Move out of it: two quick notes, sounded twice, mean one is coming down on you. The keyboard button at the top lists every control.',
  },
  {
    title: 'Win them over',
    body: () => `You need not fight everyone. Open a neutral system where you have a ship and the card at the top left shows how far its people trust you. Gifts of ${GIFT_COST} credits earn trust, and so does clearing raiders from their outskirts, which can even turn an enemy. At full trust they are your allies: they build ships for you, mend them, carry your supply, and their wardens fight beside you. Traders also pay you, shipwrights build for less, and wayfarers chart what is hidden near them. Their system is still theirs, and anyone else can attack it; but with their raiders and den gone you can ask them to join you.`,
  },
  {
    title: 'Supply lines',
    body: (pace) => `A system pays only while a chain of your systems links it to your capital, each one a lane or a short jump from the next. The dashes flowing out from your capital show the chain. A system off it has a broken ring: it runs on reserves for ${formatSpan(STOCKPILE_MS * pace)}, then goes dark. A dark system earns nothing, cannot build, loses its defences and is taken as fast as a free one. So grow outwards from what you hold. What each system lives by also works for the whole chain: shipyards make ships cheaper, trade hubs and banks raise what you earn, farms make reserves last longer. You can move your capital for ${RELOCATE_COST} credits.`,
  },
  {
    title: 'Freighters',
    body: () => 'What a system makes has to be carried to your capital. A freighter does it by itself, along your supply line, and goes back for more; only what your capital makes comes straight in. Press a freighter on the map to see what it carries. Now and then raiders stop one: an alert tells you, and you have a little while to fly there and drive them off, or they carry the cargo to their den, where you can win it back. The "Escort" order sends your ships along with one. Rivals\' freighters can be robbed: choose ships, press the freighter, and send them to meet it.',
  },
  {
    title: 'Signals',
    body: (pace) => `Now and then something is picked up from empty space: a violet light on the map, there for ${formatSpan(SIGNAL_MS * pace)}. Press it and send some ships, then "Fly there" to look for it by hand. It may be a dead fleet to strip, a lost ship to bring home, settlers for one of your cities, or a trap. Whatever it is, the first to get it has it. Your ships come back by themselves when it fades.`,
  },
  {
    title: 'Let others run it',
    body: (pace) => `You need not build everything yourself. Select a system other than your capital and give it a role, under "Who runs it": it then builds mines, farms, skimmers or batteries by itself, from what you have to spare. For every ${SYSTEMS_EACH} systems you hold you can also appoint a governor to one with a city. Each has a strength that only they bring, and now and then one asks you to decide something. Answer within ${formatSpan(DILEMMA_MS * pace)}: choices they agree with make them loyal, and one with no loyalty left takes the system with them.`,
  },
  {
    title: 'Standing orders',
    body: () => 'This game runs while you are away, so every ship has a standing order. "Guard" stays where it is sent. "Relieve" flies by itself to break any siege of your systems or an ally\'s. "Patrol" shuttles between where the ship is and the system you have selected, fighting what it meets and stopping to claim anything free. "Escort" flies with the freighter of a system of yours. The buttons are in the dock, and go to all the ships you have chosen.',
    task: 'Give any of your ships the "Relieve" or "Patrol" order.',
    done: (now, atStart) => now.standing > atStart.standing,
    spot: '#dockOrders',
  },
  {
    title: 'Sieges and your watch',
    body: (pace) => `Another pilot's ship takes a supplied system from you by siege: on the map, a ring in their colour tightening round it. A siege lasts until your next watch is over. A watch comes round every ${formatSpan(WATCH_CYCLE_MS * pace)} and lasts ${formatSpan(WATCH_WINDOW_MS * pace)}; when it opens, the ring turns solid and reads "Watch open". That is your last chance to break the siege, by getting a ship there to fight the besieger. Set your watch for when you will be playing: press your credits in the bar along the top, then "Start now". A system that has gone dark gets no such grace.`,
    spot: '#empireBtn',
  },
  {
    title: 'Defend what you hold',
    body: () => `Each defence level is a battery, with guns and a hull of its own. Enemy ships that arrive wait out of reach at the edge; while a battery stands they can neither besiege the system nor cut your supply there. One battery beats any one ship, but not most pairs. A system takes up to ${MAX_DEFENCE}, shown as pips under its ring, hollow when damaged: they do not mend by themselves, so repair them. Your first costs ${fortifyCost(0)} credits and each further one costs more.`,
    task: 'Select a system you hold and press "Add defences".',
    done: (now, atStart) => now.defences > atStart.defences,
    spot: '#pFortify',
  },
  {
    title: 'Fights and blockades',
    body: () => 'When your ships reach a system held against them, you choose. "Take command" opens the system, where you fly them yourself. "Let them fight" settles it at once by numbers, fits and damage. Until you choose they wait out of reach. Enemies that meet on the way settle it at once too: a docked ship blockades its system against ships flying through, and ships that meet head-on in a lane fight. So send ships together; a group that loses half its ships turns back. A docked enemy also stops supply passing: a barred ring marks one sitting on your chain, and everything beyond it is cut off. If your capital falls, plant a new one at any system you still hold. Lost ships are not replaced: you build new ones. Only a pilot with no ships and nowhere to build is given one, so nobody is knocked out for good.',
  },
  {
    title: 'Allies, and breaking with them',
    body: () => 'Pilots, in the bar along the top, lists the others. Press "Ally" beside one to offer an alliance; it starts when they accept. Allies do not fight, block or take from each other, and supply runs through an ally\'s systems as if they were yours. Either side can break it, but not everywhere at once: the break starts at one system the breaker holds or has a ship at, and spreads from there at ship speed, as red points running down the lanes. Where it has not arrived, you are still allies. So a betrayal can be seen coming, and its first hours belong to whoever planned it.',
    spot: '#pilotsBtn',
  },
  {
    title: 'Relics',
    body: () => `The gold signs on the map are relics: ${RELICS.length} of them, each resting at a system. Hold that system, supplied, and you wield the relic; select the system to read what it does. A docked ship can take a relic aboard and set it down at another system, which is how you bring one home or keep one from an enemy. It does nothing while it is carried, and if the ship is lost it falls where that happened, for whoever holds the place.`,
  },
  {
    title: 'The Tide',
    body: () => 'Every so often a Tide comes for what pilots have built. A tremor gives it away well ahead: the map shows where it comes from and every system it will strike, which is never more than a third of what you hold. As it reaches each one its Breakers gather in the outskirts, more of them the more you hold, and after a while they come in. Move ships, build defences, call your allies, or decide what to give up. Fly out and fight them, or leave it to your ships and batteries: an alert on the left says whether they would hold. A system that holds is kept just as it was and earns you Renown, which is never lost and is what the standings rank by. One that falls turns wild: its wardens are tougher than before, and what the Tide carried off lies in its outskirts, guarded by a few Breakers, for whoever flies in and recovers it. Helping an ally hold a system earns you half its Renown.',
    spot: '#tideBtn',
  },
  {
    title: 'The chronicle',
    body: () => 'Everything that matters is written down: each Tide and who earned the most in it, capitals taken, alliances made and broken, and what becomes of the relics. Its button in the bar along the top opens it, and shows a dot when there is something new, so you can see what happened while you were away. That is everything: go and take the galaxy.',
    spot: '#chronicleBtn',
  },
];

/** Reads what the tutorial watches from the game. */
export function progressOf(store: GameStore, selectedSystem: string | null): Progress {
  const me = store.you;
  const fleet = store.myShips;
  return {
    systems: me ? store.systemsOf(me) : 0,
    ships: fleet.length + store.myBuilds.length,
    works: me ? [...store.works.values()].reduce((sum, { system, works }) => sum + (store.holdings.get(system) === me ? works.length : 0), 0) : 0,
    defences: me ? store.defenceLevelsOf(me) : 0,
    standing: fleet.filter((ship) => ship.order.kind !== 'guard').length,
    moving: fleet.some((ship) => ship.journey !== null),
    lookingElsewhere: selectedSystem !== null && store.holdings.get(selectedSystem) !== me,
  };
}

const AUTO_ADVANCE_MS = 1400;
const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

/**
 * The tutorial card. It opens by itself on a first visit and from the Help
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
    // On a phone it may be further down a sheet than can be seen.
    spotted?.scrollIntoView({ block: 'nearest' });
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
