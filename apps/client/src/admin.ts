import { BOT_INFO, BOT_KINDS, CHARACTERS, ADMIN_PATH, ANNOUNCE_MAX, RESTART_WORD, TIDE_STRENGTHS, type AdminPilot, type AdminReport, type AdminRequest } from '@galaxy/shared';
import { formatCountdown } from './format.ts';

// The dashboard for whoever looks after a galaxy. It knows who is asking by
// the key to their pilot that the game keeps in this browser, so being signed
// in to the game as an admin is all it takes. Names come from players: they
// are only ever written as text.

const REFRESH_MS = 5000;
const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const token = (): string | null => {
  try {
    return localStorage.getItem('atlas.token');
  } catch {
    return null;
  }
};

let report: AdminReport | null = null;
/** The pilot whose card is open. */
let open: string | null = null;
let sort: { by: keyof typeof COLUMNS; down: boolean } = { by: 'seen', down: true };

type Asked = { status: number; body: AdminReport & { message?: string; name?: string; recovery?: string } };
async function ask(request?: AdminRequest): Promise<Asked | null> {
  try {
    const response = await fetch(ADMIN_PATH, { method: request ? 'POST' : 'GET', headers: { authorization: `Bearer ${token() ?? ''}` }, body: request && JSON.stringify(request), cache: 'no-store' });
    return { status: response.status, body: (await response.json()) as Asked['body'] };
  } catch {
    // No server, or something else answering in its place.
    return null;
  }
}

/** How long something lasted, in its largest whole unit or two. */
function span(ms: number): string {
  const minutes = Math.max(0, Math.floor(ms / 60_000));
  if (minutes < 60) return `${minutes} min`;
  if (minutes < 48 * 60) return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
  return `${Math.floor(minutes / 1440)} days`;
}
const ago = (at: number): string => (report!.now - at < 60_000 ? 'just now' : `${span(report!.now - at)} ago`);
const some = (n: number, what: string): string => `${n} ${what}${n === 1 ? '' : 's'}`;

const COLUMNS = {
  name: { title: 'Pilot', of: (pilot: AdminPilot) => pilot.name.toLowerCase(), text: (pilot: AdminPilot) => pilot.name },
  login: { title: 'Signs in as', of: (pilot: AdminPilot) => pilot.login?.toLowerCase() ?? '', text: (pilot: AdminPilot) => pilot.login ?? 'not saved', lesser: true },
  seen: { title: 'Last here', of: (pilot: AdminPilot) => (pilot.online ? Infinity : pilot.seenAt), text: (pilot: AdminPilot) => (pilot.online ? 'now' : ago(pilot.seenAt)) },
  systems: { title: 'Systems', of: (pilot: AdminPilot) => pilot.systems, text: (pilot: AdminPilot) => String(pilot.systems), number: true },
  ships: { title: 'Ships', of: (pilot: AdminPilot) => pilot.ships, text: (pilot: AdminPilot) => String(pilot.ships), number: true },
  credits: { title: 'Credits', of: (pilot: AdminPilot) => pilot.credits, text: (pilot: AdminPilot) => String(pilot.credits), number: true, lesser: true },
  renown: { title: 'Renown', of: (pilot: AdminPilot) => pilot.renown, text: (pilot: AdminPilot) => String(pilot.renown), number: true, lesser: true },
} satisfies Record<string, { title: string; of: (pilot: AdminPilot) => string | number; text: (pilot: AdminPilot) => string; number?: boolean; lesser?: boolean }>;
type Column = { title: string; of: (pilot: AdminPilot) => string | number; text: (pilot: AdminPilot) => string; number?: boolean; lesser?: boolean };
const columns = Object.entries(COLUMNS) as [keyof typeof COLUMNS, Column][];
const dress = (cell: HTMLElement, { number, lesser }: Column) => {
  cell.classList.toggle('number', number === true);
  cell.classList.toggle('lesser', lesser === true);
};

function shut(title: string, text: string): void {
  el('board').hidden = true;
  el('shut').hidden = false;
  el('shutTitle').textContent = title;
  el('shutText').textContent = text;
}

