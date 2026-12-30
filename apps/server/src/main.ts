// Starts the game server. Settings come from the environment:
//   PORT (8787), HOST (127.0.0.1), GALAXY_FILE, DB_FILE, BACKUP_DIR, ALLOWED_ORIGINS (comma-separated),
//   INVITE_CODE: codes that let new pilots in, comma-separated; without any, anyone may start one.
//   ADMIN_KEY: lets whoever has it list, rename and remove pilots (see scripts/pilots.ts).
//   ADDRESS_HEADER: the header that has a visitor's own address, on a host that is reached through a proxy.
//   KEEP_DAYS (14): how long a pilot is kept after they were last here, or "off" to keep them for good.
//   GALAXY_PACE (1): how many times slower than the quick game everything runs. At 600 a
//   claim takes 80 minutes and crossing the galaxy takes hours.
// With --page it delivers the built page too, so that one address is the whole game.
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SEASON_MS, validateGalaxy, type GameSettings } from '@galaxy/shared';
import { Admin } from './admin.ts';
import { GameClock } from './clock.ts';
import { Controls, tideRhythmOf } from './controls.ts';
import { BACKUP_EVERY_MS, backUp, backupFolder, listBackups, openSave } from './backups.ts';
import { Gate } from './gate.ts';
import { loadPage, mapPage } from './page.ts';
import { Bots } from './bots.ts';
import { startServer } from './server.ts';
import { World } from './world.ts';

const DAY_MS = 86_400_000;
const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const env = process.env;

