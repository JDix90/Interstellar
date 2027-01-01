import { type RelicPower, type Ending, type GreatKind, type GovernorAct, type Role, PROTOCOL_VERSION, type ClientMessage, type ErrorCode, type Fit, type Formation, type Livery, type Order, type ServerMessage, type WorkKind, type PatrolAct } from '@galaxy/shared';
import type { GameStore, Shut } from './store.ts';

export type OrderKind = Order['kind'];

const RETRY_MIN_MS = 1000;
const RETRY_MAX_MS = 15_000;
const RELOADED_KEY = 'atlas.reloaded';
const MAP_KEY = 'atlas.map';
const INVITE_KEY = 'atlas.invite';
/** Refusals that trying again will not change, unless the player does something. */
const BARRED: Partial<Record<ErrorCode, Shut>> = { 'invite-needed': 'invite', 'too-many': 'busy', removed: 'removed', 'no-pilot': 'lost', 'signed-out': 'signed-out' };
/** What the server says when a name or password will not do. */
const REFUSED = new Set<ErrorCode>(['wrong-login', 'name-taken', 'bad-password', 'bad-name', 'too-many', 'too-fast']);
/** Keys to earlier pilots that are kept, the latest first. */
const EARLIER_KEPT = 6;
const ASK_MS = 20_000;

/** What came of asking the server something about a name and password. */
export type Answer = { ok: true; recovery: string | null } | { ok: false; message: string };
const NO_ANSWER: Answer = { ok: false, message: 'The game server cannot be reached. Try again in a moment.' };

