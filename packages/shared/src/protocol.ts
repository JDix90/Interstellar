import type { Regard } from './characters.ts';
import type { Letter } from './letters.ts';
import type { LogEntry, Snapshot } from './log.ts';
import { type Build, NAME_MAX_LENGTH, PASSWORD_MAX, type Battle, type Holding, type Player, type Rift, type Ship } from './game.ts';
import type { ChronicleEntry } from './chronicle.ts';
import type { Freighter, Pile } from './freight.ts';
import { isGreatKind, type GreatKind, type GreatWork } from './greatworks.ts';
import type { Deal } from './deals.ts';
import type { Battlefield } from './places.ts';
import type { Scans } from './surveys.ts';
import type { Signal, Hazard, SignalKind } from './signals.ts';
import type { Talk } from './encounters.ts';
import type { Governor } from './governors.ts';
import type { Rigger } from './riggers.ts';
import { isRole, type Role } from './roles.ts';
import { ORBIT, isWorkKind, type Stock, type WorkKind, type Works } from './works.ts';
import { FIELD_RADIUS, type FieldView } from './field.ts';
import { isFit, type Fit } from './fits.ts';
import { isFormation, type Formation } from './formations.ts';
import { isLivery, readLivery, type Livery } from './livery.ts';
import type { Trust } from './natives.ts';
import { PATROL_ACTS, type PatrolAct } from './patrols.ts';
import type { Piracy } from './pirates.ts';
import { isRelicPower, type Lore } from './lore.ts';
import type { Voice } from './voices.ts';
import type { Relic, RelicPower } from './relics.ts';
import { isEnding, isFragment, type Ending, type PastSeason, type Season } from './story.ts';
import type { Tide } from './tide.ts';
import type { Unrest } from './unrest.ts';
import type { Wild } from './wild.ts';
import type { Plea } from './pleas.ts';

// Messages between the game client and server, as JSON text over a WebSocket.

export const PROTOCOL_VERSION = 60;
/** Largest message the server accepts from a client, in bytes. */
export const MAX_CLIENT_MESSAGE_BYTES = 1024;