const galaxyFile = resolve(env.GALAXY_FILE ?? here('../../client/public/galaxy.json'));
const dbFile = resolve(env.DB_FILE ?? here('../data/atlas.db'));
const port = Number(env.PORT ?? 8787);
// Local only unless told otherwise, so a development server is not on the network by accident.
const host = env.HOST ?? '127.0.0.1';
const allowedOrigins = (env.ALLOWED_ORIGINS ?? 'http://localhost:5173,http://127.0.0.1:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

const pace = Number(env.GALAXY_PACE ?? 1);
if (!(pace > 0)) throw new Error('GALAXY_PACE must be a number above zero.');
const invites = (env.INVITE_CODE ?? '').split(',').map((code) => code.trim()).filter(Boolean);
if (invites.some((code) => code.length < 6)) throw new Error('INVITE_CODE must be at least 6 characters long, or it could be guessed.');
const keepDays = env.KEEP_DAYS === 'off' ? null : Number(env.KEEP_DAYS ?? 14);
if (keepDays !== null && !(keepDays >= 1)) throw new Error('KEEP_DAYS must be 1 or more, or "off".');
const backups = resolve(env.BACKUP_DIR ?? backupFolder(dbFile));
/** What the server needs before it can start, or a plain word on why it cannot. */
const need = <T>(get: () => T): T => {
  try {
    return get();
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
};
// The Tide comes after about three hours of somebody playing, however quick the rest of the game is.
// GALAXY_TIDE=clock has it come every day or two whether anyone plays or not, for a galaxy that is always on;
// GALAXY_TIDE=fast has it keep the game's own pace, and GALAXY_TIDE=off runs a game without it. GALAXY_RELICS=off runs a game with no relics;
// GALAXY_NATIVES=off one where free systems are unguarded and claimed by waiting, as before.
const tide: GameSettings['tide'] = env.GALAXY_TIDE === 'off' || env.GALAXY_TIDE === 'fast' || env.GALAXY_TIDE === 'clock' ? env.GALAXY_TIDE : 'play';
const natives = env.GALAXY_NATIVES !== 'off';
// While the game is being built it goes on in one galaxy for good. GALAXY_SEASONS=on gives it seasons, and the story
// that ends them. One is over after GALAXY_SEASON_DAYS if its story has not been told by then; "off" gives it as long
// as it takes.
const seasons = env.GALAXY_SEASONS ?? 'off';
if (seasons !== 'on' && seasons !== 'off') throw new Error('GALAXY_SEASONS must be "on" or "off".');
const seasonDays = env.GALAXY_SEASON_DAYS === undefined ? SEASON_MS / DAY_MS : env.GALAXY_SEASON_DAYS === 'off' ? null : Number(env.GALAXY_SEASON_DAYS);
if (seasonDays !== null && !(seasonDays > 0)) throw new Error('GALAXY_SEASON_DAYS must be a number above zero, or "off".');
/** What the game is set to until an admin changes it from the dashboard. What they choose is in the save. */
const usual: GameSettings = { paused: false, tide, strength: 1, seasons: seasons === 'on' };

/** Runs one season, until it is stopped or it is time for the next. */
async function run(): Promise<void> {
  const store = need(() => openSave(dbFile, backups));
  // Every season after the first has a galaxy of its own, which is in the save.
  const map = need(() => store.galaxy() ?? validateGalaxy(JSON.parse(readFileSync(galaxyFile, 'utf8'))));
  const text = JSON.stringify(map);
  const page = process.argv.includes('--page') ? need(() => loadPage(here('../../client/dist'), text)) : undefined;
  const set = { ...usual, ...store.settings() };
  const story = !set.seasons ? false : seasonDays === null ? null : seasonDays * DAY_MS;
  // The game goes on from the moment it had got to.
  const alive = store.alive();
  const clock = new GameClock(alive?.at);
  const world = new World(map, store, clock.now, Math.random, pace, tideRhythmOf(set.tide, pace) ?? false, env.GALAXY_RELICS !== 'off', natives, natives && env.GALAXY_SIGNALS !== 'off', env.GALAXY_DANGERS !== 'off', story, { dispatches: env.GALAXY_DISPATCHES !== 'off', prototypes: env.GALAXY_PROTOTYPES === 'on' });
  world.keepFor = keepDays === null ? null : keepDays * DAY_MS;
  if (alive) world.stoodStill(Math.max(0, Date.now() - alive.wall));
  if (set.strength !== 1) world.tuneTide(tideRhythmOf(set.tide, pace), set.strength);
  const controls = new Controls({
    store, world, clock, usual,
    reopen: natives ? (change) => again(change, 'The game could not be started again. Start the server to go on.') : null,
    startOver: () => {
      const kept = join(dirname(dbFile), 'galaxies', `galaxy-${new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-')}.db`);
      mkdirSync(dirname(kept), { recursive: true });
      store.copyTo(kept);
      store.turn(world.startOver());
      return kept;
    },
  });
  const gate = new Gate({ invites, addressHeader: env.ADDRESS_HEADER });
  const copied = () => {
    const kept = listBackups(backups);
    return { last: kept[0]?.at ?? null, count: kept.length };
  };
  const copy = () => backUp(backups, (file) => store.copyTo(file));
  const admin = need(() => new Admin(world, gate, env.ADMIN_KEY || null, { invited: invites.length > 0, keepDays, backups: copied, backUp: copy, clock, controls }));
  const server = await startServer({ world, port, host, allowedOrigins, page, map: mapPage(text), gate, admin, clock, bots: new Bots(world, map) });

  const { players, ships, season } = world.snapshot();
  console.log(page ? `The game is at http://${host}:${server.port}` : `Game server on ws://${host}:${server.port}/ws`);
  console.log(`Pace ${pace}.${season ? ` Season ${season.n}.` : ' Seasons are off.'} Map: ${map.systems.length} systems (seed ${map.seed}). Saved: ${players.length} players, ${ships.length} ships in ${dbFile}`);

  // Only whoever can see this window could know it.
  const code = world.logins.offerAdmin();
  if (code) console.log(`\n  This galaxy has no admin yet. To be it, save your pilot in the game, press Account, then "I run this game",\n  and enter this code: ${code}\n`);

  const backingUp = setInterval(() => {
    try {
      copy();
    } catch (error) {
      // The game goes on without; the next one may work.
      console.error('The save could not be backed up.', error);
    }
  }, BACKUP_EVERY_MS).unref();

  let ending = false;
  /** Stops playing, saves everything, and then does one thing more with the save before it is closed. */
  const end = async (last: () => void = () => {}): Promise<void> => {
    ending = true;
    clearInterval(backingUp);
    await server.close();
    world.rest();
    try {
      last();
    } finally {
      store.close();
    }
  };
  stop = () => {
    if (!ending) void end().then(() => process.exit(0));
  };
  /** Stops playing, does something to the save, and goes on with what it has become. */
  const again = (last: () => void, sorry: string): void => {
    if (ending) return;
    void end(last).then(run).catch((error) => {
      console.error(sorry, error);
      process.exit(1);
    });
  };
  world.onTurn = () => {
    const { n } = world.snapshot().season!;
    again(() => {
      // The old galaxy is kept for good, apart from the backups, which are cleared away in time.
      const kept = join(dirname(dbFile), 'seasons', `season-${n}.db`);
      if (!existsSync(kept)) {
        mkdirSync(dirname(kept), { recursive: true });
        store.copyTo(kept);
      }
      store.turn(world.turnOver());
      console.log(`Season ${n} is over, and kept in ${kept}`);
    }, 'The next season could not be started. Start the server again to go on.');
  };
}

let stop = (): void => process.exit(0);
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => stop());
if (invites.length === 0 && !/^(127\.|localhost$|::1$)/.test(host)) console.warn('Anyone who can reach this server can start a pilot. Set INVITE_CODE to let in only people you have invited.');
await run();
