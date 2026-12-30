// Finds out why the game freezes on this computer: npm run checkup
// It looks at the game server that is running, if any, and plays a copy of the save for a minute of game time.
// It changes nothing, and prints no names or keys.
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeSync } from 'node:fs';
import { cpus, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SLOW_TIDE_PACE, validateGalaxy } from '@galaxy/shared';
import { backupFolder, listBackups } from '../apps/server/src/backups.ts';
import { SqliteStore } from '../apps/server/src/store.ts';
import { World } from '../apps/server/src/world.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const port = Number(process.env.PORT ?? 8787);
const say = (text: string) => writeSync(1, `${text}\n`);
const ask = (command: string, args: string[]): string => {
  try {
    return execFileSync(command, args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 8000 }).trim();
  } catch {
    return '';
  }
};

/** Plays the save at `file` from `start` on, saying as it goes what it has had to do, in case it never comes to an end. */
function play(file: string, start: number): void {
  const counts = new Map<string, number>();
  const proto = World.prototype as unknown as Record<string, unknown>;
  let toldAt = performance.now();
  const summary = () => [...counts].sort(([, a], [, b]) => b - a).slice(0, 8).map(([name, n]) => `${name} ${n}`).join(', ');
  for (const name of Object.getOwnPropertyNames(proto)) {
    const { value } = Object.getOwnPropertyDescriptor(proto, name)!;
    if (name === 'constructor' || typeof value !== 'function') continue;
    proto[name] = function (...args: unknown[]) {
      counts.set(name, (counts.get(name) ?? 0) + 1);
      if (performance.now() - toldAt > 3000) {
        toldAt = performance.now();
        say(`  still busy with one step: ${summary()}`);
      }
      return (value as (...args: unknown[]) => unknown).apply(this, args);
    };
  }
  let now = start;
  let from = performance.now();
  const store = new SqliteStore(file);
  const galaxy = store.galaxy() ?? validateGalaxy(JSON.parse(readFileSync(join(root, 'apps/client/public/galaxy.json'), 'utf8')));
  const world = new World(galaxy, store, () => now, Math.random, 1, SLOW_TIDE_PACE, true, true, true, true, process.env.GALAXY_SEASONS === 'on', { dispatches: true, prototypes: process.env.GALAXY_PROTOTYPES === 'on' });
  const { players, ships, holdings, freighters } = world.snapshot();
  say(`  loaded in ${(performance.now() - from).toFixed(0)} ms: ${players.length} pilots, ${ships.length} ships, ${holdings.length} systems held, ${freighters.length} freighters`);
  const orders = new Map<string, number>();
  for (const { order } of ships) orders.set(order.kind, (orders.get(order.kind) ?? 0) + 1);
  say(`  orders: ${[...orders].map(([kind, n]) => `${kind} ${n}`).join(', ') || 'none'}`);
  let worst = { ms: -1, step: 0, what: '' };
  let total = 0;
  for (let step = 0; step < 600; step++) {
    counts.clear();
    from = toldAt = performance.now();
    world.tick();
    const ms = performance.now() - from;
    total += ms;
    if (ms > worst.ms) worst = { ms, step, what: summary() };
    now += 100;
  }
  say(`  600 steps: ${(total / 600).toFixed(1)} ms each, longest ${worst.ms.toFixed(0)} ms (number ${worst.step}): ${worst.what}`);
  store.close();
}

async function look(): Promise<void> {
  say('--- Copy from here ---');
  say(`version: ${ask('git', ['log', '--oneline', '-1']) || 'unknown'}`);
  const changed = ask('git', ['diff', '--name-only', 'HEAD']).split('\n').filter(Boolean);
  if (changed.length > 0) say(`  with changes to ${changed.slice(0, 8).join(', ')}`);
  say(`computer: ${process.platform} ${process.arch}, ${cpus()[0]?.model}, node ${process.version}`);

  const listening = ask('lsof', ['-nP', '-t', `-iTCP:${port}`, '-sTCP:LISTEN']).split('\n').filter(Boolean);
  if (listening.length === 0) say(`server: nothing found on port ${port}`);
  for (const pid of listening) say(`server: process ${pid}, using this much of a processor, for this long: ${ask('ps', ['-o', '%cpu=,etime=', '-p', pid]).replace(/\s+/g, ' ')}`);
  if (listening.length > 0) {
    const waits: string[] = [];
    for (let i = 0; i < 8; i++) {
      const from = performance.now();
      try {
        await fetch(`http://127.0.0.1:${port}/`, { signal: AbortSignal.timeout(5000) });
        waits.push(`${(performance.now() - from).toFixed(0)} ms`);
      } catch (error) {
        waits.push(error instanceof Error && error.name === 'TimeoutError' ? 'NO ANSWER in 5 s' : 'refused');
      }
      await new Promise((done) => setTimeout(done, 400));
    }
    say(`  it answers in: ${waits.join(', ')}`);
  }

  try {
    const said = await (await fetch('http://localhost:5173/__page', { signal: AbortSignal.timeout(5000) })).text();
    say(`page:\n  ${said.replaceAll('\n', '\n  ') || 'has said nothing. Is it open in a browser?'}`);
  } catch {
    say('page: its server does not answer');
  }

  // How hard the browser is working: a page going round in circles keeps a whole processor busy, and one that is waiting uses none.
  const busy = ask('ps', ['-Ao', '%cpu=,comm=']).split('\n').filter((line) => /chrome|safari|webkit|firefox|edge|arc|brave/i.test(line)).map((line) => ({ cpu: parseFloat(line), what: /\(([^)]+)\)$/.exec(line)?.[1] ?? line.split('/').pop()! }));
  say(`browser: ${busy.sort((a, b) => b.cpu - a.cpu).slice(0, 5).map(({ cpu, what }) => `${what.trim()} ${cpu}%`).join(', ') || 'none found'}`);

  const save = resolve(process.env.DB_FILE ?? join(root, 'apps/server/data/atlas.db'));
  if (!existsSync(save)) {
    say('save: none found');
    return;
  }
  say(`save: ${(statSync(save).size / 1e6).toFixed(1)} MB. Playing a copy of it, as of now:`);
  playCopy(save, Date.now());
  // The server makes one each time it starts, before it does anything else, so this starts it again just as it did then.
  for (const { file, at } of listBackups(resolve(process.env.BACKUP_DIR ?? backupFolder(save))).slice(0, 3)) {
    say(`backup from ${((Date.now() - at) / 3_600_000).toFixed(1)} hours ago. Playing a copy of it, as of then:`);
    playCopy(file, at);
  }
}

/** Plays a copy of a save in a process of its own, which can be stopped if it never ends. */
function playCopy(save: string, start: number): void {
  const folder = mkdtempSync(join(tmpdir(), 'long-tide-'));
  try {
    const copy = join(folder, 'copy.db');
    for (const end of ['', '-wal']) if (existsSync(save + end)) copyFileSync(save + end, copy + end);
    const { status, signal, stderr } = spawnSync(process.execPath, ['--no-warnings', fileURLToPath(import.meta.url), '--play', copy, String(start)], { cwd: root, stdio: ['ignore', 'inherit', 'pipe'], timeout: 40_000, killSignal: 'SIGKILL', encoding: 'utf8' });
    if (signal) say('  STOPPED: it had not finished after 40 seconds');
    else if (status !== 0) say(`  FAILED: ${stderr.trim().split('\n').slice(0, 12).join('\n  ')}`);
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

const at = process.argv.indexOf('--play');
if (at > 0) play(process.argv[at + 1]!, Number(process.argv[at + 2]));
else {
  await look();
  say('--- Copy to here ---');
}