export interface GameLink {
  /** Starts a new pilot in this browser, with an invitation code if there is one. */
  start(): void;
  enter(invite: string): void;
  /** Goes back to the pilot this browser has, or had last. */
  resume(): void;
  /** Whether this browser has had a pilot before. */
  earlier(): boolean;
  /** Stops playing to sign in to another pilot. What becomes of the one there is, in words, if there is one. */
  leave(): void;
  leaves(): string | null;
  /** Get this browser a key to a saved pilot. The page is to be loaded afresh for it. */
  signIn(name: string, password: string): Promise<Answer>;
  recover(name: string, code: string, password: string): Promise<Answer>;
  /** Saves this pilot under a name and password, or changes the password. */
  secure(name: string, password: string): Promise<Answer>;
  password(old: string, password: string): Promise<Answer>;
  signOut(): void;
  /** Becomes this galaxy's first admin, with the code its server shows. */
  claim(code: string): Promise<Answer>;
  move(ships: string[], to: string): void;
  build(at: string, fit: Fit): void;
  /** Cancels a ship that is being built or waiting its turn. */
  cancel(build: string): void;
  /** Changes the fit of a docked ship. */
  refit(ship: string, fit: Fit): void;
  fortify(at: string): void;
  capital(at: string): void;
  ally(playerId: string): void;
  /** `at` is where a break of an alliance starts; it is not needed to withdraw or decline an offer. */
  unally(playerId: string, at?: string): void;
  /** `to` is where a patrol runs to, or the system whose freighter to escort. */
  order(ship: string, order: OrderKind, to?: string): void;
  /** Sends docked ships to meet a rival's freighter on its way and rob it. */
  rob(ships: string[], freighter: string): void;
  /** Takes over a raider den, or turns down the offer of one and starts again. */
  den(at: string): void;
  /** Pays the raiders of a den to leave this player alone, and sends ones who have been at somebody. */
  payOff(at: string): void;
  /** Answers a letter: 0 agrees, 1 does not. */
  writeBack(letter: number, choice: 0 | 1): void;
  /** All of this player's letters have been looked at. */
  readLetters(): void;
  hire(at: string, on: string): void;
  restart(): void;
  /** Chooses the system a pirate means to settle at, or none. */
  settle(at: string | null): void;
  /** Sends a pirate's raiders after a freighter. */
  raid(freighter: string): void;
  /** Moves this player's watch so that one begins at server time `at`. */
  watch(at: number): void;
  /** Says that this player has looked at what happened while they were away. */
  read(): void;
  /** Says that the player is doing something: the Tide keeps time by play. */
  here(): void;
  /** Has a docked ship take aboard the relic where it is, or set down the one it carries. */
  relic(ship: string, action: 'load' | 'unload'): void;
  /** Gives credits to the people of a free system where this player has a ship, or attacks them. */
  gift(at: string): void;
  attack(at: string): void;
  /** Gives a system up for good. */
  abandon(at: string): void;
  /** Answers the patrol that has stopped ships. */
  patrol(act: PatrolAct): void;
  /** Does one of the things there are to choose at a signal. */
  reply(signal: string, reply: string): void;
  /** Asks a people who are this player's allies to join them. */
  invite(at: string): void;
  /** Sends ships to a signal. */
  explore(ships: string[], signal: string): void;
  /** Leaves this player's ships at a system to fight its enemies there by themselves. */
  autofight(at: string): void;
  /** Asks how leaving them to it would go. The answer is in the store. */
  odds(at: string): void;
  /** Mends the batteries of a system this player holds. */
  repair(at: string): void;
  rename(name: string): void;
  /** Gives another pilot a copy of a fragment of the story, or lets everyone read it. */
  share(fragment: number, to: string): void;
  publish(fragment: number): void;
  /** Says what should be done with the Heart. */
  back(ending: Ending): void;
  /** Is ready for the next galaxy. */
  onward(): void;
  /** Calls the Tide to a system. */
  call(at: string): void;
  /** Asks to read about a season that is over. */
  past(season: number): void;
  /** Has a Cutter of this player's scan a world of the system it is at, or builds something on one, or clears it away. */
  scan(at: string, body: number): void;
  wake(relic: RelicPower, at?: string): void;
  survey(at: string): void;
  raise(at: string, body: number, kind: WorkKind, by?: string): void;
  /** Sends another Rigger to something being built. */
  rig(at: string, body: number, kind: WorkKind, by?: string): void;
  raze(at: string, body: number, kind: WorkKind): void;
  /** Begins a great work, has freighters take materials to one or stop, says where a gate leads or whom it is open to, and takes one down. */
  great(at: string, kind: GreatKind): void;
  aid(at: string, on: boolean): void;
  gate(at: string, change: { to?: string; open?: boolean }): void;
  dismantle(at: string): void;
  /** Has a system build by itself what a role calls for, or stop. */
  role(at: string, role: Role | null): void;
  appoint(at: string, name: string): void;
  post(governor: string, at: string): void;
  answer(governor: string, choice: 0 | 1): void;
  govern(governor: string, act: GovernorAct): void;
  /** Paints all this player's ships. */
  paint(livery: Livery): void;
  /** Starts watching the space round a system, or stops (null). Asked again by itself after a reconnection. */
  view(system: string | null): void;
  /** Sends the ships listed, at a system, to a point in the space round it, in formation. */
  steer(system: string, x: number, y: number, ships: string[], formation: Formation): void;
  /** Gathers the ships listed into a formation. */
  form(system: string, formation: Formation, ships: string[]): void;
  /** Flies the ships listed by hand in a direction, at most 1 long; 0, 0 lets go. Says nothing if there is no connection. */
  helm(system: string, x: number, y: number, ships: string[]): void;
  target(system: string, target: string, ships: string[]): void;
  special(system: string, ships: string[]): void;
}

// Storage can be blocked, for example in private windows; the game still
// works, it just asks who is playing at each visit.
function readToken(key: string): string | undefined {
  try {
    return localStorage.getItem(key) || undefined;
  } catch {
    return undefined;
  }
}

function writeToken(key: string, token: string | null): void {
  try {
    if (token === null) localStorage.removeItem(key);
    else localStorage.setItem(key, token);
  } catch {
    // See above.
  }
}

/** The keys to pilots this browser had before. */
function readEarlier(key: string): string[] {
  try {
    const kept: unknown = JSON.parse(readToken(`${key}.before`) ?? '[]');
    return Array.isArray(kept) ? kept.filter((token) => typeof token === 'string') : [];
  } catch {
    return [];
  }
}

/** Makes a token this browser's own. The one it had is kept, in case it is wanted again: it may be the only way to that pilot. */
function changeToken(key: string, token: string): void {
  const old = readToken(key);
  if (old === token) return;
  const earlier = [old, ...readEarlier(key)].filter((kept): kept is string => kept !== undefined && kept !== token);
  writeToken(`${key}.before`, earlier.length > 0 ? JSON.stringify([...new Set(earlier)].slice(0, EARLIER_KEPT)) : null);
  writeToken(key, token);
}