/** The rows are kept from one look to the next, so that a click never lands on one that has just been replaced. */
const rows = new Map<string, HTMLTableRowElement>();

function renderPilots(): void {
  const { pilots } = report!;
  const wanted = el<HTMLInputElement>('find').value.trim().toLowerCase();
  const { of } = COLUMNS[sort.by] as Column;
  const shown = pilots
    .filter(({ name, login }) => wanted === '' || name.toLowerCase().includes(wanted) || login?.toLowerCase().includes(wanted))
    .sort((a, b) => {
      const [x, y] = [of(a), of(b)];
      return (x < y ? -1 : x > y ? 1 : 0) * (sort.down ? -1 : 1) || a.name.localeCompare(b.name);
    });
  for (const [i, [by]] of columns.entries()) {
    const head = el('heads').children[i]!;
    if (by === sort.by) head.setAttribute('aria-sort', sort.down ? 'descending' : 'ascending');
    else head.removeAttribute('aria-sort');
  }
  for (const [id, row] of rows) if (!shown.some((pilot) => pilot.id === id)) (row.remove(), rows.delete(id));
  shown.forEach((pilot, i) => {
    let row = rows.get(pilot.id);
    if (!row) {
      row = document.createElement('tr');
      for (const [by, column] of columns) {
        const cell = row.insertCell();
        dress(cell, column);
        if (by !== 'name') continue;
        const tag = document.createElement('span');
        tag.className = 'tag';
        const button = document.createElement('button');
        button.type = 'button';
        cell.append(button, tag);
      }
      row.addEventListener('click', () => show(pilot.id));
      rows.set(pilot.id, row);
    }
    columns.forEach(([by, column], n) => {
      const cell = row.cells[n]!;
      const at = by === 'name' ? cell.querySelector('button')! : cell;
      const text = column.text(pilot);
      if (at.textContent !== text) at.textContent = text;
      if (by === 'name') {
        const tag = cell.querySelector<HTMLElement>('.tag')!;
        tag.hidden = !pilot.admin && pilot.bot === null;
        tag.textContent = pilot.bot === null ? 'admin' : 'computer';
      }
      if (by === 'seen') cell.classList.toggle('here', pilot.online);
    });
    const body = el('rows');
    if (body.children[i] !== row) body.insertBefore(row, body.children[i] ?? null);
  });
  el('none').hidden = shown.length > 0;
  el('none').textContent = pilots.length === 0 ? 'Nobody plays here yet.' : 'No pilot is called that.';
}

function renderCard(): void {
  if (open === null) return;
  const pilot = report!.pilots.find(({ id }) => id === open);
  if (!pilot) {
    // Gone since it was opened.
    open = null;
    return el<HTMLDialogElement>('pilot').close();
  }
  el('pName').textContent = pilot.name;
  const facts: [string, string][] = [
    pilot.bot ? ['Played by', `The computer. ${BOT_INFO[pilot.bot].name}: ${BOT_INFO[pilot.bot].text}${pilot.character ? ` ${CHARACTERS[pilot.character].text}` : ''}`] : ['Signs in as', pilot.login ?? 'Not saved: only their browser can open them'],
    ['Last here', pilot.online ? 'Playing now' : ago(pilot.seenAt)],
    ['Started', ago(pilot.createdAt)],
    ...(pilot.bot ? [] : [['Opens on', some(pilot.devices, 'browser')] as [string, string]]),
    ['Capital', pilot.capital ?? 'None'],
    ['Has', `${some(pilot.systems, 'system')}, ${some(pilot.ships, 'ship')}, ${some(pilot.credits, 'credit')}, ${pilot.renown} Renown`],
  ];
  if (!pilot.acted) facts.push(['Orders', 'Never gave one']);
  el('pFacts').replaceChildren(...facts.flatMap(([name, what]) => {
    const [dt, dd] = [document.createElement('dt'), document.createElement('dd')];
    dt.textContent = name;
    dd.textContent = what;
    return [dt, dd];
  }));
  const saved = pilot.login !== null;
  el('pReset').hidden = el('pSignOut').hidden = el('pAdmin').hidden = !saved;
  el('pAdmin').textContent = pilot.admin ? 'Take admin away' : 'Make admin';
  el('pRemove').hidden = pilot.admin;
  el('pSureLabel').textContent = `This frees their systems and destroys their ships, and cannot be undone. Type ${pilot.name} to go ahead.`;
}

