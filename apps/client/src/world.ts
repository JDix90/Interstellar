import {
  BODY_LABEL,
  MAX_COLONIES,
  POPULATIONS,
  SCAN_MS,
  WARDENS,
  canSettle,
  colonyCost,
  hasSettlers,
  populationOf,
  surveyOf,
  wardenKindOf,
  wardenNames,
  type StarSystem,
  type SystemDetail,
} from '@galaxy/shared';
import { formatCountdown, formatPay } from './format.ts';
import type { GameStore } from './store.ts';
import { bodyColor } from './systemView.ts';

// The card that opens when a world is clicked: what can be seen of it, what a
// Cutter's scan has found, and the colony on it or what it takes to found one.
// It does not stop the game: ships go on flying behind it.

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

/** What a button says, whether it can be pressed, and why not. Null hides it. */
export interface Offer {
  label: string;
  enabled: boolean;
  why: string;
}

export interface WorldFacts {
  title: string;
  kind: string;
  rows: [string, string][];
  /** What the scan came to, or what one would tell. */
  verdict: string;
  good: boolean;
  scan: Offer | null;
  /** How far along a scan is, from 0 to 1, or null if none is under way. */
  progress: number | null;
  colonise: Offer | null;
}

const lower = (text: string): string => text.charAt(0).toLowerCase() + text.slice(1);

/** Everything the card says about a world, as things stand. */
export function worldFacts(store: GameStore, seed: number, system: StarSystem, detail: SystemDetail, index: number): WorldFacts {
  const body = detail.bodies[index]!;
  const rows: [string, string][] = [
    ['Orbit', `${body.orbit} AU from ${detail.stars.length === 1 ? 'its sun' : 'its suns'}`],
    ['Size', `${body.radius} times a typical rocky world`],
    ['Moons', body.moons === 0 ? 'None' : String(body.moons)],
  ];
  if (body.rings) rows.push(['Rings', 'Yes']);
  const colonies = store.colonies.get(system.id);
  const colony = colonies?.worlds.find((world) => world.body === index);
  const held = store.holdings.get(system.id) === store.you && store.you !== null;
  if (body.main) {
    rows.push(['People', system.facts?.population ?? populationOf(system).name]);
    if (system.facts?.economy) rows.push(['Economy', system.facts.economy]);
    if (system.facts?.climate) rows.push(['Climate', system.facts.climate]);
    if (system.facts?.terrain) rows.push(['Terrain', system.facts.terrain]);
  }
  if (colony) {
    const population = POPULATIONS[colony.size]!;
    rows.push(['Colony', population.name], ['It pays', formatPay(population.pays, store.pace)]);
    if (colony.growsAt !== null) rows.push(['Next grows', `in ${formatCountdown(Math.max(0, colony.growsAt - store.now()))}`]);
  }

  const scans = store.scans.get(system.id);
  const known = scans?.bodies.includes(index) ?? false;
  const under = scans?.scanning?.body === index ? scans.scanning : null;
  const cutter = store.myShips.some((ship) => !ship.journey && ship.at === system.id && ship.fit === 'cutter');
  const facts: WorldFacts = { title: body.name, kind: BODY_LABEL[body.kind], rows, verdict: '', good: false, scan: null, progress: null, colonise: null };

  if (!known) {
    facts.verdict = body.main ? 'A Cutter here can scan it to learn more.' : 'A Cutter here can scan it, to find out what it is like and whether people could settle there.';
    if (colony) facts.verdict = colonyText(store, system);
    if (under) {
      const left = Math.max(0, under.doneAt - store.now());
      facts.progress = Math.min(1, 1 - left / SCAN_MS);
      facts.scan = { label: left > 0 ? `Scanning, ${Math.ceil(left / 1000)} s` : 'Scanning', enabled: false, why: '' };
    } else facts.scan = { label: 'Scan', enabled: cutter && store.link === 'online', why: cutter ? '' : 'You need a Cutter in this system.' };
    return facts;
  }

  const survey = surveyOf(seed, system, index);
  rows.push(['Ground', survey.ground], ['Air', survey.air], ['Gravity', `${survey.gravity.toFixed(2)} g`]);
  // The main world's climate is told already.
  if (!body.main) rows.push(['Temperature', `${survey.temperature} °C`]);
  rows.push(['Day', `${survey.day} hours`]);
  if (colony) {
    facts.good = true;
    facts.verdict = colonyText(store, system);
    return facts;
  }
  if (body.main) {
    facts.verdict = `Terrestrial, and already home to the people of this system.${hasSettlers(system) ? ' There are enough of them to settle its other worlds.' : ''}`;
    return facts;
  }
  if (!canSettle(seed, system, index)) {
    facts.verdict = `${survey.terrestrial ? 'Terrestrial, but it cannot be settled' : 'Not terrestrial, and it cannot be settled'}: ${survey.hostile}.`;
    return facts;
  }
  if (!hasSettlers(system)) {
    facts.verdict = `Terrestrial, and people could live there. But settlers come from the main world, and with a population of ${lower(populationOf(system).name)} there are too few. It takes millions.`;
    return facts;
  }
  facts.good = true;
  facts.verdict = 'Terrestrial, and it can be colonised. A colony starts as a few outposts, grows by itself, pays its holder, and puts up wardens to help defend the system.';
  const cost = colonyCost(store.coloniesOf(store.you ?? ''));
  const enemies = store.enemiesAt(system.id);
  const why = !held
    ? 'You have to hold this system first.'
    : (colonies?.worlds.length ?? 0) >= MAX_COLONIES
      ? `A system can have ${MAX_COLONIES} colonies, and this one has them.`
      : store.supplyOf(system.id) === 'dark'
        ? 'This system has gone dark. Link it to your capital first.'
        : enemies
          ? 'Settlers will not set out while there are enemies here.'
          : store.myCredits < cost
            ? `You have ${Math.floor(store.myCredits)} credits.`
            : '';
  facts.colonise = { label: `Colonise · ${cost} credits`, enabled: why === '' && store.link === 'online', why };
  return facts;
}

