import * as THREE from 'three';
import { HASTE, type OrbitRig } from './camera.ts';
import type { GameStore } from './store.ts';

// The opening: half a minute over the galaxy itself, for someone who has just
// got here, on what this place is and why they might care. It can be left at
// any moment, plays by itself once in a browser, and again from the handbook.

/** One picture, and what is said over it. */
export interface Scene {
  text: string;
  /** Where the view goes, by system, and from how far off. Null is the whole galaxy. */
  at: string | null;
  far: number;
  /** How long it stays before the next. */
  ms: number;
  /** Whether the light goes cold: the Tide. */
  cold?: boolean;
  /** What there is to do with a life here: now, in time, and in the end. */
  aims?: readonly [when: string, what: string][];
}

/** The most prominent of the systems nobody holds that is far enough from home to be somewhere else, or null. */
const elsewhere = (store: GameStore, ids: readonly string[], from: string, not: string | null): string | null =>
  ids.find((id) => id !== from && id !== not && !store.holdings.has(id) && store.offHome(store.placeOf(id) ?? { gx: 0, gy: 0 }) > 6) ?? null;

/** What is shown. `systems` lists those of the map, the most prominent first. */
export function scenesFor(store: GameStore, systems: readonly string[]): Scene[] {
  const home = store.me?.capital ?? store.myShips[0]?.at ?? null;
  const tides = store.tide !== null && store.tide.tremorAt < Number.MAX_SAFE_INTEGER;
  // What is left of those who came before: a relic if there is one, or a warlord's hold.
  const old = [...store.relics.values()].map((relic) => relic.at).find((id) => id !== home) ?? systems.find((id) => store.strongholdAt(id)) ?? null;
  const far = elsewhere(store, systems, home ?? '', old);
  return [
    { text: 'The galaxy is waking again.', at: null, far: 230, ms: 5000 },
    { text: 'Between its stars drift dead fleets, worlds that answer to nobody, and what is left of empires that thought they would last.', at: old, far: 46, ms: 8000 },
    ...(tides ? [{ text: 'Others have come before you. The Tide came for every one of them. In time it will come for you.', at: far, far: 90, ms: 7500, cold: true }] : []),
    {
      text: `${home ? `This is ${store.nameOfSystem(home)}. It is yours, with one ship to its name.` : 'You have one ship to your name.'} Build something worth defending.`,
      at: home, far: 34, ms: Infinity,
      aims: [['Now', 'Learn to fly and fight, and find a foothold.'], ['In time', 'Build an empire that feeds and defends itself.'], ['In the end', tides ? 'Hold it against the Tide, and decide what kind of power you will be.' : 'Decide what kind of power you will be.']],
    },
  ];
}

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
/** How fast the view drifts from one place to the next, and turns while it is there. */
const DRIFT = 1.1;
const TURN = 0.035;

export function setupPrologue(store: GameStore, rig: OrbitRig, systems: readonly string[], placeOf: (system: string) => THREE.Vector3 | null, storageKey: string, hooks: { /** Clears the map for it. */ onStart(): void; /** It is over, and the view is at home. */ onEnd(): void }): { play(): void; /** Plays it if nobody has seen it in this browser. Returns whether it did. */ offer(): boolean } {
  const dialog = el<HTMLDialogElement>('prologue');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let scenes: Scene[] = [];
  let at = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let frame = 0;

  const show = () => {
    const scene = scenes[at]!;
    const last = at === scenes.length - 1;
    const place = scene.at === null ? null : placeOf(scene.at);
    // On a tall screen the words take the lower half, so what they are about goes above them.
    if (scene.at === null || !place) rig.reset();
    if (place) rig.flyTo(place, scene.far, 0, last ? innerHeight * 0.18 : innerHeight * 0.08);
    else rig.flyTo(new THREE.Vector3(), scene.far);
    const words = el('prologueText');
    words.textContent = scene.text;
    // Starts the fade of the words again.
    words.classList.remove('in');
    void words.offsetWidth;
    words.classList.add('in');
    dialog.classList.toggle('cold', scene.cold === true);
    // At home the names and ships come back, to show which of the stars it is.
    document.body.classList.toggle('prologue-home', last);
    const aims = el('prologueAims');
    aims.hidden = !scene.aims;
    aims.replaceChildren(...(scene.aims ?? []).map(([when, what]) => {
      const row = document.createElement('li');
      row.append(Object.assign(document.createElement('b'), { textContent: when }), Object.assign(document.createElement('span'), { textContent: what }));
      return row;
    }));
    el('prologueGo').textContent = last ? 'Begin' : 'Next';
    el('prologueSkip').hidden = last;
    el('prologueDots').replaceChildren(...scenes.map((_, i) => Object.assign(document.createElement('i'), { className: i === at ? 'on' : '' })));
    clearTimeout(timer);
    // Whoever has asked for less movement turns the pages for themselves.
    if (!last && !still) timer = setTimeout(next, scene.ms);
  };
  const next = () => {
    if (!dialog.open) return;
    if (at === scenes.length - 1) return dialog.close();
    at++;
    show();
  };
  const turn = (before: number) => (time: number) => {
    if (!dialog.open) return;
    if (!still) rig.turnBy(Math.min(0.1, (time - before) / 1000) * TURN);
    frame = requestAnimationFrame(turn(time));
  };

  dialog.addEventListener('close', () => {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    rig.haste = HASTE;
    document.body.classList.remove('prologue-on', 'prologue-home');
    hooks.onEnd();
  });
  el('prologueSkip').addEventListener('click', () => dialog.close());
  el('prologueGo').addEventListener('click', next);
  dialog.addEventListener('click', (event) => event.target === el('prologueText') || event.target === dialog || (event.target as Element).classList.contains('prologue-shade') ? next() : undefined);

  const play = () => {
    if (dialog.open || !store.me) return;
    hooks.onStart();
    scenes = scenesFor(store, systems);
    at = 0;
    document.body.classList.add('prologue-on');
    if (!still) rig.haste = DRIFT;
    dialog.showModal();
    show();
    frame = requestAnimationFrame(turn(performance.now()));
  };
  return {
    play,
    offer() {
      try {
        if (localStorage.getItem(storageKey) !== null) return false;
        localStorage.setItem(storageKey, 'seen');
      } catch {
        // Without storage nobody could say it had been seen, and it would come up on every visit.
        return false;
      }
      play();
      return true;
    },
  };
}