type Game = NonNullable<AdminReport['game']>;
/** The choices there are for each setting, and what asks for them. */
const PICKS: Record<'gTide' | 'gStrength' | 'gSeasons', { name: string; chosen: (game: Game) => boolean; ask: (game: Game) => AdminRequest }[]> = {
  gTide: ([['off', 'Off'], ['play', 'By play'], ['clock', 'By the clock'], ['fast', 'Fast']] as const).map(([tide, name]) => ({ name, chosen: (game) => game.tide === tide, ask: ({ strength }) => ({ action: 'tide', tide, strength }) })),
  gStrength: TIDE_STRENGTHS.map(({ is, name }) => ({ name, chosen: (game) => game.strength === is, ask: ({ tide }) => ({ action: 'tide', tide, strength: is }) })),
  gSeasons: [false, true].map((on) => ({ name: on ? 'On' : 'Off', chosen: (game) => game.seasons === on, ask: () => ({ action: 'seasons', on }) })),
};
const picks = Object.keys(PICKS) as (keyof typeof PICKS)[];

function renderGame(): void {
  const { game } = report!;
  el('game').hidden = game === null;
  if (!game) return;
  el('game').classList.toggle('paused', game.paused);
  el('pause').textContent = game.paused ? 'Let it go on' : 'Pause the game';
  for (const id of picks) PICKS[id].forEach(({ chosen }, i) => el(id).children[i]!.setAttribute('aria-pressed', String(chosen(game))));
  const { n, doing, ms } = game.tideNow;
  const left = `${formatCountdown(ms)}${game.tide === 'play' ? ' of play' : ''}`;
  el('gTideNow').textContent = game.paused ? 'The game is paused.' : { none: 'There are no Tides.', calm: ms > 0 ? `Calm, with ${left} to the next.` : 'Calm.', coming: `Tide ${n} strikes in ${left}.`, striking: `Tide ${n} is striking.` }[doing];
  el('gSeasonsBox').hidden = el('again').hidden = !game.reopens;
}

function show(id: string): void {
  open = id;
  for (const field of ['pSure', 'pNew']) el<HTMLInputElement>(field).value = '';
  el<HTMLInputElement>('pNew').placeholder = 'New name';
  el('pSaid').textContent = '';
  el('pCode').hidden = true;
  renderCard();
  el<HTMLDialogElement>('pilot').showModal();
}