export type ClientMessage =
  /**
   * First message on every connection. A token resumes the player it is the key to, and is refused if it is
   * nobody's; without one a new player is made, for which the server may ask for an invitation.
   */
  | { type: 'hello'; version: number; token?: string; name?: string; invite?: string }
  /**
   * Ask for a key to a saved player for this browser, with their password or, for a new password, their recovery code.
   * These may come before hello. They change nothing about this connection: say hello with the key on another.
   */
  | { type: 'signin'; name: string; password: string }
  | { type: 'recover'; name: string; code: string; password: string }
  /** Save my player under a name and password, change that password, or have this browser's key forgotten. */
  | { type: 'secure'; name: string; password: string }
  | { type: 'password'; old: string; password: string }
  | { type: 'signout' }
  /** Become this galaxy's first admin, with the code the server shows where it runs. */
  | { type: 'claim'; code: string }
  /** Send ships of mine to a system. Those that set out from the same place go as a convoy. */
  | { type: 'move'; ships: string[]; to: string }
  /** Buy a ship at a system I hold. */
  | { type: 'build'; at: string; fit: Fit }
  /** Cancel a ship of mine that is being built or waiting its turn, for part of its price. */
  | { type: 'cancel'; build: string }
  /** Change the fit of one of my ships, docked where I could build one. */
  | { type: 'refit'; ship: string; fit: Fit }
  /** Buy one defence level for a system I hold. */
  | { type: 'fortify'; at: string }
  /** Pay to mend the batteries of a system I hold. */
  | { type: 'repair'; at: string }
  /**
   * Leave my ships at a system to fight whatever is hostile to me there by
   * themselves, instead of flying them. The server settles it at once.
   */
  | { type: 'autofight'; at: string }
  /** Asks how it would go if the ships there were left to fight. */
  | { type: 'odds'; at: string }
  /** Offer an alliance to another player, or accept the one they offered. */
  | { type: 'ally'; with: string }
  /**
   * Withdraw my offer to a player, turn theirs down, or break our alliance.
   * Breaking one needs `at`: a system I hold or have a ship docked at, where the break starts.
   */
  | { type: 'unally'; with: string; at?: string }
  /** Give one of my ships a standing order. A patrol runs between where the ship is and `to`; an escort goes with the freighter of the system it is at. */
  | { type: 'order'; ship: string; order: 'guard' | 'relieve' | 'patrol' | 'escort'; to?: string }
  /** Send ships of mine to meet a freighter on its way and rob it, and then home. */
  | { type: 'rob'; ships: string[]; freighter: string }
  /** Take over the raider den in a system: one offered to me when I lost everything, or, as a pirate without one, one whose raiders my ships there have beaten. */
  | { type: 'den'; at: string }
  /** Pays the raiders of a den to leave this player alone, and sends ones who have been paid at somebody. */
  | { type: 'payoff'; at: string }
  | { type: 'hire'; at: string; on: string }
  /** Turn down the offer of a den, and start again from where I have been given a ship. */
  | { type: 'restart' }
  /** As a pirate, choose the system to settle at, which my ships then take as anyone would; null to choose none. */
  | { type: 'settle'; at: string | null }
  /** As a pirate, have my den's raiders lie in wait for a freighter. */
  | { type: 'raid'; freighter: string }
  /** Move my watch so that one begins at this server time. Sieges already under way are not affected. */
  | { type: 'watch'; at: number }
  /** This player has looked at what happened while they were away. */
  | { type: 'read' }
  /** The player is doing something, if only looking around: the Tide keeps time by it. Sent once in a while. */
  | { type: 'here' }
  /** Make a system I hold my capital. */
  | { type: 'capital'; at: string }
  /** Have one of my docked ships take aboard the relic resting where it is, or set down the one it carries. */
  | { type: 'relic'; ship: string; action: 'load' | 'unload' }
  /** Wake a relic. The Anchor is told which system to hold fast. */
  | { type: 'wake'; relic: RelicPower; at?: string }
  /** Start watching the space round a system I have ships at or hold, or stop watching (null). The server then sends `field` frames. */
  | { type: 'view'; system: string | null }
  /** Send my ships at a system, or those of them listed, to a point in the space round it, in the formation given. */
  | { type: 'steer'; system: string; x: number; y: number; ships?: string[]; formation?: Formation }
  /** Gather my ships at a system, or those of them listed, into a formation. */
  | { type: 'form'; system: string; formation: Formation; ships?: string[] }
  /**
   * Fly my ships at a system, or those of them listed, by hand: `x` and `y` are the direction, at most 1 long.
   * Repeat it at least every HELM_MS while it is held; send 0, 0 to let go.
   */
  | { type: 'helm'; system: string; x: number; y: number; ships?: string[] }
  /** Send my ships at a system, or those of them listed, after something they can see there, by its id in the field. */
  | { type: 'target'; system: string; target: string; ships?: string[] }
  /** Set off the specials of my ships at a system, or of those listed, that are ready. */
  | { type: 'special'; system: string; ships?: string[] }
  /** Give credits to the people of a free system where I have a ship, or attack them. */
  | { type: 'gift'; at: string }
  /** Ask the people of a free system, who are my allies, to join me. */
  | { type: 'invite'; at: string }
  /** Send ships of mine to a signal. */
  | { type: 'explore'; ships: string[]; signal: string }
  /** Does one of the things there are to choose at a signal: see encounters.ts. */
  | { type: 'reply'; signal: string; reply: string }
  | { type: 'attack'; at: string }
  /** Have a cutter of mine scan one of the worlds of the system it is at, by its place among them. If none is near, the nearest flies there first. */
  | { type: 'scan'; at: string; body: number }
  /** Have a cutter of mine go round all the worlds there that nobody could build on yet, scanning one after another. */
  | { type: 'survey'; at: string }
  /** Build something on a world of a system I hold, or in its belt, or its next level. On any world but the main one something new needs a scan of it first. `by` is a Rigger of mine there that is to do it, if it is free. */
  | { type: 'raise'; at: string; body: number; kind: WorkKind; by?: string }
  /** Send another of my Riggers to something they are building: the one named if it is there and free, or the nearest. */
  | { type: 'rig'; at: string; body: number; kind: WorkKind; by?: string }
  /** Say what to do about the patrol that has stopped my ships. */
  | { type: 'patrol'; act: PatrolAct }
  /** Give up a system I hold, which is not my capital. */
  | { type: 'abandon'; at: string }
  /** Clear away something I have built, to make room. */
  | { type: 'raze'; at: string; body: number; kind: WorkKind }
  /** Begin a great work in a system I hold that has a great city. */
  | { type: 'great'; at: string; kind: GreatKind }
  /** Have freighters of mine take materials to a great work, mine or an ally's, or stop. */
  | { type: 'aid'; at: string; on: boolean }
  /** Point a gate of mine at another system held by me or an ally, open it to everyone, or keep it for me and my allies. */
  | { type: 'gate'; at: string; to?: string; open?: boolean }
  /** Take down a great work in a system I hold. */
  | { type: 'dismantle'; at: string }
  /** Have a system I hold build by itself what a role calls for, or stop (null). */
  | { type: 'role'; at: string; role: Role | null }
  /** Appoint someone, by name, to run a system I hold with a city. Who offers is worked out by candidatesAt(). */
  | { type: 'appoint'; at: string; name: string }
  /** Send a governor of mine who runs a system, or waits at court, to run another. */
  | { type: 'post'; governor: string; at: string }
  /** Answer the choice a governor of mine has brought: the first way out, or the second. */
  | { type: 'answer'; governor: string; choice: 0 | 1 }
  /** Answers a letter: 0 agrees to what it asks, and 1 does not. */
  | { type: 'writeback'; letter: number; choice: 0 | 1 }
  /** All of this player's letters have been looked at. */
  | { type: 'letters' }
  /** Reward or dismiss a governor of mine, or ransom one held captive; free a captive of mine, or win them over. */
  | { type: 'govern'; governor: string; act: GovernorAct }
  | { type: 'rename'; name: string }
  /** Give another pilot a copy of a fragment of the story that I know. */
  | { type: 'share'; fragment: number; with: string }
  /** Let everyone read a fragment that I know. */
  | { type: 'publish'; fragment: number }
  /** Say what I would have done with the Heart. */
  | { type: 'back'; ending: Ending }
  /** I am ready for the next galaxy, now that this season is over. */
  | { type: 'onward' }
  /** Call the Tide to a system, as whoever holds the one the Heart lies in. */
  | { type: 'call'; at: string }
  /** Send me what there is to read about a season that is over. */
  | { type: 'past'; season: number }
  /** Paint all my ships, now and to come. */
  | { type: 'paint'; livery: Livery };

