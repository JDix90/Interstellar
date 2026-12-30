import {
  CRUEL_COST,
  PRESS_TURNS,
  UNREST_EVERY_MS,
  isCruel,
  paced,
  shipsWorth,
  tyrantAt,
  type Candidate,
  type GovernorStrength,
  APPOINT_COST, CREED_INFO, DILEMMAS, LOYALTY, MAX_LOYALTY, MOST_GOVERNORS, RANSOM, REWARD_COST, REWARD_LOYALTY, STRENGTH_INFO, SYSTEMS_EACH, WAVERING,
  candidatesAt, courtTurn, governorsFor, moodAfter, priceText, shortOf,
  type Choice, type Creed, type Governor, type GovernorAct, type Price,
} from '@galaxy/shared';
import { feeling } from './dangers.ts';
import { formatCountdown, formatSpan } from './format.ts';
import type { GameStore } from './store.ts';

// The people who run systems for this player: what there is to say about them
// in lists and alerts, and the card where they are appointed, listened to and
// decided about.

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const named = (store: GameStore, player: string) => store.players.get(player)?.name ?? 'another pilot';

/** How loyal someone is, in a word. */
export const mood = (loyalty: number): string => (loyalty >= 80 ? 'devoted' : loyalty >= WAVERING ? 'loyal' : loyalty > 0 ? 'wavering' : 'about to leave');

/** What it is to have looked at a governor: whoever is taken captive afterwards is news again. */
export const seenAs = ({ id, captor }: Governor): string => `${id}|${captor}`;

/** Where a governor is and how they feel, in a line. */
export function standing(store: GameStore, governor: Governor): string {
  const { captor, at, loyalty, owner } = governor;
  if (captor === store.you) return `Your captive · served ${named(store, owner)}`;
  if (captor !== null) return `Held by ${named(store, captor)}`;
  return `${at === null ? 'Waiting for a post' : store.nameOfSystem(at)} · ${mood(loyalty)}`;
}



/** What a choice costs and brings, and what whoever asks thinks of it. */
export function choiceNote(choice: Choice, creed: Creed, name: string): string {
  const sway = moodAfter(choice, creed);
  const first = name.split(' ')[0]!;
  return [
    choice.text,
    choice.costs && `Costs ${priceText(choice.costs)}.`,
    choice.brings && `Brings ${priceText(choice.brings)}.`,
    sway === LOYALTY.pleased ? `${first} would do this.` : sway === LOYALTY.displeased ? `${first} would not.` : null,
  ].filter(Boolean).join(' ');
}

/** What this player has too little of to pay a price, in words, or null. */
export function lacking(store: GameStore, price: Partial<Price> | undefined): string | null {
  const missing = price ? shortOf({ credits: 0, ...price }, store.myCredits, store.myStock) : [];
  return missing.length === 0 ? null : `You still need ${missing.join(' and ')}.`;
}

/** Whether this player can have another governor, and if not, why. */
export function courtFull(store: GameStore): string | null {
  const held = store.systemsOf(store.you!);
  const most = governorsFor(held);
  if (store.myGovernors.length < most) return null;
  return most >= MOST_GOVERNORS ? `You have all ${MOST_GOVERNORS} governors you can have.` : `You can have one governor for every ${SYSTEMS_EACH} systems you hold. The next takes ${(store.myGovernors.length + 1) * SYSTEMS_EACH}.`;
}

/** What someone does for a system, and what those who rule by fear cost. */
export const governorText = (strength: GovernorStrength): string => `${STRENGTH_INFO[strength].text}${isCruel(strength) ? ` ${CRUEL_COST[strength]}` : ''}`;

/** Who offers to run a system: three who would serve, and one who would rule it by fear, unless it is a capital. */
export function offersAt(store: GameStore, at: string): Candidate[] {
  const turn = courtTurn(store.now(), store.pace);
  const those = candidatesAt(store.seed, store.you!, at, turn);
  return store.me?.capital === at ? those : [...those, tyrantAt(store.seed, store.you!, at, turn, (store.unrest.get(at)?.level ?? 0) > 0)];
}

