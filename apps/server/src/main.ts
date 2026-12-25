// Starts the game server. Settings come from the environment:
//   PORT (8787), HOST (127.0.0.1), GALAXY_FILE, DB_FILE, ALLOWED_ORIGINS (comma-separated),
//   GALAXY_PACE (1): how many times slower than the quick game everything runs. At 600 a
//   claim takes 80 minutes and crossing the galaxy takes hours.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SLOW_TIDE_PACE, validateGalaxy } from '@galaxy/shared';
import { startServer } from './server.ts';
import { SqliteStore } from './store.ts';
import { World } from './world.ts';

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

const galaxy = validateGalaxy(JSON.parse(readFileSync(galaxyFile, 'utf8')));
const store = new SqliteStore(dbFile);
const pace = Number(env.GALAXY_PACE ?? 1);
if (!(pace > 0)) throw new Error('GALAXY_PACE must be a number above zero.');
// The Tide comes every day or two, however quick the rest of the game is, unless GALAXY_TIDE=fast has it keep
// the game's own pace; GALAXY_TIDE=off runs a game without it. GALAXY_RELICS=off runs a game with no relics;
// GALAXY_NATIVES=off one where free systems are unguarded and claimed by waiting, as before.
const tides = env.GALAXY_TIDE === 'off' ? false : env.GALAXY_TIDE === 'fast' ? true : Math.max(pace, SLOW_TIDE_PACE);
const world = new World(galaxy, store, Date.now, Math.random, pace, tides, env.GALAXY_RELICS !== 'off', env.GALAXY_NATIVES !== 'off');
const server = await startServer({ world, port, host, allowedOrigins });

const { players, ships } = world.snapshot();
console.log(`Game server on ws://${host}:${server.port}/ws`);
console.log(`Pace ${pace}. Map: ${galaxy.systems.length} systems (seed ${galaxy.seed}). Saved: ${players.length} players, ${ships.length} ships in ${dbFile}`);

let stopping = false;
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    if (stopping) return;
    stopping = true;
    void server.close().then(() => {
      store.close();
      process.exit(0);
    });
  });
}
