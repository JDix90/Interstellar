import { type RelicPower,  isPart, onPort, BODY_LABEL, ORBIT, hasPort, mostLevels, SCAN_MS, canSettle, hasSettlers, isRich, unscanned, populationOf, surveyOf, type StarSystem, type SystemDetail, type WorkKind } from '@galaxy/shared';
import { scanStep, yardText, roomText, stockText, workRows, type Offer, type WorkRow } from './building.ts';
import { RELIC_COLOR } from './glyphs.ts';
import { dimmed } from './omens.ts';
import { relicFacts, storyItem, storyRows, wakeRow, type StoryRow, type WakeRow } from './relics.ts';
import type { GameStore } from './store.ts';
import { bodyColor } from './systemView.ts';

// The card that opens when a world is clicked: what can be seen of it, what a
// Cutter's scan has found, what is built on it and what could be.
// It does not stop the game: ships go on flying behind it.

const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

/** What else has a card, by numbers that no world has, as ORBIT is: the shipyard, and the relic that rests here. */
export const YARD = -2;
export const RELIC = -3;

export interface WorldFacts {
  title: string;
  kind: string;
  /** What is told of a relic, and what waking it would do. */
  story?: StoryRow[];
  wake?: WakeRow | null;
  /** Whether ships can be ordered here: on the card itself, or by way of a button. */
  slip?: 'here' | 'button';
  rows: [string, string][];
  /** What the scan came to, or what one would tell. */
  verdict: string;
  good: boolean;
  scan: Offer | null;
  /** The way to have all the others scanned too, where there are any. */
  scanAll?: Offer;
  /** How far along a scan is, from 0 to 1, or null if none is under way. */
  progress: number | null;
  /** What is built there, and what could be. */
  works: WorkRow[];
  /** How much there is room and hands for. */
  room: string;
  /** What there is in store, for where the bar along the top has no room to say. */
  stock: string;
}