/** What there is to say of how someone who rules by fear is getting on, a line each. */
export function ruleLines(store: GameStore, governor: Governor): string[] {
  const { at, strength, pressed = 0 } = governor;
  if (at === null || store.rulerAt(at) !== governor) return [];
  const mood = feeling(store, at);
  const full = shipsWorth(store.myShips) + store.myBuilds.length >= store.fleetCapOf(store.you!);
  return [
    ...(strength !== 'pressganger' ? [] : [pressed >= PRESS_TURNS || (full && pressed === PRESS_TURNS - 1) ? 'Your fleet has no room for another crew.' : `Another Cutter in about ${formatSpan(paced((PRESS_TURNS - pressed) * UNREST_EVERY_MS, store.pace))}.`]),
    ...(mood ? [`Its people are ${mood.text}.`] : []),
  ];
}

/** What the button for someone says: who they are, and at once if they are cruel. */
const labelOf = ({ name, strength }: Candidate): string => (isCruel(strength) ? `${name} · ${STRENGTH_INFO[strength].name}` : name);

export interface CourtHandlers {
  onAppoint(at: string, name: string): void;
  onPost(governor: string, at: string): void;
  onAnswer(governor: string, choice: 0 | 1): void;
  onGovern(governor: string, act: GovernorAct): void;
  /** Someone's card was opened. */
  onSeen(as: string): void;
}

/** One thing that can be pressed on the card. */
interface Deed {
  label: string;
  note: string;
  /** Why it cannot be, or null. */
  bar: string | null;
  press(): void;
  primary?: boolean;
  /** Has to be pressed twice. */
  sure?: boolean;
  /** Leaves the card open afterwards. */
  stay?: boolean;
  /** Whether it is someone who rules by fear. */
  cruel?: boolean;
}

interface Sheet {
  title: string;
  lines: string[];
  /** A line that counts down. */
  clock?: string;
  loyalty?: number;
  deeds: Deed[];
}