export const GOVERNOR_ACTS = ['reward', 'dismiss', 'ransom', 'release', 'turn'] as const;
export type GovernorAct = (typeof GOVERNOR_ACTS)[number];

/** How many wardens a system has left, where that differs from what the map seeds it with. */
export interface Wardens {
  system: string;
  left: number;
  /** When the next of them gives up, while enough enemy ships wait at the system's edge. */
  yieldsAt?: number;
  /** How many ships of their friends are on their way to help them. */
  coming?: number;
}

/** How many raiders there are at a system, and whether their den stands, where that has been other than what the map seeds it with. */
export interface Raiders {
  system: string;
  left: number;
  /** Which they are, by their numbers, unless they are simply the first `left` of them: see craftOfRaider(). */
  who?: number[];
  den: boolean;
  /** What they have stolen from freighters and keep in their den, if anything. */
  loot?: Stock;
  /** Who destroyed their den, or starved them out of it, if someone has. */
  rescuer?: string;
  /** When the next of them goes, if somebody's ships leave them nothing to live on. */
  leavesAt?: number;
}

/** What a signal is, for a player who knows. */
export interface Reading {
  id: string;
  kind: SignalKind;
  /** What else is out there, for one whose sensors have made it out. */
  hazard?: Hazard;
  /** What they have heard there, and what they can do about it. */
  talk?: Talk;
}