/** Everything the card says about a world, or the asteroid belt, as things stand. `port` is for whoever pressed the spaceport over it, not the world. */
export function worldFacts(store: GameStore, seed: number, system: StarSystem, detail: SystemDetail, index: number, port = false): WorldFacts {
  const body = detail.bodies[index];
  // What is added to a shipyard is on the card of the shipyard.
  const works = index < ORBIT ? [] : workRows(store, seed, system, index).filter(({ kind }) => !isPart(kind));
  // A shipyard is fixed to the spaceport over the main world, so that is where people look for the way to build one: first of all, if it is the spaceport they pressed.
  if (body?.main) works[port ? 'unshift' : 'push'](...workRows(store, seed, system, ORBIT).filter(({ kind, level }) => kind === 'shipyard' && !level));
  const room = index < ORBIT ? '' : roomText(store, seed, system, index);
  const stock = room ? stockText(store) : '';
  const holder = store.holdings.get(system.id);
  const mine = store.you !== null && holder === store.you;
  const capital = holder !== undefined && store.players.get(holder)?.capital === system.id;
  if (index === RELIC) {
    const relic = store.relicAt(system.id);
    if (!relic) return { title: 'Gone', kind: 'Relic', rows: [], verdict: 'The relic that rested here has been carried off.', good: false, scan: null, progress: null, works: [], room: '', stock: '' };
    const { title, effect, whose, mine: wielded } = relicFacts(store, relic);
    const here = store.myShips.some((ship) => store.isAt(ship, system.id));
    return { title, kind: 'Relic', story: storyRows(store, seed, relic, here), wake: wakeRow(store, relic), rows: [], verdict: effect, good: wielded, scan: null, progress: null, works: [], room: whose, stock: '' };
  }
  if (index === YARD) {
    const pilot = store.players.get(holder ?? '')?.name ?? 'Another pilot';
    const row = workRows(store, seed, system, ORBIT).filter(({ kind }) => onPort(kind));
    const verdict = capital ? (mine ? 'It is part of your capital, and is lost only if the capital is.' : `Part of ${pilot}'s capital. It falls only with the capital.`) : '';
    return { title: 'Shipyard', kind: 'Fixed to the spaceport', rows: [], verdict, good: false, scan: null, progress: null, works: row, room: yardText(store, seed, system), stock: '', ...(store.buildsShipsAt(system.id) && { slip: 'here' as const }) };
  }
  if (index === ORBIT) {
    const port = hasPort(detail, store.worksAt(system.id));
    const verdict = works.length === 0 && !mine ? 'Nothing has been built here.' : mine && !capital && !port ? 'With a city on the main world you can build a shipyard here, and then ships.' : mine ? 'Each station does one thing. Enemies can put one out of action, but never for good.' : '';
    return { title: 'Orbit', kind: 'Stations', rows: [], verdict, good: false, scan: null, progress: null, works, room, stock, ...(store.buildsShipsAt(system.id) && holder !== undefined && { slip: 'button' as const }) };
  }
  if (!body) {
    return { title: 'Asteroid belt', kind: 'Rocks', rows: [], verdict: 'Its rocks wear down ships that fly through it, all but Bulwarks. Ore can be mined here.', good: false, scan: null, progress: null, works, room, stock };
  }
  const rows: [string, string][] = [
    ['Orbit', `${body.orbit} AU from ${detail.stars.length === 1 ? 'its sun' : 'its suns'}`],
    ['Size', `${body.radius} times a typical rocky world`],
    ['Moons', body.moons === 0 ? 'None' : String(body.moons)],
  ];
  if (body.rings) rows.push(['Rings', 'Yes']);
  if (body.main) {
    rows.push(['People', system.facts?.population ?? populationOf(system).name]);
    if (system.facts?.economy) rows.push(['Economy', system.facts.economy]);
    if (system.facts?.climate) rows.push(['Climate', system.facts.climate]);
    if (system.facts?.terrain) rows.push(['Terrain', system.facts.terrain]);
  }

  const scans = store.scans.get(system.id);
  const known = scans?.bodies.includes(index) ?? false;
  const under = scans?.scanning?.body === index ? scans.scanning : null;
  const cutter = store.myShips.some((ship) => !ship.journey && ship.at === system.id && ship.fit === 'cutter');
  const city = store.worksAt(system.id).some((work) => work.body === index && work.kind === 'city');
  const facts: WorldFacts = { title: body.name, kind: BODY_LABEL[body.kind], rows, verdict: '', good: false, scan: null, progress: null, works, room, stock, ...(body.main && holder !== undefined && store.buildsShipsAt(system.id) && { slip: 'button' as const }) };

  const risen = store.risenAt(system.id)?.find((world) => world.body === index);
  if (risen) {
    facts.verdict = 'It has risen, and sends out ships. Fire on it until it sues for peace. That wrecks some of what is built there.';
    return facts;
  }
  const dark = body.main && dimmed(store, system.id) !== null;
  if (!known || dark) {
    facts.verdict = dark ? 'Every lamp down there is out.' : body.main || city ? '' : mine ? 'Nothing new can be built here until a Cutter has scanned it.' : 'A Cutter can scan it, to find out what it is like and what could be built there.';
    if (under && under.doneAt === null) facts.scan = { label: 'Cutter on its way', enabled: false, why: '' };
    else if (under && under.doneAt !== null) {
      const left = Math.max(0, under.doneAt - store.now());
      facts.progress = Math.min(1, 1 - left / SCAN_MS);
      facts.scan = { label: left > 0 ? `Scanning, ${Math.ceil(left / 1000)} s` : 'Scanning', enabled: false, why: '' };
    } else facts.scan = { label: 'Scan', enabled: cutter && store.link === 'online', why: cutter ? '' : 'You need a Cutter in this system.' };
    const all = scanStep(store, seed, system);
    if (all && !body.main && unscanned(detail, scans?.bodies).length > 1) facts.scanAll = { ...all, why: '' };
    if (!known) return facts;
  }

  const survey = surveyOf(seed, system, index);
  rows.push(['Ground', survey.ground], ['Air', survey.air], ['Gravity', `${survey.gravity.toFixed(2)} g`]);
  // The main world's climate is told already.
  if (!body.main) rows.push(['Temperature', `${survey.temperature} °C`]);
  rows.push(['Day', `${survey.day} hours`]);
  if (body.main || city) return facts;
  const rich = isRich(seed, system, index);
  facts.good = canSettle(seed, system, index) || rich;
  if (!canSettle(seed, system, index)) facts.verdict = `${survey.terrestrial ? 'Terrestrial, but it cannot be settled' : 'Not terrestrial, and it cannot be settled'}: ${survey.hostile}.`;
  else if (!hasSettlers(system, store.worksAt(system.id))) facts.verdict = 'Terrestrial, and people could live there. Too few live in this system to send any: that takes millions, or a city of level 2.';
  else facts.verdict = 'Terrestrial, and people could live there: whoever holds this system can build a city on it.';
  if (rich) facts.verdict = `It is rich: whatever is made here is doubled. ${facts.verdict}`;
  return facts;
}