/** Takes the invitation out of a link such as /?invite=CODE and keeps it, so that it is not passed on with the address. */
function inviteFromLink(): string | undefined {
  const url = new URL(location.href);
  const invite = url.searchParams.get('invite')?.trim().slice(0, 80);
  if (!url.searchParams.has('invite')) return undefined;
  url.searchParams.delete('invite');
  history.replaceState(null, '', url);
  if (invite) writeToken(INVITE_KEY, invite);
  return invite || undefined;
}

/** Loads the page afresh when the server has moved on to a newer version of the game. Once only for each version, in case that does not help. */
function reloadOnce(): void {
  try {
    if (sessionStorage.getItem(RELOADED_KEY) === String(PROTOCOL_VERSION)) return;
    sessionStorage.setItem(RELOADED_KEY, String(PROTOCOL_VERSION));
  } catch {
    // Without storage there is no telling whether it has been tried, so leave it to the player.
    return;
  }
  location.reload();
}

/** Loads the page afresh for the galaxy the server has moved on to, once for each. Says whether it could. */
function reloadFor(map: number): boolean {
  try {
    if (sessionStorage.getItem(MAP_KEY) === String(map)) return false;
    sessionStorage.setItem(MAP_KEY, String(map));
  } catch {
    return false;
  }
  // What was being looked at is not in the new one.
  const url = new URL(location.href);
  for (const name of ['system', 'view']) url.searchParams.delete(name);
  history.replaceState(null, '', url);
  location.reload();
  return true;
}

/**
 * Keeps a connection to the game server open, feeding what arrives into the
 * store and reconnecting with growing pauses when the connection drops.
 * `tokenKey` is where this browser keeps the token that identifies its pilot,
 * and `guideKey` how far it has shown that pilot round. Without a token it
 * waits to be told whether to start a new pilot.
 */