function render(): void {
  const { now, pilots, galaxy, server, deeds, you } = report!;
  el('shut').hidden = true;
  el('board').hidden = false;
  const online = pilots.filter((pilot) => pilot.online && pilot.bot === null);
  const bots = pilots.filter((pilot) => pilot.bot !== null).length;
  const say = (id: string, text: string) => (el(id).textContent = text);
  say('tOnline', String(online.length));
  say('tOnlineMore', some(server.connections, 'connection'));
  say('tPilots', String(pilots.length - bots));
  say('tPilotsMore', `${bots > 0 ? `and ${bots} played by the computer. ` : ''}${pilots.filter(({ login }) => login !== null).length} saved, ${pilots.filter(({ seenAt, online, bot }) => bot === null && (online || now - seenAt < 86_400_000)).length} here in the last day`);
  say('tHeld', String(galaxy.held));
  say('tHeldMore', `of ${galaxy.systems}`);
  say('tServer', span(now - server.startedAt));
  say('tServerMore', `${server.memoryMb} MB, longest pause ${server.longestMs < 1000 ? `${Math.round(server.longestMs)} ms` : `${(server.longestMs / 1000).toFixed(1)} s`}`);
  el('tServerBox').classList.toggle('bad', server.longestMs >= 1000);
  el('tCopyBox').hidden = server.backups === null;
  if (server.backups) {
    const { last, count } = server.backups;
    say('tCopy', last === null ? 'none' : span(now - last));
    say('tCopyMore', `${some(count, 'copy').replace('copys', 'copies')} kept, one each hour`);
    // One is made every hour: two missed in a row is no accident.
    el('tCopyBox').classList.toggle('bad', now - (last ?? server.startedAt) > 2.1 * 3_600_000);
  }
  say('settings', `Pace ${galaxy.pace}. ${galaxy.season === null ? 'Seasons are off.' : `Season ${galaxy.season}.`} ${server.invited ? 'New pilots need an invitation.' : 'Anyone who can reach the game can start a pilot.'} ${server.keepDays === null ? 'Nobody is removed for being away.' : `Pilots leave after ${some(server.keepDays, 'day')} away.`}${you === null ? '' : ` You are signed in as ${you}.`}`);
  renderGame();
  renderPilots();
  renderCard();
  el('noDeeds').hidden = deeds.length > 0;
  el('deeds').replaceChildren(...deeds.map(({ at, by, what }) => {
    const item = document.createElement('li');
    const note = document.createElement('small');
    note.textContent = `${by}, ${ago(at)}`;
    item.append(what, note);
    return item;
  }));
}

let looking = false;
async function look(): Promise<void> {
  if (looking) return;
  looking = true;
  const answer = await ask();
  looking = false;
  const state = el('state');
  state.classList.toggle('bad', answer === null);
  if (answer?.status === 200) {
    report = answer.body;
    state.textContent = '';
    return render();
  }
  if (answer?.status === 401 || answer?.status === 429) {
    report = null;
    el<HTMLDialogElement>('pilot').close();
    return shut(answer.status === 429 ? 'Not just now' : 'This page is for the admin', answer.status === 429 ? answer.body.message! : 'Sign in to the game in this browser as an admin, then come back here. If this galaxy has no admin yet, the window its server runs in says how to become it.');
  }
  // What was last known is still worth seeing.
  if (report) state.textContent = 'The game server cannot be reached. This is how things last were.';
  else shut('The game server cannot be reached', 'Start it, or wait a moment. This page keeps trying.');
}

/** Asks for something to be done, with the button resting meanwhile, and says what came of it. */
async function act(button: HTMLButtonElement, request: AdminRequest, say: (text: string) => void, done: string | (() => string)): Promise<Asked | null> {
  button.disabled = true;
  const answer = await ask(request);
  button.disabled = false;
  const ok = answer?.status === 200;
  if (!ok || typeof done === 'string') say(ok ? done as string : answer?.body.message ?? 'The game server cannot be reached.');
  await look();
  if (ok && typeof done === 'function') say(done());
  return ok ? answer : null;
}

el('heads').append(...columns.map(([by, column]) => {
  const head = document.createElement('th');
  const button = document.createElement('button');
  head.scope = 'col';
  dress(head, column);
  button.type = 'button';
  button.textContent = column.title;
  button.addEventListener('click', () => {
    sort = { by, down: sort.by === by ? !sort.down : by !== 'name' && by !== 'login' };
    renderPilots();
  });
  head.append(button);
  return head;
}));
el('find').addEventListener('input', renderPilots);

const submit = (id: string) => el(id).querySelector<HTMLButtonElement>('button[type=submit]')!;
/** Says something at the top for a moment, or beside a pilot. */
const above = (text: string) => {
  el('state').textContent = text;
  // The next look clears it, but not before it could be read.
  looking = true;
  setTimeout(() => (looking = false), 3000);
};
const beside = (text: string) => (el('pSaid').textContent = text);