/** Whether a player looks after this galaxy; `open` is while nobody does, and the code to become its admin would work. */
export type AdminStanding = 'yes' | 'no' | 'open';

export type ErrorCode =
  | 'bad-message'
  | 'bad-version'
  | 'not-joined'
  /** A new player needs an invitation, and gave none or not a good one. The connection is closed. */
  | 'invite-needed'
  /** Too many new players, or wrong invitations, have come from one address. The connection is closed. */
  | 'too-many'
  /** The token given opens no player here. The connection is closed. */
  | 'no-pilot'
  /** This browser's key has been taken back: it was signed out, or the password was changed elsewhere. The connection is closed. */
  | 'signed-out'
  /** A name and password, or recovery code, that do not go together; a name someone else signs in with; a password too easy to guess. */
  | 'wrong-login'
  | 'name-taken'
  | 'bad-password'
  /** This player has been removed from the galaxy. The connection is closed. */
  | 'removed'
  | 'unknown-system'
  | 'unknown-ship'
  | 'unknown-build'
  /** Under attack, and one ship ordered there has been cancelled already. */
  | 'locked'
  | 'already-there'
  | 'not-yours'
  | 'contested'
  | 'cut-off'
  | 'no-industry'
  | 'fleet-full'
  | 'max-defence'
  | 'no-damage'
  | 'no-enemy'
  | 'unknown-player'
  | 'no-presence'
  | 'rift'
  | 'bad-order'
  | 'unknown-freighter'
  | 'no-rigger'
  /** Nothing sent from there would meet it. */
  | 'too-late'
  | 'no-relic'
  | 'no-ships'
  | 'no-credits'
  | 'no-people'
  | 'no-cutter'
  | 'no-world'
  | 'not-scanned'
  /** That cannot be built there, or is not there. */
  | 'no-work'
  /** There are too few people to work it. */
  | 'no-workers'
  /** Something else is being built in that system. */
  | 'busy'
  /** That great work cannot be begun, helped with or used so. */
  | 'no-great'
  | 'not-welcome'
  /** There is no such governor, or they cannot do that now. */
  | 'no-governor'
  | 'too-poor'
  /** A pirate cannot do that, or only a pirate can. */
  | 'piracy'
  | 'bad-name'
  | 'not-earned'
  /** That cannot be done with the story, or not now. */
  | 'no-story'
  /** Everything stands still until an admin lets the game go on. */
  | 'paused'
  | 'too-fast';

/** What would come of a fight, as far as anyone could tell beforehand: whether this player's ships would win it, and how many of them would be left. */
export interface Odds {
  wins: boolean;
  left: number;
  of: number;
}