/** The card itself. `offer` opens it to appoint someone at a system, `show` on someone who serves already. */
export function setupCourt(store: GameStore, handlers: CourtHandlers): { offer(at: string): void; show(governor: string): void } {
  const dialog = el<HTMLDialogElement>('court');
  let about: { at: string } | { governor: string } | null = null;
  let built = '';
  let asked = '';

  const offerSheet = (at: string): Sheet | null => {
    if (store.holdings.get(at) !== store.you || store.governorAt(at)) return null;
    const full = courtFull(store);
    const poor = store.myCredits < APPOINT_COST ? `This takes ${APPOINT_COST} credits.` : null;
    const others = store.myGovernors.sort((a, b) => Number(a.at !== null) - Number(b.at !== null));
    return {
      title: `Who should run ${store.nameOfSystem(at)}? · ${APPOINT_COST} credits`,
      lines: full && others.length > 0 ? [full] : [],
      deeds: [
        ...others.map((g): Deed => ({ label: labelOf(g), cruel: isCruel(g.strength), note: `${governorText(g.strength)} ${CREED_INFO[g.creed].name}. ${g.at === null ? 'Waiting for a post' : `Now at ${store.nameOfSystem(g.at)}`}, so free.`, bar: g.dilemma ? 'Waiting for an answer first.' : isCruel(g.strength) && store.me?.capital === at ? 'Your capital would never stand for them.' : null, press: () => handlers.onPost(g.id, at) })),
        ...(full && others.length > 0 ? [] : offersAt(store, at).map((c): Deed => ({ label: labelOf(c), cruel: isCruel(c.strength), note: isCruel(c.strength) ? `${governorText(c.strength)} Free peoples nearby will trust you less.` : `${governorText(c.strength)} ${CREED_INFO[c.creed].name}.`, bar: full ?? poor, press: () => handlers.onAppoint(at, c.name) }))),
      ],
    };
  };

  const governorSheet = (id: string): Sheet | null => {
    const g = store.governors.get(id);
    if (!g) return null;
    const act = (kind: GovernorAct, label: string, note: string, more: Partial<Deed> = {}): Deed => ({ label, note, bar: null, press: () => handlers.onGovern(id, kind), ...more });
    const who = `${STRENGTH_INFO[g.strength].name} · ${CREED_INFO[g.creed].name}`;
    const first = g.name.split(' ')[0]!;
    if (g.captor === store.you) {
      const owner = named(store, g.owner);
      return {
        title: g.name,
        lines: [`${who}. Ran a system for ${owner} until you took it.`, `${owner} can pay you ${RANSOM} credits for them.${g.loyalty >= WAVERING ? ' They are too loyal to change sides.' : ''}`],
        loyalty: g.loyalty,
        deeds: [
          ...(g.loyalty >= WAVERING ? [] : [act('turn', 'Win them over', 'They serve you from now on.', { bar: courtFull(store), primary: true })]),
          act('release', 'Let them go', 'They go home, and you ask nothing.'),
        ],
      };
    }
    if (g.owner !== store.you) return null;
    if (g.captor !== null) {
      return {
        title: g.name,
        lines: [`${named(store, g.captor)} took them along with the system they ran.`],
        loyalty: g.loyalty,
        deeds: [
          act('ransom', `Pay the ransom · ${RANSOM} credits`, 'They come back more loyal than they were.', { bar: lacking(store, { credits: RANSOM }), primary: true, stay: true }),
          act('dismiss', 'Give up on them', 'Somebody else can take their place.', { sure: true }),
        ],
      };
    }
    const capital = store.me?.capital === g.at;
    const leaving = g.leavesAt === null ? undefined : `${first} ${g.at === null || capital ? 'resigns' : `declares ${store.nameOfSystem(g.at)} free`} in ${formatCountdown(Math.max(0, g.leavesAt - store.now()))} unless you win back some loyalty.`;
    const reward = act('reward', `Reward them · ${REWARD_COST} credits`, `+${REWARD_LOYALTY} loyalty.`, { bar: g.loyalty >= MAX_LOYALTY ? 'They could not be more loyal.' : lacking(store, { credits: REWARD_COST }), stay: true, primary: g.leavesAt !== null });
    if (g.dilemma) {
      const { title, text, choices } = DILEMMAS[g.dilemma.kind];
      return {
        title,
        lines: [text],
        clock: `${g.name} at ${store.nameOfSystem(g.at!)} waits ${formatCountdown(Math.max(0, g.dilemma.until - store.now()))} for an answer.${leaving ? ` ${leaving}` : ''}`,
        deeds: [
          ...choices.map((choice, i): Deed => ({ label: choice.label, note: choiceNote(choice, g.creed, g.name), bar: lacking(store, choice.costs) ?? (g.dilemma!.kind === 'deserters' && i === 0 && store.myShips.length + store.myBuilds.length >= store.fleetCapOf(store.you!) ? 'Your fleet is full.' : null), press: () => handlers.onAnswer(id, i as 0 | 1) })),
          // With one foot out of the door, a reward may be the only thing that keeps them.
          ...(leaving ? [reward] : []),
        ],
      };
    }
    return {
      title: g.name,
      lines: [
        `${g.at === null ? 'Waits for a post: select a system of yours with a city to give them one.' : g.startsAt > store.now() ? `On their way to ${store.nameOfSystem(g.at)}: of use there in ${formatCountdown(g.startsAt - store.now())}.` : `Runs ${store.nameOfSystem(g.at)}.`}`,
        `${STRENGTH_INFO[g.strength].name}: ${governorText(g.strength)}`,
        ...ruleLines(store, g),
        `${CREED_INFO[g.creed].name}: ${CREED_INFO[g.creed].text}`,
      ],
      clock: leaving,
      loyalty: g.loyalty,
      deeds: [
        reward,
        act('dismiss', 'Dismiss them', g.strength === 'enforcer' ? 'What they held down may break out at once.' : isCruel(g.strength) ? (g.at !== null && store.unrest.get(g.at)?.eases ? 'Their people will calm down in time.' : 'Their people will be a little less angry.') : 'They leave quietly, and the system stays yours.', { sure: true, bar: g.leavesAt === null ? null : 'Too late: win back some loyalty first.' }),
      ],
    };
  };

  const sheetNow = () => (!about || store.link !== 'online' ? null : 'at' in about ? offerSheet(about.at) : governorSheet(about.governor));

  const render = () => {
    if (!dialog.open) return;
    const sheet = sheetNow();
    if (!sheet) return dialog.close();
    const { title, lines, clock, loyalty, deeds } = sheet;
    // The buttons stay while only what is said on them changes, or a press as credits come in would be lost.
    const key = JSON.stringify([title, lines, loyalty, deeds.map(({ label }) => label), asked]);
    if (key !== built) {
      built = key;
      // The buttons are made afresh, so keep the keyboard where it was.
      const at = [...dialog.querySelectorAll('button')].indexOf(document.activeElement as HTMLButtonElement);
      el('courtTitle').textContent = title;
      el('courtLines').replaceChildren(...lines.map((line) => Object.assign(document.createElement('p'), { textContent: line })));
      const meter = el('courtLoyalty');
      meter.hidden = loyalty === undefined;
      if (loyalty !== undefined) {
        el('courtLoyaltyText').textContent = `${loyalty} of ${MAX_LOYALTY}, ${mood(loyalty)}`;
        el('courtMeter').setAttribute('aria-valuenow', String(loyalty));
        el('courtMeter').querySelector('i')!.style.width = `${(loyalty / MAX_LOYALTY) * 100}%`;
        meter.classList.toggle('low', loyalty < WAVERING);
      }
      el('courtDeeds').replaceChildren(
        ...deeds.map((_, i) => {
          const deed = deeds[i]!;
          const item = document.createElement('li');
          const button = document.createElement('button');
          button.type = 'button';
          button.className = deed.primary ? 'primary' : deed.cruel ? 'cruel' : '';
          const sure = deed.sure && asked === deed.label;
          button.append(Object.assign(document.createElement('b'), { textContent: sure ? 'Press again to do it' : deed.label }), document.createElement('small'));
          button.addEventListener('click', () => {
            const now = sheetNow()?.deeds[i];
            if (!now || now.label !== deed.label || now.bar) return;
            if (now.sure && asked !== now.label) {
              asked = now.label;
              return render();
            }
            asked = '';
            now.press();
            if (!now.stay) dialog.close();
          });
          item.append(button);
          return item;
        }),
      );
      dialog.querySelectorAll('button')[at]?.focus();
    }
    [...el('courtDeeds').querySelectorAll('button')].forEach((button, i) => {
      const { note, bar } = deeds[i]!;
      const small = button.querySelector('small')!;
      if (small.textContent !== (bar ?? note)) small.textContent = bar ?? note;
      if (button.disabled !== (bar !== null)) button.disabled = bar !== null;
    });
    const line = el('courtClock');
    line.hidden = clock === undefined;
    if (clock !== undefined && line.textContent !== clock) line.textContent = clock;
  };

  const open = (what: NonNullable<typeof about>) => {
    about = what;
    asked = built = '';
    if (!sheetNow()) return;
    if (!dialog.open) dialog.showModal();
    render();
  };
  el('courtClose').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (e) => {
    // A press outside the card lands on the dialog itself.
    if (e.target === dialog) dialog.close();
  });
  store.subscribe(render);
  setInterval(render, 500);
  return {
    offer: (at) => open({ at }),
    show(governor) {
      const who = store.governors.get(governor);
      if (who) handlers.onSeen(seenAs(who));
      open({ governor });
    },
  };
}
