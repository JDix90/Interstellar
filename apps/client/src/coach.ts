import { isLaden, type Ground } from '@galaxy/shared';
import { actOf, advance, fresh, isOut, nextGoal, SAVE, stepMission, stepNow, STEP_IDS, storySoFar, wayOf, waysOn, type Atlas, type Lead, type Pointer, type Progress, type StepId, type Way } from './guide.ts';
import type { Mission } from './mission.ts';
import type { GameStore } from './store.ts';
import { GROUPS, metAlready, nextTopic, topicsOf, type Sight, type Topic } from './topics.ts';

// The one card that says what to do, or what has just come up: first the first
// steps, then each new thing as it is met, and otherwise the next goal. And
// the handbook, where all of it can be looked up.

/** What is remembered between visits. */
interface Memory {
  progress: Progress;
  /** Topics whose card has been shown, or null for someone who played before there were any. */
  seen: string[] | null;
  /** Whether to explain new things, and to suggest what to do next. */
  topics: boolean;
  goals: boolean;
  /** Whether the first steps are done and what they came to has yet to be read. */
  finished: boolean;
  /** When saving the pilot was last suggested and put aside, or 0. */
  savedAsked: number;
}

export interface CoachHandlers {
  selected(): string | null;
  /** The system or signal in view, or null on the map. */
  inside(): string | null;
  /** And what there is to hide in and behind there. */
  ground(): Ground | null;
  onLead(lead: Lead): void;
  /** Whether something dangerous needs the player now, so that a suggestion can wait. */
  pressed(): boolean;
  /** Somebody new has just got here, who has done nothing yet. */
  onNewcomer(): void;
}

export interface Coach {
  /** What the card in a system's view says for the first steps, if they have something to say there. */
  mission(system: string): Mission | null;
  /** Whether the player has yet to be shown how to make what they use up, so that there is no use in warning them of it. */
  learning(): boolean;
}

/** How long a new thing waits after the last, unless it cannot. */
const TOPIC_GAP_MS = 45_000;
/** How long a goal the player has put aside stays away, and how often the next is looked for. */
const GOAL_REST_MS = 10 * 60_000;
/** Saving the pilot is suggested once a day at most: it has a button of its own that is always there. */
const SAVE_REST_MS = 24 * 60 * 60_000;
const LOOK_MS = 2000;
const TICK_MS = 400;
const CHEER_MS = 1800;
/** One that also says what has been won stays until it is read, or for this long. */
const TALE_MS = 15_000;

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const say = (target: Element, text: string) => {
  if (target.textContent !== text) target.textContent = text;
};

/** Reads what was remembered, from anywhere. */
export function readMemory(text: string | null, playedBefore: boolean): Memory {
  const memory: Memory = { progress: { ...fresh(), over: playedBefore }, seen: playedBefore ? null : [], topics: true, goals: true, finished: false, savedAsked: 0 };
  try {
    const saved = JSON.parse(text ?? 'null') as Partial<Memory> | null;
    if (!saved || typeof saved !== 'object') return memory;
    const { progress, seen } = saved;
    const strings = (value: unknown): value is string[] => Array.isArray(value) && value.every((item) => typeof item === 'string');
    if (progress && strings(progress.done)) memory.progress = { done: progress.done, target: typeof progress.target === 'string' ? progress.target : null, over: progress.over === true };
    memory.seen = strings(seen) ? seen : seen === null ? null : [];
    memory.topics = saved.topics !== false;
    memory.goals = saved.goals !== false;
    memory.finished = saved.finished === true;
    memory.savedAsked = typeof saved.savedAsked === 'number' ? saved.savedAsked : 0;
  } catch {
    // Whatever was there, it is as if nothing was.
  }
  return memory;
}

/** What the card shows. */
interface Card {
  key: string;
  mode: 'step' | 'done' | 'topic' | 'goal';
  count: string;
  title: string;
  text: string;
  go: string | null;
  other: string | null;
  close: string;
}