export type ServerMessage =
  /** Reply to hello: who you are, the token to resume with, the server's pace (see the game rules), and the whole game state. */
  | { type: 'welcome'; you: string; token: string; /** The name this player is saved under, or null if only browsers with a key can open them. */ login: string | null; admin: AdminStanding; now: number; /** Whether an admin has paused the game: its clock stands still. */ paused: boolean; pace: number; players: Player[]; ships: Ship[]; builds: Build[]; holdings: Holding[]; rifts: Rift[]; tide: Tide; relics: Relic[]; chronicle: ChronicleEntry[]; natives: boolean; dangers: boolean; /** Whether there are dispatches, and what peoples ask for help with now. */ dispatches: boolean; /** Whether what is still being tried out is there. */ prototypes: boolean; foresight: string | null; pleas: Plea[]; wardens: Wardens[]; raiders: Raiders[]; unrest: Unrest[]; battlefields?: Battlefield[]; wild: Wild[]; works: Works[]; greats: GreatWork[]; freighters: Freighter[]; riggers: Rigger[]; piles: Pile[]; signals: Signal[]; readings: Reading[]; governors: Governor[]; trust: Trust[]; scans: Scans[]; /** What this player has agreed with raiders. */ deals?: Deal[]; /** What this player knows of the relics' stories. */ lore?: Lore[]; /** What each character thinks of this player. */ regards?: Regard[]; /** What they have written to them, the oldest first. */ letters?: Letter[]; log: LogEntry[]; /** What this player had when they left, if they have not yet read what has happened since. */ left: Snapshot | null; piracy: Piracy; map: number; season: Season | null; found: number[] }
  /**
   * `map` in a welcome is the seed of the galaxy this is played in; `season` is null in a game without a story, and `found`
   * the fragments of it this player knows that have not been published.
   * `log` in a welcome is this player's own, the oldest first. What happened while they were away is unread until they send `read`.
   * A delta is only what changed. Each player, ship or holding listed replaces the copy
   * the client holds; `gone` lists ships that no longer exist, `rifts` ones
   * that have just opened and `healed` the ids of ones that have finished spreading.
   * `builds` lists ships that have been ordered or whose times have changed, `unbuilt` the ids of ones that are finished, cancelled or lost.
   * `freed` lists systems that no longer have a holder; `tide` replaces the Tide, and `season` the season.
   * Each relic listed replaces the client's copy of it. `chronicle` lists new entries in the galaxy's history, oldest first.
   * `left` lists players who are no longer in the galaxy, by id.
   * What is built in each system listed, and what waits there to be carried off, replaces the client's copy of it.
   * So does each great work listed; `dismantled` lists systems that no longer have one.
   * Each freighter listed replaces the client's copy of it; `retired` lists the ids of ones there are no more, as `scrapped` does for Riggers.
   * Each governor listed replaces the client's copy; `resigned` lists the ids of those who serve nobody any more.
   * Each signal listed replaces the client's copy of it; `faded` lists the ids of ones there are no more.
   * Each plea listed replaces the client's copy of it; `answered` lists the systems where that is over.
   * `hidden` lists ships this player can no longer see: they are at a pirate's den, or nearly there.
   * So does each restless system listed; one at level 0 whose worlds are not fighting is restless no more.
   * Each wild system listed replaces the client's copy of it; `tamed` lists those with nothing wild left about them.
   */
  | { type: 'delta'; now: number; season?: Season; players?: Player[]; ships?: Ship[]; builds?: Build[]; unbuilt?: string[]; holdings?: Holding[]; gone?: string[]; battles?: Battle[]; rifts?: Rift[]; healed?: string[]; freed?: string[]; tide?: Tide; relics?: Relic[]; chronicle?: ChronicleEntry[]; wardens?: Wardens[]; raiders?: Raiders[]; unrest?: Unrest[]; battlefields?: Battlefield[]; wild?: Wild[]; tamed?: string[]; left?: string[]; works?: Works[]; greats?: GreatWork[]; dismantled?: string[]; freighters?: Freighter[]; riggers?: Rigger[]; scrapped?: string[]; retired?: string[]; piles?: Pile[]; signals?: Signal[]; faded?: string[]; /** Peoples who ask for help, and systems where that is over. */ pleas?: Plea[]; answered?: string[]; governors?: Governor[]; resigned?: string[]; hidden?: string[] }
  /** One more entry in this player's log. */
  | { type: 'log'; entry: LogEntry }
  /** What this player sees of the space round the system they are watching, ten times a second while they watch. */
  | ({ type: 'field'; system: string; now: number } & FieldView)
  /** This player can no longer see into the system they are watching: they have no ships there any more, and neither hold it nor have allies there. */
  | { type: 'unseen'; system: string }
  /** What this player's cutters know of a system's worlds has changed, or a scan has begun or stopped. */
  | ({ type: 'scans' } & Scans)
  /** All that this player has agreed with raiders. */
  | { type: 'deals'; deals: Deal[] }
  /** One of the characters has written to this player, or a letter of theirs has changed. */
  | { type: 'letter'; letter: Letter }
  /** What one of the characters thinks of this player has changed. */
  | { type: 'regard'; regard: Regard }
  /** This player knows more of a relic's story, or has begun to read some of it or stopped. */
  | ({ type: 'lore' } & Lore)
  /** What was in a log this player has found: where, who kept it, what they wrote, and the system it tells of. */
  | ({ type: 'voice' } & Voice)
  /** This player has found out what a signal is. */
  | ({ type: 'reading' } & Reading)
  /** Where an observatory sees the next Tide coming from, for those who share its view. Null once it is no secret, or they no longer do. */
  | { type: 'foresight'; origin: string | null }
  /** What a system's people think of this player has changed. */
  | ({ type: 'trust' } & Trust)
  /** Whether they can turn pirate, how they stand if they have, and the dens of others that they know of. */
  | ({ type: 'piracy' } & Piracy)
  /** How it would go if this player's ships at a system were left to fight. Null if there is nothing to tell. */
  | { type: 'odds'; at: string; odds: Odds | null }
  /** The key asked for, and a recovery code if the last one has been used. */
  | { type: 'signed'; token: string; name: string; recovery: string | null }
  /** This player is saved under a name. The recovery code is told once, to whoever has just saved them. */
  | { type: 'login'; name: string; recovery: string | null; admin: AdminStanding }
  /** This player has found a fragment of the story, or been given it by the pilot named. */
  | { type: 'found'; fragment: number; from: string | null }
  /** What was asked for about a season that is over. */
  | { type: 'past'; season: PastSeason }
  /** An admin has paused the game, or let it go on. `now` is where its clock stands. */
  | { type: 'pause'; now: number; paused: boolean }
  /** Something that has happened to this player alone, in words. */
  | { type: 'news'; text: string }
  | { type: 'error'; code: ErrorCode; message: string };