el<HTMLInputElement>('tellText').maxLength = ANNOUNCE_MAX;
el('tell').addEventListener('submit', async (event) => {
  event.preventDefault();
  const text = el<HTMLInputElement>('tellText');
  let said = '';
  if (await act(submit('tell'), { action: 'announce', text: text.value }, (what) => (said = what), 'Sent to everyone.')) text.value = '';
  above(said);
});
el('backup').addEventListener('click', async () => {
  let said = '';
  await act(el('backup'), { action: 'backup' }, (what) => (said = what), 'Backed up.');
  above(said);
});
const inGame = (text: string) => (el('gSaid').textContent = text);
for (const id of picks) {
  el(id).append(...PICKS[id].map(({ name, ask: request }) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = name;
    button.addEventListener('click', () => report?.game && void act(button, request(report.game), inGame, id === 'gSeasons' ? 'Done. The game starts again by itself in a moment.' : 'Done.'));
    return button;
  }));
}
el('pause').addEventListener('click', () => {
  const on = !report!.game!.paused;
  void act(el('pause'), { action: 'pause', on }, inGame, on ? 'Everything stands still, for everyone.' : 'The game goes on.');
});
el('surge').addEventListener('click', () => void act(el('surge'), { action: 'surge' }, inGame, 'A Tide is on its way.'));
el('againLabel').textContent = `Starts the galaxy from the beginning, for everyone. Pilots keep their sign-in, name and paint, and a copy of the galaxy as it is now is kept. Type ${RESTART_WORD} to go ahead.`;
el('again').addEventListener('submit', (event) => {
  event.preventDefault();
  const sure = el<HTMLInputElement>('againSure');
  if (sure.value.trim().toLowerCase() !== RESTART_WORD) return void inGame(`Type ${RESTART_WORD} to start the galaxy again.`);
  sure.value = '';
  void act(submit('again'), { action: 'restart' }, inGame, 'The galaxy starts again in a moment.');
});
el('bots').append(...BOT_KINDS.map((kind) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = BOT_INFO[kind].name;
  button.title = BOT_INFO[kind].text;
  button.addEventListener('click', () => void act(button, { action: 'bot', kind }, (text) => (el('botSaid').textContent = text), () => {
    const added = report!.pilots.filter(({ bot }) => bot === kind).reduce((a, b) => (b.createdAt >= a.createdAt ? b : a));
    return `Added ${added.name}. ${added.character ? CHARACTERS[added.character].text : BOT_INFO[kind].text} They play while anyone else does. To remove one, press their name below.`;
  }));
  return button;
}));
el('pRename').addEventListener('submit', async (event) => {
  event.preventDefault();
  const name = el<HTMLInputElement>('pNew');
  if (await act(submit('pRename'), { action: 'rename', id: open!, name: name.value }, beside, 'Renamed.')) name.value = '';
});
el('pReset').addEventListener('click', async () => {
  const answer = await act(el('pReset'), { action: 'reset', id: open! }, beside, 'Give them this, and nobody else. The one they had no longer works.');
  if (!answer) return;
  el('pCode').textContent = `Sign-in name: ${answer.body.name}. Recovery code: ${answer.body.recovery}`;
  el('pCode').hidden = false;
});
el('pSignOut').addEventListener('click', () => void act(el('pSignOut'), { action: 'signout', id: open! }, beside, 'Signed out everywhere.'));
el('pAdmin').addEventListener('click', () => {
  const pilot = report!.pilots.find(({ id }) => id === open)!;
  void act(el('pAdmin'), { action: 'admin', id: pilot.id, on: !pilot.admin }, beside, pilot.admin ? 'They are no longer an admin.' : 'They are an admin now.');
});
el('pRemove').addEventListener('submit', (event) => {
  event.preventDefault();
  const pilot = report!.pilots.find(({ id }) => id === open)!;
  if (el<HTMLInputElement>('pSure').value.trim() !== pilot.name) return void beside(`Type ${pilot.name} exactly to remove them.`);
  void act(submit('pRemove'), { action: 'remove', id: pilot.id }, beside, 'Removed.');
});
el('pClose').addEventListener('click', () => el<HTMLDialogElement>('pilot').close());
el('pilot').addEventListener('close', () => (open = null));

void look();
setInterval(() => !document.hidden && void look(), REFRESH_MS);
document.addEventListener('visibilitychange', () => !document.hidden && void look());