function colonyText(store: GameStore, system: StarSystem): string {
  const { guards, returnsAt } = store.colonies.get(system.id)!;
  const kind = wardenKindOf(system);
  if (!store.holdings.has(system.id)) return 'Settlers live here. While nobody holds the system they neither grow in number nor fight. Whoever takes it gains their colony.';
  const up = guards === 0 ? 'None of their wardens is up' : `${guards} ${guards === 1 ? 'warden' : 'wardens'} of the colonies here ${guards === 1 ? 'defends' : 'defend'} the system`;
  return `Settlers live here. ${up}${returnsAt === null ? '' : `, and the next is due in ${formatCountdown(Math.max(0, returnsAt - store.now()))}, once no enemy is near`}. They are ${wardenNames(kind, 2)}: ${WARDENS[kind].text}`;
}

export interface WorldCard {
  open(system: StarSystem, detail: SystemDetail, index: number): void;
  close(): void;
  readonly showing: boolean;
}

export function setupWorldCard(store: GameStore, seed: number, handlers: { onScan(system: string, body: number): void; onColonise(system: string, body: number): void }): WorldCard {
  const card = el<HTMLDialogElement>('world');
  let shown: { system: StarSystem; detail: SystemDetail; index: number } | null = null;
  let built = '';

  const button = (id: string, offer: Offer | null) => {
    const target = el<HTMLButtonElement>(id);
    target.hidden = offer === null;
    if (!offer) return;
    if (target.textContent !== offer.label) target.textContent = offer.label;
    target.disabled = !offer.enabled;
  };

  const update = () => {
    if (!shown) return;
    const { system, detail, index } = shown;
    const facts = worldFacts(store, seed, system, detail, index);
    el('worldName').textContent = facts.title;
    el('worldKind').textContent = facts.kind;
    el('worldSwatch').style.background = bodyColor(detail.bodies[index]!);
    // Rows are built afresh only when what they say has changed.
    const key = JSON.stringify(facts.rows);
    if (key !== built) {
      built = key;
      el('worldRows').replaceChildren(...facts.rows.flatMap(([name, text]) => {
        const [dt, dd] = [document.createElement('dt'), document.createElement('dd')];
        dt.textContent = name;
        dd.textContent = text;
        return [dt, dd];
      }));
    }
    const verdict = el('worldVerdict');
    if (verdict.textContent !== facts.verdict) verdict.textContent = facts.verdict;
    verdict.classList.toggle('good', facts.good);
    button('worldScan', facts.scan);
    button('worldColonise', facts.colonise);
    const why = facts.scan?.why || facts.colonise?.why || '';
    el('worldWhy').textContent = why;
    el('worldWhy').hidden = why === '';
    const bar = el('worldProgress');
    bar.hidden = facts.progress === null;
    bar.querySelector('i')!.style.width = `${Math.round((facts.progress ?? 0) * 100)}%`;
  };

  const close = () => {
    if (!shown) return;
    shown = null;
    card.close();
  };
  el('worldClose').addEventListener('click', close);
  el('worldScan').addEventListener('click', () => shown && handlers.onScan(shown.system.id, shown.index));
  el('worldColonise').addEventListener('click', () => shown && handlers.onColonise(shown.system.id, shown.index));
  store.subscribe(update);
  // Countdowns, credits and scans move on without a message to say so.
  setInterval(update, 200);

  return {
    open(system, detail, index) {
      shown = { system, detail, index };
      update();
      if (card.open) return;
      const before = document.activeElement;
      card.show();
      // Opening it takes the keyboard, which goes on flying ships, or working down the list of worlds.
      if (before instanceof HTMLElement && before !== document.body) before.focus();
      else (document.activeElement as HTMLElement | null)?.blur();
    },
    close,
    get showing() {
      return shown !== null;
    },
  };
}