const isShipList = (value: unknown): value is string[] => Array.isArray(value) && value.length > 0 && value.length <= 32 && value.every((id) => isShortString(id, 40));

const isShortString = (value: unknown, max: number): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= max;

const isLogin = (name: unknown, password: unknown): boolean => isShortString(name, NAME_MAX_LENGTH * 4) && isShortString(password, PASSWORD_MAX);

/** Reads a message from a client. Returns null for anything malformed, so nothing unchecked reaches the game. */
export function parseClientMessage(raw: string): ClientMessage | null {
  if (raw.length > MAX_CLIENT_MESSAGE_BYTES) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return null;
  const message = data as Record<string, unknown>;
  switch (message.type) {
    case 'hello': {
      if (typeof message.version !== 'number') return null;
      if (message.token !== undefined && !isShortString(message.token, 128)) return null;
      // Names are tidied by the game; here they only need to be a sane size.
      if (message.name !== undefined && !isShortString(message.name, NAME_MAX_LENGTH * 4)) return null;
      if (message.invite !== undefined && !isShortString(message.invite, 80)) return null;
      return { type: 'hello', version: message.version, token: message.token, name: message.name, ...(message.invite !== undefined && { invite: message.invite }) };
    }
    case 'move':
      return isShipList(message.ships) && isShortString(message.to, 80) ? { type: 'move', ships: message.ships, to: message.to } : null;
    case 'rob':
      return isShipList(message.ships) && isShortString(message.freighter, 40) ? { type: 'rob', ships: message.ships, freighter: message.freighter } : null;
    case 'den':
    case 'payoff':
      return isShortString(message.at, 80) ? { type: message.type, at: message.at } : null;
    case 'hire':
      return isShortString(message.at, 80) && isShortString(message.on, 80) ? { type: 'hire', at: message.at, on: message.on } : null;
    case 'restart':
      return { type: 'restart' };
    case 'settle':
      return message.at === null || isShortString(message.at, 80) ? { type: 'settle', at: message.at } : null;
    case 'raid':
      return isShortString(message.freighter, 40) ? { type: 'raid', freighter: message.freighter } : null;
    case 'build':
      return isShortString(message.at, 80) && isFit(message.fit) ? { type: 'build', at: message.at, fit: message.fit } : null;
    case 'cancel':
      return isShortString(message.build, 40) ? { type: 'cancel', build: message.build } : null;
    case 'refit':
      return isShortString(message.ship, 40) && isFit(message.fit) ? { type: 'refit', ship: message.ship, fit: message.fit } : null;
    case 'explore':
      return isShipList(message.ships) && isShortString(message.signal, 40) ? { type: 'explore', ships: message.ships, signal: message.signal } : null;
    case 'fortify':
    case 'repair':
    case 'autofight':
    case 'odds':
    case 'capital':
    case 'gift':
    case 'invite':
    case 'survey':
    case 'abandon':
    case 'dismantle':
    case 'attack':
      return isShortString(message.at, 80) ? { type: message.type, at: message.at } : null;
    case 'reply':
      return isShortString(message.signal, 40) && isShortString(message.reply, 20) ? { type: 'reply', signal: message.signal, reply: message.reply } : null;
    case 'patrol': {
      const act = PATROL_ACTS.find((known) => known === message.act);
      return act ? { type: 'patrol', act } : null;
    }
    case 'ally':
      return isShortString(message.with, 40) ? { type: 'ally', with: message.with } : null;
    case 'unally':
      if (!isShortString(message.with, 40) || (message.at !== undefined && !isShortString(message.at, 80))) return null;
      return message.at === undefined ? { type: 'unally', with: message.with } : { type: 'unally', with: message.with, at: message.at };
    case 'order': {
      if (!isShortString(message.ship, 40)) return null;
      if (message.order === 'guard' || message.order === 'relieve') return { type: 'order', ship: message.ship, order: message.order };
      if (message.order === 'escort') return { type: 'order', ship: message.ship, order: 'escort', ...(isShortString(message.to, 80) && { to: message.to }) };
      return message.order === 'patrol' && isShortString(message.to, 80) ? { type: 'order', ship: message.ship, order: 'patrol', to: message.to } : null;
    }
    case 'wake': {
      const { relic, at } = message;
      if (!isRelicPower(relic) || (at !== undefined && !isShortString(at, 80))) return null;
      return { type: 'wake', relic, ...(at !== undefined && { at }) };
    }
    case 'relic':
      return isShortString(message.ship, 40) && (message.action === 'load' || message.action === 'unload') ? { type: 'relic', ship: message.ship, action: message.action } : null;
    case 'read':
      return { type: 'read' };
    case 'here':
      return { type: 'here' };
    case 'watch':
      return typeof message.at === 'number' && Number.isFinite(message.at) && message.at >= 0 ? { type: 'watch', at: message.at } : null;
    case 'view':
      if (message.system === null) return { type: 'view', system: null };
      return isShortString(message.system, 80) ? { type: 'view', system: message.system } : null;
    case 'steer':
    case 'helm': {
      const { x, y, ships } = message;
      const most = message.type === 'helm' ? 1.01 : FIELD_RADIUS * 4;
      const fits = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= most;
      if (!isShortString(message.system, 80) || !fits(x) || !fits(y)) return null;
      if (ships !== undefined && !isShipList(ships)) return null;
      const order = { system: message.system, x, y, ...(ships === undefined ? {} : { ships }) };
      if (message.type === 'helm') return { type: 'helm', ...order };
      const { formation } = message;
      if (formation === undefined) return { type: 'steer', ...order };
      return isFormation(formation) ? { type: 'steer', ...order, formation } : null;
    }
    case 'form':
    case 'target':
    case 'special': {
      const { system, ships } = message;
      if (!isShortString(system, 80) || (ships !== undefined && !isShipList(ships))) return null;
      const some = ships === undefined ? {} : { ships };
      if (message.type === 'form') return isFormation(message.formation) ? { type: 'form', system, formation: message.formation, ...some } : null;
      if (message.type === 'special') return { type: 'special', system, ...some };
      return isShortString(message.target, 40) ? { type: 'target', system, target: message.target, ...some } : null;
    }
    case 'scan':
    case 'raise':
    case 'rig':
    case 'raze': {
      const { at, body, kind } = message;
      if (!isShortString(at, 80) || !Number.isInteger(body) || (body as number) < ORBIT || (body as number) >= 64) return null;
      if (message.type === 'scan') return body === ORBIT ? null : { type: 'scan', at, body: body as number };
      if (!isWorkKind(kind)) return null;
      if (message.type === 'raze') return { type: 'raze', at, body: body as number, kind };
      const { by } = message;
      if (by !== undefined && !isShortString(by, 40)) return null;
      return { type: message.type, at, body: body as number, kind, ...(by === undefined ? {} : { by }) };
    }
    case 'great':
      return isShortString(message.at, 80) && isGreatKind(message.kind) ? { type: 'great', at: message.at, kind: message.kind } : null;
    case 'aid':
      return isShortString(message.at, 80) && typeof message.on === 'boolean' ? { type: 'aid', at: message.at, on: message.on } : null;
    case 'gate': {
      const { at, to, open } = message;
      if (!isShortString(at, 80) || (to !== undefined && !isShortString(to, 80)) || (open !== undefined && typeof open !== 'boolean')) return null;
      return { type: 'gate', at, ...(to !== undefined && { to }), ...(open !== undefined && { open }) };
    }
    case 'role':
      return isShortString(message.at, 80) && (message.role === null || isRole(message.role)) ? { type: 'role', at: message.at, role: message.role } : null;
    case 'appoint':
      return isShortString(message.at, 80) && isShortString(message.name, 60) ? { type: 'appoint', at: message.at, name: message.name } : null;
    case 'post':
      return isShortString(message.governor, 40) && isShortString(message.at, 80) ? { type: 'post', governor: message.governor, at: message.at } : null;
    case 'writeback':
      return Number.isSafeInteger(message.letter) && (message.choice === 0 || message.choice === 1) ? { type: 'writeback', letter: message.letter as number, choice: message.choice } : null;
    case 'letters':
      return { type: 'letters' };
    case 'answer':
      return isShortString(message.governor, 40) && (message.choice === 0 || message.choice === 1) ? { type: 'answer', governor: message.governor, choice: message.choice } : null;
    case 'govern':
      return isShortString(message.governor, 40) && GOVERNOR_ACTS.includes(message.act as GovernorAct) ? { type: 'govern', governor: message.governor, act: message.act as GovernorAct } : null;
    case 'signin':
      return isLogin(message.name, message.password) ? { type: 'signin', name: message.name as string, password: message.password as string } : null;
    case 'recover':
      return isLogin(message.name, message.password) && isShortString(message.code, 60) ? { type: 'recover', name: message.name as string, code: message.code, password: message.password as string } : null;
    case 'secure':
      return isLogin(message.name, message.password) ? { type: 'secure', name: message.name as string, password: message.password as string } : null;
    case 'password':
      return isShortString(message.old, PASSWORD_MAX) && isShortString(message.password, PASSWORD_MAX) ? { type: 'password', old: message.old, password: message.password } : null;
    case 'claim':
      return isShortString(message.code, 60) ? { type: 'claim', code: message.code } : null;
    case 'signout':
      return { type: 'signout' };
    case 'rename':
      return isShortString(message.name, NAME_MAX_LENGTH * 4) ? { type: 'rename', name: message.name } : null;
    case 'share':
      return isFragment(message.fragment) && isShortString(message.with, 40) ? { type: 'share', fragment: message.fragment, with: message.with } : null;
    case 'publish':
      return isFragment(message.fragment) ? { type: 'publish', fragment: message.fragment } : null;
    case 'back':
      return isEnding(message.ending) ? { type: 'back', ending: message.ending } : null;
    case 'onward':
      return { type: 'onward' };
    case 'call':
      return isShortString(message.at, 80) ? { type: 'call', at: message.at } : null;
    case 'past':
      return Number.isInteger(message.season) && (message.season as number) > 0 ? { type: 'past', season: message.season as number } : null;
    case 'paint':
      return isLivery(message.livery) ? { type: 'paint', livery: readLivery(message.livery) } : null;
    default:
      return null;
  }
}