export interface WorldCard {
  /** Which card is open, or null. */
  readonly at: number | null;
  /** `port` is for whoever pressed the spaceport over the world. */
  open(system: StarSystem, detail: SystemDetail, index: number, port?: boolean): void;
  close(): void;
  readonly showing: boolean;
}

export function setupWorldCard(store: GameStore, seed: number, handlers: { /** Send ships to read a part of the relic here. */ onStudy(system: StarSystem, part: number): void; onWake(relic: RelicPower, at?: string): void; onScan(system: string, body: number): void; onScanAll(system: string): void; onRaise(system: string, body: number, kind: WorkKind): void; onRig(system: string, body: number, kind: WorkKind): void; onRaze(system: string, body: number, kind: WorkKind): void; /** Asks for the shipyard's card. */ onYard(): void }): WorldCard {
  const card = el<HTMLDialogElement>('world');
  let shown: { system: StarSystem; detail: SystemDetail; index: number; port: boolean } | null = null;
  let built = '';

  const button = (id: string, offer: Offer | null) => {
    const target = el<HTMLButtonElement>(id);
    target.hidden = offer === null;
    if (!offer) return;
    if (target.textContent !== offer.label) target.textContent = offer.label;
    target.disabled = !offer.enabled;
  };

  /** What is asked about once more before it is cleared away, and until when. */
  let sure: { kind: WorkKind; until: number } | null = null;
  let listed = '';
  const say = (target: Element, text: string) => {
    if (target.textContent !== text) target.textContent = text;
    (target as HTMLElement).hidden = text === '';
  };
  const showWorks = (rows: readonly WorkRow[], room: string) => {
    const list = el('worldWorks');
    say(el('worldRoom'), room);
    const key = `${shown!.system.id}|${shown!.index}|${rows.map((row) => row.kind).join()}`;
    if (key !== listed) {
      listed = key;
      sure = null;
      list.replaceChildren(...rows.map(({ kind, body }) => {
        const item = document.createElement('li');
        const [head, pips, raze, text, effect, note, act, why] = [document.createElement('b'), document.createElement('span'), document.createElement('button'), document.createElement('p'), document.createElement('p'), document.createElement('small'), document.createElement('button'), document.createElement('small')];
        pips.className = 'pips';
        raze.type = act.type = 'button';
        raze.className = 'raze';
        act.className = 'primary';
        why.className = 'why';
        raze.addEventListener('click', () => {
          if (!shown) return;
          if (sure?.kind === kind && sure.until > Date.now()) {
            handlers.onRaze(shown.system.id, body, kind);
            sure = null;
          } else sure = { kind, until: Date.now() + 4000 };
          update();
        });
        act.addEventListener('click', () => shown && (act.dataset.deed === 'rig' ? handlers.onRig : handlers.onRaise)(shown.system.id, body, kind));
        effect.className = 'effect';
        item.append(head, pips, raze, text, effect, note, act, why);
        return item;
      }));
    }
    rows.forEach((row, i) => {
      const item = list.children[i]!;
      const [head, pips, raze, text, effect, note, act, why] = [...item.children] as HTMLElement[];
      const { kind, name, level, tone, offer, mine } = row;
      const look = level === null ? 'empty' : tone;
      if (item.className !== look) item.className = look;
      say(head!, name);
      say(pips!, level === null ? '' : `${'●'.repeat(level)}${'○'.repeat(mostLevels(kind) - level)}`);
      pips!.setAttribute('aria-label', `Level ${level ?? 0} of ${mostLevels(kind)}`);
      const asked = sure?.kind === kind && sure.until > Date.now();
      say(raze!, !mine ? '' : asked ? 'Demolish it for good?' : 'Demolish');
      raze!.classList.toggle('sure', asked);
      say(text!, row.text);
      say(effect!, row.effect);
      effect!.hidden = row.effect === '';
      effect!.classList.toggle('drains', row.drains);
      say(note!, row.note);
      act!.dataset.deed = row.deed;
      say(act!, offer?.label ?? '');
      act!.setAttribute('aria-label', offer ? `${offer.label} ${name.toLowerCase()}` : '');
      (act as HTMLButtonElement).disabled = !offer?.enabled;
      say(why!, offer?.why ?? '');
    });
  };

  let told = '';
  const showStory = (rows: readonly StoryRow[]) => {
    const list = el('worldStory');
    const key = JSON.stringify(rows);
    if (key === told) return;
    told = key;
    list.hidden = rows.length === 0;
    list.replaceChildren(...rows.map((row) => storyItem(row, 0, rows, (part) => shown && handlers.onStudy(shown.system, part))));
  };
  const showWake = (row: WakeRow | null) => {
    el('worldWake').hidden = row === null;
    if (!row) return;
    say(el('wakeText'), row.text);
    const [act, among] = [el<HTMLButtonElement>('wakeAct'), el<HTMLSelectElement>('wakeAt')];
    say(act, row.label);
    act.disabled = !row.enabled;
    among.hidden = !row.among || !row.enabled;
    const key = JSON.stringify(row.among);
    if (among.dataset.key === key || document.activeElement === among) return;
    among.dataset.key = key;
    const chosen = among.value;
    among.replaceChildren(...(row.among ?? []).map(({ id, name }) => new Option(name, id)));
    if (row.among?.some(({ id }) => id === chosen)) among.value = chosen;
  };
  el('wakeAct').addEventListener('click', () => {
    const relic = shown && store.relicAt(shown.system.id);
    if (relic) handlers.onWake(relic.id, relic.id === 'anchor' ? el<HTMLSelectElement>('wakeAt').value : undefined);
  });

  const update = () => {
    if (!shown) return;
    const { system, detail, index, port } = shown;
    const facts = worldFacts(store, seed, system, detail, index, port);
    el('worldName').textContent = facts.title;
    el('worldKind').textContent = facts.kind;
    el('worldSwatch').style.background = detail.bodies[index] ? bodyColor(detail.bodies[index]!) : index === ORBIT || index === YARD ? '#7ff0dc' : index === RELIC ? RELIC_COLOR : '#9a8a74';
    showStory(facts.story ?? []);
    showWake(facts.wake ?? null);
    el('worldYard').hidden = facts.slip !== 'button';
    slip(facts.slip === 'here');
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
    verdict.hidden = facts.verdict === '';
    verdict.classList.toggle('good', facts.good);
    showWorks(facts.works, facts.room);
    say(el('worldStock'), facts.stock);
    button('worldScan', facts.scan);
    button('worldScanAll', facts.scanAll ?? null);
    const why = facts.scan?.why ?? '';
    el('worldWhy').textContent = why;
    el('worldWhy').hidden = why === '';
    const bar = el('worldProgress');
    bar.hidden = facts.progress === null;
    bar.querySelector('i')!.style.width = `${Math.round((facts.progress ?? 0) * 100)}%`;
  };

  // Ships are ordered with the same controls as on the map, which move over here while they are wanted.
  const yard = el('pYard');
  const home = document.createComment('shipyard');
  const slip = (here: boolean) => {
    const place = el('worldSlip');
    place.hidden = !here;
    if (here === (yard.parentElement === place)) return;
    if (here) {
      yard.replaceWith(home);
      place.append(yard);
    } else home.replaceWith(yard);
  };

  const close = () => {
    if (!shown) return;
    shown = null;
    slip(false);
    card.close();
  };
  el('worldClose').addEventListener('click', close);
  el('worldYard').addEventListener('click', () => handlers.onYard());
  el('worldScan').addEventListener('click', () => shown && handlers.onScan(shown.system.id, shown.index));
  el('worldScanAll').addEventListener('click', () => shown && handlers.onScanAll(shown.system.id));
  store.subscribe(update);
  // Countdowns, credits and scans move on without a message to say so.
  setInterval(update, 200);

  return {
    open(system, detail, index, port = false) {
      shown = { system, detail, index, port };
      update();
      if (port) card.scrollTop = 0;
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
    get at() {
      return shown?.index ?? null;
    },
  };
}
