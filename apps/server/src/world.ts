import { randomBytes } from 'node:crypto';
import {
  type AdminDeed,
  BATTLE_LOSSES,
  BATTLE_OVER_MS,
  BATTLE_PILOTS,
  MOST_BATTLE_WRECKS,
  type Battlefield,
  type Combatant as Foe,
  type Fallen,
  groundOf,
  isFit,
  type Ground,
  signalPlaces,
  wreckLeft,
  wreckPost,
  BOT_NAMES,
  BOT_WAR_AFTER_MS,
  BOT_WAR_FROM,
  ERRAND_STEPS,
  CHARACTERS,
  RELICS_BETWEEN,
  RELIC_HUNT_FROM_MS,
  DEN_ERRAND,
  characterNamed,
  nextCharacter,
  type CharacterId,
  type Letter,
  type Regard,
  type BotKind,
  MOST_BOTS,
  DEN_CREW,
  type Fighter,
  hullOf,
  type AdminPilot,
  type AdminReport,
  BOLD_GAP,
  ENDING_INFO,
  FIERCE_RENOWN,
  FRAGMENTS,
  CHAPTERS,
  CHAPTER_LENGTH,
  HEART_MS,
  HEART_REACH,
  HEART_WAVE_MS,
  PUBLISH_RENOWN,
  REST_MS,
  SEASON_MS,
  STORY_TRIM,
  TIDE_TRIM,
  chapterOf,
  fadeLater,
  generateGalaxy,
  heartGuard,
  heartSite,
  heartWave,
  heaviest,
  nextSeed,
  noWeights,
  storyOf,
  weigh,
  type Ending,
  type Find,
  type Fragment,
  type Heart,
  type PastSeason,
  type Season,
  type Standing,
  DENS_OFFERED,
  DEN_BUILD_MS,
  GRID,
  PIRATE_FLEET,
  PIRATE_SHARE,
  SORTIE_HOPS,
  SORTIE_MS,
  bountyAfter,
  hopsWithin,
  shipSeenFromAfar,
  stanceToPirate,
  type Piracy,
  POSTING_MS,
  ANVIL_SHIPS,
  BATTERY,
  GUARD_MS,
  FREE_SHIPS,
  HELP_FIRST_MS,
  HELP_NEXT_MS,
  HELP_STAYS_MS,
  HELP_TRUST,
  MAKE_DO_HULL,
  MAKE_DO_RATE,
  PATROL_BOUNTY,
  PATROL_MS,
  BEATEN_LASTS_MS,
  TOLL_LASTS_MS,
  RAIDED_FROM,
  RAID_WARNING_MS,
  REACHES,
  SACK_MS,
  SACK_GAP_MS,
  FIRST_RAIDERS,
  HOME_RAIDERS,
  isBeginners,
  HEAD_START_MS,
  QUICK_PACE,
  hasHeadStart,
  drawnBy,
  friendsOf,
  hardened,
  haulFrom,
  helpFor,
  patrolSize,
  prizeOf,
  putsOff,
  reachFrom,
  remnantFor,
  sackGap,
  HUNGER_MS,
  HUNGER_TRUST,
  QUIET_MS,
  SEND_PRICE,
  SENT_FROM,
  quietPrice,
  type Deal,
  type Raid,
  sackShare,
  sackStrength,
  gatherBand,
  bandOf,
  bandBounty,
  craftOfRaider,
  isRaider,
  levelsUp,
  raiderName,
  raised,
  DRAWN_RAIDERS,
  boldness,
  hazardOf,
  ambushFor,
  followersFor,
  RAIDERS,
  LET_DOWN_TRUST,
  NEAR_DEN_TRUST,
  PARTNER_GATHER_MS,
  PARTNER_LOAD,
  PARTNER_TRUST,
  PLEA_FROM,
  PLEA_GAP,
  PLEA_LOOT,
  PLEA_MS,
  PLEA_STEPS,
  PLEA_TRUST,
  PLEA_WARNING_MS,
  arePartners,
  mostPleas,
  mostTrust,
  pleaStrength,
  temptation,
  type Plea,
  AMBUSH_RAIDERS,
  CAPTAIN_FROM,
  FOLLOW_MS,
  TRAP_RADIUS,
  HAZARD_PRIZE,
  HAZARD_TEXT,
  type Hazard,
  type RaiderCraft,
  tollFor,
  trustOf,
  type Patrol,
  type PatrolAct,
  SHORT_UNTIL,
  empireUpkeep,
  fleetUpkeep,
  noCosts,
  paceWhen,
  storeTurns,
  sumCosts,
  upkeepAt,
  type Costs,
  type Resource,
  nextForRole,
  canSpare,
  wantsBattery,
  rolesAt,
  APPOINT_COST,
  START_LOYALTY,
  MAX_LOYALTY,
  WAVERING,
  CRUEL_STEPS,
  CRUEL_TRUST,
  DRIVEN_HUNGER,
  DRIVEN_YIELD,
  PRESSED_PAY,
  PRESS_TURNS,
  isCruel,
  tyrantAt,
  type Candidate,
  type CruelStrength,
  REWARD_COST,
  REWARD_LOYALTY,
  RANSOM,
  LOYALTY,
  LAST_WARNING_MS,
  DILEMMA_MS,
  DILEMMA_GAP,
  DILEMMAS,
  BUILDER_TIME,
  MARSHAL_TIME,
  MENDER_TIME,
  WAGER_WON,
  candidatesAt,
  courtTurn,
  dilemmasAt,
  governorsFor,
  moodAfter,
  type Choice,
  type DilemmaKind,
  type Governor,
  type GovernorAct,
  type GovernorStrength,
  type Role,
  SCAN_MS,
  hasSettlers,
  FIT_STOCK,
  FREIGHT_TRAVEL,
  LEAST_LOAD,
  LOAD_MS,
  LOOT_CAP,
  MS_PER_TRAVEL_HOUR,
  RAID_GAP_MS,
  RAID_MS,
  RETRY_MS,
  ROB_SHARE,
  UNLOAD_MS,
  addStock,
  berthOf,
  comingIn,
  isLaden,
  journeyAlong,
  loadFrom,
  pileAt,
  raidGap,
  raidersFor,
  shareOf,
  stockWords,
  supplyPath,
  totalOf,
  type Freighter,
  type Rigger,
  RIGGER_BOUNTY,
  RIGGER_CREDITS,
  RIGGER_TRAVEL,
  MOST_CREW,
  crewSpeed,
  isRising,
  manned,
  peopleBusy,
  peopleSpeed,
  rigLimit,
  rigPost,
  type Pile,
  MAX_GUARDS,
  MEND_MS,
  RAID_CREDITS,
  RAID_STOCK,
  RESOURCES,
  START_CREDITS,
  START_STOCK,
  STOCK_CAP,
  WORK_INFO,
  WORK_YIELDS,
  cacheOn,
  findOn,
  hiding,
  isKnown,
  richAt,
  unscanned,
  RAIDERS_EASE,
  cityGuards,
  cityLevels,
  cityPays,
  depotId,
  DRYDOCK_MEND,
  FORTRESS,
  FORTRESS_WORTH,
  ORBIT,
  RAID_STATION,
  RELAY_TIME,
  SENSOR_RAID,
  hasStation,
  isFortress,
  isStation,
  mostLevels,
  sameYard,
  yardFree,
  type StationKind,
  fleetLimit,
  inAction,
  isPlace,
  noStock,
  readDepot,
  resourcesAt,
  roomAt,
  roomTaken,
  hasPort,
  takesRoom,
  workPost,
  worldPost,
  scanBerth,
  scanReach,
  MOST_UNREST,
  REFUSES,
  REFUSES_RESCUER,
  RESISTS,
  RESTLESS_FROM,
  RISEN_HULL,
  RISEN_SETTLEMENT,
  CRUEL_CALMS,
  CRUEL_GROWS,
  GOVERNOR_GONE,
  RESISTANCE_BROKEN,
  RESISTANCE_FROM,
  RESISTANCE_WARNING_MS,
  RISING_MS,
  UNREST_EASES,
  helpersFor,
  hushOf,
  UNREST_BESIEGED,
  UNREST_EVERY_MS,
  UNREST_GROWS,
  UNREST_TAKEN,
  WORK_CALMS,
  besieged,
  denCrew,
  risesNow,
  settledWorlds,
  type Unrest,
  shortOf,
  stockAt,
  stockRefund,
  workKindsAt,
  workMs,
  workPrice,
  workersOf,
  workersUsed,
  yieldsOf,
  type Price,
  type Stock,
  type Work,
  type WorkKind,
  type Works,
  isGuard,
  systemDetail,
  type Scans,
  type StarSystem,
  UNDER_FIRE_MS,
  batteryPosts,
  repairCost,
  type Combatant,
  DEN_BOUNTY,
  FIELD_STEP_MS,
  Field,
  DEN_RAIDERS,
  RAIDER_RETURN_MS,
  SITE_INFO,
  outskirtsOf,
  REPAIR_DELAY_MS,
  REPAIR_RATE,
  FITS,
  FIT_IDS,
  FIT_PART,
  isKin,
  isPart,
  onPort,
  oneOf,
  partRoom,
  partsTaken,
  peopleBuild,
  priceAt,
  type PartKind,
  cancelRefund,
  economyOf,
  goodsAt,
  supplyLine,
  reserveShare,
  tradeShare,
  TENDER_SALVAGE,
  refitPrice,
  populationOf,
  startRank,
  wardenKindOf,
  wardenPosts,
  type FieldEvents,
  type Economy,
  type Fit,
  type Formation,
  type Goods,
  type SupplyLine,
  type FieldView,
  WARDENS,
  type WardenKind,
  type Odds,
  type Outskirts,
  type Wardens,
  type Raiders,
  raidersIn,
  ALLY_TRUST,
  CRAFT_GIFT,
  DEN_TRUST,
  GIFT_COST,
  GIFT_TRUST,
  GRUDGE_TRUST,
  RAIDER_TRUST,
  TRADE_SHARE,
  peopleOf,
  shipPrice,
  stanceAt,
  type People,
  type Stance,
  type Trust,
  CHRONICLE_SENT,
  chronicleFor,
  CLAIM_MS,
  COMPASS_TIME,
  AWAY_FILL,
  AWAY_SHARE,
  CREDIT_CAP,
  CROWN_RENOWN,
  type Build,
  type Population,
  MAX_DEFENCE,
  MAX_FLEET,
  PLAYER_COLORS,
  RELICS,
  RELOCATE_COST,
  RENOWN_BY_TIER,
  HELPER_RENOWN,
  MAX_STAYING,
  WRECK_SITE,
  SURVIVOR_SITE,
  SHARE_FROM,
  oneGreat,
  REFUGE_CREDITS,
  refugeAt,
  wreckWorth,
  type Wild,
  STOCKPILE_MS,
  WATCH_CYCLE_MS,
  buildRouteGraph,
  cleanName,
  creditsAt,
  fortifyCost,
  paced,
  planJourney,
  redirectJourney,
  battleWinner,
  fleetText,
  defend,
  settleBattle,
  slipsPast,
  turnBack,
  type Force,
  type Journey,
  relicKind,
  ECHO,
  ECHO_CHANCE,
  type EchoSource,
  CROSSING_MS,
  KEEPERS_KEPT,
  LANTERN_STEPS,
  LORE_PARTS,
  LORE_RENOWN,
  LORE_TRIM,
  createRng,
  fleetLog,
  hasLog,
  hashString,
  type LogSubject,
  logText,
  logWriter,
  type Rng,
  type Voice,
  type Lore,
  RELIC_AWAKE_MS,
  RELIC_REST_MS,
  STUDY_MS,
  echoOf,
  isAwake,
  knowsAll,
  loreOf,
  readableAt,
  relicPost,
  relicSites,
  relicWielder,
  riftReachesAt,
  siegeEndsAt,
  AWAY_GAP,
  awayNotice,
  callingName,
  callingsOf,
  withEntry,
  type Deed,
  type LogEntry,
  type LogTone,
  type Snapshot,
  BREAKER,
  AWAY_TIDE_MS,
  LANDFALL_LIMIT_MS,
  RIPPLE_AFTER_MS,
  RIPPLE_CLEAR_MS,
  RIPPLE_GATHER_MS,
  RIPPLE_SYSTEMS,
  RIPPLE_WARNING_MS,
  TIDE_GRACE_MS,
  TIDE_IDLE_MS,
  WARNING_MS,
  breakerMuster,
  breakersFor,
  breakersForWorld,
  overrunOn,
  LEFT_TRUST,
  darkCity,
  darkPlea,
  hiddenAt,
  hides,
  planHidden,
  type Hidden,
  planOverrun,
  WILD_SHARE,
  holdAgainst,
  inWords,
  planTide,
  rhythmOf,
  tideRegion,
  strikeOn,
  supplyTree,
  travelHoursFrom,
  type Battle,
  type ChronicleEntry,
  type ChronicleKind,
  type ErrorCode,
  type GalaxyData,
  type Holding,
  type Order,
  type Player,
  type Relic,
  type RelicPower,
  type Livery,
  DEFAULT_LIVERY,
  liveryBar,
  type Rift,
  type Strike,
  type Tide,
  type TideRhythm,
  type RouteGraph,
  type Ship,
  ARK_CREDITS,
  detour,
  fadeSooner,
  guardedBy,
  hopHours,
  isSignal,
  isStronghold,
  joinPrice,
  lostFit,
  priceText,
  ADRIFT,
  COURIER,
  DOOR,
  DOOR_KEEPS,
  EXPECTED,
  MARKET_CHARTS,
  POST_HEARS,
  RIVALS,
  SEQUEL_MS,
  SIGNAL_VARIETY,
  TALKING_SIGNALS,
  adriftAt,
  changedInto,
  doorFate,
  lastName,
  marketAt,
  rivalsAt,
  type Offer,
  type Reply,
  type Sequel,
  type SequelKind,
  type SignalKind,
  type Talk,
  mostSignals,
  MUSTER_CREDITS,
  MUSTER_CREW,
  MUSTER_STOCK,
  type Reading,
  REMNANT,
  signalAhead,
  signalAt,
  signalHeart,
  signalPlan,
  MAX_LEVEL,
  SIGNAL_GAP,
  SIGNAL_INFO,
  FLAGSHIP_CREDITS,
  FLAGSHIP_MS,
  GATE_LANE,
  GREAT_ID,
  GREAT_BATTLE,
  GREAT_INFO,
  GREAT_USES,
  PARTS,
  PART_CREDITS,
  PART_MS,
  RAID_GREAT,
  RING_HULL,
  RING_ID,
  gateWorks,
  greatHull,
  greatInAction,
  greatPost,
  hasGreatCity,
  isFinished,
  isGreat,
  materialsFrom,
  newGreatWork,
  shipsWorth,
  stillNeeded,
  underLight,
  withGates,
  type GreatKind,
  type GreatWork,
  SIGNAL_KINDS,
  SIGNAL_LINGER_MS,
  SIGNAL_MS,
  type Signal,
  STARVE_MS,
  starvers,
  VAULT_STOCK,
  warlordsFortress,
} from '@galaxy/shared';
import type { Place, Sight } from './bots.ts';
import { Characters, wouldOffer, type Draft } from './characters.ts';
import { Logins, hashToken } from './logins.ts';
import { Story, readFound } from './story.ts';
import { CHRONICLE_KEPT, DEEDS_KEPT, PAST_KEPT, noTroubles, type Turn, type Account, type Damage, type SavedDeal, type SavedOutskirts, type SavedSignal, type SavedUnrest, type SavedEntry, type SavedLog, type Saved, type SavedPirate, type SavedRift, type Store, type TideFight } from './store.ts';

export type Outcome = { ok: true } | { ok: false; code: ErrorCode; message: string };

/** What changed since the last delta. */
export interface Delta {
  /** What battles have left in a system, where there is any more of it. */
  battlefields?: Battlefield[];
  /** The season, when anything about it has changed. */
  season?: Season;
  governors?: Governor[];
  /** Ids of governors who serve nobody any more. */
  resigned?: string[];
  unrest?: Unrest[];
  works?: Works[];
  /** Great works that have changed, and the systems of ones there are no more. */
  greats?: GreatWork[];
  dismantled?: string[];
  freighters?: Freighter[];
  /** Ids of freighters there are no more. */
  retired?: string[];
  riggers?: Rigger[];
  /** Ids of Riggers there are no more. */
  scrapped?: string[];
  /** What waits in systems to be carried off, where that is no longer what it was going to be. */
  piles?: Pile[];
  /** Signals that have appeared or will fade sooner, and the ids of ones that have faded. */
  signals?: Signal[];
  faded?: string[];
  pleas?: Plea[];
  answered?: string[];
  players?: Player[];
  /** Ids of players who are no longer in the galaxy. */
  left?: string[];
  ships?: Ship[];
  /** Ships whose building has begun. */
  builds?: Build[];
  /** Ids of ships that were being built and are now finished or lost. */
  unbuilt?: string[];
  holdings?: Holding[];
  /** Ids of ships that no longer exist. */
  gone?: string[];
  battles?: Battle[];
  /** Rifts that have just opened. */
  rifts?: Rift[];
  /** Ids of rifts that have finished spreading. */
  healed?: string[];
  /** Systems that no longer have a holder. */
  freed?: string[];
  /** The Tide, when anything about it but its progress has changed. */
  tide?: Tide;
  /** Relics that have moved, been taken aboard or been set down. */
  relics?: Relic[];
  /** Wild systems that have become so or changed, and ones with nothing wild left about them. */
  wild?: Wild[];
  tamed?: string[];
  /** New entries in the chronicle, oldest first. */
  chronicle?: ChronicleEntry[];
  /** Systems whose count of wardens has changed. */
  wardens?: Wardens[];
  /** Systems whose count of raiders has. */
  raiders?: Raiders[];
}

/** A rift with the order in which it reaches each system. */
interface OpenRift extends SavedRift {
  queue: { system: string; at: number }[];
}

const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
const publicSignal = ({ id, gx, gy, base, startedAt, until }: Signal): Signal => ({ id, gx, gy, base, startedAt, until });
const publicRift = ({ id, by, with: other, origin, at }: Rift): Rift => ({ id, by, with: other, origin, at });

const newId = (prefix: string) => `${prefix}_${randomBytes(6).toString('hex')}`;
/** Ship ids start with the time they were made, so sorting by id lists a fleet oldest first. */
/** How long a ship that has broken off a battle lets enemies fly past it, at pace 1. */
const SHAKEN_MS = 20_000;
/** How often the server notes who is here, and clears out pilots who have been away too long. */
const ROLL_CALL_MS = 60_000;
/** How long a pilot who never gave an order is kept, if pilots who did are kept longer. */
export const IDLER_MS = 2 * 86_400_000;
/** How often what ships have been through is saved. A crash loses no more of it than this. */
const DAMAGE_MS = 2000;
/** How often the damage batteries are taking is saved and sent out. */
const WEAR_MS = 1000;
/** How many of the systems nearest to a derelict a log in it may tell of. */
const LOG_TELLS_OF = 10;
/** How often Riggers who could not get to what is waiting for them try again, in real time. */
const RIGS_EVERY_MS = 5000;
/** How long before a freighter that has been robbed at home comes back in, in real time. */
const FLED_MS = 8000;
/** How far clear of either end of a hop ships sent after a freighter aim to meet it. */
const MEET_MS = 100;
const newShipId = (t: number) => `s_${Math.floor(t).toString(36).padStart(9, '0')}${randomBytes(4).toString('hex')}`;
const fail = (code: ErrorCode, message: string): Outcome => ({ ok: false, code, message });

/**
 * The game itself: every player, ship, alliance and held system, and the only code
 * allowed to change them. It knows nothing about sockets, so tests can drive
 * it directly. Every public method ends by reporting what it changed.
 */
const lowerFirst = (text: string): string => text.charAt(0).toLowerCase() + text.slice(1);
/** What to call those of the dead who were nobody's. */
const FALLEN_NAMES: Record<Exclude<Fallen, object>, string> = { wardens: 'wardens', raiders: 'raiders', tide: 'the Tide', patrol: 'a patrol', rebels: 'rebels' };
const upperFirst = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** How often systems with a role are looked over. Not stretched: it is only how soon they notice. */
const ROLES_EVERY_MS = 1000;
/** What of a patrol is for everyone to know. */
/** What is told of a raid: not who paid for it. */
const publicRaid = ({ paid: _, ...raid }: Raid): Raid => ({ ...raid, ...(raid.band && { band: [...raid.band] }) });
const publicPatrol = ({ owner, system, region, left, size, toll, until, fighting }: Patrol): Patrol => ({ owner, system, region, left, size, toll, until, fighting });
const INSIDE = 'That ship has gone in at the door.';
const STOPPED = 'A patrol has stopped those ships. Pay its toll, turn back or fight it first.';

/** The least a freighter sets out to a great work with, unless that is all that is needed. */
const SUPPLY_LOAD = 60;

/** What to make of something a player is told, for their log. */
interface Note {
  /** What kind of news it is, where only the latest of a kind is worth keeping. Its own words, otherwise. */
  topic?: string;
  /** Where it happened, to go and see. */
  system?: string | null;
  tone?: LogTone;
  /** Whether it belongs in the log even if they were there to see it. */
  log?: boolean;
}

/** Whether a fleet flying in would see off the one it meets, if only by going down with it. */
const beats = (coming: readonly Fighter[], there: readonly Fighter[]): boolean => {
  const { left, a } = settleBattle(there, coming, 'b');
  return a.fled || !there.some(({ id }) => left.has(id));
};

/** Ships that have to leave a system choose between this many of the nearest where they are safe. */
const REFUGES = 4;

/** Ships told to relieve gather before they fly to a siege that has longer than this to go. */
const MUSTER_TIME_MS = 60 * 60_000;

/** Parts of the game that can be left out, or are still being tried. */
export interface Extras {
  /** Peoples ask for help against raiders, and pilots are shown what goes on near them in one place. */
  dispatches?: boolean;
  /** What is still being tried out: people who get away from the Tide, and observatories. */
  prototypes?: boolean;
}

/** Coming back this soon after leaving is loading the page again, and not an absence. */
const REFRESH_MS = 60_000;

/** An entry as its player sees it. */
const shownEntry = ({ topic: _, ...entry }: SavedEntry): LogEntry => entry;


export class World {
  /** Called with each batch of changes, for sending on to connected players. */
  onDelta: (delta: Delta) => void = () => {};
  /** Called for each player watching a system, with what they see of its field, each time it moves on. */
  onField: (system: string, view: FieldView, playerId: string) => void = () => {};
  /** Called with something that has happened to one player alone, in words. */
  onNews: (playerId: string, text: string) => void = () => {};
  /** Something written in the log of a player who is here. */
  onLog: (playerId: string, entry: LogEntry) => void = () => {};
  /** Called when what a system's people think of a player has changed. */
  onTrust: (playerId: string, trust: Trust) => void = () => {};
  /** Called when a player finds out what a signal is. */
  onReading: (playerId: string, reading: Reading) => void = () => {};
  /** Tells a player where the next Tide will come from, or that they no longer know. */
  onForesight: (playerId: string, origin: string | null) => void = () => {};
  /** Called with each fragment of the story a player comes to know, and the name of whoever gave it to them. */
  onFound: (playerId: string, fragment: number, from: string | null) => void = () => {};
  /** Called once, when it is time for the next galaxy: see turnOver(). */
  onTurn: () => void = () => {};
  /** Called once when a player watching a system can no longer see into it. */
  onUnseen: (playerId: string, system: string) => void = () => {};
  /** Called when what a player alone knows of pirates has changed. */
  onPiracy: (playerId: string, piracy: Piracy) => void = () => {};
  /** Called when what a player's cutters know of a system's worlds has changed, or a scan has begun or stopped. */
  onScans: (playerId: string, scans: Scans) => void = () => {};
  onDeals: (playerId: string, deals: Deal[]) => void = () => {};
  /** What a player knows of a relic's story has changed, or what they are reading of it. */
  onLore: (playerId: string, lore: Lore) => void = () => {};
  /** One of the characters has written to a player, or a letter they have has changed. */
  onLetter: (playerId: string, letter: Letter) => void = () => {};
  /** What one of the characters thinks of a player has changed. */
  onRegard: (playerId: string, regard: Regard) => void = () => {};
  /** Set by whoever owns the connections, to show a player a log they have found. */
  onVoice: (playerId: string, voice: Voice) => void = () => {};
  /** How much slower than the quick game this one runs; see the shared rules. */
  readonly pace: number;
  /** Whether free systems are guarded by wardens and ships are flown by hand round them. */
  readonly natives: boolean;
  private readonly dangers: boolean;
  private readonly seed: number;
  /** Wardens left at systems where that is not what the map seeds. */
  private readonly wardensLeft = new Map<string, number>();
  /** The people of each system asked about so far. */
  private readonly peoples = new Map<string, People>();
  /** What peoples think of each player, by player and then system, where that is not what the map seeds. */
  private readonly trust = new Map<string, Map<string, number>>();
  /** The systems pirates have their dens in, and whose each is. Raiders leave everyone listed second alone: pirates, with a den or without. */
  private readonly lairs = new Map<string, string>();
  private readonly pirates = new Set<string>();
  /** Set when what some player knows of pirates may have changed, and what each was last told. */
  private piracyStale = false;
  private readonly piracyTold = new Map<string, string>();
  /** Whether each pirate's ship could be seen by those who do not know their den, when that was last looked at. */
  private readonly inSight = new Map<string, boolean>();
  /** What has happened to players who are away. */
  private readonly logs = new Map<string, SavedLog>();
  /** What players are to be told once it is saved. */
  private readonly tellings: (() => void)[] = [];
  /** Where each player's supply comes from; see `feeds`. */
  private readonly hubs = new Map<string, string[]>();
  /** The space round each system where something is going on or someone is watching. */
  private readonly fields = new Map<string, Field>();
  /** What players have changed in each system's outskirts, and what each has found there, by `player|system`. */
  private readonly outskirts = new Map<string, SavedOutskirts>();
  private readonly charts = new Map<string, number[]>();
  /** Systems the Tide has taken, while there is still something wild about them. */
  private readonly wild = new Map<string, Wild>();
  /** Systems that are restless or have risen, or have been besieged into peace and are still free, and when the restless are next looked over. */
  private readonly unrest = new Map<string, SavedUnrest>();
  private unrestDue = 0;
  /** The systems a cruel governor runs, and whether they are of use there just now, as far as has been reckoned with. */
  private ruled = new Map<string, string>();
  /** Pilots who have lost a ship to the breakers now at a system. */
  private readonly fallen = new Map<string, Set<string>>();
  /** What the map seeds in the outskirts of each system asked about so far. */
  private readonly plans = new Map<string, Outskirts>();
  private readonly systems = new Map<string, StarSystem>();
  private readonly regionName = new Map<string, string>();
  /** What is built in each system where anything is or has been. */
  private readonly works = new Map<string, Works>();
  /** Every great work, by its system. */
  private readonly greats = new Map<string, GreatWork>();
  /** The route graph with the gates each player has the use of, and which those are. */
  private readonly graphs = new Map<string, { key: string; graph: RouteGraph }>();
  /** Every freighter, by id, and what waits in systems to be carried off. */
  private readonly freighters = new Map<string, Freighter>();
  private readonly riggers = new Map<string, Rigger>();
  /** Set when a Rigger may have something to do, or no longer. */
  private rigsStale = true;
  /** When any who could not be sent are next tried again. */
  private rigsDue = 0;
  /** Signals there are now, what is at each that someone has been to, and when the next one appears. */
  private readonly signals = new Map<string, SavedSignal>();
  private readonly camps = new Map<string, Field>();
  private signalDue = Infinity;
  /** The kinds of the last few, so that none comes round again too soon. */
  private readonly lately: SignalKind[] = [];
  /** What is still to come of what players chose at signals, and what each has last been told that they can choose. */
  private readonly sequels = new Map<string, Sequel>();
  private readonly said = new Map<string, string>();
  /** Peoples who ask for help against raiders, by their system, and when the next do. */
  private readonly pleas = new Map<string, Plea>();
  private pleaDue = Infinity;
  readonly prototypes: boolean;
  /** Where each who shares an observatory's view has been told that the next Tide comes from. */
  private readonly foretold = new Map<string, string>();
  /** Whether there are dispatches: see pleas.ts for what that adds to the game itself. */
  readonly dispatches: boolean;
  /** The story of this season, or null in a game without one, and what its fragments say here. */
  private readonly story: Story | null;
  private readonly fragments: Fragment[] = [];
  private seasonChanged = false;
  private turning = false;
  /** When sensor arrays next listen for them. */
  private listenDue = 0;
  /** Systems that were a warlord's to begin with. */
  private readonly strongholds = new Set<string>();
  /** Systems whose wardens are being starved out, by whom, and when the next gives up. */
  private readonly starving = new Map<string, { owner: string; at: number }>();
  private readonly piles = new Map<string, Pile>();
  /** Everyone who runs a system for a player, waits to, or is held captive. */
  private readonly governors = new Map<string, Governor>();
  /** When each player's governors next have something to ask, and what the last of it was. */
  private readonly dilemmaDue = new Map<string, number>();
  private readonly lastDilemma = new Map<string, DilemmaKind>();
  /** When systems with a role are next looked over. */
  private rolesDue = 0;
  /** For each player, the way supply takes to every system it reaches: from their capital, and from the Lantern if they have it. */
  private readonly feeds = new Map<string, Map<string, string | null>[]>();
  /** Set when a freighter may have to be made, retired or accompanied. */
  private freightStale = false;
  /** The worlds each player has scanned, as `player|system`, and the scan each has under way. */
  private readonly surveys = new Map<string, number[]>();
  /** What players have agreed with the raiders of dens, as `player|system`. */
  private readonly deals = new Map<string, SavedDeal>();
  /** What battles have left in systems, by system. */
  private readonly battlefields = new Map<string, Battlefield>();
  /** What the battles going on have cost so far, by system, and who has had ships in them: not saved. */
  private readonly tolls = new Map<string, { lost: number; pilots: number; x: number; y: number; known: number; who: Set<string>; fought: Set<string>; at: number }>();
  /** What the characters think of everyone, and the letters they have written: see characters.ts. */
  private readonly characters: Characters;
  /** What pilots played by the computer were about when the game was last saved, by pilot. */
  private readonly minds = new Map<string, unknown>();
  /** How long the server was down before this. */
  readonly downFor: number;
  /** Dens whose raiders have nothing to live on, because of whom, and when the next of them goes. */
  private readonly hungry = new Map<string, { owner: string; at: number }>();
  /** Which parts of a relic's story each player knows, by the two together. */
  private readonly lore = new Map<string, number[]>();
  /** What players are reading on a relic, by the two together. */
  private readonly studying = new Map<string, { part: number; doneAt: number }>();
  /** Who has each relic, as far as its list of keepers goes. */
  private readonly keeping = new Map<RelicPower, string | null>();
  private readonly scanning = new Map<string, { system: string; body: number; doneAt: number | null; ship: string; on: boolean }>();
  /** Players who were last sent what they see of systems they are watching, and which those are. */
  private readonly sighted = new Map<string, Set<string>>();
  /** The system each player is watching, on each device they have open. */
  private readonly viewing = new Map<string, Map<string, string>>();
  /** Damaged ships outside any field: their hull, and when it was last hit. */
  private readonly hulls = new Map<string, { hull: number; at: number }>();
  /** Ships that broke off a battle, and when they are fit to blockade again. */
  private readonly shaken = new Map<string, number>();
  /** Where what was left of a player's ships has just gone from a battle they broke off, by the player and where it was. Null if only to the edge. */
  private readonly fellBack = new Map<string, string | null>();
  /** The state each ship is saved in, for ships that are not simply whole, and when that is next looked over. */
  private readonly savedDamage = new Map<string, Omit<Damage, 'ship'>>();
  private damageDue = 0;
  private rollCallDue = 0;
  /** How long pilots are kept after they were last here, or null to keep them for good. Time the server is down does not count. */
  keepFor: number | null = null;
  /** Called when a player who is connected has been removed. */
  onRemoved: (playerId: string) => void = () => {};
  /** Convoys formed so far, to tell them apart. */
  private convoys = 0;
  /** The time fields have been played out to. */
  private fieldClock = 0;

  private readonly graph: RouteGraph;
  private readonly store: Store;
  private readonly now: () => number;
  private readonly random: () => number;
  private readonly tierOf = new Map<string, number>();
  private readonly systemName = new Map<string, string>();
  private readonly economy = new Map<string, Economy | null>();
  private readonly population = new Map<string, Population>();
  /** Free systems a new pilot might start at, in groups, the best first. */
  private readonly starts: string[][];
  private readonly wardenKind = new Map<string, WardenKind>();
  /** The systems each player's capital supplies, and what the economies on that supply line give them. */
  private readonly networks = new Map<string, SupplyLine>();
  /** The latest of the galaxy's history, oldest first. */
  private chronicle: ChronicleEntry[] = [];
  private readonly accounts = new Map<string, Account>();
  /** Which browsers open which pilot, and the names and passwords pilots are saved under. */
  readonly logins: Logins;
  private readonly deeds: AdminDeed[];
  private readonly ships = new Map<string, Ship>();
  /** Ships being built, by the id each will have. */
  private readonly builds = new Map<string, Build>();
  /** System id to the id of the player who holds it. */
  private readonly holdings = new Map<string, string>();
  /**
   * The hull left to each battery of held systems, one for each defence level;
   * systems with none are not listed. While batteries are being fired on, their
   * field knows better: this follows it about once a second. See gunsAt().
   */
  private readonly defences = new Map<string, number[]>();
  /** Systems whose batteries have taken damage not yet recorded here, and when it is due. */
  private readonly wear = new Map<string, number>();
  /** Systems cut off from their holder's capital, and when their reserves run out. */
  private readonly darkAt = new Map<string, number>();
  /** Cut-off systems whose reserves have run out. They earn nothing. */
  private readonly dark = new Set<string>();
  /** Set when something that supply depends on has changed since it was last worked out. */
  private supplyStale = false;
  /** Set when a siege has begun or a ship has come free, so relief may need sending. */
  private reliefStale = false;
  /** Set when who is docked where, or who is hostile to whom, has changed, so claims may need starting or stopping. */
  private claimsStale = false;
  /** Alliances that are breaking, by id, and the id of the one between each pair of players. */
  private readonly rifts = new Map<string, OpenRift>();
  private readonly riftOf = new Map<string, string>();
  /** Every relic on this map, by its power. Tiny maps have none. */
  private readonly relics = new Map<RelicPower, Relic>();
  /** The Tide coming or under way, and how much slower than the quick one it runs. */
  private tide!: Tide;
  private rhythm: TideRhythm;
  /** Whether there are no Tides, and how many breakers come as a share of the usual. */
  private tideOff = false;
  /** When a pilot last did anything, for a Tide that keeps time by play. */
  private stirredAt = -Infinity;
  private tideStrength = 1;
  /** Systems where breakers have come in and are being fought by hand: when that is cut short, and the batteries there were before. */
  private readonly live = new Map<string, { until: number; stood: number[] }>();
  /** The batteries that stood before a fight with the Tide which a restart cut short, by system. */
  private readonly stoodBefore = new Map<string, number[]>();
  private tideChanged = false;
  /** The moment being played out: the time of the event in hand, or of the call. */
  private clock = 0;
  /** How many things the last tick had to play out, and when the oldest of them was due. */
  caughtUp = { events: 0, since: 0 };
  /** Travel hours from a system to every other, worked out once per system asked about. */
  private readonly hoursFrom = new Map<string, Float64Array>();
  /** Credits per second each player earns from the systems they hold that are not dark. */
  private readonly income = new Map<string, number>();
  /** Resources each player gets each second, less what they use up. */
  private readonly output = new Map<string, Stock>();
  /** The resources each player has run out of. */
  private readonly short = new Map<string, readonly Resource[]>();
  /** Peoples under attack who have called for help: against whom, how many ships are still to come, when the next is there, and since when nobody has been there to fight. */
  private readonly help = new Map<string, { against: string; left: number; at: number; quiet: number | null }>();
  /** Systems raiders hold to which those from elsewhere have been drawn. */
  private readonly roused = new Set<string>();
  /** How many ships and batteries each player's income was last worked out for. */
  private readonly kept = new Map<string, number>();
  /** Open connections per player; someone with two tabs open counts twice. */
  private readonly connections = new Map<string, number>();
  /** What has changed since the last delta went out. */
  /** Systems whose fortress the Tide has destroyed in a fight still going on. */
  private readonly shattered = new Set<string>();
  private touched = { players: new Set<string>(), ships: new Set<string>(), builds: new Set<string>(), unbuilt: [] as string[], holdings: new Set<string>(), gone: [] as string[], battles: [] as Battle[], rifts: [] as Rift[], healed: [] as string[], relics: new Set<RelicPower>(), chronicle: [] as ChronicleEntry[], wardens: new Set<string>(), raiders: new Set<string>(), unrest: new Set<string>(), wild: new Set<string>(), works: new Set<string>(), greats: new Set<string>(), dismantled: [] as string[], freighters: new Set<string>(), retired: [] as string[], riggers: new Set<string>(), scrapped: [] as string[], piles: new Set<string>(), left: [] as string[], signals: new Set<string>(), faded: [] as string[], pleas: new Set<string>(), answered: [] as string[], governors: new Set<string>(), resigned: [] as string[], battlefields: new Set<string>() };

  /**
   * `tides` is false for a game without the Tide, true for one where it keeps
   * the game's pace, or a pace of its own. `dangers` is whether it gets worse
   * further from home, with patrols on the way, and raiders go for what is built.
   * `story` is whether there is one to uncover, and then an end to the season: true for the usual
   * eight weeks at the most, a number of milliseconds for so long, and null for as long as it takes.
   */
  constructor(galaxy: GalaxyData, store: Store, now: () => number = Date.now, random: () => number = Math.random, pace = 1, tides: boolean | number | TideRhythm = true, relics = true, natives = false, signals = false, dangers = false, story: boolean | number | null = false, extras: Extras = {}) {
    this.pace = pace > 0 ? pace : 1;
    this.rhythm = typeof tides === 'object' ? tides : rhythmOf(typeof tides === 'number' ? tides : this.pace);
    this.natives = natives;
    this.dangers = natives && dangers;
    this.dispatches = this.dangers && extras.dispatches === true;
    this.prototypes = natives && extras.prototypes === true;
    this.seed = galaxy.seed;
    this.graph = buildRouteGraph(galaxy);
    this.store = store;
    this.now = now;
    this.random = random;
    for (const region of galaxy.regions) this.regionName.set(region.id, region.name);
    for (const system of galaxy.systems) {
      this.tierOf.set(system.id, system.tier);
      this.systemName.set(system.id, system.name);
      this.economy.set(system.id, economyOf(system));
      this.wardenKind.set(system.id, wardenKindOf(system));
      this.population.set(system.id, natives ? guardedBy(galaxy.seed, system) : populationOf(system));
      if (natives && isStronghold(galaxy.seed, system)) this.strongholds.add(system.id);
      this.systems.set(system.id, system);
    }
    // By how many live there first, so that everyone starts out earning the same, and then by prominence.
    const groups = new Map<number, string[]>();
    for (const system of galaxy.systems) {
      const rank = startRank(this.population.get(system.id)!, natives ? resourcesAt(galaxy.seed, system).length : null) * 10 + system.tier;
      groups.set(rank, [...(groups.get(rank) ?? []), system.id]);
    }
    this.starts = [...groups].sort(([a], [b]) => a - b).map(([, systems]) => systems);

    const saved = store.load();
    this.chronicle = saved.chronicle;
    for (const { system, left } of saved.wardens) {
      // A save from before population decided how many there are may count more than there now can be.
      if (this.tierOf.has(system)) this.wardensLeft.set(system, Math.min(this.population.get(system)!.wardens, Math.max(0, Math.floor(left))));
    }
    for (const wild of saved.wild) {
      if (this.tierOf.has(wild.system)) this.wild.set(wild.system, wild);
    }
    for (const outskirts of saved.outskirts) {
      if (this.tierOf.has(outskirts.system)) this.outskirts.set(outskirts.system, outskirts);
    }
    for (const { system, works: list, guards, returnsAt, role } of saved.works) {
      if (!this.systems.has(system)) continue;
      const detail = systemDetail(this.seed, this.systems.get(system)!);
      const works = list.filter((work) => isPlace(detail, work.body));
      // A save from when there were colonies may have more wardens than what they have become puts up.
      this.works.set(system, { system, works, guards: Math.min(guards, cityGuards(works)), returnsAt, ...(role && { role }) });
    }
    // Nobody could be here while the server was down, so that does not count as being away.
    const down = saved.aliveAt === null ? 0 : Math.max(0, now() - saved.aliveAt);
    this.downFor = down;
    this.story = natives && story !== false ? new Story(saved.story, galaxy.seed, this.pace, now(), story === true ? SEASON_MS : story, saved.story?.pausedAt === undefined ? down : Math.max(0, now() - saved.story.pausedAt)) : null;
    // A season that had begun waits while the game is run without them.
    if (!this.story && saved.story && saved.story.pausedAt === undefined) this.store.saveStory({ ...saved.story, pausedAt: saved.aliveAt ?? now() });
    if (this.story) {
      delete this.story.state.pausedAt;
      const { season, found } = this.story.state;
      // Nor is any of it left with those who would only keep it: see appear().
      const people = saved.accounts.filter(({ bot }) => !bot).map(({ id }) => id);
      this.story.state.found = readFound(found, new Set(people));
      for (const { id, bot } of saved.accounts) if (bot) delete this.story.state.seen[id];
      this.fragments.push(...storyOf(galaxy, season.after));
      if (season.after === 'break') tides = false;
      if (season.after === 'harness') season.home ??= this.heartHome();
    }
    for (const signal of saved.signals) {
      // The Heart waited too: see delayHeart().
      if ((signal.kind === 'heart' ? this.story?.season.heart?.signal === signal.id : signals && signal.until > now()) && this.tierOf.has(signal.base)) this.signals.set(signal.id, signal);
      else this.store.deleteSignal(signal.id);
    }
    if (signals) this.signalDue = now() + this.signalGap();
    if (this.dispatches) this.pleaDue = now() + this.pleaGap();
    for (const plea of saved.pleas) {
      if (this.dispatches && this.tierOf.has(plea.system) && this.tierOf.has(plea.from)) this.pleas.set(plea.system, plea);
      else this.store.deletePlea(plea.system);
    }
    this.lately.push(...[...this.signals.values()].map(({ kind }) => kind).filter((kind) => kind !== 'heart'));
    for (const sequel of saved.sequels) this.sequels.set(sequel.id, sequel);
    for (const pile of saved.piles) if (this.systems.has(pile.system)) this.piles.set(pile.system, pile);
    for (const { player, entries, count, left } of saved.logs) this.logs.set(player, { entries, count, left });
    for (const { player, system, bodies } of saved.surveys) this.surveys.set(`${player}|${system}`, bodies);
    for (const deal of saved.deals) if (this.systems.has(deal.system)) this.deals.set(`${deal.player}|${deal.system}`, { ...deal, until: deal.until === 0 ? 0 : deal.until + down });
    for (const field of saved.battlefields) if (this.systems.has(field.system)) this.battlefields.set(field.system, field);
    for (const { player, relic, parts } of saved.lore) this.lore.set(`${player}|${relic}`, parts);
    for (const { player, system, found } of saved.charts) this.charts.set(`${player}|${system}`, found);
    for (const { player, system, trust } of saved.trust) {
      if (this.tierOf.has(system)) this.trustsOf(player).set(system, trust);
    }
    this.store.saveAlive(now());
    for (const account of saved.accounts) {
      account.seenAt = Math.min(now(), account.seenAt + down);
      account.raidDue += down;
      this.putOff(account, down);
      if (account.pirate) account.pirate.readyAt += down;
      // Some of the computer's pilots are somebody. Those from before they were keep what they have, and become who they are called.
      const who = account.bot && !account.character ? characterNamed(account.name) : null;
      if (who && !saved.accounts.some(({ character }) => character === who)) Object.assign(account, { character: who, bot: CHARACTERS[who].kind, color: CHARACTERS[who].color, livery: { ...CHARACTERS[who].livery } });
      // Saved at once, with the time below, or the next restart would take the time down for time away.
      this.store.saveAccount(account);
      this.accounts.set(account.id, account);
    }
    this.logins = new Logins(store, saved, now);
    this.deeds = saved.deeds;
    for (const { player, mind } of saved.minds) this.minds.set(player, mind);
    this.characters = this.cast(saved, down);
    // Pilots from before there were keys, or from an older version of the game, have the one they first came with.
    for (const { id, tokenHash } of saved.accounts) if (!this.logins.hasKey(id) && this.logins.nameOf(id) === null) this.logins.add(tokenHash, id);
    // An alliance counts only if both sides have it; an offer only if they are not yet allied.
    const mutual = new Map(saved.accounts.map((a) => [a.id, a.allies.filter((id) => id !== a.id && this.accounts.get(id)?.allies.includes(a.id))]));
    for (const account of this.accounts.values()) {
      account.allies = mutual.get(account.id)!;
      account.offers = account.offers.filter((id) => id !== account.id && this.accounts.has(id) && !account.allies.includes(id));
    }
    for (const { system, owner, defence, hulls, darkAt } of saved.holdings) {
      const account = this.accounts.get(owner);
      if (!this.tierOf.has(system) || !account) continue;
      this.holdings.set(system, owner);
      const batteries = Array.from({ length: Math.min(MAX_DEFENCE, Math.floor(defence)) }, (_, i) => Math.min(BATTERY.hull, Math.max(1, hulls?.[i] ?? BATTERY.hull)));
      if (batteries.length > 0) this.defences.set(system, batteries);
      if (darkAt === null) continue;
      this.darkAt.set(system, darkAt);
      // Going dark counts the holder's credits up to that moment, so if they
      // were counted at or after it, it has already happened.
      if (account.asOf >= darkAt) this.dark.add(system);
    }
    for (const unrest of saved.unrest) {
      // Worlds that have risen are nobody's.
      const sound = this.dangers && this.tierOf.has(unrest.system) && !(unrest.worlds && this.holdings.has(unrest.system));
      if (sound) this.unrest.set(unrest.system, unrest.worlds ? unrest : { ...unrest, risesAt: null });
      else this.store.deleteUnrest(unrest.system);
    }
    for (const account of this.accounts.values()) {
      // A capital the player no longer holds is no capital. One that was lost stays lost
      // across a restart: its owner plants the next one themselves.
      if (account.capital !== null && this.holdings.get(account.capital) !== account.id) {
        account.capital = null;
        this.store.saveAccount(account);
      }
      if (!account.pirate) continue;
      this.pirates.add(account.id);
      const { den } = account.pirate;
      if (den === null) continue;
      if (natives && this.tierOf.has(den) && this.denAt(den) !== null && !this.holdings.has(den) && !this.lairs.has(den)) this.lairs.set(den, account.id);
      else {
        account.pirate.den = null;
        this.store.saveAccount(account);
      }
    }
    for (const governor of saved.governors) {
      if (!natives || !this.accounts.has(governor.owner) || (governor.captor !== null && !this.accounts.has(governor.captor))) {
        this.store.deleteGovernor(governor.id);
        continue;
      }
      if (governor.at !== null && this.holdings.get(governor.at) !== governor.owner) governor.at = null;
      // Nobody could answer them while the server was down.
      if (governor.dilemma) governor.dilemma.until += down;
      if (governor.leavesAt !== null) governor.leavesAt += down;
      this.governors.set(governor.id, governor);
      this.store.saveGovernor(governor);
    }
    for (const great of saved.greats) {
      if (natives && this.systems.has(great.system) && (!great.to || this.systems.has(great.to.system))) this.greats.set(great.system, great);
      else this.store.deleteGreat(great.system);
    }
    for (const ship of saved.ships) {
      // Skip ships the current map cannot place, such as after the map data changed.
      const placed = this.tierOf.has(ship.at) && (ship.journey?.stops.every((s) => this.tierOf.has(s.id)) ?? true);
      if (!placed || !this.accounts.has(ship.owner)) continue;
      const order: Order = (ship.order?.kind === 'patrol' && !ship.order.between.every((id) => this.tierOf.has(id))) || (ship.order?.kind === 'escort' && !this.tierOf.has(ship.order.of)) ? { kind: 'guard' } : ship.order ?? { kind: 'guard' };
      this.ships.set(ship.id, { ...ship, claim: ship.claim ?? null, order });
    }
    this.delayHeart(down);
    // So did patrols, which would otherwise have every round of theirs since then to fly now, and escorts, which keep to their freighters.
    for (const ship of this.keptWaiting(down, now())) this.store.saveShip(ship);
    for (const { ship: id, hull, at, shaken } of saved.damage) {
      const ship = this.ships.get(id);
      if (!ship) {
        this.store.deleteDamage(id);
        continue;
      }
      this.savedDamage.set(id, { hull, at, shaken });
      if (hull !== null) this.hulls.set(id, { hull: Math.min(FITS[ship.fit].hull, Math.max(1, hull)), at });
      if (shaken > 0) this.shaken.set(id, shaken);
    }
    // Freighters waited while the server was down, wherever they were.
    for (const saved_ of saved.freighters) {
      const stops = saved_.journey?.stops ?? [];
      const { raid } = saved_;
      if (!natives || !this.accounts.has(saved_.owner) || ![saved_.home, saved_.at, ...(raid ? [raid.from] : []), ...(saved_.to ? [saved_.to] : []), ...stops.map((stop) => stop.id)].every((id) => this.tierOf.has(id))) {
        this.store.deleteFreighter(saved_.id);
        continue;
      }
      // One that kept trying to set out does so once now, not once for every time it would have since it was saved.
      const next = stops[(saved_.journey?.passed ?? 0) + 1]?.at ?? saved_.until;
      const waited = Math.max(0, Math.min(down, now() - saved_.since), now() - next);
      const freighter: Freighter = { ...saved_, since: saved_.since + waited, until: saved_.until + waited, journey: saved_.journey && { ...saved_.journey, stops: stops.map((stop) => ({ ...stop, at: stop.at + waited })) } };
      this.freighters.set(freighter.id, freighter);
      this.store.saveFreighter(freighter);
    }
    for (const rigger of saved.riggers) {
      if (natives && this.accounts.has(rigger.owner) && [rigger.at, ...(rigger.journey?.stops ?? []).map((stop) => stop.id), ...(rigger.job ? [rigger.job.system] : [])].every((id) => this.tierOf.has(id))) this.riggers.set(rigger.id, rigger);
      else this.store.deleteRigger(rigger.id);
    }
    // Pilots from before there were any get the one that everybody starts with.
    if (natives && saved.beforeRiggers) for (const { id, capital } of this.accounts.values()) if (capital !== null) this.giveRigger(id, capital);
    for (const build of saved.builds) {
      if (this.accounts.has(build.owner) && this.tierOf.has(build.at)) this.builds.set(build.id, build);
      else this.store.deleteBuild(build.id);
    }
    for (const rift of saved.rifts) {
      if (this.accounts.has(rift.by) && this.accounts.has(rift.with) && this.tierOf.has(rift.origin)) this.openRift(rift);
      else this.store.deleteRift(rift.id);
    }

    // A warlord has a fortress from the start.
    for (const system of this.strongholds) {
      if (!this.holdings.has(system) && !this.works.has(system)) this.works.set(system, { system, works: [warlordsFortress()], guards: 0, returnsAt: null });
    }

    // Relics rest where they were saved, or at their first places on a map new to them.
    if (relics) {
      const savedRelics = new Map(saved.relics.map((relic) => [relic.id, relic]));
      relicSites(this.graph, (system) => this.tierOf.get(system) ?? 4, galaxy.seed).forEach((site, i) => {
        const { power } = RELICS[i]!;
        // With no Tide there is nothing for these two to do.
        if (this.after === 'break' && (power === 'anchor' || power === 'crown')) return;
        const kept = savedRelics.get(power);
        const relic: Relic = kept && this.tierOf.has(kept.at) ? { ...kept, carrier: kept.carrier !== null && this.ships.has(kept.carrier) ? kept.carrier : null } : { id: power, at: site, carrier: null, keepers: [], awake: null, restsUntil: 0 };
        this.relics.set(power, relic);
        // Saves from before there was only ever one to a system can have more.
        if (relic.carrier === null) relic.at = this.roomFor(relic, relic.at);
        if (!kept || kept.at !== relic.at || kept.carrier !== relic.carrier) this.store.saveRelic(relic);
      });
    }

    const t = now();
    this.clock = t;
    this.fieldClock = t;
    // What each player earned while the server was down goes by the supply line they had.
    const blockers = this.dockedOwners();
    for (const id of this.accounts.keys()) {
      this.networks.set(id, this.networkOf(id, this.supplyOf(id, blockers, t)));
      this.income.set(id, this.earningsOf(id));
      this.output.set(id, this.outputOf(id));
      this.stack(id, t);
      this.kept.set(id, -1);
      // Whoever had run out of something when the server stopped has not found any since.
      const account = this.accounts.get(id)!;
      const { stock, asOf } = account;
      const output = this.output.get(id)!;
      for (const resource of RESOURCES) if (this.natives && output[resource] < 0 && stockAt({ stock, output, asOf }, t)[resource] < 1) this.setShort(account, resource, true, t);
    }
    // Nobody holds a system that is still guarded: saves from before wardens existed.
    for (const system of this.holdings.keys()) {
      if (this.wardensAt(system) > 0) this.setWardens(system, 0);
    }
    this.tideOff = !tides;
    if (!tides) {
      // A game without the Tide: the first one never comes.
      this.tide = this.nextTide(saved.tide?.n ?? 1, t, saved.tide?.last ?? null);
    } else if (saved.tide && saved.tide.tremorAt !== Number.MAX_SAFE_INTEGER && Array.isArray(saved.tide.strikes) && [saved.tide.origin, ...[...saved.tide.strikes, ...(saved.tide.overrun ?? []), ...(saved.tide.hidden ?? [])].map((strike) => strike.system)].every((system) => system === null || this.tierOf.has(system))) {
      const { fights, ...tide } = saved.tide;
      this.tide = tide;
      for (const { system, stood, fallen, fort } of fights ?? []) {
        if (fort) this.shattered.add(system);
        if (stood) this.stoodBefore.set(system, stood);
        if (fallen.length > 0) this.fallen.set(system, new Set(fallen));
      }
      // It waits while the server is down, and gives everyone time to come back.
      this.wakeTide(t);
      const due = this.nextInTide().at;
      if (due < t) this.delayTide(t - due + this.rhythm.gather);
      // One from when it came less often comes as soon as one would now.
      const { calm, warning } = this.rhythm;
      if (this.tide.origin === null && this.tide.tremorAt - t > calm) [this.tide.tremorAt, this.tide.startAt] = [t + calm, t + calm + warning];
      else if (this.tide.origin !== null && this.tide.startAt - t > warning) this.hastenTide(warning / (this.tide.startAt - t), t);
      if (this.rhythm.byPlay) this.tide.byPlay = true;
      else delete this.tide.byPlay;
      // Nobody is here yet.
      if (this.rhythm.byPlay) this.tide.still = t;
      this.store.saveTide(this.tide);
    } else {
      // The first one, or the first since a save from when the Tide was something else.
      this.tide = this.nextTide(saved.tide?.n ?? 1, t, null);
      if (this.rhythm.byPlay) this.tide.still = t;
      this.store.saveTide(this.tide);
    }
    // Saves from before anything was counted begin at the beginning.
    this.tide.count ??= saved.tide?.count ?? EXPECTED;
    this.relaunch(t, ...[...this.accounts.keys()].filter((id) => !this.story?.state.away.includes(id)));
    if (this.story) this.saveStory();
    // Whoever had come to help a people has gone home.
    for (const [system, left] of this.wardensLeft) if (left > (this.population.get(system)?.wardens ?? 0)) this.setWardens(system, this.population.get(system)?.wardens ?? 0);
    // Ships saved before claiming existed, or docked by an older version, start claiming now.
    for (const ship of this.ships.values()) {
      if (ship.journey || ship.claim || this.dockedAt(ship.at).some((s) => this.hostile(s.owner, ship.owner, ship.at))) continue;
      this.beginClaim(ship, t);
      if (ship.claim) this.store.saveShip(ship);
    }
    this.resupply(t);
    this.clearTouched();
    this.store.commit();
  }

  /** Saves everything that is only saved now and then, for when the server is about to stop. */
  rest(): void {
    this.logins.close();
    for (const system of [...this.wear.keys()]) this.recordWear(system);
    for (const system of this.fields.keys()) this.recordRising(system);
    this.keepDamage(this.now());
    for (const id of this.connections.keys()) {
      const account = this.accounts.get(id)!;
      account.seenAt = this.now();
      // While they are not here they earn less, so what they earned until now has to be counted first.
      this.settleCredits(account, account.seenAt);
      this.store.saveAccount(account);
    }
    this.store.saveAlive(this.now());
    this.store.commit();
  }

  /** Brings the saved state of every ship up to date with what it has been through. */
  private keepDamage(t: number): void {
    this.damageDue = t + DAMAGE_MS;
    // The game goes on from here when the server next starts.
    this.store.saveAlive(t);
    for (const ship of this.ships.values()) {
      const inField = this.fieldOf(ship)?.hullOf(ship.id);
      const kept = inField === undefined ? this.hulls.get(ship.id) : { hull: inField, at: t };
      const hurt = kept && this.hullAt(ship, t) < FITS[ship.fit].hull;
      const until = this.shaken.get(ship.id) ?? 0;
      const shaken = until > t ? until : 0;
      const saved = this.savedDamage.get(ship.id);
      if (!hurt && shaken === 0) {
        if (saved) this.forgetDamage(ship.id);
        continue;
      }
      const damage = { hull: hurt ? kept.hull : null, at: hurt ? kept.at : t, shaken };
      // While it is being fought over or watched, only a change of hull is worth writing down.
      if (saved && saved.hull === damage.hull && saved.shaken === shaken && (inField !== undefined || !hurt || saved.at === damage.at)) continue;
      this.savedDamage.set(ship.id, damage);
      this.store.saveDamage({ ship: ship.id, ...damage });
    }
  }

  private forgetDamage(shipId: string): void {
    if (this.savedDamage.delete(shipId)) this.store.deleteDamage(shipId);
  }

  /** Whether a token opens a pilot, who may have to start again after a long time away. */
  knows(token: string | undefined): boolean {
    return this.logins.playerOf(token) !== undefined;
  }

  /** Notes that a player has given an order, so that they are not taken for someone who only looked in. */
  acted(playerId: string): void {
    const account = this.accounts.get(playerId);
    if (!account || account.acted) return;
    account.acted = true;
    this.store.saveAccount(account);
  }

  /** Everyone in the galaxy, for whoever runs it. */
  roster(): AdminPilot[] {
    const held = new Map<string, number>();
    for (const owner of this.holdings.values()) held.set(owner, (held.get(owner) ?? 0) + 1);
    return [...this.accounts.values()].map((account) => {
      const { id, name, createdAt, seenAt, acted, renown, capital } = account;
      const online = this.connections.has(id);
      return { id, name, bot: account.bot, character: account.character, online, createdAt, seenAt: online ? this.now() : seenAt, acted, login: this.logins.nameOf(id), admin: this.logins.isAdmin(id), devices: this.logins.devices(id), capital: capital && (this.systemName.get(capital) ?? null), systems: held.get(id) ?? 0, ships: this.fleetOf(id).length, credits: Math.floor(this.creditsOf(account, this.now())), renown };
    });
  }

  /** The galaxy as its admins see it. */
  overview(): Pick<AdminReport, 'pilots' | 'galaxy' | 'deeds'> {
    return { pilots: this.roster(), galaxy: { systems: this.tierOf.size, held: this.holdings.size, pace: this.pace, season: this.story?.season.n ?? null }, deeds: [...this.deeds].reverse() };
  }

  /** Writes down something an admin did. */
  keepDeed(deed: AdminDeed): void {
    this.deeds.push(deed);
    if (this.deeds.length > DEEDS_KEPT) this.deeds.shift();
    this.store.saveDeed(deed);
    this.store.commit();
  }

  /** Tells every pilot something, or keeps it for when they are back. */
  announce(text: string): void {
    for (const id of this.accounts.keys()) this.tell(id, text);
  }

  /** Takes a player out of the galaxy for good, with all they have. Their systems are free again. */
  remove(playerId: string): Outcome {
    const now = this.now();
    this.advance(now);
    if (!this.accounts.has(playerId)) return fail('unknown-player', 'There is no such pilot.');
    this.logins.forget(playerId);
    this.expel(this.accounts.get(playerId)!, now, 'was removed from');
    // What their ships were in the way of goes on.
    this.advance(now);
    this.finish(now);
    return { ok: true };
  }

  private expel(account: Account, t: number, how: string): void {
    const { id } = account;
    const systems = [...this.holdings].filter(([, holder]) => holder === id).map(([system]) => system);
    for (const build of this.buildsOf(id)) this.dropBuild(build);
    for (const ship of this.fleetOf(id)) this.destroy(ship);
    for (const system of systems) this.free(system, t);
    for (const freighter of [...this.freighters.values()]) {
      if (freighter.owner === id) this.retire(freighter);
      else if (freighter.raid?.by === id) this.sendOn(freighter, t);
    }
    for (const rigger of this.riggersOf(id)) this.scrap(rigger);
    this.pirates.delete(id);
    if (account.pirate?.den) this.lairs.delete(account.pirate.den);
    this.piracyTold.delete(id);
    this.piracyStale = true;
    for (const governor of [...this.governors.values()]) {
      if (governor.owner === id) this.resign(governor);
      else if (governor.captor === id) this.homeAgain(governor, `${account.name} holds nobody any more.`);
    }
    for (const relic of this.relics.values()) if (relic.awake?.by === id) this.changeRelic(relic, { awake: null });
    this.dilemmaDue.delete(id);
    this.lastDilemma.delete(id);
    delete this.tide.met?.[id];
    delete this.tide.ripples?.[id];
    // The Tide has no quarrel with a system nobody holds.
    for (const strike of [...this.tide.strikes]) {
      if (strike.outcome === null && strike.breakers !== null && systems.includes(strike.system)) this.endStrike(strike, 'passed', t);
    }
    for (const rift of [...this.rifts.values()]) {
      if (rift.by === id || rift.with === id) this.closeRift(rift);
    }
    for (const other of this.accounts.values()) {
      if (!other.allies.includes(id) && !other.offers.includes(id)) continue;
      other.allies = other.allies.filter((ally) => ally !== id);
      other.offers = other.offers.filter((ally) => ally !== id);
      this.store.saveAccount(other);
      this.touched.players.add(other.id);
      this.supplyStale = true;
    }
    if (account.acted) this.record('departure', `${account.name} ${how} the galaxy.${systems.length > 0 ? ` ${systems.length === 1 ? 'The system' : `The ${systems.length} systems`} they held ${systems.length === 1 ? 'is' : 'are'} free.` : ''}`, account.capital ?? systems[0] ?? null, null);
    for (const map of [this.accounts, this.trust, this.networks, this.feeds, this.hubs, this.income, this.output, this.viewing, this.scanning, this.sighted, this.short, this.kept]) map.delete(id);
    for (const key of [...this.charts.keys()]) if (key.startsWith(`${id}|`)) this.charts.delete(key);
    for (const [system, { owner }] of this.starving) if (owner === id) this.relent(system);
    for (const [system, { owner }] of this.hungry) if (owner === id) this.feed(system);
    for (const key of [...this.deals.keys()]) if (key.startsWith(`${id}|`)) this.deals.delete(key);
    for (const key of [...this.surveys.keys()]) if (key.startsWith(`${id}|`)) this.surveys.delete(key);
    for (const known of [this.lore, this.studying]) for (const key of [...known.keys()]) if (key.startsWith(`${id}|`)) known.delete(key);
    for (const fallen of this.fallen.values()) fallen.delete(id);
    for (const [system, { rescuer }] of this.outskirts) if (rescuer === id) this.changeOutskirts(system, { rescuer: null });
    this.logs.delete(id);
    this.characters.forget(id);
    this.minds.delete(id);
    for (const sequel of this.sequels.values()) if (sequel.player === id) this.dropSequel(sequel);
    if (this.story) {
      this.story.forget(id);
      this.changeSeason();
    }
    this.store.deleteAccount(id);
    this.touched.players.delete(id);
    this.touched.left.push(id);
    if (this.connections.delete(id)) this.onRemoved(id);
    if (!this.anyoneHere()) this.restTide(t);
    this.wakeBots(t);
  }

  /** Notes who is here now, and clears out whoever has been away too long. */
  private rollCall(t: number): void {
    this.rollCallDue = t + ROLL_CALL_MS;
    this.watchRipples(t);
    this.store.saveAlive(t);
    if (this.story && this.connections.size > 0) {
      for (const id of this.connections.keys()) if (!this.accounts.get(id)?.bot) this.story.state.seen[id] = t;
      this.saveStory();
    }
    for (const account of [...this.accounts.values()]) {
      if (this.connections.has(account.id)) {
        account.seenAt = t;
        this.settleCredits(account, t);
        this.store.saveAccount(account);
        this.touched.players.add(account.id);
      } else if (account.bot === null && this.keepFor !== null && t - account.seenAt >= (account.acted ? this.keepFor : Math.min(this.keepFor, IDLER_MS))) {
        // Whoever is saved under a name can still come back to it, and start again.
        if (this.logins.nameOf(account.id) === null) this.logins.forget(account.id);
        this.expel(account, t, 'has not been seen for a long time, and has left');
      }
    }
  }

  /**
   * A player connects. A known token resumes that player, or starts them again
   * if they have been away too long; anything else makes a new one. The token returned is what to present next time.
   */
  join(token: string | undefined, name: string | undefined): { playerId: string; token: string } {
    const now = this.now();
    this.advance(now);
    const known = this.logins.playerOf(token);
    let account = this.accounts.get(known ?? '');
    const issued = known === undefined ? undefined : token;
    const key = issued ?? this.logins.newToken();
    if (issued) this.logins.used(issued);
    if (!account) {
      const back = known === undefined ? null : this.logins.nameOf(known);
      account = this.enlist(known ?? newId('p'), back ?? cleanName(name) ?? `Pilot ${1000 + Math.floor(this.random() * 9000)}`, key, now);
      if (!issued) this.logins.add(account.tokenHash, account.id);
      this.enter(account, now);
      if (back) this.tell(account.id, 'You were away so long that everything you held went free. You start again, under your old name.');
    }

    this.appear(account, now);
    const open = (this.connections.get(account.id) ?? 0) + 1;
    this.connections.set(account.id, open);
    this.stirredAt = now;
    this.wakeTide(now);
    if (open === 1) {
      this.touched.players.add(account.id);
      this.reprice(account.id, now);
      this.welcomeBack(account, now);
    }
    this.wakeBots(now);
    this.finish(now);
    return { playerId: account.id, token: key };
  }

  /** Somebody is here again. Loading the page afresh is not an absence. */
  private welcomeBack(account: Account, now: number): void {
    const own = this.logOf(account.id);
    if (!own.left || now - own.left.at >= REFRESH_MS || own.entries.some(({ unread }) => unread)) return;
    own.left = null;
    this.keepLog(account.id);
  }

  /** Someone new, who has yet to be given a ship. */
  private enlist(id: string, name: string, key: string, now: number, bot: BotKind | null = null, character: CharacterId | null = null): Account {
    const account: Account = {
      id,
      name,
      color: character ? CHARACTERS[character].color : PLAYER_COLORS[this.accounts.size % PLAYER_COLORS.length]!,
      livery: { ...(character ? CHARACTERS[character].livery : DEFAULT_LIVERY) },
      tokenHash: hashToken(key),
      createdAt: now,
      seenAt: now,
      acted: bot !== null,
      credits: this.natives ? START_CREDITS : 0,
      stock: this.natives ? { ...START_STOCK } : noStock(),
      asOf: now,
      allies: [],
      offers: [],
      capital: null,
      ruin: null,
      pirate: null,
      troubles: noTroubles(),
      renown: 0,
      tally: {},
      trims: [],
      bot,
      character,
      tideRenown: 0,
      raidDue: now,
      watch: now % paced(WATCH_CYCLE_MS, this.pace),
    };
    this.accounts.set(account.id, account);
    this.store.saveAccount(account);
    return account;
  }

  private enter(account: Account, now: number): void {
    this.launch(account.id, now);
    this.touched.players.add(account.id);
    this.record('arrival', `${account.name} entered the galaxy.`, this.fleetOf(account.id)[0]?.at ?? null, account.id);
  }

  /** Notes that someone is here in this season, and sets them out if it is for the first time. */
  private appear(account: Account, now: number): void {
    if (!this.story) return;
    const { state } = this.story;
    // The story is for people: pilots played by the computer would keep what they found of it, and never say what they want of the Heart.
    if (!account.bot) state.seen[account.id] = now;
    if (state.away.includes(account.id)) {
      // The first time they are here since this galaxy began.
      state.away = state.away.filter((id) => id !== account.id);
      this.relaunch(now, account.id);
      this.record('arrival', `${account.name} entered the galaxy.`, this.fleetOf(account.id)[0]?.at ?? null, account.id);
    }
    this.saveStory();
  }

  // The characters among them: what they think of everybody, and what they write. See characters.ts.

  /** Sets up what the characters think and write, as it was saved. What was still to come waited while the server was down. */
  private cast(saved: Saved, down: number): Characters {
    for (const { grudge } of saved.regards) if (grudge?.toldAt != null) grudge.toldAt += down;
    for (const regard of saved.regards) if (regard.pact !== null) regard.pact += down;
    for (const letter of saved.letters) if (letter.until !== null) letter.until += down;
    const name = (system: string) => this.placeName(system);
    return new Characters({
      random: this.random,
      store: this.store,
      characterOf: (id) => this.accounts.get(id)?.character ?? null,
      characters: () => [...this.accounts.values()].filter(({ character }) => character !== null).map(({ id }) => id),
      people: () => [...this.accounts.values()].filter(({ id, bot }) => bot === null && this.connections.has(id)).map(({ id, createdAt }) => ({ id, since: createdAt })),
      isPerson: (id) => this.accounts.get(id)?.bot === null,
      nameOf: (id) => this.nameOf(id),
      placeName: name,
      held: (id) => this.heldBy(id),
      calm: (id) => this.atEase(id, this.clock),
      openings: (from, to) => this.openings(this.accounts.get(from)!, this.accounts.get(to)!, this.clock),
      prize: (_, of) => this.prizeOf(of),
      within: (from, of) => this.couldGoFor(from, of),
      offer: (from, to) => this.offerTo(this.accounts.get(from)!, this.accounts.get(to)!),
      lapse: (from, to, t) => this.lapse(from, to, t),
      say: (player, text) => this.tell(player, text, { topic: 'letter' }),
      onLetter: (player, letter) => this.afterwards(() => this.onLetter(player, letter)),
      onRegard: (player, regard) => this.afterwards(() => this.onRegard(player, regard)),
    }, saved);
  }

  /** What the characters think of a player, and what they have written to them, the oldest first. */
  regardsFor(playerId: string): Regard[] {
    return this.characters.regardsFor(playerId);
  }

  lettersFor(playerId: string): Letter[] {
    return this.characters.lettersFor(playerId);
  }

  /** A player has looked at their letters. */
  readLetters(playerId: string): void {
    this.characters.read(playerId);
    this.store.commit();
  }

  /** Whether a player has a moment for a letter: nothing of theirs is being fought over, and the Tide is not on its way. */
  private atEase(playerId: string, t: number): boolean {
    const { troubles, pirate, ruin } = this.accounts.get(playerId)!;
    if (pirate || ruin || troubles.raid || troubles.patrol || t >= this.tide.startAt) return false;
    if (this.fleetOf(playerId).some((ship) => signalAhead(ship.journey, t) !== null || this.fieldOf(ship)?.engaged(ship.id))) return false;
    return ![...this.holdings].some(([system, holder]) => holder === playerId && (this.raidAt(system) !== null || this.contested(playerId, system, t)));
  }

  /** What a character could ask of a player or offer them, as things are. All of it is true, and nothing they could not know. */
  private openings(from: Account, to: Account, t: number): Draft[] {
    if (from.pirate || to.pirate) return [];
    const ask = (topic: Draft['topic'], system: string | null, more: Partial<Draft> = {}): Draft => ({ from: from.id, topic, system, at: t, ...more });
    const allies = from.allies.includes(to.id);
    const open: Draft[] = [];
    if (!allies && wouldOffer(this.characters.value(from.id, to.id)) && !from.offers.includes(to.id) && !to.offers.includes(from.id) && !this.riftOf.has(pairKey(from.id, to.id))) open.push(ask('alliance', null));
    const mine = [...this.holdings].filter(([, holder]) => holder === from.id).map(([system]) => system);
    // Only the ships of allies can stand beside theirs.
    if (allies) for (const { system, gathersAt, outcome } of this.tide.strikes) if (outcome === null && gathersAt > t && mine.includes(system)) open.push(ask('tide', system, { until: gathersAt }));
    // Nobody is asked to break up a den who has come to terms with it, or has nothing anywhere near.
    const theirs = [...this.holdings].filter(([, holder]) => holder === to.id).map(([system]) => system);
    const near = this.within(theirs, DEN_ERRAND);
    if (this.fleetOf(to.id).length >= 4) for (const den of new Set(mine.flatMap((system) => this.densBy(system)))) if (near.has(den) && !this.paidOff(to.id, den) && !this.holdings.has(den)) open.push(ask('den', den));
    const relic = this.prizeOf(to.id, true);
    if (relic && !allies && !knowsAll(this.lore.get(`${from.id}|${relic.relic}`) ?? [])) open.push(ask('study', relic.system, { words: { relic: lowerFirst(relicKind(relic.relic).name) } }));
    for (const deal of this.deals.values()) {
      if (deal.player !== from.id || deal.until <= t || this.paidOff(to.id, deal.system) || !theirs.some((system) => this.densBy(system).includes(deal.system))) continue;
      open.push(ask('cost', deal.system, { price: Math.round(quietPrice(theirs.length, this.deals.get(`${to.id}|${deal.system}`)?.times ?? 0) / 2) }));
    }
    return open;
  }

  /** Every system within so many steps of any of some. */
  private within(systems: readonly string[], steps: number): Set<string> {
    const near = new Set(systems);
    let edge = [...near];
    for (let step = 0; step < steps; step++) edge = edge.flatMap((from) => this.graph.edges[this.graph.index.get(from)!]!.map(({ to }) => this.graph.ids[to]!)).filter((to) => !near.has(to) && near.add(to));
    return near;
  }

  /** The relic a pilot holds outside their capital, or anywhere at all. */
  private prizeOf(playerId: string, anywhere = false): { relic: RelicPower; system: string } | null {
    const { capital } = this.accounts.get(playerId)!;
    for (const { id, at, carrier } of this.relics.values()) if (carrier === null && this.holdings.get(at) === playerId && (anywhere || at !== capital)) return { relic: id, system: at };
    return null;
  }

  /** Whether a pilot is one a character could go for: not a pirate, new or small, with something besides their capital within reach. */
  private couldGoFor(from: string, of: string): boolean {
    const { bot, createdAt, capital, pirate } = this.accounts.get(of)!;
    const theirs = [...this.holdings].filter(([, holder]) => holder === of).map(([system]) => system);
    if (pirate || theirs.length < BOT_WAR_FROM || (bot === null && this.clock - createdAt < BOT_WAR_AFTER_MS)) return false;
    const near = this.within([...this.holdings].filter(([, holder]) => holder === from).map(([system]) => system), ERRAND_STEPS);
    return theirs.some((system) => system !== capital && near.has(system));
  }

  private offerTo(from: Account, to: Account): void {
    if (from.offers.includes(to.id) || from.allies.includes(to.id)) return;
    from.offers.push(to.id);
    this.store.saveAccount(from);
    this.touched.players.add(from.id);
  }

  /** An alliance ends as it was always going to, or because one of them means to settle a score. It takes a while to be over everywhere, so that nobody's ships are caught out. */
  private lapse(from: string, to: string, t: number): void {
    const [me, other] = [this.accounts.get(from), this.accounts.get(to)];
    if (!me?.allies.includes(to) || !other) return;
    me.allies = me.allies.filter((id) => id !== to);
    other.allies = other.allies.filter((id) => id !== from);
    for (const account of [me, other]) {
      this.store.saveAccount(account);
      this.touched.players.add(account.id);
    }
    const theirs = new Set(this.fleetOf(to).filter((ship) => !ship.journey).map((ship) => ship.at));
    const mine = [...this.holdings].filter(([, holder]) => holder === from).map(([system]) => system);
    this.breakUp(from, to, mine.find((system) => !theirs.has(system)) ?? mine[0] ?? me.capital ?? this.graph.ids[0]!, t);
    this.supplyStale = this.claimsStale = true;
    this.record('alliance', `${me.name} and ${other.name} are allies no longer.`, null, from);
    this.keepNews(to, `Your alliance with ${me.name} is over.`, { log: true });
  }

  /** A player answers one of their letters: 0 agrees to what it asks, and 1 does not. */
  answerLetter(playerId: string, id: number, choice: 0 | 1): Outcome {
    const now = this.now();
    this.advance(now);
    const outcome = ((): Outcome => {
      const me = this.accounts.get(playerId);
      if (!me) return fail('not-joined', 'Join before answering anyone.');
      const letter = this.characters.unanswered(playerId, id, now);
      if (!letter) return fail('not-welcome', 'It is too late to answer that.');
      const from = this.accounts.get(letter.from)!;
      return choice === 0 ? this.agree(me, from, letter, now) : this.decline(me, from, letter, now);
    })();
    this.finish(now);
    return outcome;
  }

  private agree(me: Account, from: Account, letter: Letter, t: number): Outcome {
    const { topic, system, price } = letter;
    const done = (words?: { relic?: string; part?: string }, until?: number): Outcome => {
      this.characters.answered(me.id, letter, 0, t, words, until);
      return { ok: true };
    };
    if (topic === 'alliance') {
      if (me.allies.includes(from.id)) return done();
      if (me.pirate || !from.offers.includes(me.id)) return fail('not-welcome', `${from.name} has taken that back.`);
      this.makeAllies(me, from, t);
      for (const account of [me, from]) {
        this.store.saveAccount(account);
        this.touched.players.add(account.id);
      }
      return { ok: true };
    }
    if (topic === 'tide') {
      const strike = strikeOn(this.tide, system!);
      if (!strike || this.holdings.get(system!) !== from.id) return fail('not-welcome', `There is nothing to come to ${this.placeName(system!)} for any more.`);
      return done({}, strike.landsAt);
    }
    if (topic === 'den') {
      const den = this.denAt(system!);
      if (den === null) return fail('no-enemy', 'That den is gone.');
      // They say where in the outskirts it is.
      this.chart(me.id, system!, [den]);
      return done();
    }
    if (topic === 'study') {
      const relic = this.restingAt(system!);
      if (!relic || this.holdings.get(system!) !== me.id) return fail('no-relic', 'You do not have it any more.');
      const unread = loreOf(this.seed, relic.id).findIndex((_, part) => !(this.lore.get(`${me.id}|${relic.id}`) ?? []).includes(part));
      // Whoever asked reads on from where they were.
      const next = loreOf(this.seed, relic.id).findIndex((_, part) => !(this.lore.get(`${from.id}|${relic.id}`) ?? []).includes(part));
      if (next >= 0) this.learnLore(from.id, relic.id, next);
      if (unread >= 0) this.learnLore(me.id, relic.id, unread);
      this.characters.did('shared', me.id, from.id, t, system);
      return done({ relic: lowerFirst(relicKind(relic.id).name), ...(unread >= 0 && { part: loreOf(this.seed, relic.id)[unread]!.title }) });
    }
    if (topic === 'cost' && (this.denAt(system!) === null || this.lairs.has(system!))) return fail('no-enemy', 'That den is gone.');
    if (!this.pay(me, price ?? 0, t)) return fail('too-poor', `They ask ${price} credits.`);
    if (topic === 'cost') this.hush(me, system!, this.deals.get(`${me.id}|${system}`)?.times ?? 0, t);
    else this.earn(from.id, price ?? 0, t);
    return done();
  }

  private decline(me: Account, from: Account, letter: Letter, t: number): Outcome {
    if (letter.topic === 'alliance') {
      from.offers = from.offers.filter((id) => id !== me.id);
      this.store.saveAccount(from);
      this.touched.players.add(from.id);
    }
    if (letter.topic === 'study') this.characters.did('shut', me.id, from.id, t, letter.system);
    this.characters.answered(me.id, letter, 1, t);
    return { ok: true };
  }

  /** Where a character could do with their ships: what the Tide is coming for, of theirs and their allies', and what of their allies' is being fought over. */
  private callsFor({ id, allies }: Account, t: number): Sight['calls'] {
    const calls: Sight['calls'] = [];
    for (const [system, holder] of this.holdings) {
      if (holder !== id && !allies.includes(holder)) continue;
      const strike = strikeOn(this.tide, system);
      if (strike && t >= this.tide.tremorAt) calls.push({ system, whose: holder, tide: strike.landsAt });
      else if (holder === id) continue;
      else if (this.accounts.get(holder)!.troubles.raid?.system === system || this.raidAt(system) || this.contested(holder, system, t)) calls.push({ system, whose: holder, tide: null });
    }
    return calls;
  }

  /** Whether the characters have begun to go after relics, and there is one left for them to have. */
  private huntingFrom(t: number): boolean {
    const [first] = [...this.accounts.values()].filter(({ bot }) => bot === null).map(({ createdAt }) => createdAt).sort((a, b) => a - b);
    if (first === undefined || t - first < paced(RELIC_HUNT_FROM_MS, this.pace)) return false;
    const theirs = (id: string | undefined) => id !== undefined && (this.accounts.get(id)?.character ?? null) !== null;
    return [...this.relics.values()].filter(({ at, carrier }) => theirs(carrier === null ? this.holdings.get(at) : this.ships.get(carrier)?.owner)).length < RELICS_BETWEEN;
  }

  /** One of the computer's pilots sets out against somebody. A character who is friends with them, if there is one, lets them know, and Tamsin says so first. */
  goesTo(by: string, whose: string, system: string): void {
    const now = this.now();
    const { name, character } = this.accounts.get(by)!;
    const place = this.placeName(system);
    if (character === 'tamsin') this.tell(whose, `${name} says their ships are on their way to ${place}, so that nobody can say they were not told.`, { system, tone: 'bad', log: true });
    else {
      const [friend] = this.characters.regardsFor(whose).filter(({ from, feeling }) => from !== by && (feeling === 'friend' || feeling === 'friendly')).sort((a, b) => this.characters.value(b.from, whose) - this.characters.value(a.from, whose));
      if (friend) this.characters.couldTell(whose, { from: friend.from, topic: 'warning', system, at: now, words: { who: name } });
    }
    this.finish(now);
  }

  /** A character has set out for a relic, or has brought one home: their friends hear of it from them, and others of the second from somebody. */
  relicNews(by: string, topic: 'setout' | 'won', power: RelicPower, system: string): void {
    const now = this.now();
    const words = { who: this.nameOf(by), relic: lowerFirst(relicKind(power).name) };
    for (const { id, bot } of this.accounts.values()) {
      if (bot !== null) continue;
      const friends = this.characters.regardsFor(id).filter(({ feeling }) => feeling === 'friend' || feeling === 'friendly').map(({ from }) => from);
      const from = friends.includes(by) ? by : topic === 'won' ? friends.find((friend) => !CHARACTERS[this.accounts.get(friend)!.character!].relics) : undefined;
      if (from) this.characters.couldTell(id, { from, topic, system, at: now, words });
    }
    this.finish(now);
  }

  /** A character has done what they said they would about somebody, or has tried to. */
  settledWith(by: string, whose: string): void {
    this.characters.acted(by, whose);
    this.finish(this.now());
  }

  /** The dens whose raiders could be sent to something of a pilot's, if they were paid. */
  densAgainst(playerId: string): string[] {
    return [...new Set([...this.holdings].filter(([, holder]) => holder === playerId).flatMap(([system]) => this.densBy(system)))];
  }

  /** A ship of one pilot has been destroyed by another. Whoever was only defending what is theirs or an ally's has done nothing wrong by it. */
  private shotDown(ship: Ship, by: string, at: string, t: number): void {
    const holder = this.holdings.get(at);
    const defending = holder !== undefined && !this.hostile(by, holder, at, t) && this.hostile(ship.owner, holder, at, t);
    this.characters.did(defending ? 'stood' : 'ship', by, ship.owner, t, at);
  }

  // Pilots played by the computer: see bots.ts for how they think.

  /** Adds one. They are in the galaxy at once, and play for as long as somebody else does. */
  addBot(kind: BotKind): Outcome {
    const now = this.now();
    this.advance(now);
    if (!this.natives) return fail('no-people', 'Pilots of that kind can only play in a galaxy with peoples in it.');
    if (this.bots().length >= MOST_BOTS) return fail('fleet-full', `There can be at most ${MOST_BOTS} pilots played by the computer.`);
    // Those who are somebody come first.
    const character = nextCharacter(kind, [...this.accounts.values()]);
    const taken = new Set([...this.accounts.values()].map(({ name }) => name));
    const free = BOT_NAMES.filter((name) => !taken.has(name));
    const name = character ? CHARACTERS[character].name : (free[Math.floor(this.random() * free.length)] ?? `Pilot ${1000 + Math.floor(this.random() * 9000)}`);
    // Nobody is given the key, so nobody can open them.
    this.enter(this.enlist(newId('p'), name, this.logins.newToken(), now, kind, character), now);
    this.wakeBots(now);
    this.finish(now);
    return { ok: true };
  }

  bots(): { id: string; kind: BotKind; character: CharacterId | null; awake: boolean }[] {
    return [...this.accounts.values()].flatMap(({ id, bot, character }) => (bot ? [{ id, kind: bot, character, awake: this.connections.has(id) }] : []));
  }

  /** What one of them was about when the game was last saved, if that is known, and has what they are about now saved. */
  mindOf(playerId: string): unknown {
    return this.minds.get(playerId) ?? null;
  }

  keepMind(player: string, mind: unknown): void {
    if (!this.accounts.has(player)) return;
    this.minds.set(player, mind);
    this.store.saveMind({ player, mind });
  }

  /** Has them be here while anybody else is, and not otherwise. */
  private wakeBots(t: number): void {
    const bots = this.bots();
    if (bots.length === 0) return;
    const played = this.connections.size > bots.filter(({ awake }) => awake).length;
    for (const { id, awake } of bots) {
      if (awake === played) continue;
      const account = this.accounts.get(id)!;
      this.settleCredits(account, t);
      if (played) {
        this.appear(account, t);
        this.connections.set(id, 1);
      } else {
        this.connections.delete(id);
        account.seenAt = t;
      }
      this.reprice(id, t);
      this.touched.players.add(id);
    }
  }

  /** The galaxy as one of them sees it, which is what anyone in their place could. */
  sight(playerId: string): Sight {
    const now = this.now();
    const me = this.accounts.get(playerId)!;
    const at = (system: string): Place => {
      const holder = this.holdings.get(system) ?? null;
      return {
        system, holder,
        tier: this.tierOf.get(system)!,
        stance: this.stance(playerId, system),
        dark: this.dark.has(system),
        wardens: this.wardensAt(system),
        raiders: this.raidersAt(system),
        den: this.denAt(system) !== null,
        barred: this.warlordsFort(system) || this.strongholds.has(system),
        risen: this.hasRisen(system),
        enemies: this.enemiesAt(playerId, system, now),
        raided: this.sackAt(system)?.id === playerId,
        works: this.worksAt(system),
        batteries: this.gunsAt(system).map(({ hull }) => hull),
        paid: this.paidOff(playerId, system),
        asks: holder === null && this.population.has(system) ? joinPrice(this.population.get(system)!, this.outskirts.get(system)?.rescuer === playerId, this.serves(playerId, 'envoy')) : 0,
        restless: this.unrest.get(system)?.level ?? 0,
        scanned: this.surveys.get(`${playerId}|${system}`) ?? [],
        // Only what they have come across themselves.
        known: this.planOf(system).sites.filter(({ id }) => (this.charts.get(`${playerId}|${system}`) ?? []).includes(id) && !this.outskirts.get(system)?.gone.includes(id)),
      };
    };
    return {
      now, pace: this.pace, me, at,
      scanning: this.scanning.get(playerId)?.system ?? null,
      credits: this.creditsOf(me, now),
      income: this.income.get(playerId) ?? 0,
      stock: this.stockOf(me, now),
      output: this.output.get(playerId) ?? noStock(),
      held: [...this.holdings].filter(([, holder]) => holder === playerId).map(([system]) => system),
      ships: this.fleetOf(playerId).map((ship) => ({ ship, share: this.hullAt(ship, now) / FITS[ship.fit].hull, camp: signalAt(ship.journey, now), spot: this.fieldOf(ship)?.placeOf(ship.id) ?? null })),
      builds: this.buildsOf(playerId),
      riggers: this.riggersOf(playerId).length,
      room: this.fleetLimitOf(playerId) - this.fleetWorth(playerId),
      next: (system) => this.graph.edges[this.graph.index.get(system)!]!.map((edge) => this.graph.ids[edge.to]!),
      role: (system) => this.works.get(system)?.role ?? null,
      signals: [...this.signals.values()].filter(({ kind }) => kind !== 'heart' && kind !== 'post' && !TALKING_SIGNALS.has(kind)).map(({ id, kind, base, until, gone }) => ({ id, base, until, sites: signalPlan(this.seedOf(this.signals.get(id)!), id, kind).sites.filter((site) => !gone.includes(site.id)) })),
      pilots: [...this.accounts.values()].filter(({ id, pirate }) => id !== playerId && !pirate).map((other) => ({
        id: other.id,
        bot: other.bot !== null,
        here: this.connections.has(other.id),
        since: other.createdAt,
        capital: other.capital,
        ally: me.allies.includes(other.id),
        asks: other.offers.includes(playerId),
        systems: [...this.holdings].filter(([, holder]) => holder === other.id).map(([system]) => system),
        regard: me.character ? this.characters.value(playerId, other.id) : 0,
      })),
      threats: (system) => [
        ...this.dockedAt(system).filter((ship) => this.hostile(ship.owner, playerId, system, now) && !this.hiddenFrom(playerId, ship.owner, system)),
        ...(this.fields.get(system)?.storming ?? []),
        ...(this.fields.get(system)?.waylaying ?? []),
      ].map(({ id }) => id),
      flown: (system) => this.watching().some(([id, watched]) => watched === system && this.present(id, system)),
      calls: me.character ? this.callsFor(me, now) : [],
      grudge: me.character ? this.characters.dueGrudge(playerId, now) : null,
      relics: [...this.relics.values()].map(({ id, at, carrier }) => ({ power: id, at, carrier })),
      hunting: me.character !== null && CHARACTERS[me.character].relics === true && this.huntingFrom(now),
      foes: (system) => this.dockedAt(system).filter((ship) => this.hostile(ship.owner, playerId, system, now) && !this.hiddenFrom(playerId, ship.owner, system)).map(({ id }) => id),
    };
  }

  /** What would come of a player's ships fighting everything hostile at a system, or only its raiders' den, as far as anyone could tell beforehand. */
  sizeUp(playerId: string, system: string, ships: readonly Ship[], only: 'den' | null = null): { wins: boolean; left: number; foes: number } {
    const now = this.now();
    const reach = this.dangerOf(playerId, system);
    const holder = this.holdings.get(system);
    const wild = this.isWild(system);
    const several = (fit: Combatant, count: number, hull?: number): Fighter[] => Array.from({ length: count }, (_, i) => ({ id: `${fit}${i}`, fit, hull: hull ?? hullOf(fit), wild: wild && fit === this.wardenKind.get(system) }));
    const foes: Fighter[][] = [];
    const pilots = this.dockedAt(system).filter((ship) => this.hostile(ship.owner, playerId, system, now) && !this.hiddenFrom(playerId, ship.owner, system)).map((ship) => ({ id: ship.id, fit: ship.fit, hull: this.hullAt(ship, now) }));
    const armed = holder !== undefined && this.heldOff(playerId, system, now);
    const guns = armed ? [...(this.dark.has(system) ? [] : this.gunsAt(system).map(({ id, hull }) => ({ id, fit: 'battery' as const, hull }))), ...(this.stationAt(system, 'fortress') ? several('fortress', 1) : []), ...several('battery', this.works.get(system)?.guards ?? 0)] : [];
    if (!only && pilots.length + guns.length > 0) foes.push([...pilots, ...guns]);
    if (holder === undefined) {
      const guards = this.wardensAt(system);
      const friends = wild || !this.peopleAt(system) ? 0 : friendsOf(this.graph, system).filter((friend) => this.peopleAt(friend) && this.stance(playerId, friend) !== 'ally').length;
      if (!only && guards > 0) foes.push(hardened(several(this.wardenKind.get(system)!, guards + helpFor(shipsWorth(ships), friends, reach)), reach));
      const { pack } = this.planOf(system);
      const flown = (first: number, count: number): Fighter[] => Array.from({ length: count }, (_, i) => craftOfRaider(first + i, pack)).map((fit, i) => ({ id: `r${first + i}`, fit, hull: hullOf(fit) }));
      const up = this.levelsOf(playerId, reach);
      const rovers = this.packAt(system);
      if (!only && rovers.length > 0) foes.push(hardened([...rovers.map((n) => flown(n, 1)[0]!), ...(this.roused.has(system) ? [] : flown(DRAWN_RAIDERS, drawnBy(shipsWorth(ships))))], reach, up));
      // About half of those a den may hold will come out of it, unless it has been stirred before, which shows how many are left.
      if (this.denAt(system) !== null) foes.push(hardened([...several('den', 1), ...flown(DEN_RAIDERS, this.outskirts.get(system)?.crew ?? (DEN_CREW.least + DEN_CREW.most) / 2)], reach, up));
    }
    const risen = this.unrest.get(system)?.worlds;
    if (risen && !only) foes.push(hardened([...several('world', risen.length), ...several('rebel', 2 + risen.length)], reach));
    const band = this.sackAt(system)?.troubles.raid;
    if (band) foes.push(bandOf(band).map((fit, i) => ({ id: `h${i}`, fit, hull: RAIDERS[fit].hull })));
    let mine: Fighter[] = ships.map((ship) => ({ id: ship.id, fit: ship.fit, hull: this.hullAt(ship, now) }));
    const count = foes.reduce((sum, side) => sum + side.length, 0);
    for (const side of foes) {
      const { left, a } = settleBattle(mine, side, 'b');
      mine = mine.flatMap((ship) => (left.has(ship.id) ? [{ ...ship, hull: left.get(ship.id)! }] : []));
      if (a.fled || mine.length === 0) return { wins: false, left: mine.length, foes: count };
    }
    return { wins: true, left: mine.length, foes: count };
  }

  /**
   * How it would go if a player's ships at a system were left to fight, for whoever has to choose: whether they would win, and how many of them would be left.
   * Only what is known beforehand goes into it, so more may turn up. Null if they have none there, or nobody to fight.
   */
  oddsAt(playerId: string, at: string): Odds | null {
    const now = this.now();
    if (!this.natives || !this.accounts.has(playerId) || !this.graph.index.has(at)) return null;
    const ships = this.dockedAt(at).filter((ship) => ship.owner === playerId && !this.roaming(ship));
    if (ships.length === 0) return null;
    const mine = ships.map((ship) => ({ id: ship.id, fit: ship.fit, hull: this.hullAt(ship, now) }));
    const reach = this.dangerOf(playerId, at);
    const { patrol } = this.accounts.get(playerId)!.troubles;
    if (patrol?.system === at) {
      const { left, a } = settleBattle(mine, hardened((this.fields.get(at)?.halting ?? []).map((ship) => ({ ...ship, fit: 'patrol' as const })), reach), 'b');
      return { wins: !a.fled && left.size > 0 && mine.some(({ id }) => left.has(id)), left: mine.filter(({ id }) => left.has(id)).length, of: mine.length };
    }
    // Against raiders after something of a friend's, everything there on that side fights too.
    const sack = this.sackAt(at);
    const robbed = this.raidAt(at);
    const band = sack && !this.hostile(sack.id, playerId, at, now) ? bandOf(sack.troubles.raid!) : robbed && !this.hostile(robbed.owner, playerId, at, now) ? bandOf(robbed.raid!) : null;
    if (band && !this.enemiesAt(playerId, at, now)) {
      const holder = this.holdings.get(at);
      const ours = holder !== undefined && !this.hostile(holder, playerId, at, now);
      const friends = this.dockedAt(at).filter((ship) => ship.owner !== playerId && !this.hostile(ship.owner, playerId, at, now) && !this.roaming(ship)).map((ship) => ({ id: ship.id, fit: ship.fit, hull: this.hullAt(ship, now) }));
      const guns = ours && !this.dark.has(at) ? this.gunsAt(at).map((gun) => ({ ...gun, fit: 'battery' as const })) : [];
      const { left, b } = defend(band.map((fit, i) => ({ id: `h${i}`, fit, hull: RAIDERS[fit].hull })), [...mine, ...friends, ...guns, ...(ours ? [...this.levyAt(at), ...this.fortAt(at)] : [])]);
      return { wins: !b.fled && [...left.keys()].some((id) => !/^h\d+$/.test(id)), left: mine.filter(({ id }) => left.has(id)).length, of: mine.length };
    }
    // Those who have come for a people's stores have its wardens to deal with too.
    const plea = this.pleaHere(at);
    if (plea && this.stance(playerId, at) !== 'enemy') {
      const { left, a } = defend(this.bandAt(plea), this.keepersOf(at, now));
      return { wins: a.fled || !plea.band.some((_, i) => left.has(`h${i}`)), left: mine.filter(({ id }) => left.has(id)).length, of: mine.length };
    }
    const { wins, left, foes } = this.sizeUp(playerId, at, ships);
    const fort = this.warlordsFort(at);
    return foes === 0 && !fort ? null : { wins: wins && !fort, left, of: ships.length };
  }

  /** One of a player's connections closed: the one on `device`, as given to view(). */
  leave(playerId: string, device = playerId): void {
    this.lookAway(playerId, device);
    const open = (this.connections.get(playerId) ?? 0) - 1;
    if (!this.accounts.has(playerId) || open < 0) return;
    if (open > 0) {
      this.connections.set(playerId, open);
      return;
    }
    const now = this.now();
    const account = this.accounts.get(playerId)!;
    this.settleCredits(account, now);
    // What they had is kept from when they last looked, however often they have come and gone since.
    if (!account.bot && this.logOf(playerId).left === null) {
      this.logOf(playerId).left = this.snapshotOf(account, now);
      this.keepLog(playerId);
    }
    this.connections.delete(playerId);
    this.reprice(playerId, now);
    account.seenAt = now;
    this.store.saveAccount(account);
    this.viewing.delete(playerId);
    this.touched.players.add(playerId);
    if (!this.anyoneHere()) this.restTide(now);
    this.wakeBots(now);
    this.flush();
  }

  /** Whether any pilot is here who is not a computer's. */
  private anyoneHere(): boolean {
    for (const id of this.connections.keys()) if (!this.accounts.get(id)?.bot) return true;
    return false;
  }

  /** A pilot is doing something, if only looking around. */
  stir(playerId: string): void {
    if (!this.connections.has(playerId)) return;
    const now = this.now();
    this.advance(now);
    this.stirredAt = now;
    if (this.tide.still === undefined) return;
    this.wakeTide(now);
    this.finish(now);
  }

  /** Paints a player's ships, those they have and those they will build. It costs nothing and changes nothing but how they look. */
  paint(playerId: string, livery: Livery): Outcome {
    const account = this.accounts.get(playerId);
    if (!account) return fail('not-joined', 'Join before painting your ships.');
    const bar = liveryBar(livery, account);
    if (bar) return fail('not-earned', `That trim has to be earned. ${bar}.`);
    account.livery = { ...livery };
    this.store.saveAccount(account);
    this.touched.players.add(playerId);
    this.flush();
    return { ok: true };
  }

  rename(playerId: string, rawName: string): Outcome {
    const account = this.accounts.get(playerId);
    if (!account) return fail('not-joined', 'Join before renaming.');
    const name = cleanName(rawName);
    if (!name) return fail('bad-name', 'Use letters, numbers and spaces for a name.');
    if (name === account.name) return { ok: true };
    account.name = name;
    this.store.saveAccount(account);
    this.touched.players.add(playerId);
    this.flush();
    return { ok: true };
  }

  /**
   * Orders ships of a player to a system. Those docked together set out as a
   * convoy, and those already flying as one stay one if all are named; a ship
   * named without the rest of its convoy leaves it. Ships already under way
   * finish their current hop first.
   */
  move(playerId: string, shipIds: string | readonly string[], to: string): Outcome {
    const now = this.now();
    this.advance(now);
    const outcome = ((): Outcome => {
      if (!this.accounts.has(playerId)) return fail('not-joined', 'Join before moving.');
      const named = [...new Set(typeof shipIds === 'string' ? [shipIds] : shipIds)].map((id) => this.ships.get(id));
      if (named.length === 0 || !named.every((ship) => ship !== undefined && ship.owner === playerId)) return fail('unknown-ship', 'That ship is not yours to command.');
      const ships = named.filter((ship) => !this.isInside(ship!));
      if (ships.length === 0) return fail('contested', INSIDE);
      if (!this.tierOf.has(to)) return fail('unknown-system', 'That system is not on the map.');
      if ((ships as Ship[]).some((ship) => this.stopped(ship))) return fail('contested', STOPPED);
      const groups = new Map<string, Ship[]>();
      for (const ship of ships as Ship[]) {
        const key = ship.journey ? `flying|${ship.journey.convoy ?? ship.id}` : `docked|${ship.at}`;
        const group = groups.get(key);
        if (group) group.push(ship);
        else groups.set(key, [ship]);
      }
      const leaving = [...groups.values()].filter(([lead]) => lead!.journey || lead!.at !== to);
      if (leaving.length === 0) return fail('already-there', ships.length === 1 ? 'That ship is already there.' : 'Those ships are already there.');
      // With the Compass awake, those who have a way to go are there in a moment, all of them together.
      const waiting = leaving.filter(([lead]) => !lead!.journey);
      const crosses = waiting.length > 0 && this.hasAwake(playerId, 'compass') && waiting.some((group) => this.isLong(group, to, now));
      if (crosses) {
        this.changeRelic(this.relics.get('compass')!, { awake: null });
        this.tell(playerId, `The Compass has opened a way to ${this.placeName(to)}.`, { system: to, tone: 'good' });
      }
      for (const group of leaving) {
        const journey = group[0]!.journey;
        if (!journey && crosses) this.setOut(group, { stops: [{ id: group[0]!.at, at: now, lane: null }, { id: to, at: now + CROSSING_MS, lane: GATE_LANE }], passed: 0 }, now);
        else if (!journey) this.depart(group, to, now);
        else if (journey.stops.at(-1)!.id !== to || signalAhead(journey, now)) {
          const redirected = redirectJourney(this.graphOf(playerId), journey, to, now, this.blockadesAgainst(playerId), this.paceOf(group, to));
          if (!redirected) return fail('unknown-system', 'No route leads there.');
          this.fly(group, redirected);
        }
        for (const ship of group) {
          // An order given by hand ends a patrol, or an escort.
          if (ship.order.kind === 'patrol' || ship.order.kind === 'escort') ship.order = { kind: 'guard' };
          this.changed(ship);
        }
      }
      return { ok: true };
    })();
    this.finish(now);
    return outcome;
  }

  /** Puts ships on the same journey, as a convoy if there are several. */
  private fly(ships: Ship[], journey: Journey): void {
    const { convoy: _, ...course } = journey;
    const convoy = ships.length > 1 ? `c_${Math.floor(this.clock).toString(36)}_${++this.convoys}` : undefined;
    for (const ship of ships) ship.journey = { ...structuredClone(course), ...(convoy && { convoy }) };
  }

  /** The ships flying with one that is under way, itself included. */
  private convoyOf(ship: Ship): Ship[] {
    const convoy = ship.journey?.convoy;
    return convoy === undefined ? [ship] : [...this.ships.values()].filter((other) => other.journey?.convoy === convoy);
  }

  /** Whether a system has a station of a kind that works, for whoever holds it. */
  private stationAt(system: string, kind: StationKind): boolean {
    const holder = this.holdings.get(system);
    return this.natives && holder !== undefined && !this.dark.has(system) && hasStation(this.worksAt(system), kind) && paceWhen(this.shortOf(holder), kind) > 0;
  }

  /** Whether a warlord's fortress still stands at a system, which nobody can take until it does not. */
  private warlordsFort(system: string): boolean {
    return this.strongholds.has(system) && !this.holdings.has(system) && !this.wild.has(system) && hasStation(this.worksAt(system), 'fortress');
  }

  /** Whether a system is a warlord's, who deals with nobody. */
  private isWarlords(system: string): boolean {
    return this.strongholds.has(system) && !this.holdings.has(system) && !this.wild.has(system) && this.wardensAt(system) > 0;
  }

  /** Whether a player has the use of a station of a kind at a system: their own, or an ally's. */
  private hasUse(playerId: string, system: string, kind: StationKind, t: number): boolean {
    return this.stationAt(system, kind) && !this.hostile(playerId, this.holdings.get(system)!, system, t);
  }

  /** How long a journey a player's ships start at a system takes, as a share of what it would without a relay there. */
  private relayAt(playerId: string, system: string, t: number): number {
    return this.hasUse(playerId, system, 'relay', t) ? RELAY_TIME : 1;
  }

  /** Whether a player has a sensor array at a system or next to it. An ally's covers the system it is at. */
  private senses(playerId: string, system: string, t: number): boolean {
    const near = this.graph.edges[this.graph.index.get(system)!]!.map((edge) => this.graph.ids[edge.to]!);
    return this.hasAwake(playerId, 'lantern') || this.hasUse(playerId, system, 'sensors', t) || near.some((other) => this.holdings.get(other) === playerId && this.stationAt(other, 'sensors'));
  }

  /** The fortress of a system, as a fighter, with the hull it has now. */
  private fortAt(system: string): { id: string; hull: number; fit: 'fortress' }[] {
    if (!this.stationAt(system, 'fortress') && !this.warlordsFort(system)) return [];
    const [fort] = this.fields.get(system)?.fortified ?? [];
    return [{ id: depotId({ body: ORBIT, kind: 'fortress' }), hull: fort?.hull ?? FORTRESS.hull, fit: 'fortress' }];
  }

  /** The pace ships travel at together: that of the slowest. */
  private paceOf(ships: Ship[], to: string): number {
    return Math.max(...ships.map((ship) => this.speedOf(ship, to)));
  }

  /** The pace a player builds and carries at: the game's, or quicker while they are new to it. */
  private paceFor(owner: string, t: number): number {
    const account = this.accounts.get(owner);
    return this.natives && account && hasHeadStart(this.pace, account.createdAt, t, this.heldBy(owner)) ? QUICK_PACE : this.pace;
  }

  private heldBy(owner: string): number {
    let held = 0;
    for (const holder of this.holdings.values()) if (holder === owner) held++;
    return held;
  }

  /** Sends ships docked together on their way. Leaving abandons a claim in progress; a fleetmate still docked there starts it afresh. */
  private depart(ships: Ship[], to: string, t: number): void {
    const from = ships[0]!.at;
    const journey = planJourney(this.graphOf(ships[0]!.owner), from, to, t, this.blockadesAgainst(ships[0]!.owner), this.paceOf(ships, to) * this.relayAt(ships[0]!.owner, from, t));
    if (journey) this.setOut(ships, journey, t);
  }

  /** Whether a journey is long enough for the Compass to be worth it. */
  private isLong(ships: Ship[], to: string, t: number): boolean {
    const journey = planJourney(this.graphOf(ships[0]!.owner), ships[0]!.at, to, t, this.blockadesAgainst(ships[0]!.owner), this.paceOf(ships, to));
    return !journey || journey.stops.at(-1)!.at - t > 2 * CROSSING_MS;
  }

  /** Has ships docked together leave on a journey. */
  private setOut(ships: Ship[], journey: Journey, t: number): void {
    const from = ships[0]!.at;
    for (const ship of ships) {
      // It takes the damage it has with it.
      const hull = this.hullAt(ship, t);
      this.fields.get(from)?.remove(ship.id);
      this.hulls.delete(ship.id);
      this.keepHull(ship.id, hull, t);
    }
    this.fly(ships, journey);
    for (const ship of ships) {
      this.shaken.delete(ship.id);
      if (ship.claim) {
        ship.claim = null;
        const heir = this.dockedAt(from).find((s) => s.owner === ship.owner);
        if (heir) {
          this.beginClaim(heir, t);
          this.changed(heir);
        }
      }
      this.changed(ship);
    }
  }

  /**
   * Gives a ship its standing order. A patrol runs between where the ship is,
   * or is heading, and `to`, and starts at once. An escort goes with the
   * freighter of the system `to`, or else of the one where the ship is, or is heading.
   */
  setOrder(playerId: string, shipId: string, kind: Order['kind'], to?: string): Outcome {
    const now = this.now();
    this.advance(now);
    const outcome = ((): Outcome => {
      if (!this.accounts.has(playerId)) return fail('not-joined', 'Join before giving orders.');
      const ship = this.ships.get(shipId);
      if (!ship || ship.owner !== playerId) return fail('unknown-ship', 'That ship is not yours to command.');
      if (kind === 'guard' || kind === 'relieve') {
        if (ship.order.kind === kind) return { ok: true };
        ship.order = { kind };
        this.changed(ship);
        return { ok: true };
      }
      const stops = ship.journey?.stops;
      const base = stops ? stops[stops.length - 1]!.id : ship.at;
      if (kind === 'escort') {
        const freighter = this.freighterOf(to ?? base);
        if (!freighter) return fail('bad-order', 'No freighter carries from there. Choose a system that makes something, away from your capital.');
        if (freighter.owner !== playerId && this.hostile(freighter.owner, playerId, freighter.home, now)) return fail('bad-order', 'That freighter belongs to a rival.');
        if (ship.order.kind === 'escort' && ship.order.of === freighter.home) return { ok: true };
        ship.order = { kind: 'escort', of: freighter.home };
        this.changed(ship);
        return { ok: true };
      }
      if (!to || !this.tierOf.has(to)) return fail('unknown-system', 'That system is not on the map.');
      if (to === base) return fail('bad-order', 'A patrol needs two different systems.');
      ship.order = { kind: 'patrol', between: [base, to] };
      if (!ship.journey) this.depart([ship], to, now);
      else this.changed(ship);
      return { ok: true };
    })();
    this.finish(now);
    return outcome;
  }

  /** Moves a player's watch so that one begins at `at`. Sieges already under way keep the end they were given. */
  setWatch(playerId: string, at: number): Outcome {
    const now = this.now();
    this.advance(now);
    const account = this.accounts.get(playerId);
    if (!account) return fail('not-joined', 'Join before setting a watch.');
    account.watch = at % paced(WATCH_CYCLE_MS, this.pace);
    this.store.saveAccount(account);
    this.touched.players.add(playerId);
    this.finish(now);
    return { ok: true };
  }

  /** Whether ships can be built at a system by whoever holds it and their allies: it has a shipyard, as every capital does. Without natives there is nothing to build one with, and they can be built anywhere. */
  private shipyardAt(system: string): boolean {
    const holder = this.holdings.get(system);
    return holder !== undefined && (!this.natives || this.accounts.get(holder)?.capital === system || hasStation(this.worksAt(system), 'shipyard'));
  }

  private hasPort(system: string, works = this.worksAt(system)): boolean {
    return hasPort(systemDetail(this.seed, this.systems.get(system)!), works);
  }

  /** Whether the shipyard at a system has something added to it that works. */
  private partAt(system: string, kind: PartKind): boolean {
    return !this.natives || hasStation(this.worksAt(system), kind);
  }

  /** Whether a player can have ships worked on at a system, or `building` there, and if so the allied people who would do it, if any. */
  private yard(playerId: string, at: string, fit: Fit, t: number, building = false): { builders: People | null; goods: Goods } | { refused: Outcome } {
    const { pirate } = this.accounts.get(playerId)!;
    if (pirate) {
      if (pirate.den !== at) return { refused: fail('piracy', pirate.den === null ? 'Without a den you have nowhere to build or refit. Take over another.' : `A pirate builds and refits only at their den, at ${this.placeName(pirate.den)}.`) };
      return this.contested(playerId, at, t) ? { refused: fail('contested', 'Enemy ships are docked there.') } : { builders: null, goods: {} };
    }
    const holder = this.holdings.get(at);
    // Peoples who are allies build ships too.
    const builders = this.stance(playerId, at) === 'ally' ? this.peopleAt(at) : null;
    if (!builders && (holder === undefined || this.hostile(holder, playerId, at, t))) return { refused: fail('not-yours', 'You can only build and refit at a system held by you or an ally, or whose people are your allies.') };
    if (this.contested(playerId, at, t)) return { refused: fail('contested', 'Enemy ships are docked there.') };
    if (fit === 'flagship') {
      if (holder !== playerId || !this.yardWorks(at)) return { refused: fail('no-great', 'A flagship can only be built where you have a great yard that is finished and working.') };
      if ([...this.fleetOf(playerId), ...this.buildsOf(playerId)].some((ship) => ship.fit === 'flagship')) return { refused: fail('no-great', 'You have a flagship already. There is only ever one.') };
    }
    if (this.dark.has(at)) return { refused: fail('cut-off', holder === playerId ? 'That system is cut off from your capital and has gone dark.' : 'That system is cut off from its capital and has gone dark.') };
    if (building && !builders && fit !== 'flagship' && !this.shipyardAt(at)) return { refused: fail('no-work', this.hasPort(at) ? 'Ships are built at a shipyard. Build one in orbit there first.' : 'Ships are built at a shipyard, which needs a city on the main world. Build that there first.') };
    const goods = this.goodsAt(playerId, at);
    const part = FIT_PART[fit];
    if (builders ? !peopleBuild(this.economy.get(at) ?? null, fit) : part && !this.partAt(at, part)) {
      return { refused: fail('no-industry', builders ? `The people there cannot build a ${FITS[fit].name}.` : `A ${FITS[fit].name} needs ${oneOf(part!)} there, as part of the shipyard.`) };
    }
    return { builders, goods };
  }

  /** Changes the fit of a docked ship, anywhere its owner could build one. */
  refit(playerId: string, shipId: string, fit: Fit): Outcome {
    const now = this.now();
    this.advance(now);
    const outcome = ((): Outcome => {
      const account = this.accounts.get(playerId);
      if (!account) return fail('not-joined', 'Join before refitting.');
      const ship = this.ships.get(shipId);
      if (!ship || ship.owner !== playerId) return fail('unknown-ship', 'That ship is not yours to command.');
      if (ship.fit === fit) return { ok: true };
      if (ship.fit === 'flagship') return fail('no-great', 'A flagship is never anything else.');
      if (fit === 'rigger') return fail('no-work', 'A Rigger is built as one.');
      if (ship.journey) return fail('no-presence', 'A ship can only be refitted while it is docked.');
      if (this.roaming(ship)) return fail('no-presence', 'Bring that ship in from the outskirts to refit it.');
      const yard = this.yard(playerId, ship.at, fit, now);
      if ('refused' in yard) return yard.refused;
      const cost = this.hasUse(playerId, ship.at, 'drydock', now) ? 0 : refitPrice(yard.builders?.craft ?? null, yard.goods, fit);
      const missing = this.spend(account, { credits: cost, ...this.stockFor(fit) }, now);
      if (missing.length > 0) return fail('too-poor', `You still need ${inWords(missing)} for that refit.`);
      // It is as damaged after as before.
      const kept = this.hulls.get(ship.id);
      if (kept) this.hulls.set(ship.id, { hull: (kept.hull / FITS[ship.fit].hull) * FITS[fit].hull, at: kept.at });
      this.fields.get(ship.at)?.refit(ship.id, fit);
      ship.fit = fit;
      this.changed(ship);
      return { ok: true };
    })();
    this.finish(now);
    return outcome;
  }

  /**
   * Starts building a ship at a system the player or one of their allies
   * holds, or queues it behind those of theirs already ordered there. It is
   * paid for at once, and takes as long as there are people there to build it.
   */
  build(playerId: string, at: string, fit: Fit = 'cutter'): Outcome {
    const now = this.now();
    this.advance(now);
    const outcome = ((): Outcome => {
      const account = this.accounts.get(playerId);
      if (!account) return fail('not-joined', 'Join before building.');
      if (fit === 'rigger' && (!this.natives || account.pirate)) return fail('piracy', 'You have nothing for a Rigger to build on.');
      const yard = this.yard(playerId, at, fit, now, true);
      if ('refused' in yard) return yard.refused;
      const ordered = this.buildsOf(playerId);
      const riggers = ordered.filter((build) => build.fit === 'rigger').length;
      const mostRiggers = rigLimit(this.heldBy(playerId));
      if (fit === 'rigger' && this.riggersOf(playerId).length + riggers >= mostRiggers) return fail('fleet-full', `You can have at most ${mostRiggers} Riggers. Hold more systems to have more.`);
      const fleet = this.fleetOf(playerId).length + ordered.length - riggers;
      const most = this.fleetLimitOf(playerId);
      if (this.fleetWorth(playerId) + shipsWorth([{ fit }]) > most) return fail('fleet-full', `${fit === 'flagship' ? `A flagship counts as ${shipsWorth([{ fit }])} ships. ` : ''}Your fleet can have at most ${most} ships.${account.pirate || !this.natives ? '' : ' Larger cities let you have more.'}`);
      const cost = fit === 'flagship' ? FLAGSHIP_CREDITS : fit === 'rigger' ? RIGGER_CREDITS : shipPrice(fleet, yard.builders?.craft ?? null, yard.goods, fit);
      const missing = this.spend(account, { credits: cost, ...this.stockFor(fit) }, now);
      if (missing.length > 0) return fail('too-poor', `You still need ${inWords(missing)} for a ${FITS[fit].name}.`);
      // A yard works on one ship of each pilot's at a time: this one starts when those of theirs before it are done.
      const queue = this.queueOf(playerId, at);
      const startedAt = yardFree(now, queue.filter((other) => sameYard(other, { fit })).map((build) => build.doneAt));
      const build: Build = { id: newShipId(now), owner: playerId, at, fit, paid: cost, locked: queue.some((other) => other.locked), startedAt, doneAt: startedAt + paced(fit === 'flagship' ? FLAGSHIP_MS : this.lairs.get(at) === playerId ? DEN_BUILD_MS : this.population.get(at)!.buildMs, this.paceFor(playerId, now)) };
      this.builds.set(build.id, build);
      this.store.saveBuild(build);
      this.touched.builds.add(build.id);
      return { ok: true };
    })();
    this.finish(now);
    return outcome;
  }

  /**
   * Cancels a ship that has not been delivered yet, for part of its price. Those queued behind it move up.
   * While enemies are there only one can be, so that a long queue is a risk and a short one is not.
   */
  cancel(playerId: string, id: string): Outcome {
    const now = this.now();
    this.advance(now);
    const outcome = ((): Outcome => {
      if (!this.accounts.has(playerId)) return fail('not-joined', 'Join before cancelling a ship.');
      const build = this.builds.get(id);
      if (!build || build.owner !== playerId) return fail('unknown-build', 'That ship is no longer being built.');
      if (build.locked) return fail('locked', 'You can cancel only one ship there until the enemy ships have gone.');
      const attacked = this.enemiesAt(playerId, build.at, now);
      const queue = this.queueOf(playerId, build.at);
      for (const other of queue) {
        if (other === build || other.locked === attacked || !attacked) continue;
        other.locked = attacked;
        this.store.saveBuild(other);
        this.touched.builds.add(other.id);
      }
      this.dropBuild(build);
      this.reflow(playerId, build.at, now, build);
      this.earn(playerId, cancelRefund(build), now);
      this.gatherStock(playerId, stockRefund(this.stockFor(build.fit)), now);
      return { ok: true };
    })();
    this.finish(now);
    return outcome;
  }

  /** Buys one defence level for a system the player holds. */
  fortify(playerId: string, at: string): Outcome {
    const now = this.now();
    this.advance(now);
    const outcome = this.fortifyAt(playerId, at, now);
    this.finish(now);
    return outcome;
  }

  private fortifyAt(playerId: string, at: string, now: number): Outcome {
    const account = this.accounts.get(playerId);
    if (!account) return fail('not-joined', 'Join before fortifying.');
    if (this.holdings.get(at) !== playerId) return fail('not-yours', 'You can only fortify a system you hold.');
    if (this.contested(playerId, at, now)) return fail('contested', 'Enemy ships are docked there.');
    if (this.dark.has(at)) return fail('cut-off', 'That system is cut off from your capital and has gone dark.');
    if (this.fields.get(at)?.underFire(now, UNDER_FIRE_MS)) return fail('contested', 'Its batteries are under fire.');
    const batteries = this.gunsAt(at).map((gun) => gun.hull);
    if (batteries.length >= MAX_DEFENCE) return fail('max-defence', 'It has all the defences it can.');
    let owned = 0;
    for (const [system, levels] of this.defences) {
      if (this.holdings.get(system) === playerId) owned += levels.length;
    }
    const cost = fortifyCost(owned, this.goodsAt(playerId, at));
    if (!this.pay(account, cost, now)) return fail('too-poor', `The next defence level costs ${cost} credits.`);
    this.setDefence(at, [...batteries, BATTERY.hull]);
    return { ok: true };
  }

  /** Mends every battery of a system the player holds. */
  repair(playerId: string, at: string): Outcome {
    const now = this.now();
    this.advance(now);
    const outcome = this.repairAt(playerId, at, now);
    this.finish(now);
    return outcome;
  }

  private repairAt(playerId: string, at: string, now: number): Outcome {
    const account = this.accounts.get(playerId);
    if (!account) return fail('not-joined', 'Join before repairing.');
    if (this.holdings.get(at) !== playerId) return fail('not-yours', 'You can only repair a system you hold.');
    if (this.contested(playerId, at, now)) return fail('contested', 'Enemy ships are docked there.');
    if (this.dark.has(at)) return fail('cut-off', 'That system is cut off from your capital and has gone dark.');
    const field = this.fields.get(at);
    if (field?.underFire(now, UNDER_FIRE_MS)) return fail('contested', 'Its batteries are under fire.');
    const batteries = this.gunsAt(at).map((gun) => gun.hull);
    const cost = repairCost(batteries, this.goodsAt(playerId, at));
    if (cost === 0) return fail('no-damage', 'Its defences are not damaged.');
    if (!this.pay(account, cost, now)) return fail('too-poor', `Repairs cost ${cost} credits.`);
    field?.repair();
    this.setDefence(at, batteries.map(() => BATTERY.hull));
    return { ok: true };
  }

  /**
   * Leaves a player's ships at a system to fight by themselves whatever is
   * hostile to them there, because they would rather not fly them. It is
   * settled at once: against its holder's batteries and ships first, then any
   * other enemy's ships, then its wardens. Theirs break off at half strength,
   * for the nearest system that is safe for them.
   * Refused while an enemy is flying ships of their own there.
   */
  autofight(playerId: string, at: string): Outcome {
    const now = this.now();
    this.advance(now);
    const outcome = ((): Outcome => {
      if (!this.accounts.has(playerId)) return fail('not-joined', 'Join before giving orders.');
      const here = this.dockedAt(at).filter((ship) => !this.roaming(ship));
      let left = here.filter((ship) => ship.owner === playerId);
      if (left.length === 0) return fail('no-ships', 'You have no ships there to fight.');
      if (this.natives) this.syncFields(now);
      const { patrol } = this.accounts.get(playerId)!.troubles;
      if (patrol?.system === at) {
        const { attacker } = this.fight(left, [], at, now, { passing: false, stand: 'b', garrison: 'patrol' });
        if (attacker.fled) this.sendBack(this.accounts.get(playerId)!, now);
        else this.goOn(patrol, now);
        return { ok: true };
      }
      // Ships that have fallen back from one battle are not sent into the next.
      const still = (ships: Ship[]) => (this.fellBack.has(`${playerId}|${at}`) ? [] : ships.filter((ship) => this.ships.has(ship.id)));
      const sack = this.sackAt(at);
      const ransacked = sack && !this.hostile(sack.id, playerId, at, now) ? sack : null;
      if (ransacked) {
        this.settleSack(ransacked, now, playerId);
        left = still(left);
      }
      const raided = this.raidAt(at);
      const robbers = raided && !this.hostile(raided.owner, playerId, at, now) ? raided : null;
      if (robbers) {
        this.settleRaid(robbers, now, playerId);
        left = still(left);
      }
      const plea = this.stance(playerId, at) === 'enemy' ? null : this.pleaHere(at);
      if (plea) {
        // Whoever stands up for a people has no deal with the raiders there any more.
        if (this.paidOff(playerId, at)) this.fields.get(at)?.quarrel(playerId);
        this.settlePlea(plea, now, playerId);
        left = still(left);
      }
      const holder = this.holdings.get(at);
      const armed = this.heldOff(playerId, at, now) ? holder : undefined;
      const enemies = here.filter((ship) => this.hostile(ship.owner, playerId, at, now));
      const pilots = [...new Set(enemies.map((ship) => ship.owner))].sort((a, b) => Number(b === holder) - Number(a === holder));
      const flying = pilots.find((id) => this.watches(id, at));
      if (flying) return fail('contested', `${this.nameOf(flying)} is flying the ships there. Take command of yours.`);
      const foes: (() => { attacker: Force } | null)[] = pilots.map((id) => () => this.fight(left, enemies.filter((ship) => ship.owner === id), at, now, { passing: false, stand: 'b', garrison: id === armed ? 'batteries' : null }));
      if (armed && !pilots.includes(armed)) foes.unshift(() => this.fight(left, [], at, now, { passing: false, stand: 'b', garrison: 'batteries' }));
      if (this.stance(playerId, at) === 'enemy' || (this.isWild(at) && this.wardensAt(at) > 0)) foes.push(() => this.fight(left, [], at, now, { passing: false, stand: 'b', garrison: 'wardens' }));
      if (this.warlordsFort(at)) foes.push(() => this.fight(left, [], at, now, { passing: false, stand: 'b', garrison: 'fort' }));
      // Raiders fight whoever wants the system, or hunts the pirate whose den it is. They leave pirates be, unless one means to have the system, or the den.
      const { pirate } = this.accounts.get(playerId)!;
      const lair = this.lairs.get(at);
      const wantsDen = pirate !== null && pirate.den === null && pirate.settling !== at && this.canBeLair(at);
      if (pirate && lair !== playerId && (wantsDen || lair !== undefined || pirate.settling === at)) this.fields.get(at)?.quarrel(playerId);
      const hunting = lair === undefined ? !pirate || wantsDen || !this.fields.get(at)?.atPeace(playerId) : lair !== playerId;
      const nest = () => hunting && (this.raidersHold(at) || lair !== undefined || wantsDen);
      if (hunting && (foes.length > 0 || nest())) {
        foes.push(() => (nest() && this.raidersAt(at) > 0 ? this.fight(left, [], at, now, { passing: false, stand: 'b', garrison: 'raiders' }) : null));
        foes.push(() => (nest() && !wantsDen && this.denAt(at) !== null ? this.fight(left, [], at, now, { passing: false, stand: 'b', garrison: 'den' }) : null));
      }
      // Its worlds may have risen before, or do so once everything else that guards them is gone.
      if ((!pirate || pirate.settling === at) && (foes.length > 0 || this.hasRisen(at))) {
        foes.push(() => {
          this.syncFields(now);
          return this.fields.get(at)?.uprising ? this.fight(left, [], at, now, { passing: false, stand: 'b', garrison: 'rebels' }) : null;
        });
      }
      if ((robbers || ransacked || plea) && (foes.length === 0 || left.length === 0)) return { ok: true };
      if (foes.length === 0) return fail('no-enemy', 'There is nobody there to fight.');
      for (const meet of foes) {
        const fled = meet()?.attacker.fled ?? false;
        left = left.filter((ship) => this.ships.has(ship.id));
        if (fled) this.fallBack(left, at, now, playerId);
        if (fled || left.length === 0) break;
      }
      return { ok: true };
    })();
    // Whatever stood in the way may be gone, and the ships there can start on the system.
    this.advance(now);
    this.finish(now);
    return outcome;
  }

  /**
   * Makes a system the player holds their capital. Moving a capital costs
   * credits, and the new one must not have gone dark: a player whose capital
   * is surrounded has until their reserves run out to move it. A player who
   * has lost their capital plants a new one anywhere they hold, for nothing.
   */
  setCapital(playerId: string, at: string): Outcome {
    const now = this.now();
    this.advance(now);
    const outcome = ((): Outcome => {
      const account = this.accounts.get(playerId);
      if (!account) return fail('not-joined', 'Join before choosing a capital.');
      if (this.holdings.get(at) !== playerId) return fail('not-yours', 'Your capital must be a system you hold.');
      if (account.capital === at) return { ok: true };
      if (this.contested(playerId, at, now)) return fail('contested', 'Enemy ships are docked there.');
      if (account.capital !== null) {
        if (this.dark.has(at)) return fail('cut-off', 'That system has gone dark. Link it to your capital first.');
        if (!this.pay(account, RELOCATE_COST, now)) return fail('too-poor', `Moving your capital costs ${RELOCATE_COST} credits.`);
      }
      account.capital = at;
      this.settleDown(at);
      // A capital is not for ruling by fear.
      const tyrant = this.governorAt(at);
      if (tyrant && isCruel(tyrant.strength)) {
        tyrant.at = tyrant.dilemma = null;
        this.changedGovernor(tyrant);
        this.tell(playerId, `Your capital would never stand for ${tyrant.name}, who waits for another post.`);
      }
      if (account.troubles.raid?.rebels && account.troubles.raid.system === at) this.endRaid(account);
      // Its pilot runs a capital themselves.
      if (this.works.get(at)?.role) this.changeWorks(at, { role: undefined }, now);
      this.store.saveAccount(account);
      this.touched.players.add(playerId);
      this.supplyStale = true;
      return { ok: true };
    })();
    this.finish(now);
    return outcome;
  }

  /**
   * Has a docked ship take aboard the relic resting where it is, which its
   * owner must hold, or set down the one it carries, wherever it is docked.
   * A relic does nothing while it is carried.
   */
  moveRelic(playerId: string, shipId: string, action: 'load' | 'unload'): Outcome {
    const now = this.now();
    this.advance(now);
    const outcome = ((): Outcome => {
      if (!this.accounts.has(playerId)) return fail('not-joined', 'Join before moving relics.');
      const ship = this.ships.get(shipId);
      if (!ship || ship.owner !== playerId) return fail('unknown-ship', 'That ship is not yours to command.');
      if (ship.journey) return fail('no-relic', 'A ship must be docked to take a relic aboard or set one down.');
      const carried = this.cargoOf(ship.id);
      if (action === 'unload') {
        if (!carried) return fail('no-relic', 'That ship is not carrying a relic.');
        const there = this.restingAt(ship.at);
        if (there) return fail('no-relic', `${relicKind(there.id).name} rests here already. There is room for one.`);
        this.setRelic(carried, ship.at, null);
        this.record('relic', `${this.nameOf(playerId)} set ${relicKind(carried.id).name} down at ${this.placeName(ship.at)}.`, ship.at, playerId);
        return { ok: true };
      }
      if (carried) return fail('no-relic', `That ship already carries ${relicKind(carried.id).name}.`);
      const relic = [...this.relics.values()].find((r) => r.carrier === null && r.at === ship.at);
      if (!relic) return fail('no-relic', 'No relic rests there.');
      if (this.holdings.get(ship.at) !== playerId) return fail('not-yours', 'You must hold the system a relic rests at to take it aboard.');
      this.setRelic(relic, ship.at, ship.id);
      this.record('relic', `${this.nameOf(playerId)} carried ${relicKind(relic.id).name} off from ${this.placeName(ship.at)}.`, ship.at, playerId);
      return { ok: true };
    })();
    this.finish(now);
    return outcome;
  }

  /** The relic a ship is carrying, if any. */
  private cargoOf(shipId: string): Relic | undefined {
    for (const relic of this.relics.values()) {
      if (relic.carrier === shipId) return relic;
    }
    return undefined;
  }

  /** Puts a relic somewhere: at rest at a system, or aboard a ship there. */
  private setRelic(relic: Relic, at: string, carrier: string | null): void {
    relic.at = carrier === null ? this.roomFor(relic, at) : at;
    relic.carrier = carrier;
    this.store.saveRelic(relic);
    this.touched.relics.add(relic.id);
    // The Lantern feeds supply from wherever it rests.
    this.supplyStale = true;
  }

  private restingAt(system: string): Relic | undefined {
    return [...this.relics.values()].find((relic) => relic.carrier === null && relic.at === system);
  }

  /** Where a relic comes to rest that is let go of at a system: there, or if another has the room, at the nearest system without one, and one of the same pilot's if they have any. */
  private roomFor(relic: Relic, at: string): string {
    const taken = (system: string) => (this.restingAt(system) ?? relic) !== relic;
    if (!taken(at)) return at;
    const holder = this.holdings.get(at);
    const near = [at];
    for (const system of near) for (const { to } of this.graph.edges[this.graph.index.get(system)!]!) if (!near.includes(this.graph.ids[to]!)) near.push(this.graph.ids[to]!);
    const free = near.filter((system) => !taken(system));
    return (holder === undefined ? undefined : free.find((system) => this.holdings.get(system) === holder)) ?? free[0] ?? at;
  }

  /** Whether a player wields a relic: holds the system it rests at, supplied. */
  private wields(playerId: string, power: RelicPower): boolean {
    const relic = this.relics.get(power);
    return relic !== undefined && relicWielder(relic, (system) => this.holdings.get(system), (system) => this.dark.has(system)) === playerId;
  }

  // What there is to learn of the relics, who has had them, and what they do
  // when they are woken: see lore.ts.

  /** What a player knows of every relic, for those they know anything of. */
  loreFor(playerId: string): Lore[] {
    return [...this.relics.keys()].map((relic) => this.loreAt(playerId, relic)).filter(({ parts, reading }) => parts.length > 0 || reading !== null);
  }

  private loreAt(playerId: string, relic: RelicPower): Lore {
    const key = `${playerId}|${relic}`;
    return { relic, parts: [...(this.lore.get(key) ?? [])], reading: this.studying.get(key) ?? null };
  }

  private sendLore(playerId: string, relic: RelicPower): void {
    this.afterwards(() => this.onLore(playerId, this.loreAt(playerId, relic)));
  }

  /** Whether a player may read what is written on a relic: one that nobody holds, or that they or an ally do. */
  private mayStudy(playerId: string, relic: Relic): boolean {
    const holder = this.holdings.get(relic.at);
    return holder === undefined || holder === playerId || this.accounts.get(playerId)!.allies.includes(holder);
  }

  /** A player learns a part of a relic's story. Knowing all of it earns them Renown, and all there is of all five a trim. */
  private learnLore(playerId: string, power: RelicPower, part: number): void {
    const key = `${playerId}|${power}`;
    const parts = [...new Set([...(this.lore.get(key) ?? []), part])].sort((a, b) => a - b);
    this.lore.set(key, parts);
    this.store.saveLore({ player: playerId, relic: power, parts });
    this.sendLore(playerId, power);
    const { name } = relicKind(power);
    const { title } = loreOf(this.seed, power)[part]!;
    const relic = this.relics.get(power)!;
    if (!knowsAll(parts)) {
      // Whoever reads it sees it for themselves. What is heard elsewhere says where to look for the rest.
      if (part === ECHO) this.tell(playerId, `You have heard something of ${lowerFirst(name)}${relic.carrier === null ? `, which rests at ${this.placeName(relic.at)}` : ''}: “${title}”.`, { log: true, system: relic.at });
      return;
    }
    this.characters.heard('learnt', playerId, this.clock);
    const account = this.accounts.get(playerId)!;
    account.renown += LORE_RENOWN;
    const all = this.relics.size === RELICS.length && RELICS.every((kind) => knowsAll(this.lore.get(`${playerId}|${kind.power}`) ?? []));
    if (all && !account.trims.includes(LORE_TRIM)) account.trims = [...account.trims, LORE_TRIM];
    this.store.saveAccount(account);
    this.touched.players.add(playerId);
    this.tell(playerId, `You know the whole story of ${lowerFirst(name)}, which earns you ${LORE_RENOWN} Renown. Whoever holds it and knows that much can wake it.${all ? ' That is all five. Look at them together.' : ''}`, { tone: 'good', log: true });
    this.record('relic', `${account.name} learnt the whole story of ${lowerFirst(name)}.`, relic.carrier === null ? relic.at : null, playerId);
  }

  /** What is told of relics away from them: there may be something of one in what a player has just found. */
  private overhear(playerId: string, source: EchoSource): void {
    if (!this.accounts.has(playerId) || this.accounts.get(playerId)!.bot) return;
    const could = [...this.relics.keys()].filter((power) => echoOf(power) === source && !(this.lore.get(`${playerId}|${power}`) ?? []).includes(ECHO));
    for (const power of could) {
      const seen = (this.lore.get(`${playerId}|${power}`) ?? []).length > 0;
      if (this.random() >= ECHO_CHANCE[source][Number(seen)]!) continue;
      return this.learnLore(playerId, power, ECHO);
    }
  }

  /** Has pilots see and read the relics their ships are beside, notes who has each, and lets those that have been awake for long enough go back to sleep. */
  private tendRelics(now: number): void {
    const resting = new Map([...this.relics.values()].filter((relic) => relic.carrier === null).map((relic) => [relic.at, relic]));
    const there = new Map<string, Set<number>>();
    for (const ship of this.ships.values()) {
      const relic = ship.journey ? undefined : resting.get(ship.at);
      if (!relic || this.accounts.get(ship.owner)?.bot !== null) continue;
      const key = `${ship.owner}|${relic.id}`;
      const known = this.lore.get(key) ?? [];
      if (!known.includes(0)) this.learnLore(ship.owner, relic.id, 0);
      if (known.length >= LORE_PARTS || !this.mayStudy(ship.owner, relic)) continue;
      const at = this.fields.get(ship.at)?.placeOf(ship.id);
      const part = at && readableAt(relic.id, relicPost(this.seed, this.systems.get(ship.at)!), known, at);
      if (part != null) there.set(key, (there.get(key) ?? new Set()).add(part));
    }
    for (const [key, reading] of [...this.studying]) {
      const [player, power] = key.split('|') as [string, RelicPower];
      if (there.get(key)?.has(reading.part) && now < reading.doneAt) continue;
      this.studying.delete(key);
      if (there.get(key)?.has(reading.part)) this.learnLore(player, power, reading.part);
      else this.sendLore(player, power);
    }
    for (const [key, parts] of there) {
      const [player, power] = key.split('|') as [string, RelicPower];
      const part = [...parts].find((part) => !this.lore.get(key)?.includes(part));
      if (part === undefined || this.studying.has(key)) continue;
      this.studying.set(key, { part, doneAt: now + STUDY_MS });
      this.sendLore(player, power);
    }
    for (const relic of this.relics.values()) {
      this.noteKeeper(relic, now);
      if (relic.awake && (!isAwake(relic, now) || !this.wields(relic.awake.by, relic.id) || (relic.awake.tide !== undefined && relic.awake.tide < this.tide.n))) this.changeRelic(relic, { awake: null });
    }
  }

  private changeRelic(relic: Relic, change: Partial<Relic>): void {
    Object.assign(relic, change);
    this.store.saveRelic(relic);
    this.touched.relics.add(relic.id);
  }

  /** Brings the list of those who have had a relic up to date. Whoever has it aboard a ship of theirs has it still. */
  private noteKeeper(relic: Relic, now: number): void {
    const keeper = (relic.carrier === null ? this.holdings.get(relic.at) : this.ships.get(relic.carrier)?.owner) ?? null;
    const before = this.keeping.get(relic.id);
    if (keeper === before) return;
    this.keeping.set(relic.id, keeper);
    const last = relic.keepers.at(-1);
    // After a restart it is still whoever had it, by the name they had.
    if (before === undefined && (last?.until === null) === (keeper !== null)) return;
    const lost = keeper !== null ? `${this.nameOf(keeper)} ${relic.carrier === null ? 'took' : 'carried'} it${relic.carrier === null ? '' : ' off'}` : this.wild.has(relic.at) ? 'the Tide came' : this.hasRisen(relic.at) ? 'the people there rose' : 'they lost it';
    const keepers = relic.keepers.map((had) => (had.until === null ? { ...had, until: Math.round(now), end: lost } : had));
    if (keeper !== null) keepers.push({ name: this.nameOf(keeper), since: Math.round(now), until: null, end: null });
    this.changeRelic(relic, { keepers: keepers.slice(-KEEPERS_KEPT) });
  }

  /** Whether a player has woken a relic, and it has yet to do what it does. */
  private hasAwake(playerId: string, power: RelicPower): boolean {
    const relic = this.relics.get(power);
    return relic?.awake?.by === playerId && isAwake(relic, this.clock) && this.wields(playerId, power);
  }

  /** Wakes a relic a player wields and knows all about. Then it has to rest for a good while, whoever has it by then. */
  wake(playerId: string, power: RelicPower, at?: string): Outcome {
    const now = this.now();
    this.advance(now);
    const outcome = ((): Outcome => {
      if (!this.accounts.has(playerId)) return fail('not-joined', 'Join before waking anything.');
      const relic = this.relics.get(power);
      if (!relic) return fail('no-relic', 'There is no such relic in this galaxy.');
      const { name } = relicKind(power);
      if (!this.wields(playerId, power)) return fail('no-relic', `Only whoever wields ${lowerFirst(name)} can wake it.`);
      if (!knowsAll(this.lore.get(`${playerId}|${power}`) ?? [])) return fail('no-relic', `Learn the whole story of ${lowerFirst(name)} first.`);
      if (relic.awake) return fail('no-relic', 'It is awake already.');
      if (relic.restsUntil > now) return fail('no-relic', 'It is still resting.');
      const until = now + paced(RELIC_AWAKE_MS, this.pace);
      if (power === 'anvil') {
        const builds = this.buildsOf(playerId);
        if (builds.length === 0) return fail('no-relic', 'You have no ships being built for it to finish.');
        for (const build of builds) {
          build.startedAt = Math.min(build.startedAt, now);
          build.doneAt = now;
          this.store.saveBuild(build);
          this.touched.builds.add(build.id);
        }
        // They are there at once, unless something holds one up.
        this.advance(now);
      } else if (power === 'anchor') {
        if (at === undefined || this.holdings.get(at) !== playerId) return fail('not-yours', 'Choose a system of yours for it to hold fast.');
        if (this.tideOff) return fail('no-relic', 'There is no Tide for it to hold against.');
        const strike = strikeOn(this.tide, at);
        if (strike && strike.breakers !== null) return fail('no-relic', 'The Tide is there already.');
        relic.awake = { by: playerId, until: null, at, tide: this.tide.n };
      } else {
        relic.awake = { by: playerId, until };
        if (power === 'lantern') this.lightUp(playerId);
      }
      this.changeRelic(relic, { restsUntil: now + paced(RELIC_REST_MS, this.pace) });
      this.record('relic', `${this.nameOf(playerId)} woke ${lowerFirst(name)} at ${this.placeName(relic.at)}. It was heard a long way off.`, relic.at, playerId);
      return { ok: true };
    })();
    this.finish(now);
    return outcome;
  }

  /** The Lantern shows a player what is hidden near their systems, and what every signal is. */
  private lightUp(playerId: string): void {
    const steps = new Map([...this.holdings].filter(([, holder]) => holder === playerId).map(([system]) => [system, 0]));
    for (const [system, step] of steps) {
      this.chart(playerId, system, this.planOf(system).sites.map((site) => site.id));
      if (step >= LANTERN_STEPS) continue;
      for (const { to } of this.graph.edges[this.graph.index.get(system)!]!) if (!steps.has(this.graph.ids[to]!)) steps.set(this.graph.ids[to]!, step + 1);
    }
    for (const signal of this.signals.values()) this.learn(signal, playerId);
  }

  /** The pace a ship travels at to a system: the game's, or quicker for a quick fit, for whoever wields the Compass, and for a new pilot who is not on their way to another's. */
  private speedOf(ship: Ship, to: string): number {
    return ((this.holdings.get(to) ?? ship.owner) === ship.owner ? this.paceFor(ship.owner, this.clock) : this.pace) * FITS[ship.fit].travel * (this.wields(ship.owner, 'compass') ? COMPASS_TIME : 1);
  }

  /** Offers another player an alliance, or accepts the one they offered. */
  ally(playerId: string, otherId: string): Outcome {
    const now = this.now();
    this.advance(now);
    const outcome = ((): Outcome => {
      const me = this.accounts.get(playerId);
      const other = this.accounts.get(otherId);
      if (!me) return fail('not-joined', 'Join before making alliances.');
      if (!other || other === me) return fail('unknown-player', 'There is no such pilot to ally with.');
      if (me.pirate || other.pirate) return fail('piracy', me.pirate ? 'Nobody allies with a pirate.' : `${other.name} is a pirate, and keeps no alliances.`);
      if (me.allies.includes(otherId) || me.offers.includes(otherId)) return { ok: true };
      if (this.riftOf.has(pairKey(playerId, otherId))) return fail('rift', 'Your break with them is still spreading. Wait until it has run its course.');
      if (!other.offers.includes(playerId)) {
        me.offers.push(otherId);
      } else {
        this.makeAllies(me, other, now);
      }
      for (const account of [me, other]) {
        this.store.saveAccount(account);
        this.touched.players.add(account.id);
      }
      return { ok: true };
    })();
    this.finish(now);
    return outcome;
  }

  /** Two players are allies from now on: `me` has taken up an offer of `other`'s. */
  private makeAllies(me: Account, other: Account, t: number): void {
    other.offers = other.offers.filter((id) => id !== me.id);
    me.allies.push(other.id);
    other.allies.push(me.id);
    this.supplyStale = true;
    this.claimsStale = true;
    this.record('alliance', `${other.name} and ${me.name} made an alliance.`, null, me.id);
    this.characters.offerSettled(me.id, other.id, true, t);
    this.characters.offerSettled(other.id, me.id, true, t);
    this.keepNews(other.id, `${me.name} accepted your alliance.`, { tone: 'good', log: true });
    this.keepNews(me.id, `You and ${other.name} are allies.`, { tone: 'good', log: true });
    // Allies do not keep each other's people.
    for (const governor of this.governors.values()) {
      if (governor.captor !== null && [me.id, other.id].includes(governor.captor) && [me.id, other.id].includes(governor.owner)) this.homeAgain(governor, `${this.nameOf(governor.captor)} has let them go.`);
    }
    // Allies do not take each other's systems: claims under way on them stop.
    for (const ship of this.ships.values()) {
      const holder = this.holdings.get(ship.at);
      if (ship.claim && holder && [me.id, other.id].includes(ship.owner) && !this.hostile(ship.owner, holder, ship.at)) {
        ship.claim = null;
        this.changed(ship);
      }
    }
    for (const [who, pilot] of [[me, other], [other, me]] as const) if (who.character === 'marrow') this.characters.pact(who.id, pilot.id, t);
  }

  /**
   * Withdraws an offer to a player, turns theirs down, or breaks an alliance
   * with them. A break starts at `origin`, a system the player holds or has a
   * ship docked at, and spreads from there at ship speed: see frontArrives().
   */
  unally(playerId: string, otherId: string, origin?: string): Outcome {
    const now = this.now();
    this.advance(now);
    const outcome = ((): Outcome => {
      const me = this.accounts.get(playerId);
      const other = this.accounts.get(otherId);
      if (!me) return fail('not-joined', 'Join before ending alliances.');
      if (!other || other === me) return fail('unknown-player', 'There is no such pilot.');
      const wereAllies = me.allies.includes(otherId);
      if (!wereAllies && !me.offers.includes(otherId) && !other.offers.includes(playerId)) return { ok: true };
      if (wereAllies) {
        const present = origin !== undefined && (this.holdings.get(origin) === playerId || this.dockedAt(origin).some((s) => s.owner === playerId));
        if (!present) return fail('no-presence', 'Choose a system you hold, or have a ship docked at, for the break to start from.');
      }
      me.offers = me.offers.filter((id) => id !== otherId);
      other.offers = other.offers.filter((id) => id !== playerId);
      me.allies = me.allies.filter((id) => id !== otherId);
      other.allies = other.allies.filter((id) => id !== playerId);
      for (const account of [me, other]) {
        this.store.saveAccount(account);
        this.touched.players.add(account.id);
      }
      if (!wereAllies) {
        this.characters.offerSettled(playerId, otherId, false, now);
        if (me.character && other.bot === null) this.tell(otherId, `${me.name} has turned down your offer of an alliance.`);
        return { ok: true };
      }

      this.breakUp(playerId, otherId, origin!, now);
      this.characters.did('broke', playerId, otherId, now);
      this.characters.heard('faithless', playerId, now, null, otherId);
      this.record('betrayal', `${me.name} broke with ${other.name} at ${this.placeName(origin!)}. The break is spreading from there.`, origin!, playerId);
      this.keepNews(otherId, `${me.name} broke your alliance at ${this.placeName(origin!)}.`, { system: origin!, tone: 'bad', log: true });
      // It reaches its origin at once.
      this.advance(now);
      return { ok: true };
    })();
    this.finish(now);
    return outcome;
  }

  private breakUp(by: string, other: string, origin: string, t: number): void {
    const rift = this.openRift({ id: newId('r'), by, with: other, origin, at: t, done: 0 });
    this.store.saveRift(rift);
    this.touched.rifts.push(publicRift(rift));
    for (const [who, pilot] of [[by, other], [other, by]] as const) this.characters.noPact(who, pilot);
  }

  /** Starts tracking a rift, working out when it reaches each system. */
  private openRift(saved: SavedRift): OpenRift {
    const hours = this.hoursTo(saved.origin);
    const queue = this.graph.ids
      .map((system, i) => ({ system, at: riftReachesAt(saved, hours[i]!, this.pace) }))
      .sort((x, y) => x.at - y.at || x.system.localeCompare(y.system));
    const rift: OpenRift = { ...saved, queue };
    this.rifts.set(rift.id, rift);
    this.riftOf.set(pairKey(rift.by, rift.with), rift.id);
    return rift;
  }

  /** Travel hours from a system to every system. Any that cannot be reached count as the furthest that can. */
  private hoursTo(system: string): Float64Array {
    let hours = this.hoursFrom.get(system);
    if (!hours) {
      hours = travelHoursFrom(this.graph, system)!;
      const furthest = hours.reduce((max, h) => (Number.isFinite(h) && h > max ? h : max), 0);
      this.hoursFrom.set(system, (hours = hours.map((h) => (Number.isFinite(h) ? h : furthest))));
    }
    return hours;
  }

  /**
   * A rift reaches a system. From now on the two players are enemies there:
   * a ship of one sitting at the other's system is held off by its batteries,
   * or fights them and any ships there, and whoever is left starts a claim.
   */
  private frontArrives(rift: OpenRift, system: string, t: number): void {
    rift.done++;
    const pair = [rift.by, rift.with];
    const theirs = (owner: string) => (owner === rift.by ? rift.with : rift.by);
    const visiting = (ship: Ship) => this.holdings.get(system) === theirs(ship.owner);
    // Visitors first, then the rest; within each, the side that broke it moves first.
    const docked = this.dockedAt(system)
      .filter((ship) => pair.includes(ship.owner))
      .sort((x, y) => Number(visiting(y)) - Number(visiting(x)) || Number(y.owner === rift.by) - Number(x.owner === rift.by) || x.id.localeCompare(y.id));
    if (docked.length > 0 || pair.includes(this.holdings.get(system) ?? '')) this.supplyStale = true;
    this.claimsStale = true;
    for (const owner of new Set(docked.map((ship) => ship.owner))) {
      const ships = docked.filter((ship) => ship.owner === owner && this.ships.has(ship.id));
      if (ships.length === 0) continue;
      const exposed = visiting(ships[0]!) || this.dockedAt(system).some((s) => s.owner === theirs(owner));
      if (!exposed) continue;
      for (const ship of this.engage(ships, system, t)) {
        if (ship.claim) continue;
        this.beginClaim(ship, t);
        if (ship.claim) this.changed(ship);
      }
    }
    if (rift.done < rift.queue.length) {
      this.store.saveRift(rift);
      return;
    }
    this.closeRift(rift);
  }

  private closeRift(rift: Rift): void {
    this.rifts.delete(rift.id);
    this.riftOf.delete(pairKey(rift.by, rift.with));
    this.store.deleteRift(rift.id);
    this.touched.healed.push(rift.id);
  }

  /** Brings the game up to the present: arrivals, battles and finished claims. Call it regularly. */
  tick(): void {
    const now = this.now();
    this.caughtUp = { events: 0, since: now };
    this.advance(now);
    if (this.natives) {
      this.stepFields(now);
      // Clearing a system's wardens lets the ships there claim it at once.
      this.advance(now);
    }
    if (this.natives) this.tendWorks(now);
    if (this.relics.size > 0) this.tendRelics(now);
    if (this.natives) this.tendGreats(now);
    if (this.pirates.size > 0) this.tendPirates();
    if (this.natives) this.tendGovernors(now);
    if (this.dangers) this.tendUnrest(now);
    if (this.natives && now >= this.rolesDue) this.tendRoles(now);
    if (this.story) this.tendStory(now);
    this.characters.tick(now);
    if (now >= this.listenDue) this.listen(now);
    if (now >= this.damageDue) this.keepDamage(now);
    if (now >= this.rollCallDue) this.rollCall(now);
    this.finish(now);
    if (this.natives) this.sendFields();
  }

  /** A player starts watching the space round a system on one of their devices, or stops (null). */
  view(playerId: string, system: string | null, device = playerId): Outcome {
    if (!this.accounts.has(playerId)) return fail('not-joined', 'Join before looking round.');
    if (system === null || !this.natives) this.lookAway(playerId, device);
    else if (!this.tierOf.has(system) && !this.signals.has(system)) return fail('unknown-system', 'That system is not on the map.');
    else {
      const devices = this.viewing.get(playerId);
      if (devices) devices.set(device, system);
      else this.viewing.set(playerId, new Map([[device, system]]));
    }
    return { ok: true };
  }

  private lookAway(playerId: string, device: string): void {
    const devices = this.viewing.get(playerId);
    if (devices?.delete(device) && devices.size === 0) this.viewing.delete(playerId);
  }

  /** Whether a player is watching a system, on any device. */
  private watches(playerId: string, system: string): boolean {
    return [...(this.viewing.get(playerId)?.values() ?? [])].includes(system);
  }

  /** Every player watching a system, with that system: once for each, however many devices they watch it on. */
  private watching(): [playerId: string, system: string][] {
    return [...this.viewing].flatMap(([id, devices]) => [...new Set(devices.values())].map((system): [string, string] => [id, system]));
  }

  /** Sends a player's ships at a system, or those of them listed, to a point in the space round it. */
  steer(playerId: string, system: string, x: number, y: number, ships?: readonly string[], formation?: Formation): Outcome {
    return this.command(playerId, system, (field) => field.steer(playerId, x, y, ships, formation), ships);
  }

  /** Gathers a player's ships at a system, or those of them listed, into a formation; see Field.form(). */
  form(playerId: string, system: string, formation: Formation, ships?: readonly string[]): Outcome {
    return this.command(playerId, system, (field) => field.form(playerId, formation, ships), ships);
  }

  /** Flies a player's ships at a system, or those of them listed, by hand, in a direction; see Field.helm(). */
  helm(playerId: string, system: string, x: number, y: number, ships?: readonly string[]): Outcome {
    return this.command(playerId, system, (field) => field.helm(playerId, x, y, this.fieldClock, ships), Math.hypot(x, y) > 0 ? ships : []);
  }

  /** Sends a player's ships at a system, or those of them listed, after something there; see Field.pursue(). */
  target(playerId: string, system: string, id: string, ships?: readonly string[]): Outcome {
    return this.command(playerId, system, (field) => {
      // What has just been destroyed or lost sight of is not worth a word.
      const den = this.signals.has(system) ? 0 : this.denAt(system);
      field.pursue(playerId, id, ships, den !== null && (this.charts.get(`${playerId}|${system}`) ?? []).includes(den));
      return field.owns(playerId);
    }, ships);
  }

  /** Sets off the specials of a player's ships at a system, or of those listed, that are ready. */
  special(playerId: string, system: string, ships?: readonly string[]): Outcome {
    return this.command(playerId, system, (field) => {
      field.special(playerId, this.fieldClock, ships);
      return field.owns(playerId);
    }, []);
  }

  /** Passes an order on to the field a player's ships are in. `sent` lists the ships it sends somewhere, or is left out for all of them: a cutter on its way to scan a world is then not going there any more. */
  private command(playerId: string, system: string, give: (field: Field) => boolean, sent?: readonly string[]): Outcome {
    if (!this.accounts.has(playerId)) return fail('not-joined', 'Join before giving orders.');
    const now = this.now();
    this.advance(now);
    this.syncFields(now);
    const field = this.fields.get(system) ?? this.camps.get(system);
    const ok = field !== undefined && give(field);
    // A pilot played by the computer has no screen to be watching from.
    if (field && this.accounts.get(playerId)!.bot) field.attend(playerId, now);
    const scan = this.scanning.get(playerId);
    if (scan?.system === system && scan.doneAt === null && (sent?.includes(scan.ship) ?? true)) this.endScan(playerId);
    this.finish(now);
    return ok ? { ok: true } : fail('no-ships', 'You have no ships there to command.');
  }

  /** Gives the people of a free system credits, which earns their trust. */
  gift(playerId: string, at: string): Outcome {
    const now = this.now();
    this.advance(now);
    const outcome = ((): Outcome => {
      const refused = this.cannotMeet(playerId, at);
      if (refused) return refused;
      if (this.pirates.has(playerId)) return fail('piracy', 'No people will be allies of a pirate.');
      const stance = this.stance(playerId, at);
      if (stance === 'enemy') return fail('not-welcome', 'They will take nothing from you. Clearing raiders from their outskirts would speak louder.');
      if (stance === 'ally') return fail('not-welcome', 'They are your allies already.');
      if (!this.pay(this.accounts.get(playerId)!, GIFT_COST, now)) return fail('too-poor', `A gift costs ${GIFT_COST} credits.`);
      this.tell(playerId, `Gift accepted.${this.addTrust(playerId, at, GIFT_TRUST, now)}`);
      return { ok: true };
    })();
    this.finish(now);
    return outcome;
  }

  /**
   * Asks the people of a free system, who are a player's allies, to join them.
   * They want paying for it, unless that player rid them of their raiders and
   * the den those came from. Their wardens stand down, and the system changes
   * hands without a shot.
   */
  invite(playerId: string, at: string): Outcome {
    const now = this.now();
    this.advance(now);
    const outcome = ((): Outcome => {
      const refused = this.cannotMeet(playerId, at);
      if (refused) return refused;
      if (this.stance(playerId, at) !== 'ally') return fail('not-welcome', 'Only a people who are your allies will join you.');
      if (this.raidersAt(at) > 0 || this.denAt(at) !== null) return fail('no-presence', `They will join nobody while ${this.raidersText(at)} ${this.raidersAt(at) + Number(this.denAt(at) !== null) === 1 ? 'is' : 'are'} in their outskirts.`);
      if (this.contested(playerId, at, now)) return fail('contested', 'Enemy ships are docked there.');
      const rescued = this.outskirts.get(at)?.rescuer === playerId;
      // Nobody says no to whoever has woken the Crown.
      const crowned = this.hasAwake(playerId, 'crown');
      const price = crowned ? 0 : joinPrice(this.population.get(at)!, rescued, this.serves(playerId, 'envoy'));
      if (!this.pay(this.accounts.get(playerId)!, price, now)) return fail('too-poor', `They ask ${price} credits to join you.`);
      if (crowned) this.changeRelic(this.relics.get('crown')!, { awake: null });
      else if (this.restless(playerId) && this.random() < (rescued ? REFUSES_RESCUER : REFUSES)) {
        this.accounts.get(playerId)!.credits += price;
        this.refuse(playerId, at, now);
        return { ok: true };
      }
      const { craft } = this.peopleAt(at)!;
      for (const other of this.accounts.keys()) {
        if (other === playerId || this.stance(other, at) !== 'ally') continue;
        this.supplyStale = true;
        this.tell(other, `The ${craft} of ${this.placeName(at)}, your allies, have joined ${this.nameOf(playerId)}.`, { system: at, tone: 'bad' });
      }
      this.record('alliance', `The ${craft} of ${this.placeName(at)} joined ${this.nameOf(playerId)} of their own will.`, at, playerId);
      this.characters.heard('joined', playerId, now, at);
      this.setWardens(at, 0);
      this.relent(at);
      const envoy = this.dockedAt(at).find((ship) => ship.owner === playerId)!;
      this.completeClaim(envoy, now);
      for (const other of this.accounts.keys()) if (other !== playerId && (this.trust.get(other)?.has(at) ?? false)) this.reprice(other, now);
      this.count(playerId, 'joined');
      this.tell(playerId, `${this.placeName(at)} is yours, without a shot fired.`, { system: at, tone: 'good', log: true });
      return { ok: true };
    })();
    this.finish(now);
    return outcome;
  }

  /** Counts down wherever enough enemy ships wait at the edge of a guarded system, with nobody fighting. One warden gives up each time. */
  private starve(now: number): void {
    const besieged = new Map<string, Map<string, number>>();
    for (const ship of this.ships.values()) {
      if (ship.journey || this.wardensAt(ship.at) === 0 || this.holdings.has(ship.at) || this.roaming(ship)) continue;
      if (!this.isWild(ship.at) && this.stance(ship.owner, ship.at) !== 'enemy') continue;
      const here = besieged.get(ship.at) ?? new Map<string, number>();
      besieged.set(ship.at, here.set(ship.owner, (here.get(ship.owner) ?? 0) + 1));
    }
    const enough = (system: string, owner: string) => (besieged.get(system)?.get(owner) ?? 0) >= starvers(this.wardensAt(system)) && (this.fields.get(system)?.calm ?? false) && !this.contested(owner, system, now);
    for (const [system, { owner }] of [...this.starving]) if (!enough(system, owner)) this.relent(system);
    for (const [system, owners] of besieged) {
      const under = this.starving.get(system);
      if (!under) {
        const owner = [...owners.keys()].find((id) => enough(system, id));
        if (owner === undefined) continue;
        this.starving.set(system, { owner, at: now + paced(STARVE_MS, this.pace) });
        this.touched.wardens.add(system);
      } else if (under.at <= now) {
        const left = this.wardensAt(system) - 1;
        this.fields.get(system)!.yield();
        this.relent(system);
        this.tell(under.owner, left > 0 ? `A warden of ${this.placeName(system)} has given up. ${left === 1 ? 'One is' : `${left} are`} left.` : `The last warden of ${this.placeName(system)} has given up.`);
        this.wardensFell(system, left, [under.owner], now);
      }
    }
  }

  /** Stops counting down to when a system's next warden gives up. */
  private relent(system: string): void {
    if (this.starving.delete(system)) this.touched.wardens.add(system);
  }

  /** A warlord's fortress has been destroyed. It stays in ruins until somebody takes the system. */
  private fortFell(system: string, lost: FieldEvents['lostDepots'], t: number): void {
    const fell = lost.find(({ id }) => isFortress(id));
    if (!fell) return;
    this.changeWorks(system, { works: this.damaged(system, null) }, t);
    this.claimsStale = true;
    const { by } = fell;
    if (by === null) return;
    const left = this.wardensAt(system);
    this.discover(by, 'fortress', t);
    this.record('conquest', `${this.nameOf(by)} brought down the fortress at ${this.placeName(system)}.`, system, by);
    this.tell(by, `The warlord's fortress at ${this.placeName(system)} is down.${left > 0 ? ` ${left === 1 ? 'One warden is' : `${left} wardens are`} left.` : this.raidersHold(system) ? ` ${upperFirst(this.raidersText(system))} still ${this.raidersAt(system) + Number(this.denAt(system) !== null) === 1 ? 'stands' : 'stand'} in your way.` : ''} Take the system and it is yours, once it has been mended.`, { system, tone: 'good', log: true });
    if (left === 0 && !this.raidersHold(system)) this.openClaims(system, t, by);
  }

  /** Attacks the people of a free system: from now on they are enemies, and ships there fire on their wardens. */
  attack(playerId: string, at: string): Outcome {
    const now = this.now();
    this.advance(now);
    const outcome = ((): Outcome => {
      const refused = this.cannotMeet(playerId, at);
      if (refused) return refused;
      const before = this.stance(playerId, at);
      if (before === 'enemy') return { ok: true };
      this.setTrust(playerId, at, GRUDGE_TRUST, now);
      if (before === 'ally') this.characters.heard('turned', playerId, now, at);
      if (before === 'ally') this.record('betrayal', `${this.nameOf(playerId)} turned on the ${this.peopleAt(at)!.craft} of ${this.placeName(at)}, their allies.`, at, playerId);
      this.tell(playerId, `The ${this.peopleAt(at)!.craft} of ${this.placeName(at)} are now your enemies.`);
      return { ok: true };
    })();
    this.finish(now);
    return outcome;
  }

  /** Why a player can have no dealings with the people of a system, or null if they can. */
  private cannotMeet(playerId: string, at: string): Outcome | null {
    if (!this.accounts.has(playerId)) return fail('not-joined', 'Join before dealing with anyone.');
    if (!this.tierOf.has(at)) return fail('unknown-system', 'That system is not on the map.');
    if (!this.peopleAt(at)) return fail('no-people', this.isWarlords(at) ? 'A warlord holds that system, and deals with nobody.' : this.isWild(at) ? 'The Tide has had that system. Its wardens answer to nobody.' : 'Nobody there answers for themselves.');
    if (!this.dockedAt(at).some((ship) => ship.owner === playerId)) return fail('no-ships', 'Send a ship there first.');
    if (hiddenAt(this.tide, at)) return fail('not-welcome', 'Every lamp down there is out, and nobody answers.');
    if (this.lairs.get(at) === playerId) return fail('piracy', 'They let your den be. Leave it at that.');
    return null;
  }

  /** Whether a system is as the Tide left it, with nobody having taken it since. */
  private isWild(system: string): boolean {
    return this.wild.get(system)?.taken === false || this.isWarlords(system);
  }

  /** The people of a free system, or null once someone has taken it or destroyed its wardens, or the Tide has had it. */
  private peopleAt(system: string): People | null {
    if (this.holdings.has(system) || this.wardensAt(system) === 0 || this.isWild(system)) return null;
    let people = this.peoples.get(system);
    if (!people) this.peoples.set(system, (people = peopleOf(this.seed, system, this.economy.get(system) ?? null)));
    return people;
  }

  private trustsOf(playerId: string): Map<string, number> {
    let trusts = this.trust.get(playerId);
    if (!trusts) this.trust.set(playerId, (trusts = new Map()));
    return trusts;
  }

  /** How much a people trust a player: what is on record, or what they think of strangers from as far away as that. */
  private trustOf(playerId: string, system: string, people: People): number {
    return this.trust.get(playerId)?.get(system) ?? trustOf(people.temper, this.reachOf(playerId, this.systems.get(system)!));
  }

  // How far from home: see reach.ts for what comes of it.

  /** How far a place is from a player's home, as an index of REACHES. */
  private reachOf(playerId: string, place: { gx: number; gy: number }): number {
    const account = this.accounts.get(playerId);
    const home = account?.capital ?? account?.pirate?.den;
    return this.dangers && home ? reachFrom(this.systems.get(home), place) : 0;
  }

  /** Whether a player has friends at a system: it is theirs, an ally's or their den, or its people are their allies. */
  private shelters(playerId: string, system: string, t = this.clock): boolean {
    const holder = this.holdings.get(system);
    return holder !== undefined ? !this.hostile(holder, playerId, system, t) : this.lairs.get(system) === playerId || this.stance(playerId, system) === 'ally';
  }

  /** The same as reachOf() for a system, but with their friends about, a player is as good as at home. */
  private dangerOf(playerId: string, system: string): number {
    return this.shelters(playerId, system) ? 0 : this.reachOf(playerId, this.systems.get(system)!);
  }

  /** How many levels up raiders are for a player that far from home. */
  private levelsOf(playerId: string, reach: number): number {
    return levelsUp(reach, this.countOf(playerId));
  }

  /** Whether a player's ships mend at a system as they should. */
  private refuge(playerId: string, system: string): boolean {
    return !this.natives || this.reachOf(playerId, this.systems.get(system)!) === 0 || this.shelters(playerId, system);
  }

  /** What a system's people are to a player, or null if it has none. */
  private stance(playerId: string, system: string): Stance | null {
    const people = this.peopleAt(system);
    if (!people) return null;
    const stance = stanceAt(this.trustOf(playerId, system, people));
    return this.pirates.has(playerId) ? stanceToPirate(stance, this.lairs.get(system) === playerId) : stance;
  }

  /** The systems whose people are a player's allies. Nobody starts out as one, so all of them are on record. */
  private alliedPeoples(playerId: string): string[] {
    return [...(this.trust.get(playerId)?.keys() ?? [])].filter((system) => this.stance(playerId, system) === 'ally');
  }

  /** What every people think of a player, where that is not what the map seeds. */
  trustIn(playerId: string): Trust[] {
    return [...(this.trust.get(playerId) ?? [])].map(([system, trust]) => ({ system, trust }));
  }

  /** Earns a player some trust from a system's people, if it has any: more than it takes to be allies only by `guarding` them. Returns what to tell them about it, or nothing. */
  private addTrust(playerId: string, system: string, gain: number, t: number, guarding = false): string {
    const people = this.peopleAt(system);
    if (!people || this.pirates.has(playerId)) return '';
    const before = this.stance(playerId, system);
    const had = this.trustOf(playerId, system, people);
    const most = guarding ? mostTrust(people.craft) : ALLY_TRUST;
    if (had >= most) return '';
    const trust = Math.min(most, had + gain);
    this.setTrust(playerId, system, trust, t);
    const who = `The ${people.craft} of ${this.placeName(system)}`;
    const after = stanceAt(trust);
    if (arePartners(people.craft, trust)) {
      this.count(playerId, 'friend');
      this.record('alliance', `${this.nameOf(playerId)} and the ${people.craft} of ${this.placeName(system)} became partners.`, system, playerId);
      return ` ${who} are now your partners: they send a freighter of their own to your capital, with what you have least of.`;
    }
    if (after !== 'enemy') this.overhear(playerId, 'people');
    if (after === 'ally' && before !== 'ally') {
      this.count(playerId, 'friend');
      this.record('alliance', `${this.nameOf(playerId)} and the ${people.craft} of ${this.placeName(system)} became allies.`, system, playerId);
      return ` ${who} are now your allies. ${CRAFT_GIFT[people.craft]}`;
    }
    if (after === 'enemy') return ` ${who} noticed, but are still your enemies.`;
    return before === 'enemy' ? ` ${who} are no longer your enemies.` : ` ${who} trust you more: ${trust} of ${after === 'ally' ? PARTNER_TRUST : ALLY_TRUST}.`;
  }

  private setTrust(playerId: string, system: string, trust: number, t: number): void {
    const before = this.stance(playerId, system);
    this.trustsOf(playerId).set(system, trust);
    this.store.saveTrust({ player: playerId, system, trust });
    // Whether they send a freighter may have changed.
    this.freightStale = true;
    this.afterwards(() => this.onTrust(playerId, { system, trust }));
    const after = this.stance(playerId, system);
    if (before === after || (before !== 'ally' && after !== 'ally')) return;
    this.supplyStale = true;
    this.reprice(playerId, t);
    if (after === 'ally' && this.peopleAt(system)?.craft === 'wayfarers') {
      const near = this.graph.edges[this.graph.index.get(system)!]!.map((edge) => this.graph.ids[edge.to]!);
      for (const known of new Set([system, ...near])) this.chart(playerId, known, this.planOf(known).sites.map((site) => site.id));
    }
  }

  /** Destroys what is left of a system's wardens, and with them its people. Their allies lose them, and are told if someone else did it. */
  private scatter(system: string, t: number, by: readonly string[]): void {
    const people = this.peopleAt(system);
    const allies = people ? [...this.trust.keys()].filter((id) => this.accounts.has(id) && this.stance(id, system) === 'ally') : [];
    this.setWardens(system, 0);
    for (const ally of allies) {
      this.supplyStale = true;
      this.reprice(ally, t);
      if (!by.includes(ally)) this.tell(ally, `${by.length > 0 ? by.map((id) => this.nameOf(id)).join(' and ') : 'Someone'} destroyed the wardens of ${this.placeName(system)}. Its ${people!.craft} were your allies.`, { system, tone: 'bad' });
    }
  }

  private wardensOf(system: string): Wardens {
    const yieldsAt = this.starving.get(system)?.at;
    const coming = this.help.get(system)?.left ?? 0;
    return { system, left: this.wardensAt(system), ...(yieldsAt !== undefined && { yieldsAt }), ...(coming > 0 && { coming }) };
  }

  /** How many wardens still guard a system. */
  private wardensAt(system: string): number {
    if (!this.natives) return 0;
    return this.wardensLeft.get(system) ?? this.population.get(system)?.wardens ?? 0;
  }

  /** How many raiders there are at a system: those that rove it, and those who have come out of their den. */
  private raidersAt(system: string): number {
    const changed = this.outskirts.get(system);
    return this.natives ? raidersIn(this.planOf(system), changed?.downed ?? []) + (changed?.out.length ?? 0) : 0;
  }

  /** The numbers of those raiders, by which it is known what they fly. */
  private packAt(system: string): number[] {
    if (!this.natives) return [];
    const changed = this.outskirts.get(system);
    return [...this.planOf(system).raiders.keys()].filter((n) => !changed?.downed.includes(n)).concat(changed?.out ?? []);
  }

  /** The number of a system's raider den, if it has one that still stands. */
  private denAt(system: string): number | null {
    if (!this.natives) return null;
    const den = this.planOf(system).sites.find((site) => site.kind === 'den');
    return den && !this.outskirts.get(system)?.gone.includes(den.id) ? den.id : null;
  }

  private raidersOf(system: string): Raiders {
    const { loot, rescuer } = this.outskirts.get(system) ?? {};
    const who = this.packAt(system);
    const leavesAt = this.hungry.get(system)?.at;
    return { system, left: this.raidersAt(system), den: this.denAt(system) !== null, ...(who.some((n, i) => n !== i) && { who }), ...(loot && { loot }), ...(rescuer && { rescuer }), ...(leavesAt !== undefined && { leavesAt }) };
  }

  /** What raiders have at a system, in words. */
  private raidersText(system: string): string {
    const left = this.raidersAt(system);
    const den = this.denAt(system) !== null;
    if (left === 0) return den ? 'the raiders\' den' : 'nothing';
    return `${left === 1 ? 'a raider' : `${left} raiders`}${den ? ` and ${left === 1 ? 'its' : 'their'} den` : ''}`;
  }

  /** Whether it is time raiders made up their losses at a system, as they do while their den stands or they hold it. */
  private raidersDue({ system, downed, crew, out, downedAt }: SavedOutskirts, t: number): boolean {
    return (downed.length > 0 || crew !== null || out.length > 0) && t - downedAt > RAIDER_RETURN_MS && (this.denAt(system) !== null || this.raidersHold(system));
  }

  private restock(system: string): void {
    this.fields.get(system)?.restock();
    this.roused.delete(system);
    this.changeOutskirts(system, { downed: [], crew: null, out: [] });
  }

  /** Whether raiders have a system: nobody holds or guards it, so they have come in for it, and whoever wants it must destroy them, and their den. */
  private raidersHold(system: string): boolean {
    return this.natives && !this.holdings.has(system) && this.wardensAt(system) === 0 && (this.raidersAt(system) > 0 || this.denAt(system) !== null);
  }

  private setWardens(system: string, left: number): void {
    // Raiders lost while it was still guarded are not made up for at once when its last warden falls: whoever fought both has that long to finish.
    if (left === 0 && this.wardensAt(system) > 0 && this.denAt(system) === null && (this.outskirts.get(system)?.downed.length ?? 0) > 0) this.changeOutskirts(system, { downedAt: this.clock });
    this.wardensLeft.set(system, left);
    this.store.saveWardens(system, left);
    this.touched.wardens.add(system);
  }

  /** Whether a player may see into a system: they hold it, its people are their allies, or they have a ship there. */
  private present(playerId: string, system: string): boolean {
    // Whoever has sent a ship in at the door waits for it, even with no other there.
    if (isSignal(system)) return (this.camps.get(system)?.owns(playerId) || this.signals.get(system)?.inside?.owner === playerId) ?? false;
    return this.holdings.get(system) === playerId || this.lairs.get(system) === playerId || this.stance(playerId, system) === 'ally' || this.dockedAt(system).some((ship) => ship.owner === playerId);
  }

  /**
   * Makes the set of fields match the game: one for each system where ships
   * face wardens or each other or are out in the outskirts, or someone
   * entitled is watching, holding exactly the ships docked there.
   */
  private syncFields(t: number): void {
    const docked = new Map<string, Ship[]>();
    for (const ship of this.ships.values()) {
      if (ship.journey) continue;
      const here = docked.get(ship.at);
      if (here) here.push(ship);
      else docked.set(ship.at, [ship]);
    }
    const wanted = new Set<string>();
    for (const [system, ships] of docked) {
      if (this.wardensAt(system) > 0 || this.warlordsFort(system) || this.raidersHold(system) || this.hasRisen(system) || ships.some((ship) => this.heldOff(ship.owner, system, t)) || ships.some((x) => ships.some((y) => this.hostile(x.owner, y.owner, system, t)))) wanted.add(system);
    }
    for (const [playerId, system] of this.watching()) {
      if (!isSignal(system) && this.present(playerId, system)) wanted.add(system);
    }
    const patrols = new Map([...this.accounts.values()].flatMap(({ troubles: { patrol } }) => (patrol ? [[patrol.system, patrol] as const] : [])));
    for (const system of patrols.keys()) if (docked.has(system)) wanted.add(system);
    // A fight with the Tide goes on until it is settled, even if whoever was watching has just looked away.
    for (const system of this.live.keys()) wanted.add(system);
    for (const [system, field] of this.fields) {
      const here = new Set((docked.get(system) ?? []).map((ship) => ship.id));
      for (const id of field.shipIds()) {
        if (here.has(id)) continue;
        // It has left, or been lost some other way. It keeps the damage it had.
        if (this.ships.has(id)) this.keepHull(id, field.hullOf(id)!, t);
        field.remove(id);
      }
      if (field.away) wanted.add(system);
      if (!wanted.has(system)) {
        for (const id of field.shipIds()) this.keepHull(id, field.hullOf(id)!, t);
        this.recordWear(system);
        this.recordRising(system);
        this.fields.delete(system);
      }
    }
    for (const system of wanted) {
      let field = this.fields.get(system);
      const fresh = !field;
      if (!field) {
        const changed = this.outskirts.get(system);
        field = new Field(wardenPosts(this.seed, system, Math.max(this.wardensAt(system), this.population.get(system)!.wardens)), this.wardensAt(system), this.planOf(system), changed?.gone, changed?.downed, this.random, this.wardenKind.get(system), this.isWild(system));
        if (changed) field.man(changed.crew, changed.out);
        field.truce = { has: (owner) => this.pirates.has(owner) || this.leftAlone(owner, system) };
        field.reach = (player) => this.dangerOf(player, system);
        field.levels = (player) => this.levelsOf(player, this.dangerOf(player, system));
        field.refuge = (player) => this.refuge(player, system);
        field.wily = (player) => this.countOf(player) >= RAIDERS_EASE;
        field.friends = (a, b) => this.accounts.get(a)?.allies.includes(b) === true;
        Object.assign(field, this.groundAt(system));
        this.fields.set(system, field);
      }
      const holder = this.holdings.get(system);
      const raided = this.raidersHold(system);
      const risen = this.unrest.get(system);
      if (risen?.worlds && !field.uprising) {
        const detail = systemDetail(this.seed, this.systems.get(system)!);
        field.rise(risen.worlds.map((world) => ({ ...world, ...worldPost(detail, world.body) })), risen.hands, risen.up);
      } else if (!risen?.worlds && field.uprising) field.subside();
      field.denOwner = this.lairs.get(system) ?? null;
      field.open(raided, fresh ? t : null);
      // Raiders who come in from a den give away where it is.
      const den = raided ? this.denAt(system) : null;
      if (den !== null) for (const player of new Set((docked.get(system) ?? []).map((ship) => ship.owner))) this.chart(player, system, [den]);
      this.stormField(system, field);
      field.arm(holder ?? null, holder === undefined || this.dark.has(system) ? [] : this.defences.get(system) ?? [], batteryPosts(this.seed, system, MAX_DEFENCE));
      field.levy(holder ?? null, holder === undefined ? 0 : this.works.get(system)?.guards ?? 0, wardenPosts(this.seed, `${system}|cities`, MAX_GUARDS));
      const raid = this.raidAt(system);
      field.haul(this.freightAt(system, t).map((freighter) => ({ id: freighter.id, owner: freighter.owner, ...comingIn(berthOf(this.seed, freighter.id), t - freighter.since) })));
      const sack = this.sackAt(system)?.troubles.raid;
      field.prize = sack?.target ?? null;
      const plea = this.pleaHere(system);
      const band = sack ?? raid?.raid;
      field.beset = !band && plea !== null;
      field.waylay(band ? bandOf(band) : plea?.band ?? [], sack ? workPost(this.seed, this.systems.get(system)!, readDepot(sack.target)!) : raid ? berthOf(this.seed, raid.id) : plea ? berthOf(this.seed, `plea|${system}`) : { x: 0, y: 0 });
      field.rig(this.rigsAt(system));
      field.dock = field.denOwner ?? (this.stationAt(system, 'drydock') ? holder! : null);
      field.supply(holder ?? null, holder === undefined && !this.warlordsFort(system) ? [] : this.worksAt(system).filter((work) => inAction(work) && !(work.kind === 'fortress' && this.dark.has(system))).map((work): { id: string; hull?: number; x: number; y: number } => ({ id: depotId(work), ...workPost(this.seed, this.systems.get(system)!, work) })).concat(holder === undefined ? [] : this.greatsAt(system)));
      for (const ship of docked.get(system) ?? []) {
        if (field.has(ship.id)) continue;
        const hull = this.hullAt(ship, t);
        this.hulls.delete(ship.id);
        field.add(ship.id, ship.owner, hull, this.random(), (a, b) => this.hostile(a, b, system, t), ship.fit);
      }
      const patrol = patrols.get(system);
      field.halt(patrol?.owner ?? null, patrol?.left ?? 0, patrol?.fighting ?? false);
      // Whoever means to have a system has done with its raiders.
      for (const player of new Set((docked.get(system) ?? []).map((ship) => ship.owner))) if (this.accounts.get(player)!.pirate?.settling === system) field.quarrel(player);
    }
  }

  /** The field a ship is in: that of the system it is docked at, or of the signal it is at. */
  private fieldOf(ship: Ship): Field | undefined {
    if (!ship.journey) return this.fields.get(ship.at);
    for (const camp of this.camps.values()) if (camp.has(ship.id)) return camp;
    return undefined;
  }

  /** The hull a ship has. Damage mends while it is docked, but not on the way. */
  private hullAt(ship: Ship, t: number): number {
    const full = FITS[ship.fit].hull;
    const inField = this.fieldOf(ship)?.hullOf(ship.id);
    if (inField !== undefined) return inField;
    const kept = this.hulls.get(ship.id);
    if (!kept) return full;
    if (ship.journey) return kept.hull;
    const docked = this.hasUse(ship.owner, ship.at, 'drydock', t) || this.lairs.get(ship.at) === ship.owner;
    const refuge = docked || this.refuge(ship.owner, ship.at);
    return Math.min(refuge ? full : Math.max(kept.hull, full * MAKE_DO_HULL), kept.hull + (Math.max(0, t - kept.at - (docked ? 0 : REPAIR_DELAY_MS)) / 1000) * REPAIR_RATE * (docked ? DRYDOCK_MEND : refuge ? 1 : MAKE_DO_RATE));
  }

  /** Gives a ship the hull a battle has left it. */
  private setHull(ship: Ship, hull: number, t: number): void {
    this.hulls.delete(ship.id);
    const field = this.fieldOf(ship);
    if (field?.has(ship.id)) field.setHull(ship.id, hull);
    else this.keepHull(ship.id, hull, t);
  }

  private keepHull(shipId: string, hull: number, t: number): void {
    const ship = this.ships.get(shipId);
    if (ship && hull < FITS[ship.fit].hull) this.hulls.set(shipId, { hull, at: t });
  }

  /** What there is to hide in and behind in a system: what the map has there, and what battles have left. */
  private groundAt(system: string): Ground {
    return groundOf(this.seed, this.systems.get(system)!, this.battlefields.get(system)?.left.map(wreckLeft));
  }

  /** Counts ships destroyed in a system, for what the battle there may leave behind. */
  private tally(system: string, fell: readonly { of: Fallen; x: number; y: number }[], t: number): void {
    if (fell.length === 0) return;
    const toll = this.tolls.get(system) ?? { lost: 0, pilots: 0, x: 0, y: 0, known: 0, who: new Set<string>(), fought: new Set<string>(), at: t };
    this.tolls.set(system, toll);
    toll.at = t;
    const there = (pilot: string) => {
      toll.who.add(this.nameOf(pilot));
      toll.fought.add(pilot);
    };
    for (const ship of this.dockedAt(system)) if (!this.roaming(ship)) there(ship.owner);
    for (const { of, x, y } of fell) {
      toll.lost++;
      if (typeof of === 'object') {
        toll.pilots++;
        there(of.player);
      } else toll.who.add(FALLEN_NAMES[of]);
      if (x === 0 && y === 0) continue;
      toll.known++;
      toll.x += x;
      toll.y += y;
    }
  }

  /** The same for a battle that nobody was there to fly: the ships of pilots lost in it, and what else was, leaving out any of those ships and whatever was never a ship. */
  private tallyUp(system: string, ships: readonly Ship[], others: readonly Foe[], of: Exclude<Fallen, object>, t: number): void {
    const here = { x: 0, y: 0 };
    this.tally(system, [
      ...ships.map(({ owner }) => ({ of: { player: owner }, ...here })),
      ...others.filter((kind) => !isFit(kind) && kind !== 'battery' && kind !== 'fortress' && kind !== 'den' && kind !== 'world').map(() => ({ of, ...here })),
    ], t);
  }

  private setBattlefield(system: string, left: Battlefield['left']): void {
    const field = { system, left };
    this.battlefields.set(system, field);
    this.store.saveBattlefield(field);
    this.touched.battlefields.add(system);
    const here = this.fields.get(system);
    if (here) here.places = this.groundAt(system).places;
  }

  /** Battles that are over leave what is left of the ships lost in them, if there were enough. */
  private settleTolls(t: number): void {
    for (const [system, toll] of this.tolls) {
      if (t - toll.at < BATTLE_OVER_MS) continue;
      this.tolls.delete(system);
      // Where a pirate hides is not given away by it.
      if (toll.lost < BATTLE_LOSSES || toll.pilots < BATTLE_PILOTS || this.lairs.has(system)) continue;
      const left = this.battlefields.get(system)?.left.slice(1 - MOST_BATTLE_WRECKS) ?? [];
      const near = { x: toll.x / Math.max(1, toll.known), y: toll.y / Math.max(1, toll.known) };
      // By a die of its own, so that nothing else turns out otherwise for it.
      const rng = createRng(hashString(`${system}|${Math.round(toll.at)}`));
      const at = Math.round(toll.at);
      const who = [...toll.who];
      left.push({ system, ...wreckPost(this.seed, this.systems.get(system)!, near, left, () => rng.next()), at, lost: toll.lost, who });
      this.setBattlefield(system, left);
      for (const pilot of toll.fought) this.tell(pilot, `${toll.lost} ships were lost at ${this.placeName(system)}. What is left of them has drifted together in its outskirts, and stops shots like any great wreck.`, { system });
      if (toll.lost >= GREAT_BATTLE) this.record('battle', `${toll.lost} ships were lost at ${this.placeName(system)}: ${inWords(who)} fought there. What is left of them has drifted together in its outskirts.`, system, null);
    }
  }

  /** Plays every field out to `now`, a step at a time. */
  private stepFields(now: number): void {
    // After a long pause, such as a restart, there is nothing worth replaying.
    if (now - this.fieldClock > 50 * FIELD_STEP_MS) this.fieldClock = now - FIELD_STEP_MS;
    while (this.fieldClock + FIELD_STEP_MS <= now) {
      this.fieldClock += FIELD_STEP_MS;
      const t = this.fieldClock;
      this.syncFields(t);
      for (const [playerId, system] of this.watching()) (this.fields.get(system) ?? this.camps.get(system))?.attend(playerId, t);
      this.stepCamps(t);
      for (const [system, field] of this.fields) {
        if (field.shipCount === 0 && !this.live.has(system) && !this.raidAt(system) && !this.sackAt(system)) continue;
        const changed = this.outskirts.get(system);
        if (changed && this.raidersDue(changed, t)) this.restock(system);
        const events = field.step(t, (a, b) => this.hostile(a, b, system, t), (player) => this.stance(player, system) ?? 'enemy');
        const { lostShips, lostWardens } = events;
        this.tally(system, events.fell, t);
        if (events.crossed) this.claimsStale = true;
        if (events.struck && !this.wear.has(system)) this.wear.set(system, t + WEAR_MS);
        if (events.lostBatteries.length > 0) this.batteriesFell(system, events.lostBatteries);
        else if ((this.wear.get(system) ?? Infinity) <= t) this.recordWear(system);
        if (events.lostGuards.length > 0) this.guardsFell(system, events.lostGuards, t);
        if (events.lostDepots.length > 0) this.depotsFell(system, events.lostDepots, t);
        if (events.lostHaulers.length > 0) this.haulersFell(system, events.lostHaulers, t);
        if (events.lostRiggers.length > 0) this.riggersFell(system, events.lostRiggers, t);
        if (events.lostRobbers.length > 0) this.robbersFell(system, events.lostRobbers, t);
        if (field.resisted || events.lostPatrol.length > 0) this.patrolFought(system, events.lostPatrol, t);
        this.explore(system, events, t);
        const losers = new Set<string>();
        for (const { id, to, by } of lostShips) {
          const ship = this.ships.get(id);
          if (!ship) continue;
          this.touched.battles.push({ at: system, attacker: ship.owner, defender: by ?? '', by: to, passing: false });
          if (to === 'tide') {
            this.fallen.set(system, (this.fallen.get(system) ?? new Set()).add(ship.owner));
            this.saveTide();
          }
          if (by) this.shotDown(ship, by, system, t);
          this.destroy(ship, system);
          losers.add(ship.owner);
        }
        this.relaunch(t, ...losers);
        if (lostWardens > 0) this.wardensFell(system, field.wardens.length, events.wardenKillers, t);
        if (events.rose || events.lostRebels.length + events.quelled.length > 0) this.rebelsFought(system, events.quelled, t);
        this.tendHelp(system, field, t);
        this.rouse(system, t);
        const strike = strikeOn(this.tide, system);
        const wild = this.wild.get(system);
        const world = overrunOn(this.tide, system);
        if (world !== null && world.breakers !== null) {
          if (events.lostBreakers > 0) this.stood(world, field.storming.length, events.breakerKillers, t);
          continue;
        }
        if (!strike || strike.breakers === null) {
          if (wild && events.lostBreakers > 0) this.changeWild({ ...wild, breakers: field.storming.length });
          continue;
        }
        if (events.lostBreakers > 0) {
          strike.breakers = field.storming.length;
          this.changeTide();
        }
        if (strike.breakers === 0) this.thank(strike.system, this.hold(strike, t));
        else if (!this.live.has(system)) continue;
        else if (!this.defended(system, t)) this.fall(strike, t);
        else if (!this.attended(system, t)) this.settleStrike(strike, t);
      }
    }
    // Raiders who hold a system make up their losses, whether or not anyone is there to see it.
    for (const changed of this.outskirts.values()) {
      if (this.raidersDue(changed, now) && this.raidersHold(changed.system)) this.restock(changed.system);
    }
    // Worlds that have risen make up their losses too, but not those that have given in. Where they all have, nobody came to take the system: it is as it was.
    for (const unrest of this.unrest.values()) {
      if (unrest.foughtAt === null || now - unrest.foughtAt <= RAIDER_RETURN_MS || this.dockedAt(unrest.system).length > 0) continue;
      if (!unrest.worlds) {
        this.settleDown(unrest.system);
        continue;
      }
      this.fields.get(unrest.system)?.subside();
      this.changeUnrest({ ...unrest, worlds: unrest.worlds.map((world) => ({ ...world, hull: world.max })), hands: denCrew(this.random), up: 0, foughtAt: null });
    }
    this.syncFields(now);
    this.settleTolls(now);
    this.starve(now);
    this.keepDeals(now);
    this.goHungry(now);
    // With nobody left there to fight, whoever came to help goes home.
    for (const system of this.help.keys()) if (!this.fields.has(system)) this.helpGoesHome(system);
  }

  /** Wardens have been destroyed, by the players listed, leaving so many. With none left the system is there for the taking, by whoever deals with its raiders. */
  private wardensFell(system: string, left: number, by: readonly string[], t: number): void {
    // Whoever destroys a warden is not forgiven for it, even if they only fired back.
    if (!this.isWild(system)) for (const player of by) this.setTrust(player, system, GRUDGE_TRUST, t);
    if (left > 0) return this.setWardens(system, left);
    // Help that is almost there does not give up on them.
    const help = this.help.get(system);
    const field = this.fields.get(system);
    if (help && help.left > 0 && field) {
      const n = help.left;
      help.left = 0;
      field.reinforce(n);
      this.setWardens(system, n);
      return this.tell(help.against, `The last of the wardens of ${this.placeName(system)} are gone, but the help they called for is there: ${n === 1 ? 'one ship' : `${n} ships`}.`);
    }
    this.help.delete(system);
    this.scatter(system, t, by);
    if (!this.raidersHold(system)) return this.openClaims(system, t);
    const raiders = this.raidersAt(system);
    const den = this.denAt(system) !== null;
    const coming = raiders === 0 ? 'but raiders have a den in its outskirts' : `and ${raiders === 1 ? 'a raider is' : `${raiders} raiders are`} coming in to take it`;
    const task = raiders === 0 ? 'Destroy it' : `Destroy ${raiders === 1 ? 'it' : 'them all'}${den ? ', and the den they come from,' : ''}`;
    for (const player of new Set(this.dockedAt(system).map((ship) => ship.owner))) {
      this.tell(player, `The wardens of ${this.placeName(system)} are gone, ${coming}. ${task} and the system is yours.${den ? ' The den is on your radar.' : ''}`);
    }
    this.rouse(system, t);
  }

  /** Has the friends of a people under attack send help, if they are not on their way already. Returns how many ships are still to come. */
  private callHelp(system: string, against: string, attackers: number, t: number): number {
    const called = this.help.get(system);
    if (called) return called.left;
    const friends = this.peopleAt(system) ? friendsOf(this.graph, system).filter((friend) => this.peopleAt(friend) && this.stance(against, friend) !== 'ally') : [];
    const left = helpFor(attackers, friends.length, this.dangerOf(against, system));
    this.help.set(system, { against, left, at: t + HELP_FIRST_MS, quiet: null });
    if (left === 0) return 0;
    const senders = friends.slice(0, left);
    for (const friend of senders) {
      const trust = this.trustOf(against, friend, this.peopleAt(friend)!);
      if (trust > GRUDGE_TRUST) this.setTrust(against, friend, Math.max(GRUDGE_TRUST, trust + HELP_TRUST), t);
    }
    this.touched.wardens.add(system);
    this.tell(against, `The people of ${this.placeName(system)} have called on their friends: ${left === 1 ? 'a ship is' : `${left} ships are`} coming from ${inWords(senders.map((friend) => this.placeName(friend)))}. They will think less of you.`);
    return left;
  }

  /** Sees to help for a people whose wardens are being fought by hand: it is called, gets there a ship at a time, and goes home once it is quiet. */
  private tendHelp(system: string, field: Field, t: number): void {
    const enemies = field.guards.length === 0 ? [] : this.dockedAt(system).filter((ship) => !this.roaming(ship) && this.stance(ship.owner, system) === 'enemy');
    let help = this.help.get(system);
    if (!help) {
      if (enemies.length === 0 || field.calm || this.isWild(system)) return;
      const most = (owner: string) => enemies.filter((ship) => ship.owner === owner).length;
      const [lead] = [...new Set(enemies.map((ship) => ship.owner))].sort((a, b) => most(b) - most(a) || a.localeCompare(b));
      this.callHelp(system, lead!, enemies.length, t);
      help = this.help.get(system)!;
    }
    if (enemies.length === 0 || field.calm) {
      help.quiet ??= t;
      if (t - help.quiet >= HELP_STAYS_MS) this.helpGoesHome(system);
      return;
    }
    help.quiet = null;
    if (help.left === 0 || t < help.at) return;
    help.left--;
    help.at += HELP_NEXT_MS;
    field.reinforce(1);
    this.setWardens(system, field.guards.length);
  }

  /** Those who came to help a people leave, but for as many as it takes to make up what they have lost. */
  private helpGoesHome(system: string): void {
    this.help.delete(system);
    this.touched.wardens.add(system);
    const most = this.population.get(system)?.wardens ?? 0;
    if (this.wardensAt(system) <= most) return;
    const field = this.fields.get(system);
    for (let n = this.wardensAt(system); n > most; n--) field?.yield();
    this.setWardens(system, most);
  }

  /** Word gets round among raiders when a large force goes for a system they hold. */
  private rouse(system: string, t: number): void {
    if (!this.raidersHold(system)) return void this.roused.delete(system);
    const field = this.fields.get(system);
    if (this.roused.has(system) || this.lairs.has(system) || !field) return;
    const ships = this.dockedAt(system).filter((ship) => !this.roaming(ship) && !field.atPeace(ship.owner));
    if (ships.length === 0) return;
    this.roused.add(system);
    const more = drawnBy(shipsWorth(ships));
    if (more === 0) return;
    field.summon(more);
    this.changeOutskirts(system, { out: field.sorties, downedAt: t });
    for (const player of new Set(ships.map((ship) => ship.owner))) this.tell(player, `So many ships at ${this.placeName(system)} have not gone unnoticed: a pack of ${more} more raiders is coming in.`);
  }

  /** Raiders have been destroyed, by number, what they flew, and by whose ships. With none left at a system they had, it is there to be claimed. */
  private raidersFell(system: string, lost: FieldEvents['lostRaiders'], t: number): void {
    if (lost.length === 0) return;
    const held = this.raidersHold(system);
    // Those from inside a den are not missed until it is manned again.
    this.changeOutskirts(system, { downed: [...(this.outskirts.get(system)?.downed ?? []), ...lost.map(({ n }) => n).filter((n) => n < DEN_RAIDERS)], out: this.fields.get(system)?.sorties ?? [], downedAt: t });
    for (const by of new Set(lost.map((raider) => raider.by))) {
      if (by === null) continue;
      const theirs = lost.filter((raider) => raider.by === by).map(({ craft }) => craft);
      const n = theirs.length;
      this.earn(by, bandBounty(theirs), t);
      if (this.isHere(by)) this.count(by, 'raider', n);
      const more = this.raidersHold(system);
      const one = this.raidersAt(system) + Number(this.denAt(system) !== null) === 1;
      this.tell(by, `${n === 1 ? raiderName(theirs[0]!) : `${n} raiders`} destroyed: ${bandBounty(theirs)} credits.${more ? ` ${upperFirst(this.raidersText(system))} still ${one ? 'stands' : 'stand'} between you and ${this.placeName(system)}.` : this.addTrust(by, system, RAIDER_TRUST * n, t)}`);
    }
    const last = lost.at(-1)!.by;
    // Where they never had a den, whoever destroys the last of them has freed the people there.
    if (this.raidersAt(system) === 0 && !this.planOf(system).sites.some((site) => site.kind === 'den')) this.changeOutskirts(system, { rescuer: last });
    if (held && !this.raidersHold(system)) this.openClaims(system, t, last);
  }

  /** A den has been destroyed, by whose ships, with so many raiders still inside. It may have been the last thing between them and the system. */
  private denFell(system: string, { site, by, inside }: { site: number; by: string | null; inside: number }, t: number): void {
    const held = this.raidersHold(system);
    const { loot = null } = this.outskirts.get(system) ?? {};
    this.changeOutskirts(system, { loot: null, rescuer: by, gone: site, crew: null, out: this.fields.get(system)?.sorties ?? [], downedAt: t });
    this.endDeals(system);
    this.characters.settled('den', system, by === null ? [] : [by], t, false);
    const pirate = this.accounts.get(this.lairs.get(system) ?? '');
    if (pirate) this.lairFell(pirate, system, by, t);
    else if (by !== null) {
      this.discover(by, 'den', t);
      this.earn(by, DEN_BOUNTY, t);
      const lost = inside === 0 ? '' : ` ${inside === 1 ? 'One raider was' : `${inside} raiders were`} still inside.`;
      if (loot) this.gatherStock(by, loot, t);
      this.tell(by, `Raider den destroyed: ${DEN_BOUNTY} credits${loot ? `, and ${stockWords(loot)} they had stolen` : ''}.${lost} No more will come out of it.${this.addTrust(by, system, DEN_TRUST, t, true)}${this.reassure(by, system, t)}`, { system, tone: 'good', log: true });
    }
    if (held && !this.raidersHold(system)) this.openClaims(system, t, by);
  }

  /** Peoples next door to a den sleep sounder once it is gone. Returns what to tell whoever destroyed it. */
  private reassure(by: string, system: string, t: number): string {
    if (!this.dispatches) return '';
    const near = this.graph.edges[this.graph.index.get(system)!]!.map((edge) => this.graph.ids[edge.to]!);
    return [...new Set(near)].filter((other) => other !== system).map((other) => this.addTrust(by, other, NEAR_DEN_TRUST, t, true)).join('');
  }

  /**
   * Nothing guards a system any more: ships docked there start to take it.
   * With none of them in the haven, it goes to whoever has just destroyed the
   * last of what did, out where that was.
   */
  private openClaims(system: string, t: number, by: string | null = null): void {
    if (this.hasRisen(system)) return;
    const docked = this.dockedAt(system);
    const taker = by ?? docked.find((ship) => !this.barred(ship.owner, system) && !this.roaming(ship))?.owner;
    // A people may not give in just because nothing guards them any more. Nobody is left to fight for where the Tide or a warlord has been.
    if (taker && this.restless(taker) && !this.unrest.has(system) && !this.isWild(system) && !this.strongholds.has(system) && !this.barred(taker, system) && this.random() < RESISTS) {
      this.rise(system, t);
      this.tell(taker, `${this.risenText(system)} until ${this.unrest.get(system)!.worlds!.length === 1 ? 'it sues' : 'they sue'} for peace.`);
      this.record('conquest', `${this.placeName(system)} rose against ${this.nameOf(taker)}.`, system, taker);
      return;
    }
    for (const ship of docked) {
      this.beginClaim(ship, t);
      if (ship.claim) this.changed(ship);
    }
    if (docked.some((ship) => ship.claim)) return;
    const victor = docked.find((ship) => ship.owner === by);
    if (victor && !this.barred(victor.owner, system) && !this.contested(victor.owner, system, t)) this.completeClaim(victor, t);
  }

  /** The batteries that stand at a system, with the hull each has now. */
  private gunsAt(system: string): { id: string; hull: number }[] {
    const inField = this.fields.get(system)?.guns ?? [];
    return inField.length > 0 ? inField : (this.defences.get(system) ?? []).map((hull, i) => ({ id: `b${i}`, hull }));
  }

  /** Brings what is recorded of a system's batteries up to date with its field, if they have been hit. */
  private recordWear(system: string): void {
    if (!this.wear.delete(system)) return;
    const guns = this.fields.get(system)?.guns ?? [];
    if (guns.length > 0) this.setDefence(system, guns.map((gun) => gun.hull));
  }

  /** Batteries have been destroyed in a system's field, by the players listed. */
  private batteriesFell(system: string, by: readonly (string | null)[]): void {
    this.wear.delete(system);
    const holder = this.holdings.get(system)!;
    const left = this.fields.get(system)!.guns.map((gun) => gun.hull);
    // What the Tide destroys is put back if the system holds; what a pilot destroys is not.
    const stood = this.live.get(system)?.stood ?? this.stoodBefore.get(system);
    stood?.splice(0, by.filter((player) => player !== null).length);
    if (stood) this.saveTide();
    this.setDefence(system, left);
    const rest = this.standsText(system);
    for (const player of new Set(by)) if (player !== null) this.tell(player, `Battery destroyed at ${this.placeName(system)}. ${rest}`);
    this.tell(holder, `${this.culprit(system, by)} destroyed a battery of yours at ${this.placeName(system)}. ${rest}`, { system, tone: 'bad', log: true });
  }

  /** Who destroyed something of a system's: the first pilot listed, or whoever fights there for nobody. */
  private culprit(system: string, by: readonly (string | null)[]): string {
    return by[0] ? this.nameOf(by[0]) : this.live.has(system) ? 'The Tide' : this.sackAt(system)?.troubles.raid!.rebels ? 'Rebels' : 'Raiders';
  }

  /** What still defends a system, by itself, after a loss. */
  private standsText(system: string): string {
    const batteries = this.dark.has(system) ? 0 : this.defences.get(system)?.length ?? 0;
    const guards = this.works.get(system)?.guards ?? 0;
    const forts = this.fortAt(system).length;
    if (batteries + guards + forts === 0) return 'None is left, so a siege can begin.';
    const parts = [forts > 0 && 'its fortress', batteries > 0 && `${batteries} ${batteries === 1 ? 'battery' : 'batteries'}`, guards > 0 && `${guards} of its cities' wardens`].filter((part) => part !== false);
    return `${upperFirst(inWords(parts))} ${batteries + guards + forts === 1 ? 'is' : 'are'} left.`;
  }

  /** The wardens of a system's cities, as fighters, with the hull each has now. */
  private levyAt(system: string): { id: string; hull: number; fit: WardenKind }[] {
    const fit = this.wardenKind.get(system)!;
    const inField = this.fields.get(system)?.levied ?? [];
    const up = inField.length > 0 ? inField : Array.from({ length: this.holdings.has(system) ? this.works.get(system)?.guards ?? 0 : 0 }, (_, i) => ({ id: `c${i}`, hull: WARDENS[fit].hull }));
    return up.map((guard) => ({ ...guard, fit }));
  }

  /** Records a change to what is built in a system, and has its cities put up another warden in time if any is missing. */
  private changeWorks(system: string, change: Partial<Works>, t: number): void {
    const before = this.works.get(system) ?? { system, works: [], guards: 0, returnsAt: null };
    const after = { ...before, ...change };
    const held = this.holdings.has(system);
    const most = held ? cityGuards(after.works) : 0;
    after.guards = Math.min(after.guards, most);
    if (after.guards >= most) after.returnsAt = null;
    else after.returnsAt ??= t + paced(GUARD_MS, this.pace) * (this.runs(system, 'marshal') ? MARSHAL_TIME : 1);
    this.works.set(system, after);
    this.rigsStale = true;
    this.store.saveWorks(after);
    this.touched.works.add(system);
    // Whether there are any at all decides what enemies there can do.
    const changes = (kind: StationKind) => hasStation(before.works, kind) !== hasStation(after.works, kind);
    if (before.guards > 0 !== after.guards > 0 || changes('fortress')) this.supplyStale = this.claimsStale = this.reliefStale = true;
  }

  /** Wardens of a system's cities have been destroyed in its field, by the players listed. */
  private guardsFell(system: string, by: readonly (string | null)[], t: number): void {
    this.changeWorks(system, { guards: this.fields.get(system)!.levied.length }, t);
    const rest = this.standsText(system);
    for (const player of new Set(by)) if (player !== null) this.tell(player, `You destroyed a warden of the cities at ${this.placeName(system)}. ${rest}`);
    this.tell(this.holdings.get(system)!, `${this.culprit(system, by)} destroyed a warden of your cities at ${this.placeName(system)}. ${rest} They will put up another.`, { system, tone: 'bad' });
  }

  /** Finishes scans and building, and has cities make up the wardens they have lost and damage mend while no enemy is there. */
  private tendWorks(now: number): void {
    if (now >= this.rigsDue) {
      this.rigsDue = now + RIGS_EVERY_MS;
      this.rigsStale = true;
    }
    for (const [player, scan] of [...this.scanning]) {
      const { system, body, doneAt, ship: id } = scan;
      const ship = this.ships.get(id);
      const cutter = ship !== undefined && !ship.journey && ship.at === system && ship.fit === 'cutter';
      const near = cutter && this.nearWorld(id, system, body);
      if (cutter && doneAt === null) {
        if (!near) continue;
        scan.doneAt = now + SCAN_MS;
        this.afterwards(() => this.onScans(player, this.scansAt(player, system)));
        continue;
      }
      if (near && now < doneAt!) continue;
      this.scanning.delete(player);
      if (near && this.hidesOn(system, body)) this.lookIn(player, system, body);
      if (near && this.surveys.get(`${player}|${system}`)?.includes(body)) {
        if (scan.on) this.scanNext(player, system, now, id);
      } else if (near) {
        this.discover(player, 'world', now);
        this.overhear(player, 'world');
        const first = ![...this.surveys].some(([key, bodies]) => key.endsWith(`|${system}`) && bodies.includes(body));
        const bodies = [...(this.surveys.get(`${player}|${system}`) ?? []), body].sort((a, b) => a - b);
        this.surveys.set(`${player}|${system}`, bodies);
        this.store.saveSurvey({ player, system, bodies });
        const sprung = this.turnUp(player, system, body, id, first, now);
        if (scan.on && !sprung) this.scanNext(player, system, now, id);
      } else this.tell(player, `The scan at ${this.placeName(system)} was broken off: ${cutter ? 'the Cutter flew too far from the world' : 'the Cutter is not there any more'}.`);
      this.afterwards(() => this.onScans(player, this.scansAt(player, system)));
    }
    for (const { system, works } of [...this.works.values()]) {
      const holder = this.holdings.get(system);
      const { returnsAt: back } = this.works.get(system)!;
      const due = (at: number | null) => at !== null && at <= now;
      if (holder === undefined || !(due(back) || works.some((work) => due(work.doneAt) || due(work.mendsAt)))) continue;
      const built = works.filter((work) => work.doneAt !== null && work.doneAt <= now);
      const quiet = !this.live.has(system) && !this.enemiesAt(holder, system, now);
      const mended = quiet ? works.filter((work) => work.mendsAt !== null && work.mendsAt <= now) : [];
      if (built.length + mended.length > 0) {
        this.changeWorks(system, {
          works: works.map((work) => ({ ...work, ...(built.includes(work) && { level: work.level + 1, doneAt: null, site: undefined }), ...(mended.includes(work) && { hurt: false, mendsAt: null }) })),
        }, now);
        this.reprice(holder, now);
        if (built.length > 0) this.calm(system, WORK_CALMS * built.length * (this.rulerAt(system) ? CRUEL_CALMS : 1));
        // One with a role gets on with it by itself.
        this.count(holder, 'work', built.length);
        if (!this.works.get(system)!.role) for (const work of built) this.tell(holder, `${upperFirst(this.workName(system, work))} ${work.level === 0 ? 'is finished' : `has reached level ${work.level + 1}`}.`, { system, tone: 'good', log: true });
        if (mended.length > 0) this.tell(holder, mended.length === 1 ? `${upperFirst(this.workName(system, mended[0]!))} is working again.` : `What was damaged at ${this.placeName(system)} is working again.`, { topic: 'mended', system, tone: 'good' });
      }
      const { returnsAt, guards } = this.works.get(system)!;
      if (returnsAt !== null && returnsAt <= now && quiet && !this.shortOf(holder).includes('food')) this.changeWorks(system, { guards: guards + 1, returnsAt: null }, now);
    }
  }

  /** Tells a player what else a scan has turned up on a world, and gives it to them. The first to scan a world has what was hidden there, for good or ill. Says whether raiders have come out. */
  private turnUp(player: string, system: string, body: number, ship: string, first: boolean, now: number): boolean {
    const place = this.systems.get(system)!;
    const find = this.natives ? findOn(this.seed, place, body) : null;
    const { name } = systemDetail(this.seed, place).bodies[body]!;
    if (find === 'rich') {
      const made = workKindsAt(this.seed, place, body).flatMap((kind) => WORK_YIELDS[kind] ?? []);
      this.tell(player, `${name} is rich in ${inWords(made)}. Whatever is made there is doubled.`, { system, tone: 'good', log: true });
    }
    if (find === null || find === 'rich' || !first) return false;
    if (find === 'cache') {
      const { credits, resource, amount } = cacheOn(this.seed, place, body);
      this.earn(player, credits, now);
      this.gatherStock(player, { [resource]: amount }, now);
      this.tell(player, `Somebody hid a cache on ${name}, and never came back for it: ${credits} credits and ${amount} ${resource}.`, { system, tone: 'good', log: true });
      return false;
    }
    // They lie low for a beginner, at anyone's capital, and for a Cutter with nobody there to fly it.
    const field = this.fields.get(system);
    const at = field?.placeOf(ship);
    if (!field?.attends(player, this.fieldClock) || !at || this.countOf(player) < RAIDERS_EASE || [...this.accounts.values()].some(({ capital }) => capital === system)) return false;
    const count = hiding(this.dangerOf(player, system));
    field.spring(count, Math.max(AMBUSH_RAIDERS, ...field.sorties) + 1, at);
    this.changeOutskirts(system, { out: field.sorties, downedAt: now });
    this.tell(player, `Raiders were hiding on ${name}, and the scan has found them: ${count} ships.`, { system, tone: 'bad', log: true });
    return true;
  }

  /** Whether there is a city on a world that has put out its lamps. */
  private hidesOn(system: string, body: number): boolean {
    return hiddenAt(this.tide, system) !== null && systemDetail(this.seed, this.systems.get(system)!).bodies[body]?.main === true;
  }

  /** What a Cutter has seen there, for whoever sent it. */
  private lookIn(player: string, system: string, body: number): void {
    const { name } = systemDetail(this.seed, this.systems.get(system)!).bodies[body]!;
    const text = darkCity(this.seed, system);
    this.afterwards(() => this.onVoice(player, { from: 'What the Cutter saw', who: name, text, system }));
    this.keepNews(player, `${name}, with its lamps out. ${text}`, { system, log: true });
  }

  /** Whether a ship docked at a system is near enough to one of its worlds to scan it. With nobody there to fly it, it is wherever it needs to be. */
  private nearWorld(shipId: string, system: string, body: number): boolean {
    return this.offWorld(shipId, system, body) <= scanReach(systemDetail(this.seed, this.systems.get(system)!).bodies[body]!);
  }

  private endScan(playerId: string): void {
    const scan = this.scanning.get(playerId);
    if (scan && this.scanning.delete(playerId)) this.afterwards(() => this.onScans(playerId, this.scansAt(playerId, scan.system)));
  }

  private scansAt(playerId: string, system: string): Scans {
    const under = this.scanning.get(playerId);
    return { system, bodies: [...(this.surveys.get(`${playerId}|${system}`) ?? [])], scanning: under?.system === system ? { body: under.body, doneAt: under.doneAt, ...(under.on && { on: true }) } : null };
  }

  /** Everything a player's cutters have found out, for when they join. */
  scansOf(playerId: string): Scans[] {
    const systems = new Set([...this.surveys.keys()].filter((key) => key.startsWith(`${playerId}|`)).map((key) => key.slice(playerId.length + 1)));
    const under = this.scanning.get(playerId);
    if (under) systems.add(under.system);
    return [...systems].map((system) => this.scansAt(playerId, system));
  }

  /** Has a cutter of a player's scan a world of the system it is at: the nearest to it, which flies there first if it is not near enough. One at a time: another scan breaks off the first. */
  scan(playerId: string, at: string, body: number): Outcome {
    const now = this.now();
    this.advance(now);
    const outcome = ((): Outcome => {
      const system = this.systems.get(at);
      if (system && !systemDetail(this.seed, system).bodies[body]) return fail('no-world', 'There is no such world there.');
      const { refused, cutters } = this.cuttersAt(playerId, at);
      if (refused) return refused;
      if (this.surveys.get(`${playerId}|${at}`)?.includes(body) && !this.hidesOn(at, body)) return { ok: true };
      const under = this.scanning.get(playerId);
      if (under?.system === at && under.body === body) return { ok: true };
      if (this.natives) this.syncFields(now);
      const [cutter] = this.byDistance(at, body, cutters);
      this.beginScan(playerId, at, body, cutter!.id, false, now);
      return { ok: true };
    })();
    this.finish(now);
    return outcome;
  }

  /** Has a cutter of a player's go round every world of the system it is at that has to be scanned before anything can be built on it. */
  survey(playerId: string, at: string): Outcome {
    const now = this.now();
    this.advance(now);
    const outcome = ((): Outcome => {
      const { refused } = this.cuttersAt(playerId, at);
      if (refused) return refused;
      const under = this.scanning.get(playerId);
      if (under?.system === at && under.on) return { ok: true };
      if (this.natives) this.syncFields(now);
      return this.scanNext(playerId, at, now) ? { ok: true } : fail('no-world', 'Every world there has been scanned already.');
    })();
    this.finish(now);
    return outcome;
  }

  /** The cutters a player has at a system to scan with, or why there is no scanning there. */
  private cuttersAt(playerId: string, at: string): { refused: Outcome | null; cutters: Ship[] } {
    const cutters = this.dockedAt(at).filter((ship) => ship.owner === playerId && ship.fit === 'cutter');
    const refused = !this.accounts.has(playerId) ? fail('not-joined', 'Join before scanning.')
      : !this.systems.has(at) ? fail('unknown-system', 'That system is not on the map.')
      : cutters.length === 0 ? fail('no-cutter', 'Only a Cutter can scan a world, and you have none there.')
      : null;
    return { refused, cutters };
  }

  /** Has a cutter go on to the nearest world that is still to be scanned: the one that has just scanned another, or whichever is nearest to any. Says whether there was one. */
  private scanNext(playerId: string, at: string, now: number, by?: string): boolean {
    const detail = systemDetail(this.seed, this.systems.get(at)!);
    const cutters = this.dockedAt(at).filter((ship) => ship.owner === playerId && ship.fit === 'cutter' && (by === undefined || ship.id === by));
    const [next] = unscanned(detail, this.surveys.get(`${playerId}|${at}`))
      .flatMap((body) => this.byDistance(at, body, cutters).slice(0, 1).map((ship) => ({ body, ship, off: this.offWorld(ship.id, at, body) })))
      .sort((a, b) => a.off - b.off || a.body - b.body);
    if (!next) return false;
    this.beginScan(playerId, at, next.body, next.ship.id, true, now);
    return true;
  }

  /** How far a ship docked at a system is from one of its worlds. With nobody there to fly it, it is wherever it needs to be. */
  private offWorld(shipId: string, system: string, body: number): number {
    const field = this.fields.get(system);
    const at = field?.attends(this.ships.get(shipId)!.owner, this.fieldClock) ? field.placeOf(shipId) : undefined;
    const world = worldPost(systemDetail(this.seed, this.systems.get(system)!), body);
    return at ? Math.hypot(at.x - world.x, at.y - world.y) : 0;
  }

  private byDistance(system: string, body: number, ships: readonly Ship[]): Ship[] {
    return [...ships].sort((a, b) => this.offWorld(a.id, system, body) - this.offWorld(b.id, system, body));
  }

  /** Sets a cutter to scan a world, or sends it there first. With `on` it goes on to the others after it. */
  private beginScan(playerId: string, at: string, body: number, ship: string, on: boolean, now: number): void {
    const detail = systemDetail(this.seed, this.systems.get(at)!);
    const near = this.nearWorld(ship, at, body);
    if (!near) {
      const field = this.fields.get(at)!;
      const world = worldPost(detail, body);
      const from = field.placeOf(ship)!;
      const k = scanBerth(detail.bodies[body]!) / this.offWorld(ship, at, body);
      field.steer(playerId, world.x + (from.x - world.x) * k, world.y + (from.y - world.y) * k, [ship]);
    }
    const under = this.scanning.get(playerId);
    this.scanning.set(playerId, { system: at, body, doneAt: near ? now + SCAN_MS : null, ship, on });
    if (under && under.system !== at) this.afterwards(() => this.onScans(playerId, this.scansAt(playerId, under.system)));
    this.afterwards(() => this.onScans(playerId, this.scansAt(playerId, at)));
  }

  /**
   * Builds something on a world of a system a player holds, or in its belt, or
   * its next level. It is paid for at once, and goes up in time. `by` is the
   * Rigger that is to do it, if it takes one and that one is there and free.
   */
  raise(playerId: string, at: string, body: number, kind: WorkKind, by?: string): Outcome {
    const now = this.now();
    this.advance(now);
    const outcome = this.raiseAt(playerId, at, body, kind, now);
    if (outcome.ok && by !== undefined) this.putTo(playerId, by, { system: at, body, kind });
    this.finish(now);
    return outcome;
  }

  /** `patient` is false for what builds by itself, which waits for a Rigger with nothing to do before it orders anything. */
  private raiseAt(playerId: string, at: string, body: number, kind: WorkKind, now: number, patient = true): Outcome {
    const account = this.accounts.get(playerId);
    if (!account) return fail('not-joined', 'Join before building.');
    const system = this.systems.get(at);
    if (!system) return fail('unknown-system', 'That system is not on the map.');
    if (!this.natives) return fail('no-work', 'Nothing can be built on worlds in this galaxy.');
    if (this.holdings.get(at) !== playerId) return fail('not-yours', 'You can only build in a system you hold.');
    const detail = systemDetail(this.seed, system);
    if (!isPlace(detail, body)) return fail('no-world', 'There is no such world there.');
    const { name } = WORK_INFO[kind];
    if (!workKindsAt(this.seed, system, body).includes(kind)) return fail('no-work', kind === 'city' ? 'Nobody could live on that world.' : body === ORBIT ? `A ${name.toLowerCase()} stands on a world, not in orbit.` : `A ${name.toLowerCase()} cannot be built there.`);
    const works = this.worksAt(at);
    const work = works.find((other) => other.body === body && other.kind === kind);
    if (kind === 'city' && this.rulerAt(at) === 'pressganger') return fail('no-work', `No city can grow there while ${this.governorAt(at)!.name} presses its people into service.`);
    if (kind === 'shipyard' && !work && this.accounts.get(playerId)!.capital === at) return fail('no-work', 'Your capital has a shipyard already.');
    if (kind === 'shipyard' && !hasPort(detail, works)) return fail('no-work', 'A shipyard needs a city on the main world first.');
    if (!work && isPart(kind)) {
      if (!this.shipyardAt(at)) return fail('no-work', 'That is added to a shipyard. Build one there first.');
      if (partsTaken(works) >= partRoom(detail, works)) return fail('no-work', partsTaken(works) >= 2 ? 'That shipyard has all it can hold. Demolish something first.' : `Its shipyard can have ${partsTaken(works) === 0 ? 'something' : 'something else'} added once the city on the main world is level ${partsTaken(works) + 2}.`);
    }
    if (!work && takesRoom({ kind }) && roomTaken(works, body) >= roomAt(detail, body, works)) return fail('no-work', body === ORBIT ? 'There is no room for another station there. Each level of its largest city makes room for one.' : 'There is no room left on that world.');
    if (work?.hurt) return fail('no-work', 'It is out of action. It has to mend first.');
    if (work && work.doneAt !== null) return fail('busy', 'It is being built already.');
    const speed = peopleSpeed(detail, works, body, kind);
    const busy = speed === null ? undefined : peopleBusy(detail, works, body, kind);
    if (busy) return fail('busy', `The people there are building something already: ${oneOf(busy.kind)}.`);
    if (work && work.level >= mostLevels(kind)) return fail('no-work', 'It is as large as it can be.');
    if (!work && !isKnown(detail, body, this.surveys.get(`${playerId}|${at}`))) return fail('not-scanned', 'Have a Cutter scan that world first.');
    if (!work && kind === 'city' && !detail.bodies[body]!.main) {
      if (!hasSettlers(system, works)) return fail('no-work', 'Too few people live there to settle another world. It takes millions, or a city of level 2.');
    }
    if (WORK_YIELDS[kind] !== null && workersUsed(works) >= workersOf(this.population.get(at)!, works)) return fail('no-workers', 'There are no workers to spare there. A larger city would bring more.');
    if (this.dark.has(at)) return fail('cut-off', 'That system is cut off from your capital and has gone dark.');
    if (this.live.has(at) || this.enemiesAt(playerId, at, now)) return fail('contested', 'Nothing can be built while there are enemies in the system.');
    if (speed === null) {
      const riggers = this.riggersOf(playerId);
      if (riggers.length === 0 && !this.buildsOf(playerId).some((build) => build.fit === 'rigger')) return fail('no-rigger', 'It takes a Rigger to build there, and you have none. Build one at a shipyard.');
      if (!patient && !riggers.some((rigger) => rigger.job === null && !rigger.journey)) return fail('no-rigger', 'Your Riggers are all busy.');
    }
    const level = (work?.level ?? 0) + 1;
    const missing = this.spend(account, priceAt(kind, level, this.goodsAt(playerId, at)), now);
    if (missing.length > 0) return fail('too-poor', `You still need ${inWords(missing)}.`);
    const left = paced(workMs(level, kind), this.paceFor(playerId, now)) * (this.runs(at, 'builder') ? BUILDER_TIME : 1);
    const begun = manned({ ...(work ?? { body, kind, level: 0, doneAt: null, hurt: false, mendsAt: null }), site: { left, whole: left, since: now, speed: 0, by: speed === null ? 'riggers' : 'people' } }, speed ?? 0, now);
    this.changeWorks(at, { works: work ? works.map((other) => (other === work ? begun : other)) : [...works, begun] }, now);
    return { ok: true };
  }

  /** Clears away something a player has built, finished or not. Nothing is given back for it. */
  raze(playerId: string, at: string, body: number, kind: WorkKind): Outcome {
    const now = this.now();
    this.advance(now);
    const outcome = ((): Outcome => {
      if (!this.accounts.has(playerId)) return fail('not-joined', 'Join before clearing anything away.');
      if (this.holdings.get(at) !== playerId) return fail('not-yours', 'You can only clear away what is in a system you hold.');
      const works = this.worksAt(at);
      const work = works.find((other) => other.body === body && other.kind === kind);
      if (!work) return fail('no-work', 'There is no such thing there.');
      if (this.live.has(at) || this.enemiesAt(playerId, at, now)) return fail('contested', 'Nothing can be demolished while enemies are there.');
      const rest = works.filter((other) => other !== work);
      if (work.kind === 'city' && (roomTaken(rest, ORBIT) > roomAt(systemDetail(this.seed, this.systems.get(at)!), ORBIT, rest) || (!this.hasPort(at, rest) && rest.some((other) => onPort(other.kind))))) return fail('no-work', 'Its stations depend on that city. Demolish them first.');
      if (work.kind === 'shipyard' && rest.some((other) => isPart(other.kind))) return fail('no-work', 'Demolish what was added to it first.');
      this.changeWorks(at, { works: rest }, now);
      if (!rest.some((other) => other.kind === 'city')) this.toCourt(this.governorAt(at), `There is no city left at ${this.placeName(at)}.`);
      this.reprice(playerId, now);
      return { ok: true };
    })();
    this.finish(now);
    return outcome;
  }

  // Great works: see greatworks.ts for what they are.

  /** The route graph with whatever gates a player has the use of. */
  private graphOf(playerId: string): RouteGraph {
    const gates = [...this.greats.values()].filter((great) => this.opensTo(playerId, great)).map((great) => [great.system, great.to!.system] as const);
    if (gates.length === 0) return this.graph;
    const key = gates.join();
    const known = this.graphs.get(playerId);
    if (known?.key === key) return known.graph;
    const graph = withGates(this.graph, gates);
    this.graphs.set(playerId, { key, graph });
    return graph;
  }

  /** Whether a gate works, and lets a player's ships through. */
  private opensTo(playerId: string, gate: GreatWork): boolean {
    const holds = (system: string) => (this.holdings.has(system) ? { owner: this.holdings.get(system)!, darkAt: this.darkAt.get(system) ?? null } : undefined);
    return gateWorks(gate, holds, (a, b, at) => !this.hostile(a, b, at)) && (gate.open === true || !this.hostile(playerId, this.holdings.get(gate.system)!, gate.system));
  }

  private gateBetween(playerId: string, a: string, b: string): boolean {
    return [...this.greats.values()].some((great) => ((great.system === a && great.to?.system === b) || (great.system === b && great.to?.system === a)) && this.opensTo(playerId, great));
  }

  /** Has ships about to enter a gate that has shut since they set out find another way. */
  private gateShut(convoy: Ship[], t: number): boolean {
    const { owner, journey } = convoy[0]!;
    const { stops, passed } = journey!;
    const [here, next] = [stops[passed!]!, stops[passed! + 1]!];
    if (next.lane !== GATE_LANE || this.gateBetween(owner, here.id, next.id)) return false;
    const out = stops.findIndex((stop, i) => i > passed! && stop.signal);
    const end = out < 0 ? stops.at(-1)! : stops[out - 1]!;
    const onward = planJourney(this.graphOf(owner), here.id, end.id, t, this.blockadesAgainst(owner), this.paceOf(convoy, end.id)) ?? { stops: [{ id: here.id, at: t, lane: null }] };
    const signal = stops[out]?.signal;
    this.fly(convoy, signal ? detour(onward, { ...signal, until: signal.leaves }, signal.arrives - end.at) : onward);
    for (const ship of convoy) {
      ship.at = here.id;
      this.changed(ship);
    }
    this.tell(owner, `The gate at ${this.placeName(here.id)} is shut. Your ships are taking the long way.`);
    return true;
  }

  /** Whether a system has a great yard that works. */
  private yardWorks(system: string): boolean {
    const great = this.greats.get(system);
    return great?.kind === 'yard' && greatInAction(great) && !this.dark.has(system);
  }

  /** What stands in the space round a system of great works: one there, and the far end of any gate. */
  private greatsAt(system: string): { id: string; hull: number; x: number; y: number }[] {
    const place = this.systems.get(system)!;
    const great = this.greats.get(system);
    const ring = [...this.greats.values()].some(({ parts, to }) => isFinished({ parts }) && to?.system === system && to.opensAt === null);
    return [
      ...(great && !great.hurt ? [{ id: GREAT_ID, hull: greatHull(great.parts), ...greatPost(this.seed, place, GREAT_ID) }] : []),
      ...(ring ? [{ id: RING_ID, hull: RING_HULL, ...greatPost(this.seed, place, RING_ID) }] : []),
    ];
  }

  private changeGreat(system: string, change: Partial<GreatWork>): GreatWork {
    const great = { ...this.greats.get(system)!, ...change };
    this.greats.set(system, great);
    this.store.saveGreat(great);
    this.touched.greats.add(system);
    this.freightStale = true;
    // What passes through a gate may be able to again, or no longer.
    if (great.kind === 'gate') this.supplyStale = this.claimsStale = this.reliefStale = true;
    return great;
  }

  /** "the gate at Tarsus". */
  private greatName({ system, kind }: Pick<GreatWork, 'system' | 'kind'>): string {
    return `the ${GREAT_INFO[kind].name.toLowerCase()} at ${this.placeName(system)}`;
  }

  /** Begins a great work in a system a player holds. It costs nothing until its first part is raised. */
  begin(playerId: string, at: string, kind: GreatKind): Outcome {
    const now = this.now();
    this.advance(now);
    const outcome = ((): Outcome => {
      const account = this.accounts.get(playerId);
      if (!account) return fail('not-joined', 'Join before building.');
      if (!this.natives) return fail('no-great', 'There are no great works in this galaxy.');
      if (!this.tierOf.has(at)) return fail('unknown-system', 'That system is not on the map.');
      if (this.holdings.get(at) !== playerId) return fail('not-yours', 'You can only build in a system you hold.');
      if (this.greats.has(at)) return fail('no-great', 'There is a great work there already.');
      const other = [...this.greats.keys()].find((system) => this.holdings.get(system) === playerId);
      if (other !== undefined) return fail('no-great', `You have a great work already, at ${this.placeName(other)}. Nobody can begin a second.`);
      if (kind === 'observatory' && !this.prototypes) return fail('no-great', 'Nobody knows how to build one yet.');
      if (kind === 'lighthouse' && this.after === 'break') return fail('no-great', 'There is no Tide in this galaxy for a lighthouse to turn aside.');
      if (!hasGreatCity(this.worksAt(at))) return fail('no-great', 'It takes a system with a city of level 3.');
      if (this.dark.has(at)) return fail('cut-off', 'That system is cut off from your capital and has gone dark.');
      if (this.live.has(at) || this.enemiesAt(playerId, at, now)) return fail('contested', 'Nothing can be built while there are enemies in the system.');
      this.greats.set(at, newGreatWork(at, kind, playerId, account.name));
      this.changeGreat(at, {});
      this.record('great', `${account.name} has begun ${oneGreat(kind)} at ${this.placeName(at)}.`, at, playerId);
      return { ok: true };
    })();
    this.finish(now);
    return outcome;
  }

  /** Has a player's freighters take materials to a great work, theirs or an ally's, or stop. */
  aid(playerId: string, at: string, on: boolean): Outcome {
    const now = this.now();
    this.advance(now);
    const outcome = ((): Outcome => {
      const account = this.accounts.get(playerId);
      if (!account) return fail('not-joined', 'Join before giving orders.');
      const great = this.greats.get(at);
      const holder = this.holdings.get(at);
      if (!great || isFinished(great)) return fail('no-great', 'Nothing is being built there that needs materials.');
      if (holder === undefined || this.hostile(holder, playerId, at, now)) return fail('not-yours', 'You can only help with a great work of yours or an ally’s.');
      if (on && account.capital === null) return fail('no-great', 'Your freighters set out from your capital, and you have none.');
      if (great.givers.includes(playerId) === on) return { ok: true };
      this.changeGreat(at, { givers: on ? [...great.givers, playerId] : great.givers.filter((id) => id !== playerId) });
      if (holder !== playerId) this.tell(holder, on ? `${account.name}'s freighters are bringing materials for ${this.greatName(great)}.` : `${account.name} has stopped sending materials for ${this.greatName(great)}.`);
      return { ok: true };
    })();
    this.finish(now);
    return outcome;
  }

  /** Points a gate at another system, or says whom it is open to. Pointed elsewhere, it is shut until a new ring stands there. */
  setGate(playerId: string, at: string, { to, open }: { to?: string; open?: boolean }): Outcome {
    const now = this.now();
    this.advance(now);
    const outcome = ((): Outcome => {
      if (!this.accounts.has(playerId)) return fail('not-joined', 'Join before giving orders.');
      const gate = this.greats.get(at);
      if (this.holdings.get(at) !== playerId || gate?.kind !== 'gate') return fail('not-yours', 'You have no gate there.');
      if (to !== undefined && to !== gate.to?.system) {
        const holder = this.holdings.get(to);
        if (to === at || holder === undefined || this.hostile(holder, playerId, to, now)) return fail('not-yours', 'A gate leads to another system held by you or an ally.');
        this.changeGreat(at, { to: { system: to, opensAt: isFinished(gate) ? now + this.mendMs(to) : null } });
      }
      if (open !== undefined && open !== gate.open) this.changeGreat(at, { open });
      return { ok: true };
    })();
    this.finish(now);
    return outcome;
  }

  /** Takes down a great work, finished or not. Nothing is given back for it. */
  dismantle(playerId: string, at: string): Outcome {
    const now = this.now();
    this.advance(now);
    const outcome = ((): Outcome => {
      if (!this.accounts.has(playerId)) return fail('not-joined', 'Join before giving orders.');
      const great = this.greats.get(at);
      if (!great || this.holdings.get(at) !== playerId) return fail('not-yours', 'You have no great work there.');
      if (this.live.has(at) || this.enemiesAt(playerId, at, now)) return fail('contested', 'Nothing can be taken down while enemies are there.');
      if (this.buildsOf(playerId).some((build) => build.at === at && build.fit === 'flagship')) return fail('no-great', 'Your flagship is being built there. Cancel it first.');
      this.greats.delete(at);
      this.store.deleteGreat(at);
      this.touched.greats.delete(at);
      this.touched.dismantled.push(at);
      this.supplyStale = this.freightStale = true;
      this.reprice(playerId, now);
      if (great.parts > 0) this.record('great', `${this.nameOf(playerId)} took down ${this.greatName(great)}.`, at, playerId);
      return { ok: true };
    })();
    this.finish(now);
    return outcome;
  }

  /** Raises parts whose materials are there, finishes those that are done, and opens and mends what can be. */
  private tendGreats(now: number): void {
    for (const { system: at } of [...this.greats.values()]) {
      const holder = this.holdings.get(at);
      if (holder === undefined) continue;
      const name = this.greatName(this.greats.get(at)!);
      const quiet = !this.live.has(at) && !this.enemiesAt(holder, at, now);
      let great = this.greats.get(at)!;
      if (great.doneAt !== null && great.doneAt <= now) {
        great = this.changeGreat(at, { parts: great.parts + 1, doneAt: null });
        if (isFinished(great)) this.greatDone(great, holder, now);
        else this.tell(holder, `Part ${great.parts} of ${PARTS} of ${name} is up.`, { system: at, tone: 'good', log: true });
      }
      if (great.hurt && great.mendsAt !== null && great.mendsAt <= now && quiet) {
        great = this.changeGreat(at, { hurt: false, mendsAt: null });
        this.reprice(holder, now);
        this.tell(holder, `${upperFirst(name)} ${isFinished(great) ? 'is working again' : 'can be built on again'}.`, { system: at, tone: 'good' });
      }
      if (great.to && great.to.opensAt !== null && great.to.opensAt <= now && !this.live.has(great.to.system) && !this.enemiesAt(holder, great.to.system, now)) {
        great = this.changeGreat(at, { to: { ...great.to, opensAt: null } });
        this.tell(holder, `${upperFirst(name)} now leads to ${this.placeName(great.to!.system)}.`, { system: at, tone: 'good', log: true });
      }
      if (isFinished(great) || great.doneAt !== null || great.hurt || !quiet || this.dark.has(at) || totalOf(stillNeeded(great)) > 0) continue;
      if (this.pay(this.accounts.get(holder)!, PART_CREDITS, now)) this.changeGreat(at, { stock: noStock(), doneAt: now + paced(PART_MS, this.pace) });
    }
  }

  private greatDone(great: GreatWork, holder: string, t: number): void {
    const { system, builders } = great;
    this.changeGreat(system, { givers: [], stock: noStock() });
    const helpers = builders.filter((name) => name !== this.nameOf(holder));
    this.record('great', `${this.nameOf(holder)} finished ${this.greatName(great)}${helpers.length > 0 ? `, with the help of ${inWords(helpers)}` : ''}.`, system, holder);
    this.tell(holder, `${upperFirst(this.greatName(great))} is finished.${great.kind === 'gate' && !great.to ? ' Point it at another system of yours, or of an ally’s.' : ''}`, { system, tone: 'good', log: true });
    this.reprice(holder, t);
  }

  /** A great work, or a gate's far ring, has been destroyed in a system's field. */
  private greatFell(system: string, id: string, by: string | null, t: number): void {
    const doer = this.culprit(system, [by]);
    if (by !== null) this.earn(by, RAID_GREAT, t);
    if (id === RING_ID) {
      for (const gate of [...this.greats.values()]) {
        if (gate.to?.system !== system) continue;
        this.changeGreat(gate.system, { to: { system, opensAt: t + this.mendMs(system) } });
        const holder = this.holdings.get(gate.system);
        if (holder !== undefined) this.tell(holder, `${doer} destroyed the ring at ${this.placeName(system)}. ${upperFirst(this.greatName(gate))} is shut until it mends.`, { system, tone: 'bad', log: true });
      }
      if (by !== null) this.tell(by, `You destroyed the ring at ${this.placeName(system)} and shut the gate, and carried off ${RAID_GREAT} credits.`);
      return;
    }
    const great = this.greats.get(system);
    const holder = this.holdings.get(system);
    if (!great || holder === undefined) return;
    const lost = isFinished(great) ? '' : great.doneAt !== null ? ' The part being raised is lost.' : ' The materials there for the next part are lost.';
    this.changeGreat(system, { hurt: true, mendsAt: t + this.mendMs(system), ...(great.doneAt !== null ? { doneAt: null } : { stock: noStock() }) });
    this.reprice(holder, t);
    const name = this.greatName(great);
    this.tell(holder, `${doer} put ${name} out of action.${lost} It will mend.`, { system, tone: 'bad', log: true });
    if (by === null) return;
    this.tell(by, `You put ${name} out of action, and carried off ${RAID_GREAT} credits.`);
    this.record('great', `${doer} put ${this.nameOf(holder)}'s ${GREAT_INFO[great.kind].name.toLowerCase()} at ${this.placeName(system)} out of action.`, system, by);
  }

  /** A system has a new holder, who has any great work there as it stands. */
  private greatTaken(system: string, by: string, from: string | null, t: number): void {
    for (const gate of [...this.greats.values()]) if (gate.to?.system === system) this.changeGreat(gate.system, { to: { system, opensAt: t + this.mendMs(system) } });
    const great = this.greats.get(system);
    if (!great) return;
    this.changeGreat(system, { hurt: true, mendsAt: t + this.mendMs(system), doneAt: null, givers: isFinished(great) ? [] : [by] });
    this.record('great', `${this.nameOf(by)} took ${this.greatName(great)}${from !== null ? ` from ${this.nameOf(from)}` : ''}${isFinished(great) ? '' : `, with ${great.parts} of its ${PARTS} parts up`}.`, system, by);
  }

  /** A system has lost its holder. What stands there does nothing until somebody has it again. */
  private greatLeft(system: string): void {
    const great = this.greats.get(system);
    if (great) this.changeGreat(system, { hurt: true, mendsAt: null, doneAt: null, givers: [] });
    this.supplyStale = true;
  }

  /** Makes and retires the freighters that take materials to great works, so that each helper has one for each. */
  private settleSuppliers(t: number): void {
    const wants = (owner: string, to: string) => {
      const great = this.greats.get(to);
      const holder = this.holdings.get(to);
      return great !== undefined && holder !== undefined && great.givers.includes(owner) && great.parts + (great.doneAt === null ? 0 : 1) < PARTS && this.accounts.has(owner) && !this.hostile(holder, owner, to, t);
    };
    const running = new Set<string>();
    for (const freighter of [...this.freighters.values()]) {
      const { owner, home, at, journey, to } = freighter;
      if (!to) continue;
      if (wants(owner, to) && this.hubsOf(owner).includes(home) && !running.has(`${owner}|${to}`)) {
        running.add(`${owner}|${to}`);
        continue;
      }
      // One with something aboard takes it back to its owner's stores.
      if (isLaden(freighter)) {
        delete freighter.to;
        const next = journey?.stops[(journey.passed ?? 0) + 1];
        if (next) {
          freighter.journey = { ...journey!, stops: journey!.stops.slice(0, (journey!.passed ?? 0) + 2) };
          freighter.until = next.at;
        }
        this.changedFreighter(freighter);
      } else if (!journey || at === home) this.retire(freighter);
    }
    for (const great of [...this.greats.values()]) {
      for (const owner of great.givers) {
        const [home] = this.hubsOf(owner);
        if (home === undefined || running.has(`${owner}|${great.system}`) || !wants(owner, great.system)) continue;
        const account = this.accounts.get(owner)!;
        // Raiders leave a pilot's first freighter alone for a while.
        if (![...this.freighters.values()].some((other) => other.owner === owner)) {
          account.raidDue = Math.max(account.raidDue, t + paced(RAID_GAP_MS, this.pace));
          this.store.saveAccount(account);
        }
        this.changedFreighter({ id: newId('f'), owner, home, at: home, journey: null, cargo: noStock(), back: false, since: t, until: t + paced(LOAD_MS, this.pace), raid: null, to: great.system });
      }
    }
  }

  /** What other freighters have aboard for a great work. */
  private comingFor(system: string): Stock {
    const coming = noStock();
    for (const { to, cargo } of this.freighters.values()) if (to === system) for (const resource of RESOURCES) coming[resource] += cargo[resource];
    return coming;
  }

  /** The way a freighter with materials goes: along its owner's supply line if that leads there, and otherwise whatever is quickest (null). */
  private wayOut({ owner, at, to }: Freighter, t: number): string[] | null {
    if (at === to) return [at];
    const way = this.wayIn(owner, to!)?.reverse() ?? [];
    const from = way.indexOf(at);
    const blocked = this.blockadesAgainst(owner);
    return from < 0 || way.slice(from + 1, -1).some((system) => blocked.has(system)) || this.strandedAmong({ owner, at } as Freighter, t) ? null : way.slice(from);
  }

  /** The next thing happens to a freighter that takes materials to a great work, somewhere on its way. */
  private tendSupplier(freighter: Freighter, t: number): void {
    const { owner, home, at, to } = freighter;
    const great = this.greats.get(to!);
    if (isLaden(freighter) && at === to && great) {
      const need = stillNeeded(great);
      const left = noStock();
      const stock = { ...great.stock };
      for (const resource of RESOURCES) {
        const given = Math.min(need[resource], freighter.cargo[resource]);
        stock[resource] += given;
        left[resource] = freighter.cargo[resource] - given;
      }
      const name = this.nameOf(owner);
      this.changeGreat(at, { stock, ...(!great.builders.includes(name) && { builders: [...great.builders, name] }), ...(great.shares && { shares: { ...great.shares, [owner]: (great.shares[owner] ?? 0) + totalOf(freighter.cargo) - totalOf(left) } }) });
      // What is not needed after all goes back.
      this.gatherStock(owner, left, t);
      freighter.cargo = noStock();
      return this.sendOn(freighter, t);
    }
    if (!isLaden(freighter) && at === home) {
      const account = this.accounts.get(owner)!;
      const need = great ? stillNeeded(great, this.comingFor(to!)) : noStock();
      const cargo = materialsFrom(this.stockOf(account, t), need);
      // It waits for a load worth taking, or the last of what is needed.
      if (totalOf(cargo) < Math.min(SUPPLY_LOAD, totalOf(need)) || totalOf(cargo) === 0 || this.contested(owner, home, t)) {
        freighter.until = t + paced(RETRY_MS, this.pace);
        return;
      }
      this.settleCredits(account, t);
      for (const resource of RESOURCES) account.stock[resource] -= cargo[resource];
      this.store.saveAccount(account);
      this.touched.players.add(owner);
      freighter.cargo = cargo;
      const way = this.wayOut(freighter, t);
      if (at !== to && way && this.waylaid(freighter, way, t)) return;
    }
    this.sendOn(freighter, t);
  }

  // Governors and roles: see governors.ts and roles.ts for what they are.

  /** Has a system build by itself what a role calls for, or stop. */
  setRole(playerId: string, at: string, role: Role | null): Outcome {
    const now = this.now();
    this.advance(now);
    const outcome = ((): Outcome => {
      const account = this.accounts.get(playerId);
      if (!account) return fail('not-joined', 'Join before giving a system a role.');
      const system = this.systems.get(at);
      if (!system) return fail('unknown-system', 'That system is not on the map.');
      if (!this.natives || this.holdings.get(at) !== playerId) return fail('not-yours', 'You can only give a role to a system you hold.');
      if (role && account.capital === at) return fail('no-work', 'Your capital is for you to build.');
      if (role && !rolesAt(this.seed, system).includes(role)) return fail('no-work', 'No world there can give that.');
      if (this.works.get(at)?.role === (role ?? undefined)) return { ok: true };
      this.changeWorks(at, { role: role ?? undefined }, now);
      this.rolesDue = 0;
      return { ok: true };
    })();
    this.finish(now);
    return outcome;
  }

  /** Looks over the systems with a role, and has each that can afford it take the next step. */
  private tendRoles(now: number): void {
    this.rolesDue = now + ROLES_EVERY_MS;
    for (const { system: at, role, works } of [...this.works.values()]) {
      const holder = this.holdings.get(at);
      const account = this.accounts.get(holder ?? '');
      // It does not add to what a holder who has run out of something has to keep.
      if (!role || !account || this.shortOf(account.id).length > 0 || account.capital === at || this.dark.has(at) || this.live.has(at) || this.enemiesAt(account.id, at, now)) continue;
      const credits = this.creditsOf(account, now);
      const stock = this.stockOf(account, now);
      if (role === 'watch') {
        const batteries = this.gunsAt(at).map((gun) => gun.hull);
        const goods = this.goodsAt(account.id, at);
        const mending = repairCost(batteries, goods);
        if (mending > 0) {
          if (canSpare({ credits: mending }, credits, stock)) this.repairAt(account.id, at, now);
        } else if (wantsBattery(batteries.length)) {
          const owned = [...this.defences].reduce((sum, [system, levels]) => sum + (this.holdings.get(system) === account.id ? levels.length : 0), 0);
          if (canSpare({ credits: fortifyCost(owned, goods) }, credits, stock)) this.fortifyAt(account.id, at, now);
        }
        continue;
      }
      // A Cutter with nobody there to fly it looks over the worlds that nothing can be built on yet.
      if (!this.scanning.has(account.id) && !this.fields.has(at)) this.scanNext(account.id, at, now);
      if (works.some((work) => work.doneAt !== null)) continue;
      const next = nextForRole(this.seed, this.systems.get(at)!, this.population.get(at)!, works, role, this.surveys.get(`${account.id}|${at}`));
      if (next && canSpare(workPrice(next.kind, next.level), credits, stock)) this.raiseAt(account.id, at, next.body, next.kind, now, false);
    }
  }

  private governorAt(system: string): Governor | undefined {
    for (const governor of this.governors.values()) if (governor.at === system) return governor;
    return undefined;
  }

  /** Whether a system has the use of a strength: a governor with it runs it, and it has not gone dark. */
  private runs(system: string, strength: GovernorStrength): boolean {
    const governor = this.governorAt(system);
    // Those who rule by fear do nothing for a pilot who is not there to see it.
    return governor?.strength === strength && governor.startsAt <= this.clock && !this.dark.has(system) && (!isCruel(strength) || this.isHere(governor.owner));
  }

  /** How a system is ruled by fear, if it is. Its people feel it whether their pilot is there or not. */
  private rulerAt(system: string): CruelStrength | null {
    const governor = this.governorAt(system);
    return governor && isCruel(governor.strength) && governor.startsAt <= this.clock ? governor.strength : null;
  }

  /** Has what cruel governors bring begin and end with them, and with their pilot being there. */
  private reckonRulers(t: number): void {
    const now = new Map<string, string>();
    for (const { at, strength } of this.governors.values()) if (at !== null && isCruel(strength) && this.rulerAt(at)) now.set(at, `${strength}|${this.runs(at, strength)}`);
    for (const system of new Set([...this.ruled.keys(), ...now.keys()])) {
      if (this.ruled.get(system) === now.get(system)) continue;
      const holder = this.holdings.get(system);
      if (holder !== undefined) this.reprice(holder, t);
      this.touched.unrest.add(system);
    }
    this.ruled = now;
  }

  /** Free peoples near a system hear how it is to be ruled. None of them becomes an enemy for it, and allies stay allies. */
  private wordSpreads(playerId: string, system: string, name: string, t: number): void {
    this.characters.heard('cruel', playerId, t, system);
    let near = [system];
    const seen = new Set(near);
    for (let step = 0; step < CRUEL_STEPS; step++) {
      near = near.flatMap((from) => this.graph.edges[this.graph.index.get(from)!]!.map(({ to }) => this.graph.ids[to]!)).filter((to) => !seen.has(to) && seen.add(to));
      for (const other of near) {
        const people = this.peopleAt(other);
        if (!people) continue;
        const trust = this.trustOf(playerId, other, people);
        const least = trust >= ALLY_TRUST ? ALLY_TRUST : 0;
        if (trust > least) this.setTrust(playerId, other, Math.max(least, trust - CRUEL_TRUST), t);
      }
    }
    this.tell(playerId, `Word of how ${name} is to rule ${this.placeName(system)} spreads. Free peoples nearby trust you a little less.`, { system, tone: 'bad' });
  }

  /** Whether anyone with a strength runs a system for a player. */
  private serves(playerId: string, strength: GovernorStrength): boolean {
    return [...this.governors.values()].some((governor) => governor.owner === playerId && governor.at !== null && governor.strength === strength && governor.startsAt <= this.clock && !this.dark.has(governor.at));
  }

  /** How long what is damaged in a system takes to mend. */
  private mendMs(system: string): number {
    return paced(MEND_MS, this.pace) * (this.runs(system, 'mender') ? MENDER_TIME : 1);
  }

  private changedGovernor(governor: Governor): void {
    this.store.saveGovernor(governor);
    this.touched.governors.add(governor.id);
  }

  /** A governor serves nobody any more. */
  private resign({ id }: Governor): void {
    this.governors.delete(id);
    this.store.deleteGovernor(id);
    this.touched.governors.delete(id);
    this.touched.resigned.push(id);
  }

  /** Changes how loyal a governor is. With no loyalty left they give their pilot one last warning. */
  private sway(governor: Governor | undefined, by: number, t: number): void {
    if (!governor || governor.captor !== null) return;
    governor.loyalty = Math.max(0, Math.min(MAX_LOYALTY, governor.loyalty + by));
    const { name, at } = governor;
    if (governor.loyalty === 0 && governor.leavesAt === null) {
      governor.leavesAt = t + paced(LAST_WARNING_MS, this.pace);
      const threat = at === null ? 'will leave your service' : at === this.accounts.get(governor.owner)!.capital ? 'will resign' : `will declare ${this.placeName(at)} free`;
      this.tell(governor.owner, `${name} has lost all faith in you, and ${threat} unless something changes.`, { system: at, tone: 'bad', log: true });
    } else if (governor.loyalty > 0 && governor.leavesAt !== null) {
      governor.leavesAt = null;
      this.tell(governor.owner, `${name} has thought better of it, and stays.`);
    }
    this.changedGovernor(governor);
  }

  /** Has a governor whose system is gone wait at court for another. */
  private toCourt(governor: Governor | undefined, why: string): void {
    if (!governor) return;
    governor.at = governor.dilemma = null;
    this.changedGovernor(governor);
    this.tell(governor.owner, `${why} ${governor.name} got away, and waits for another post.`);
  }

  /** A governor is taken with the system they ran. */
  private capture(governor: Governor | undefined, by: string, system: string): void {
    if (!governor) return;
    Object.assign(governor, { at: null, dilemma: null, leavesAt: null, captor: by });
    this.changedGovernor(governor);
    this.tell(governor.owner, `${this.nameOf(by)} holds ${governor.name}, who ran ${this.placeName(system)} for you. You can pay ${RANSOM} credits for their release.`, { system, tone: 'bad', log: true });
    this.tell(by, `You have captured ${governor.name}, who ran ${this.placeName(system)} for ${this.nameOf(governor.owner)}.`);
  }

  /** A captive goes back to whoever they serve. */
  private homeAgain(governor: Governor, why: string): void {
    governor.captor = null;
    governor.loyalty = Math.min(MAX_LOYALTY, governor.loyalty + LOYALTY.ransomed);
    this.changedGovernor(governor);
    this.tell(governor.owner, `${governor.name} is back with you. ${why}`);
  }

  // Unrest: see unrest.ts for what comes of it.

  /** Whether the settled worlds of a system are fighting whoever would have it. */
  private hasRisen(system: string): boolean {
    return (this.unrest.get(system)?.worlds ?? null) !== null;
  }

  /** Whether a player holds enough that the next people they take may not come quietly. */
  private restless(playerId: string): boolean {
    return this.dangers && this.heldBy(playerId) >= RESTLESS_FROM;
  }

  private unrestOf(system: string): Unrest {
    const { level = 0, risesAt = null, worlds = null, eases } = this.unrest.get(system) ?? {};
    if (!worlds && this.rulerAt(system) === 'enforcer') return { system, level: 0, risesAt: null, worlds: null, hushed: hushOf(level) };
    return { system, level, risesAt, worlds: worlds && worlds.map((world) => ({ ...world })), ...(eases && { eases }) };
  }

  private changeUnrest(unrest: SavedUnrest): void {
    this.unrest.set(unrest.system, unrest);
    this.store.saveUnrest(unrest);
    this.touched.unrest.add(unrest.system);
  }

  /** Forgets that a system was ever restless. */
  private settleDown(system: string): void {
    if (!this.unrest.delete(system)) return;
    this.store.deleteUnrest(system);
    this.touched.unrest.add(system);
  }

  /** The settled worlds of a system rise, with so many ships that have joined them. Nobody holds or guards it by now. */
  private rise(system: string, t: number, joined = 0): void {
    const { bodies } = systemDetail(this.seed, this.systems.get(system)!);
    const main = Math.max(0, bodies.findIndex((body) => body.main));
    const worlds = settledWorlds(main, this.worksAt(system)).filter((body) => bodies[body]).map((body) => ({ body, hull: body === main ? RISEN_HULL : RISEN_SETTLEMENT, max: body === main ? RISEN_HULL : RISEN_SETTLEMENT }));
    this.changeUnrest({ system, level: 0, risesAt: null, worlds, hands: denCrew(this.random) + joined, up: 0, foughtAt: t });
    this.claimsStale = this.supplyStale = true;
    for (const ship of this.dockedAt(system)) {
      if (!ship.claim) continue;
      ship.claim = null;
      this.changed(ship);
    }
  }

  /** "Tarsus has risen against you. Besiege it", for a sentence to go on from. */
  private risenText(system: string): string {
    const { bodies } = systemDetail(this.seed, this.systems.get(system)!);
    const names = this.unrest.get(system)!.worlds!.map(({ body }) => bodies[body]!.name);
    return `${inWords(names)} ${names.length === 1 ? 'has' : 'have'} risen against you. Besiege ${names.length === 1 ? 'it' : 'them'}`;
  }

  /** A people who were asked to join refuse, and their wardens join those who rise. */
  private refuse(playerId: string, at: string, t: number): void {
    const { craft } = this.peopleAt(at)!;
    const allies = [...this.accounts.keys()].filter((id) => this.stance(id, at) === 'ally');
    this.relent(at);
    this.setTrust(playerId, at, GRUDGE_TRUST, t);
    this.setWardens(at, 0);
    this.rise(at, t);
    for (const ally of allies) {
      this.reprice(ally, t);
      if (ally !== playerId) this.tell(ally, `The ${craft} of ${this.placeName(at)}, your allies, have risen against ${this.nameOf(playerId)}.`);
    }
    this.record('conquest', `The ${craft} of ${this.placeName(at)} refused to join ${this.nameOf(playerId)}, and rose instead.`, at, playerId);
    this.tell(playerId, `They refuse. ${this.risenText(at)}, and the system is yours.`, { system: at, tone: 'bad', log: true });
  }

  /** Brings what is recorded of worlds that have risen up to date with their field. */
  private recordRising(system: string): void {
    const rising = this.fields.get(system)?.uprising;
    const unrest = this.unrest.get(system);
    if (rising && unrest?.worlds) this.changeUnrest({ ...unrest, ...rising });
  }

  /** Worlds that have risen have been fought, and some may have given in, to those listed. The last of them brings the rest to terms. */
  private rebelsFought(system: string, quelled: readonly { body: number; by: string | null }[], t: number): void {
    const unrest = this.unrest.get(system)!;
    unrest.foughtAt = t;
    this.recordRising(system);
    if (quelled.length === 0) return;
    const { bodies } = systemDetail(this.seed, this.systems.get(system)!);
    for (const { body } of quelled) if (this.works.has(system)) this.changeWorks(system, { works: besieged(this.worksAt(system), body) }, t);
    const by = quelled.at(-1)!.by;
    const more = this.fields.get(system)?.uprising?.worlds ?? [];
    const names = inWords(quelled.map(({ body }) => bodies[body]!.name));
    const sues = `${names} ${quelled.length === 1 ? 'sues' : 'sue'} for peace.`;
    if (more.length > 0) {
      if (by !== null) this.tell(by, `${sues} ${inWords(more.map(({ body }) => bodies[body]!.name))} still ${more.length === 1 ? 'fights' : 'fight'}.`);
      return;
    }
    this.fields.get(system)?.subside();
    this.changeUnrest({ system, level: 0, risesAt: null, worlds: null, hands: 0, up: 0, foughtAt: t });
    if (by !== null) this.tell(by, this.raidersHold(system) ? `${sues} Raiders are still in the way: destroy them and the system is yours.` : `${sues} ${this.placeName(system)} is yours.`, { system, tone: 'good', log: true });
    if (!this.raidersHold(system)) this.openClaims(system, t, by);
  }

  /** Something has been finished in a restless system, or whoever its people hated has gone. */
  private calm(system: string, by: number): void {
    const unrest = this.unrest.get(system);
    const holder = this.holdings.get(system);
    if (!unrest || holder === undefined) return;
    const level = unrest.level - by;
    const coming = this.accounts.get(holder)!.troubles.raid;
    if (level < RESISTANCE_FROM && coming?.rebels && !coming.here && coming.system === system) this.turnBack(this.accounts.get(holder)!, `The resistance at ${this.placeName(system)} has lost heart.`);
    // Nobody is won over for good while they are ruled by fear.
    if (this.rulerAt(system)) return this.changeUnrest({ ...unrest, level: Math.max(0, level), risesAt: null });
    if (level > 0) {
      if (unrest.risesAt !== null) this.tell(holder, `The people of ${this.placeName(system)} have thought better of rising, for now.`);
      return this.changeUnrest({ ...unrest, level, risesAt: null });
    }
    this.settleDown(system);
    this.tell(holder, `The people of ${this.placeName(system)} have settled down. They are with you now.`, { system, tone: 'good', log: true });
  }

  /** Has restless systems where nothing is being built get worse, and those ruled by fear, and in the end rise. While their holder is away they wait. */
  private tendUnrest(now: number): void {
    const due = now >= this.unrestDue;
    if (due) {
      this.unrestDue = now + paced(UNREST_EVERY_MS, this.pace);
      for (const governor of this.governors.values()) if (governor.at !== null && isCruel(governor.strength) && this.connections.has(governor.owner)) this.oppress(governor, now);
    }
    for (const unrest of [...this.unrest.values()]) {
      const { system, level, risesAt, worlds } = unrest;
      const holder = this.holdings.get(system);
      if (worlds || holder === undefined) continue;
      const ruler = this.rulerAt(system);
      const { raid } = this.accounts.get(holder)!.troubles;
      const helped = raid?.rebels && raid.system === system;
      if (!this.connections.has(holder)) {
        if (risesAt !== null) this.changeUnrest({ ...unrest, risesAt: null });
        if (helped && !raid.here) this.endRaid(this.accounts.get(holder)!);
        continue;
      }
      if (risesAt !== null && ruler === 'enforcer') {
        this.changeUnrest({ ...unrest, risesAt: null });
        continue;
      }
      if (risesAt !== null) {
        if (now >= risesAt && !this.live.has(system)) this.revolt(system, now);
        continue;
      }
      if (!due || helped || this.live.has(system) || this.enemiesAt(holder, system, now)) continue;
      const building = this.worksAt(system).some(isRising);
      const resists = (ruler ? ruler !== 'enforcer' : unrest.angry === true) && level >= RESISTANCE_FROM;
      if (resists && this.resist(system, now)) continue;
      if (!ruler && unrest.eases) {
        this.calm(system, UNREST_EASES);
        continue;
      }
      if (!ruler && building) continue;
      const worse = Math.min(MOST_UNREST, level + (ruler ? CRUEL_GROWS : 0) + (unrest.eases || building ? 0 : UNREST_GROWS));
      const rises = ruler !== 'enforcer' && !unrest.eases && !building && risesNow(level, this.random);
      this.changeUnrest({ ...unrest, level: worse, risesAt: rises ? now + paced(RISING_MS, this.pace) : null });
      if (rises) this.tell(holder, `${this.placeName(system)} is about to rise against you. Finish building something there to stop it.`, { system, tone: 'bad', log: true });
    }
  }

  // Cruel governors, and the resistance to them.

  /** What a cruel governor does each time unrest is reckoned: their people have more to hate, and a press-ganger is nearer to another crew. */
  private oppress(governor: Governor, t: number): void {
    const { owner, strength } = governor;
    const at = governor.at!;
    if (!this.rulerAt(at)) return;
    if (this.dangers && !this.unrest.has(at)) this.changeUnrest({ system: at, level: 0, risesAt: null, worlds: null, eases: true, hands: 0, up: 0, foughtAt: null });
    if (strength !== 'pressganger' || !this.runs(at, strength) || this.contested(owner, at, t)) return;
    governor.pressed = Math.min(PRESS_TURNS, (governor.pressed ?? 0) + 1);
    if (governor.pressed === PRESS_TURNS && this.fleetWorth(owner) < this.fleetLimitOf(owner)) {
      governor.pressed = 0;
      this.crew(owner, at, t);
      this.tell(owner, `${governor.name} has pressed another crew into service. A Cutter joins your fleet at ${this.placeName(at)}.`, { topic: 'pressed', system: at, tone: 'good' });
    }
    this.changedGovernor(governor);
  }

  /** Whoever ruled a system by fear has gone from it, and it is still held. */
  private lifted(system: string, strength: GovernorStrength, t: number): void {
    const unrest = this.unrest.get(system);
    const holder = this.holdings.get(system);
    if (!isCruel(strength) || !unrest || holder === undefined || unrest.worlds) return;
    if (strength !== 'enforcer') {
      const coming = this.accounts.get(holder)!.troubles.raid;
      if (coming?.rebels && !coming.here && coming.system === system) this.turnBack(this.accounts.get(holder)!, `The people of ${this.placeName(system)} are rid of their governor.`);
      return this.calm(system, GOVERNOR_GONE);
    }
    this.changeUnrest({ ...unrest, angry: true });
    if (unrest.level < RESISTANCE_FROM || !this.resist(system, t)) this.tell(holder, `Nobody holds the people of ${this.placeName(system)} down any more, and they have not forgotten.`, { system, tone: 'bad', log: true });
  }

  /**
   * The people of a system have had enough: they form a resistance, and ask the
   * free peoples next door for help. With nobody to ask they rise by
   * themselves. Returns whether anything came of it: only one band is ever
   * after what a player has, so this may have to wait for another.
   */
  private resist(system: string, t: number): boolean {
    const holder = this.holdings.get(system)!;
    const account = this.accounts.get(holder)!;
    const { troubles } = account;
    const unrest = this.unrest.get(system)!;
    if (troubles.raid) return false;
    const place = this.placeName(system);
    const governor = this.rulerAt(system) ? this.governorAt(system)! : null;
    const works = this.worksAt(system);
    const city = works.filter((work) => work.kind === 'city' && inAction(work)).sort((a, b) => b.level - a.level)[0];
    const target = city ? depotId(city) : prizeOf(works);
    const friends = friendsOf(this.graph, system).filter((friend) => this.peopleAt(friend) && this.stance(holder, friend) !== 'ally');
    if (friends.length === 0 || target === null) {
      this.changeUnrest({ ...unrest, risesAt: t + paced(RISING_MS, this.pace) });
      this.tell(holder, `${place} is about to rise against you. ${governor ? `Dismiss ${governor.name}` : 'Finish building something there'} to stop it.`, { system, tone: 'bad', log: true });
      return true;
    }
    const left = helpersFor(friends.length, this.reachOf(holder, this.systems.get(system)!), unrest.beaten ?? 0);
    const band = Array.from({ length: left }, (): RaiderCraft => (this.random() < 0.3 ? 'darter' : 'raider'));
    const comesAt = t + paced(RESISTANCE_WARNING_MS, this.pace);
    troubles.raid = { system, from: friends[0]!, target, left, band, comesAt, until: comesAt + paced(SACK_MS, this.pace), rebels: true };
    this.changedTroubles(account);
    this.reliefStale = true;
    // Whoever is here has an alert that says so for as long as it lasts.
    this.keepNews(holder, `A resistance has formed at ${place}. ${left} ships are coming to help it from ${inWords(friends.map((friend) => this.placeName(friend)))}. ${governor ? `Dismiss ${governor.name} before they get there and they turn back, or fight them.` : 'Fight them, or lose the system.'}`, { topic: 'raid', system, tone: 'bad', log: true });
    return true;
  }

  /** Those who were coming to help a resistance go home. */
  private turnBack(account: Account, why: string): void {
    const { system } = account.troubles.raid!;
    this.endRaid(account);
    this.tell(account.id, `${why} The ships that were coming to help have turned back.`, { topic: 'raid', system, tone: 'good', log: true });
  }

  /** The ships that came to help a resistance are beaten, and it is broken for a time. The next will be larger. */
  private broken(account: Account, by: string, cost: ReadonlyMap<string, string>): void {
    const { system } = account.troubles.raid!;
    this.endRaid(account);
    const unrest = this.unrest.get(system);
    if (unrest && !unrest.worlds) this.changeUnrest({ ...unrest, level: Math.max(0, unrest.level - RESISTANCE_BROKEN), beaten: (unrest.beaten ?? 0) + 1 });
    const again = this.rulerAt(system) ? ' While they are ruled like this, there will be another.' : '';
    this.tell(account.id, `The resistance at ${this.placeName(system)} is broken${by === account.id ? '' : `, thanks to ${this.nameOf(by)}`}.${again}${cost.get(account.id) ?? ''}`, { topic: 'raid', system, tone: 'good', log: true });
    for (const ally of new Set([by, ...cost.keys()])) if (ally !== account.id) this.tell(ally, `Your ships broke the resistance at ${this.nameOf(account.id)}'s ${this.placeName(system)}.${cost.get(ally) ?? ''}`, { system, tone: 'good', log: true });
  }

  /** Nobody stopped the ships that came to help a resistance. The system rises, and what is left of them stays to fight for it. */
  private liberated(account: Account, cost: ReadonlyMap<string, string>, t: number): void {
    const { system, left } = account.troubles.raid!;
    this.endRaid(account);
    for (const [player, theirs] of cost) this.tell(player, `The ships that came to help ${this.placeName(system)} won.${theirs}`, { system, tone: 'bad', log: true });
    this.revolt(system, t, left);
  }

  /** A system breaks away from its holder, and its worlds rise, with so many ships that have joined them. What is built there stays, out of action. */
  private revolt(system: string, t: number, joined = 0): void {
    const owner = this.holdings.get(system)!;
    const strike = this.tide.strikes.find((one) => one.system === system && one.outcome === null && one.breakers !== null);
    this.free(system, t);
    if (strike) this.endStrike(strike, 'passed', t);
    this.setTrust(owner, system, GRUDGE_TRUST, t);
    this.setWardens(system, 0);
    this.rise(system, t, joined);
    this.reprice(owner, t);
    this.ruined(this.accounts.get(owner)!, system);
    this.relaunch(t, owner);
    this.record('conquest', `${this.placeName(system)} rose against ${this.nameOf(owner)} and broke away.`, system, owner);
    this.tell(owner, `${this.risenText(system)} to win ${this.placeName(system)} back.`, { system, tone: 'bad', log: true });
  }

  /** A governor whose last warning went unheeded leaves, and takes the system with them unless it is a capital. */
  private breakAway(governor: Governor, t: number): void {
    const { name, owner, at } = governor;
    const account = this.accounts.get(owner)!;
    this.resign(governor);
    if (at === null || account.capital === at) return this.tell(owner, `${name} has resigned.`);
    const strike = this.tide.strikes.find(({ system, outcome, breakers }) => system === at && outcome === null && breakers !== null);
    this.free(at, t);
    // The Tide has no quarrel with a system nobody holds.
    if (strike) this.endStrike(strike, 'passed', t);
    this.setTrust(owner, at, GRUDGE_TRUST, t);
    this.reprice(owner, t);
    this.ruined(account, at);
    this.relaunch(t, owner);
    this.record('governor', `${this.placeName(at)} declared itself free of ${account.name}, led by its governor, ${name}.`, at, owner);
    this.tell(owner, `${this.placeName(at)} has declared itself free, led by ${name}. Its people will not forget.`, { system: at, tone: 'bad', log: true });
  }

  /**
   * Gives up a system the player holds. Its people have it back, with their
   * wardens, and part on fair terms. What is built there stays, out of action,
   * for whoever holds it next.
   */
  abandon(playerId: string, at: string): Outcome {
    const now = this.now();
    this.advance(now);
    const outcome = ((): Outcome => {
      const account = this.accounts.get(playerId);
      if (!account) return fail('not-joined', 'Join before giving orders.');
      if (!this.tierOf.has(at)) return fail('unknown-system', 'That system is not on the map.');
      if (this.holdings.get(at) !== playerId) return fail('not-yours', 'You can only abandon a system you hold.');
      if (account.capital === at) return fail('not-yours', 'You cannot abandon your capital. Move it to another system first.');
      if (this.live.has(at) || this.enemiesAt(playerId, at, now)) return fail('contested', 'You cannot abandon a system while enemies are there.');
      const strike = this.tide.strikes.find(({ system, outcome, breakers }) => system === at && outcome === null && breakers !== null);
      this.free(at, now);
      if (strike) this.endStrike(strike, 'passed', now);
      const people = this.peopleAt(at);
      if (people) this.setTrust(playerId, at, Math.max(0, this.trustOf(playerId, at, people)), now);
      this.reprice(playerId, now);
      this.relaunch(now, playerId);
      this.record('conquest', `${account.name} gave up ${this.placeName(at)}.`, at, playerId);
      this.tell(playerId, `You have given up ${this.placeName(at)}.${people ? ' Its people have it back, and bear you no grudge.' : ''}`);
      return { ok: true };
    })();
    this.finish(now);
    return outcome;
  }

  /** Nobody answered a governor in time. */
  private ignored(governor: Governor, t: number): void {
    governor.dilemma = null;
    // Whoever is not here cannot be blamed for not answering.
    if (!this.connections.has(governor.owner)) return this.changedGovernor(governor);
    this.tell(governor.owner, `${governor.name} waited for an answer, and got none.`);
    this.sway(governor, LOYALTY.ignored, t);
  }

  private dilemmaGap(): number {
    return paced(DILEMMA_GAP.soonest + this.random() * (DILEMMA_GAP.latest - DILEMMA_GAP.soonest), this.pace);
  }

  /** Has governors bring what they have to ask, one at a time for each player who is here to be asked. Marshals see to their batteries. */
  private tendGovernors(now: number): void {
    const serving = new Map<string, Governor[]>();
    for (const governor of this.governors.values()) {
      if (governor.at === null || this.dark.has(governor.at)) continue;
      serving.set(governor.owner, [...(serving.get(governor.owner) ?? []), governor]);
      if (governor.strength !== 'marshal' || governor.startsAt > now || !this.defences.has(governor.at) || this.live.has(governor.at) || this.contested(governor.owner, governor.at, now)) continue;
      const field = this.fields.get(governor.at);
      const guns = this.gunsAt(governor.at);
      if (field?.underFire(now, UNDER_FIRE_MS) || guns.every(({ hull }) => hull >= BATTERY.hull)) continue;
      field?.repair();
      this.setDefence(governor.at, guns.map(() => BATTERY.hull));
    }
    for (const [player, governors] of serving) {
      if (governors.some(({ dilemma }) => dilemma !== null)) continue;
      const due = this.dilemmaDue.get(player);
      if (due === undefined) this.dilemmaDue.set(player, now + this.dilemmaGap());
      if (due === undefined || now < due || !this.connections.has(player)) continue;
      const governor = governors[Math.floor(this.random() * governors.length)]!;
      const at = governor.at!;
      const kinds = dilemmasAt(this.worksAt(at), (this.defences.get(at)?.length ?? 0) < MAX_DEFENCE).filter((kind) => kind !== this.lastDilemma.get(player));
      this.ask(governor, kinds[Math.floor(this.random() * kinds.length)]!, now);
    }
  }

  /** Has a governor bring a dilemma. */
  ask(governor: Governor, kind: DilemmaKind, t: number): void {
    governor.dilemma = { kind, until: t + paced(DILEMMA_MS, this.pace) };
    this.lastDilemma.set(governor.owner, kind);
    this.dilemmaDue.set(governor.owner, governor.dilemma.until + this.dilemmaGap());
    this.changedGovernor(governor);
    this.tell(governor.owner, `${DILEMMAS[kind].title}. ${governor.name}, at ${this.placeName(governor.at!)}, needs a decision from you.`);
  }

  /** A governor of a player's, if they are free to be given orders. */
  private servant(playerId: string, id: string): Governor | null {
    const governor = this.governors.get(id);
    return governor && governor.owner === playerId && governor.captor === null ? governor : null;
  }

  /** Why nobody can be sent to run a system, or null if someone can. */
  private noPost(playerId: string, at: string, strength?: GovernorStrength): Outcome | null {
    if (!this.accounts.has(playerId)) return fail('not-joined', 'Join before appointing anyone.');
    if (!this.natives || this.holdings.get(at) !== playerId) return fail('not-yours', 'A governor can only run a system you hold.');
    if (!this.worksAt(at).some((work) => work.kind === 'city' && work.level > 0)) return fail('no-work', 'A governor needs a city to live in. Build one there first.');
    if (this.governorAt(at)) return fail('no-governor', 'That system has a governor already.');
    if (strength && isCruel(strength) && this.accounts.get(playerId)!.capital === at) return fail('no-governor', 'Your capital would never stand for them.');
    return null;
  }

  /** How many governors a player has, not counting those held captive. */
  private courtOf(playerId: string): number {
    return [...this.governors.values()].filter((governor) => governor.owner === playerId && governor.captor === null).length;
  }

  private roomAtCourt(playerId: string): boolean {
    return this.courtOf(playerId) < governorsFor([...this.holdings.values()].filter((holder) => holder === playerId).length);
  }

  /** Appoints one of those who offer to run a system. */
  appoint(playerId: string, at: string, name: string): Outcome {
    const now = this.now();
    this.advance(now);
    const outcome = ((): Outcome => {
      const refused = this.noPost(playerId, at);
      if (refused) return refused;
      if (!this.roomAtCourt(playerId)) return fail('no-governor', 'You can have one governor for every three systems you hold, and five at most.');
      // Whoever was on offer when the player looked still is, if that was not long ago.
      const turn = courtTurn(now, this.pace);
      const who = [turn, turn - 1].flatMap((n): Candidate[] => [...candidatesAt(this.seed, playerId, at, n), tyrantAt(this.seed, playerId, at, n, false), tyrantAt(this.seed, playerId, at, n, true)]).find((candidate) => candidate.name === name);
      if (!who) return fail('no-governor', 'They are not on offer any more. Someone else is.');
      const barred = this.noPost(playerId, at, who.strength);
      if (barred) return barred;
      if (!this.pay(this.accounts.get(playerId)!, APPOINT_COST, now)) return fail('too-poor', `Appointing a governor costs ${APPOINT_COST} credits.`);
      const governor: Governor = { id: newId('g'), ...who, owner: playerId, at, loyalty: START_LOYALTY, captor: null, dilemma: null, leavesAt: null, startsAt: now };
      this.governors.set(governor.id, governor);
      this.changedGovernor(governor);
      if (isCruel(governor.strength)) this.wordSpreads(playerId, at, governor.name, now);
      return { ok: true };
    })();
    this.finish(now);
    return outcome;
  }

  /** Sends a governor to run another system. */
  post(playerId: string, id: string, at: string): Outcome {
    const now = this.now();
    this.advance(now);
    const outcome = ((): Outcome => {
      const governor = this.servant(playerId, id);
      if (!governor) return fail('no-governor', 'You have no such governor to send.');
      if (governor.at === at) return { ok: true };
      const refused = this.noPost(playerId, at, governor.strength);
      if (refused) return refused;
      if (governor.dilemma) return fail('no-governor', `${governor.name} is waiting for an answer first.`);
      if (governor.leavesAt !== null) return fail('no-governor', `${governor.name} has made up their mind to leave. Win back some loyalty first.`);
      const from = governor.at !== null && governor.startsAt <= now ? governor.at : null;
      governor.at = at;
      governor.startsAt = now + paced(POSTING_MS, this.pace);
      governor.pressed = undefined;
      this.changedGovernor(governor);
      if (from !== null) this.lifted(from, governor.strength, now);
      if (isCruel(governor.strength)) this.wordSpreads(playerId, at, governor.name, now);
      return { ok: true };
    })();
    this.finish(now);
    return outcome;
  }

  /** Answers a governor's dilemma with one of its two ways out. */
  answer(playerId: string, id: string, which: 0 | 1): Outcome {
    const now = this.now();
    this.advance(now);
    const outcome = ((): Outcome => {
      const governor = this.servant(playerId, id);
      if (!governor?.dilemma || governor.at === null) return fail('no-governor', 'Nobody is waiting for that answer any more.');
      const choice: Choice = DILEMMAS[governor.dilemma.kind].choices[which];
      if (choice.upshot === 'battery') {
        if (this.contested(playerId, governor.at, now)) return fail('contested', 'Enemy ships are docked there. Nothing can be put up until they are gone.');
        if (this.gunsAt(governor.at).length >= MAX_DEFENCE) return fail('no-governor', `${this.placeName(governor.at)} has as many batteries as it can take.`);
      }
      const account = this.accounts.get(playerId)!;
      const missing = this.spend(account, { credits: 0, ...choice.costs }, now);
      if (missing.length > 0) return fail('too-poor', `You still need ${inWords(missing)}.`);
      const { credits, ...stock } = choice.brings ?? {};
      if (credits) this.earn(playerId, credits, now);
      if (Object.keys(stock).length > 0) this.gatherStock(playerId, stock, now);
      const came = this.comesOf(choice, governor.at, playerId, now);
      governor.dilemma = null;
      this.dilemmaDue.set(playerId, now + this.dilemmaGap());
      const mood = moodAfter(choice, governor.creed);
      this.tell(playerId, `${came}${came ? ' ' : ''}${governor.name} ${mood === LOYALTY.pleased ? 'is pleased' : mood === LOYALTY.displeased ? 'would have chosen otherwise' : 'is glad to have an answer'}.`);
      this.sway(governor, mood, now);
      return { ok: true };
    })();
    this.finish(now);
    return outcome;
  }

  /** A Cutter joins a player's fleet at a system, for nothing. */
  private crew(owner: string, at: string, t: number): void {
    const ship: Ship = { id: newShipId(t), owner, at, journey: null, claim: null, order: { kind: 'guard' }, fit: 'cutter' };
    this.ships.set(ship.id, ship);
    this.changed(ship);
  }

  /** Plays out what a choice does besides paying or costing, and says how it went. */
  private comesOf({ upshot }: Choice, at: string, playerId: string, t: number): string {
    const idle = (of: (work: Work) => boolean): string => {
      const [work] = this.worksAt(at).filter((other) => inAction(other) && of(other)).sort((a, b) => b.level - a.level);
      if (!work) return '';
      this.changeWorks(at, { works: this.worksAt(at).map((other) => (other === work ? { ...work, hurt: true, mendsAt: t + this.mendMs(at) } : other)) }, t);
      this.reprice(playerId, t);
      return `${upperFirst(this.workName(at, work))} stands idle for a while.`;
    };
    switch (upshot) {
      case 'stoppage':
        return idle((work) => WORK_YIELDS[work.kind] !== null);
      case 'quarantine':
        return idle((work) => work.kind === 'city');
      case 'cutter': {
        if (this.fleetWorth(playerId) >= this.fleetLimitOf(playerId)) return 'Your fleet has no room for their ship, so they sell it and settle down.';
        this.crew(playerId, at, t);
        return `A Cutter joins your fleet at ${this.placeName(at)}.`;
      }
      case 'battery': {
        const batteries = this.gunsAt(at).map((gun) => gun.hull);
        if (batteries.length >= MAX_DEFENCE) return '';
        this.setDefence(at, [...batteries, BATTERY.hull]);
        return `Another battery stands at ${this.placeName(at)}.`;
      }
      case 'readings':
        for (const signal of this.signals.values()) this.learn(signal, playerId);
        return this.signals.size === 0 ? 'There are no signals just now, so it was not worth much.' : 'You know what every signal on the map is.';
      case 'wager':
        if (this.random() < 0.5) return 'The hold was full of scrap.';
        this.gatherStock(playerId, WAGER_WON, t);
        return `The hold was full: ${stockWords({ ...noStock(), ...WAGER_WON })}.`;
      default:
        return '';
    }
  }

  /** Rewards, dismisses or ransoms a governor, or decides about a captive. */
  govern(playerId: string, id: string, act: GovernorAct): Outcome {
    const now = this.now();
    this.advance(now);
    const outcome = ((): Outcome => {
      const account = this.accounts.get(playerId);
      const governor = this.governors.get(id);
      if (!account) return fail('not-joined', 'Join before that.');
      const mine = governor?.owner === playerId;
      if (!governor || !(act === 'release' || act === 'turn' ? governor.captor === playerId : mine)) return fail('no-governor', 'They are not yours to decide about.');
      const { name, captor } = governor;
      switch (act) {
        case 'reward':
          if (captor !== null) return fail('no-governor', `${name} is held captive.`);
          if (governor.loyalty >= MAX_LOYALTY) return fail('no-governor', `${name} could not be more loyal.`);
          if (!this.pay(account, REWARD_COST, now)) return fail('too-poor', `A reward costs ${REWARD_COST} credits.`);
          this.sway(governor, REWARD_LOYALTY, now);
          return { ok: true };
        case 'dismiss':
          if (governor.leavesAt !== null) return fail('no-governor', `It is too late for that: ${name} has made up their mind. Win back some loyalty first.`);
          if (captor !== null) this.tell(captor, `${this.nameOf(playerId)} has given up on ${name}, who goes free.`);
          this.resign(governor);
          if (governor.at !== null && governor.startsAt <= now) this.lifted(governor.at, governor.strength, now);
          return { ok: true };
        case 'ransom':
          if (captor === null) return fail('no-governor', `${name} is with you.`);
          if (!this.pay(account, RANSOM, now)) return fail('too-poor', `The ransom is ${RANSOM} credits.`);
          this.earn(captor, RANSOM, now);
          this.tell(captor, `${account.name} has paid ${RANSOM} credits for ${name}.`);
          this.homeAgain(governor, 'The ransom has been paid.');
          return { ok: true };
        case 'release':
          this.homeAgain(governor, `${account.name} asked nothing for them.`);
          return { ok: true };
        case 'turn': {
          if (governor.loyalty >= WAVERING) return fail('no-governor', `${name} is still loyal to ${this.nameOf(governor.owner)}.`);
          if (!this.roomAtCourt(playerId)) return fail('no-governor', 'You can have one governor for every three systems you hold, and five at most.');
          this.tell(governor.owner, `${name} serves ${account.name} now.`);
          Object.assign(governor, { owner: playerId, captor: null, loyalty: START_LOYALTY });
          this.changedGovernor(governor);
          return { ok: true };
        }
      }
    })();
    this.finish(now);
    return outcome;
  }

  private worksAt(system: string): Work[] {
    return this.works.get(system)?.works ?? [];
  }

  /** The most ships a player can have. */
  private fleetLimitOf(playerId: string): number {
    if (this.pirates.has(playerId)) return PIRATE_FLEET;
    let levels = 0;
    for (const [system, { works }] of this.works) if (this.holdings.get(system) === playerId) levels += cityLevels(works);
    return (this.natives ? fleetLimit(levels) : MAX_FLEET) + (this.wields(playerId, 'anvil') ? ANVIL_SHIPS : 0);
  }

  /** Depots have been destroyed in a system's field: what they belonged to is out of action, and whoever did it carries off what was there. */
  private depotsFell(system: string, lost: FieldEvents['lostDepots'], t: number): void {
    const holder = this.holdings.get(system);
    if (holder === undefined) return this.fortFell(system, lost, t);
    for (const { id, by } of lost) {
      if (isGreat(id)) {
        this.greatFell(system, id, by, t);
        continue;
      }
      const at = readDepot(id)!;
      const work = this.worksAt(system).find((other) => other.body === at.body && other.kind === at.kind);
      if (!work) continue;
      const raided = by === null && !this.live.has(system) ? this.sackAt(system) : null;
      if (raided?.troubles.raid!.target === id) {
        // With the city in the hands of those who came to help it the whole system is, as soon as this is over.
        if (raided.troubles.raid!.rebels) Object.assign(raided.troubles.raid!, { won: true, until: t });
        else this.sacked(raided, new Map(), t);
        continue;
      }
      this.changeWorks(system, { works: this.worksAt(system).map((other) => (other === work ? { ...work, hurt: true, mendsAt: t + this.mendMs(system) } : other)) }, t);
      if (by === null && this.live.has(system)) {
        this.shattered.add(system);
        this.saveTide();
      }
      this.sway(this.governorAt(system), LOYALTY.damaged, t);
      const what = isStation(work.kind) ? this.workName(system, work) : `the ${WORK_INFO[work.kind].depot} of ${this.workName(system, work)}`;
      const rest = isFortress(id) ? ` ${this.standsText(system).replace(/^None is left/, 'Nothing else guards it')}` : '';
      this.tell(holder, `${this.culprit(system, [by])} destroyed ${what}. It is out of action until it mends.${rest}`, { system, tone: 'bad', log: true });
      if (by === null) continue;
      if (isStation(work.kind)) {
        this.earn(by, RAID_STATION, t);
        this.tell(by, `You destroyed ${what}, and carried off ${RAID_STATION} credits.${rest}`);
        continue;
      }
      const resource = WORK_YIELDS[work.kind];
      if (resource) this.gatherStock(by, { [resource]: RAID_STOCK * work.level }, t);
      else this.earn(by, RAID_CREDITS * work.level, t);
      this.tell(by, `You destroyed ${what}, and carried off ${resource ? `${RAID_STOCK * work.level} ${resource}` : `${RAID_CREDITS * work.level} credits`}.`);
    }
    this.reprice(holder, t);
  }

  /** "the mine on Tarsus II". */
  private workName(system: string, { body, kind }: Pick<Work, 'body' | 'kind'>): string {
    const world = systemDetail(this.seed, this.systems.get(system)!).bodies[body];
    if (body === ORBIT) return `the ${WORK_INFO[kind].name.toLowerCase()} at ${this.placeName(system)}`;
    return `the ${WORK_INFO[kind].name.toLowerCase()} ${world ? `on ${world.name}` : `in the asteroid belt at ${this.placeName(system)}`}`;
  }

  /**
   * Whether a player's ships at a system are held off by its batteries, its
   * fortress or the wardens of its cities: they
   * wait at its edge, and until those are gone they neither besiege it,
   * stop its supply nor hold up anything there. Without natives nobody can
   * wait: arriving ships fight at once.
   */
  private heldOff(playerId: string, system: string, t = this.clock): boolean {
    const holder = this.holdings.get(system);
    return this.natives && holder !== undefined && ((this.defences.has(system) && !this.dark.has(system)) || (this.works.get(system)?.guards ?? 0) > 0 || this.stationAt(system, 'fortress')) && this.hostile(playerId, holder, system, t);
  }

  /** What came of ships being in the outskirts: things found, stripped, read and destroyed. */
  private explore(system: string, events: FieldEvents, t: number): void {
    const place = this.placeName(system);
    const { sites } = this.planOf(system);
    for (const { site, by } of events.sighted) {
      if (!this.chart(by, system, [site])) continue;
      this.count(by, 'find');
      const { name, use } = SITE_INFO[sites[site]!.kind];
      const gone = this.outskirts.get(system)?.gone.includes(site);
      this.tell(by, `Found in the outskirts of ${place}: ${name.toLowerCase()}. ${gone ? 'Someone has been here first.' : use}`, { system, log: true });
    }
    for (const player of events.read) {
      const more = this.chart(player, system, sites.map((site) => site.id));
      if (more) this.discover(player, 'beacon', t);
      this.tell(player, more ? `The beacon still answers. Everything in the outskirts of ${place} is on your radar.` : 'The beacon has nothing to tell you that you had not found.');
    }
    for (const { site, by, tended } of events.stripped) {
      if (site === WRECK_SITE) {
        this.recover(system, by, tended, t);
        continue;
      }
      if (site === SURVIVOR_SITE) {
        this.fetch(system, by, t);
        continue;
      }
      const worth = sites[site]!.worth * (tended ? TENDER_SALVAGE : 1);
      this.changeOutskirts(system, { gone: site });
      this.discover(by, 'derelict', t);
      this.earn(by, worth, t);
      this.tell(by, `Derelict stripped: ${worth} credits${tended ? ', twice as much with a tender there' : ''}.`);
      if (this.natives && hasLog(this.seed, system, site)) this.findLog(by, system, site, system, place);
    }
    this.raidersFell(system, events.lostRaiders, t);
    if (events.lostDen) this.denFell(system, events.lostDen, t);
    else if (events.stirred !== null || events.sortied > 0) {
      const lair = this.lairs.get(system);
      if (events.stirred !== null && lair) this.tell(lair, `${this.nameOf(events.stirred)} is attacking your den at ${place}.`, { system, tone: 'bad', log: true });
      const field = this.fields.get(system)!;
      this.changeOutskirts(system, { crew: field.crew, out: field.sorties, downedAt: t });
      if (events.stirred !== null) this.tell(events.stirred, `The den at ${place} is awake. Raiders are manning their ships, and will come out a few at a time until it is empty or destroyed.`);
    }
  }

  /** There is a log aboard a derelict a player has stripped: somebody's last words, and something true that they knew. */
  private findLog(by: string, at: string, site: number, near: string, place: string): void {
    const account = this.accounts.get(by);
    if (!account || account.bot) return;
    const { subject, system, where } = this.knownNear(by, near, createRng((hashString(`knew|${at}|${site}`) ^ this.seed) >>> 0));
    const who = logWriter(this.seed, at, site);
    const text = logText(this.seed, at, site, subject, where, this.logOf(by).entries.map((entry) => entry.text));
    this.afterwards(() => this.onVoice(by, { from: `A log aboard ${place === 'the dead fleet' ? 'the dead fleet' : `a derelict at ${place}`}`, who, text, system }));
    this.keepNews(by, `${who}, in a log at ${place}: “${text}”`, { system, log: true });
  }

  /** Something worth knowing about a place near a system, that this player does not know yet. All of it is so at this moment. */
  private knownNear(player: string, near: string, rng: Rng): { subject: LogSubject; system: string; where: string } {
    const facts: { subject: LogSubject; system: string; where: string; site?: number }[] = [];
    const around = this.nearestTo(near, LOG_TELLS_OF);
    for (const system of around) {
      const place = this.systems.get(system)!;
      const { bodies } = systemDetail(this.seed, place);
      const name = this.placeName(system);
      const seen = new Set([...this.surveys].flatMap(([key, found]) => (key.endsWith(`|${system}`) ? [...found] : [])));
      bodies.forEach((body, index) => {
        const find = findOn(this.seed, place, index);
        if (find && !seen.has(index)) facts.push({ subject: find, system, where: body.name.includes(name) ? body.name : `${body.name}, at ${name}` });
      });
      const gone = this.outskirts.get(system)?.gone ?? [];
      const charted = this.charts.get(`${player}|${system}`) ?? [];
      for (const { id, kind } of this.planOf(system).sites) if ((kind === 'den' || kind === 'drydock') && !gone.includes(id) && !charted.includes(id)) facts.push({ subject: kind, system, where: name, site: id });
      for (const relic of this.relics.values()) if (relic.at === system && relic.carrier === null && this.loreAt(player, relic.id).parts.length === 0) facts.push({ subject: 'relic', system, where: name });
      if (!this.tideOff && hides(this.seed, system) && this.withinReach(new Set())(system)) facts.push({ subject: 'lamps', system, where: name });
    }
    // One kind of thing is as likely as another, however many there are of each.
    const kinds = [...new Set(facts.map(({ subject }) => subject))];
    if (kinds.length === 0) {
      const system = around.find((other) => other !== near) ?? near;
      return { subject: 'home', system, where: this.placeName(system) };
    }
    const kind = rng.pick(kinds);
    const fact = rng.pick(facts.filter(({ subject }) => subject === kind));
    // What is out in the dark is marked for them, so that they can go straight there.
    if (fact.site !== undefined) this.chart(player, fact.system, [fact.site]);
    return fact;
  }

  /** A player has recovered what the Tide carried off from a system. */
  private recover(system: string, by: string, tended: boolean, t: number): void {
    const wild = this.wild.get(system);
    if (!wild || wild.worth === 0) return;
    const credits = wild.worth * (tended ? TENDER_SALVAGE : 1);
    this.discover(by, 'wreck', t);
    this.earn(by, credits, t);
    this.tell(by, `Tidewreck recovered at ${this.placeName(system)}: ${credits} credits${tended ? ', twice as much with a tender there' : ''}.`, { system, tone: 'good', log: true });
    this.changeWild({ ...wild, worth: 0 });
  }

  /** Records a change to a wild system. Once it has been taken and there is nothing left to recover, there is nothing wild about it. */
  /** A player has everyone aboard who got away when the Tide took a system. They make their home in a city of theirs, and the one they left is the smaller for it. */
  private fetch(system: string, by: string, t: number): void {
    const wild = this.wild.get(system);
    if (!wild?.survivors) return;
    this.changeWild({ ...wild, survivors: undefined });
    const cities = this.worksAt(system).filter((work) => work.kind === 'city' && work.level > 0).sort((a, b) => b.level - a.level);
    const [left] = cities;
    if (left) this.changeWorks(system, { works: this.worksAt(system).flatMap((work) => (work !== left ? [work] : work.level > 1 ? [{ ...work, level: work.level - 1 }] : [])) }, t);
    this.count(by, 'saved');
    const place = this.placeName(system);
    this.record('discovery', `${this.nameOf(by)} brought the people who got away from ${place} to safety.`, system, by);
    const home = this.settleWith(by, t);
    if (home) return this.tell(by, `Everyone who got away from ${place} is safe, and makes a new home with you. ${home}`, { system, tone: 'good', log: true });
    this.earn(by, REFUGE_CREDITS, t);
    this.tell(by, `Everyone who got away from ${place} is safe. None of your cities has room for them, so they thank you with ${REFUGE_CREDITS} credits and go their own way.`, { system, tone: 'good', log: true });
  }

  /** Has people make their home in whichever of a player's cities has most room for them, the capital's first, which grows by a level. Says which, or null if none has. */
  private settleWith(by: string, t: number): string | null {
    const { capital } = this.accounts.get(by)!;
    const [home] = [...this.holdings]
      .filter(([system, holder]) => holder === by && !this.dark.has(system))
      .flatMap(([system]) => this.worksAt(system).filter((work) => work.kind === 'city' && inAction(work) && work.doneAt === null && work.level < MAX_LEVEL).map((work) => ({ system, work })))
      .sort((a, b) => Number(b.system === capital) - Number(a.system === capital) || a.work.level - b.work.level);
    if (!home) return null;
    this.changeWorks(home.system, { works: this.worksAt(home.system).map((work) => (work === home.work ? { ...work, level: work.level + 1 } : work)) }, t);
    this.reprice(by, t);
    return `${upperFirst(this.workName(home.system, home.work))} has reached level ${home.work.level + 1}.`;
  }

  private changeWild({ survivors, ...rest }: Wild): void {
    const wild: Wild = { ...rest, ...(survivors && { survivors }) };
    const { system } = wild;
    if (wild.taken && wild.worth === 0) {
      this.wild.delete(system);
      this.store.deleteWild(system);
    } else {
      this.wild.set(system, wild);
      this.store.saveWild(wild);
    }
    this.touched.wild.add(system);
  }

  private planOf(system: string): Outskirts {
    let plan = this.plans.get(system);
    if (!plan) this.plans.set(system, (plan = outskirtsOf(this.seed, system)));
    return plan;
  }

  /** Adds structures to a player's chart of a system. Returns whether any were new to them. */
  private chart(player: string, system: string, sites: readonly number[]): boolean {
    const key = `${player}|${system}`;
    const before = this.charts.get(key) ?? [];
    const found = [...new Set([...before, ...sites])].sort((x, y) => x - y);
    if (found.length === before.length) return false;
    this.charts.set(key, found);
    this.store.saveChart({ player, system, found });
    return true;
  }

  /** Records a change to a system's outskirts: a structure gone, or which raiders are down. */
  private changeOutskirts(system: string, change: { gone?: number; rescuer?: string | null; downed?: number[]; downedAt?: number; crew?: number | null; out?: number[]; loot?: Stock | null }): void {
    const before = this.outskirts.get(system) ?? { system, gone: [], downed: [], downedAt: 0, crew: null, out: [], loot: null, rescuer: null };
    const after: SavedOutskirts = {
      system,
      gone: change.gone === undefined ? before.gone : [...before.gone, change.gone],
      downed: change.downed ?? before.downed,
      downedAt: change.downedAt ?? before.downedAt,
      crew: change.crew === undefined ? before.crew : change.crew,
      out: change.out ?? before.out,
      loot: change.loot === undefined ? before.loot : change.loot,
      rescuer: change.rescuer === undefined ? before.rescuer : change.rescuer,
    };
    this.outskirts.set(system, after);
    this.store.saveOutskirts(after);
    this.touched.raiders.add(system);
  }

  /** Gives a player credits. What batteries earn for somebody who is away fills their store only as far as an absence does. */
  private earn(playerId: string, credits: number, t: number): void {
    const account = this.accounts.get(playerId);
    if (!account) return;
    this.settleCredits(account, t);
    account.credits = Math.max(account.credits, Math.min(CREDIT_CAP * (this.isHere(playerId) ? 1 : AWAY_FILL), account.credits + credits));
    this.store.saveAccount(account);
    this.touched.players.add(playerId);
  }

  // --- Dealing with raiders without a fight: see deals.ts in the shared rules ---

  /** What a player has agreed with raiders, for that player alone. */
  dealsOf(playerId: string): Deal[] {
    return [...this.deals.values()].filter(({ player }) => player === playerId).map(({ player: _, ...deal }) => ({ ...deal }));
  }

  /** Whether the raiders of a den are paid to leave a player alone. */
  private paidOff(playerId: string, system: string): boolean {
    return (this.deals.get(`${playerId}|${system}`)?.until ?? 0) > this.clock;
  }

  /** Whether those at a system and a player's ships leave each other be. They do not while any are there for something of that player's, or of a friend's. */
  private leftAlone(playerId: string, system: string): boolean {
    if (!this.paidOff(playerId, system)) return false;
    const victims = [this.raidAt(system)?.owner, this.sackAt(system)?.id];
    return victims.every((id) => id === undefined || this.hostile(id, playerId, system, this.clock));
  }

  private changeDeal(deal: SavedDeal): void {
    this.deals.set(`${deal.player}|${deal.system}`, deal);
    this.store.saveDeal(deal);
    this.afterwards(() => this.onDeals(deal.player, this.dealsOf(deal.player)));
  }

  /** Ends whatever anyone had agreed with the raiders of a den, which is gone or has a new master. */
  private endDeals(system: string): void {
    const gone = [...this.deals.values()].filter((deal) => deal.system === system);
    if (gone.length === 0) return;
    this.store.deleteDeals(system);
    for (const { player } of gone) {
      this.deals.delete(`${player}|${system}`);
      this.afterwards(() => this.onDeals(player, this.dealsOf(player)));
    }
  }

  /** Ends what has been agreed with raiders once its time is up, or somebody has gone for them all the same. */
  private keepDeals(t: number): void {
    for (const deal of [...this.deals.values()]) {
      const { player, system, until } = deal;
      if (this.denAt(system) === null || this.lairs.has(system)) this.endDeals(system);
      else if (until === 0) continue;
      else if (this.fields.get(system)?.quarrelled(player)) this.breakDeal(deal, `The raiders at ${this.placeName(system)} have your money, and your ships went for them all the same. You have no deal any more.`);
      else if (this.raidersHold(system)) this.breakDeal(deal, `The raiders want ${this.placeName(system)} for themselves. You have no deal any more.`);
      else if (until <= t) this.breakDeal(deal, `The raiders at ${this.placeName(system)} want paying again.`);
    }
  }

  private breakDeal({ sent: _, ...deal }: SavedDeal, news: string): void {
    this.changeDeal({ ...deal, until: 0 });
    this.tell(deal.player, news, { system: deal.system, tone: 'bad', log: true });
  }

  /** Why a player can have no dealings with the raiders of a system, or null if they can. */
  private cannotDeal(playerId: string, at: string): Outcome | null {
    if (!this.accounts.has(playerId)) return fail('not-joined', 'Join before dealing with anyone.');
    if (!this.tierOf.has(at)) return fail('unknown-system', 'That system is not on the map.');
    if (this.denAt(at) === null || this.lairs.has(at)) return fail('no-enemy', 'No raiders have a den there.');
    if (this.pirates.has(playerId)) return fail('piracy', 'They let you be as it is.');
    if (!this.dockedAt(at).some((ship) => ship.owner === playerId)) return fail('no-ships', 'Send a ship there first.');
    if (this.raidersHold(at)) return fail('not-welcome', 'They want the system for themselves, and nothing else.');
    return null;
  }

  /** Pays the raiders of a den to leave a player alone for a while. Any of them on their way to something of that player's turn back. */
  payOff(playerId: string, at: string): Outcome {
    const now = this.now();
    this.advance(now);
    const outcome = ((): Outcome => {
      const refused = this.cannotDeal(playerId, at);
      if (refused) return refused;
      if (this.paidOff(playerId, at)) return fail('not-welcome', 'They have been paid, and leave you alone.');
      if (this.fields.get(at)?.quarrelled(playerId)) return fail('not-welcome', 'Your ships have just gone for them. Leave first, and come back.');
      const account = this.accounts.get(playerId)!;
      const { times } = this.deals.get(`${playerId}|${at}`) ?? { times: 0 };
      const price = quietPrice(this.heldBy(playerId), times);
      if (!this.pay(account, price, now)) return fail('too-poor', `They ask ${price} credits.`);
      const called = this.hush(account, at, times + 1, now);
      const { raid } = account.troubles;
      this.characters.heard('bargain', playerId, now, at);
      this.tell(playerId, `The raiders at ${this.placeName(at)} have taken your ${price} credits, and leave you alone for now.${called ? ' Those on their way to you have turned back.' : raid?.from === at ? ` Those at ${this.placeName(raid.system)} will not leave with nothing.` : ''}`, { system: at, tone: 'good', log: true });
      return { ok: true };
    })();
    this.finish(now);
    return outcome;
  }

  /** Raiders have been paid to leave a player alone. Says whether any on their way to them have turned back. */
  private hush(account: Account, at: string, times: number, t: number): boolean {
    const { raid } = account.troubles;
    const called = raid?.from === at && !raid.rebels && !raid.here;
    if (called) this.endRaid(account);
    this.changeDeal({ player: account.id, system: at, until: t + paced(QUIET_MS, this.pace), times });
    this.feed(at);
    return called;
  }

  /** Sends the raiders of a den, who have been paid to leave a player alone, to break into something of somebody else's that they can get to. */
  hire(playerId: string, at: string, on: string): Outcome {
    const now = this.now();
    this.advance(now);
    const outcome = ((): Outcome => {
      const refused = this.cannotDeal(playerId, at);
      if (refused) return refused;
      const deal = this.deals.get(`${playerId}|${at}`);
      if (!deal || !this.paidOff(playerId, at)) return fail('not-welcome', 'They want paying first to leave you alone.');
      if (deal.sent) return fail('not-welcome', 'They have gone out for you once already.');
      const account = this.accounts.get(playerId)!;
      const rival = this.accounts.get(on);
      if (!rival || on === playerId) return fail('no-enemy', 'They do not know who that is.');
      const { name } = rival;
      if (account.allies.includes(on)) return fail('not-welcome', `${name} is your ally.`);
      if (this.pirates.has(on)) return fail('not-welcome', `${name} is one of their own.`);
      const held = [...this.holdings].filter(([, holder]) => holder === on).map(([system]) => system);
      if (held.length < SENT_FROM || this.paceFor(on, now) !== this.pace) return fail('not-welcome', `${name} has too little to be worth it.`);
      // Nobody has this done to them who could not do anything about it.
      if (!this.connections.has(on) && !rival.bot) return fail('not-welcome', `${name} is away. They want somebody there who can pay.`);
      if (rival.troubles.raid) return fail('not-welcome', `There are raiders on their way to ${name} as it is.`);
      const near = held.filter((system) => this.densBy(system).includes(at));
      const easy = near.flatMap((system) => this.easyFor(rival, system, [at], held.length, now));
      if (easy.length === 0) return fail('not-welcome', near.length === 0 ? `Nothing of ${name}'s is within their reach.` : `Nothing of ${name}'s within their reach is worth it, or it is too well guarded.`);
      if (!this.pay(account, SEND_PRICE, now)) return fail('too-poor', `They ask ${SEND_PRICE} credits.`);
      const { system, target, strength } = easy[Math.floor(this.random() * easy.length)]!;
      // It is instead of the next raid on them, not on top of it.
      rival.troubles.sackDue = Math.max(rival.troubles.sackDue, now + paced(sackGap(held.length, true, this.random) * this.gap, this.pace));
      this.changeDeal({ ...deal, sent: true });
      this.sendRaid(rival, { system, target, from: at, strength }, held.length, now, playerId);
      this.tell(playerId, `The raiders are on their way to ${name}'s ${this.placeName(system)}. If they are beaten, one of them will talk.`, { system, log: true });
      return { ok: true };
    })();
    this.finish(now);
    return outcome;
  }

  /** Raiders who were sent at somebody have been beaten, and one of them says by whom. */
  private talked(victim: Account, system: string, by: string): void {
    if (!this.accounts.has(by)) return;
    const place = this.placeName(system);
    this.tell(victim.id, `One of the raiders beaten at ${place} talked: ${this.nameOf(by)} had paid them to come.`, { system, tone: 'bad', log: true });
    this.tell(by, `The raiders you sent to ${place} were beaten, and one of them talked. ${victim.name} knows who paid them.`, { system, tone: 'bad', log: true });
    this.characters.did('paid', by, victim.id, this.clock, system);
    this.characters.heard('hired', by, this.clock, null, victim.id);
    this.record('betrayal', `Raiders beaten at ${place} talked: ${this.nameOf(by)} had paid them to go for ${victim.name}.`, system, by);
  }

  /**
   * The raiders of a den go for want of anything to live on, one by one, while
   * a pilot's ships lie in the haven of a free system whose people do not mind
   * them, as many as there are raiders. The last give up the den.
   */
  private goHungry(t: number): void {
    if (!this.natives) return;
    const watching = new Map<string, Map<string, number>>();
    for (const ship of this.ships.values()) {
      if (ship.journey || this.holdings.has(ship.at) || this.pirates.has(ship.owner) || this.denAt(ship.at) === null || this.lairs.has(ship.at)) continue;
      if (!this.peopleAt(ship.at) || this.stance(ship.owner, ship.at) === 'enemy' || this.roaming(ship)) continue;
      const here = watching.get(ship.at) ?? new Map<string, number>();
      watching.set(ship.at, here.set(ship.owner, (here.get(ship.owner) ?? 0) + 1));
    }
    const fed = (system: string) => this.pleas.has(system) || [...this.deals.values()].some((deal) => deal.system === system && deal.until > t);
    const enough = (system: string, owner: string) => (watching.get(system)?.get(owner) ?? 0) >= starvers(this.raidersAt(system)) && !this.contested(owner, system, t) && !fed(system);
    for (const [system, { owner }] of [...this.hungry]) if (!enough(system, owner)) this.feed(system);
    for (const [system, owners] of watching) {
      const under = this.hungry.get(system);
      if (!under) {
        const owner = [...owners.keys()].find((id) => enough(system, id));
        if (owner === undefined) continue;
        this.hungry.set(system, { owner, at: t + paced(HUNGER_MS, this.pace) });
        this.touched.raiders.add(system);
      } else if (under.at <= t) {
        this.feed(system);
        this.oneLeaves(system, under.owner, t);
      }
    }
  }

  /** Stops counting down to when the next raider goes for want of anything to live on. */
  private feed(system: string): void {
    if (this.hungry.delete(system)) this.touched.raiders.add(system);
  }

  private oneLeaves(system: string, owner: string, t: number): void {
    const place = this.placeName(system);
    const field = this.fields.get(system);
    const n = this.packAt(system).at(-1);
    if (n !== undefined) {
      const { downed = [], out = [] } = this.outskirts.get(system) ?? {};
      this.changeOutskirts(system, { ...(out.includes(n) ? { out: out.filter((other) => other !== n) } : { downed: [...downed, n] }), downedAt: t });
      field?.desert(n);
      const left = this.raidersAt(system);
      return this.tell(owner, `A raider has left ${place}, with nothing there to live on. ${left === 0 ? 'Only the den is left.' : left === 1 ? 'One is left.' : `${left} are left.`}`, { system });
    }
    this.changeOutskirts(system, { loot: null, rescuer: owner, gone: this.denAt(system)!, crew: null, out: [], downedAt: t });
    field?.desert(null);
    this.endDeals(system);
    this.tell(owner, `The raiders at ${place} have gone for good, and burned their den behind them.${this.addTrust(owner, system, HUNGER_TRUST, t, true)}${this.reassure(owner, system, t)}`, { system, tone: 'good', log: true });
  }

  // --- Pirates: see pirates.ts in the shared rules ---

  /** Takes over a raider den: one offered to a player who has lost everything, who turns pirate, or one whose raiders a pirate without a den has beaten. */
  takeDen(playerId: string, at: string): Outcome {
    const now = this.now();
    this.advance(now);
    const outcome = ((): Outcome => {
      const account = this.accounts.get(playerId);
      if (!account) return fail('not-joined', 'Join before giving orders.');
      if (!this.tierOf.has(at)) return fail('unknown-system', 'That system is not on the map.');
      if (account.pirate) {
        if (account.pirate.den !== null) return fail('piracy', `You have a den already, at ${this.placeName(account.pirate.den)}.`);
        if (!this.canBeLair(at)) return fail('piracy', 'There is no raider den there to take over.');
        if (!this.dockedAt(at).some((ship) => ship.owner === playerId)) return fail('no-ships', 'Send a ship there first.');
        if (this.contested(playerId, at, now)) return fail('contested', 'Enemy ships are docked there.');
        if (this.raidersAt(at) > 0) return fail('no-presence', `Its raiders answer to nobody they can beat. Destroy ${this.raidersAt(at) === 1 ? 'the one' : `the ${this.raidersAt(at)}`} there first, but not the den.`);
        this.settleIn(account, at, now);
        this.record('pirate', `${account.name} has a den again, somewhere in ${this.partOf(at)}.`, null, playerId);
        return { ok: true };
      }
      const { ruin } = account;
      const held = [...this.holdings].filter(([, holder]) => holder === playerId).map(([system]) => system);
      if (!ruin || held.some((system) => system !== ruin.start)) return fail('piracy', 'Only a pilot who has lost everything can turn pirate.');
      if (!this.densNear(ruin.from).includes(at)) return fail('piracy', 'That den is no longer to be had. Choose another.');
      // The ship they were given to start again with is waiting for them at the den instead. Others have to fly there.
      const fleet = this.fleetOf(playerId);
      const given = fleet.length === 1 && !fleet[0]!.journey && fleet[0]!.at === ruin.start ? fleet[0]! : null;
      for (const system of held) this.free(system, now);
      this.turn(account, ruin.from, now);
      this.settleIn(account, at, now);
      if (given) {
        given.at = at;
        given.order = { kind: 'guard' };
        this.changed(given);
      }
      const away = fleet.filter((ship) => !ship.journey && ship.at !== at);
      for (const from of new Set(away.map((ship) => ship.at))) this.depart(away.filter((ship) => ship.at === from), at, now);
      this.record('pirate', `${account.name} lost everything, and turned pirate.`, null, playerId);
      return { ok: true };
    })();
    this.finish(now);
    return outcome;
  }

  /** Turns down the offer of a den. */
  restart(playerId: string): Outcome {
    const now = this.now();
    this.advance(now);
    const account = this.accounts.get(playerId);
    if (!account) return fail('not-joined', 'Join before giving orders.');
    if (account.ruin) this.setRuin(account, null);
    this.finish(now);
    return { ok: true };
  }

  /** A pirate chooses the system to settle at, or none. Their ships there start to take it; nowhere else do they take anything. */
  settleAt(playerId: string, at: string | null): Outcome {
    const now = this.now();
    this.advance(now);
    const outcome = ((): Outcome => {
      const account = this.accounts.get(playerId);
      if (!account) return fail('not-joined', 'Join before giving orders.');
      if (!account.pirate) return fail('piracy', 'You are no pirate. Your ships take whatever they can.');
      if (at !== null && !this.tierOf.has(at)) return fail('unknown-system', 'That system is not on the map.');
      if (at !== null && at === account.pirate.den) return fail('piracy', 'Your den is there. Settle somewhere else.');
      this.changePirate(account, { settling: at });
      this.claimsStale = true;
      return { ok: true };
    })();
    this.finish(now);
    return outcome;
  }

  /** A pirate has their den's raiders lie in wait for a rival's laden freighter. They stop it at the first system of its owner's they can reach. */
  sendRaiders(playerId: string, freighterId: string): Outcome {
    const now = this.now();
    this.advance(now);
    const outcome = ((): Outcome => {
      const account = this.accounts.get(playerId);
      if (!account) return fail('not-joined', 'Join before giving orders.');
      const { pirate } = account;
      if (!pirate || pirate.den === null) return fail('piracy', 'You have no den to send raiders from.');
      if (now < pirate.readyAt) return fail('busy', 'Your raiders are not ready to go out again.');
      if (this.raidersAt(pirate.den) === 0) return fail('no-ships', 'There are no raiders left at your den. Others will join you before long.');
      const freighter = this.freighters.get(freighterId);
      if (!freighter) return fail('unknown-freighter', 'That freighter is gone.');
      if (freighter.owner === playerId || !this.hostile(playerId, freighter.owner, freighter.at, now)) return fail('bad-order', 'You can only rob the freighters of rivals.');
      if (freighter.raid) return fail('too-late', 'Raiders have it already.');
      if (pirate.prey === freighter.id) return fail('busy', 'Your raiders are lying in wait for it already.');
      if (this.freighters.get(pirate.prey ?? '')?.raid?.by === playerId) return fail('busy', 'Your raiders are robbing another freighter.');
      if (this.runs(freighter.home, 'pathfinder')) return fail('bad-order', 'A pathfinder runs the system it carries from, and knows how to keep clear of raiders. Fly this one yourself.');
      if (!this.passesBy(pirate.den, freighter)) return fail('bad-order', 'It does not stop anywhere your raiders can reach.');
      this.changePirate(account, { prey: freighter.id });
      this.tell(playerId, `Your raiders are lying in wait for ${this.nameOf(freighter.owner)}'s freighter.`);
      return { ok: true };
    })();
    this.finish(now);
    return outcome;
  }

  /** What a player alone is told of pirates: whether they can be one, how they stand if they are, and whose dens they have found. */
  piracyOf(playerId: string): Piracy {
    const { ruin = null, pirate = null } = this.accounts.get(playerId) ?? {};
    const dens = ruin ? this.densNear(ruin.from) : [];
    return {
      offer: ruin && dens.length > 0 ? { dens, start: ruin.start } : null,
      mine: pirate && { den: pirate.den, settling: pirate.settling, prey: pirate.prey, readyAt: pirate.readyAt },
      known: [...this.lairs].filter(([, owner]) => this.accounts.get(owner)!.pirate!.known.includes(playerId)).map(([system, owner]) => ({ system, owner })),
    };
  }

  /**
   * Of the ships, builds and battles in some news, what a player may know of:
   * nothing at a pirate's den, or between it and the next system, unless it is
   * theirs or they have found it. Null stands for everybody else.
   */
  seenBy<T extends { ships?: Ship[]; builds?: Build[]; battles?: Battle[] }>(news: T, playerId: string | null): T & { hidden?: string[] } {
    if (this.lairs.size === 0) return news;
    const lairOf = (owner: string) => {
      const den = this.accounts.get(owner)?.pirate?.den ?? null;
      return den !== null && this.hiddenFrom(playerId, owner, den) ? den : null;
    };
    const seen: T & { hidden?: string[] } = { ...news };
    if (news.ships) {
      const hidden: string[] = [];
      seen.ships = news.ships.flatMap((ship) => {
        const den = lairOf(ship.owner);
        const shown = den === null ? ship : shipSeenFromAfar(ship, den, this.clock);
        if (!shown) hidden.push(ship.id);
        return shown ? [shown] : [];
      });
      if (hidden.length > 0) seen.hidden = hidden;
    }
    if (news.builds) seen.builds = news.builds.filter((build) => lairOf(build.owner) === null);
    if (news.battles) {
      seen.battles = news.battles.filter(({ at, between, attacker, defender }) => {
        if (playerId !== null && (attacker === playerId || defender === playerId)) return true;
        return [at, ...(between ?? [])].every((system) => !this.lairs.has(system) || lairOf(this.lairs.get(system)!) === null);
      });
    }
    return seen;
  }

  /** Everyone who knows where some pirate's den is. */
  insiders(): Set<string> {
    return new Set([...this.lairs.values()].flatMap((owner) => [owner, ...this.accounts.get(owner)!.pirate!.known]));
  }

  /** Whether a player's den is at one of some systems, or on the way between them, without `viewer` knowing of it. */
  private hiddenFrom(viewer: string | null, owner: string, ...systems: string[]): boolean {
    if (!this.pirates.has(owner) || viewer === owner) return false;
    const { den, known } = this.accounts.get(owner)!.pirate!;
    return den !== null && systems.includes(den) && (viewer === null || !known.includes(viewer));
  }

  /** Whether a pirate's ships leave a system be: everywhere but where they mean to settle. */
  private barred(owner: string, system: string): boolean {
    return this.pirates.has(owner) && this.accounts.get(owner)!.pirate!.settling !== system;
  }

  /** Whether a pirate could live at a system: ordinary raiders have a den there, and nobody and nothing else has the system. */
  private canBeLair(system: string): boolean {
    return this.denAt(system) !== null && !this.lairs.has(system) && !this.holdings.has(system) && !this.isWild(system) && !this.strongholds.has(system);
  }

  /** The dens someone who has lost everything can take over: those nearest to what they lost, where nobody has a ship to see it and no relic draws them. */
  private densNear(from: string): string[] {
    const hours = this.hoursTo(from);
    const busy = new Set<string | null>([...[...this.ships.values()].filter((ship) => !ship.journey), ...[...this.relics.values()].filter((relic) => relic.carrier === null)].map(({ at }) => at));
    return [...this.systems.keys()]
      .filter((system) => system !== from && this.canBeLair(system) && !busy.has(system))
      .map((system) => ({ system, far: hours[this.graph.index.get(system)!]! }))
      .sort((a, b) => a.far - b.far)
      .slice(0, DENS_OFFERED)
      .map(({ system }) => system);
  }

  /** Whether raiders from a den get to a system a freighter's owner holds. */
  private inReach(den: string | null, system: string, owner: string): boolean {
    if (den === null || this.holdings.get(system) !== owner || this.live.has(system)) return false;
    return hopsWithin(den, SORTIE_HOPS, (id) => this.graph.edges[this.graph.index.get(id)!]!.map((edge) => this.graph.ids[edge.to]!)).has(system);
  }

  /** Whether raiders from a den could stop a freighter, on this trip or its next. */
  private passesBy(den: string, freighter: Freighter): boolean {
    const { owner, home, journey } = freighter;
    const ahead = isLaden(freighter) ? (journey?.stops.slice((journey.passed ?? 0) + 1).map(({ id }) => id) ?? []) : [];
    return [...ahead, ...(this.wayIn(owner, home) ?? [home])].some((id) => this.inReach(den, id, owner));
  }

  /** Which part of the map a system is in, in words. */
  private partOf(system: string): string {
    const { gx, gy, region } = this.systems.get(system)!;
    const [x, y] = [gx - GRID.cols / 2, gy - GRID.rows / 2];
    const side = Math.abs(x) > Math.abs(y) ? (x > 0 ? 'east' : 'west') : y > 0 ? 'south' : 'north';
    return `the ${side} of ${this.regionName.get(region)!.replace(/^(The )?/, 'the ')}`;
  }

  /** Notes that a player may just have lost the last system they had. */
  private ruined(account: Account, from: string): void {
    if (!this.natives || account.pirate || [...this.holdings.values()].includes(account.id)) return;
    this.setRuin(account, { from: account.ruin?.from ?? from, start: null });
  }

  private setRuin(account: Account, ruin: Account['ruin']): void {
    account.ruin = ruin;
    this.store.saveAccount(account);
    this.piracyStale = true;
  }

  private changePirate(account: Account, change: Partial<SavedPirate>): void {
    Object.assign(account.pirate!, change);
    this.store.saveAccount(account);
    this.touched.players.add(account.id);
    this.piracyStale = true;
  }

  /** Has everyone hear afresh of a pirate's ships, as who can see them has changed. */
  private showAfresh(owner: string): void {
    for (const ship of this.fleetOf(owner)) this.touched.ships.add(ship.id);
    for (const build of this.buildsOf(owner)) this.touched.builds.add(build.id);
  }

  /** Makes a pirate of someone who holds nothing: nobody is their ally any more, and nobody serves them. */
  private turn(account: Account, from: string, t: number): void {
    const { id } = account;
    account.ruin = null;
    account.capital = null;
    for (const rigger of this.riggersOf(account.id)) this.scrap(rigger);
    account.pirate = { from, den: null, settling: null, prey: null, readyAt: t, plunder: 0, bounty: 0, known: [] };
    this.pirates.add(id);
    for (const rift of [...this.rifts.values()]) if (rift.by === id || rift.with === id) this.closeRift(rift);
    for (const other of this.accounts.values()) {
      if (!other.allies.includes(id) && !other.offers.includes(id)) continue;
      if (other.allies.includes(id)) this.tell(other.id, `${account.name} has turned pirate, and is your ally no more.`);
      other.allies = other.allies.filter((ally) => ally !== id);
      other.offers = other.offers.filter((ally) => ally !== id);
      this.store.saveAccount(other);
      this.touched.players.add(other.id);
    }
    account.allies = [];
    account.offers = [];
    for (const governor of [...this.governors.values()]) {
      if (governor.owner === id) this.resign(governor);
      else if (governor.captor === id) this.homeAgain(governor, `${account.name} holds nobody any more.`);
    }
    this.supplyStale = this.claimsStale = this.reliefStale = true;
    this.reprice(id, t);
  }

  /** A pirate moves into a den. What its raiders had stolen is theirs, and there are as many of them as ever. */
  private settleIn(account: Account, at: string, t: number): void {
    const { id } = account;
    this.lairs.set(at, id);
    this.changePirate(account, { den: at, bounty: 0, known: [], settling: account.pirate!.settling === at ? null : account.pirate!.settling });
    const { loot = null } = this.outskirts.get(at) ?? {};
    if (loot) this.gatherStock(id, loot, t);
    this.changeOutskirts(at, { loot: null });
    this.restock(at);
    this.chart(id, at, [this.denAt(at)!]);
    this.claimsStale = true;
    this.tell(id, `The den at ${this.placeName(at)} is yours, and its raiders answer to you.${loot ? ` They had ${stockWords(loot)} put by.` : ''}`);
    for (const owner of new Set(this.dockedAt(at).map((ship) => ship.owner))) this.findLair(owner, at);
    this.showAfresh(id);
  }

  /** A player's ship has docked at a system: if a pirate's den is there, they know of it from now on. */
  private findLair(finder: string, at: string): void {
    const pirate = this.accounts.get(this.lairs.get(at) ?? '');
    if (!pirate || !this.hiddenFrom(finder, pirate.id, at)) return;
    const { bounty, known } = pirate.pirate!;
    this.changePirate(pirate, { known: [...known, finder] });
    this.chart(finder, at, [this.denAt(at)!]);
    this.tell(finder, `You have found ${pirate.name}'s den, at ${this.placeName(at)}. Destroying it pays ${DEN_BOUNTY + bounty} credits, and whatever is stored there.`);
    this.tell(pirate.id, `${this.nameOf(finder)} has found your den.`, { system: at, tone: 'bad', log: true });
    this.showAfresh(pirate.id);
  }

  /** A pirate's den has been destroyed. Whoever did it collects the bounty and what was stored there. */
  private lairFell(account: Account, system: string, by: string | null, t: number): void {
    const { bounty } = account.pirate!;
    const place = this.placeName(system);
    this.settleCredits(account, t);
    const stored = account.stock;
    account.stock = noStock();
    this.lairs.delete(system);
    this.changePirate(account, { den: null, bounty: 0, known: [], prey: null, from: system });
    if (by !== null) {
      this.earn(by, DEN_BOUNTY + bounty, t);
      this.gatherStock(by, stored, t);
      this.tell(by, `${account.name}'s den is destroyed: ${DEN_BOUNTY + bounty} credits${totalOf(stored) >= 1 ? `, and ${stockWords(stored)} that was stored there` : ''}.`);
    }
    this.tell(account.id, `${by === null ? 'Your den' : `${this.nameOf(by)} destroyed your den`} at ${place}${by === null ? ' is destroyed' : ''}, and all that was stored there is gone. Your ships are still yours: beat the raiders of another den, and it can be your home.`, { system, tone: 'bad', log: true });
    this.record('pirate', `${by === null ? 'Someone' : this.nameOf(by)} destroyed ${account.name}'s den at ${place}${bounty > 0 ? `, for a bounty of ${bounty} credits` : ''}.`, system, by);
    this.showAfresh(account.id);
    this.relaunch(t, account.id);
  }

  /** A pirate has taken the system they chose to settle at. Their den is left to ordinary raiders. */
  private comeBack(account: Account, at: string, t: number): void {
    const { den } = account.pirate!;
    this.endPiracy(account, t);
    if (this.natives) this.giveRigger(account.id, at);
    this.store.saveAccount(account);
    this.touched.players.add(account.id);
    this.piracyStale = this.supplyStale = this.claimsStale = true;
    this.showAfresh(account.id);
    this.record('pirate', `${account.name} settled at ${this.placeName(at)}, and is a pirate no more.`, at, account.id);
    this.tell(account.id, `${this.placeName(at)} is your capital, and your pirate days are over.${den === null ? '' : ` Your raiders keep the den at ${this.placeName(den)}, and answer to nobody.`}`);
  }

  /** What becomes of a pirate without a ship. Returns whether they go on as one: with a den they can build, or are found a ship if they cannot pay for one. */
  private carriesOn(account: Account, t: number): boolean {
    if (this.buildsOf(account.id).length > 0) return true;
    const { den, from } = account.pirate!;
    if (den !== null) {
      if (account.credits >= shipPrice(0, null, {})) return true;
      this.changed({ id: newShipId(t), owner: account.id, at: den, journey: null, claim: null, order: { kind: 'guard' }, fit: 'cutter' });
      this.tell(account.id, `You had no ship left, and no credits for one. Your raiders have found you a ${FITS.cutter.name}.`);
      return true;
    }
    this.endPiracy(account, t);
    this.touched.players.add(account.id);
    this.setRuin(account, { from, start: null });
    return false;
  }

  /** Someone is a pirate no more. Raiders still out for them let go of what they have stopped. */
  private endPiracy(account: Account, t: number): void {
    const { den } = account.pirate!;
    if (den !== null) this.lairs.delete(den);
    account.pirate = null;
    this.pirates.delete(account.id);
    for (const freighter of [...this.freighters.values()]) if (freighter.raid?.by === account.id) this.sendOn(freighter, t);
    // Peoples who were their allies are so again, and trade with them.
    this.reprice(account.id, t);
  }

  /** A robbery adds to what a pirate has made, and to the bounty on their den. Returns what to tell whoever was robbed about where they came from. */
  private plundered(account: Account, units: number): string {
    const { plunder, bounty, den } = account.pirate!;
    this.changePirate(account, { plunder: plunder + units, bounty: den === null ? bounty : bountyAfter(bounty, units) });
    return den === null ? '' : ` They came from ${this.partOf(den)}.`;
  }

  /** Calls off raiders whose prey is gone, or no longer comes their way. */
  private tendPirates(): void {
    for (const id of this.pirates) {
      const account = this.accounts.get(id)!;
      if (account.pirate!.prey === null) continue;
      const freighter = this.freighters.get(account.pirate!.prey);
      if (freighter && (freighter.raid || this.passesBy(account.pirate!.den!, freighter))) continue;
      this.changePirate(account, { prey: null });
      this.tell(id, 'Your raiders are back with nothing. The freighter no longer comes their way.');
    }
  }

  /** Has everyone told of pirates' ships as they come into sight or go out of it, near their dens. */
  private watchLairs(): void {
    const before = new Map(this.inSight);
    this.inSight.clear();
    for (const [den, owner] of this.lairs) {
      for (const ship of this.fleetOf(owner)) {
        const seen = shipSeenFromAfar(ship, den, this.clock) !== null;
        this.inSight.set(ship.id, seen);
        if (before.get(ship.id) !== seen) this.touched.ships.add(ship.id);
      }
    }
  }

  /** Tells players who are here what has changed in what they alone know of pirates. */
  private tellOfPirates(): void {
    this.piracyStale = false;
    const insiders = this.insiders();
    for (const id of this.connections.keys()) {
      const account = this.accounts.get(id);
      if (!account || !(account.ruin || account.pirate || insiders.has(id) || this.piracyTold.has(id))) continue;
      const piracy = this.piracyOf(id);
      const text = JSON.stringify(piracy);
      if (this.piracyTold.get(id) === text) continue;
      this.piracyTold.set(id, text);
      this.onPiracy(id, piracy);
    }
  }

  // --- Signals: see signals.ts in the shared rules ---

  /** How long until the next signal appears. */
  private signalGap(): number {
    return paced(SIGNAL_GAP.soonest + this.random() * (SIGNAL_GAP.latest - SIGNAL_GAP.soonest), this.pace);
  }

  /** What each signal a player knows about is. */
  readingsOf(playerId: string): Reading[] {
    return [...this.signals.values()].filter((signal) => signal.known.includes(playerId)).map((signal) => this.readingOf(signal, playerId));
  }

  private readingOf(signal: SavedSignal, playerId: string): Reading {
    const hazard = signal.warned?.includes(playerId) ? this.hazardAt(signal, playerId) : null;
    const talk = this.talkOf(signal, playerId);
    return { id: signal.id, kind: signal.kind, ...(hazard && { hazard }), ...(talk && { talk }) };
  }

  /** What else is at a signal, for the first of whose ships to get there: once some have, that is settled for everyone. */
  private hazardAt(signal: SavedSignal, playerId: string): Hazard | null {
    if (signal.hazard !== undefined) return signal.hazard && !signal.hazard.beaten ? signal.hazard.kind : null;
    if (this.accounts.get(playerId)?.pirate) return null;
    return hazardOf(signal.kind, signal.luck ?? 1, this.reachOf(playerId, signal), this.countOf(playerId));
  }

  /** How many systems a player holds. */
  private countOf(playerId: string): number {
    let count = 0;
    for (const holder of this.holdings.values()) if (holder === playerId) count++;
    return count;
  }

  /** Raiders who came for the ships at a signal show themselves, when it is time. */
  private springTrap(signal: SavedSignal, camp: Field, t: number): boolean {
    const { hazard } = signal;
    if (!hazard || hazard.sprung) return false;
    const heart = signalHeart(this.seedOf(signal), signal.id);
    const close = hazard.kind === 'trap' && camp.shipIds().some((id) => { const at = camp.placeOf(id)!; return Math.hypot(at.x - heart.x, at.y - heart.y) <= TRAP_RADIUS; });
    if (!close && !(hazard.comesAt !== null && t >= hazard.comesAt)) return false;
    hazard.sprung = true;
    // Only a large band has a captain.
    const first = AMBUSH_RAIDERS + Number(hazard.size < CAPTAIN_FROM);
    if (close) camp.spring(hazard.size, first, heart);
    else camp.summon(hazard.size, first);
    for (const player of this.dwellers(camp)) this.tell(player, close ? `It is a trap. ${hazard.size} raiders are closing in on all sides.` : `${hazard.size} raiders have followed you to the signal, and are coming in.`);
    return true;
  }

  /** A signal is picked up, somewhere in reach of someone, if there is room for another. */
  private pickUp(t: number): void {
    this.signalDue = t + this.signalGap();
    const held = [...this.holdings];
    if (held.length === 0 || [...this.signals.values()].filter((signal) => signal.kind !== 'heart').length >= mostSignals(new Set(held.map(([, owner]) => owner)).size)) return;
    // A player first, so that a large empire does not get them all.
    const owners = [...new Set(held.map(([, owner]) => owner))];
    const lucky = owners[Math.floor(this.random() * owners.length)]!;
    const theirs = held.filter(([, owner]) => owner === lucky);
    const [near] = theirs[Math.floor(this.random() * theirs.length)]!;
    const hours = this.hoursTo(near);
    const within = this.graph.ids.map((id, i) => ({ id, i, hours: hours[i]! })).sort((a, b) => a.hours - b.hours).slice(0, 24);
    let best: { gx: number; gy: number; base: string; room: number } | null = null;
    for (let i = 0; i < 24; i++) {
      const { id } = within[Math.floor(this.random() * within.length)]!;
      const spot = this.spotBy(id);
      if (spot && spot.room > (best?.room ?? 0)) best = { ...spot, base: id };
    }
    if (!best) return;
    const kinds = SIGNAL_KINDS.filter((kind) => !this.lately.slice(-SIGNAL_VARIETY).includes(kind));
    const kind = kinds[Math.floor(this.random() * kinds.length)]!;
    this.lately.push(kind);
    this.place({ gx: best.gx, gy: best.gy, base: best.base, kind }, t);
  }

  /** Somewhere in the empty space by a system, with how clear a place it is, or null if another system is nearer to it. */
  private spotBy(system: string): { gx: number; gy: number; room: number } | null {
    const n = this.graph.index.get(system)!;
    const angle = this.random() * Math.PI * 2;
    const out = 0.12 + this.random() * 0.4;
    const [gx, gy] = [this.graph.x[n]! + Math.cos(angle) * out, this.graph.y[n]! + Math.sin(angle) * out];
    const others = this.graph.ids.reduce((least, _, j) => (j === n ? least : Math.min(least, Math.hypot(this.graph.x[j]! - gx, this.graph.y[j]! - gy))), Infinity);
    const apart = [...this.signals.values()].reduce((least, signal) => Math.min(least, Math.hypot(signal.gx - gx, signal.gy - gy)), Infinity);
    return others < out ? null : { gx, gy, room: Math.min(out, others, apart) };
  }

  /** What settles where things lie at a signal. */
  private seedOf({ secret }: SavedSignal): number {
    return (this.seed ^ secret) >>> 0;
  }

  /** Puts a signal on the map. */
  place({ gx, gy, base, kind }: Pick<SavedSignal, 'gx' | 'gy' | 'base' | 'kind'>, t: number, lasts = SIGNAL_MS): SavedSignal {
    const signal: SavedSignal = {
      id: newId('x'), gx, gy, base, startedAt: t, until: t + paced(lasts, this.pace), kind,
      gone: [], downed: [], crew: kind === 'muster' ? MUSTER_CREW : null, out: [], breakers: kind === 'remnant' ? REMNANT.breakers : 0, wreck: kind === 'remnant', known: [], luck: this.random(), secret: Math.floor(this.random() * 2 ** 32),
    };
    this.signals.set(signal.id, signal);
    this.store.saveSignal(signal);
    this.touched.signals.add(signal.id);
    this.listenDue = 0;
    return signal;
  }

  /** Sensor arrays near a signal tell those who have them what it is. */
  private listen(now: number): void {
    this.listenDue = now + 2000;
    this.observe();
    for (const signal of this.signals.values()) {
      for (const player of this.accounts.keys()) {
        if (signal.known.includes(player) || !this.senses(player, signal.base, now)) continue;
        const { name, text } = SIGNAL_INFO[signal.kind];
        (signal.warned ??= []).push(player);
        const hazard = this.hazardAt(signal, player);
        this.learn(signal, player);
        this.tell(player, `Your sensors have made out the signal near ${this.placeName(signal.base)}. ${name}: ${text.charAt(0).toLowerCase()}${text.slice(1)}${hazard ? ` ${HAZARD_TEXT[hazard]}` : ''}`);
      }
    }
  }

  private learn(signal: SavedSignal, player: string): void {
    if (signal.known.includes(player)) return;
    signal.known.push(player);
    this.store.saveSignal(signal);
    this.afterwards(() => this.onReading(player, this.readingOf(signal, player)));
  }

  /** A signal fades. Ships that were there are on their way back. */
  private fade(signal: SavedSignal): void {
    if (signal.kind === 'heart' && !this.story!.season.over) this.decide(signal.until);
    const camp = this.camps.get(signal.id);
    for (const id of camp?.shipIds() ?? []) this.keepHull(id, camp!.hullOf(id)!, signal.until);
    this.camps.delete(signal.id);
    this.signals.delete(signal.id);
    this.store.deleteSignal(signal.id);
    for (const key of [...this.charts.keys()]) if (key.endsWith(`|${signal.id}`)) this.charts.delete(key);
    for (const key of [...this.said.keys()]) if (key.endsWith(`|${signal.id}`)) this.said.delete(key);
    this.touched.signals.delete(signal.id);
    this.touched.faded.push(signal.id);
  }

  /** Sends a player's ships to a signal. When it fades they go back to the system nearest to it by themselves. */
  expedition(playerId: string, shipIds: readonly string[], signalId: string): Outcome {
    const now = this.now();
    this.advance(now);
    const outcome = ((): Outcome => {
      if (!this.accounts.has(playerId)) return fail('not-joined', 'Join before moving.');
      const named = [...new Set(shipIds)].map((id) => this.ships.get(id));
      if (named.length === 0 || !named.every((ship) => ship !== undefined && ship.owner === playerId)) return fail('unknown-ship', 'That ship is not yours to command.');
      const ships = named.filter((ship) => !this.isInside(ship!));
      if (ships.length === 0) return fail('contested', INSIDE);
      const signal = this.signals.get(signalId);
      if (!signal) return fail('too-late', 'That signal has faded.');
      if ((ships as Ship[]).some((ship) => this.stopped(ship))) return fail('contested', STOPPED);
      const groups = new Map<string, Ship[]>();
      for (const ship of ships as Ship[]) {
        if (signalAhead(ship.journey, now)?.id === signalId) continue;
        const key = ship.journey ? `flying|${ship.journey.convoy ?? ship.id}` : `docked|${ship.at}`;
        groups.set(key, [...(groups.get(key) ?? []), ship]);
      }
      if (groups.size === 0) return fail('already-there', 'Those ships are there, or on their way.');
      const base = this.graph.index.get(signal.base)!;
      const out = Math.hypot(this.graph.x[base]! - signal.gx, this.graph.y[base]! - signal.gy);
      let sent = 0;
      for (const group of groups.values()) {
        const lead = group[0]!;
        const pace = this.paceOf(group, signal.base);
        const from = lead.journey ? 1 : this.relayAt(playerId, lead.at, now);
        const avoid = this.blockadesAgainst(playerId);
        const course = lead.journey
          ? redirectJourney(this.graphOf(playerId), lead.journey, signal.base, now, avoid, pace)
          : lead.at === signal.base ? { stops: [{ id: signal.base, at: Math.round(now), lane: null }] } : planJourney(this.graphOf(playerId), lead.at, signal.base, now, avoid, pace * from);
        if (!course) continue;
        const journey = detour(course, signal, hopHours('open', out) * MS_PER_TRAVEL_HOUR * pace * (lead.at === signal.base ? from : 1));
        if (journey.stops.at(-1)!.signal!.arrives >= signal.until) continue;
        if (lead.journey) this.fly(group, journey);
        else this.setOut(group, journey, now);
        for (const ship of group) {
          if (ship.order.kind === 'patrol' || ship.order.kind === 'escort') ship.order = { kind: 'guard' };
          this.changed(ship);
        }
        sent += group.length;
      }
      if (sent === 0) return fail('too-late', 'It will have faded before they could get there.');
      if (sent < ships.length) this.tell(playerId, 'Some of your ships are too far away to reach the signal before it fades.');
      return { ok: true };
    })();
    this.finish(now);
    return outcome;
  }

  /** Makes the ships in the space at each signal those that are there. */
  private syncCamps(t: number): void {
    if (this.signals.size === 0) return;
    const there = new Map<string, Ship[]>();
    for (const ship of this.ships.values()) {
      const at = signalAt(ship.journey, t);
      // One that has gone in at a door is not there to be seen, but somebody has to open it again.
      if (at !== null && this.signals.has(at)) there.set(at, [...(there.get(at) ?? []), ...(this.isInside(ship) ? [] : [ship])]);
    }
    for (const [id, camp] of this.camps) {
      const here = new Set(there.get(id)?.map((ship) => ship.id));
      for (const ship of camp.shipIds()) {
        if (here.has(ship)) continue;
        if (this.ships.has(ship)) this.keepHull(ship, camp.hullOf(ship)!, t);
        camp.remove(ship);
      }
    }
    for (const [id, ships] of there) {
      const signal = this.signals.get(id)!;
      let camp = this.camps.get(id);
      if (!camp) {
        // More breakers show themselves to a larger force.
        if (signal.kind === 'remnant' && signal.breakers === REMNANT.breakers) signal.breakers = remnantFor(shipsWorth(ships));
        if (signal.kind === 'heart' && this.story!.state.waveAt === 0) {
          signal.breakers = heartGuard(shipsWorth(ships));
          this.story!.state.waveAt = t + paced(HEART_WAVE_MS, this.pace);
          this.saveStory();
        }
        if (signal.hazard === undefined && ships.length > 0) {
          const first = ships[0]!.owner;
          const kind = this.hazardAt(signal, first);
          const worth = shipsWorth(ships);
          signal.hazard = kind && {
            kind, sprung: false, beaten: false,
            size: kind === 'trap' ? ambushFor(worth) : followersFor(worth, this.reachOf(first, signal)),
            comesAt: kind === 'trap' ? null : t + FOLLOW_MS.soonest + this.random() * (FOLLOW_MS.latest - FOLLOW_MS.soonest),
          };
          this.store.saveSignal(signal);
        }
        camp = new Field([], 0, signalPlan(this.seedOf(signal), id, signal.kind), signal.gone, signal.downed, this.random);
        camp.man(signal.crew, signal.out);
        for (const site of signal.left ?? []) camp.spend(site, true);
        const heart = signalHeart(this.seedOf(signal), id);
        camp.storm(signal.breakers, heart, false);
        camp.strew(signal.wreck ? heart : null);
        camp.truce = this.pirates;
        camp.places = signalPlaces(this.seedOf(signal), id, signal.kind);
        camp.wily = (player) => this.countOf(player) >= RAIDERS_EASE;
        camp.friends = (a, b) => this.accounts.get(a)?.allies.includes(b) === true;
        camp.strays = true;
        if (signal.kind === 'heart') camp.vigil = heart;
        camp.reach = (player) => this.reachOf(player, signal);
        camp.levels = (player) => this.levelsOf(player, this.reachOf(player, signal));
        camp.refuge = (player) => this.reachOf(player, signal) === 0;
        this.camps.set(id, camp);
      }
      for (const ship of ships) {
        if (camp.has(ship.id)) continue;
        if (signal.kind === 'heart') this.charts.set(`${ship.owner}|${id}`, [0]);
        const hull = this.hullAt(ship, t);
        this.hulls.delete(ship.id);
        // They come in on the far side of it from what they are looking for, or near enough.
        const heart = signalHeart(this.seedOf(signal), id);
        const bearing = Math.atan2(heart.y, heart.x) / (Math.PI * 2) + 1.38 + this.random() * 0.24;
        camp.add(ship.id, ship.owner, hull, bearing, (a, b) => this.atOdds(a, b, signal, t), ship.fit);
      }
    }
  }

  /** Plays out one step of what goes on at each signal. */
  private stepCamps(t: number): void {
    this.syncCamps(t);
    for (const [id, camp] of this.camps) {
      const signal = this.signals.get(id)!;
      if (signal.kind === 'heart') this.tendHeart(signal, camp, t);
      if (signal.inside && t >= signal.inside.until) this.comeOut(signal, camp, t);
      if (camp.shipCount === 0) continue;
      const { base } = signal;
      const sprung = this.springTrap(signal, camp, t);
      const events = camp.step(t, (a, b) => this.atOdds(a, b, signal, t));
      const plan = signalPlan(this.seedOf(signal), id, signal.kind);
      for (const player of new Set([...events.sighted.map(({ by }) => by), ...(signal.kind === 'remnant' || signal.kind === 'courier' ? this.dwellers(camp) : [])])) {
        if (!signal.known.includes(player)) this.tell(player, `${SIGNAL_INFO[signal.kind].name}. ${SIGNAL_INFO[signal.kind].text}`);
        this.learn(signal, player);
      }
      for (const { site, by } of events.sighted) {
        const key = `${by}|${id}`;
        const found = this.charts.get(key) ?? [];
        // Whoever comes on one part of a dead fleet can see the rest of it.
        if (!found.includes(site)) this.charts.set(key, plan.sites.map((other) => other.id));
      }
      for (const { site, by } of events.met) {
        const heard = ((signal.heard ??= {})[by] ??= []);
        if (!heard.includes(site)) heard.push(site);
        this.store.saveSignal(signal);
      }
      if (TALKING_SIGNALS.has(signal.kind) && (events.met.length > 0 || t % 500 < FIELD_STEP_MS)) for (const player of this.dwellers(camp)) this.offer(signal, player);
      const losers = new Set<string>();
      for (const { id: lost, to, by } of events.lostShips) {
        const ship = this.ships.get(lost);
        if (!ship) continue;
        this.touched.battles.push({ at: base, attacker: ship.owner, defender: by ?? '', by: to, passing: false });
        this.destroy(ship, base);
        losers.add(ship.owner);
      }
      this.relaunch(t, ...losers);
      let changed = sprung || events.stirred !== null || events.sortied > 0;
      for (const by of new Set(events.lostRaiders.map((raider) => raider.by))) {
        if (by === null) continue;
        const theirs = events.lostRaiders.filter((raider) => raider.by === by).map(({ craft }) => craft);
        this.earn(by, bandBounty(theirs), t);
        if (signal.kind === 'courier') this.reap(signal, bandBounty(theirs), by, false, camp, t);
        else this.tell(by, `${theirs.length === 1 ? raiderName(theirs[0]!) : `${theirs.length} raiders`} destroyed: ${bandBounty(theirs)} credits.`);
      }
      if (events.lostRaiders.length > 0) {
        signal.downed.push(...events.lostRaiders.map(({ n }) => n).filter((n) => n < DEN_RAIDERS));
        changed = true;
      }
      const { hazard } = signal;
      const beset = hazard?.sprung === true && camp.countFrom(AMBUSH_RAIDERS) > 0;
      if (hazard?.sprung && !hazard.beaten && !beset) {
        hazard.beaten = changed = true;
        const winner = events.lostRaiders.map(({ by }) => by).filter((by) => by !== null).at(-1);
        if (winner) {
          const prize = HAZARD_PRIZE[hazard.kind];
          this.earn(winner, prize, t);
          this.tell(winner, `The last of the raiders is destroyed. What they had with them brings ${prize} credits.`);
        }
      }
      if (events.stirred !== null) this.tell(events.stirred, 'It was a trap. Raiders are manning their ships, and will come out a few at a time until the den is empty or destroyed.');
      if (events.lostBreakers > 0) {
        signal.breakers = camp.prowling;
        changed = true;
      }
      for (const { site, by, tended } of events.stripped) {
        if (site === WRECK_SITE) signal.wreck = false;
        else signal.gone.push(site);
        this.reap(signal, plan.sites[site]?.worth ?? 0, by, tended, camp, t, site);
        changed = true;
      }
      if (events.lostDen) {
        signal.gone.push(events.lostDen.site);
        if (events.lostDen.by !== null) this.reap(signal, 0, events.lostDen.by, false, camp, t);
        changed = true;
      }
      if (!changed) continue;
      signal.crew = camp.crew;
      signal.out = camp.sorties;
      // With nothing more to be had there, it does not last.
      const empty = signal.kind === 'heart' ? false : signal.kind === 'remnant' ? !signal.wreck : signal.kind === 'courier' ? signal.downed.length > 0 : signal.gone.length >= plan.sites.length;
      if (empty && !beset && signal.until > t + SIGNAL_LINGER_MS) this.cutShort(signal, t + SIGNAL_LINGER_MS);
      this.store.saveSignal(signal);
    }
  }

  // The story: see story.ts for the rules of it, here and in the shared package.

  /** How the season before this one ended. */
  private get after(): Ending | null {
    return this.story?.season.after ?? null;
  }

  /** How much sooner raiders come than they would, as a share of the time. */
  private get gap(): number {
    return this.after === 'break' ? BOLD_GAP : 1;
  }

  private saveStory(): void {
    this.store.saveStory(this.story!.state);
  }

  private changeSeason(): void {
    this.saveStory();
    this.seasonChanged = true;
  }

  /** The fragments a player knows that are not public. */
  foundBy(playerId: string): number[] {
    return this.story?.knownTo(playerId) ?? [];
  }

  /** What there is to read about a season that is over. */
  past(season: number): PastSeason | null {
    return this.story ? this.store.past(season) : null;
  }

  private learnFragment(player: string, id: number, from: string | null, t: number): boolean {
    if (!this.story!.learn(player, id, t)) return false;
    this.saveStory();
    this.afterwards(() => this.onFound(player, id, from));
    const { title } = this.fragments[id]!;
    this.tell(player, from === null ? `You have found part of the story: “${title}”. It is in the chronicle.` : `${from} has given you part of the story: “${title}”. It is in the chronicle.`);
    return true;
  }

  /** There may be a fragment of the story in what a player has just found, scanned or won. */
  private discover(player: string, find: Find, t: number): void {
    if (!this.story || !this.accounts.has(player) || this.accounts.get(player)!.bot) return;
    const id = this.story.search(player, find, t, this.random);
    if (id !== null) this.learnFragment(player, id, null, t);
  }

  /** Gives another player a copy of a fragment. */
  share(playerId: string, fragment: number, to: string): Outcome {
    const now = this.now();
    this.advance(now);
    const outcome = ((): Outcome => {
      const account = this.accounts.get(playerId);
      if (!account) return fail('not-joined', 'Join before giving anything away.');
      if (!this.story) return fail('no-story', 'There is no story to tell in this galaxy.');
      if (!this.accounts.has(to) || to === playerId) return fail('unknown-player', 'There is no such pilot.');
      if (!this.story.knows(playerId, fragment)) return fail('no-story', 'You have not found that yet.');
      if (this.story.isPublic(fragment)) return fail('no-story', 'Everyone can read that already.');
      if (!this.learnFragment(to, fragment, account.name, now)) return fail('no-story', `${this.nameOf(to)} has that already.`);
      return { ok: true };
    })();
    this.finish(now);
    return outcome;
  }

  /** Lets everyone read a fragment a player knows. The first to do so with each earns Renown. */
  publish(playerId: string, fragment: number): Outcome {
    const now = this.now();
    this.advance(now);
    const outcome = ((): Outcome => {
      const account = this.accounts.get(playerId);
      if (!account) return fail('not-joined', 'Join before publishing anything.');
      if (!this.story) return fail('no-story', 'There is no story to tell in this galaxy.');
      const { season } = this.story;
      if (season.over) return fail('no-story', 'This season is over.');
      if (this.story.isPublic(fragment)) return fail('no-story', 'Someone has published that already.');
      if (!this.story.knows(playerId, fragment)) return fail('no-story', 'You have not found that yet.');
      const { title } = this.fragments[fragment]!;
      const chapter = chapterOf(fragment);
      season.published.push({ fragment, by: playerId, name: account.name, at: Math.round(now) });
      account.renown += PUBLISH_RENOWN;
      this.store.saveAccount(account);
      this.touched.players.add(playerId);
      this.changeSeason();
      const whole = season.published.filter((other) => chapterOf(other.fragment) === chapter).length === CHAPTER_LENGTH;
      this.record('story', `${account.name} published “${title}”.${whole ? ` That is all of “${CHAPTERS[chapter]}”.` : ''}`, null, playerId);
      if (season.published.length === FRAGMENTS) this.showHeart(now);
      return { ok: true };
    })();
    this.finish(now);
    return outcome;
  }

  /** The story is told, and the Heart of the Tide shows itself. */
  private showHeart(t: number): void {
    const story = this.story!;
    const homes = [...this.accounts.values()].filter(({ id, capital }) => capital !== null && story.about(id, t)).map(({ capital }) => capital!);
    const base = story.season.home ?? heartSite(this.graph, homes, new Set(this.holdings.keys()), this.seed);
    let best: { gx: number; gy: number; room: number } | null = null;
    for (let i = 0; i < 24; i++) {
      const spot = this.spotBy(base);
      if (spot && spot.room > (best?.room ?? 0)) best = spot;
    }
    const { x, y, index } = this.graph;
    const { gx, gy } = best ?? { gx: x[index.get(base)!]! + 0.05, gy: y[index.get(base)!]! + 0.05 };
    const signal = this.place({ gx, gy, base, kind: 'heart' }, t, HEART_MS);
    story.openHeart(signal.id);
    this.changeSeason();
    this.record('story', `All six chapters are known, and the Heart of the Tide has shown itself near ${this.placeName(base)}. Break it, harness it or leave it be: every pilot has a say, and so has whoever holds it.`, base, null);
    for (const id of this.accounts.keys()) this.keepNews(id, `The Heart of the Tide has shown itself near ${this.placeName(base)}. Say what you would have done with it before it is settled.`);
  }

  /** Has the Heart wait for as long as nobody could have been playing, and the ships that are there with it. */
  private delayHeart(ms: number): void {
    const heart = this.story?.season.heart;
    const signal = heart && this.signals.get(heart.signal);
    if (!signal || ms <= 0) return;
    const was = signal.until;
    signal.until += Math.round(ms);
    this.store.saveSignal(signal);
    this.touched.signals.add(signal.id);
    for (const ship of this.ships.values()) {
      if (!ship.journey) continue;
      const journey = fadeLater(ship.journey, signal.id, was, signal.until);
      if (journey === ship.journey) continue;
      ship.journey = journey;
      this.changed(ship);
    }
  }

  /** Says what a player would have done with the Heart. They can think again until it is settled. */
  back(playerId: string, ending: Ending): Outcome {
    const now = this.now();
    this.advance(now);
    const outcome = ((): Outcome => {
      if (!this.accounts.has(playerId)) return fail('not-joined', 'Join before choosing.');
      const { heart, over } = this.story?.season ?? { heart: null, over: null };
      if (!heart || over) return fail('no-story', over ? 'That has been settled.' : 'The Heart has not shown itself yet.');
      if (heart.backed[playerId] === ending) return { ok: true };
      heart.backed[playerId] = ending;
      this.changeSeason();
      return { ok: true };
    })();
    this.finish(now);
    return outcome;
  }

  /** Whether two players' ships fight at a signal. At the Heart those who back the same ending do not. */
  private atOdds(a: string, b: string, signal: SavedSignal, t: number): boolean {
    const backed = signal.kind === 'heart' ? this.story!.season.heart!.backed : {};
    return this.hostile(a, b, signal.base, t) && (backed[a] === undefined || backed[a] !== backed[b]);
  }

  /** Plays out a step of who has the Heart, and of what comes out of it. */
  private tendHeart(signal: SavedSignal, camp: Field, t: number): void {
    const story = this.story!;
    const { state, season } = story;
    if (!season.heart || season.over) return;
    const heart = signalHeart(this.seedOf(signal), signal.id);
    if (camp.shipCount > 0 && state.waveAt > 0 && t >= state.waveAt) {
      const ships = camp.shipIds().map((id) => this.ships.get(id)).filter((ship) => ship !== undefined);
      signal.breakers = Math.min(heartGuard(shipsWorth(ships)), camp.prowling + heartWave(shipsWorth(ships)));
      camp.storm(signal.breakers, heart, false);
      state.waveAt = t + paced(HEART_WAVE_MS, this.pace);
      this.store.saveSignal(signal);
      this.saveStory();
    }
    const by = camp.prowling > 0 ? [] : camp.about(heart, HEART_REACH);
    const sides = new Set(by.map((id) => season.heart!.backed[id] ?? null));
    if (!story.hold(sides.size === 1 ? [...sides][0]! : null, FIELD_STEP_MS)) return;
    this.changeSeason();
    if (story.agreed(t, this.accounts.keys())) {
      this.decide(t);
      this.cutShort(signal, t + SIGNAL_LINGER_MS);
      this.store.saveSignal(signal);
    }
  }

  /** What each ending has behind it now. */
  private weightsOf(heart: Heart): Record<Ending, number> {
    return weigh(heart, (id) => this.accounts.get(id)?.renown ?? null);
  }

  /** The season comes to its end: with what is done to the Heart, or with none of it if its story was never told. */
  private decide(t: number): void {
    const { season } = this.story!;
    const { heart } = season;
    const weights = heart ? this.weightsOf(heart) : noWeights();
    const ending = heart ? heaviest(weights, heart.held) : null;
    const standings = [...this.accounts.values()]
      .filter(({ acted }) => acted)
      .map(({ id, name, color, renown }): Standing => ({ id, name, color, renown, published: season.published.filter(({ by }) => by === id).length, backed: heart?.backed[id] ?? null }))
      .sort((a, b) => b.renown - a.renown || b.published - a.published || a.name.localeCompare(b.name))
      .slice(0, 10);
    season.over = { ending, weights, at: Math.round(t), nextAt: Math.round(t + REST_MS), ready: [], standings };
    for (const account of this.accounts.values()) {
      const backed = heart?.backed[account.id];
      const earned = [
        ...(account.renown > 0 ? [TIDE_TRIM] : []),
        ...(season.published.some(({ by }) => by === account.id) ? [STORY_TRIM] : []),
        ...(backed ? [ENDING_INFO[backed].trim] : []),
      ];
      account.trims = [...new Set([...account.trims, ...earned])];
      this.store.saveAccount(account);
      this.touched.players.add(account.id);
      this.keepNews(account.id, `Season ${season.n} is over. ${ending ? `${ENDING_INFO[ending].done}.` : 'Its story was never told to the end.'}`);
    }
    this.changeSeason();
    this.record('story', `Season ${season.n} is over. ${ending ? `${ENDING_INFO[ending].done}: ${weights[ending]} for it, and ${inWords((['break', 'harness', 'leave'] as const).filter((other) => other !== ending).map((other) => `${weights[other]} to ${other === 'leave' ? 'leave it be' : `${other} it`}`))}.` : 'Its story was never told to the end.'}`, null, null);
  }

  /** A player has seen enough of a season that is over. Once everyone who is about has, the next one begins. */
  onward(playerId: string): Outcome {
    const now = this.now();
    this.advance(now);
    const outcome = ((): Outcome => {
      if (!this.accounts.has(playerId)) return fail('not-joined', 'Join first.');
      const over = this.story?.season.over;
      if (!over) return fail('no-story', 'This season is not over.');
      if (!over.ready.includes(playerId)) over.ready.push(playerId);
      this.changeSeason();
      return { ok: true };
    })();
    this.finish(now);
    return outcome;
  }

  /** Whatever is due of the story: its end if time has run out, the Heart if it should be there and is not, and the next galaxy. */
  private tendStory(now: number): void {
    const { season } = this.story!;
    const { over, heart, endsAt } = season;
    if (!over) {
      if (season.published.length === FRAGMENTS && (!heart || !this.signals.has(heart.signal))) this.showHeart(now);
      else if (!heart && endsAt !== null && now >= endsAt) this.decide(now);
      return;
    }
    const about = [...this.accounts.keys()].filter((id) => this.story!.about(id, now));
    const ready = about.length > 0 && about.every((id) => over.ready.includes(id));
    if (this.turning || !(ready || now >= over.nextAt)) return;
    this.turning = true;
    // Not from in here: whoever is told stops this world.
    this.afterwards(() => this.onTurn());
  }

  /** Everything the next galaxy starts with: a new map, and everyone in it with what they had when they first joined, their names, paint and trims. */
  turnOver(): Turn {
    const now = this.now();
    const { state } = this.story!;
    const { season } = state;
    const over = season.over!;
    const galaxy = generateGalaxy(nextSeed(this.seed, season.n), this.graph.ids.length);
    const last = this.chronicle.at(-1)?.id ?? 0;
    const begins = over.ending ? ENDING_INFO[over.ending].done : `Season ${season.n} ended with its story untold`;
    return {
      galaxy,
      past: { n: season.n, after: season.after, startedAt: season.startedAt, endedAt: over.at, ending: over.ending, weights: over.weights, standings: over.standings, chronicle: this.chronicle.slice(-PAST_KEPT) },
      story: {
        season: { n: season.n + 1, after: over.ending, startedAt: now, endsAt: null, published: [], heart: null, over: null, home: null },
        found: {}, firstAt: {}, seen: state.seen, away: [...this.accounts.keys()], waveAt: 0, heldMs: 0,
      },
      accounts: this.startingOut(now),
      chronicle: { id: last + 1, at: Math.round(now), kind: 'story', text: `Season ${season.n + 1} begins, in a new galaxy. ${begins}.`, system: null, who: null },
    };
  }

  /** Everyone, with what they had when they first joined, their names, paint and trims. */
  private startingOut(now: number): Account[] {
    return [...this.accounts.values()].map((account) => ({
      ...account, credits: START_CREDITS, stock: { ...START_STOCK }, asOf: now, renown: 0, tideRenown: 0, raidDue: now, capital: null, allies: [], offers: [], ruin: null, troubles: noTroubles(), pirate: null,
    }));
  }

  /** The same galaxy from its very beginning, for an admin who wants to start it again. Any season it is in starts again too. */
  startOver(): Turn {
    const now = this.now();
    const { season, seen } = this.story?.state ?? { season: null, seen: {} };
    return {
      galaxy: null,
      past: null,
      story: season && {
        season: { n: season.n, after: season.after, startedAt: now, endsAt: null, published: [], heart: null, over: null, home: null },
        found: {}, firstAt: {}, seen, away: [...this.accounts.keys()], waveAt: 0, heldMs: 0,
      },
      // They are as new to it as on their first day.
      accounts: this.startingOut(now).map((account) => ({ ...account, createdAt: now, tally: {} })),
      chronicle: { id: (this.chronicle.at(-1)?.id ?? 0) + 1, at: Math.round(now), kind: 'story', text: 'The galaxy began again.', system: null, who: null },
    };
  }

  /** The system the Heart lies in, after a season that harnessed it: one of the best guarded, and of those the nearest to the middle. */
  private heartHome(): string {
    const { ids, x, y } = this.graph;
    const middle = { x: x.reduce((sum, at) => sum + at, 0) / ids.length, y: y.reduce((sum, at) => sum + at, 0) / ids.length };
    const places = ids.map((id, i) => ({ id, wardens: this.population.get(id)!.wardens, out: Math.hypot(x[i]! - middle.x, y[i]! - middle.y) })).filter(({ id }) => !this.strongholds.has(id));
    const most = Math.max(...places.map(({ wardens }) => wardens));
    return places.filter(({ wardens }) => wardens === most).sort((a, b) => a.out - b.out)[0]!.id;
  }

  /** Who says when the Tide comes, if anyone does. */
  private caller(): string | null {
    const home = this.story?.season.home;
    return (home && !this.dark.has(home) && this.holdings.get(home)) || null;
  }

  /** Calls the Tide to a system. It comes no sooner than it would have, and spares whoever called it and their allies unless it was called to one of theirs. */
  call(playerId: string, at: string): Outcome {
    const now = this.now();
    this.advance(now);
    const outcome = ((): Outcome => {
      const account = this.accounts.get(playerId);
      if (!account) return fail('not-joined', 'Join before giving orders.');
      if (!this.tierOf.has(at)) return fail('unknown-system', 'That system is not on the map.');
      if (this.caller() !== playerId) return fail('no-story', 'Only whoever holds the Heart can call the Tide.');
      if (this.tide.origin !== null) return fail('no-story', 'The Tide is out already.');
      if (now < this.tide.tremorAt) return fail('no-story', 'The Tide has to rest before it can be called again.');
      if (!this.holdings.has(at)) return fail('no-story', 'Nobody holds that system, so there is nothing for the Tide to come for.');
      const lights = [...this.greats.values()].filter((great) => great.kind === 'lighthouse' && greatInAction(great) && this.holdings.has(great.system) && !this.dark.has(great.system)).map(({ system }) => system);
      if (underLight(this.graph, lights).has(at)) return fail('no-story', 'A lighthouse turns the Tide aside from there.');
      this.tremor(at);
      this.characters.heard('called', playerId, now, at);
      return { ok: true };
    })();
    this.finish(now);
    return outcome;
  }

  private dwellers(camp: Field): string[] {
    return [...new Set(camp.shipIds().map((id) => this.ships.get(id)?.owner).filter((owner) => owner !== undefined))];
  }

  /** Has a signal fade sooner than it was going to, and the ships that are there leave then. */
  private cutShort(signal: SavedSignal, until: number): void {
    signal.until = Math.round(until);
    this.touched.signals.add(signal.id);
    for (const ship of this.ships.values()) {
      if (!ship.journey || signalAhead(ship.journey, this.clock)?.id !== signal.id) continue;
      ship.journey = fadeSooner(ship.journey, signal.id, signal.until);
      this.changed(ship);
    }
    const camp = this.camps.get(signal.id);
    if (camp && signal.kind !== 'heart') for (const player of this.dwellers(camp)) this.tell(player, 'There is nothing more to be had here. The signal is fading, and your ships will head back by themselves.');
  }

  /** A player has got to the bottom of a signal. */
  private solved(signal: SavedSignal, by: string, t: number): void {
    this.count(by, 'signal');
    this.discover(by, signal.kind === 'graves' ? 'derelict' : signal.kind === 'remnant' ? 'wreck' : 'signal', t);
    if (signal.kind !== 'heart') this.overhear(by, 'signal');
  }

  /** A new ship of a player's at a signal, which goes home with their others there. */
  private joining(by: string, fit: Fit, camp: Field, t: number): Ship {
    const helper = camp.shipIds().map((id) => this.ships.get(id)).find((ship) => ship?.owner === by && ship.journey)!;
    const { convoy: _, ...journey } = structuredClone(helper.journey!);
    const ship: Ship = { id: newShipId(t), owner: by, at: helper.at, journey, claim: null, order: { kind: 'guard' }, fit };
    this.ships.set(ship.id, ship);
    this.changed(ship);
    return ship;
  }

  /** So many systems nearest to one, itself first. */
  private nearestTo(system: string, count: number): string[] {
    const hours = this.hoursTo(system);
    return this.graph.ids.map((id, i) => ({ id, hours: hours[i]! })).sort((a, b) => a.hours - b.hours).slice(0, count).map(({ id }) => id);
  }

  /** Shows a player what is hidden in the systems nearest to one, and says in how many of them there was something they did not know. */
  private chartNear(player: string, system: string, count: number): number {
    return this.nearestTo(system, count).filter((other) => this.chart(player, other, this.planOf(other).sites.map(({ id }) => id))).length;
  }

  // What is said and chosen at signals: see encounters.ts in the shared rules.

  /** Whether a ship has gone in at the door, and is nowhere for the moment. */
  private isInside(ship: Ship): boolean {
    const at = ship.journey && signalAhead(ship.journey, this.clock)?.id;
    return !!at && this.signals.get(at)?.inside?.ship === ship.id;
  }

  /** What a player has heard at a signal, and what they can do about it, if there is anything of the kind. */
  private talkOf(signal: SavedSignal, player: string): Talk | null {
    const account = this.accounts.get(player);
    if (!account || !TALKING_SIGNALS.has(signal.kind)) return null;
    const heard = signal.heard?.[player] ?? [];
    const seed = this.seedOf(signal);
    const [now, over] = [this.clock, signal.gone.length > 0];
    const enough = (price: Partial<Stock> & { credits?: number }): Pick<Reply, 'not'> => {
      const what = [...(this.creditsOf(account, now) < (price.credits ?? 0) ? ['credits'] : []), ...RESOURCES.filter((resource) => this.stockOf(account, now)[resource] < (price[resource] ?? 0))];
      return what.length > 0 ? { not: `You do not have enough ${what.join(' or ')}.` } : {};
    };
    switch (signal.kind) {
      case 'adrift': {
        if (over || !heard.includes(0)) return null;
        return {
          lines: [{ ...adriftAt(seed, signal.id), at: 0 }],
          replies: [{ id: 'give', label: 'Give them fuel', note: `${ADRIFT.fuel} fuel`, ...enough({ fuel: ADRIFT.fuel }) }, { id: 'strip', label: 'Strip the ship', note: `${ADRIFT.strip} credits for you` }],
        };
      }
      case 'rivals': {
        if (over || heard.length === 0) return null;
        const { crews, clue } = rivalsAt(seed, signal.id);
        const met = crews.flatMap((crew, n) => (heard.includes(n + 1) ? [{ ...crew, at: n + 1 }] : []));
        return {
          lines: [...met, ...(heard.includes(0) ? [{ who: 'The wreck', text: clue }] : [])],
          replies: met.length < 2 ? [] : crews.map(({ who }, n) => ({ id: String(n), label: `Back ${lastName(who)}` })),
        };
      }
      case 'door': {
        const { inside } = signal;
        if (inside) return { lines: [{ who: 'The door', text: inside.owner === player ? `Your ${FITS[this.ships.get(inside.ship)?.fit ?? 'cutter'].name} is inside.` : 'Somebody is inside.' }], replies: [] };
        const one = over ? null : this.atDoor(signal, player);
        return one === null ? null : { lines: [], replies: [{ id: 'enter', label: 'Go in', note: `1 in ${DOOR_KEEPS} is not seen again`, ...(typeof one === 'string' && { not: one }) }] };
      }
      case 'market': {
        if (!heard.includes(0)) return null;
        const { who, text, offers } = marketAt(seed, signal.id);
        if (signal.dealt?.includes(player)) return { lines: [{ who, text: 'That was your trade.' }], replies: [] };
        const full = ({ fit }: Offer) => fit !== undefined && this.fleetWorth(player) + shipsWorth([{ fit }]) > this.fleetLimitOf(player);
        return {
          lines: [{ who, text }],
          replies: offers.map((offer) => ({ id: offer.id, label: offer.label, note: offer.credits ? `${offer.credits} credits for you` : priceText(offer.price), ...(full(offer) ? { not: 'Your fleet is full.' } : enough(offer.price)) })),
        };
      }
      default:
        return null;
    }
  }

  /** The ship of a player's that could go in at the door, or why it does not open for them, or null if none of theirs is near it. */
  private atDoor(signal: SavedSignal, player: string): Ship | string | null {
    const camp = this.camps.get(signal.id);
    const door = signalHeart(this.seedOf(signal), signal.id);
    const mine = (camp?.shipIds() ?? []).map((id) => this.ships.get(id)!).filter((ship) => ship?.owner === player);
    const off = (ship: Ship) => { const at = camp!.placeOf(ship.id)!; return Math.hypot(at.x - door.x, at.y - door.y); };
    const near = mine.filter((ship) => off(ship) <= DOOR.reach);
    const [ship] = near;
    if (!ship) return null;
    if (near.length > 1 || mine.some((other) => other !== ship && off(other) < DOOR.clear)) return 'It opens for one ship alone. Send the others away.';
    if (this.fleetOf(player).length < 2) return 'It stays shut. It is the only ship you have.';
    if (ship.fit === 'flagship') return 'It is too small for a Flagship.';
    if (this.cargoOf(ship.id)) return 'It stays shut to what this ship is carrying.';
    if (signal.until - this.clock < DOOR.insideMs + 10_000) return 'It is closing.';
    return ship;
  }

  /** Tells a player what they can choose at a signal, if that has changed since they were last told. */
  private offer(signal: SavedSignal, player: string): void {
    if (!signal.known.includes(player)) return;
    const key = `${player}|${signal.id}`;
    const talk = JSON.stringify(this.talkOf(signal, player));
    if (talk === (this.said.get(key) ?? 'null')) return;
    this.said.set(key, talk);
    this.afterwards(() => { if (this.signals.has(signal.id)) this.onReading(player, this.readingOf(signal, player)); });
  }

  /** Does one of the things there are to choose at a signal. */
  reply(playerId: string, signalId: string, reply: string): Outcome {
    const now = this.now();
    this.advance(now);
    const outcome = ((): Outcome => {
      const account = this.accounts.get(playerId);
      if (!account) return fail('not-joined', 'Join before answering.');
      const signal = this.signals.get(signalId);
      const camp = this.camps.get(signalId);
      if (!signal || !camp) return fail('too-late', 'That signal has faded.');
      if (!camp.owns(playerId)) return fail('no-presence', 'You have no ship there.');
      const said = this.talkOf(signal, playerId)?.replies.find(({ id }) => id === reply);
      if (!said) return fail('too-late', 'That is settled already.');
      if (said.not) return fail('contested', said.not);
      this.settleTalk(signal, camp, account, reply, now);
      this.store.saveSignal(signal);
      for (const player of this.dwellers(camp)) this.offer(signal, player);
      return { ok: true };
    })();
    this.finish(now);
    return outcome;
  }

  private settleTalk(signal: SavedSignal, camp: Field, account: Account, reply: string, t: number): void {
    const { id } = account;
    const seed = this.seedOf(signal);
    const over = (...away: number[]) => {
      signal.gone.push(...signalPlan(seed, signal.id, signal.kind).sites.map((site) => site.id));
      signal.left = away;
      for (const site of signal.gone) camp.spend(site, away.includes(site));
      this.solved(signal, id, t);
      this.cutShort(signal, Math.min(signal.until, t + SIGNAL_LINGER_MS));
    };
    const good = { system: signal.base, tone: 'good', log: true } as const;
    switch (signal.kind) {
      case 'adrift': {
        const { who } = adriftAt(seed, signal.id);
        if (reply === 'give') {
          this.spend(account, { credits: 0, fuel: ADRIFT.fuel }, t);
          this.follow('helped', id, who, signal.base, t);
          this.tell(id, `${who} says thank you, twice, and turns for home.`, good);
          return over(0);
        }
        this.earn(id, ADRIFT.strip, t);
        this.follow('robbed', id, who, signal.base, t);
        this.tell(id, `${ADRIFT.strip} credits. You leave them the lamp.`, { system: signal.base, log: true });
        return over();
      }
      case 'rivals': {
        const { crews, honest } = rivalsAt(seed, signal.id);
        const backed = Number(reply);
        const { who } = crews[backed]!;
        this.earn(id, RIVALS.pay, t);
        this.follow(backed === honest ? 'backed' : 'fooled', id, who, signal.base, t);
        this.tell(id, `${who} pays you ${RIVALS.pay} credits, and takes the wreck in tow. The others leave without a word.`, good);
        return over(0, 1, 2);
      }
      case 'door': {
        const ship = this.atDoor(signal, id) as Ship;
        this.keepHull(ship.id, camp.hullOf(ship.id)!, t);
        signal.inside = { ship: ship.id, owner: id, until: t + DOOR.insideMs };
        camp.remove(ship.id);
        return this.tell(id, `Your ${FITS[ship.fit].name} has gone in. Wait here.`);
      }
      case 'market': {
        const { who, offers } = marketAt(seed, signal.id);
        const { price, credits = 0, stock, fit } = offers.find((offer) => offer.id === reply)!;
        this.spend(account, { credits: 0, ...price }, t);
        (signal.dealt ??= []).push(id);
        if (credits > 0) this.earn(id, credits, t);
        if (stock) this.gatherStock(id, stock, t);
        if (fit) this.joining(id, fit, camp, t);
        const places = reply === 'charts' ? this.chartNear(id, signal.base, MARKET_CHARTS) : 0;
        const got = credits > 0 ? `${credits} credits` : stock ? stockWords(stock) : fit ? `a ${FITS[fit].name}` : places > 0 ? `charts of what is hidden in ${places} system${places === 1 ? '' : 's'} near here` : 'charts of places you know already';
        this.solved(signal, id, t);
        return this.tell(id, `You have ${got}. ${who} is already looking past you.`, good);
      }
    }
  }

  /** The door opens again: for the ship that went in, or for nobody. */
  private comeOut(signal: SavedSignal, camp: Field, t: number): void {
    const { ship: shipId, owner } = signal.inside!;
    signal.inside = null;
    signal.gone.push(0);
    camp.spend(0);
    const ship = this.ships.get(shipId);
    if (ship) {
      const { base } = signal;
      const fate = doorFate(this.random());
      const was = FITS[ship.fit].name;
      if (fate === 'lost') {
        // Wherever it is, it is counted at once.
        this.tide.count = Math.max(0, (this.tide.count ?? EXPECTED) - 1);
        this.changeTide();
        this.destroy(ship, base);
        this.record('discovery', `A ${was} of ${this.nameOf(owner)}'s went in at a door near ${this.placeName(base)}, and did not come out.`, base, owner);
        this.tell(owner, `The door has closed, and your ${was} has not come out. Its lamp was still lit when you saw it last.`, { system: base, tone: 'bad', log: true });
      } else {
        // Whatever it was like, it comes out as good as new.
        this.hulls.delete(ship.id);
        this.forgetDamage(ship.id);
        const door = signalHeart(this.seedOf(signal), signal.id);
        const k = 1 - 6 / Math.hypot(door.x, door.y);
        let news = 'Its crew are sure that they were gone for a year.';
        if (fate === 'changed') {
          ship.fit = changedInto(ship.fit, this.random());
          news = `It went in a ${was}. It has come out a ${FITS[ship.fit].name}, and its crew say that it always was one.`;
        } else if (fate === 'laden') {
          const stock = { ore: DOOR.stock, fuel: DOOR.stock, food: DOOR.stock };
          this.gatherStock(owner, stock, t);
          news = `Its hold is full, and nobody aboard filled it: ${stockWords(stock)}.`;
        } else if (fate === 'wise') {
          const places = this.chartNear(owner, base, DOOR.near);
          if (places > 0) news = `There are charts aboard, in a hand nobody knows, of what is hidden in ${places} system${places === 1 ? '' : 's'} near here.`;
        }
        camp.add(ship.id, owner, FITS[ship.fit].hull, 0, () => false, ship.fit, { x: door.x * k, y: door.y * k });
        this.changed(ship);
        this.tell(owner, `Your ship is back, as good as new. ${news}`, { system: base, tone: 'good', log: true });
      }
      this.solved(signal, owner, t);
    }
    this.cutShort(signal, Math.min(signal.until, t + SIGNAL_LINGER_MS));
    this.store.saveSignal(signal);
    for (const player of new Set([owner, ...this.dwellers(camp)])) this.offer(signal, player);
  }

  /** Notes that something is still to come of what a player chose. */
  private follow(kind: SequelKind, player: string, who: string, base: string, t: number): void {
    const sequel: Sequel = { id: newId('q'), player, kind, who, base, at: t + paced(SEQUEL_MS.soonest + this.random() * (SEQUEL_MS.latest - SEQUEL_MS.soonest), this.pace) };
    this.sequels.set(sequel.id, sequel);
    this.store.saveSequel(sequel);
  }

  private dropSequel({ id }: Sequel): void {
    this.sequels.delete(id);
    this.store.deleteSequel(id);
  }

  /** It comes round. */
  private hearBack(sequel: Sequel, t: number): void {
    this.dropSequel(sequel);
    const { player, kind, who, base } = sequel;
    if (!this.accounts.has(player) || !this.tierOf.has(base)) return;
    // Word goes to the nearest people who still answer for themselves, and whose mind it could change.
    const minds = this.pirates.has(player) ? [] : this.nearestTo(base, 24).filter((system) => this.peopleAt(system) && !this.holdings.has(system));
    const trust = (system: string) => this.trustOf(player, system, this.peopleAt(system)!);
    const [pleased, wronged] = [minds.find((system) => trust(system) < ALLY_TRUST) ?? null, minds.find((system) => trust(system) > 0) ?? null];
    const near = this.placeName(base);
    const shame = (by: number): string => {
      if (wronged === null) return '';
      const before = this.stance(player, wronged);
      this.setTrust(player, wronged, Math.max(0, trust(wronged) - by), t);
      const after = this.stance(player, wronged);
      const worse = after === before ? 'trust you less for it' : after === 'enemy' ? 'are your enemies for it' : 'are no longer your allies';
      return ` The ${this.peopleAt(wronged)!.craft} of ${this.placeName(wronged)} ${worse}.`;
    };
    const note = (good: boolean): Note => ({ system: (good ? pleased : wronged) ?? base, tone: good ? 'good' : 'bad', log: true });
    switch (kind) {
      case 'helped':
        this.earn(player, ADRIFT.thanks, t);
        return this.tell(player, `${who}, whom you gave fuel near ${near}, got home, and has sent you ${ADRIFT.thanks} credits.${pleased ? this.addTrust(player, pleased, ADRIFT.trust, t) : ''}`, note(true));
      case 'robbed':
        return this.tell(player, `Somebody found ${who} near ${near}, sitting by one lamp.${shame(ADRIFT.shame) || ' They remembered your colours.'}`, note(false));
      case 'backed': {
        const stock = { fuel: RIVALS.fuel };
        this.earn(player, RIVALS.share, t);
        this.gatherStock(player, stock, t);
        return this.tell(player, `${who} was telling the truth about the wreck near ${near}. What was still in it has been shared out: ${RIVALS.share} credits and ${stockWords(stock)} for you.${pleased ? this.addTrust(player, pleased, RIVALS.trust, t) : ''}`, note(true));
      }
      case 'fooled': {
        const account = this.accounts.get(player)!;
        const comes = this.dangers && !account.pirate && this.countOf(player) >= RAIDED_FROM;
        // They know now what there is to take.
        if (comes && !account.troubles.raid) {
          account.troubles.sackDue = Math.max(1, Math.min(account.troubles.sackDue || Infinity, t));
          this.store.saveAccount(account);
        }
        return this.tell(player, `${who}, whom you backed near ${near}, was a raider.${comes ? ' The rest of them have been told what you have built.' : ''}${shame(RIVALS.shame)}`, note(false));
      }
    }
  }

  /** Gives a player what a signal had for them. */
  private reap(signal: SavedSignal, worth: number, by: string, tended: boolean, camp: Field, t: number, site: number | null = null): void {
    const near = this.placeName(signal.base);
    this.solved(signal, by, t);
    switch (signal.kind) {
      case 'heart':
      case 'adrift':
      case 'rivals':
      case 'door':
      case 'market':
        return;
      case 'post': {
        let signals = 0;
        for (const other of this.signals.values()) {
          if (other.id === signal.id || other.known.includes(by)) continue;
          (other.warned ??= []).push(by);
          this.learn(other, by);
          signals++;
        }
        const places = this.chartNear(by, signal.base, POST_HEARS);
        const heard = [...(signals > 0 ? [`what ${signals === 1 ? 'the other signal is' : `${signals} other signals are`}`] : []), ...(places > 0 ? [`where everything hidden lies in ${places} system${places === 1 ? '' : 's'} near here`] : [])];
        return this.tell(by, `You can hear it all from here${heard.length > 0 ? `: ${heard.join(', and ')}` : ', and none of it is news to you'}. Under it, very quietly, somebody is reading out names.`, { system: signal.base, tone: 'good', log: true });
      }
      case 'courier': {
        this.earn(by, COURIER.credits, t);
        const dens = this.nearestTo(signal.base, COURIER.near).filter((system) => this.denAt(system) !== null && !this.lairs.has(system)).slice(0, COURIER.dens);
        for (const system of dens) this.chart(by, system, this.planOf(system).sites.filter(({ kind }) => kind === 'den').map(({ id }) => id));
        return this.tell(by, `The courier had ${COURIER.credits + worth} credits aboard${dens.length > 0 ? `, and orders for the den${dens.length === 1 ? '' : 's'} at ${inWords(dens.map((system) => this.placeName(system)))}. You know where to look now` : ''}.`, { system: signal.base, tone: 'good', log: true });
      }
      case 'graves': {
        const credits = worth * (tended ? TENDER_SALVAGE : 1);
        this.earn(by, credits, t);
        this.tell(by, `Derelict stripped: ${credits} credits${tended ? ', twice as much with a tender there' : ''}.`, { system: signal.base, tone: 'good', log: true });
        if (site !== null && site === fleetLog(this.seed, signal.id, signalPlan(this.seedOf(signal), signal.id, 'graves').sites.length)) this.findLog(by, signal.id, site, signal.base, 'the dead fleet');
        return;
      }
      case 'ark': {
        const home = this.settleWith(by, t);
        this.record('discovery', `${this.nameOf(by)} woke an ark of sleeping settlers near ${near}.`, signal.base, by);
        if (!home) {
          this.earn(by, ARK_CREDITS, t);
          return this.tell(by, `The settlers are awake. None of your cities has room to grow for them, so they thank you with ${ARK_CREDITS} credits and go their own way.`, { system: signal.base, tone: 'good', log: true });
        }
        return this.tell(by, `The settlers are awake, and make their home with you. ${home}`, { system: signal.base, tone: 'good', log: true });
      }
      case 'vault': {
        const stock = { ore: VAULT_STOCK, fuel: VAULT_STOCK, food: VAULT_STOCK };
        this.gatherStock(by, stock, t);
        return this.tell(by, `The vault is open: ${stockWords(stock)}.`, { system: signal.base, tone: 'good', log: true });
      }
      case 'lost': {
        const ship = this.joining(by, lostFit(this.seed, signal.id), camp, t);
        return this.tell(by, `Its engines are running again. The ${FITS[ship.fit].name} is yours.`, { system: signal.base, tone: 'good', log: true });
      }
      case 'muster': {
        const stock = { ore: MUSTER_STOCK, fuel: MUSTER_STOCK, food: MUSTER_STOCK };
        this.earn(by, MUSTER_CREDITS, t);
        this.gatherStock(by, stock, t);
        this.record('discovery', `${this.nameOf(by)} broke a raider muster near ${near}.`, signal.base, by);
        return this.tell(by, `The den is destroyed. What they had hoarded is yours: ${MUSTER_CREDITS} credits, and ${stockWords(stock)}.`, { system: signal.base, tone: 'good', log: true });
      }
      case 'remnant': {
        const account = this.accounts.get(by)!;
        const credits = REMNANT.credits * (tended ? TENDER_SALVAGE : 1);
        account.renown += REMNANT.renown;
        this.earn(by, credits, t);
        return this.tell(by, `Recovered from the Tide: ${credits} credits${tended ? ', twice as much with a tender there' : ''}, and ${REMNANT.renown} Renown.`, { system: signal.base, tone: 'good', log: true });
      }
    }
  }

  /** Sends each player watching a system what they see of its field. */
  private sendFields(): void {
    for (const [playerId, systems] of this.sighted) {
      for (const system of [...systems]) {
        const watches = this.watches(playerId, system);
        if (watches && this.present(playerId, system)) continue;
        systems.delete(system);
        if (watches) this.onUnseen(playerId, system);
      }
      if (systems.size === 0) this.sighted.delete(playerId);
    }
    for (const [playerId, system] of this.watching()) {
      const field = this.fields.get(system) ?? this.camps.get(system);
      if (!field || !this.connections.has(playerId) || !this.present(playerId, system)) continue;
      const sighted = this.sighted.get(playerId);
      if (sighted) sighted.add(system);
      else this.sighted.set(playerId, new Set([system]));
      if (isSignal(system)) {
        const view = field.view(playerId, this.charts.get(`${playerId}|${system}`) ?? []);
        // How much there is to find would give away what it is.
        this.onField(system, { ...view, hidden: Math.min(1, view.hidden), ...(field.places.length > 0 && { places: field.places }) }, playerId);
        continue;
      }
      const sensed = this.senses(playerId, system, this.clock);
      if (sensed) this.chart(playerId, system, this.planOf(system).sites.map((site) => site.id));
      this.onField(system, field.view(playerId, this.charts.get(`${playerId}|${system}`) ?? [], this.stance(playerId, system) === 'ally', sensed), playerId);
    }
  }

  /** The whole game state, for a player who has just joined. */
  snapshot(): { battlefields: Battlefield[]; map: number; season: Season | null; signals: Signal[]; governors: Governor[]; wild: Wild[];  players: Player[]; ships: Ship[]; builds: Build[]; holdings: Holding[]; rifts: Rift[]; tide: Tide; relics: Relic[]; chronicle: ChronicleEntry[]; natives: boolean; dangers: boolean; dispatches: boolean; prototypes: boolean; pleas: Plea[]; wardens: Wardens[]; raiders: Raiders[]; unrest: Unrest[]; works: Works[]; greats: GreatWork[]; freighters: Freighter[]; riggers: Rigger[]; piles: Pile[] } {
    return {
      map: this.seed,
      season: this.story && structuredClone(this.story.season),
      signals: [...this.signals.values()].map(publicSignal),
      governors: [...this.governors.values()].map((governor) => structuredClone(governor)),
      freighters: [...this.freighters.values()].map((freighter) => structuredClone(freighter)),
      riggers: [...this.riggers.values()].map((rigger) => structuredClone(rigger)),
      piles: [...this.piles.values()].map((pile) => structuredClone(pile)),
      works: [...this.works.values()].map((works) => structuredClone(works)),
      greats: [...this.greats.values()].map((great) => structuredClone(great)),
      natives: this.natives,
      dangers: this.dangers,
      dispatches: this.dispatches,
      prototypes: this.prototypes,
      pleas: [...this.pleas.values()].map((plea) => structuredClone(plea)),
      wild: [...this.wild.values()].map((wild) => ({ ...wild })),
      wardens: this.natives ? [...new Set([...this.wardensLeft.keys(), ...this.starving.keys()])].map((system) => this.wardensOf(system)) : [],
      raiders: this.natives ? [...new Set([...this.outskirts.keys(), ...this.hungry.keys()])].map((system) => this.raidersOf(system)) : [],
      unrest: [...this.unrest.keys()].map((system) => this.unrestOf(system)),
      battlefields: [...this.battlefields.values()].map((field) => structuredClone(field)),
      relics: [...this.relics.values()].map((relic) => structuredClone(relic)),
      chronicle: this.chronicle.slice(-CHRONICLE_SENT),
      tide: this.openTide(),
      rifts: [...this.rifts.values()].map(publicRift),
      players: [...this.accounts.values()].map((account) => this.player(account)),
      ships: [...this.ships.values()],
      builds: [...this.builds.values()],
      holdings: [...this.holdings.keys()].map((system) => this.holding(system)),
    };
  }

  /**
   * Plays out everything due by `now`, oldest first, so that what happened
   * does not depend on how often this is called.
   */
  private advance(now: number): void {
    for (;;) {
      let run: (() => void) | null = null;
      let dueAt = Infinity;
      for (const ship of this.ships.values()) {
        const at = ship.journey ? ship.journey.stops[(ship.journey.passed ?? 0) + 1]!.at : ship.claim ? ship.claim.doneAt : Infinity;
        if (at > now || at >= dueAt) continue;
        dueAt = at;
        run = () => {
          if (!ship.journey) this.completeClaim(ship, at);
          else if ((ship.journey.passed ?? 0) + 2 < ship.journey.stops.length) this.pass(this.convoyOf(ship), at);
          else this.arrive(this.convoyOf(ship), at);
        };
      }
      // After any ships that are due, so that those flying with one deal first with whatever is in its way.
      for (const freighter of this.freighters.values()) {
        const at = freighter.journey ? freighter.journey.stops[(freighter.journey.passed ?? 0) + 1]!.at : freighter.until;
        if (at > now || at >= dueAt) continue;
        dueAt = at;
        run = () => this.tendFreighter(freighter, at);
      }
      for (const rigger of this.riggers.values()) {
        const at = rigger.journey?.stops.at(-1)!.at ?? Infinity;
        if (at > now || at >= dueAt) continue;
        dueAt = at;
        run = () => {
          rigger.at = rigger.journey!.stops.at(-1)!.id;
          rigger.journey = null;
          this.changedRigger(rigger);
        };
      }
      for (const build of this.builds.values()) {
        // One that has had to wait is finished the moment nothing stops it.
        const at = Math.max(build.doneAt, this.clock);
        // Those queued behind it come after it, however late it is.
        if (this.queueOf(build.owner, build.at).find((other) => sameYard(other, build)) !== build) continue;
        if (at > now || at >= dueAt || this.dark.has(build.at) || this.contested(build.owner, build.at) || (build.fit === 'flagship' && !this.yardWorks(build.at))) continue;
        dueAt = at;
        run = () => this.completeBuild(build);
      }
      for (const rift of this.rifts.values()) {
        const next = rift.queue[rift.done];
        if (!next || next.at > now || next.at >= dueAt) continue;
        dueAt = next.at;
        run = () => this.frontArrives(rift, next.system, next.at);
      }
      for (const signal of this.signals.values()) {
        if (signal.until > now || signal.until >= dueAt) continue;
        dueAt = signal.until;
        run = () => this.fade(signal);
      }
      for (const governor of this.governors.values()) {
        const at = Math.min(governor.leavesAt ?? Infinity, governor.dilemma?.until ?? Infinity);
        if (at > now || at >= dueAt) continue;
        dueAt = at;
        run = () => (governor.leavesAt === at ? this.breakAway(governor, at) : this.ignored(governor, at));
      }
      for (const account of this.accounts.values()) {
        const turn = this.nextShortage(account);
        // One that was due before anyone counted happens now.
        const at = Math.max(turn?.at ?? Infinity, this.clock);
        if (!turn || at > now || at >= dueAt) continue;
        dueAt = at;
        run = () => this.setShort(account, turn.resource, turn.short, at);
      }
      if (this.dangers) for (const account of this.accounts.values()) {
        const { patrol, raid, sackDue } = account.troubles;
        if (patrol && !patrol.fighting && patrol.until <= now && patrol.until < dueAt) {
          const at = patrol.until;
          dueAt = at;
          run = () => {
            this.tell(account.id, `The patrol at ${this.placeName(patrol.system)} got no answer, and has turned your ships back.`);
            this.sendBack(account, at);
          };
        }
        const due = Math.max(this.clock, raid ? (raid.here ? raid.until : raid.comesAt) : sackDue);
        if (due > now || due >= dueAt) continue;
        dueAt = due;
        run = () => this.tendRaid(account, due);
      }
      for (const plea of this.pleas.values()) {
        const at = plea.here ? plea.until : plea.comesAt;
        if (at > now || at >= dueAt) continue;
        dueAt = at;
        run = () => this.tendPlea(plea, at);
      }
      for (const sequel of this.sequels.values()) {
        const at = Math.max(this.clock, sequel.at);
        if (at > now || at >= dueAt) continue;
        dueAt = at;
        run = () => this.hearBack(sequel, at);
      }
      if (this.pleaDue <= now && this.pleaDue < dueAt) {
        const at = this.pleaDue;
        dueAt = at;
        run = () => this.cryOut(at);
      }
      if (this.signalDue <= now && this.signalDue < dueAt) {
        const at = this.signalDue;
        dueAt = at;
        run = () => this.pickUp(at);
      }
      const tide = this.nextOfTide();
      if (tide.at <= now && tide.at < dueAt) {
        dueAt = tide.at;
        run = tide.run;
      }
      const crossing = this.nextCrossing(Math.min(now, dueAt));
      if (crossing && crossing.at < dueAt) {
        dueAt = crossing.at;
        run = () => this.cross(crossing.first, crossing.second, crossing.at);
      }
      const meeting = this.nextMeeting(Math.min(now, dueAt));
      if (meeting && meeting.at < dueAt) {
        dueAt = meeting.at;
        run = () => this.meet(meeting.freighter, meeting.ship, meeting.at);
      }
      // Reserves running out. On a tie this goes first, so that a system's
      // holder is never counted as paid past the moment it went dark.
      for (const [system, at] of this.darkAt) {
        if (at > now || at > dueAt || this.dark.has(system)) continue;
        dueAt = at;
        run = () => this.goDark(system, at);
      }
      if (!run) break;
      this.caughtUp.events++;
      this.caughtUp.since = Math.min(this.caughtUp.since, dueAt);
      this.clock = dueAt;
      run();
      this.settle(dueAt);
    }
    this.clock = now;
  }

  /** Works out afresh whatever depends on what has just changed: ships being built, then claims, then relief, then supply. */
  private settle(t: number): void {
    this.settleBuilds(t);
    if (this.claimsStale) this.settleClaims(t);
    if (this.reliefStale) this.dispatchRelief(t);
    // Lighting up a system with batteries can open the way to more; each time round lights at least one.
    while (this.supplyStale) this.resupply(t);
    if (this.freightStale) this.settleFreight(t);
    if (this.rigsStale) this.settleRiggers(t);
    while (this.supplyStale) this.resupply(t);
    this.reckonRulers(t);
    this.settleUpkeep(t);
    // Nobody is left to ask for help where somebody has taken the system.
    for (const { system } of [...this.pleas.values()]) if (!this.peopleAt(system)) this.endPlea(system);
    for (const account of this.accounts.values()) {
      const { patrol, raid } = account.troubles;
      // A patrol goes its way once those it stopped have, one way or another.
      if (patrol && this.stoppedBy(patrol).length === 0) this.endPatrol(account);
      if (raid && this.holdings.get(raid.system) !== account.id) this.endRaid(account);
    }
  }

  /** A ship is finished: it docks where it was built. */
  private completeBuild(build: Build): void {
    this.dropBuild(build);
    const { id, owner, at, fit } = build;
    // One that was held up kept those behind it waiting.
    this.reflow(owner, at, this.clock, build);
    if (fit === 'rigger') {
      this.giveRigger(owner, at);
      return this.tell(owner, `Your new Rigger is ready at ${this.placeName(at)}.`, { system: at, tone: 'good' });
    }
    this.changed({ id, owner, at, journey: null, claim: null, order: { kind: 'guard' }, fit });
    this.tell(owner, `Your new ${FITS[fit].name} is ready at ${this.placeName(at)}.`, { system: at, tone: 'good' });
    if (fit === 'flagship') this.record('great', `${this.nameOf(owner)} launched a flagship at ${this.placeName(at)}.`, at, owner);
  }

  /**
   * Has the ships a player has queued at a system start as soon as they can,
   * after `gone` has left the queue. Whatever is under way goes on as it is.
   */
  private reflow(owner: string, at: string, t: number, gone: Build): void {
    const queue = this.queueOf(owner, at).filter((build) => sameYard(build, gone));
    // One held up by enemies is not done when it was to be, and whatever was to follow it has not begun.
    const waits = (build: Build) => build.startedAt > t || [...queue, gone].some((other) => other !== build && other.doneAt <= build.startedAt);
    const waiting = queue.filter(waits);
    const done = queue.filter((build) => !waiting.includes(build)).map((build) => Math.max(t, build.doneAt));
    for (const build of waiting) {
      const startedAt = yardFree(t, done);
      const late = startedAt - build.startedAt;
      if (late !== 0) {
        build.startedAt += late;
        build.doneAt += late;
        this.store.saveBuild(build);
        this.touched.builds.add(build.id);
      }
      done.push(build.doneAt);
    }
  }

  private dropBuild(build: Build): void {
    this.builds.delete(build.id);
    this.store.deleteBuild(build.id);
    this.touched.builds.delete(build.id);
    this.touched.unbuilt.push(build.id);
  }

  /** Ships being built are lost with the system: when it is taken, or its holder or people are no longer friends of their owner. */
  private settleBuilds(t: number): void {
    // Once the enemy has gone, ships can be cancelled freely again.
    for (const build of this.builds.values()) {
      if (!build.locked || this.enemiesAt(build.owner, build.at, t)) continue;
      build.locked = false;
      this.store.saveBuild(build);
      this.touched.builds.add(build.id);
    }
    for (const { id, owner, at } of [...this.builds.values()]) {
      const holder = this.holdings.get(at);
      if (!this.builds.has(id) || this.lairs.get(at) === owner || (holder !== undefined ? !this.hostile(holder, owner, at, t) : this.stance(owner, at) === 'ally')) continue;
      const lost = this.queueOf(owner, at);
      for (const build of lost) this.dropBuild(build);
      this.tell(owner, `You can no longer build at ${this.placeName(at)}. ${lost.length === 1 ? `The ${FITS[lost[0]!.fit].name} being built there is lost.` : `The ${lost.length} ships ordered there are lost.`}`, { system: at, tone: 'bad', log: true });
      this.relaunch(t, owner);
    }
  }

  /**
   * Nobody takes a system while an enemy's ship is there too: claims stop when
   * one docks, and start afresh for whoever is left when it is gone. Without
   * natives this cannot arise, as enemies meeting at a system destroy each other.
   */
  private settleClaims(t: number): void {
    this.claimsStale = false;
    if (!this.natives) return;
    const docked = [...this.ships.values()].filter((ship) => !ship.journey);
    // All that must stop do so first, so that a fleetmate can take over from one that has.
    for (const ship of docked) {
      if (!ship.claim || !(this.hasRisen(ship.at) || this.barred(ship.owner, ship.at) || this.roaming(ship) || this.heldOff(ship.owner, ship.at, t) || this.contested(ship.owner, ship.at, t))) continue;
      ship.claim = null;
      this.changed(ship);
    }
    for (const ship of docked) {
      if (ship.claim) continue;
      this.beginClaim(ship, t);
      if (ship.claim) this.changed(ship);
    }
    // Those changes are to claims alone, which this has just settled.
    this.claimsStale = false;
  }

  /** Whether a docked ship is out in its system's outskirts, where it neither holds the system nor takes it. */
  private roaming(ship: Ship): boolean {
    return this.fields.get(ship.at)?.outside(ship.id) ?? false;
  }

  /** Whether a ship hostile to a player is at a system, whatever it is doing there: also one held off by batteries, or out in the outskirts. */
  private enemiesAt(playerId: string, system: string, t = this.clock): boolean {
    return this.dockedAt(system).some((ship) => this.hostile(ship.owner, playerId, system, t) && !this.hiddenFrom(playerId, ship.owner, system));
  }

  /** Whether a ship hostile to a player is docked at a system, and neither off in its outskirts nor held off by its batteries. */
  private contested(playerId: string, system: string, t = this.clock): boolean {
    return this.dockedAt(system).some((ship) => this.hostile(ship.owner, playerId, system, t) && !this.roaming(ship) && !this.heldOff(ship.owner, system, t) && !this.hiddenFrom(playerId, ship.owner, system));
  }

  /** The Tide that follows one ending at `t`. In a game without Tides, one that never comes. */
  private nextTide(n: number, t: number, last: Tide['last']): Tide {
    const { calm, warning, byPlay } = this.rhythm;
    const [tremorAt, startAt] = this.tideOff ? [Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER] : [t + calm, t + calm + warning];
    const { still, met, ripples, strikes = [], count, taken = 0 } = this.tide ?? {};
    return {
      n, origin: null, tremorAt, startAt, last,
      ...(count !== undefined && { count: Math.max(0, count - taken) }),
      // A ripple goes on whatever the Tide does.
      strikes: strikes.filter((strike) => strike.from !== undefined && strike.outcome === null),
      ...(this.tideStrength !== 1 && { strength: this.tideStrength }), ...(byPlay && { byPlay }),
      ...(still !== undefined && { still }), ...(met && { met }), ...(ripples && { ripples }),
    };
  }

  /** The Tide as everyone may see it. */
  private openTide(): Tide {
    const { foreseen: _, met: __, ripples: ___, taken: ____, asked: _____, ...tide } = structuredClone(this.tide);
    return tide;
  }

  // --- A Tide that keeps time by play ---

  /** Its clock stands still from `t`, as nobody is playing. A fight that has begun goes on. */
  private restTide(t: number): void {
    if (!this.rhythm.byPlay || this.tideOff || this.tide.still !== undefined) return;
    this.tide.still = t;
    this.changeTide();
  }

  /** Its clock goes on at `t`: whatever was to come comes that much later. */
  private wakeTide(t: number): void {
    const { still } = this.tide;
    if (still === undefined) return;
    delete this.tide.still;
    this.delayTide(t - still);
    // Nobody comes back to a fight that is lost before they have seen it.
    for (const strike of this.tide.strikes) if (strike.breakers !== null && strike.outcome === null && !this.live.has(strike.system)) strike.landsAt = Math.max(strike.landsAt, t + Math.min(TIDE_GRACE_MS, this.rhythm.gather));
    this.changeTide();
  }

  /** Whether a Tide has to leave a pilot alone: they are not here, and it has come for them not long ago. */
  private sparedAway(id: string): boolean {
    return this.rhythm.byPlay === true && !this.connections.has(id) && (this.tide.met?.[id] ?? -Infinity) + AWAY_TIDE_MS > this.clock;
  }

  /** Whom the next Tide is drawn to: whoever is playing and has waited for one the longest. */
  private nextInLine(): string | undefined {
    if (!this.rhythm.byPlay) return undefined;
    const met = (id: string) => this.tide.met?.[id] ?? -Infinity;
    return [...this.accounts.values()]
      .filter(({ id, bot }) => !bot && this.connections.has(id) && this.countOf(id) > 0)
      .sort((a, b) => met(a.id) - met(b.id) || a.createdAt - b.createdAt)[0]?.id;
  }

  /** Notes for whom it has come. */
  private meets(id: string): void {
    (this.tide.met ??= {})[id] = this.clock;
    if (this.tide.ripples) delete this.tide.ripples[id];
  }

  /** Sees who has only just begun, and has the first ripple come for them in a while. */
  private watchRipples(t: number): void {
    if (!this.rhythm.byPlay || this.tideOff || !this.natives || this.tide.still !== undefined) return;
    const [least, most] = RIPPLE_SYSTEMS;
    for (const { id, bot, pirate, tally } of this.accounts.values()) {
      if (bot || pirate || !this.connections.has(id) || this.tide.met?.[id] !== undefined || this.tide.ripples?.[id] !== undefined) continue;
      const held = this.countOf(id);
      if (held < least) continue;
      // Whoever has come this far without one knows by now, or finds out from a whole Tide.
      if (held > most || (tally.held ?? 0) > 0) this.meets(id);
      else (this.tide.ripples ??= {})[id] = t + RIPPLE_AFTER_MS;
      this.saveTide();
    }
  }

  /** The first ripple sets out for a pilot, or waits for a better moment. */
  private ripple(id: string, t: number): void {
    delete this.tide.ripples![id];
    const later = () => {
      this.tide.ripples![id] = t + RIPPLE_WARNING_MS;
      this.saveTide();
    };
    const account = this.accounts.get(id);
    if (!account || this.countOf(id) < RIPPLE_SYSTEMS[0]) return this.saveTide();
    if (!this.connections.has(id) || this.tide.origin !== null || this.tide.tremorAt - t < RIPPLE_CLEAR_MS) return later();
    // Never the capital, and the nearest to it, so that there is time to be there.
    const near = tideRegion(this.graph, account.capital ?? [...this.holdings].find(([, owner]) => owner === id)![0]);
    const target = near.find(({ system }) => this.holdings.get(system) === id && system !== account.capital && !this.dark.has(system) && !this.sackAt(system) && !this.enemiesAt(id, system, t) && !this.unrest.has(system))?.system;
    if (target === undefined) return later();
    const wide = tideRegion(this.graph, target).filter(({ system }) => !this.holdings.has(system));
    const from = (wide[Math.min(5, wide.length - 1)] ?? { system: target }).system;
    const gathersAt = t + RIPPLE_WARNING_MS;
    this.meets(id);
    this.tide.strikes.push({ system: target, from, gathersAt, landsAt: gathersAt + RIPPLE_GATHER_MS, breakers: null, outcome: null });
    this.changeTide();
  }

  /** The breaker of a first ripple has got through. It takes one thing that was built there, and goes. The system stays whose it was. */
  private carryOff(strike: Strike, t: number): void {
    const { system } = strike;
    const holder = this.holdings.get(system)!;
    const works = this.worksAt(system);
    const taken = works.filter(({ kind, level }) => level > 0 && kind !== 'city' && kind !== 'shipyard').at(-1);
    this.endStrike(strike, 'fell', t);
    if (this.defences.has(system)) {
      this.fields.get(system)?.arm(null, [], []);
      this.setDefence(system, []);
    }
    if (this.works.has(system)) this.changeWorks(system, { works: works.filter((work) => work !== taken), guards: 0 }, t);
    this.reprice(holder, t);
    this.relaunch(t, holder);
    const place = this.placeName(system);
    this.tell(holder, taken
      ? `Nothing stopped it at ${place}. The breaker took your ${WORK_INFO[taken.kind].name.toLowerCase()} apart, sorted the pieces by size and towed them away. A whole Tide would have taken the system.`
      : `Nothing stopped it at ${place}. The breaker went over the system from end to end, found nothing to take, and left. A whole Tide would have taken the system.`, { system, tone: 'bad', log: true });
  }

  // --- The observatory: see greatworks.ts in the shared rules ---

  /** Who shares the view of an observatory: whoever holds one that is in action, and everyone who had a real part in it. */
  private seers(): Set<string> {
    const seers = new Set<string>();
    for (const great of this.greats.values()) {
      const holder = this.holdings.get(great.system);
      if (great.kind !== 'observatory' || !greatInAction(great) || holder === undefined || this.dark.has(great.system)) continue;
      seers.add(holder);
      for (const [id, brought] of Object.entries(great.shares ?? {})) if (brought >= SHARE_FROM && this.accounts.has(id)) seers.add(id);
    }
    return seers;
  }

  /** The systems of the lighthouses that shine. */
  private lights(): string[] {
    return [...this.greats.values()].filter((great) => great.kind === 'lighthouse' && greatInAction(great) && this.holdings.has(great.system) && !this.dark.has(great.system)).map(({ system }) => system);
  }

  /** Tells those who share an observatory's view what it sees now: what every signal is, and where the next Tide will come from. */
  private observe(): void {
    const seers = this.seers();
    if (seers.size > 0 && this.tide.origin === null && this.tide.foreseen === undefined && this.tide.tremorAt !== Number.MAX_SAFE_INTEGER) {
      const lit = underLight(this.graph, this.lights());
      const plan = planTide(this.graph, new Map([...this.holdings].filter(([system]) => !lit.has(system))), this.tide.startAt, this.rhythm, this.random, undefined, this.nextInLine());
      if (plan) this.tide.foreseen = { origin: plan.origin, told: [] };
    }
    const seen = this.tide.origin === null ? this.tide.foreseen : undefined;
    const origin = seen?.origin ?? null;
    for (const id of seers) {
      for (const signal of this.signals.values()) if (signal.kind !== 'heart') this.learn(signal, id);
      if (!seen || seen.told.includes(id)) continue;
      seen.told.push(id);
      this.saveTide();
      this.tell(id, `The observatory has seen Tide ${this.tide.n}: it will come from ${this.placeName(seen.origin)}. Only those who helped to build it know before the tremor.`, { system: seen.origin, log: true });
    }
    // Whoever has no part in it any more knows nothing new.
    for (const id of new Set([...seers, ...this.foretold.keys()])) {
      const sees = seers.has(id) ? origin : null;
      if ((this.foretold.get(id) ?? null) === sees) continue;
      if (sees === null) this.foretold.delete(id);
      else this.foretold.set(id, sees);
      this.afterwards(() => this.onForesight(id, sees));
    }
  }

  /** Where a player knows the next Tide will come from, before everyone does. */
  foresightOf(playerId: string): string | null {
    return this.tide.origin === null && this.seers().has(playerId) ? this.tide.foreseen?.origin ?? null : null;
  }

  /** Whether the way the last season ended has done away with the Tide. */
  get tideBroken(): boolean {
    return this.after === 'break';
  }

  /** Changes when the Tide comes, or does away with it (null), and how many breakers come. One on its way comes that much sooner or later. */
  tuneTide(rhythm: TideRhythm | null, strength: number): void {
    const now = this.now();
    this.advance(now);
    this.tideStrength = strength;
    const wasOff = this.tideOff;
    this.tideOff = rhythm === null || this.tideBroken;
    if (rhythm !== null) {
      const before = this.rhythm;
      this.wakeTide(now);
      this.rhythm = rhythm;
      if (!wasOff && this.tide.origin !== null) this.hastenTide(rhythm.warning / before.warning, now);
      else if (!wasOff) {
        this.tide.tremorAt = now + Math.max(0, this.tide.tremorAt - now) * (rhythm.calm / before.calm);
        this.tide.startAt = this.tide.tremorAt + rhythm.warning;
      }
      if (rhythm.byPlay) this.tide.byPlay = true;
      else delete this.tide.byPlay;
    }
    // Whatever it had come for is left alone.
    if (this.tideOff) for (const strike of [...this.tide.strikes, ...(this.tide.overrun ?? [])]) if (strike.outcome === null) this.endStrike(strike, 'passed', now);
    if (this.tideOff !== wasOff) this.tide = this.nextTide(this.tide.n, now, this.tide.last);
    if (this.tideOff) delete this.tide.still;
    else if (!this.anyoneHere()) this.restTide(now);
    if (strength === 1) delete this.tide.strength;
    else this.tide.strength = strength;
    this.changeTide();
    this.finish(now);
  }

  /** Has everything the Tide has yet to do come after a share of the time there was until then. */
  private hastenTide(share: number, t: number): void {
    const at = (due: number) => t + Math.max(0, due - t) * share;
    this.tide.startAt = at(this.tide.startAt);
    if (this.tide.origin === null) this.tide.tremorAt = at(this.tide.tremorAt);
    for (const strike of [...this.tide.strikes, ...(this.tide.overrun ?? [])]) {
      if (strike.outcome !== null || strike.from !== undefined || this.live.has(strike.system)) continue;
      if (strike.breakers === null) strike.gathersAt = at(strike.gathersAt);
      strike.landsAt = at(strike.landsAt);
    }
    this.shiftHidden(at);
  }

  /** Has what the worlds that hide have yet to do come at another time. */
  private shiftHidden(at: (due: number) => number): void {
    for (const world of this.tide.hidden ?? []) {
      if (world.state === null) world.outAt = at(world.outAt);
      if (world.state === null || world.state === 'out') world.passesAt = at(world.passesAt);
      world.litAt = at(world.litAt);
    }
  }

  /** Sends a Tide now, at the pace of the quick game, for an admin who wants to see one. */
  surge(): Outcome {
    const now = this.now();
    this.advance(now);
    // Whoever is here and asks for one means to see it.
    if (this.anyoneHere()) {
      this.stirredAt = now;
      this.wakeTide(now);
    }
    const outcome = ((): Outcome => {
      if (this.tideBroken) return fail('no-story', 'The Tide was broken when the last season ended, so there is none in this one.');
      if (this.tide.origin !== null) {
        // One that still has a long way to come is hurried along.
        if (this.tideHasStruck() || this.tide.startAt - now <= paced(WARNING_MS, this.pace)) return fail('no-story', 'A Tide is on its way already.');
        this.hastenTide(paced(WARNING_MS, this.pace) / (this.tide.startAt - now), now);
        this.changeTide();
        return { ok: true };
      }
      this.tide.startAt = now;
      this.tremor(undefined, { ...rhythmOf(this.pace), most: this.rhythm.most });
      return this.tide.origin === null ? fail('no-story', 'There is nothing for the Tide to come for: nobody holds a system it could reach.') : { ok: true };
    })();
    this.finish(now);
    return outcome;
  }

  /** Whether any of the Tide now out has got where it was going. */
  private tideHasStruck(): boolean {
    return this.tide.strikes.some((strike) => strike.from === undefined && (strike.breakers !== null || strike.outcome !== null));
  }

  /** What the Tide does next, and when. Where it keeps time by play it does nothing while nobody is there. */
  private nextOfTide(): { at: number; run: () => void } {
    const still = this.tide.still !== undefined;
    const next = this.nextInTide(still);
    if (still || !this.rhythm.byPlay || this.tideOff) return next;
    const quiet = Math.max(this.clock, this.stirredAt + TIDE_IDLE_MS);
    return quiet <= next.at ? { at: quiet, run: () => this.restTide(quiet) } : next;
  }

  /** The same, by its own clock. `begun` is for only fights that have. */
  private nextInTide(begun = false): { at: number; run: () => void } {
    let next = { at: Infinity, run: () => {} };
    // While somebody has the Heart, it comes when they say.
    if (this.tide.origin === null && this.caller() === null && !begun) next = { at: Math.max(this.tide.tremorAt, this.after === 'harness' ? this.clock : 0), run: () => this.tremor() };
    if (!begun) for (const [id, at] of Object.entries(this.tide.ripples ?? {})) if (at < next.at) next = { at, run: () => this.ripple(id, at) };
    for (const strike of this.tide.strikes) {
      if (strike.outcome !== null) continue;
      const live = this.live.get(strike.system);
      if (begun && !live) continue;
      const at = strike.breakers === null ? strike.gathersAt : live ? live.until : strike.landsAt;
      if (at < next.at) next = { at, run: () => (strike.breakers === null ? this.gather(strike, at) : live ? this.settleStrike(strike, at) : this.land(strike, at)) };
    }
    if (!begun) for (const strike of this.tide.overrun ?? []) {
      const at = strike.breakers === null ? strike.gathersAt : strike.landsAt;
      if (strike.outcome === null && at < next.at) next = { at, run: () => (strike.breakers === null ? this.reach(strike, at) : this.overrun(strike, at)) };
    }
    if (!begun) for (const world of this.tide.hidden ?? []) {
      const at = world.state === null ? world.outAt : world.state === 'out' ? world.passesAt : world.state === 'past' ? world.litAt : Infinity;
      if (at < next.at) next = { at, run: () => (world.state === null ? this.putOut(world) : world.state === 'out' ? this.goBy(world, at) : this.relight(world, at)) };
    }
    return next;
  }

  private changeTide(): void {
    this.saveTide();
    this.tideChanged = true;
  }

  /** Saves the Tide, with what must be remembered of fights that a restart would cut short. */
  private saveTide(): void {
    const fights: TideFight[] = [];
    for (const { system, outcome } of [...this.tide.strikes, ...(this.tide.overrun ?? [])]) {
      const stood = this.live.get(system)?.stood ?? this.stoodBefore.get(system) ?? null;
      const fallen = [...(this.fallen.get(system) ?? [])];
      const fort = this.shattered.has(system);
      if (outcome === null && (stood || fort || fallen.length > 0)) fights.push({ system, stood, fallen, ...(fort && { fort }) });
    }
    this.store.saveTide(fights.length > 0 ? { ...this.tide, fights } : this.tide);
  }

  /** The batteries to put back if a system holds: those there as a fight begins, and any lost to the Tide in a fight that a restart cut short. */
  private standing(system: string, guns: readonly { hull: number }[]): number[] {
    const now = guns.map((gun) => gun.hull);
    const before = this.stoodBefore.get(system) ?? [];
    this.stoodBefore.delete(system);
    return Array.from({ length: Math.max(now.length, before.length) }, (_, i) => Math.max(now[i] ?? 0, before[i] ?? 0));
  }

  /**
   * Puts off the journeys of ships on patrol or escort duty, and of any flying with them. Returns those ships.
   * None is left with a stop that was due before `t`, however long the save says the server was down: one that
   * was stopped while it caught up can say far too little, and a patrol would fly every round since then at once.
   */
  private keptWaiting(down: number, t: number): Ship[] {
    const waiting = new Set([...this.ships.values()].filter((ship) => ship.journey && (ship.order.kind === 'patrol' || ship.order.kind === 'escort')).flatMap((ship) => this.convoyOf(ship)));
    return [...waiting].filter((ship) => {
      const { stops, passed } = ship.journey!;
      // It cannot have waited since before it set out: the save says only once in a while that the server is running.
      const ms = Math.max(Math.min(down, t - stops[0]!.at), t - stops[(passed ?? 0) + 1]!.at);
      if (ms <= 0) return false;
      ship.journey = { ...ship.journey!, stops: stops.map((stop) => ({ ...stop, at: stop.at + ms })) };
      return true;
    });
  }

  /** The game has stood still for so long. Pilots chose their watches by the clock on their wall, so those stay where they were on it. */
  stoodStill(ms: number): void {
    const cycle = paced(WATCH_CYCLE_MS, this.pace);
    if (Math.round(ms) % cycle === 0) return;
    for (const account of this.accounts.values()) {
      account.watch = (((account.watch - Math.round(ms)) % cycle) + cycle) % cycle;
      this.store.saveAccount(account);
      this.touched.players.add(account.id);
    }
  }

  /** Puts off everything the Tide has yet to do, for when nobody could have been playing. */
  delayTide(ms: number): void {
    if (this.tide.tremorAt === Number.MAX_SAFE_INTEGER) return;
    this.tide.tremorAt += this.tide.origin === null ? ms : 0;
    this.tide.startAt += this.tideHasStruck() ? 0 : ms;
    for (const id of Object.keys(this.tide.ripples ?? {})) this.tide.ripples![id]! += ms;
    for (const strike of [...this.tide.strikes, ...(this.tide.overrun ?? [])]) {
      if (strike.outcome !== null || this.live.has(strike.system)) continue;
      if (strike.breakers === null) strike.gathersAt += ms;
      strike.landsAt += ms;
    }
    this.shiftHidden((due) => due + ms);
    this.changeTide();
  }

  /** The tremor: where the next Tide comes from and what it will strike are decided, and made known. */
  private tremor(called?: string, rhythm = this.rhythm): void {
    this.tide.tremorAt = Math.min(this.tide.tremorAt, this.clock);
    // One that had to wait for whoever had the Heart gives no less warning for it.
    this.tide.startAt = Math.max(this.tide.startAt, this.clock + rhythm.warning);
    const caller = called === undefined ? undefined : this.accounts.get(this.caller()!)!;
    const spare = (owner: string) => caller !== undefined && this.holdings.get(called!) !== owner && (owner === caller.id || caller.allies.includes(owner));
    const lights = this.lights();
    const lit = underLight(this.graph, lights);
    const spared = [...this.holdings.keys()].some((system) => lit.has(system));
    const turned = spared ? ` The light of ${inWords(lights.map((system) => this.placeName(system)))} turns it aside from every system near ${lights.length === 1 ? 'it' : 'them'}.` : '';
    const plan = planTide(this.graph, new Map([...this.holdings].filter(([system, owner]) => !lit.has(system) && !spare(owner) && !this.sparedAway(owner))), this.tide.startAt, rhythm, this.random, called ?? this.tide.foreseen?.origin, called === undefined ? this.nextInLine() : undefined);
    if (!plan) {
      // Nobody holds anything for it to come for.
      if (spared) this.record('tide', `Tide ${this.tide.n} found nothing it could reach.${turned}`, lights[0]!, null);
      this.tide = this.nextTide(this.tide.n, this.clock, this.tide.last);
      return this.changeTide();
    }
    this.tide.origin = plan.origin;
    delete this.tide.foreseen;
    // Those who got away from the last one will not wait for this one.
    for (const wild of [...this.wild.values()]) if (wild.survivors) this.changeWild({ ...wild, survivors: undefined });
    const ripples = this.tide.strikes.filter((strike) => strike.from !== undefined && strike.outcome === null);
    this.tide.strikes = [...plan.strikes.filter(({ system }) => !ripples.some((strike) => strike.system === system)), ...ripples];
    if (this.rhythm.byPlay) for (const { system } of plan.strikes) this.meets(this.holdings.get(system)!);
    const { overrun, hidden } = this.inItsWay(plan, rhythm.gather, lit);
    if (overrun.length > 0) this.tide.overrun = overrun;
    if (hidden.length > 0) this.tide.hidden = hidden;
    this.changeTide();
    const places = plan.strikes.map((strike) => this.placeName(strike.system));
    const way = overrun.length === 0 ? '' : ` ${inWords(overrun.map((strike) => this.placeName(strike.system)))} ${overrun.length === 1 ? 'lies' : 'lie'} in its way.`;
    this.record('tide', `${caller ? `${caller.name} has called the Tide. ` : ''}A tremor at ${this.placeName(plan.origin)}: Tide ${this.tide.n} gathers there, and will strike ${places.length > 6 ? `${places.slice(0, 5).join(', ')} and ${places.length - 5} other systems` : inWords(places)}.${way}${turned}`, plan.origin, null);
  }

  // The free worlds it takes on its way: see planOverrun.

  /** Whether the Tide could have a free world: its people are there, whole and well, they are nobody's allies, and nothing about it matters to anybody. */
  private mayFall(system: string): boolean {
    if (this.peopleAt(system) === null || this.wardensAt(system) < this.population.get(system)!.wardens || system === this.story?.season.home) return false;
    if (this.lairs.has(system) || this.unrest.has(system) || this.greats.has(system)) return false;
    if ([...this.relics.values()].some((relic) => relic.at === system)) return false;
    return ![...this.trust.keys()].some((id) => this.accounts.has(id) && this.stance(id, system) === 'ally');
  }

  /**
   * The free worlds a Tide will take on its way, and those that hide from it.
   * What somebody has begun to win over is left alone, by friendship or by
   * force. So are those meant for new pilots: what only one warden guards, and
   * the best places to start.
   */
  private inItsWay(plan: { origin: string; strikes: readonly Strike[] }, gather: number, lit: ReadonlySet<string>): { overrun: Strike[]; hidden: Hidden[] } {
    if (!this.natives) return { overrun: [], hidden: [] };
    const wild = [...this.wild.values()].filter(({ taken }) => !taken).length;
    const may = this.withinReach(lit);
    return {
      overrun: planOverrun(this.graph, plan, this.clock, gather, Math.floor(this.graph.ids.length * WILD_SHARE) - wild, (system) => !hides(this.seed, system) && may(system)),
      hidden: planHidden(this.graph, plan, this.clock, gather, (system) => hides(this.seed, system) && may(system)),
    };
  }

  /** Which free worlds the Tide would take if it came by them, and saw them. */
  private withinReach(lit: ReadonlySet<string>): (system: string) => boolean {
    const homes = new Set(this.starts.slice(0, 3).flat());
    const known = new Set([...this.trust].flatMap(([id, trusts]) => (this.accounts.has(id) ? [...trusts].flatMap(([system, trust]) => (trust > 0 ? [system] : [])) : [])));
    return (system) => !this.foughtFor(system) && !known.has(system) && !lit.has(system) && !homes.has(system) && !this.pleas.has(system) && !isBeginners(this.seed, this.systems.get(system)!) && this.mayFall(system);
  }

  /** Whether somebody has begun to take a free system by force: raiders of its are down, its den is gone, or its wardens are being starved out. */
  private foughtFor(system: string): boolean {
    const { downed = [], rescuer = null } = this.outskirts.get(system) ?? {};
    return downed.length > 0 || rescuer !== null || this.starving.has(system);
  }

  // The worlds that hide from it: see lamps.ts.

  /** One puts out its lamps. Whoever has ships there is asked to go. */
  private putOut(world: Hidden): void {
    world.state = 'out';
    for (const id of new Set(this.dockedAt(world.system).map((ship) => ship.owner))) this.askToGo(id, world.system);
    this.changeTide();
  }

  /** Somebody on a dark world asks a pilot to take their ships away, once. */
  private askToGo(playerId: string, system: string): void {
    const world = hiddenAt(this.tide, system);
    const account = this.accounts.get(playerId);
    if (world?.state !== 'out' || !account || account.bot) return;
    const asked = ((this.tide.asked ??= {})[system] ??= []);
    if (asked.includes(playerId)) return;
    asked.push(playerId);
    this.saveTide();
    const place = this.placeName(system);
    const text = darkPlea(this.seed, system, this.tide.n, this.stance(playerId, system) === 'enemy');
    this.afterwards(() => this.onVoice(playerId, { from: `${place}, in the dark`, who: 'A voice, very quiet', text, system }));
    this.keepNews(playerId, `A voice at ${place}: ${text}`, { system, log: true });
  }

  /** The Tide gets to a world that hides. It goes by, unless there are ships: a ship is a light. */
  private goBy(world: Hidden, t: number): void {
    const { system } = world;
    const there = [...new Set(this.dockedAt(system).map((ship) => ship.owner))].filter((id) => this.accounts.has(id));
    // Whoever was asked to go and has is remembered for it.
    const { asked } = this.tide;
    if (asked?.[system]) asked[system] = asked[system].filter((id) => !there.includes(id));
    world.state = 'past';
    if (there.length > 0 && !this.foughtFor(system) && !this.pleas.has(system) && this.mayFall(system)) {
      const gather = world.litAt - world.passesAt;
      const gathersAt = t + Math.round(gather / 3);
      world.state = 'seen';
      (this.tide.overrun ??= []).push({ system, gathersAt, landsAt: gathersAt + gather, breakers: null, outcome: null });
      const place = this.placeName(system);
      for (const id of there) this.tell(id, `The Tide was going by ${place}. Then it saw your ships.`, { system, tone: 'bad', log: true });
      this.record('tide', `Every lamp at ${place} was out, but ${inWords(there.map((id) => this.nameOf(id)))} had ships there. The Tide has turned toward it.`, system, there[0]!);
    }
    this.changeTide();
  }

  /** It has gone, and the lamps are lit again. Those who left when they were asked to have earned something by it. */
  private relight({ system, state }: Hidden, t: number): void {
    this.tide.hidden = this.tide.hidden!.filter((world) => world.system !== system);
    if (this.tide.hidden.length === 0) delete this.tide.hidden;
    // If all of it is over before it got there, only those who have gone by now did.
    const asked = (this.tide.asked?.[system] ?? []).filter((id) => state === 'past' || !this.dockedAt(system).some((ship) => ship.owner === id));
    delete this.tide.asked?.[system];
    for (const id of this.peopleAt(system) ? asked : []) {
      if (this.accounts.has(id)) this.tell(id, `The lamps are lit again at ${this.placeName(system)}. They saw you go.${this.addTrust(id, system, LEFT_TRUST, t)}`, { system, tone: 'good', log: true });
    }
    this.changeTide();
  }

  /** The Tide gets to a free world. Its breakers keep to the outskirts, and leave alone whoever does not come near them. */
  private reach(strike: Strike, t: number): void {
    const { system } = strike;
    if (!this.mayFall(system)) return this.endStrike(strike, 'passed', t);
    strike.breakers = breakersForWorld(this.tierOf.get(system) ?? 4, this.after === 'leave', this.tideStrength);
    this.fallen.delete(system);
    const wild = this.wild.get(system);
    if (wild && wild.breakers > 0) this.changeWild({ ...wild, breakers: 0 });
    this.changeTide();
  }

  /** Nobody stopped it: a free world goes dark. Its wardens turn, and ships that are there are left alone. */
  private overrun(strike: Strike, t: number): void {
    const { system } = strike;
    if (!this.mayFall(system)) return this.endStrike(strike, 'passed', t);
    const { pays, wardens } = this.population.get(system)!;
    if (this.pleas.has(system)) this.endPlea(system);
    this.help.delete(system);
    this.relent(system);
    this.changeWild({ system, tide: this.tide.n, worth: wreckWorth(pays, 0) + (this.wild.get(system)?.worth ?? 0), breakers: Math.min(MAX_STAYING, strike.breakers!), taken: false });
    this.setWardens(system, wardens);
    this.afresh(system, t);
    this.repriceFriends(system, t);
    this.supplyStale = this.claimsStale = true;
    const place = this.placeName(system);
    for (const id of new Set(this.dockedAt(system).map((ship) => ship.owner))) this.tell(id, `The Tide has taken ${place}. It left your ships alone, but the wardens have turned.`, { system, tone: 'bad', log: true });
    this.record('tide', `${place} has gone dark: the Tide took it on its way.`, system, null);
    this.endStrike(strike, 'fell', t);
  }

  /** Breakers have been destroyed at a free world, by these players, and so many are left. With none left it is saved, and its people know by whom. */
  private stood(strike: Strike, left: number, by: readonly string[], t: number): void {
    const { system } = strike;
    const who = new Set([...(this.fallen.get(system) ?? []), ...by]);
    this.fallen.set(system, who);
    strike.breakers = left;
    if (left > 0) return this.changeTide();
    const place = this.placeName(system);
    const worth = Math.ceil(this.renownAt(system) * HELPER_RENOWN);
    const saviours = [...who].flatMap((id) => this.accounts.get(id) ?? []);
    for (const account of saviours) {
      const gain = this.reward(account, worth);
      this.count(account.id, 'saved');
      this.characters.heard('rescue', account.id, t, system);
      this.tell(account.id, `${place} is saved, and you earned ${gain} Renown.${this.addTrust(account.id, system, PLEA_TRUST, t, true)}`, { system, tone: 'good', log: true });
    }
    if (saviours.length > 0) this.record('tide', `${inWords(saviours.map(({ name }) => name))} saved ${place} from the Tide.`, system, saviours[0]!.id);
    this.endStrike(strike, 'held', t);
  }

  /** What holding a system against the Tide is worth. */
  private renownAt(system: string): number {
    return (RENOWN_BY_TIER[this.tierOf.get(system) ?? 0] ?? 0) * (this.after === 'leave' ? FIERCE_RENOWN : 1);
  }

  /** Gives somebody Renown for standing up to the Tide, and returns how much. `whole` says whether it counts towards winning this one. */
  private reward(account: Account, renown: number, whole = true): number {
    const gain = this.wields(account.id, 'crown') ? Math.ceil(renown * CROWN_RENOWN) : renown;
    account.renown += gain;
    if (whole) account.tideRenown += gain;
    this.store.saveAccount(account);
    this.touched.players.add(account.id);
    return gain;
  }

  /** Breakers gather in the outskirts of a system the Tide strikes, as many as its holder's reach has drawn. */
  private gather(strike: Strike, t: number): void {
    const { system } = strike;
    const holder = this.holdings.get(system);
    if (holder === undefined) return this.endStrike(strike, 'passed', t);
    // The Anchor turns the Tide away from the system it rests at, while that is supplied, and thins it elsewhere.
    const anchored = this.wields(holder, 'anchor');
    if (anchored && this.relics.get('anchor')!.at === system) return this.endStrike(strike, 'passed', t);
    if (this.hasAwake(holder, 'anchor') && this.relics.get('anchor')!.awake!.at === system) return this.endStrike(strike, 'passed', t);
    strike.breakers = strike.from !== undefined ? 1 : breakersFor([...this.holdings.values()].filter((owner) => owner === holder).length, anchored, this.after === 'leave', this.tideStrength);
    this.fallen.delete(system);
    // Any that stayed behind from an earlier Tide are among them.
    const wild = this.wild.get(system);
    if (wild && wild.breakers > 0) this.changeWild({ ...wild, breakers: 0 });
    this.reliefStale = true;
    this.changeTide();
  }

  /** The ships that defend a system: its holder's and their allies'. */
  private defendersOf(system: string, t: number): Ship[] {
    const holder = this.holdings.get(system);
    return holder === undefined ? [] : this.dockedAt(system).filter((ship) => !this.hostile(ship.owner, holder, system, t));
  }

  /** Breakers come in. If someone who defends the system is watching it is fought out there; if not it is settled at once. */
  private land(strike: Strike, t: number): void {
    const { system } = strike;
    if (!this.holdings.has(system)) return this.endStrike(strike, 'passed', t);
    if (!this.defended(system, t) || !this.attended(system, t)) return this.settleStrike(strike, t);
    this.live.set(system, { until: t + LANDFALL_LIMIT_MS, stood: this.standing(system, this.gunsAt(system)) });
    this.saveTide();
  }

  // Pleas: see pleas.ts for what they are.

  private pleaGap(): number {
    return paced(PLEA_GAP.soonest + this.random() * (PLEA_GAP.latest - PLEA_GAP.soonest), this.pace);
  }

  /** What raiders who are at a system now have come for, if it is what its own people have. */
  private pleaHere(system: string): Plea | null {
    const plea = this.pleas.get(system);
    return plea?.here ? plea : null;
  }

  private changedPlea(plea: Plea): void {
    this.pleas.set(plea.system, plea);
    this.store.savePlea(plea);
    this.touched.pleas.add(plea.system);
  }

  private endPlea(system: string): void {
    this.pleas.delete(system);
    this.store.deletePlea(system);
    this.touched.pleas.delete(system);
    this.touched.answered.push(system);
  }

  /** It is time a people near somebody who is playing had to ask for help. There may be none who could be raided. */
  private cryOut(t: number): void {
    this.pleaDue = t + this.pleaGap();
    const pilots = [...this.accounts.values()].filter(({ id, bot, pirate }) => !bot && !pirate && this.connections.has(id) && this.countOf(id) >= PLEA_FROM);
    if (pilots.length === 0 || this.pleas.size >= mostPleas(pilots.length)) return;
    const { id } = pilots[Math.floor(this.random() * pilots.length)]!;
    const steps = new Map([...this.holdings].filter(([, holder]) => holder === id).map(([system]) => [system, 0]));
    for (const [system, step] of steps) {
      if (step >= PLEA_STEPS) continue;
      for (const { to } of this.graph.edges[this.graph.index.get(system)!]!) if (!steps.has(this.graph.ids[to]!)) steps.set(this.graph.ids[to]!, step + 1);
    }
    const could = [...steps.keys()].flatMap((system) => {
      const people = this.peopleAt(system);
      const stance = this.stance(id, system);
      if (!people || stance === 'enemy' || this.pleas.has(system) || this.raidAt(system) || this.hasRisen(system) || this.help.has(system) || overrunOn(this.tide, system) || hiddenAt(this.tide, system)) return [];
      // Nobody asks for help while they are being attacked.
      if (this.dockedAt(system).some((ship) => this.stance(ship.owner, system) === 'enemy')) return [];
      const dens = this.densBy(system);
      return dens.length === 0 ? [] : [{ system, dens, weight: temptation(people.craft) * (stance === 'ally' ? 2 : 1) }];
    });
    let luck = this.random() * could.reduce((sum, { weight }) => sum + weight, 0);
    const chosen = could.find(({ weight }) => (luck -= weight) < 0);
    if (!chosen) return;
    const { system, dens } = chosen;
    const comesAt = t + paced(PLEA_WARNING_MS, this.pace);
    const band = gatherBand(pleaStrength(this.wardensAt(system), this.reachOf(id, this.systems.get(system)!), this.random), this.countOf(id), this.random, { further: this.reachOf(id, this.systems.get(system)!) });
    this.changedPlea({ system, from: dens[Math.floor(this.random() * dens.length)]!, band, comesAt, until: comesAt + paced(PLEA_MS, this.pace) });
  }

  /** The raiders a people asked for help against get there, or have had time for what they came for. */
  private tendPlea(plea: Plea, t: number): void {
    const { system } = plea;
    if (!plea.here) {
      if (this.raidAt(system)) return this.endPlea(system);
      plea.here = true;
      return this.changedPlea(plea);
    }
    // They need longer while somebody is there fighting them for it.
    const helpers = this.helpersAt(system);
    if (t < plea.comesAt + paced(PLEA_MS, this.pace) + LANDFALL_LIMIT_MS && this.watching().some(([id, watched]) => watched === system && helpers.some((ship) => ship.owner === id))) {
      plea.until = t + 1000;
      return this.changedPlea(plea);
    }
    this.settlePlea(plea, t);
  }

  /** Ships docked with a people that would fight for them. Pirates have a truce with whoever comes. */
  private helpersAt(system: string): Ship[] {
    return this.dockedAt(system).filter((ship) => !this.pirates.has(ship.owner) && !this.roaming(ship) && this.stance(ship.owner, system) !== 'enemy');
  }

  /** The raiders who have come for what a people have, and everything that would fight them. */
  private bandAt({ system, band }: Plea): Fighter[] {
    const here = this.fields.get(system)?.waylaying ?? [];
    return band.map((fit, i) => ({ id: `h${i}`, fit, hull: here.length === band.length ? here[i]!.hull : RAIDERS[fit].hull }));
  }
  private keepersOf(system: string, t: number): Fighter[] {
    return [...this.helpersAt(system).map((ship) => ({ id: ship.id, fit: ship.fit, hull: this.hullAt(ship, t) })), ...Array.from({ length: this.wardensAt(system) }, (_, i): Fighter => ({ id: `w${i}`, fit: this.wardenKind.get(system)!, hull: WARDENS[this.wardenKind.get(system)!].hull }))];
  }

  /** Works out at once how whoever is there does against them. By themselves the wardens never keep them off, and never die of it. */
  private settlePlea(plea: Plea, t: number, chosen?: string): void {
    const { system, band } = plea;
    const ships = this.helpersAt(system);
    if (ships.length === 0) return this.robbed(plea, t);
    const at = this.fields.get(system)?.waylaying ?? [];
    const { left, a, b } = defend(this.bandAt(plea), this.keepersOf(system, t));
    this.tallyUp(system, ships.filter(({ id }) => !left.has(id)), a.lost, 'raiders', t);
    const pilots = [...new Set(ships.map((ship) => ship.owner))];
    const cost = new Map(pilots.map((pilot): [string, string] => {
      const lost = ships.filter((ship) => ship.owner === pilot && !left.has(ship.id));
      return [pilot, lost.length === 0 ? '' : ` You lost ${fleetText(lost.map((ship) => ship.fit))}.`];
    }));
    for (const ship of ships) {
      const hull = left.get(ship.id);
      if (hull !== undefined) this.setHull(ship, hull, t);
      else this.destroy(ship, system);
    }
    if (b.fled) for (const [pilot, went] of this.fallBack(ships, system, t, chosen)) cost.set(pilot, `${cost.get(pilot) ?? ''}${went}`);
    const downed = band.filter((_, i) => !left.has(`h${i}`));
    if (at.length === band.length) this.fields.get(system)?.settle('robbers', new Map(at.flatMap(({ id }, i) => (left.has(`h${i}`) ? [[id, left.get(`h${i}`)!] as const] : []))));
    const credits = Math.floor(bandBounty(downed) / pilots.length);
    if (credits > 0) for (const pilot of pilots) this.earn(pilot, credits, t);
    this.relaunch(t, ...pilots);
    plea.band = band.filter((_, i) => left.has(`h${i}`));
    if (!a.fled && plea.band.length > 0) return this.robbed(plea, t, cost);
    plea.helpers = [...new Set([...(plea.helpers ?? []), ...pilots])];
    this.driveOff(plea, t, credits > 0 ? ` ${credits} credits for the raiders destroyed.` : '', cost);
  }

  /** The raiders are beaten. Everyone whose ships went for them has the people's trust for it, once. Ships that only lay there do not. */
  private driveOff({ system, helpers }: Plea, t: number, more = '', cost: ReadonlyMap<string, string> = new Map()): void {
    if (!this.pleas.has(system)) return;
    this.endPlea(system);
    const who = new Set([...(helpers ?? []), ...(this.fields.get(system)?.beside ?? [])].filter((id) => this.accounts.has(id)));
    const people = this.peopleAt(system)!;
    for (const id of who) {
      this.count(id, 'saved');
      this.tell(id, `The raiders are gone from ${this.placeName(system)}, with nothing.${more}${cost.get(id) ?? ''}${this.addTrust(id, system, PLEA_TRUST, t, true)}`, { topic: `plea|${system}`, system, tone: 'good', log: true });
    }
    const thanks = [...who].map((id) => this.nameOf(id));
    for (const id of this.coming(system)) if (!who.has(id)) this.tell(id, `${inWords(thanks) || 'Somebody'} drove the raiders off from ${this.placeName(system)} before you got there. Its ${people.craft} are safe.`, { system });
    for (const id of new Set(this.helpersAt(system).map((ship) => ship.owner))) if (!who.has(id)) this.tell(id, `${inWords(thanks) || 'Somebody'} drove the raiders off from ${this.placeName(system)} while your ships looked on.`, { system });
  }

  /** Raiders have what they came for. What they took is in their den, and anyone the people counted on is told what they think of it. */
  private robbed({ system, from }: Plea, t: number, cost: ReadonlyMap<string, string> = new Map()): void {
    this.endPlea(system);
    const people = this.peopleAt(system)!;
    const standing = this.denAt(from) !== null;
    const haul = { [people.craft === 'traders' ? 'food' : people.craft === 'shipwrights' ? 'ore' : 'fuel']: PLEA_LOOT } as Partial<Stock>;
    if (standing) this.changeOutskirts(from, { loot: addStock(this.outskirts.get(from)?.loot ?? noStock(), haul, LOOT_CAP) });
    const place = this.placeName(system);
    const where = standing ? ` It is in their den at ${this.placeName(from)}.` : '';
    const coming = this.coming(system);
    for (const { id } of [...this.accounts.values()]) {
      const lost = cost.get(id);
      if (this.stance(id, system) !== 'ally') {
        if (lost !== undefined) this.tell(id, `The raiders at ${place} beat your ships and took ${stockWords(haul)}.${lost}`, { system, tone: 'bad', log: true });
        else if (coming.has(id)) this.tell(id, `You are too late for ${place}: raiders took ${stockWords(haul)}.${where}`, { system });
        continue;
      }
      const trust = this.trustOf(id, system, people);
      // Whoever was not there to be asked, or tried, has let nobody down.
      const less = this.connections.has(id) && lost === undefined && !coming.has(id) ? Math.max(ALLY_TRUST, trust - LET_DOWN_TRUST) : trust;
      const partners = arePartners(people.craft, trust);
      if (less < trust) this.setTrust(id, system, less, t);
      this.tell(id, `Raiders took ${stockWords(haul)} from your ${partners ? 'partners' : 'allies'} at ${place}.${lost ?? ''}${where}${less < trust ? ` They had counted on you, and trust you less: ${less} of ${PARTNER_TRUST}.${partners ? ' Their freighter stays at home until you have made up for it.' : ''}` : ''}`, { topic: `plea|${system}`, system, tone: 'bad', log: true });
    }
  }

  /** Pilots with ships on their way to a system. */
  private coming(system: string): Set<string> {
    return new Set([...this.ships.values()].filter((ship) => ship.journey?.stops.at(-1)!.id === system).map((ship) => ship.owner));
  }

  /** Whether a pilot who defends a system is there to fly. */
  private attended(system: string, t: number): boolean {
    const holder = this.holdings.get(system);
    return this.natives && holder !== undefined && this.watching().some(([id, watched]) => watched === system && this.present(id, system) && !this.hostile(id, holder, system, t));
  }

  /** Whether anything stands between breakers that have come in and a system: a lit battery, or a ship of its defenders that is not off in the outskirts. */
  private defended(system: string, t: number): boolean {
    return (this.defences.has(system) && !this.dark.has(system)) || (this.works.get(system)?.guards ?? 0) > 0 || this.stationAt(system, 'fortress') || this.defendersOf(system, t).some((ship) => !this.roaming(ship));
  }

  /** Works out at once how a system's ships and batteries do against the breakers there. */
  private settleStrike(strike: Strike, t: number): void {
    const { system } = strike;
    const holder = this.holdings.get(system);
    if (holder === undefined) return this.endStrike(strike, 'passed', t);
    const ships = this.defendersOf(system, t);
    const guns = this.dark.has(system) ? [] : this.gunsAt(system);
    const guards = [...this.levyAt(system), ...this.fortAt(system)];
    if (ships.length + guns.length + guards.length === 0) return this.fall(strike, t);
    const storming = this.fields.get(system)?.storming ?? [];
    const breakers = storming.length === strike.breakers ? storming : Array.from({ length: strike.breakers! }, (_, i) => ({ id: `t${i}`, hull: BREAKER.hull }));
    const defenders = [...ships.map((ship) => ({ id: ship.id, fit: ship.fit, hull: this.hullAt(ship, t) })), ...guns.map((gun) => ({ ...gun, fit: 'battery' as const })), ...guards];
    const { left, a, b, held } = holdAgainst(defenders, breakers.map((breaker) => ({ ...breaker, fit: 'breaker' as const })));
    this.touched.battles.push({ at: system, attacker: '', defender: holder, by: 'tide', passing: false, forces: { attacker: b, defender: a } });
    this.tallyUp(system, ships.filter(({ id }) => !left.has(id)), b.lost, 'tide', t);
    if (!this.live.has(system)) this.live.set(system, { until: t, stood: this.standing(system, guns) });
    for (const ship of ships) {
      const hull = left.get(ship.id);
      if (hull !== undefined) this.setHull(ship, hull, t);
      else this.destroy(ship, system);
    }
    const owners = new Set(ships.map((ship) => ship.owner));
    this.fallen.set(system, new Set([...(this.fallen.get(system) ?? []), ...owners]));
    const earned = held ? this.hold(strike, t) : new Map<string, number>();
    const went = held ? new Map<string, string>() : this.fallBack(ships, system, t);
    for (const ally of owners) {
      if (ally === holder) continue;
      const lost = ships.filter((ship) => ship.owner === ally && !left.has(ship.id));
      this.tell(ally, `Your ships fought the Tide at ${this.placeName(system)}, which ${held ? 'held' : 'fell'}. ${lost.length === 0 ? 'You lost none' : `You lost ${fleetText(lost.map((ship) => ship.fit))}`}${earned.has(ally) ? `, and earned ${earned.get(ally)} Renown` : ''}.${went.get(ally) ?? ''}`, { system, tone: held ? 'good' : 'bad', log: true });
      earned.delete(ally);
    }
    this.thank(system, earned);
    if (!held) {
      strike.breakers = breakers.filter((breaker) => left.has(breaker.id)).length;
      this.fall(strike, t);
    }
    this.relaunch(t, ...owners);
  }

  /** Tells allies what they earned for helping to hold a system. */
  private thank(system: string, earned: ReadonlyMap<string, number>): void {
    for (const [ally, gain] of earned) this.tell(ally, `You helped hold ${this.placeName(system)} against the Tide, and earned ${gain} Renown.`, { system, tone: 'good', log: true });
  }

  /**
   * A system has beaten the Tide. Its batteries are put back as they stood,
   * and its holder earns Renown, as does every ally with ships there or who
   * lost some. Returns what each of those allies earned.
   */
  private hold(strike: Strike, t: number): Map<string, number> {
    const { system } = strike;
    const earned = new Map<string, number>();
    const holder = this.accounts.get(this.holdings.get(system) ?? '');
    if (!holder) {
      this.endStrike(strike, 'passed', t);
      return earned;
    }
    const stood = this.live.get(system)?.stood ?? (this.stoodBefore.has(system) ? this.standing(system, this.gunsAt(system)) : []);
    if (stood.length > 0) {
      this.fields.get(system)?.arm(null, [], []);
      this.setDefence(system, stood);
    }
    // So is a fortress that the Tide has just destroyed.
    if (this.shattered.has(system)) this.changeWorks(system, { works: this.worksAt(system).map((work) => (work.kind === 'fortress' ? { ...work, hurt: false, mendsAt: null } : work)) }, t);
    const works = this.works.get(system);
    if (works && works.guards < cityGuards(works.works)) this.changeWorks(system, { guards: cityGuards(works.works) }, t);
    const worth = this.renownAt(system);
    this.reward(holder, worth, strike.from === undefined);
    this.count(holder.id, 'held');
    this.keepNews(holder.id, `${this.placeName(system)} held against the Tide.`, { system, tone: 'good', log: true });
    this.sway(this.governorAt(system), LOYALTY.saved, t);
    for (const id of new Set([...this.defendersOf(system, t).map((ship) => ship.owner), ...(this.fallen.get(system) ?? [])])) {
      const helper = this.accounts.get(id);
      if (!helper || helper === holder || this.hostile(id, holder.id, system, t)) continue;
      earned.set(id, this.reward(helper, Math.ceil(worth * HELPER_RENOWN), strike.from === undefined));
      this.count(id, 'held');
      this.characters.did('helped', id, holder.id, t, system);
    }
    this.characters.settled('tide', system, [...earned.keys()], t);
    strike.breakers = 0;
    this.endStrike(strike, 'held', t);
    return earned;
  }

  /** The Tide takes a system: it has no holder and no defences, and turns wild. Ships that are left there stay. */
  private fall(strike: Strike, t: number): void {
    if (strike.from !== undefined) return this.carryOff(strike, t);
    const { system } = strike;
    const holder = this.accounts.get(this.holdings.get(system)!)!;
    const batteries = (this.live.get(system)?.stood ?? this.defences.get(system) ?? []).length;
    const lostCapital = holder.capital === system;
    this.characters.settled('tide', system, [...(this.fallen.get(system) ?? [])], t);
    // It leaves nothing behind of the ships lost there, nor of those lost before.
    this.tolls.delete(system);
    if (this.battlefields.has(system)) this.setBattlefield(system, []);
    const city = this.prototypes && this.worksAt(system).some((work) => work.kind === 'city' && work.level > 0);
    if (lostCapital) holder.capital = null;
    this.keepNews(holder.id, `The Tide took ${this.placeName(system)}${lostCapital ? ', your capital' : ''}.`, { system, tone: 'bad', log: true });
    this.free(system, t);
    if (this.natives) {
      const { pays } = this.population.get(system)!;
      // Whatever was still there from an earlier Tide is swept up with the rest.
      const worth = wreckWorth(pays, batteries) + (this.wild.get(system)?.worth ?? 0);
      this.changeWild({ system, tide: this.tide.n, worth, breakers: Math.min(MAX_STAYING, Math.max(1, strike.breakers ?? 1)), taken: false, ...(city && { survivors: true }) });
      if (city) this.keepNews(holder.id, `Some of the people of ${this.placeName(system)} got away, and are waiting in its outskirts for somebody to fetch them.`, { system, log: true });
      // Nobody is left there to trade with anyone.
      this.repriceFriends(system, t);
    }
    this.reprice(holder.id, t);
    this.ruined(holder, system);
    this.relaunch(t, holder.id);
    if (lostCapital) this.record('capital', `The Tide took ${this.placeName(system)}, ${holder.name}'s capital.`, system, holder.id);
    this.endStrike(strike, 'fell', t);
  }

  /** What is built in a system once it has been fought over: all of it out of action, and what was not finished gone. */
  private damaged(system: string, mendsAt: number | null): Work[] {
    return this.worksAt(system).filter((work) => work.level > 0).map((work) => ({ ...work, doneAt: null, site: undefined, hurt: true, mendsAt }));
  }

  /** Leaves a system with no holder: its batteries are gone and its wardens are back. */
  private free(system: string, t: number): void {
    this.toCourt(this.governorAt(system), `${this.placeName(system)} is lost.`);
    this.holdings.delete(system);
    this.defences.delete(system);
    this.wear.delete(system);
    this.darkAt.delete(system);
    this.dark.delete(system);
    this.stoodBefore.delete(system);
    this.settleDown(system);
    this.store.deleteHolding(system);
    this.touched.holdings.add(system);
    if (this.natives) this.setWardens(system, this.population.get(system)!.wardens);
    // What waited there to be carried off stays too, for whoever takes it.
    const pile = this.piles.get(system);
    if (pile) this.setPile(system, pileAt(pile, t), noStock(), t);
    // What is built stays, but does nothing until somebody holds the system and it has mended.
    if (this.works.has(system)) this.changeWorks(system, { works: this.damaged(system, null), guards: 0, role: undefined }, t);
    this.greatLeft(system);
    this.afresh(system, t);
    // Its people trade again with whoever they were friends with.
    this.repriceFriends(system, t);
    this.supplyStale = this.claimsStale = this.reliefStale = true;
    for (const ship of this.dockedAt(system)) {
      ship.claim = null;
      if (!this.natives) this.beginClaim(ship, t);
      this.changed(ship);
    }
  }

  /** Works out afresh what everyone earns whom a system's people trust: they may be there to trade with again, or no longer. */
  private repriceFriends(system: string, t: number): void {
    for (const [friend, trusts] of this.trust) if (trusts.has(system)) this.reprice(friend, t);
  }

  /** Has the space round a system be made anew, with its wardens in it, and ships there as they come in. */
  private afresh(system: string, t: number): void {
    const field = this.fields.get(system);
    for (const id of field?.shipIds() ?? []) this.keepHull(id, field!.hullOf(id)!, t);
    this.fields.delete(system);
  }

  /** Notes how a strike came out. After the last of them the Tide is over: whoever earned the most in it wins it. */
  private endStrike(strike: Strike, outcome: 'held' | 'fell' | 'passed', t: number): void {
    strike.outcome = outcome;
    this.characters.settled('tide', strike.system, [], t, false);
    // However it came out, that world hides no longer.
    if (strike.from === undefined && this.tide.hidden) this.tide.hidden = this.tide.hidden.filter((world) => world.system !== strike.system);
    if (outcome === 'fell') this.tide.taken = (this.tide.taken ?? 0) + 1;
    this.live.delete(strike.system);
    this.shattered.delete(strike.system);
    this.stoodBefore.delete(strike.system);
    this.fallen.delete(strike.system);
    this.changeTide();
    const { n } = this.tide;
    const strikes = this.tide.strikes.filter((other) => other.from === undefined);
    const overrun = this.tide.overrun ?? [];
    if (strike.from !== undefined || [...strikes, ...overrun].some((other) => other.outcome === null)) return;
    for (const world of [...(this.tide.hidden ?? [])]) this.relight(world, t);
    const earned = [...this.accounts.values()].filter((account) => account.tideRenown > 0).sort((x, y) => y.tideRenown - x.tideRenown || x.createdAt - y.createdAt);
    const [winner, ...others] = earned;
    const count = (which: Strike['outcome']) => strikes.filter((other) => other.outcome === which).length;
    const dark = overrun.filter((other) => other.outcome === 'fell').length;
    const last = { n, winner: winner?.id ?? null, renown: winner?.tideRenown ?? 0, held: count('held'), fell: count('fell'), ...(dark > 0 && { dark }) };
    const runners = others.slice(0, 2).map((account) => `${account.name} ${account.tideRenown}`);
    this.record(
      'tide',
      `Tide ${n} is over: ${last.held} held against it and ${last.fell} fell.${dark > 0 ? ` ${dark} free ${dark === 1 ? 'world' : 'worlds'} went dark on its way.` : ''}${winner ? ` ${winner.name} earned the most, ${winner.tideRenown} Renown${runners.length > 0 ? `; then ${runners.join(', ')}` : ''}.` : ''}`,
      null,
      winner?.id ?? null,
    );
    for (const account of earned) {
      account.tideRenown = 0;
      this.store.saveAccount(account);
      this.touched.players.add(account.id);
    }
    this.tide = this.nextTide(n + 1, t, last);
    this.characters.tideOver(t);
    this.changeTide();
  }

  /** Has a system's field hold the breakers there are at it now. */
  private stormField(system: string, field: Field): void {
    const world = overrunOn(this.tide, system);
    const strike = world ?? strikeOn(this.tide, system);
    const wild = this.wild.get(system);
    const gathered = strike !== null && strike.breakers !== null;
    // Those that have come for a free world have no quarrel with any pilot either.
    field.strays = !gathered || world !== null;
    // Between Tides there may be a few that stayed behind.
    const tide = gathered || !wild ? this.tide.n : wild.tide;
    field.storm((gathered ? strike.breakers : wild?.breakers) ?? 0, breakerMuster(this.seed, system, tide), this.live.has(system));
    field.strew(wild && wild.worth > 0 ? breakerMuster(this.seed, system, wild.tide) : null);
    field.shelter(wild?.survivors ? refugeAt(this.seed, system, wild.tide) : null);
  }

  /** A cut-off system's reserves run out. Any siege of it is now no slower than claiming a free system. */
  private goDark(system: string, t: number): void {
    this.recordWear(system);
    this.dark.add(system);
    // Its batteries are down, so they no longer hold anyone off.
    if (this.natives || this.defences.has(system)) this.supplyStale = this.claimsStale = true;
    this.reprice(this.holdings.get(system)!, t);
    this.sway(this.governorAt(system), LOYALTY.dark, t);
    // An ally may have had nothing left but a ship being built here.
    this.relaunch(t, this.holdings.get(system)!, ...[...this.builds.values()].filter((build) => build.at === system).map((build) => build.owner));
    const quick = t + paced(CLAIM_MS, this.pace);
    for (const ship of this.dockedAt(system)) {
      if (!ship.claim || ship.claim.doneAt <= quick) continue;
      ship.claim = { startedAt: ship.claim.startedAt, doneAt: quick };
      this.changed(ship);
    }
  }

  /**
   * The earliest moment, no later than `limit`, at which two ships of hostile
   * players flying the same hop in opposite directions meet. Null if there is none.
   */
  private nextCrossing(limit: number): { first: Ship; second: Ship; at: number } | null {
    const hops = new Map<string, { ship: Ship; up: boolean; depart: number; arrive: number; a: string; b: string }[]>();
    for (const ship of this.ships.values()) {
      const stops = ship.journey?.stops;
      if (!stops) continue;
      for (let i = ship.journey!.passed ?? 0; i + 1 < stops.length && stops[i]!.at < limit; i++) {
        const [a, b] = [stops[i]!.id, stops[i + 1]!.id];
        const key = `${pairKey(a, b)}|${stops[i + 1]!.lane ?? ''}`;
        const hop = { ship, up: a < b, depart: stops[i]!.at, arrive: stops[i + 1]!.at, a, b };
        const sharing = hops.get(key);
        if (sharing) sharing.push(hop);
        else hops.set(key, [hop]);
      }
    }
    let best: { first: Ship; second: Ship; at: number } | null = null;
    for (const sharing of hops.values()) {
      if (sharing.length < 2) continue;
      for (const x of sharing) {
        for (const y of sharing) {
          if (!x.up || y.up) continue;
          // They overlap on the hop only if each leaves before the other arrives.
          if (x.depart >= y.arrive || y.depart >= x.arrive) continue;
          const [dx, dy] = [x.arrive - x.depart, y.arrive - y.depart];
          const at = (x.depart * dy + y.depart * dx + dx * dy) / (dx + dy);
          if (at > limit || (best && at >= best.at)) continue;
          // One that turned back mid-hop was not on the stretch before that, and has already met whoever turned it.
          if (at < this.clock || at <= Math.max(x.ship.journey!.turnedAt ?? 0, y.ship.journey!.turnedAt ?? 0) + 2) continue;
          if (!this.hostile(x.ship.owner, y.ship.owner, x.a, at) && !this.hostile(x.ship.owner, y.ship.owner, x.b, at)) continue;
          if (this.hiddenFrom(y.ship.owner, x.ship.owner, x.a, x.b) || this.hiddenFrom(x.ship.owner, y.ship.owner, x.a, x.b)) continue;
          const [xs, ys] = [this.convoyOf(x.ship), this.convoyOf(y.ship)].map((ships) => ships.map((ship) => ship.fit)) as [Fit[], Fit[]];
          if (slipsPast(xs, ys) || slipsPast(ys, xs)) continue;
          // The one that set out later is the one that ran into the other.
          const [first, second] = x.depart <= y.depart ? [x.ship, y.ship] : [y.ship, x.ship];
          best = { first, second, at };
        }
      }
    }
    return best;
  }

  /** Two hostile convoys meet in flight, and settle it. Whoever breaks off goes back to the stop they came from. */
  private cross(first: Ship, second: Ship, t: number): void {
    const { stops, passed = 0 } = second.journey!;
    const [from, to] = [stops[passed]!.id, stops[passed + 1]!.id];
    const [defenders, attackers] = [this.convoyOf(first), this.convoyOf(second)];
    const { attacker, defender } = this.fight(attackers, defenders, to, t, { passing: true, between: [from, to] });
    if (attacker.fled) this.retreat(attackers, t);
    if (defender.fled) this.retreat(defenders, t);
  }

  /**
   * Plays out a battle between two sets of ships that nobody is there to fly.
   * Ships lost are gone, and the rest keep the hull it left them. With a
   * `garrison`, the batteries or wardens of the system fight beside the
   * defenders, of whom there may then be none.
   */
  private fight(attackers: Ship[], defenders: Ship[], at: string, t: number, how: { passing: boolean; between?: [string, string]; stand?: 'both' | 'b'; garrison?: 'batteries' | 'wardens' | 'raiders' | 'den' | 'fort' | 'patrol' | 'rebels' | null }): { attacker: Force; defender: Force } {
    const fighters = (ships: Ship[]) => ships.map((ship) => ({ id: ship.id, fit: ship.fit, hull: this.hullAt(ship, t) }));
    const { garrison = null } = how;
    const us = attackers[0]!.owner;
    // Friends of the people attacked join in as they get there.
    const joining = new Map<string, number>();
    if (garrison === 'wardens' && !this.isWild(at)) {
      const field = this.fields.get(at)!;
      const before = field.guards.length;
      field.reinforce(this.callHelp(at, us, shipsWorth(attackers), t));
      this.help.get(at)!.left = 0;
      field.guards.slice(before).forEach(({ id }, i) => joining.set(id, (HELP_FIRST_MS + i * HELP_NEXT_MS) / 1000));
      if (joining.size > 0) this.setWardens(at, field.guards.length);
    }
    const strangers = garrison === 'wardens' || garrison === 'raiders' || garrison === 'den' || garrison === 'patrol' || garrison === 'rebels';
    const reach = strangers ? this.dangerOf(us, at) : 0;
    const up = strangers ? this.levelsOf(us, reach) : 0;
    const posted = garrison === 'patrol' ? this.fields.get(at)!.halting : garrison === 'fort' ? this.fortAt(at) : garrison === 'batteries' ? [...this.fortAt(at), ...(this.dark.has(at) ? [] : this.gunsAt(at)), ...this.levyAt(at)] : garrison === 'wardens' ? this.fields.get(at)!.guards : garrison === 'raiders' ? this.fields.get(at)!.rovers : garrison === 'den' ? this.fields.get(at)!.siege() : garrison === 'rebels' ? this.fields.get(at)!.revolt() : [];
    const kind: Combatant = garrison === 'wardens' ? this.wardenKind.get(at)! : garrison === 'raiders' ? 'raider' : garrison === 'patrol' ? 'patrol' : 'battery';
    const sides = [fighters(attackers), [...fighters(defenders), ...hardened(posted.map((gun) => ({ fit: kind, ...gun, wild: garrison === 'wardens' && this.isWild(at), ...(joining.has(gun.id) && { joins: { after: joining.get(gun.id)! } }) })), reach, up)]] as const;
    const { left, a, b } = how.stand === 'b' ? defend(...sides) : settleBattle(...sides, how.stand);
    const forces = { attacker: a, defender: b };
    const them = defenders[0]?.owner ?? (garrison === 'batteries' ? this.holdings.get(at)! : '');
    this.touched.battles.push({ at, attacker: us, defender: them, by: garrison === 'den' ? 'raiders' : garrison === 'wardens' || garrison === 'raiders' || garrison === 'patrol' || garrison === 'rebels' ? garrison : 'ship', passing: how.passing, ...(how.between && { between: how.between }), forces });
    // One ship against another is no news to the galaxy.
    if (attackers.length + defenders.length + posted.length > 2) {
      // A den that has not been given away yet is not given away here.
      const secret = [at, ...(how.between ?? [])].find((system) => this.lairs.has(system));
      const place = secret ? `in ${this.partOf(secret)}` : how.between ? `between ${this.placeName(how.between[0])} and ${this.placeName(how.between[1])}` : `at ${this.placeName(at)}`;
      const fate = (owner: string, { ships, lost, fled }: Force) => `${owner === '' ? `The ${garrison === 'den' ? 'raiders' : garrison}` : this.nameOf(owner)} lost ${lost.length === ships.length ? (ships.length === 1 ? 'it' : 'them all') : lost.length === 0 ? 'none' : fleetText(lost)}${fled ? ' and broke off' : ''}`;
      const winner = battleWinner(a, b);
      this.record('battle', `${this.nameOf(us)}'s ${fleetText(a.ships)} ${garrison ? 'attacked' : 'met'} ${them === '' ? 'the' : `${this.nameOf(them)}'s`} ${fleetText(b.ships)} ${place}. ${fate(us, a)}; ${fate(them, b)}.`, secret ? null : at, winner === null ? null : winner === 'a' ? us : them || null);
    }
    for (const [ships, by] of [[attackers, them], [defenders, us]] as const) if (by !== '') for (const ship of ships) if (!left.has(ship.id)) this.shotDown(ship, by, at, t);
    if (!how.passing) {
      const of = garrison === 'raiders' || garrison === 'den' ? 'raiders' : garrison === 'patrol' || garrison === 'rebels' ? garrison : 'wardens';
      this.tallyUp(at, [...attackers, ...defenders].filter(({ id }) => !left.has(id)), b.lost, of, t);
    }
    for (const ship of [...attackers, ...defenders]) {
      const hull = left.get(ship.id);
      if (hull === undefined) this.destroy(ship, at);
      else this.setHull(ship, hull, t);
    }
    if (garrison === 'fort') {
      this.fields.get(at)?.settle('forts', left);
      if (!left.has(posted[0]!.id)) this.depotsFell(at, [{ id: posted[0]!.id, by: us }], t);
    }
    if (garrison && garrison !== 'den' && garrison !== 'fort' && garrison !== 'rebels') this.fields.get(at)?.settle(garrison, left);
    if (garrison === 'batteries') {
      const standing = posted.filter((post) => left.has(post.id));
      const isGun = (post: { id: string }) => !isGuard(post.id) && !isFortress(post.id);
      if (posted.some(isGun)) this.setDefence(at, standing.filter(isGun).map((gun) => left.get(gun.id)!));
      const [fort] = posted.filter((post) => isFortress(post.id));
      if (fort) {
        this.fields.get(at)?.settle('forts', left);
        if (!left.has(fort.id)) this.depotsFell(at, [{ id: fort.id, by: us }], t);
      }
      if (posted.some((post) => isGuard(post.id))) {
        this.fields.get(at)?.settle('militia', left);
        this.changeWorks(at, { guards: standing.filter((post) => isGuard(post.id)).length }, t);
      }
    }
    if (garrison === 'wardens' && b.lost.length > 0) this.wardensFell(at, posted.length - b.lost.length, [us], t);
    if (garrison === 'patrol') this.patrolFought(at, b.lost.map(() => us), t);
    if (garrison === 'raiders') this.raidersFell(at, posted.filter((raider) => !left.has(raider.id)).map((raider) => ({ n: Number(raider.id.slice(1)), craft: raised(craftOfRaider(Number(raider.id.slice(1)), this.planOf(at).pack), up), by: us })), t);
    if (garrison === 'rebels') this.rebelsFought(at, this.fields.get(at)!.settleRevolt(left).map((body) => ({ body, by: us })), t);
    if (garrison === 'den') {
      const field = this.fields.get(at)!;
      const inside = posted.length - 1 - (b.ships.length - 1);
      field.settleSiege(left);
      this.changeOutskirts(at, { crew: field.crew, downedAt: t });
      this.raidersFell(at, b.lost.filter(isRaider).map((craft) => ({ n: DEN_RAIDERS, craft, by: us })), t);
      const den = posted[0]!.id;
      if (!left.has(den)) this.denFell(at, { site: Number(den.slice(1)), by: us, inside }, t);
    }
    if (how.stand === 'b' && b.fled) this.fallBack(defenders, at, t);
    this.relaunch(t, us, ...defenders.slice(0, 1).map((ship) => ship.owner));
    return forces;
  }

  /**
   * Has what is left of ships that have broken off a battle nobody flew them in
   * leave for the nearest system that is safe for them, each pilot's together.
   * They go only as far as the edge of the system if there is no such place, or
   * if their pilot is there to fly them and is not who has `chosen` to leave them to it.
   * Returns what to tell each pilot who still has some.
   */
  private fallBack(ships: readonly Ship[], at: string, t: number, chosen?: string): Map<string, string> {
    const told = new Map<string, string>();
    for (const owner of new Set(ships.map((ship) => ship.owner))) {
      const left = ships.filter((ship) => ship.owner === owner && this.ships.has(ship.id) && !ship.journey && ship.at === at && !this.roaming(ship));
      if (left.length === 0) continue;
      const refuge = owner !== chosen && this.watches(owner, at) ? null : this.refugeFrom(left, at, t);
      if (refuge === null) this.fields.get(at)?.withdraw(owner);
      else {
        this.depart(left, refuge, t);
        this.waveThrough(this.accounts.get(owner)!, left[0]!.journey!);
      }
      this.fellBack.set(`${owner}|${at}`, refuge);
      told.set(owner, ` What is left ${refuge === null ? 'fell back to the edge of the system' : `is falling back to ${this.placeName(refuge)}`}.`);
    }
    return told;
  }

  /** The system ships that have to leave one can be at soonest, of those near it where they are safe: their pilot's or an ally's, with no enemy there and none expected. Null if there is none. */
  private refugeFrom(ships: Ship[], from: string, t: number): string | null {
    const { owner } = ships[0]!;
    const { x, y, index } = this.graph;
    const [here, blockades] = [index.get(from)!, this.blockadesAgainst(owner)];
    const far = (system: string) => Math.hypot(x[index.get(system)!]! - x[here]!, y[index.get(system)!]! - y[here]!);
    const ours = (other: string) => other === owner || this.accounts.get(owner)!.allies.includes(other);
    const safe = [...this.holdings, ...this.lairs].filter(([system, holder]) => system !== from && ours(holder) && !this.contested(owner, system, t) && !this.raidAt(system) && !this.sackAt(system) && !this.hasRisen(system) && !(this.tide && strikeOn(this.tide, system)));
    const near = safe.map(([system]) => ({ system, far: far(system) })).sort((a, b) => a.far - b.far || a.system.localeCompare(b.system)).slice(0, REFUGES);
    const arrives = near.flatMap(({ system }) => {
      const journey = planJourney(this.graphOf(owner), from, system, t, blockades, this.paceOf(ships, system));
      return journey ? [{ system, at: journey.stops.at(-1)!.at }] : [];
    });
    return arrives.sort((a, b) => a.at - b.at)[0]?.system ?? null;
  }

  /** What is left of a convoy that broke off turns back, together, to the last stop it passed. */
  private retreat(ships: Ship[], t: number): void {
    const left = ships.filter((ship) => this.ships.has(ship.id));
    const journey = left[0]!.journey!;
    // One stopped at a system has just finished the hop that led there; one stopped in flight is still on its hop.
    const passed = journey.passed ?? 0;
    // Those just back from a signal have nowhere to turn back to, and slip away the way they were going.
    if (passed > 0 && journey.stops[passed]!.signal && journey.stops[passed]!.at >= t) {
      for (const ship of left) {
        this.shaken.set(ship.id, t + paced(SHAKEN_MS, this.pace));
        this.changed(ship);
      }
      return;
    }
    this.fly(left, turnBack(journey, passed > 0 && journey.stops[passed]!.at >= t ? passed - 1 : passed, t));
    // Long enough that whoever beat them, on the same way but maybe slower, does not run into them again there.
    const back = left[0]!.journey!.stops.at(-1)!.at;
    for (const ship of left) {
      this.shaken.set(ship.id, back + (back - t) + paced(SHAKEN_MS, this.pace));
      this.changed(ship);
    }
  }

  /**
   * Sends ships whose standing order is to relieve sieges. Each siege of a
   * system gets at least as many as there are besiegers, less any friendly
   * ships already on their way, from the nearest place that has enough of them
   * to be a match for whoever is there; failing that they gather, if there is
   * time to. Systems the Tide is about to come in on are relieved too, and so
   * are freighters that raiders have stopped, by as many as are needed from
   * wherever they are, unless another pilot's fleet is there as well.
   */
  private dispatchRelief(t: number): void {
    const besieged = new Map<string, Ship[]>();
    for (const ship of this.ships.values()) {
      if (ship.journey || !this.holdings.has(ship.at)) continue;
      // Where enemies can share a system, one that is held off by a defender still needs driving out.
      if (!ship.claim && !(this.natives && this.hostile(ship.owner, this.holdings.get(ship.at)!, ship.at, t))) continue;
      const besiegers = besieged.get(ship.at);
      if (besiegers) besiegers.push(ship);
      else besieged.set(ship.at, [ship]);
    }
    // Those already running out of time come first.
    const endOf = (ships: Ship[]) => Math.min(...ships.map((ship) => ship.claim?.doneAt ?? Number.MAX_SAFE_INTEGER));
    const sieges = [...besieged].sort(([x, xs], [y, ys]) => endOf(xs) - endOf(ys) || x.localeCompare(y));
    // Then systems where breakers are gathering, less what their batteries can deal with.
    const struck = this.tide.strikes.filter((strike) => strike.outcome === null && strike.breakers !== null && this.holdings.has(strike.system));
    // And then freighters that raiders have stopped.
    const raids = [...this.freighters.values()].filter((freighter) => freighter.raid && this.holdings.has(freighter.at));
    // And systems where they have come, or are coming, for what is built there.
    const sacks = [...this.accounts.values()].flatMap(({ id, troubles: { raid } }) => (raid && this.holdings.get(raid.system) === id ? [raid] : []));
    const calls: [string, number, string | null][] = [
      ...sieges.map(([system, besiegers]): [string, number, string] => [system, besiegers.length, besiegers[0]!.owner]),
      ...struck.map(({ system, breakers }): [string, number, null] => [system, breakers! - (this.dark.has(system) ? 0 : this.gunsAt(system).length) - this.levyAt(system).length - this.fortAt(system).length * FORTRESS_WORTH, null]),
      ...raids.map(({ at, raid }): [string, number, null] => [at, raid!.left, null]),
      ...sacks.map(({ system, left }): [string, number, null] => [system, left, null]),
    ];
    const threatened = new Set([...struck.map((strike) => strike.system), ...raids.map((freighter) => freighter.at), ...sacks.map(({ system }) => system)]);
    for (const [system, wanted, enemy] of calls) {
      // Where another pilot's fleet is too, whether to go is for the siege to say: that fleet will not stand by.
      if (enemy === null && besieged.has(system)) continue;
      const holder = this.holdings.get(system)!;
      const willFight = (owner: string) => !this.hostile(owner, holder, system, t) && (enemy === null || this.hostile(owner, enemy, system, t));
      let needed = wanted;
      const free: Ship[] = [];
      for (const ship of this.ships.values()) {
        if (!willFight(ship.owner)) continue;
        const stops = ship.journey?.stops;
        // Those off to a signal nearby, or out to rob a freighter, only end up there in the end.
        if (stops) needed -= Number(stops[stops.length - 1]!.id === system && !signalAhead(ship.journey, t) && !ship.journey!.prey);
        else if (ship.at === system) needed--;
        else if (ship.order.kind === 'relieve' && !ship.claim && !this.stopped(ship) && !threatened.has(ship.at) && !(this.natives && this.contested(ship.owner, ship.at, t))) free.push(ship);
      }
      if (needed <= 0 || free.length === 0) continue;
      const target = this.graph.index.get(system)!;
      const distance = (ship: Ship) => {
        const from = this.graph.index.get(ship.at)!;
        return Math.hypot(this.graph.x[from]! - this.graph.x[target]!, this.graph.y[from]! - this.graph.y[target]!);
      };
      free.sort((x, y) => distance(x) - distance(y) || x.id.localeCompare(y.id));
      // Those that set out from the same place go together.
      if (enemy === null) {
        const sent = free.slice(0, needed);
        for (const from of new Set(sent.map((ship) => ship.at))) this.depart(sent.filter((ship) => !ship.journey && ship.at === from), system, t);
        continue;
      }
      // Against another pilot's fleet they go only if those in one place are a match for it by themselves: coming one by one they would only be lost one by one, and what guards the system may be gone before they get there.
      const fighter = (ship: Ship): Fighter => ({ id: ship.id, fit: ship.fit, hull: this.hullAt(ship, t) });
      const besiegers = besieged.get(system) ?? [];
      const theirs = besiegers.map(fighter);
      const places = [...new Set(free.map((ship) => ship.at))];
      const enough = (group: readonly Ship[]): Ship[] | null => {
        for (let n = Math.min(needed, group.length); n <= group.length; n++) if (beats(group.slice(0, n).map(fighter), theirs)) return group.slice(0, n);
        return null;
      };
      const sent = places.map((from) => enough(free.filter((ship) => ship.at === from))).find((group) => group !== null);
      if (sent) {
        this.depart(sent, system, t);
        continue;
      }
      // Where there is time, those who would be a match for it together gather first, where most of them are.
      const together = places.length > 1 && endOf(besiegers) - t > MUSTER_TIME_MS ? enough(free) : null;
      if (!together) continue;
      const count = (at: string) => together.filter((ship) => ship.at === at).length;
      const rally = [...new Set(together.map((ship) => ship.at))].sort((x, y) => count(y) - count(x) || x.localeCompare(y))[0]!;
      for (const from of new Set(together.map((ship) => ship.at))) if (from !== rally) this.depart(together.filter((ship) => ship.at === from), rally, t);
    }
    this.reliefStale = false;
  }

  /**
   * Works out afresh which systems each player's capital supplies. A system
   * newly cut off starts running down its reserves; one reconnected is
   * supplied again at once, with its reserves full.
   */
  private resupply(t: number): void {
    this.supplyStale = false;
    this.rigsStale = true;
    this.freightStale = true;
    const blockers = this.dockedOwners();
    const held = new Map<string, string[]>();
    for (const [system, holder] of this.holdings) {
      const systems = held.get(holder);
      if (systems) systems.push(system);
      else held.set(holder, [system]);
    }
    for (const owner of this.accounts.keys()) {
      const hubs = this.hubsOf(owner);
      const supplied = this.supplyOf(owner, blockers, t);
      const moved = this.hubsOf(owner).join() !== hubs.join();
      const before = this.networks.get(owner);
      const after = this.networkOf(owner, supplied);
      this.networks.set(owner, after);
      // Someone with no systems has other news to read, and a den builds every kind of ship.
      if (before && held.has(owner)) this.tellOfFits(owner, before.goods, after.goods);
      // A system just cut off has whatever stores it had laid in while it was linked. They last whoever is away as long as a siege would.
      const reserves = awayNotice(t + paced(STOCKPILE_MS, this.pace) * reserveShare(before?.goods ?? {}), t, this.gone(owner)) - t;
      let relit = moved || tradeShare(before?.goods ?? {}) !== tradeShare(after.goods);
      for (const system of held.get(owner) ?? []) {
        const cut = this.darkAt.has(system);
        if (supplied.has(system) === !cut) continue;
        if (cut) {
          this.darkAt.delete(system);
          this.keepNews(owner, `${this.placeName(system)} is linked to your capital again.`, { topic: `supply|${system}`, system, tone: 'good' });
          if (this.dark.delete(system)) {
            relit = true;
            // Its batteries are up again, and enemies there may no longer be in the way of supply.
            if (this.natives && (this.defences.has(system) || hasStation(this.worksAt(system), 'fortress'))) this.supplyStale = this.claimsStale = true;
          }
        } else {
          this.darkAt.set(system, t + reserves);
          this.keepNews(owner, `${this.placeName(system)} was cut off from your capital. It pays nothing once its reserves run out, until it is linked again.`, { topic: `supply|${system}`, system, tone: 'bad' });
        }
        this.store.saveHolding(this.holding(system));
        this.touched.holdings.add(system);
      }
      if (relit) this.reprice(owner, t);
    }
  }

  /** Whose ships are docked at each system, leaving out those held off by its batteries. */
  private dockedOwners(): Map<string, string[]> {
    const owners = new Map<string, string[]>();
    for (const ship of this.ships.values()) {
      if (ship.journey || this.heldOff(ship.owner, ship.at) || this.lairs.get(ship.at) === ship.owner) continue;
      const docked = owners.get(ship.at);
      if (docked) docked.push(ship.owner);
      else owners.set(ship.at, [ship.owner]);
    }
    return owners;
  }

  /** The systems a player's capital supplies, given whose ships are docked where. Notes the way to each. */
  private supplyOf(owner: string, blockers: ReadonlyMap<string, string[]>, t: number): Set<string> {
    const { capital } = this.accounts.get(owner)!;
    const friendly = (system: string) => {
      const holder = this.holdings.get(system);
      // Peoples who are allies pass supply on too.
      return holder !== undefined ? !this.hostile(holder, owner, system, t) : this.stance(owner, system) === 'ally';
    };
    // An enemy docked there stops supply, unless a friendly ship is there to hold the way open.
    const blockaded = (system: string) => {
      const here = blockers.get(system) ?? [];
      return here.some((other) => this.hostile(other, owner, system, t)) && here.every((other) => this.hostile(other, owner, system, t));
    };
    const feeds = [supplyTree(this.graphOf(owner), capital !== null && this.holdings.get(capital) === owner ? capital : null, friendly, blockaded)];
    // The Lantern supplies from where it rests, as a second capital would.
    const lantern = this.relics.get('lantern');
    if (lantern && lantern.carrier === null && this.holdings.get(lantern.at) === owner) {
      feeds.push(supplyTree(this.graphOf(owner), lantern.at, friendly, blockaded));
    }
    this.feeds.set(owner, feeds);
    // Once each, even with the Lantern at the capital: what is made there is not made twice.
    this.hubs.set(owner, [...new Set(feeds.flatMap((feed) => [...feed].filter(([, next]) => next === null).map(([system]) => system)))]);
    return new Set(feeds.flatMap((feed) => [...feed.keys()]));
  }

  /** Whether a system's economy works for a player when it is on their supply line. */
  private worksFor(owner: string, system: string): boolean {
    return this.holdings.get(system) === owner || this.stance(owner, system) === 'ally';
  }

  private networkOf(owner: string, systems: ReadonlySet<string>): SupplyLine {
    return supplyLine(systems, (system) => this.economy.get(system) ?? null, (system) => this.worksFor(owner, system));
  }

  private goodsAt(playerId: string, system: string): Goods {
    return goodsAt(this.networks.get(playerId), system, this.economy.get(system) ?? null, this.worksFor(playerId, system));
  }

  /** Tells a player which fits their supply line has just made cheaper, or no longer does. */
  private tellOfFits(playerId: string, before: Goods, after: Goods): void {
    const names = (fits: Fit[]) => fits.map((fit) => `${FITS[fit].name}s`).join(' and ');
    const gained = FIT_IDS.filter((fit) => !isKin(before, fit) && isKin(after, fit));
    const lost = FIT_IDS.filter((fit) => isKin(before, fit) && !isKin(after, fit));
    if (gained.length > 0) this.tell(playerId, `${names(gained)} now cost you a quarter less.`);
    if (lost.length > 0) this.tell(playerId, `${names(lost)} cost you full price again: your supply line has lost the system that made them cheaper.`);
  }

  /** Counts a player's credits up to `t`, then works out their income afresh. Call it after what they earn from has changed. */
  private reprice(owner: string, t: number): void {
    const account = this.accounts.get(owner);
    if (!account) return;
    this.settleCredits(account, t);
    this.income.set(owner, this.earningsOf(owner));
    this.output.set(owner, this.outputOf(owner));
    this.stack(owner, t);
    this.store.saveAccount(account);
    this.touched.players.add(owner);
  }

  /** Resources per second that reach a player's stores without being carried: from what they have built at their capital. The rest is in piles. */
  private outputOf(owner: string): Stock {
    const total = noStock();
    for (const system of this.hubsOf(owner)) {
      const works = this.worksAt(system);
      if (works.length === 0 || this.dark.has(system)) continue;
      const yields = this.yieldsAt(owner, system);
      for (const resource of RESOURCES) total[resource] += yields[resource] / this.pace;
    }
    const used = this.upkeepOf(owner);
    for (const resource of RESOURCES) total[resource] = this.isHere(owner) ? total[resource] - used[resource] : Math.max(0, total[resource] - used[resource]) * AWAY_SHARE;
    return total;
  }

  /** What a system makes each second at pace 1, given what its holder is short of. */
  private yieldsAt(owner: string, system: string): Stock {
    const driven = this.runs(system, 'taskmaster') ? DRIVEN_YIELD : 1;
    return yieldsOf(this.population.get(system)!, this.worksAt(system), (kind) => paceWhen(this.shortOf(owner), kind) * driven, richAt(this.seed, this.systems.get(system)!));
  }

  /** The resources a player has run out of. */
  private shortOf(owner: string): readonly Resource[] {
    return this.short.get(owner) ?? [];
  }

  /** What everything a player has uses up each second: what is built in their systems that are not dark, and their fleet. Pirates look after themselves. */
  private upkeepOf(owner: string): Costs {
    if (!this.natives || this.pirates.has(owner)) return noCosts();
    const all = [fleetUpkeep(shipsWorth(this.fleetOf(owner)))];
    let lit = 0;
    for (const [system, holder] of this.holdings) {
      if (holder !== owner || this.dark.has(system)) continue;
      lit++;
      all.push(upkeepAt(this.worksAt(system), this.defences.get(system)?.length ?? 0, this.shortOf(owner), this.runs(system, 'taskmaster') ? DRIVEN_HUNGER : 1));
    }
    all.push(empireUpkeep(lit));
    for (const great of this.greats.values()) if (greatInAction(great) && this.holdings.get(great.system) === owner && !this.dark.has(great.system)) all.push(GREAT_USES);
    const total = sumCosts(all);
    return { credits: total.credits / this.pace, ore: total.ore / this.pace, fuel: total.fuel / this.pace, food: total.food / this.pace };
  }

  /** Counts afresh what fleets and batteries cost, for whoever has more or fewer than when that was last done. */
  private settleUpkeep(t: number): void {
    if (!this.natives) return;
    const have = new Map<string, number>();
    for (const ship of this.ships.values()) have.set(ship.owner, (have.get(ship.owner) ?? 0) + shipsWorth([ship]));
    // Ships and batteries cost different things, so they are counted apart.
    for (const [system, hulls] of this.defences) {
      const holder = this.holdings.get(system);
      if (holder !== undefined && !this.dark.has(system)) have.set(holder, (have.get(holder) ?? 0) + 1000 * hulls.length);
    }
    for (const id of this.accounts.keys()) {
      const now = have.get(id) ?? 0;
      if (this.kept.get(id) === now) continue;
      const first = !this.kept.has(id);
      this.kept.set(id, now);
      if (!first || now > FREE_SHIPS) this.reprice(id, t);
    }
  }

  /** The next moment a player runs out of a resource, or has enough of one again. */
  private nextShortage(account: Account): { at: number; resource: Resource; short: boolean } | null {
    let next: { at: number; resource: Resource; short: boolean } | null = null;
    const output = this.output.get(account.id);
    if (!this.natives || !output) return null;
    for (const resource of RESOURCES) {
      const short = this.shortOf(account.id).includes(resource);
      const at = storeTurns(account.stock[resource], output[resource], account.asOf, short);
      if (at < (next?.at ?? Infinity)) next = { at, resource, short: !short };
    }
    return next;
  }

  /** A player has run out of a resource, or has enough of it again. */
  private setShort(account: Account, resource: Resource, short: boolean, t: number): void {
    this.settleCredits(account, t);
    if (short) account.stock[resource] = 0;
    else account.stock[resource] = Math.max(account.stock[resource], SHORT_UNTIL);
    const now = short ? [...this.shortOf(account.id), resource] : this.shortOf(account.id).filter((other) => other !== resource);
    this.short.set(account.id, RESOURCES.filter((other) => now.includes(other)));
    this.reprice(account.id, t);
  }

  /** Credits per second from the systems a player holds that are not dark, and from traders who are their allies, with what the trade on their supply line adds. */
  private earningsOf(owner: string): number {
    let total = 0;
    for (const [system, holder] of this.holdings) {
      if (holder === owner && !this.dark.has(system)) total += this.yieldOf(system) + (cityPays(this.worksAt(system)) * paceWhen(this.shortOf(owner), 'city') * (this.runs(system, 'pressganger') ? PRESSED_PAY : 1)) / this.pace;
    }
    for (const system of this.alliedPeoples(owner)) {
      if (this.peopleAt(system)?.craft === 'traders') total += this.yieldOf(system) * TRADE_SHARE;
    }
    const earned = total * tradeShare(this.networks.get(owner)?.goods ?? {}) - this.upkeepOf(owner).credits;
    return this.isHere(owner) ? earned : Math.max(0, earned) * AWAY_SHARE;
  }

  /** Whether a player is connected. While they are not they earn less, and use nothing up. */
  private isHere(playerId: string): boolean {
    return !this.natives || this.connections.has(playerId);
  }

  /** What a player has in credits and resources at a given time. An absence fills their stores only so far. */
  private creditsOf(account: Account, t: number): number {
    return creditsAt({ credits: account.credits, income: this.income.get(account.id) ?? 0, asOf: account.asOf }, t, CREDIT_CAP * (this.isHere(account.id) ? 1 : AWAY_FILL));
  }

  private stockOf(account: Account, t: number): Stock {
    return stockAt({ stock: account.stock, output: this.output.get(account.id) ?? noStock(), asOf: account.asOf }, t, STOCK_CAP * (this.isHere(account.id) ? 1 : AWAY_FILL));
  }

  /** Ends a public call: brings supply up to date, then sends out what changed. */
  private finish(now: number): void {
    this.clock = now;
    this.settle(now);
    this.flush();
  }

  /**
   * A convoy flies through a system on its way elsewhere. Enemy ships docked
   * there stop it: it fights each pilot's in turn, and goes on if it beats
   * them all. Any that break off let it by.
   */
  private pass(convoy: Ship[], t: number): void {
    for (const ship of convoy) ship.journey!.passed = (ship.journey!.passed ?? 0) + 1;
    const { stops, passed } = convoy[0]!.journey!;
    const at = stops[passed!]!.id;
    const owner = convoy[0]!.owner;
    let left = convoy;
    const enemies = this.dockedAt(at).filter((s) => this.hostile(s.owner, owner, at, t) && (this.shaken.get(s.id) ?? 0) <= t && !this.heldOff(s.owner, at, t) && !this.hiddenFrom(owner, s.owner, at));
    for (const enemy of new Set(enemies.map((s) => s.owner))) {
      const blockade = enemies.filter((s) => s.owner === enemy);
      const { attacker, defender } = this.fight(left, blockade, at, t, { passing: true });
      if (defender.fled) for (const ship of blockade) if (this.ships.has(ship.id)) this.shaken.set(ship.id, t + paced(SHAKEN_MS, this.pace));
      left = left.filter((ship) => this.ships.has(ship.id));
      if (left.length === 0) return;
      if (attacker.fled) return this.retreat(left, t);
    }
    if (this.halted(left, t) || this.gateShut(left, t)) return;
    // Saved so a restart knows which stops are behind it, but not sent: clients go by the clock.
    for (const ship of left) this.store.saveShip(ship);
  }

  // Patrols: see patrols.ts for what they do.

  /** Whether a ship is being held by a patrol its pilot has not answered. */
  private stopped(ship: Ship): boolean {
    const patrol = this.accounts.get(ship.owner)?.troubles.patrol;
    return !!patrol && !patrol.fighting && !ship.journey && patrol.system === ship.at && patrol.ships.includes(ship.id);
  }

  /** Has a patrol stop a convoy at the system it is passing, if its pilot is far enough from home and out of luck. */
  private halted(convoy: Ship[], t: number): boolean {
    const { owner, journey, order } = convoy[0]!;
    const { stops, passed } = journey!;
    const { id: at, signal } = stops[passed!]!;
    const account = this.accounts.get(owner)!;
    if (!this.dangers || account.pirate || account.troubles.patrol || signal || journey!.prey || order.kind === 'patrol' || order.kind === 'escort') return false;
    const reach = this.reachOf(owner, this.systems.get(at)!);
    const { region } = this.systems.get(at)!;
    if (REACHES[reach]!.stopped === 0 || !this.peopleAt(at) || this.stance(owner, at) === 'ally' || (account.troubles.passes[region] ?? 0) > t) return false;
    if ([...this.accounts.values()].some(({ troubles }) => troubles.patrol?.system === at) || this.random() >= REACHES[reach]!.stopped) return false;
    for (const ship of convoy) {
      ship.at = at;
      ship.journey = null;
      const kept = this.hulls.get(ship.id);
      if (kept) kept.at = t;
      this.changed(ship);
    }
    const size = patrolSize(shipsWorth(convoy), reach);
    const toll = tollFor(shipsWorth(convoy), reach);
    account.troubles.patrol = { owner, system: at, region, left: size, size, toll, until: t + paced(PATROL_MS, this.pace), fighting: false, ships: convoy.map((ship) => ship.id), stoppedAt: t, from: stops[0]!.id, journey: { ...structuredClone(journey!), stops: stops.slice(passed), passed: 0 } };
    this.changedTroubles(account);
    this.supplyStale = true;
    // Whoever is here sees that for themselves, as they do raiders coming.
    this.keepNews(owner, `A patrol of ${size} ships has stopped yours at ${this.placeName(at)}, in ${this.partOf(at)}. It wants ${toll} credits to let ${convoy.length === 1 ? 'it' : 'them'} through.`, { system: at, tone: 'bad' });
    return true;
  }

  private changedTroubles(account: Account): void {
    this.store.saveAccount(account);
    this.touched.players.add(account.id);
  }

  /** What a player does about the patrol that has stopped their ships. */
  answerPatrol(playerId: string, act: PatrolAct): Outcome {
    const now = this.now();
    this.advance(now);
    const outcome = ((): Outcome => {
      const account = this.accounts.get(playerId);
      if (!account) return fail('not-joined', 'Join before giving orders.');
      const { patrol, passes } = account.troubles;
      if (!patrol) return fail('too-late', 'No patrol is holding any of your ships.');
      if (act === 'back') this.sendBack(account, now);
      else if (act === 'fight') {
        patrol.fighting = true;
        this.changedTroubles(account);
      } else {
        if (patrol.fighting) return fail('too-late', 'It is past taking your credits.');
        if (!this.pay(account, patrol.toll, now)) return fail('no-credits', `The toll is ${patrol.toll} credits, and you do not have that.`);
        passes[patrol.region] = now + paced(TOLL_LASTS_MS, this.pace);
        this.endPatrol(account);
        this.goOn(patrol, now);
      }
      return { ok: true };
    })();
    this.finish(now);
    return outcome;
  }

  private endPatrol(account: Account): void {
    account.troubles.patrol = null;
    this.changedTroubles(account);
  }

  /** The ships a patrol stopped that are still where it did. */
  private stoppedBy({ owner, system, ships }: NonNullable<Account['troubles']['patrol']>): Ship[] {
    return this.dockedAt(system).filter((ship) => ship.owner === owner && ships.includes(ship.id));
  }

  /** Has the ships a patrol stopped go on to where they were going, as they were. */
  private goOn(patrol: NonNullable<Account['troubles']['patrol']>, t: number): void {
    const ships = this.stoppedBy(patrol);
    if (ships.length === 0) return;
    const late = t - patrol.stoppedAt;
    const { journey } = patrol;
    const { convoy: _, ...course } = journey;
    const ahead = signalAhead(journey, t - late);
    const signal = ahead && this.signals.get(ahead.id);
    // A signal that has faded since, or will have before they could be there, is no longer worth going to.
    if (ahead && (!signal || ahead.arrives + late >= signal.until)) {
      if (journey.stops.at(-1)!.id !== patrol.system) this.depart(ships, journey.stops.at(-1)!.id, t);
    } else {
      // They get to a signal later, but have to leave it when it fades all the same.
      const stops = course.stops.map((stop) => (stop.signal && signal ? { ...stop, at: signal.until + stop.at - stop.signal.leaves, signal: { ...stop.signal, arrives: stop.signal.arrives + late, leaves: signal.until } } : { ...stop, at: stop.at + late }));
      this.setOut(ships, { ...course, stops }, t);
    }
    for (const ship of ships) this.changed(ship);
  }

  /** Has the ships a patrol stopped go back where they came from. Nobody stops them on the way. */
  private sendBack(account: Account, t: number): void {
    const { patrol } = account.troubles;
    if (!patrol) return;
    this.endPatrol(account);
    const ships = this.stoppedBy(patrol);
    if (ships.length === 0 || patrol.from === patrol.system) return;
    this.depart(ships, patrol.from, t);
    if (ships[0]!.journey) this.waveThrough(account, ships[0]!.journey);
    for (const ship of ships) this.changed(ship);
  }

  /** Has no patrol stop a player's ships on a journey they had no choice about. */
  private waveThrough(account: Account, { stops }: Journey): void {
    const { passes } = account.troubles;
    for (const { id, at } of stops) {
      const { region } = this.systems.get(id)!;
      passes[region] = Math.max(passes[region] ?? 0, at);
    }
    this.changedTroubles(account);
  }

  /** A patrol at a system is being fought, and has lost ships to the players listed. */
  private patrolFought(system: string, lost: readonly (string | null)[], t: number): void {
    const account = [...this.accounts.values()].find(({ troubles }) => troubles.patrol?.system === system);
    if (!account) return;
    const patrol = account.troubles.patrol!;
    if (patrol.fighting && lost.length === 0) return;
    patrol.fighting = true;
    patrol.left -= lost.length;
    this.changedTroubles(account);
    if (lost.length > 0) this.earn(account.id, PATROL_BOUNTY * lost.length, t);
    if (patrol.left > 0) return;
    account.troubles.passes[patrol.region] = Math.max(account.troubles.passes[patrol.region] ?? 0, t + paced(BEATEN_LASTS_MS, this.pace));
    this.endPatrol(account);
    this.tell(account.id, `The patrol at ${this.placeName(system)} is beaten. The rest of ${this.partOf(system)} will leave your ships be for a while.`, { system, tone: 'good', log: true });
  }

  // Raids on what players have built: see raids.ts for what they do.

  /** The player whose system raiders are in to break into something, if there are any. */
  private sackAt(system: string): Account | null {
    const account = this.accounts.get(this.holdings.get(system) ?? '');
    return account?.troubles.raid?.system === system && account.troubles.raid.here ? account : null;
  }

  /** What there is at a system to put raiders off, or to fight them. */
  private guardsAt(owner: string, system: string, t: number): number {
    const ships = this.dockedAt(system).filter((ship) => !this.hostile(ship.owner, owner, system, t) && !this.roaming(ship)).length;
    return ships + (this.dark.has(system) ? 0 : this.gunsAt(system).length) + this.levyAt(system).length + this.fortAt(system).length * FORTRESS_WORTH;
  }

  /** Raiders look for something of a player's that is near a den of theirs and poorly guarded. */
  private lookForPrize(account: Account, t: number): void {
    const { troubles, id } = account;
    const first = troubles.sackDue === 0;
    const held = [...this.holdings].filter(([, holder]) => holder === id).map(([system]) => system);
    troubles.sackDue = t + paced(sackGap(held.length, this.connections.has(id), this.random) * this.gap, this.pace);
    this.store.saveAccount(account);
    if (first || account.pirate || held.length < RAIDED_FROM) return;
    const easy = held.flatMap((system) => this.easyFor(account, system, this.densBy(system), held.length, t));
    if (easy.length === 0) return;
    const { system, target, dens, strength } = easy[Math.floor(this.random() * easy.length)]!;
    const from = dens[Math.floor(this.random() * dens.length)]!;
    if (this.paidOff(id, from)) return this.tell(id, `Raiders from ${this.placeName(from)} have let ${this.placeName(system)} be, as agreed.`, { system });
    this.sendRaid(account, { system, target, from, strength }, held.length, t);
  }

  /** What raiders from some dens could break into at a system of a player's, if anything, and how many would: nothing if little of it is left unguarded. */
  private easyFor({ id }: Account, system: string, dens: string[], holds: number, t: number): { system: string; target: string; dens: string[]; strength: number }[] {
    const target = dens.length === 0 || this.dark.has(system) || this.live.has(system) || this.raidAt(system) || this.enemiesAt(id, system, t) ? null : prizeOf(this.worksAt(system));
    if (target === null) return [];
    const strength = sackStrength(this.worksAt(system), this.reachOf(id, this.systems.get(system)!), holds, dens.length) + Number(this.after === 'break');
    return putsOff(this.guardsAt(id, system, t), strength) ? [] : [{ system, target, dens, strength }];
  }

  /** Has raiders from a den set out for something of a player's, who is warned. */
  private sendRaid(account: Account, { system, target, from, strength }: { system: string; target: string; from: string; strength: number }, holds: number, t: number, paid?: string): void {
    const { troubles, id } = account;
    const comesAt = t + paced(RAID_WARNING_MS, this.pace) * (this.senses(id, system, t) || this.works.get(system)?.role === 'watch' ? 2 : 1);
    const band = gatherBand(Math.max(2, strength * sackShare(this.random)), holds, this.random);
    const left = band.length;
    troubles.raid = { system, from, target, left, band, comesAt, until: comesAt + paced(SACK_MS, this.pace), ...(paid !== undefined && { paid }) };
    this.changedTroubles(account);
    this.reliefStale = true;
    this.keepNews(id, `${fleetText(band)} from ${from === system ? 'the den there' : this.placeName(from)} are making for ${this.workName(system, readDepot(target)!)} at ${this.placeName(system)}.${paid === undefined ? '' : ' They seem to know just where they are going.'}`, { topic: 'raid', system, tone: 'bad' });
  }

  /** Raiders get to where they were going, or have had time to do what they came for. */
  private tendRaid(account: Account, t: number): void {
    const { troubles, id } = account;
    const { raid } = troubles;
    if (!raid) return this.lookForPrize(account, t);
    const { system } = raid;
    if (!raid.here) {
      if (!this.worksAt(system).some((work) => depotId(work) === raid.target && inAction(work))) raid.target = prizeOf(this.worksAt(system)) ?? '';
      if (raid.target === '' || this.live.has(system) || this.raidAt(system)) return this.endRaid(account);
      raid.here = true;
      this.changedTroubles(account);
      return this.keepNews(id, raid.rebels ? `The ships that came to help the resistance are at ${this.placeName(system)}, fighting for ${this.workName(system, readDepot(raid.target)!)}.` : `Raiders are at ${this.placeName(system)}, after ${this.workName(system, readDepot(raid.target)!)}.`, { topic: 'raid', system, tone: 'bad' });
    }
    if (raid.won) return this.liberated(account, new Map(), t);
    if (this.guardsAt(id, system, t) > 0 && this.attended(system, t) && t < raid.comesAt + paced(SACK_MS, this.pace) + LANDFALL_LIMIT_MS) {
      raid.until = t + 1000;
      return this.changedTroubles(account);
    }
    this.settleSack(account, t);
  }

  private endRaid(account: Account): void {
    account.troubles.raid = null;
    this.changedTroubles(account);
  }

  /** Works out at once how whatever is at a system does against the raiders there. If they are not beaten, they have what they came for. */
  private settleSack(account: Account, t: number, chosen?: string): void {
    const raid = account.troubles.raid!;
    const { left, beaten, by, cost, bounty } = this.repel(account.id, raid.system, bandOf(raid), t, !raid.rebels, chosen);
    Object.assign(raid, { left: left.length, band: left });
    if (raid.rebels) return beaten ? this.broken(account, by, cost) : this.liberated(account, cost, t);
    if (beaten) this.raidBeaten(account, by, bounty, cost);
    else {
      // With nobody to stop them they have whatever is building there too.
      const [rigger] = this.riggersOf(account.id).filter((one) => one.at === raid.system && !one.journey && one.job);
      this.sacked(account, cost, t);
      if (rigger) this.riggersFell(raid.system, [{ id: rigger.id, by: null }], t);
    }
  }

  private raidBeaten(account: Account, by: string, more: string, cost: ReadonlyMap<string, string>): void {
    const { system, paid } = account.troubles.raid!;
    const place = this.placeName(system);
    this.endRaid(account);
    for (const helper of new Set([by, ...cost.keys()])) this.characters.did('helped', helper, account.id, this.clock, system);
    this.count(by, 'saved');
    this.tell(account.id, `The raiders at ${place} were driven off, with nothing.${by === account.id ? more : ` You have ${this.nameOf(by)} to thank.`}${cost.get(account.id) ?? ''}`, { topic: 'raid', system, tone: 'good', log: true });
    if (paid !== undefined) this.talked(account, system, paid);
    for (const ally of new Set([by, ...cost.keys()])) if (ally !== account.id) this.tell(ally, `Your ships drove raiders off from ${this.nameOf(account.id)}'s ${place}.${ally === by ? more : ''}${cost.get(ally) ?? ''}`, { system, tone: 'good', log: true });
  }

  /** Raiders have broken into what they came for. It is out of action until it mends, and what they took is in their den. */
  private sacked(account: Account, cost: ReadonlyMap<string, string>, t: number): void {
    const { system, target, from, paid } = account.troubles.raid!;
    this.endRaid(account);
    const at = readDepot(target)!;
    const work = this.worksAt(system).find((other) => other.body === at.body && other.kind === at.kind);
    if (!work) return;
    this.changeWorks(system, { works: this.worksAt(system).map((other) => (other === work ? { ...work, hurt: true, mendsAt: t + this.mendMs(system) } : other)) }, t);
    this.sway(this.governorAt(system), LOYALTY.damaged, t);
    // What waits there goes first, and then what is in store.
    const taken = noStock();
    const pile = this.piles.get(system);
    const waiting = pile ? pileAt(pile, t) : noStock();
    this.settleCredits(account, t);
    const haul = haulFrom(work);
    for (const resource of RESOURCES) {
      const here = Math.min(waiting[resource], haul[resource]);
      const stored = Math.min(account.stock[resource], haul[resource] - here);
      waiting[resource] -= here;
      account.stock[resource] -= stored;
      taken[resource] = Math.floor(here + stored);
    }
    if (pile) this.setPile(system, waiting, pile.output, t);
    this.store.saveAccount(account);
    const some = totalOf(taken) > 0;
    const standing = this.denAt(from) !== null;
    // What they bring home is something to live on.
    if (some) this.feed(from);
    if (paid !== undefined && this.accounts.has(paid)) this.tell(paid, `The raiders you sent broke into ${this.workName(system, work)} of ${this.nameOf(account.id)}'s at ${this.placeName(system)}.${standing && some ? ` What they took is in their den at ${this.placeName(from)}.` : ''}`, { system, tone: 'good', log: true });
    if (standing && some) this.changeOutskirts(from, { loot: addStock(this.outskirts.get(from)?.loot ?? noStock(), taken, LOOT_CAP) });
    this.reprice(account.id, t);
    this.tell(account.id, `Raiders broke into ${this.workName(system, work)}${some ? ` and took ${stockWords(taken)}` : ''}. It is out of action until it mends.${standing && some ? ` What they took is in their den at ${this.placeName(from)}: destroy that to get it back${this.paidOff(account.id, from) ? '' : ', or pay them to stay away'}.` : ''}${cost.get(account.id) ?? ''}`, { topic: 'raid', system, tone: 'bad', log: true });
    for (const [ally, theirs] of cost) if (ally !== account.id) this.tell(ally, `Raiders beat your ships at ${this.placeName(system)}.${theirs}`, { system, tone: 'bad', log: true });
  }

  /** Puts off what is to happen to a player for as long as nobody could have played. */
  private putOff({ troubles }: Account, ms: number): void {
    const { patrol, raid } = troubles;
    if (troubles.sackDue > 0) troubles.sackDue += ms;
    if (raid) Object.assign(raid, { comesAt: raid.comesAt + ms, until: raid.until + ms });
    if (patrol) patrol.until += ms;
  }

  /** A convoy reaches its destination. Whatever nothing destroys docks, and starts a claim. */
  private arrive(convoy: Ship[], t: number): void {
    const at = convoy[0]!.journey!.stops.at(-1)!.id;
    if (convoy[0]!.journey!.prey) this.tell(convoy[0]!.owner, `Your ships are back at ${this.placeName(at)}. They did not meet the freighter.`);
    for (const ship of convoy) {
      ship.at = at;
      ship.journey = null;
      // Damage starts to mend from now.
      const kept = this.hulls.get(ship.id);
      if (kept) kept.at = t;
    }
    this.findLair(convoy[0]!.owner, at);
    this.askToGo(convoy[0]!.owner, at);
    for (const ship of this.engage(convoy, at, t)) {
      this.beginClaim(ship, t);
      if (ship.order.kind === 'patrol') {
        // A patrol turns round at each end, unless it has found something to claim.
        const [a, b] = ship.order.between;
        if (ship.claim || this.contested(ship.owner, at, t) || (at !== a && at !== b)) ship.order = { kind: 'guard' };
        else ship.journey = planJourney(this.graphOf(ship.owner), at, at === a ? b : a, t, this.blockadesAgainst(ship.owner), this.speedOf(ship, at === a ? b : a) * this.relayAt(ship.owner, at, t));
        if (ship.order.kind === 'patrol' && !ship.journey) ship.order = { kind: 'guard' };
      }
      this.changed(ship);
    }
  }

  /**
   * Plays out one player's ships docking where there may be enemies, and
   * returns those that survive. They wait at its edge, out of reach, for their
   * pilot to fly them in or leave them to fight: see autofight(). Without
   * natives there is no such choice, and they fight at once until one side is
   * gone: the system's holder with its batteries first, then anyone else.
   */
  private engage(ships: Ship[], at: string, t: number): Ship[] {
    const owner = ships[0]!.owner;
    const holder = this.holdings.get(at);
    if (this.natives) return ships;
    let left = ships;
    const enemies = this.dockedAt(at).filter((s) => this.hostile(s.owner, owner, at, t));
    const armed = holder !== undefined && this.defences.has(at) && !this.dark.has(at) && this.hostile(owner, holder, at, t);
    for (const enemy of new Set([...(armed ? [holder] : []), ...enemies.map((s) => s.owner)])) {
      if (left.length === 0) break;
      this.fight(left, enemies.filter((s) => s.owner === enemy), at, t, { passing: false, stand: 'both', garrison: armed && enemy === holder ? 'batteries' : null });
      left = left.filter((ship) => this.ships.has(ship.id));
    }
    return left;
  }

  /**
   * A lost ship stays lost: its owner builds another at a system they hold.
   * Only a player with no ships, none being built and nowhere to build one is
   * given a ship, so that nobody is knocked out for good.
   */
  private relaunch(t: number, ...owners: string[]): void {
    for (const owner of owners) {
      if (this.fleetOf(owner).length > 0) continue;
      if (this.pirates.has(owner) && this.carriesOn(this.accounts.get(owner)!, t)) continue;
      const canBuild = [...this.holdings].some(([system, holder]) => holder === owner && !this.dark.has(system) && (this.shipyardAt(system) || this.accounts.get(owner)!.capital === null)) || this.buildsOf(owner).some((build) => build.fit !== 'rigger' && !this.dark.has(build.at));
      if (!canBuild) this.launch(owner, t);
    }
  }

  /** Starts a docked ship claiming the system it is at, unless its owner or an ally holds it or a fleetmate is already at it. */
  private beginClaim(ship: Ship, t: number): void {
    const holder = this.holdings.get(ship.at);
    const friendly = holder !== undefined && !this.hostile(holder, ship.owner, ship.at, t);
    const underWay = this.dockedAt(ship.at).some((s) => s !== ship && s.owner === ship.owner && s.claim);
    if (friendly || underWay || this.hasRisen(ship.at) || this.barred(ship.owner, ship.at) || (this.natives && (this.roaming(ship) || this.heldOff(ship.owner, ship.at, t) || this.contested(ship.owner, ship.at, t)))) {
      ship.claim = null;
      return;
    }
    // Taking a supplied system from its holder is a siege, which lasts until
    // their next watch is over, or for a day if they are away. A dark system resists no more than a free one.
    const siege = holder !== undefined && !this.dark.has(ship.at);
    // A free system is taken by destroying its wardens and then its raiders, and then at once.
    if (this.natives && holder === undefined) {
      ship.claim = this.wardensAt(ship.at) > 0 || this.warlordsFort(ship.at) || this.raidersHold(ship.at) ? null : { startedAt: t, doneAt: t };
      return;
    }
    ship.claim = { startedAt: t, doneAt: siege ? awayNotice(siegeEndsAt(this.accounts.get(holder!)!.watch, t, this.pace), t, this.gone(holder!)) : t + paced(CLAIM_MS, holder === undefined ? this.paceFor(ship.owner, t) : this.pace) };
    if (siege) this.reliefStale = true;
  }

  private completeClaim(ship: Ship, t: number): void {
    ship.claim = null;
    this.changed(ship);
    const previous = this.holdings.get(ship.at);
    // An ally may have claimed it first; allies do not take from each other.
    if (previous && !this.hostile(previous, ship.owner, ship.at, t)) return;
    this.capture(this.governorAt(ship.at), ship.owner, ship.at);
    this.holdings.set(ship.at, ship.owner);
    // Raiders give a pilot with something new to lose time to look after it.
    if (this.heldBy(ship.owner) === RAIDED_FROM) {
      const { troubles } = this.accounts.get(ship.owner)!;
      troubles.sackDue = Math.max(troubles.sackDue, t + paced(SACK_GAP_MS, this.pace));
    }
    this.stoodBefore.delete(ship.at);
    // Whether it is supplied is worked out afresh for its new holder.
    this.darkAt.delete(ship.at);
    this.dark.delete(ship.at);
    this.supplyStale = true;
    const loser = previous ? this.accounts.get(previous) : undefined;
    const taker = this.nameOf(ship.owner);
    const resting = this.restingAt(ship.at);
    if (previous) this.characters.did(resting ? 'relic' : 'system', ship.owner, previous, t, ship.at, resting?.id);
    const wild = this.wild.get(ship.at);
    // Whoever destroyed any of a people's wardens bears a grudge from them, which says how they came to be taken.
    const hard = previous === undefined && this.unrest.has(ship.at);
    const forced = hard || previous !== undefined || (!(wild && !wild.taken) && !this.strongholds.has(ship.at) && (this.trust.get(ship.owner)?.get(ship.at) ?? 0) <= GRUDGE_TRUST);
    if (forced || this.strongholds.has(ship.at) || (wild && !wild.taken)) this.count(ship.owner, 'system');
    this.settleDown(ship.at);
    if (this.dangers && forced && this.heldBy(ship.owner) > RESTLESS_FROM) {
      this.changeUnrest({ system: ship.at, level: hard ? UNREST_BESIEGED : UNREST_TAKEN, risesAt: null, worlds: null, hands: 0, up: 0, foughtAt: null });
      this.tell(ship.owner, `The people of ${this.placeName(ship.at)} are restless. Build there to win them over, or they may rise.`, { system: ship.at, tone: 'bad', log: true });
    }
    if (wild && !wild.taken) {
      this.changeWild({ ...wild, taken: true, survivors: undefined });
      if (wild.survivors) this.tell(ship.owner, `The people who got away from ${this.placeName(ship.at)} are coming home.`, { system: ship.at, tone: 'good', log: true });
      this.record('conquest', `${taker} won ${this.placeName(ship.at)} back from the wild.`, ship.at, ship.owner);
      if (wild.worth > 0) this.tell(ship.owner, `${this.placeName(ship.at)} is yours. What the Tide carried off is still in its outskirts: ${wild.worth} credits${wild.breakers > 0 ? `, guarded by ${fleetText(Array(wild.breakers).fill('breaker'))}` : ''}.`, { system: ship.at, tone: 'good', log: true });
    }
    if (loser?.capital === ship.at) this.record('capital', `${taker} took ${this.placeName(ship.at)}, ${loser.name}'s capital.`, ship.at, ship.owner);
    else if (loser && this.tierOf.get(ship.at) === 1) this.record('conquest', `${taker} took ${this.placeName(ship.at)} from ${loser.name}.`, ship.at, ship.owner);
    // The computer's pilots take so many that nothing else would be left to read.
    else if (!loser && !resting && !(wild && !wild.taken) && this.accounts.get(ship.owner)!.bot === null && this.heldBy(ship.owner) > 1) {
      this.record('conquest', `${taker} took ${this.placeName(ship.at)}${this.heldBy(ship.owner) === 2 ? ', their first beyond home' : ''}.`, ship.at, ship.owner);
    }
    if (resting) this.record('relic', `${taker} took ${this.placeName(ship.at)}, where ${relicKind(resting.id).name} rests.`, ship.at, ship.owner);
    if (loser) this.keepNews(loser.id, `${taker} took ${this.placeName(ship.at)}${loser.capital === ship.at ? ', your capital' : ' from you'}.`, { system: ship.at, tone: 'bad', log: true });
    if (loser?.capital === ship.at) loser.capital = null;
    // A player's first system, or their first after losing their capital, becomes their capital.
    const winner = this.accounts.get(ship.owner)!;
    if (winner.pirate) this.comeBack(winner, ship.at, t);
    // Whoever takes a system themselves has chosen how to go on.
    if (winner.ruin && winner.ruin.start !== ship.at) this.setRuin(winner, null);
    if (winner.capital === null) {
      winner.capital = ship.at;
      this.settleDown(ship.at);
    }
    // What is built there is theirs now. Taken by force, or by the Tide before them, it has to mend first.
    const mendsAt = t + this.mendMs(ship.at);
    if (this.works.has(ship.at)) this.changeWorks(ship.at, { works: previous ? this.damaged(ship.at, mendsAt) : this.worksAt(ship.at).map((work) => ({ ...work, mendsAt: work.hurt ? mendsAt : null })), guards: 0, returnsAt: null, role: undefined }, t);
    this.greatTaken(ship.at, ship.owner, previous ?? null, t);
    const waiting = this.piles.get(ship.at);
    const found = waiting ? pileAt(waiting, t) : noStock();
    if (totalOf(found) >= LEAST_LOAD && previous) this.tell(ship.owner, `${stockWords(found)} was waiting at ${this.placeName(ship.at)}. It is yours now.`);
    if (previous) this.reprice(previous, t);
    this.reprice(ship.owner, t);
    if (loser) this.ruined(loser, ship.at);
    if (previous) this.relaunch(t, previous);
    if (this.wardensAt(ship.at) > 0) this.scatter(ship.at, t, [ship.owner]);
    // Defences do not change sides: a captured system starts with none, which nobody has to keep.
    this.setDefence(ship.at, []);
    this.kept.set(ship.owner, -1);
    // Allies docked alongside were claiming it too; they stop.
    for (const other of this.dockedAt(ship.at)) {
      if (!other.claim) continue;
      other.claim = null;
      this.changed(other);
    }
  }

  /** Sets a held system's batteries, saves them and queues them for the next delta. */
  private setDefence(system: string, hulls: readonly number[]): void {
    // Whether there are any at all decides what enemies there can do.
    if (this.natives && this.defences.has(system) !== hulls.length > 0) this.supplyStale = this.claimsStale = true;
    this.wear.delete(system);
    if (hulls.length > 0) this.defences.set(system, hulls.map((hull) => Math.ceil(hull)));
    else this.defences.delete(system);
    this.store.saveHolding(this.holding(system));
    this.touched.holdings.add(system);
  }

  private holding(system: string): Holding {
    const hulls = this.defences.get(system) ?? [];
    return { system, owner: this.holdings.get(system)!, defence: hulls.length, ...(hulls.some((hull) => hull < BATTERY.hull) && { hulls: [...hulls] }), darkAt: this.darkAt.get(system) ?? null };
  }

  /**
   * Whether two players are enemies at a system at a given time: they are
   * different, not allied, and if their alliance is breaking, the break has
   * reached that system.
   */
  private hostile(a: string, b: string, at: string, t = this.clock): boolean {
    if (a === b || this.accounts.get(a)?.allies.includes(b)) return false;
    const rift = this.rifts.get(this.riftOf.get(pairKey(a, b)) ?? '');
    return !rift || t >= riftReachesAt(rift, this.hoursTo(rift.origin)[this.graph.index.get(at)!]!, this.pace);
  }

  /** Systems where a ship hostile to this player is docked, and not held off. Routes go round them. */
  private blockadesAgainst(playerId: string): Set<string> {
    const systems = new Set<string>();
    for (const ship of this.ships.values()) {
      if (!ship.journey && this.hostile(ship.owner, playerId, ship.at) && !this.heldOff(ship.owner, ship.at) && !this.hiddenFrom(playerId, ship.owner, ship.at)) systems.add(ship.at);
    }
    return systems;
  }

  /**
   * Gives a player a ship: at their capital or another system of theirs that
   * is not under attack, or failing that at a free one far from everyone else.
   */
  private launch(owner: string, t: number): void {
    const occupied = new Map<string, string>();
    for (const ship of this.ships.values()) {
      if (!ship.journey) occupied.set(ship.at, ship.owner);
    }
    const pick = (systems: string[]) => systems[Math.floor(this.random() * systems.length)]!;
    const safe = (system: string) => (occupied.get(system) ?? owner) === owner;
    const capital = this.accounts.get(owner)?.capital;
    let candidates = [...this.holdings].filter(([system, holder]) => holder === owner && safe(system)).map(([system]) => system);
    if (capital && candidates.includes(capital)) candidates = [capital];
    // New players and players with nothing left start at the best kind of free
    // system there is for it, at the one furthest from the other players.
    // They settle on nobody's allies.
    const befriended = new Set([...this.trust.keys()].flatMap((id) => this.alliedPeoples(id)));
    // Nor on a relic, which must be won.
    const relics = new Set([...this.relics.values()].map((relic) => relic.at));
    // The first time round, only those with a system next to them that can be made easy to take.
    for (const systems of [...this.starts.map((group) => group.filter((system) => !this.natives || this.firstsBy(owner, system).length > 0)), ...this.starts]) {
      if (candidates.length > 0) break;
      const free = systems.filter((system) => !this.holdings.has(system) && !occupied.has(system) && !befriended.has(system) && !relics.has(system) && system !== this.story?.season.home && !this.wild.has(system) && !this.strongholds.has(system) && !this.raidersHold(system) && !this.hasRisen(system) && !this.lairs.has(system));
      candidates = this.furthestFromOthers(owner, free);
    }
    if (candidates.length === 0) candidates = [...this.tierOf.keys()].filter(safe);
    if (candidates.length === 0) candidates = [...this.tierOf.keys()];
    const ship: Ship = { id: newShipId(t), owner, at: pick(candidates), journey: null, claim: null, order: { kind: 'guard' }, fit: 'cutter' };
    // Whoever starts somewhere new finds it unguarded.
    if (!this.holdings.has(ship.at) && this.wardensAt(ship.at) > 0) this.scatter(ship.at, t, []);
    // Nor is there much to fear round it: one raider, and no den for more to come from.
    if (this.natives && !this.holdings.has(ship.at)) {
      this.pacify(ship.at, HOME_RAIDERS);
      const [first] = this.firstsBy(owner, ship.at);
      if (first !== undefined) this.pacify(first, FIRST_RAIDERS);
    }
    // And with a small city to begin with.
    const main = systemDetail(this.seed, this.systems.get(ship.at)!).bodies.findIndex((body) => body.main);
    if (this.natives && !this.holdings.has(ship.at) && !this.worksAt(ship.at).some((work) => work.kind === 'city' && work.body === main)) {
      this.changeWorks(ship.at, { works: [...this.worksAt(ship.at), { body: main, kind: 'city', level: 1, doneAt: null, hurt: false, mendsAt: null }] }, t);
    }
    if (this.natives && this.riggersOf(owner).length === 0) this.giveRigger(owner, ship.at);
    this.ships.set(ship.id, ship);
    const account = this.accounts.get(owner)!;
    if (account.ruin) this.setRuin(account, { ...account.ruin, start: ship.at });
    this.beginClaim(ship, t);
    // Nor do its raiders come for it.
    if (this.raidersHold(ship.at) && !this.contested(owner, ship.at, t)) ship.claim = { startedAt: t, doneAt: t };
    this.changed(ship);
  }

  /**
   * The systems a new pilot with a home at one could take first: a step from
   * it, so that they are supplied at once, free, with one warden and nobody
   * about. Those whose people would fight anyway come first, as the others
   * could be friends, and then those with the least to clear away.
   */
  private firstsBy(owner: string, home: string): string[] {
    const relics = new Set([...this.relics.values()].map((relic) => relic.at));
    const near = new Set(this.graph.edges[this.graph.index.get(home)!]!.map((edge) => this.graph.ids[edge.to]!));
    const free = [...near].filter((id) => id !== home && isBeginners(this.seed, this.systems.get(id)!) && this.wardensAt(id) > 0 && !this.holdings.has(id) && !this.wild.has(id) && !relics.has(id) && id !== this.story?.season.home);
    const open = free.filter((id) => ![...this.ships.values()].some((ship) => !ship.journey && ship.at === id) && ![...this.trust.keys()].some((other) => other !== owner && this.stance(other, id) === 'ally'));
    const hard = (id: string) => (this.stance(owner, id) === 'enemy' ? 0 : 2) + (this.denAt(id) === null ? 0 : 1);
    return open.sort((a, b) => hard(a) - hard(b));
  }

  /** Leaves this many raiders at most in a system's outskirts, the weakest, and no den. */
  private pacify(system: string, left: number): void {
    const den = this.denAt(system);
    const { raiders, pack } = this.planOf(system);
    const worth = (n: number) => RAIDERS[craftOfRaider(n, pack)].worth;
    const all = raiders.map((_, n) => n).sort((a, b) => worth(b) - worth(a) || a - b);
    const downed = new Set([...(this.outskirts.get(system)?.downed ?? []), ...all.slice(0, Math.max(0, all.length - left))]);
    this.changeOutskirts(system, { ...(den !== null && { gone: den }), downed: [...downed], crew: null, out: [], loot: null });
  }

  /**
   * Of some systems, the ones whose nearest other player is furthest away in
   * travel time. A player is wherever their capital is, or their ships if
   * they have none. With nobody else about, every system qualifies.
   */
  private furthestFromOthers(owner: string, systems: string[]): string[] {
    const others = new Set<string>();
    for (const account of this.accounts.values()) {
      if (account.id === owner) continue;
      if (account.capital !== null) others.add(account.capital);
      else for (const ship of this.fleetOf(account.id)) others.add(ship.journey ? ship.journey.stops[ship.journey.stops.length - 1]!.id : ship.at);
    }
    if (others.size === 0) return systems;
    const fields = [...others].map((system) => this.hoursTo(system));
    let best: string[] = [];
    let bestHours = -1;
    for (const system of systems) {
      const index = this.graph.index.get(system)!;
      const nearest = Math.min(...fields.map((hours) => hours[index]!));
      if (nearest > bestHours) {
        best = [system];
        bestHours = nearest;
      } else if (nearest === bestHours) best.push(system);
    }
    return best;
  }

  private nameOf(playerId: string): string {
    return this.accounts.get(playerId)?.name ?? 'A pilot';
  }

  private placeName(system: string | null): string {
    return (system && this.systemName.get(system)) ?? 'an unknown system';
  }

  /** The chronicle as a player who joins is sent it: the latest, and more of what is about them. */
  chronicleOf(playerId: string): ChronicleEntry[] {
    const account = this.accounts.get(playerId);
    return chronicleFor(this.chronicle, account ? { id: playerId, name: account.name, allies: account.allies, holds: (system) => this.holdings.get(system) === playerId } : null);
  }

  /** Writes an entry in the chronicle: saved for good, and sent with the next delta. */
  private record(kind: ChronicleKind, text: string, system: string | null, who: string | null): void {
    const entry: ChronicleEntry = { id: (this.chronicle.at(-1)?.id ?? 0) + 1, at: Math.round(this.clock), kind, text, system, who };
    this.chronicle.push(entry);
    if (this.chronicle.length > CHRONICLE_KEPT) this.chronicle.shift();
    this.store.saveChronicle(entry);
    this.touched.chronicle.push(entry);
  }

  /** Removes a ship. A relic it was carrying falls to `at`, the system where it was lost. */
  private destroy(ship: Ship, at: string = ship.at): void {
    const cargo = this.cargoOf(ship.id);
    if (cargo) {
      this.setRelic(cargo, at, null);
      this.record('relic', `${relicKind(cargo.id).name} fell at ${this.placeName(cargo.at)} when ${this.nameOf(ship.owner)}'s ship was lost.`, cargo.at, this.holdings.get(cargo.at) ?? null);
    }
    // One the Tide has destroyed is one it does not have to look for any more.
    const strike = strikeOn(this.tide, at) ?? overrunOn(this.tide, at);
    if (strike?.breakers) this.tide.taken = (this.tide.taken ?? 0) + 1;
    if (ship.fit === 'flagship') this.record('battle', `${this.nameOf(ship.owner)}'s flagship was destroyed ${this.lairs.has(at) ? `in ${this.partOf(at)}` : `at ${this.placeName(at)}`}.`, this.lairs.has(at) ? null : at, null);
    this.supplyStale = true;
    this.reliefStale = true;
    this.claimsStale = true;
    this.ships.delete(ship.id);
    this.hulls.delete(ship.id);
    this.shaken.delete(ship.id);
    this.forgetDamage(ship.id);
    this.store.deleteShip(ship.id);
    this.touched.ships.delete(ship.id);
    this.touched.gone.push(ship.id);
  }

  /** Records a new or altered ship: keeps it, saves it and queues it for the next delta. */
  private changed(ship: Ship): void {
    this.supplyStale = true;
    this.reliefStale = true;
    this.claimsStale = true;
    this.freightStale = true;
    this.ships.set(ship.id, ship);
    this.store.saveShip(ship);
    this.touched.ships.add(ship.id);
  }

  /** Moves a player's count of credits and resources up to time `t`. */
  private settleCredits(account: Account, t: number): void {
    account.credits = this.creditsOf(account, t);
    account.stock = this.stockOf(account, t);
    account.asOf = Math.max(account.asOf, t);
  }

  /** Takes a price from a player's credits if they have it. Changes nothing if they do not. */
  private pay(account: Account, cost: number, t: number): boolean {
    if (this.creditsOf(account, t) < cost) return false;
    this.settleCredits(account, t);
    account.credits -= cost;
    this.store.saveAccount(account);
    this.touched.players.add(account.id);
    return true;
  }

  /** Takes a price in credits and resources from a player if they have all of it. If not, takes nothing and says what is missing. */
  private spend(account: Account, price: Price, t: number): string[] {
    const missing = shortOf(price, this.creditsOf(account, t), this.stockOf(account, t));
    if (missing.length > 0 || !this.pay(account, price.credits, t)) return missing;
    for (const resource of RESOURCES) account.stock[resource] -= price[resource] ?? 0;
    this.store.saveAccount(account);
    return [];
  }

  /** What a ship costs beside credits. */
  private stockFor(fit: Fit): Partial<Stock> {
    return this.natives ? FIT_STOCK[fit] : {};
  }

  /** Gives a player resources. */
  private gatherStock(playerId: string, stock: Partial<Stock>, t: number): void {
    const account = this.accounts.get(playerId);
    if (!account) return;
    this.settleCredits(account, t);
    account.stock = addStock(account.stock, stock, STOCK_CAP * (this.isHere(playerId) ? 1 : AWAY_FILL));
    this.store.saveAccount(account);
    this.touched.players.add(playerId);
  }

  // Freighters: see freight.ts for what they do.

  /** The systems whose output needs no carrying: a player's capital, and where the Lantern rests if it is theirs. */
  private hubsOf(owner: string): string[] {
    return this.hubs.get(owner) ?? [];
  }

  /** The freighter that carries for a system, if there is one. */
  private freighterOf(home: string): Freighter | undefined {
    return [...this.freighters.values()].find((freighter) => freighter.home === home && this.holdings.get(home) === freighter.owner);
  }

  /** The freighter that raiders have stopped at a system, if they have one there. */
  private raidAt(system: string): Freighter | null {
    for (const freighter of this.freighters.values()) if (freighter.raid && freighter.at === system) return freighter;
    return null;
  }

  /** The freighters lying at a system. One that has just been robbed there has fled for a moment. */
  private freightAt(system: string, t: number): Freighter[] {
    return [...this.freighters.values()].filter((freighter) => !freighter.journey && freighter.at === system && freighter.since <= t);
  }

  private setPile(system: string, stock: Stock, output: Stock, t: number): void {
    const pile: Pile = { system, stock, output, asOf: t };
    this.piles.set(system, pile);
    this.store.savePile(pile);
    this.touched.piles.add(system);
  }

  /** Brings what waits in a player's systems up to date with what is made there. At their capital nothing waits: it goes into their stores. */
  private stack(owner: string, t: number): void {
    if (!this.natives) return;
    const hubs = this.hubsOf(owner);
    for (const system of this.works.keys()) {
      if (this.holdings.get(system) !== owner) continue;
      const pile = this.piles.get(system);
      const output = noStock();
      if (!hubs.includes(system) && !this.dark.has(system)) {
        const yields = this.yieldsAt(owner, system);
        for (const resource of RESOURCES) output[resource] = (yields[resource] / this.pace) * (this.isHere(owner) ? 1 : AWAY_SHARE);
      }
      if (!pile && totalOf(output) === 0) continue;
      const waiting = pile ? pileAt(pile, t) : noStock();
      if (hubs.includes(system)) {
        if (totalOf(waiting) === 0 && totalOf(pile!.output) === 0) continue;
        this.setPile(system, noStock(), noStock(), t);
        this.gatherStock(owner, waiting, t);
      } else if (!pile || RESOURCES.some((resource) => pile.output[resource] !== output[resource])) this.setPile(system, waiting, output, t);
      this.freightStale = true;
    }
  }

  /** Whether a system has anything for a freighter to carry, now or in time. */
  private hasFreight(owner: string, system: string): boolean {
    if (this.holdings.get(system) !== owner || this.hubsOf(owner).includes(system)) return false;
    return totalOf(yieldsOf(this.population.get(system)!, this.worksAt(system))) > 0 || totalOf(this.piles.get(system)?.stock ?? {}) >= LEAST_LOAD;
  }

  /** Makes and retires freighters, so that there is one for each system with something to carry, and sees to the ships that escort them. */
  private settleFreight(t: number): void {
    this.freightStale = false;
    if (!this.natives) return;
    const served = new Set<string>();
    this.settleSuppliers(t);
    this.settlePartners(t);
    for (const freighter of [...this.freighters.values()]) {
      if (freighter.to || freighter.gift) continue;
      const { owner, home, at, journey } = freighter;
      if (this.hasFreight(owner, home) && !served.has(home)) {
        served.add(home);
        continue;
      }
      // One with something aboard delivers that first.
      if (isLaden(freighter) || (this.holdings.get(home) === owner && (journey || at !== home) && !this.hubsOf(owner).includes(home))) continue;
      this.retire(freighter);
    }
    for (const [system] of this.piles) {
      const owner = this.holdings.get(system);
      if (owner === undefined || served.has(system) || !this.hasFreight(owner, system)) continue;
      const account = this.accounts.get(owner)!;
      const first = ![...this.freighters.values()].some((other) => other.owner === owner);
      if (first) {
        account.raidDue = Math.max(account.raidDue, t + paced(RAID_GAP_MS, this.pace));
        this.store.saveAccount(account);
      }
      this.changedFreighter({ id: newId('f'), owner, home: system, at: system, journey: null, cargo: noStock(), back: false, since: t, until: t + paced(LOAD_MS, this.paceFor(owner, t)), raid: null });
      if (first) this.tell(owner, `A freighter now carries what ${this.placeName(system)} makes to your capital. Raiders may try to stop it on its way.`, { system, tone: 'good', log: true });
    }
    // Ships that escort one go back to where it sets out from if they have lost it, and wait for it there.
    for (const ship of [...this.ships.values()]) {
      if (ship.order.kind !== 'escort') continue;
      const freighter = this.freighterOf(ship.order.of);
      if (!freighter || this.hostile(freighter.owner, ship.owner, freighter.home, t)) {
        ship.order = { kind: 'guard' };
        this.changed(ship);
      } else if (!ship.journey && !ship.claim && ship.at !== freighter.home && ship.at !== (freighter.journey?.stops.at(-1)!.id ?? freighter.at) && !this.roaming(ship)) this.depart([ship], freighter.home, t);
    }
    this.freightStale = false;
  }

  /** Whether a system's people send a freighter to a pilot: they are partners, and there is a capital to send it to. */
  private sends(owner: string, system: string): boolean {
    const people = this.peopleAt(system);
    return people !== null && this.accounts.has(owner) && !this.pirates.has(owner) && this.hubsOf(owner).length > 0 && arePartners(people.craft, this.trustOf(owner, system, people));
  }

  /** Has every people send a freighter to each of their partners, and to nobody else. */
  private settlePartners(t: number): void {
    const running = new Set<string>();
    for (const freighter of [...this.freighters.values()]) {
      const { owner, home, gift } = freighter;
      if (!gift) continue;
      if (this.sends(owner, home) && !running.has(`${owner}|${home}`)) running.add(`${owner}|${home}`);
      // What was on its way still gets there, unless they have been turned on.
      else if (!isLaden(freighter) || !this.accounts.has(owner) || this.stance(owner, home) !== 'ally') this.retire(freighter);
    }
    for (const [owner, trusts] of this.trust) {
      for (const [system, trust] of trusts) {
        if (trust < PARTNER_TRUST || running.has(`${owner}|${system}`) || !this.sends(owner, system)) continue;
        this.changedFreighter({ id: newId('f'), owner, home: system, at: system, journey: null, cargo: noStock(), back: false, since: t, until: t + this.gatherMs(owner), raid: null, gift: true });
      }
    }
  }

  /** How long partners take to gather what they send. Whoever is away gets less, as they do of everything. */
  private gatherMs(owner: string): number {
    return paced(PARTNER_GATHER_MS, this.pace) / (this.isHere(owner) ? 1 : AWAY_SHARE);
  }

  /** The quickest way to its owner's capital for a freighter that partners sent. */
  private straightIn({ owner, at }: Freighter, t: number, pace: number): Journey | null {
    const ways = this.hubsOf(owner).map((hub) => planJourney(this.graphOf(owner), at, hub, t, this.blockadesAgainst(owner), pace)).filter((way) => way !== null);
    return ways.sort((x, y) => x.stops.at(-1)!.at - y.stops.at(-1)!.at)[0] ?? null;
  }

  /** Whose a freighter is, to the one it carries for. */
  private freightName({ home, gift }: Freighter): string {
    return gift ? `Your partners' freighter from ${this.placeName(home)}` : `Your freighter from ${this.placeName(home)}`;
  }

  // Riggers: see riggers.ts for what they do.

  private riggersOf(owner: string): Rigger[] {
    return [...this.riggers.values()].filter((rigger) => rigger.owner === owner);
  }

  private giveRigger(owner: string, at: string): void {
    this.changedRigger({ id: newId('k'), owner, at, journey: null, job: null });
  }

  private changedRigger(rigger: Rigger): void {
    this.riggers.set(rigger.id, rigger);
    this.store.saveRigger(rigger);
    this.touched.riggers.add(rigger.id);
    this.rigsStale = true;
  }

  private scrap({ id }: Rigger): void {
    this.riggers.delete(id);
    this.store.deleteRigger(id);
    this.touched.riggers.delete(id);
    this.touched.scrapped.push(id);
    this.rigsStale = true;
  }

  /** The Riggers at work in a system, and where each of them is. */
  private rigsAt(system: string): { id: string; owner: string; x: number; y: number; facing: number }[] {
    const here = [...this.riggers.values()].filter((rigger) => rigger.job?.system === system && !rigger.journey);
    if (here.length === 0) return [];
    const place = this.systems.get(system)!;
    const detail = systemDetail(this.seed, place);
    const placed = new Map<string, number>();
    return here.map(({ id, owner, job }) => {
      const key = depotId(job!);
      const n = placed.get(key) ?? 0;
      placed.set(key, n + 1);
      return { id, owner, ...rigPost(this.seed, place, detail, job!, n) };
    });
  }

  /** What a Rigger is to build, if that still wants building and is still its owner's. */
  private siteOf({ owner, job }: Rigger): Work | undefined {
    if (!job || this.holdings.get(job.system) !== owner) return undefined;
    return this.worksAt(job.system).find((work) => work.body === job.body && work.kind === job.kind && work.site?.by === 'riggers');
  }

  /** Has one Rigger, by its id, build something in the system it waits in. Returns whether it is free to, and there. */
  private putTo(owner: string, id: string, job: NonNullable<Rigger['job']>): boolean {
    const rigger = this.riggers.get(id);
    if (!rigger || rigger.owner !== owner || rigger.job || rigger.journey || rigger.at !== job.system || !this.siteOf({ ...rigger, job })) return false;
    rigger.job = { ...job };
    this.changedRigger(rigger);
    return true;
  }

  /** Sends whichever of a pilot's idle Riggers can be there first to build something. */
  private sendRigger(owner: string, job: NonNullable<Rigger['job']>, t: number): boolean {
    let best: { rigger: Rigger; journey: Journey | null; at: number } | null = null;
    for (const rigger of this.riggersOf(owner)) {
      if (rigger.job || rigger.journey) continue;
      const journey = rigger.at === job.system ? null : planJourney(this.graphOf(owner), rigger.at, job.system, t, this.blockadesAgainst(owner), this.paceFor(owner, t) * RIGGER_TRAVEL * this.relayAt(owner, rigger.at, t));
      if (!journey && rigger.at !== job.system) continue;
      const at = journey?.stops.at(-1)!.at ?? t;
      if (!best || at < best.at) best = { rigger, journey, at };
    }
    if (!best) return false;
    best.rigger.job = { ...job };
    best.rigger.journey = best.journey;
    this.changedRigger(best.rigger);
    return true;
  }

  /** Has Riggers who are done stand by, and those with nothing to do see to whatever is waiting for one, the oldest first. Then what each builds goes at the rate of those there. */
  private settleRiggers(t: number): void {
    this.rigsStale = false;
    if (!this.natives) return;
    const manning = new Map<string, number>();
    const coming = new Set<string>();
    for (const rigger of this.riggers.values()) {
      if (rigger.job && !this.siteOf(rigger)) {
        rigger.job = null;
        this.changedRigger(rigger);
      }
      const { job, journey, owner, at } = rigger;
      if (job) {
        coming.add(`${job.system}|${depotId(job)}`);
        continue;
      }
      // One left in somebody else's system makes for home.
      const home = this.accounts.get(owner)!.capital;
      if (journey || home === null || at === home || this.holdings.get(at) === owner) continue;
      rigger.journey = planJourney(this.graphOf(owner), at, home, t, undefined, this.paceFor(owner, t) * RIGGER_TRAVEL);
      if (!rigger.journey) rigger.at = home;
      this.changedRigger(rigger);
    }
    const waiting: { owner: string; job: NonNullable<Rigger['job']>; since: number }[] = [];
    const sites: [string, Work[]][] = [];
    for (const { system, works } of this.works.values()) {
      const owner = this.holdings.get(system);
      if (owner === undefined || !works.some((work) => work.site?.by === 'riggers')) continue;
      sites.push([system, works]);
      for (const { body, kind, site } of works) if (site?.by === 'riggers' && !coming.has(`${system}|${depotId({ body, kind })}`)) waiting.push({ owner, job: { system, body, kind }, since: site.since });
    }
    for (const { owner, job } of waiting.sort((a, b) => a.since - b.since)) this.sendRigger(owner, job, t);
    for (const { job, journey } of this.riggers.values()) {
      if (job && !journey) manning.set(`${job.system}|${depotId(job)}`, (manning.get(`${job.system}|${depotId(job)}`) ?? 0) + 1);
    }
    for (const [system, works] of sites) {
      const next = works.map((work) => {
        if (work.site?.by !== 'riggers') return work;
        const speed = crewSpeed(manning.get(`${system}|${depotId(work)}`) ?? 0);
        return speed === work.site.speed ? work : manned(work, speed, t);
      });
      if (next.some((work, i) => work !== works[i])) this.changeWorks(system, { works: next }, t);
    }
    // All that has been seen to now.
    this.rigsStale = false;
  }

  /** Sends another of a player's Riggers to something they are building: the one named, if it is there and free, or the nearest that is. */
  rig(playerId: string, at: string, body: number, kind: WorkKind, by?: string): Outcome {
    const now = this.now();
    this.advance(now);
    const outcome = ((): Outcome => {
      if (!this.accounts.has(playerId)) return fail('not-joined', 'Join before building.');
      if (this.holdings.get(at) !== playerId) return fail('not-yours', 'You can only build in a system you hold.');
      const work = this.worksAt(at).find((other) => other.body === body && other.kind === kind);
      if (work?.site?.by !== 'riggers') return fail('no-work', 'There is nothing there for a Rigger to build.');
      const crew = this.riggersOf(playerId).filter(({ job }) => job?.system === at && job.body === body && job.kind === kind).length;
      if (crew >= MOST_CREW) return fail('busy', 'There is no room for another Rigger there.');
      const job = { system: at, body, kind };
      return (by !== undefined && this.putTo(playerId, by, job)) || this.sendRigger(playerId, job, now) ? { ok: true } : fail('no-rigger', 'You have no Rigger free.');
    })();
    this.finish(now);
    return outcome;
  }

  /** Riggers have been destroyed at their work. What they were building waits for another. */
  private riggersFell(system: string, lost: FieldEvents['lostRiggers'], t: number): void {
    for (const { id, by } of lost) {
      const rigger = this.riggers.get(id);
      if (!rigger) continue;
      const what = rigger.job ? `, building ${this.workName(system, rigger.job)}` : '';
      this.scrap(rigger);
      this.tell(rigger.owner, `${this.culprit(system, [by])} destroyed a Rigger of yours at ${this.placeName(system)}${what}.`, { topic: 'raid', system, tone: 'bad', log: true });
      if (by === null) continue;
      this.earn(by, RIGGER_BOUNTY, t);
      this.tell(by, `You destroyed a Rigger of ${this.nameOf(rigger.owner)}'s at ${this.placeName(system)}: ${RIGGER_BOUNTY} credits.`);
    }
  }

  private changedFreighter(freighter: Freighter): void {
    this.freighters.set(freighter.id, freighter);
    this.store.saveFreighter(freighter);
    this.touched.freighters.add(freighter.id);
    this.freightStale = true;
  }

  private retire(freighter: Freighter): void {
    this.freighters.delete(freighter.id);
    this.store.deleteFreighter(freighter.id);
    this.touched.freighters.delete(freighter.id);
    this.touched.retired.push(freighter.id);
  }

  /** The way from a system to where its holder's supply comes from, or null if it is cut off. */
  private wayIn(owner: string, from: string): string[] | null {
    for (const feed of this.feeds.get(owner) ?? []) {
      const path = supplyPath(feed, from);
      if (path) return path;
    }
    return null;
  }

  /** The next thing happens to a freighter: it reaches a stop, or whatever it was doing at a system is done. */
  private tendFreighter(freighter: Freighter, t: number): void {
    const { journey, owner, home } = freighter;
    if (journey) {
      journey.passed = (journey.passed ?? 0) + 1;
      const { id: at } = journey.stops[journey.passed]!;
      freighter.at = at;
      const last = journey.passed + 1 >= journey.stops.length;
      if (last) freighter.journey = null;
      freighter.since = freighter.until = t;
      if (isLaden(freighter)) {
        const here = this.dockedAt(at).filter((ship) => !this.roaming(ship));
        // As with supply, one friendly ship there holds the way open.
        const robber = here.some((ship) => !this.hostile(ship.owner, owner, at, t)) ? undefined : here.find((ship) => this.hostile(ship.owner, owner, at, t) && (this.shaken.get(ship.id) ?? 0) <= t && !this.heldOff(ship.owner, at, t));
        if (robber) return this.takeCargo(freighter, robber.owner, t);
        if (this.waylaid(freighter, journey.stops.slice(journey.passed).map((stop) => stop.id), t)) return;
      }
      const next = journey.stops[journey.passed + 1];
      if (!last && (next!.lane !== GATE_LANE || this.gateBetween(owner, at, next!.id))) return this.store.saveFreighter(freighter);
      return this.sendOn(freighter, t);
    }
    if (freighter.raid) return this.raidDue(freighter, t);
    if (freighter.to) return this.tendSupplier(freighter, t);
    if (isLaden(freighter) && this.hubsOf(owner).includes(freighter.at)) {
      this.gatherStock(owner, freighter.cargo, t);
      if (this.isHere(owner)) this.count(owner, 'load');
      freighter.cargo = noStock();
      return this.sendOn(freighter, t);
    }
    if (freighter.gift && !isLaden(freighter) && freighter.at === home) {
      const stock = this.stockOf(this.accounts.get(owner)!, t);
      const [least] = [...RESOURCES].sort((a, b) => stock[a] - stock[b]);
      freighter.cargo = { ...noStock(), [least!]: PARTNER_LOAD };
      return this.sendOn(freighter, t);
    }
    if (!isLaden(freighter) && freighter.at === home) {
      // It has had time to load. With no way through, enemies there, or next to nothing to carry, it goes on waiting.
      const pile = this.piles.get(home);
      const cargo = loadFrom(pile ? pileAt(pile, t) : noStock());
      const way = this.wayIn(owner, home);
      if (!way || way.length < 2 || this.dark.has(home) || this.contested(owner, home, t) || totalOf(cargo) < LEAST_LOAD) {
        freighter.until = t + paced(RETRY_MS, this.paceFor(owner, t));
        return;
      }
      const left = pileAt(pile!, t);
      for (const resource of RESOURCES) left[resource] -= cargo[resource];
      this.setPile(home, left, pile!.output, t);
      freighter.cargo = cargo;
      if (this.waylaid(freighter, way, t)) return;
    }
    if (isLaden(freighter) && !freighter.gift && !this.wayIn(owner, freighter.at) && !this.strandedAmong(freighter, t) && !this.wayRound(freighter, t)) {
      // Still nowhere to take it.
      freighter.until = t + paced(RETRY_MS, this.pace);
      return;
    }
    this.sendOn(freighter, t);
  }

  /** The enemy who holds the system a freighter is at, if one does. */
  private strandedAmong({ owner, at }: Freighter, t: number): string | null {
    const holder = this.holdings.get(at);
    return holder !== undefined && this.hostile(holder, owner, at, t) ? holder : null;
  }

  /** The quickest way to where its owner's supply comes from, for a freighter whose destination has fallen into nobody's hands: no lane of theirs leads out of there. */
  private wayRound({ owner, at }: Freighter, t: number, pace = this.pace): Journey | null {
    if (this.holdings.has(at)) return null;
    const ways = this.hubsOf(owner).map((hub) => planJourney(this.graphOf(owner), at, hub, t, undefined, pace)).filter((way) => way !== null);
    return ways.sort((x, y) => x.stops.at(-1)!.at - y.stops.at(-1)!.at)[0] ?? null;
  }

  /** Has a freighter at a system do what comes next: unload, load, or set out for wherever it does either. */
  private sendOn(freighter: Freighter, t: number): void {
    const { owner, home, at } = freighter;
    freighter.raid = null;
    freighter.journey = null;
    freighter.since = t;
    const laden = isLaden(freighter);
    freighter.back = !laden;
    let journey: Journey | null = null;
    const quick = this.paceFor(owner, t);
    const pace = quick * FREIGHT_TRAVEL * this.relayAt(owner, at, t);
    if (laden) {
      const way = freighter.to ? this.wayOut(freighter, t) : this.wayIn(owner, at);
      if (way?.length === 1) freighter.until = t + paced(UNLOAD_MS, quick);
      else {
        // With no way on, whoever has the system it is at has its cargo too, if they are an enemy.
        const captor = way || freighter.to || freighter.gift ? null : this.strandedAmong(freighter, t);
        if (captor) return this.takeCargo(freighter, captor, t);
        journey = freighter.gift ? this.straightIn(freighter, t, pace) : way ? journeyAlong(this.graphOf(owner), way, t, pace) : freighter.to ? planJourney(this.graphOf(owner), at, freighter.to, t, this.blockadesAgainst(owner), pace) : this.wayRound(freighter, t, pace);
        if (!journey) {
          // Nowhere to take it, for now.
          freighter.until = t + paced(RETRY_MS, this.pace);
          return this.changedFreighter(freighter);
        }
      }
    } else if (at === home) {
      freighter.back = false;
      freighter.until = t + (freighter.gift ? this.gatherMs(owner) : paced(LOAD_MS, quick));
    } else {
      const way = this.wayIn(owner, home);
      const from = way?.indexOf(at) ?? -1;
      journey = (from > 0 ? journeyAlong(this.graphOf(owner), way!.slice(0, from + 1).reverse(), t, pace) : null) ?? planJourney(this.graphOf(owner), at, home, t, undefined, pace);
    }
    if (journey) {
      freighter.journey = journey;
      freighter.until = journey.stops.at(-1)!.at;
      const escort = this.dockedAt(at).filter((ship) => ship.order.kind === 'escort' && ship.order.of === home && !this.roaming(ship) && !this.hostile(ship.owner, owner, at, t));
      for (const pilot of new Set(escort.map((ship) => ship.owner))) this.setOut(escort.filter((ship) => ship.owner === pilot), journey, t);
    }
    this.changedFreighter(freighter);
  }

  /** Ships flying with a freighter that is under way: they left the last stop with it and reach the next with it. */
  private flyingWith({ home, journey }: Freighter): Ship[] {
    const at = journey?.stops.at(-1)!;
    return !journey ? [] : [...this.ships.values()].filter((ship) => ship.order.kind === 'escort' && ship.order.of === home && ship.journey?.stops.at(-1)!.id === at.id && ship.journey.stops.at(-1)!.at === at.at);
  }

  /**
   * Has raiders stop a laden freighter at the system it is at, if it is time
   * they did and its owner holds that. `ahead` are the systems left on its
   * way, that one first: they choose any of those they could, as likely as another.
   */
  private waylaid(freighter: Freighter, ahead: readonly string[], t: number): boolean {
    const account = this.accounts.get(freighter.owner)!;
    const hunter = [...this.accounts.values()].find(({ pirate }) => pirate?.prey === freighter.id);
    if (hunter && this.inReach(hunter.pirate!.den, freighter.at, freighter.owner) && !this.raidAt(freighter.at) && !this.pleas.has(freighter.at)) return this.stopFreighter(freighter, freighter.at, t, hunter);
    if (t < account.raidDue || this.runs(freighter.home, 'pathfinder')) return false;
    const exposed = (system: string) => this.holdings.get(system) === freighter.owner && !this.live.has(system) && !this.raidAt(system) && account.troubles.raid?.system !== system && !this.enemiesAt(freighter.owner, system, t) && this.densBy(system).length > 0;
    const at = freighter.at;
    if (!exposed(at) || this.random() * ahead.filter(exposed).length >= 1) return false;
    const dens = this.densBy(at);
    const from = dens[Math.floor(this.random() * dens.length)]!;
    account.raidDue = t + paced(raidGap(dens.length, this.random) * this.gap * (this.isHere(account.id) ? 1 : AWAY_GAP), this.pace);
    this.store.saveAccount(account);
    if (this.paidOff(account.id, from)) {
      this.tell(account.id, `Raiders from ${this.placeName(from)} have let your freighter pass ${this.placeName(at)}, as agreed.`, { system: at });
      return false;
    }
    return this.stopFreighter(freighter, from, t);
  }

  /** Has raiders from a den, or those of a pirate, stop a laden freighter at the system it is at. */
  private stopFreighter(freighter: Freighter, from: string, t: number, pirate?: Account): true {
    const { at } = freighter;
    // Those flying with it stop too.
    for (const ship of this.flyingWith(freighter)) {
      ship.at = at;
      ship.journey = null;
      const kept = this.hulls.get(ship.id);
      if (kept) kept.at = t;
      this.changed(ship);
    }
    const systems = this.countOf(freighter.owner);
    const strength = raidersFor(freighter.cargo);
    // A pirate has only the plain ones.
    const band: RaiderCraft[] = pirate ? Array<RaiderCraft>(strength).fill('raider') : gatherBand(strength + boldness(systems), systems, this.random, { quick: true });
    const left = band.length;
    Object.assign(freighter, { journey: null, raid: { from, left, band, ...(pirate && { by: pirate.id }) }, since: t, until: t + this.raidMs(freighter.owner, at, t) });
    this.changedFreighter(freighter);
    this.reliefStale = true;
    if (pirate) this.changePirate(pirate, { readyAt: t + paced(SORTIE_MS, this.pace) });
    if (pirate) this.tell(pirate.id, `Your raiders have stopped ${this.nameOf(freighter.owner)}'s freighter at ${this.placeName(at)}, with ${stockWords(freighter.cargo)} aboard.`);
    this.tell(freighter.owner, `${left === 1 ? 'A raider' : pirate ? `${left} raiders` : fleetText(band)} ${pirate ? `flying for ${pirate.name}` : `from ${from === at ? 'the den there' : this.placeName(from)}`} stopped your freighter at ${this.placeName(at)}, with ${stockWords(freighter.cargo)} aboard. Drive them off before they empty it.`, { topic: 'freight', system: at, tone: 'bad' });
    return true;
  }

  /** How long raiders need to empty a player's freighter at a system. A sensor array slows them down. */
  private raidMs(owner: string, system: string, t: number): number {
    return paced(RAID_MS, this.pace) * (this.senses(owner, system, t) ? SENSOR_RAID : 1);
  }

  /** The systems with a den of ordinary raiders from which a system can be reached: itself, and those next to it. */
  private densBy(system: string): string[] {
    const near = this.graph.edges[this.graph.index.get(system)!]!.map((edge) => this.graph.ids[edge.to]!);
    return [...new Set([system, ...near])].filter((other) => this.denAt(other) !== null && !this.lairs.has(other));
  }

  /** Raiders have had time to empty a freighter. If somebody is there fighting them for it, they need longer. */
  private raidDue(freighter: Freighter, t: number): void {
    const { at, since } = freighter;
    if (this.defended(at, t) && this.attended(at, t) && t < since + this.raidMs(freighter.owner, at, t) + LANDFALL_LIMIT_MS) {
      freighter.until = t + 1000;
      return this.store.saveFreighter(freighter);
    }
    this.settleRaid(freighter, t);
  }

  /** Works out at once how whatever is at a system does against raiders who have stopped a freighter there. If they are not beaten, they have its cargo. */
  private settleRaid(freighter: Freighter, t: number, chosen?: string): void {
    const { at, owner, raid } = freighter;
    const { left, beaten, by, cost, bounty } = this.repel(owner, at, bandOf(raid!), t, true, chosen);
    Object.assign(raid!, { left: left.length, band: left });
    if (beaten) this.savedFreight(freighter, by, bounty, t, cost);
    else this.robbedByRaiders(freighter, t, cost);
  }

  /**
   * Works out at once how whatever there is at a system on a player's side does
   * against so many raiders who have come there for something of theirs.
   * Returns which are left and who destroyed the others, what that brought, in
   * words, whether the rest were driven off, and what it cost whom, in words.
   * Nobody is `paid` for those who are no raiders.
   */
  private repel(owner: string, at: string, band: readonly RaiderCraft[], t: number, paid = true, chosen?: string): { left: RaiderCraft[]; beaten: boolean; by: string; bounty: string; cost: Map<string, string> } {
    const field = this.fields.get(at);
    const holder = this.holdings.get(at);
    const ships = this.dockedAt(at).filter((ship) => !this.hostile(ship.owner, owner, at, t) && !this.roaming(ship));
    const ours = holder !== undefined && !this.hostile(holder, owner, at, t);
    const guns = ours && !this.dark.has(at) ? this.gunsAt(at) : [];
    const guards = ours ? this.levyAt(at) : [];
    const forts = ours ? this.fortAt(at) : [];
    const defenders = [...ships.map((ship) => ({ id: ship.id, fit: ship.fit, hull: this.hullAt(ship, t) })), ...guns.map((gun) => ({ ...gun, fit: 'battery' as const })), ...guards, ...forts];
    if (defenders.length === 0) return { left: [...band], beaten: false, by: owner, bounty: '', cost: new Map() };
    const here = field?.waylaying ?? [];
    const raiders = here.length === band.length ? here : band.map((craft, i) => ({ id: `h${i}`, hull: RAIDERS[craft].hull, craft }));
    const { left, a, b } = defend(raiders.map(({ id, hull, craft }) => ({ id, hull, fit: craft })), defenders);
    this.tallyUp(at, ships.filter(({ id }) => !left.has(id)), a.lost, 'raiders', t);
    // What it cost, for each to be told of their own.
    const lost = new Map<string, string[]>();
    const lose = (player: string, what: string) => lost.set(player, [...(lost.get(player) ?? []), what]);
    for (const pilot of new Set(ships.map((ship) => ship.owner))) {
      const fallen = ships.filter((ship) => ship.owner === pilot && !left.has(ship.id));
      if (fallen.length > 0) lose(pilot, fleetText(fallen.map((ship) => ship.fit)));
    }
    for (const [posts, one, many] of [[guns, 'a battery', 'batteries'], [guards, 'a warden of your cities', 'wardens of your cities'], [forts, 'your fortress there', '']] as const) {
      const down = posts.filter((post) => !left.has(post.id)).length;
      if (down > 0) lose(holder!, down === 1 ? one : `${down} ${many}`);
    }
    const cost = new Map([...lost].map(([player, what]) => [player, ` You lost ${inWords(what)}.`]));
    for (const ship of ships) {
      const hull = left.get(ship.id);
      if (hull !== undefined) this.setHull(ship, hull, t);
      else this.destroy(ship, at);
    }
    if (b.fled) for (const [pilot, went] of this.fallBack(ships, at, t, chosen)) cost.set(pilot, `${cost.get(pilot) ?? ''}${went}`);
    if (guns.length > 0) {
      field?.settle('batteries', left);
      this.setDefence(at, guns.filter((gun) => left.has(gun.id)).map((gun) => left.get(gun.id)!));
    }
    if (guards.some((guard) => !left.has(guard.id))) {
      field?.settle('militia', left);
      this.changeWorks(at, { guards: guards.filter((guard) => left.has(guard.id)).length }, t);
    }
    field?.settle('forts', left);
    this.depotsFell(at, forts.filter((fort) => !left.has(fort.id)).map(({ id }) => ({ id, by: null })), t);
    field?.settle('robbers', left);
    const downed = raiders.filter(({ id }) => !left.has(id)).map(({ craft }) => craft);
    const by = ships[0]?.owner ?? owner;
    const credits = paid ? bandBounty(downed) : 0;
    if (credits > 0) this.earn(by, credits, t);
    this.relaunch(t, ...new Set(ships.map((ship) => ship.owner)));
    return { left: raiders.filter(({ id }) => left.has(id)).map(({ craft }) => craft), beaten: a.fled || downed.length === band.length, by, bounty: credits > 0 ? ` ${credits} credits for ${downed.length === 1 ? 'the raider' : `${downed.length} raiders`} destroyed.` : '', cost };
  }

  /** The raiders who had stopped a freighter are gone, thanks to a player's ships, or what defends the system. It goes on its way. */
  private savedFreight(freighter: Freighter, by: string, more: string, t: number, cost: ReadonlyMap<string, string> = new Map()): void {
    const { owner, at } = freighter;
    const pirate = this.accounts.get(freighter.raid?.by ?? '');
    if (pirate) {
      this.changePirate(pirate, { prey: null });
      this.tell(pirate.id, `Your raiders were beaten at ${this.placeName(at)}, and the freighter got away.`);
    }
    this.count(by, 'saved');
    this.characters.did('freighter', by, owner, t, at);
    this.characters.heard('carried', by, t, null, owner);
    this.tell(owner, `The raiders at ${this.placeName(at)} were driven off. ${this.freightName(freighter)} is on its way again.${by === owner ? more : ` You have ${this.nameOf(by)} to thank.`}${cost.get(owner) ?? ''}`, { topic: 'freight', system: at, tone: 'good', log: true });
    if (by !== owner) this.tell(by, `You saved ${this.nameOf(owner)}'s freighter at ${this.placeName(at)}.${more}${cost.get(by) ?? ''}`, { system: at, tone: 'good', log: true });
    for (const [ally, theirs] of cost) if (ally !== owner && ally !== by) this.tell(ally, `Your ships helped to save ${this.nameOf(owner)}'s freighter at ${this.placeName(at)}.${theirs}`, { system: at, tone: 'good', log: true });
    this.sendOn(freighter, t);
  }

  /** Raiders empty a freighter they have stopped, and take what was in it to their den. */
  private robbedByRaiders(freighter: Freighter, t: number, cost: ReadonlyMap<string, string> = new Map()): void {
    const { owner, at, cargo } = freighter;
    const { from, by } = freighter.raid!;
    const pirate = this.accounts.get(by ?? '');
    if (pirate) {
      this.changePirate(pirate, { prey: null });
      this.gatherStock(pirate.id, cargo, t);
      this.tell(pirate.id, `Your raiders are back from ${this.placeName(at)} with ${stockWords(cargo)}.`);
    }
    const standing = !pirate && this.denAt(from) !== null;
    if (standing) this.changeOutskirts(from, { loot: addStock(this.outskirts.get(from)?.loot ?? noStock(), cargo, LOOT_CAP) });
    this.tell(owner, `Raiders took ${stockWords(cargo)} from ${lowerFirst(this.freightName(freighter))} at ${this.placeName(at)}.${cost.get(owner) ?? ''}${standing ? ` It is in their den at ${this.placeName(from)}: destroy that to get it back.` : ''}${pirate ? this.plundered(pirate, totalOf(cargo)) : ''}`, { topic: 'freight', system: at, tone: 'bad', log: true });
    for (const [ally, theirs] of cost) if (ally !== owner) this.tell(ally, `Raiders beat your ships at ${this.placeName(at)}, and emptied ${this.nameOf(owner)}'s freighter.${theirs}`, { system: at, tone: 'bad', log: true });
    freighter.cargo = noStock();
    this.sendOn(freighter, t);
  }

  /** Raiders who had stopped a freighter have been destroyed in a system's field, by the players listed. */
  private robbersFell(system: string, lost: FieldEvents['lostRobbers'], t: number): void {
    const by = lost.map((robber) => robber.by);
    const left = this.fields.get(system)!.waylaying.map(({ craft }) => craft);
    const ransacked = this.sackAt(system);
    for (const player of new Set(by)) {
      if (player === null || ransacked?.troubles.raid!.rebels) continue;
      const theirs = lost.filter((robber) => robber.by === player).map(({ craft }) => craft);
      this.earn(player, bandBounty(theirs), t);
      if (this.isHere(player)) this.count(player, 'raider', theirs.length);
    }
    const freighter = this.raidAt(system);
    if (ransacked) {
      const raid = ransacked.troubles.raid!;
      Object.assign(raid, { left: left.length, band: left });
      this.changedTroubles(ransacked);
      if (raid.left > 0) return;
      if (raid.rebels) this.broken(ransacked, by.at(-1) ?? ransacked.id, new Map());
      else this.raidBeaten(ransacked, by.at(-1) ?? ransacked.id, '', new Map());
      return;
    }
    const plea = this.pleaHere(system);
    if (!freighter && plea) {
      plea.band = left;
      const helpers = [...new Set(by)].filter((player) => player !== null && this.stance(player, system) !== 'enemy') as string[];
      plea.helpers = [...new Set([...(plea.helpers ?? []), ...helpers])];
      if (left.length === 0) this.driveOff(plea, t);
      else this.changedPlea(plea);
      return;
    }
    if (!freighter) return;
    Object.assign(freighter.raid!, { left: left.length, band: left });
    const last = by.at(-1) ?? freighter.owner;
    if (freighter.raid!.left > 0) return this.changedFreighter(freighter);
    this.savedFreight(freighter, last, '', t);
  }

  /** Freighters have been fired on in a system's field until they gave up their cargo, to the players listed. */
  private haulersFell(system: string, lost: FieldEvents['lostHaulers'], t: number): void {
    for (const { id, by } of lost) {
      const freighter = this.freighters.get(id);
      if (!freighter || by === null || freighter.journey || freighter.at !== system) continue;
      if (!isLaden(freighter)) {
        // It was still loading: what it had got aboard by then was from the pile.
        const pile = this.piles.get(system);
        if (freighter.at === freighter.home && pile && !freighter.to) {
          const left = pileAt(pile, t);
          freighter.cargo = loadFrom(left);
          for (const resource of RESOURCES) left[resource] -= freighter.cargo[resource];
          this.setPile(system, left, pile.output, t);
        }
      }
      this.takeCargo(freighter, by, t);
    }
  }

  /** A pilot robs a freighter: they keep a share of its cargo, and it goes home without the rest. */
  private takeCargo(freighter: Freighter, by: string, t: number): void {
    const { owner, home, cargo, journey, at } = freighter;
    const pirate = this.accounts.get(by)?.pirate ?? null;
    const taken = shareOf(cargo, pirate ? PIRATE_SHARE : ROB_SHARE);
    // Under way, it goes on to the next stop before it can turn round.
    const next = journey && (journey.passed ?? 0) + 1 < journey.stops.length ? journey.stops[(journey.passed ?? 0) + 1]! : null;
    const place = this.placeName(next?.id ?? at);
    if (isLaden(freighter)) {
      this.gatherStock(by, taken, t);
      this.tell(by, `You robbed ${this.nameOf(owner)}'s freighter ${next ? 'near' : 'at'} ${place}, and kept ${stockWords(taken)}.`);
      this.tell(owner, `${this.nameOf(by)} robbed your freighter from ${this.placeName(home)} ${next ? 'near' : 'at'} ${place}. ${upperFirst(stockWords(cargo))} is gone.${pirate ? this.plundered(this.accounts.get(by)!, totalOf(taken)) : ''}`, { system: at, tone: 'bad', log: true });
    }
    freighter.cargo = noStock();
    freighter.raid = null;
    if (next && t < next.at && journey!.stops[journey!.passed ?? 0]!.at < t) {
      freighter.journey = { ...journey!, stops: journey!.stops.slice(0, (journey!.passed ?? 0) + 2) };
      freighter.back = true;
      freighter.until = next.at;
      return this.changedFreighter(freighter);
    }
    this.sendOn(freighter, t);
    // At home it has fled for a while. It comes back in from the edge.
    if (freighter.journey || freighter.at !== home) return;
    freighter.since = t + FLED_MS;
    freighter.until = freighter.since + paced(LOAD_MS, this.pace);
    this.changedFreighter(freighter);
  }

  /** The earliest moment, no later than `limit`, at which a ship meets the laden freighter of someone hostile head-on. */
  private nextMeeting(limit: number): { freighter: Freighter; ship: Ship; at: number } | null {
    let best: { freighter: Freighter; ship: Ship; at: number } | null = null;
    const flying = [...this.ships.values()].filter((ship) => ship.journey !== null);
    if (flying.length === 0) return null;
    for (const freighter of this.freighters.values()) {
      if (!freighter.journey || !isLaden(freighter)) continue;
      const { stops, passed = 0 } = freighter.journey;
      const [from, to] = [stops[passed]!, stops[passed + 1]!];
      for (const ship of flying) {
        if (!ship.journey || ship.owner === freighter.owner) continue;
        const course = ship.journey.stops;
        for (let i = ship.journey.passed ?? 0; i + 1 < course.length && course[i]!.at < limit; i++) {
          const [a, b] = [course[i]!, course[i + 1]!];
          if (a.id !== to.id || b.id !== from.id || (b.lane ?? '') !== (to.lane ?? '') || a.at >= to.at || from.at >= b.at) continue;
          const [dx, dy] = [to.at - from.at, b.at - a.at];
          const at = (from.at * dy + a.at * dx + dx * dy) / (dx + dy);
          if (at > limit || at < this.clock || at <= (ship.journey.turnedAt ?? 0) + 2 || (best && at >= best.at)) continue;
          if (this.hostile(ship.owner, freighter.owner, from.id, at) || this.hostile(ship.owner, freighter.owner, to.id, at)) best = { freighter, ship, at };
        }
      }
    }
    return best;
  }

  /** Ships meet a rival's laden freighter on its way. Whatever flies with it fights them for it first. */
  private meet(freighter: Freighter, ship: Ship, t: number): void {
    const { owner } = ship;
    const guard = this.flyingWith(freighter).find((other) => this.hostile(other.owner, owner, freighter.at, t));
    if (guard) {
      const theirs = this.convoyOf(ship);
      this.cross(guard, ship, t);
      const through = theirs.find((other) => this.ships.has(other.id) && other.journey && !other.journey.turnedAt);
      if (!through || !this.flyingWith(freighter).every((other) => !this.ships.has(other.id) || other.journey?.turnedAt)) return;
    }
    // They have what they came for.
    for (const other of this.ships.values()) {
      if (other.owner !== owner || other.journey?.prey !== freighter.id) continue;
      delete other.journey.prey;
      this.changed(other);
    }
    this.takeCargo(freighter, owner, t);
  }

  /**
   * Sends docked ships of a player's to meet a rival's laden freighter on its
   * way, head-on, at the earliest place they can, and then home. Its escort,
   * and any ships docked on the way, may stop them.
   */
  rob(playerId: string, shipIds: readonly string[], freighterId: string): Outcome {
    const now = this.now();
    this.advance(now);
    const outcome = ((): Outcome => {
      if (!this.accounts.has(playerId)) return fail('not-joined', 'Join before giving orders.');
      const ships = [...new Set(shipIds)].map((id) => this.ships.get(id));
      if (ships.length === 0 || !ships.every((ship) => ship !== undefined && ship.owner === playerId)) return fail('unknown-ship', 'That ship is not yours to command.');
      const freighter = this.freighters.get(freighterId);
      if (!freighter) return fail('unknown-freighter', 'That freighter is gone.');
      if (freighter.owner === playerId || !this.hostile(playerId, freighter.owner, freighter.at, now)) return fail('bad-order', 'You can only rob the freighters of rivals.');
      if ((ships as Ship[]).some((ship) => this.stopped(ship))) return fail('contested', STOPPED);
      const docked = (ships as Ship[]).filter((ship) => !ship.journey);
      if (docked.length === 0) return fail('bad-order', 'Ships have to be docked to set out after a freighter.');
      if (!freighter.journey) return fail('too-late', `It is lying at ${this.placeName(freighter.at)}. Catch it once it sets out, or fly there and fire on it.`);
      if (!isLaden(freighter)) return fail('too-late', 'It is on its way back, with nothing aboard.');
      let sent = false;
      for (const from of new Set(docked.map((ship) => ship.at))) {
        const group = docked.filter((ship) => ship.at === from);
        const course = this.courseTo(freighter, from, this.paceOf(group, freighter.home), playerId, now);
        if (!course) continue;
        for (const ship of group) if (ship.order.kind !== 'guard' && ship.order.kind !== 'relieve') ship.order = { kind: 'guard' };
        this.setOut(group, course, now);
        sent = true;
      }
      return sent ? { ok: true } : fail('too-late', 'Your ships cannot reach it before it arrives. Send some that are nearer.');
    })();
    this.finish(now);
    return outcome;
  }

  /** A journey from a system that meets a freighter head-on at the earliest hop of its way it can, and ends where it began. Null if there is none. */
  private courseTo(freighter: Freighter, from: string, pace: number, playerId: string, t: number): Journey | null {
    const { stops, passed = 0 } = freighter.journey!;
    const avoid = this.blockadesAgainst(playerId);
    for (let k = passed + 1; k < stops.length; k++) {
      const [start, end] = [stops[k - 1]!, stops[k]!];
      const out: Journey | null = from === end.id ? { stops: [{ id: from, at: Math.round(t), lane: null }] } : planJourney(this.graph, from, end.id, t, avoid, pace * this.relayAt(playerId, from, t));
      const there = out?.stops.at(-1);
      if (!out || !there || there.at >= end.at - MEET_MS) continue;
      const lane = this.graph.edges[this.graph.index.get(end.id)!]!.find((edge) => this.graph.ids[edge.to] === start.id && (edge.lane < 0 ? null : this.graph.lanes[edge.lane]!.id) === end.lane);
      if (!lane) continue;
      const hop = lane.hours * MS_PER_TRAVEL_HOUR * pace;
      // Sooner than this and they would be past before it sets out on that hop.
      const wait = Math.max(0, Math.round(start.at + MEET_MS - hop - there.at));
      if (there.at + wait >= end.at - MEET_MS) continue;
      const over = Math.round(there.at + wait + hop);
      const home = planJourney(this.graph, start.id, from, over, avoid, pace);
      if (!home) continue;
      return { prey: freighter.id, stops: [...out.stops.map((stop) => ({ ...stop, at: stop.at + wait })), { id: start.id, at: over, lane: end.lane }, ...home.stops.slice(1)] };
    }
    return null;
  }

  private yieldOf(system: string): number {
    return (this.population.get(system)?.pays ?? 0) / this.pace;
  }

  /** How many ships a player's fleet counts as, with those being built. */
  private fleetWorth(owner: string): number {
    return shipsWorth([...this.fleetOf(owner), ...this.buildsOf(owner)]);
  }

  private fleetOf(owner: string): Ship[] {
    return [...this.ships.values()].filter((s) => s.owner === owner);
  }

  /** The ships a player has ordered at a system, the one being built first. */
  private queueOf(owner: string, at: string): Build[] {
    return this.buildsOf(owner).filter((build) => build.at === at).sort((a, b) => a.doneAt - b.doneAt);
  }

  private buildsOf(owner: string): Build[] {
    return [...this.builds.values()].filter((build) => build.owner === owner);
  }

  private dockedAt(system: string): Ship[] {
    return [...this.ships.values()].filter((s) => !s.journey && s.at === system);
  }

  private player(account: Account): Player {
    return {
      id: account.id,
      name: account.name,
      color: account.color,
      livery: { ...account.livery },
      online: this.connections.has(account.id),
      ...(account.bot && { bot: account.bot }),
      ...(account.character && { character: account.character }),
      credits: account.credits,
      income: this.income.get(account.id) ?? 0,
      stock: { ...account.stock },
      output: { ...(this.output.get(account.id) ?? noStock()) },
      ...(this.shortOf(account.id).length > 0 && { short: [...this.shortOf(account.id)] }),
      ...(this.natives && hasHeadStart(this.pace, account.createdAt, this.clock, this.heldBy(account.id)) && { headStart: account.createdAt + HEAD_START_MS }),
      ...(account.troubles.patrol && { patrol: publicPatrol(account.troubles.patrol) }),
      ...(account.troubles.raid && { raid: publicRaid(account.troubles.raid) }),
      asOf: account.asOf,
      capital: account.capital,
      watch: account.watch,
      renown: account.renown,
      tideRenown: account.tideRenown,
      ...(account.trims.length > 0 && { trims: [...account.trims] }),
      ...(Object.keys(account.tally).length > 0 && { tally: { ...account.tally } }),
      allies: [...account.allies],
      offers: [...account.offers],
      ...(account.pirate && { pirate: { plunder: account.pirate.plunder, bounty: account.pirate.bounty } }),
    };
  }

  /** Has something told to one player once all that led to it is saved, and before everyone hears of the changes. */
  private afterwards(telling: () => void): void {
    this.tellings.push(telling);
  }

  /** Tells a player of something that has happened to them, or keeps it for when they are back. */
  private tell(playerId: string, text: string, note: Note = {}): void {
    if (this.accounts.get(playerId)?.bot) return;
    if (this.connections.has(playerId)) this.afterwards(() => this.onNews(playerId, text));
    this.keepNews(playerId, text, note);
  }

  /** Writes something in a player's log: whatever happens while they are away, and what matters while they are here, which they have seen for themselves. News of one topic that has not been read is kept once: the latest, and how much of it there was. */
  private keepNews(playerId: string, text: string, { topic = text, system = null, tone = null, log = false }: Note = {}): void {
    const account = this.accounts.get(playerId);
    const here = this.connections.has(playerId);
    if (!account || account.bot || (here && !log)) return;
    const own = this.logOf(playerId);
    const same = here ? undefined : own.entries.find((entry) => entry.unread && entry.topic === topic);
    if (same) own.entries = own.entries.filter((entry) => entry !== same);
    const entry: SavedEntry = { id: ++own.count, at: this.clock, text, system, tone, times: (same?.times ?? 0) + 1, unread: !here, topic };
    own.entries = withEntry(own.entries, entry);
    this.keepLog(playerId);
    if (here) this.afterwards(() => this.onLog(playerId, shownEntry(entry)));
  }

  private logOf(playerId: string): SavedLog {
    let own = this.logs.get(playerId);
    if (!own) this.logs.set(playerId, (own = { entries: [], count: 0, left: null }));
    return own;
  }

  private keepLog(playerId: string): void {
    this.store.saveLog({ player: playerId, ...this.logOf(playerId) });
  }

  /** A player's log, the oldest first, and what they had when they left, if they have not yet read what has happened since. */
  logFor(playerId: string): { log: LogEntry[]; left: Snapshot | null } {
    const { entries, left } = this.logOf(playerId);
    return { log: entries.map(shownEntry), left };
  }

  /** A player has looked at what happened while they were away. */
  readLog(playerId: string): void {
    const own = this.logs.get(playerId);
    if (!own || (own.left === null && !own.entries.some(({ unread }) => unread))) return;
    own.entries = own.entries.map((entry) => ({ ...entry, unread: false }));
    own.left = null;
    this.keepLog(playerId);
    this.store.commit();
  }

  /** What a player has at the moment, to compare with later. */
  private snapshotOf(account: Account, t: number): Snapshot {
    const stock = this.stockOf(account, t);
    return { at: t, systems: this.heldBy(account.id), ships: this.fleetOf(account.id).length, credits: Math.floor(this.creditsOf(account, t)), renown: account.renown, stock: { ore: Math.floor(stock.ore), fuel: Math.floor(stock.fuel), food: Math.floor(stock.food) } };
  }

  /** When a player who is away was last here, or null for one who is here, and for those the computer plays. */
  private gone(playerId: string): number | null {
    const account = this.accounts.get(playerId);
    return !account || account.bot || this.connections.has(playerId) ? null : account.seenAt;
  }

  /** Counts something a player has done towards what they are known for. */
  private count(playerId: string | null, deed: Deed, n = 1): void {
    const account = playerId === null ? undefined : this.accounts.get(playerId);
    if (!account || n <= 0) return;
    const before = callingsOf(account.tally);
    account.tally = { ...account.tally, [deed]: (account.tally[deed] ?? 0) + n };
    this.store.saveAccount(account);
    this.touched.players.add(account.id);
    callingsOf(account.tally).forEach((now, i) => {
      if (now.rank <= before[i]!.rank) return;
      const name = callingName(now);
      this.tell(account.id, `You are ${now.rank === 1 ? 'making a name for yourself as' : 'now'} ${/^[aeiou]/.test(name) ? 'an' : 'a'} ${name}.`, { tone: 'good', log: true });
      // Everyone hears of those who are known for something.
      if (now.rank > 1) this.record('calling', `${account.name} is ${now.rank === 3 ? 'famed as' : 'known as'} ${/^[aeiou]/.test(now.calling) ? 'an' : 'a'} ${now.calling}.`, null, account.id);
    });
  }

  /** Keeps word of a battle for either side, if they are away. */
  private keepBattle({ at, attacker, defender, by, forces, between }: Battle): void {
    const place = between ? `between ${this.placeName(between[0])} and ${this.placeName(between[1])}` : `at ${this.placeName(at)}`;
    for (const [me, them] of [[attacker, defender], [defender, attacker]] as const) {
      if (me === '' || this.connections.has(me)) continue;
      const foe = by === 'tide' ? 'the Tide' : by === 'patrol' ? 'a patrol' : them !== '' ? this.nameOf(them) : by === 'wardens' ? 'the wardens' : by === 'rebels' ? 'rebels' : 'raiders';
      if (forces) {
        const [mine, theirs] = me === attacker ? [forces.attacker, forces.defender] : [forces.defender, forces.attacker];
        const toll = ({ ships, lost }: Force) => (lost.length === 0 ? 'nothing' : lost.length === ships.length && ships.length > 1 ? `all ${fleetText(lost)}` : fleetText(lost));
        const refuge = this.fellBack.get(`${me}|${at}`);
        this.keepNews(me, `You fought ${foe} ${place}. You lost ${toll(mine)}; they lost ${toll(theirs)}.${refuge && mine.fled ? ` What was left fell back to ${this.placeName(refuge)}.` : ''}`, { system: between ? null : at, tone: mine.lost.length > 0 ? 'bad' : 'good' });
      } else if (me === attacker) this.keepNews(me, `${upperFirst(foe)} destroyed a ship of yours ${place}.`, { system: between ? null : at, tone: 'bad' });
      else this.keepNews(me, `You destroyed a ship of ${foe}'s ${place}.`, { system: between ? null : at, tone: 'good' });
    }
  }

  private clearTouched(): void {
    this.touched = { players: new Set(), ships: new Set(), builds: new Set(), unbuilt: [], holdings: new Set(), gone: [], battles: [], rifts: [], healed: [], relics: new Set(), chronicle: [], wardens: new Set(), raiders: new Set(), unrest: new Set(), wild: new Set(), works: new Set(), greats: new Set(), dismantled: [], freighters: new Set(), retired: [], riggers: new Set(), scrapped: [], piles: new Set(), left: [], signals: new Set(), faded: [], pleas: new Set(), answered: [], governors: new Set(), resigned: [], battlefields: new Set() };
  }

  /** Sends out everything changed since the last call, as one delta. */
  private flush(): void {
    this.watchLairs();
    const { players, ships, builds, unbuilt, holdings, gone, battles, rifts, healed, relics, chronicle, wardens, raiders, unrest, wild, works, greats, dismantled, freighters, retired, riggers, scrapped, piles, left, signals, faded, pleas, answered, governors, resigned, battlefields } = this.touched;
    this.clearTouched();
    for (const battle of battles) this.keepBattle(battle);
    this.fellBack.clear();
    // Nobody is told of anything that a crash could still undo.
    this.store.commit();
    for (const telling of this.tellings.splice(0)) telling();
    if (raiders.size > 0 || holdings.size > 0) this.piracyStale = true;
    if (this.piracyStale) this.tellOfPirates();
    const delta: Delta = {};
    if (players.size) delta.players = [...players].map((id) => this.player(this.accounts.get(id)!));
    if (left.length) delta.left = left;
    if (ships.size) delta.ships = [...ships].map((id) => this.ships.get(id)!);
    if (builds.size) delta.builds = [...builds].map((id) => this.builds.get(id)!);
    if (unbuilt.length) delta.unbuilt = unbuilt;
    const held = [...holdings].filter((system) => this.holdings.has(system));
    const freed = [...holdings].filter((system) => !this.holdings.has(system));
    if (held.length) delta.holdings = held.map((system) => this.holding(system));
    if (freed.length) delta.freed = freed;
    if (this.tideChanged) delta.tide = this.openTide();
    this.tideChanged = false;
    if (this.seasonChanged) delta.season = structuredClone(this.story!.season);
    this.seasonChanged = false;
    if (gone.length) delta.gone = gone;
    if (battles.length) delta.battles = battles;
    if (rifts.length) delta.rifts = rifts;
    if (healed.length) delta.healed = healed;
    if (relics.size) delta.relics = [...relics].map((power) => structuredClone(this.relics.get(power)!));
    if (chronicle.length) delta.chronicle = chronicle;
    const stillWild = [...wild].filter((system) => this.wild.has(system));
    const tamed = [...wild].filter((system) => !this.wild.has(system));
    if (stillWild.length) delta.wild = stillWild.map((system) => ({ ...this.wild.get(system)! }));
    if (tamed.length) delta.tamed = tamed;
    if (wardens.size) delta.wardens = [...wardens].map((system) => this.wardensOf(system));
    if (works.size) delta.works = [...works].map((system) => structuredClone(this.works.get(system)!));
    if (greats.size) delta.greats = [...greats].map((system) => structuredClone(this.greats.get(system)!));
    if (dismantled.length) delta.dismantled = dismantled;
    if (freighters.size) delta.freighters = [...freighters].map((id) => structuredClone(this.freighters.get(id)!));
    if (retired.length) delta.retired = retired;
    if (riggers.size) delta.riggers = [...riggers].map((id) => structuredClone(this.riggers.get(id)!));
    if (scrapped.length) delta.scrapped = scrapped;
    if (signals.size) delta.signals = [...signals].map((id) => publicSignal(this.signals.get(id)!));
    if (faded.length) delta.faded = faded;
    if (pleas.size) delta.pleas = [...pleas].map((system) => structuredClone(this.pleas.get(system)!));
    if (answered.length) delta.answered = answered;
    if (governors.size) delta.governors = [...governors].map((id) => structuredClone(this.governors.get(id)!));
    if (resigned.length) delta.resigned = resigned;
    if (piles.size) delta.piles = [...piles].map((system) => structuredClone(this.piles.get(system)!));
    if (raiders.size) delta.raiders = [...raiders].map((system) => this.raidersOf(system));
    if (battlefields.size) delta.battlefields = [...battlefields].map((system) => structuredClone(this.battlefields.get(system)!));
    if (unrest.size) delta.unrest = [...unrest].map((system) => this.unrestOf(system));
    if (Object.keys(delta).length > 0) this.onDelta(delta);
  }
}
