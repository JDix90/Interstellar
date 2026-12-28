// The whole game from one terminal, for playing on this computer: npm run play
// With -- --phone, a phone on the same Wi-Fi can play too.
// Starts the game server and the page. Type c and Enter for a checkup if it freezes; Ctrl+C stops everything.
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { createInterface } from 'node:readline';
import { networkInterfaces } from 'node:os';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const PAGE_PORT = 5173;
const phone = process.argv.includes('--phone');
const port = Number(process.env.PORT ?? 8787);
/** How long either has to stop by itself. A server that has frozen never would. */
const PATIENCE_MS = 4000;

const listening = (on: number): number[] => {
  try {
    return execFileSync('lsof', ['-nP', '-t', `-iTCP:${on}`, '-sTCP:LISTEN'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split('\n').filter(Boolean).map(Number);
  } catch {
    // Nothing is, or there is no telling on this computer.
    return [];
  }
};
const nameOf = (pid: number): string => {
  try {
    return execFileSync('ps', ['-o', 'args=', '-p', String(pid)], { encoding: 'utf8' }).trim().slice(0, 100);
  } catch {
    return 'unknown';
  }
};
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

const input = createInterface({ input: process.stdin });
const lines = input[Symbol.asyncIterator]();

// One left over from before would keep the save to itself, and the page would go on talking to it.
for (const [what, on] of [['game server', port], ['page', PAGE_PORT]] as const) {
  const old = listening(on);
  if (old.length === 0) continue;
  console.log(`\nSomething is already running where the ${what} goes (port ${on}):`);
  for (const pid of old) console.log(`  process ${pid}: ${nameOf(pid)}`);
  console.log('If that is this game from before, type y and Enter to stop it and carry on. Anything else quits.');
  const answer = await lines.next();
  if (answer.done || answer.value.trim().toLowerCase() !== 'y') process.exit(1);
  for (const force of [false, true]) {
    for (const pid of listening(on)) {
      if (!old.includes(pid)) continue;
      try {
        process.kill(pid, force ? 'SIGKILL' : 'SIGTERM');
      } catch {
        // Gone already.
      }
    }
    for (let i = 0; i < 15 && listening(on).length > 0; i++) await wait(200);
  }
  if (listening(on).length > 0) {
    console.log('It could not be stopped.');
    process.exit(1);
  }
}

let stopping = false;
const running = new Map<string, ChildProcess>();
async function stop(code: number): Promise<void> {
  if (stopping) return;
  stopping = true;
  for (const child of running.values()) child.kill('SIGTERM');
  for (const from = Date.now(); running.size > 0 && Date.now() - from < PATIENCE_MS; ) await wait(50);
  for (const [name, child] of running) {
    console.log(`The ${name} did not stop by itself, so it was made to.`);
    child.kill('SIGKILL');
  }
  process.exit(code);
}
function start(name: string, args: string[], cwd: string): void {
  // In groups of their own, so that Ctrl+C reaches them only through here.
  const child = spawn(process.execPath, args, { cwd, stdio: ['ignore', 'inherit', 'inherit'], detached: true });
  running.set(name, child);
  child.on('exit', (code, signal) => {
    running.delete(name);
    if (stopping) return;
    console.log(`\nThe ${name} stopped by itself (${signal ?? `code ${code}`}). What it said is above.`);
    void stop(1);
  });
}
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) process.on(signal, () => void stop(0));

start('game server', ['--no-warnings', 'src/main.ts'], `${root}apps/server`);
start('page', [`${root}node_modules/vite/bin/vite.js`, '--port', String(PAGE_PORT), '--strictPort', '--clearScreen', 'false', ...(phone ? ['--host'] : [])], `${root}apps/client`);
await wait(2500);
const here = phone ? Object.values(networkInterfaces()).flat().find((at) => at && at.family === 'IPv4' && !at.internal)?.address : undefined;
if (!stopping) console.log(`\n  Open http://localhost:${PAGE_PORT} to play.\n${here ? `  On a phone on the same Wi-Fi, open http://${here}:${PAGE_PORT}\n  Save your pilot here first, then sign in there to play the same one.\n` : ''}  If it freezes, leave it as it is, then type c and Enter here for a checkup.\n  Ctrl+C stops everything.\n`);

let checking = false;
for (;;) {
  const line = await lines.next();
  // With nothing to type into, it runs until it is stopped.
  if (line.done) break;
  if (line.value.trim().toLowerCase() !== 'c' || checking || stopping) continue;
  checking = true;
  console.log('\nLooking. This can take a few minutes if something is badly wrong.\n');
  spawn(process.execPath, ['--no-warnings', `${root}scripts/checkup.ts`], { cwd: root, stdio: ['ignore', 'inherit', 'inherit'] }).on('exit', () => (checking = false));
}