export function connectGame(store: GameStore, url: string, tokenKey: string, guideKey: string): GameLink {
  let socket: WebSocket | null = null;
  let retryMs = RETRY_MIN_MS;
  let stopped = false;
  let viewing: string | null = null;
  let invite = inviteFromLink() ?? readToken(INVITE_KEY);
  /** Whether to start a new pilot, whatever tokens there are. */
  let fresh = false;
  /** The token last let in, for browsers that keep nothing. */
  let mine: string | undefined;
  /** Tokens the server has said it does not know, while others are tried. */
  const unknown = new Set<string>();
  /** Whoever is waiting to hear what came of their name and password. */
  let waiting: ((answer: Answer) => void) | null = null;
  const settle = (answer: Answer) => {
    waiting?.(answer);
    waiting = null;
  };
  /** The token to come in with: this browser's, or the latest from before that the server might know. */
  const token = (): string | undefined => (fresh ? undefined : [readToken(tokenKey), mine, ...readEarlier(tokenKey)].find((kept) => kept !== undefined && !unknown.has(kept)));

  const send = (message: ClientMessage) => {
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
    else store.setNotice('Not connected to the game server.');
  };

  /** Sends an order to ships, unless there are none left to give it to: the last may just have been lost. */
  const order = (ships: string[], message: ClientMessage) => {
    if (ships.length > 0) send(message);
  };

  const open = () => {
    const ws = new WebSocket(url);
    socket = ws;
    let tried: string | undefined;
    ws.addEventListener('open', () => {
      tried = token();
      ws.send(JSON.stringify({ type: 'hello', version: PROTOCOL_VERSION, token: tried, ...(invite && { invite }) } satisfies ClientMessage));
    });
    ws.addEventListener('message', (event) => {
      let message: ServerMessage;
      try {
        message = JSON.parse(String(event.data)) as ServerMessage;
      } catch {
        return;
      }
      if (message.type === 'welcome') {
        changeToken(tokenKey, message.token);
        mine = message.token;
        fresh = false;
        unknown.clear();
        if (message.map !== store.seed) {
          stopped = true;
          ws.close();
          if (!reloadFor(message.map)) store.bar('moved', 'The game has moved on to a new galaxy. Reload the page to go there.');
          return;
        }
        retryMs = RETRY_MIN_MS;
        if (viewing) ws.send(JSON.stringify({ type: 'view', system: viewing } satisfies ClientMessage));
      }
      // An out-of-date page would be refused again on every retry.
      if (message.type === 'error' && message.code === 'bad-version') {
        stopped = true;
        reloadOnce();
      }
      if (message.type === 'login') settle({ ok: true, recovery: message.recovery });
      if (waiting && message.type === 'error' && REFUSED.has(message.code)) return settle({ ok: false, message: message.message });
      const shut = message.type === 'error' ? BARRED[message.code] : undefined;
      if (message.type === 'error' && shut) {
        if (shut === 'lost' && tried) {
          unknown.add(tried);
          // The server may have gone back to a save with an earlier pilot of this browser's.
          if (token() !== undefined) return void (retryMs = 0);
          unknown.clear();
        }
        stopped = true;
        // These keys open nothing any more, here or anywhere.
        if (shut === 'removed' || shut === 'signed-out') {
          mine = undefined;
          if (readToken(tokenKey) === tried) writeToken(tokenKey, null);
        }
        // One that did not work is not worth offering again.
        if (shut === 'invite') {
          invite = undefined;
          writeToken(INVITE_KEY, null);
        }
        store.bar(shut, shut === 'lost' || shut === 'signed-out' ? '' : message.message);
        return;
      }
      store.apply(message);
    });
    ws.addEventListener('close', () => {
      if (socket !== ws) return;
      socket = null;
      settle(NO_ANSWER);
      if (stopped && store.link === 'barred') return;
      if (retryMs > 0) store.setLink('offline');
      if (stopped) return;
      setTimeout(() => !stopped && !socket && open(), retryMs);
      retryMs = Math.min(Math.max(retryMs * 2, RETRY_MIN_MS), RETRY_MAX_MS);
    });
  };
  if (readToken(tokenKey) === undefined) {
    stopped = true;
    store.bar('new');
  } else open();

  /** Comes in again, by the token there is or as a new pilot. */
  const comeIn = (anew: boolean) => {
    if (!stopped) return;
    // One that was refused may not have closed yet.
    const old = socket;
    socket = null;
    old?.close();
    fresh = anew;
    stopped = false;
    retryMs = RETRY_MIN_MS;
    store.setLink('connecting');
    open();
  };

  /** Asks for a key to a saved pilot, on a connection of its own. */
  const askForKey = (message: ClientMessage): Promise<Answer> =>
    new Promise((resolve) => {
      const ws = new WebSocket(url);
      const done = (answer: Answer) => {
        clearTimeout(timer);
        resolve(answer);
        ws.close();
      };
      const timer = setTimeout(() => done(NO_ANSWER), ASK_MS);
      ws.addEventListener('open', () => ws.send(JSON.stringify(message)));
      ws.addEventListener('close', () => done(NO_ANSWER));
      ws.addEventListener('message', (event) => {
        const answer = JSON.parse(String(event.data)) as ServerMessage;
        if (answer.type === 'error') return done({ ok: false, message: answer.code === 'bad-message' ? 'Fill in every box, and try again.' : answer.message });
        if (answer.type !== 'signed') return;
        changeToken(tokenKey, answer.token);
        // How far whoever played here before had been shown round says nothing about this pilot.
        writeToken(guideKey, null);
        done({ ok: true, recovery: answer.recovery });
      });
    });

  /** Asks something about this pilot's name and password. */
  const ask = (message: ClientMessage): Promise<Answer> =>
    new Promise((resolve) => {
      if (socket?.readyState !== WebSocket.OPEN || waiting) return resolve(NO_ANSWER);
      waiting = resolve;
      socket.send(JSON.stringify(message));
    });

  return {
    start: () => comeIn(true),
    enter: (code) => {
      invite = code.trim() || undefined;
      if (invite) writeToken(INVITE_KEY, invite);
      comeIn(true);
    },
    // With nothing to go back to, it is a new pilot that was asked for and could not be had.
    resume: () => comeIn(token() === undefined),
    earlier: () => readEarlier(tokenKey).length > 0,
    leave: () => {
      stopped = true;
      const old = socket;
      socket = null;
      store.bar('switch');
      old?.close();
    },
    leaves: () => (store.shut === 'switch' && store.login === null && store.me ? `${store.me.name} is not saved, and will be left behind in this browser.` : null),
    signIn: (name, password) => askForKey({ type: 'signin', name, password }),
    recover: (name, code, password) => askForKey({ type: 'recover', name, code, password }),
    secure: (name, password) => ask({ type: 'secure', name, password }),
    password: (old, password) => ask({ type: 'password', old, password }),
    signOut: () => send({ type: 'signout' }),
    claim: (code) => ask({ type: 'claim', code }),
    move: (ships, to) => send({ type: 'move', ships, to }),
    build: (at, fit) => send({ type: 'build', at, fit }),
    cancel: (build) => send({ type: 'cancel', build }),
    refit: (ship, fit) => send({ type: 'refit', ship, fit }),
    fortify: (at) => send({ type: 'fortify', at }),
    capital: (at) => send({ type: 'capital', at }),
    ally: (playerId) => send({ type: 'ally', with: playerId }),
    unally: (playerId, at) => send(at ? { type: 'unally', with: playerId, at } : { type: 'unally', with: playerId }),
    order: (ship, order, to) => send((order === 'patrol' || order === 'escort') && to !== undefined ? { type: 'order', ship, order, to } : { type: 'order', ship, order }),
    rob: (ships, freighter) => order(ships, { type: 'rob', ships, freighter }),
    den: (at) => send({ type: 'den', at }),
    payOff: (at) => send({ type: 'payoff', at }),
    writeBack: (letter, choice) => send({ type: 'writeback', letter, choice }),
    readLetters: () => send({ type: 'letters' }),
    hire: (at, on) => send({ type: 'hire', at, on }),
    restart: () => send({ type: 'restart' }),
    settle: (at) => send({ type: 'settle', at }),
    raid: (freighter) => send({ type: 'raid', freighter }),
    watch: (at) => send({ type: 'watch', at }),
    read: () => send({ type: 'read' }),
    here: () => send({ type: 'here' }),
    relic: (ship, action) => send({ type: 'relic', ship, action }),
    gift: (at) => send({ type: 'gift', at }),
    attack: (at) => send({ type: 'attack', at }),
    abandon: (at) => send({ type: 'abandon', at }),
    patrol: (act) => send({ type: 'patrol', act }),
    reply: (signal, reply) => send({ type: 'reply', signal, reply }),
    invite: (at) => send({ type: 'invite', at }),
    explore: (ships, signal) => send({ type: 'explore', ships, signal }),
    autofight: (at) => send({ type: 'autofight', at }),
    odds: (at) => send({ type: 'odds', at }),
    repair: (at) => send({ type: 'repair', at }),
    scan: (at, body) => send({ type: 'scan', at, body }),
    wake: (relic, at) => send({ type: 'wake', relic, ...(at !== undefined && { at }) }),
    survey: (at) => send({ type: 'survey', at }),
    raise: (at, body, kind, by) => send({ type: 'raise', at, body, kind, ...(by !== undefined && { by }) }),
    rig: (at, body, kind, by) => send({ type: 'rig', at, body, kind, ...(by !== undefined && { by }) }),
    raze: (at, body, kind) => send({ type: 'raze', at, body, kind }),
    great: (at, kind) => send({ type: 'great', at, kind }),
    aid: (at, on) => send({ type: 'aid', at, on }),
    gate: (at, change) => send({ type: 'gate', at, ...change }),
    dismantle: (at) => send({ type: 'dismantle', at }),
    role: (at, role) => send({ type: 'role', at, role }),
    appoint: (at, name) => send({ type: 'appoint', at, name }),
    post: (governor, at) => send({ type: 'post', governor, at }),
    answer: (governor, choice) => send({ type: 'answer', governor, choice }),
    govern: (governor, act) => send({ type: 'govern', governor, act }),
    rename: (name) => send({ type: 'rename', name }),
    share: (fragment, to) => send({ type: 'share', fragment, with: to }),
    publish: (fragment) => send({ type: 'publish', fragment }),
    back: (ending) => send({ type: 'back', ending }),
    onward: () => send({ type: 'onward' }),
    call: (at) => send({ type: 'call', at }),
    past: (season) => send({ type: 'past', season }),
    paint: (livery) => send({ type: 'paint', livery }),
    view: (system) => {
      viewing = system;
      if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'view', system } satisfies ClientMessage));
    },
    steer: (system, x, y, ships, formation) => order(ships, { type: 'steer', system, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, ships, formation }),
    form: (system, formation, ships) => order(ships, { type: 'form', system, formation, ships }),
    target: (system, target, ships) => order(ships, { type: 'target', system, target, ships }),
    special: (system, ships) => order(ships, { type: 'special', system, ships }),
    helm: (system, x, y, ships) => {
      const message: ClientMessage = { type: 'helm', system, x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100, ships };
      if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
    },
  };
}