export function setupCoach(store: GameStore, atlas: Atlas, storageKey: string, playedKey: string, handlers: CoachHandlers): Coach {
  const touch = matchMedia('(pointer: coarse)').matches;
  const words = (about: Topic): string => (touch && about.touch) || about.card!;
  const read = (key: string): string | null => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  };
  const memory = readMemory(read(storageKey), read(playedKey) === 'done');
  const known = read(storageKey) !== null;
  const remember = () => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(memory));
    } catch {
      // Without storage it all begins again next visit.
    }
  };

  /** The step that has just been done, which is ticked off for a moment before the next. */
  let cheer: { title: string; text: string; until: number } | null = null;
  let settled = false;
  let topic: Topic | null = null;
  let topicAt = -Infinity;
  let goal: ReturnType<typeof nextGoal> = null;
  let lookedAt = -Infinity;
  const resting = new Map<string, number>();
  /** The kinds of thing to do that the player has passed over, for something else. */
  const passed = new Set<Way>();
  let others = false;
  let ways: Pointer[] = [];
  const laden = new Set<string>();
  let lead: Lead | null = null;
  /** Whether the first freighter has been looked at, after which there is something better to do than wait for it. */
  let watched = false;
  let shown = '';
  let spotted: Element | null = null;

  const sight = (): Sight => ({ store, selected: handlers.selected(), inside: handlers.inside(), ground: handlers.ground() });

  /** Does what can only be done once the game has loaded: tells whether this is somebody new. */
  function settle(): void {
    settled = true;
    if (!known && store.systemsOf(store.you!) >= 2) {
      memory.progress = { ...memory.progress, over: true };
      memory.seen = null;
    }
    memory.seen ??= metAlready(sight());
    remember();
    if (!known && !memory.progress.over && memory.progress.done.length === 0) handlers.onNewcomer();
  }

  function finish(step: string): void {
    if (memory.progress.done.includes(step)) return;
    memory.progress = { ...memory.progress, done: [...memory.progress.done, step] };
  }

  /** Follows the first steps: what the store can tell, and what is only seen as it happens. */
  function follow(): void {
    const { progress } = memory;
    if (progress.over) return;
    const at = stepNow(progress, store, atlas);
    if (at?.id === 'fly' && isOut(store)) finish('fly');
    // The last step is over when a load has got home, and not when it was robbed on its way.
    for (const freighter of store.freighters.values()) {
      if (freighter.owner !== store.you) continue;
      if (isLaden(freighter)) laden.add(freighter.id);
      else if (laden.delete(freighter.id) && at?.id === 'freight' && freighter.at === store.me!.capital) finish('freight');
    }
    memory.progress = advance(memory.progress, store, atlas);
    if (memory.progress === progress) return;
    if (at && memory.progress.done.length > progress.done.length) {
      const text = taleOf(at.id);
      // What is worth reading waits until the map is there to read it on.
      cheer = { title: at.title, text, until: text === '' ? Date.now() + CHEER_MS : Infinity };
    }
    if (memory.progress.over) memory.finished = true;
    remember();
  }

  /** What a step has brought, where that is more than having done it: at the end of each act but the last, which has a card of its own. */
  function taleOf(step: StepId): string {
    if (step === 'fight') return 'It paid you, and so will every raider. Fly back inside the ring to mend. A ship that is destroyed is gone for good, so do not fly alone for long.';
    if (step !== 'take') return '';
    const system = memory.progress.target;
    const name = system && store.holdings.get(system) === store.you ? store.nameOfSystem(system) : 'The system';
    return `${name} is yours. A lane joins it to your home, so it is supplied: it pays you, and you can build there. Cut off from home, it would go dark.`;
  }

  /** Whether anything is firing on this player's ships in view, or they on it. */
  const fighting = (): boolean => handlers.inside() !== null && store.field !== null && store.field.over === null && [...store.field.units.values()].some((unit) => unit.aim !== null);

  /** Looks for the next goal, now and then. Returns whether there is one that has not been put aside. */
  function look(now: number): boolean {
    if (now - lookedAt >= LOOK_MS) {
      lookedAt = now;
      const aside = (id: string) => now < (resting.get(id) ?? 0) || (id === SAVE && (!memory.progress.over || now < memory.savedAsked + SAVE_REST_MS));
      const other = (id: string) => aside(id) || id === SAVE || passed.has(wayOf(id));
      const first = nextGoal(store, atlas, aside);
      // What is going wrong is said whatever else was passed over, and once all has been, it begins again.
      goal = first?.weight === 'urgent' ? first : nextGoal(store, atlas, (id) => aside(id) || passed.has(wayOf(id)));
      if (goal === null && passed.size > 0) {
        passed.clear();
        goal = first;
      }
      const way = goal && wayOf(goal.id);
      others = goal !== null && goal.weight === undefined && (passed.size > 0 || nextGoal(store, atlas, (id) => other(id) || wayOf(id) === way) !== null);
    }
    return goal !== null;
  }

  function card(): Card | null {
    if (store.link !== 'online' || !store.me) return null;
    const now = Date.now();
    if (cheer && cheer.text !== '' && cheer.until === Infinity) cheer.until = now + TALE_MS;
    if (cheer && now < cheer.until) return { key: `cheer|${cheer.title}`, mode: 'done', count: 'Done', title: cheer.title, text: cheer.text, go: cheer.text === '' ? null : 'Go on', other: null, close: '' };
    cheer = null;
    // There is nothing to look back on with pride while they have just lost it all, and are asked how to go on.
    if (memory.finished && !store.piracy.offer) {
      if (now - lookedAt >= LOOK_MS) {
        lookedAt = now;
        ways = waysOn(store, atlas);
      }
      return { key: `finished|${ways.map(({ id }) => id).join('|')}`, mode: 'done', count: 'First steps done', title: 'You have an empire to look after', text: `${storySoFar(store)}${ways.length > 0 ? ' What now is up to you.' : ''}`, go: 'Carry on', other: null, close: '' };
    }
    const step = stepNow(memory.progress, store, atlas);
    lead = step?.lead ?? null;
    if (step?.id === 'freight' && (watched || !lead) && memory.goals && look(now)) {
      lead = goal!.lead;
      return { key: 'step|meanwhile', mode: 'step', count: actOf(step.number), title: step.title, text: `${step.text} Meanwhile, ${goal!.title.charAt(0).toLowerCase()}${goal!.title.slice(1)}.`, go: lead?.label ?? null, other: 'Skip', close: 'Skip all the first steps' };
    }
    if (step) return { key: `step|${step.id}`, mode: 'step', count: actOf(step.number), title: step.title, text: step.text, go: step.lead?.label ?? null, other: 'Skip', close: 'Skip all the first steps' };
    if (topic) return { key: `topic|${topic.id}`, mode: 'topic', count: 'New', title: topic.title, text: words(topic), go: 'Got it', other: 'Read more', close: '' };
    if (!memory.goals || handlers.pressed()) return null;
    if (!look(now)) return null;
    lead = goal!.lead;
    return { key: `goal|${goal!.id}`, mode: 'goal', count: goal!.weight === 'urgent' ? 'Needed now' : goal!.weight === 'optional' ? 'When you like' : 'Next', title: goal!.title, text: goal!.text, go: lead?.label ?? null, other: others ? 'Something else' : null, close: 'Not now' };
  }

  function spot(selector: string | null): void {
    const target = selector === null ? null : document.querySelector(selector);
    if (target === spotted) return;
    spotted?.classList.remove('guide-spot');
    spotted = target;
    if (!target) return;
    target.classList.add('guide-spot');
    // On a phone it may be further down a sheet than can be seen.
    target.scrollIntoView({ block: 'nearest' });
  }

  function chooseTopic(): void {
    const now = Date.now();
    const view = handlers.inside() === null ? 'map' : 'system';
    // One left open where it cannot be seen is shown when the player is back.
    if (topic && topic.view !== view) topic = null;
    // And one that is only about what was going on goes with it.
    if (topic?.passing && !topic.met!(sight())) heed();
    if (topic || !memory.topics || fighting()) return;
    // On the map the first steps come before anything new; in a system only what cannot wait is said beside them.
    const learning = !memory.progress.over;
    if (view === 'map' && (learning || memory.finished)) return;
    topic = nextTopic(sight(), new Set(memory.seen), learning || now - topicAt < TOPIC_GAP_MS || handlers.pressed());
  }

  function heed(): void {
    if (!topic) return;
    memory.seen!.push(topic.id);
    topic = null;
    topicAt = Date.now();
    remember();
  }

  function render(): void {
    if (store.link === 'online' && store.me) {
      if (!settled) settle();
      follow();
      chooseTopic();
    }
    const inside = handlers.inside() !== null;
    // In a system the first steps speak through the card there, and so does what is new.
    const tip = el('missionTip');
    tip.hidden = !(inside && topic);
    if (inside && topic) {
      say(el('tipTitle'), topic.title);
      say(el('tipText'), words(topic));
    }
    const now = inside ? null : card();
    const box = el('guide');
    box.hidden = now === null;
    if (now) {
      if (now.key !== shown) box.dataset.mode = now.mode;
      say(el('guideCount'), now.count);
      say(el('guideTitle'), now.title);
      say(el('guideText'), now.text);
      el('guideText').hidden = now.text === '';
      for (const [id, label] of [['guideGo', now.go], ['guideOther', now.other]] as const) {
        el(id).hidden = label === null;
        say(el(id), label ?? '');
      }
      if (now.key !== shown) {
        // Each way on, for the card that offers a choice of them.
        el('guideWays').hidden = !(memory.finished && ways.length > 0 && now.key.startsWith('finished'));
        el('guideWays').replaceChildren(...(el('guideWays').hidden ? [] : ways).map((way) => {
          const button = Object.assign(document.createElement('button'), { type: 'button', textContent: way.title });
          button.addEventListener('click', () => {
            memory.finished = false;
            lookedAt = -Infinity;
            remember();
            if (way.lead) handlers.onLead(way.lead);
            render();
          });
          return button;
        }));
      }
      el('guideActs').hidden = now.go === null && now.other === null;
      el('guideClose').hidden = now.close === '';
      el('guideClose').setAttribute('aria-label', now.close);
      el('guideClose').title = now.close;
    }
    shown = now?.key ?? '';

    const step = stepNow(memory.progress, store, atlas);
    if (inside) {
      if (step?.id === 'take' && handlers.inside() === memory.progress.target && store.peopleAt(handlers.inside()!)?.stance === 'neutral') return spot('#sysAttack');
      if (step?.id === 'ship' && handlers.inside() === store.me?.capital && store.myBuilds.length === 0) return spot('#sysYardOpen');
      return spot(step && (step.id === 'ship' || step.id === 'freight') && handlers.inside() === store.me?.capital ? '#sysBack' : null);
    }
    const about = topic?.spot ? { selector: topic.spot, system: null } : step ? step.spot : now?.mode === 'goal' ? goal?.spot : undefined;
    spot(about && (about.system === null || about.system === handlers.selected()) ? about.selector : null);
  }

  // --- The handbook ---
  const book = el<HTMLDialogElement>('handbook');
  function open(id?: string): void {
    const after = store.season?.after ?? null;
    el('bookTopics').replaceChildren(
      ...GROUPS.flatMap((group) => {
        const heading = document.createElement('h3');
        heading.textContent = group;
        const list = topicsOf(store).filter((other) => other.group === group).map((other) => {
          const entry = document.createElement('details');
          const title = document.createElement('summary');
          const text = document.createElement('p');
          title.textContent = other.title;
          text.textContent = other.text(store.pace, after);
          entry.append(title, text);
          entry.open = other.id === id;
          return entry;
        });
        return [heading, ...list];
      }),
    );
    el<HTMLInputElement>('bookGoals').checked = memory.goals;
    el<HTMLInputElement>('bookNews').checked = memory.topics;
    if (!book.open) book.showModal();
    const at = el('bookTopics').querySelector('details[open]');
    if (at) at.scrollIntoView({ block: 'nearest' });
    else el('bookTopics').scrollTop = 0;
  }
  for (const button of book.querySelectorAll<HTMLElement>('[data-close]')) button.addEventListener('click', () => book.close());
  book.addEventListener('click', (event) => event.target === book && book.close());
  el('helpBtn').addEventListener('click', () => open());
  el('bookGoals').addEventListener('change', () => {
    memory.goals = el<HTMLInputElement>('bookGoals').checked;
    remember();
    render();
  });
  el('bookNews').addEventListener('change', () => {
    memory.topics = el<HTMLInputElement>('bookNews').checked;
    if (!memory.topics) topic = null;
    remember();
    render();
  });
  el('bookAgain').addEventListener('click', () => {
    memory.progress = fresh();
    remember();
    book.close();
    render();
  });

  /** Saving the pilot has been suggested, and that is enough for now. */
  function putOff(): void {
    memory.savedAsked = Date.now();
    lookedAt = -Infinity;
    remember();
  }

  // --- The card's buttons ---
  el('guideGo').addEventListener('click', () => {
    if (cheer && cheer.text !== '') cheer = null;
    else if (memory.finished) {
      memory.finished = false;
      lookedAt = -Infinity;
      remember();
    } else if (topic && memory.progress.over) heed();
    else if (lead) {
      watched ||= lead.kind === 'freighter';
      if (lead.kind === 'account') putOff();
      handlers.onLead(lead);
    }
    render();
  });
  el('guideOther').addEventListener('click', () => {
    const step = stepNow(memory.progress, store, atlas);
    if (step) {
      finish(step.id);
      if (STEP_IDS.every((id) => memory.progress.done.includes(id))) memory.progress = { ...memory.progress, over: true };
      remember();
    } else if (topic) {
      const { id } = topic;
      heed();
      open(id);
    } else if (goal) {
      passed.add(wayOf(goal.id));
      lookedAt = -Infinity;
    }
    render();
  });
  el('guideClose').addEventListener('click', () => {
    if (!memory.progress.over) {
      memory.progress = { ...memory.progress, over: true };
      remember();
    } else if (goal) {
      if (goal.id === SAVE) putOff();
      else resting.set(goal.id, Date.now() + GOAL_REST_MS);
      lookedAt = -Infinity;
    }
    render();
  });
  el('tipOk').addEventListener('click', () => {
    heed();
    render();
  });

  store.subscribe(render);
  // Selecting a system and flying about are not store changes, so look regularly too.
  setInterval(render, TICK_MS);

  return {
    mission: (system) => (settled ? stepMission(memory.progress, store, atlas, system, touch) : null),
    learning: () => !memory.progress.over && !memory.progress.done.includes('take'),
  };
}
