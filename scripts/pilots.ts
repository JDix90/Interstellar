// Looks after the pilots of a running game.
//   npm run pilots                               lists them
//   npm run pilots -- rename <pilot> <new name>
//   npm run pilots -- reset <pilot>              a new recovery code, for someone who has lost their password
//   npm run pilots -- remove <pilot> --yes       for good, with their ships and systems
// A pilot is named by name or id. ADMIN_KEY must be the one the server was started
// with. For a game that is not on this machine, set GAME_URL to its address.
import { ADMIN_PATH, type AdminRequest } from '../apps/server/src/admin.ts';
import type { World } from '../apps/server/src/world.ts';

type Pilot = ReturnType<World['roster']>[number];

const stop = (message: string): never => {
  console.error(message);
  process.exit(1);
};
const key = process.env.ADMIN_KEY || stop('Set ADMIN_KEY to the key the game server was started with.');
const base = new URL(process.env.GAME_URL ?? `http://127.0.0.1:${process.env.PORT ?? 8787}`);
if (base.protocol !== 'https:' && !['127.0.0.1', 'localhost', '[::1]'].includes(base.hostname)) stop('GAME_URL must start with https://, or the key could be read on the way.');

async function ask(request?: AdminRequest): Promise<{ pilots?: Pilot[]; name?: string; recovery?: string; message?: string }> {
  const response = await fetch(new URL(ADMIN_PATH, base), {
    method: request ? 'POST' : 'GET',
    headers: { authorization: `Bearer ${key}` },
    body: request && JSON.stringify(request),
    redirect: 'error',
  }).catch(() => stop(`The game server at ${base.origin} cannot be reached.`));
  const answer = (await response.json().catch(() => null)) as Awaited<ReturnType<typeof ask>> | null;
  if (!answer) return stop(`${base.origin} has no such page. The server must be started with ADMIN_KEY set.`);
  if (!response.ok) return stop(answer.message ?? `The server refused (${response.status}).`);
  return answer;
}

function ago(at: number): string {
  const minutes = Math.max(0, Math.round((Date.now() - at) / 60_000));
  if (minutes < 90) return `${minutes} min ago`;
  return minutes < 48 * 60 ? `${Math.round(minutes / 60)} h ago` : `${Math.round(minutes / 1440)} days ago`;
}
const some = (n: number, what: string) => `${n} ${what}${n === 1 ? '' : 's'}`;
const about = (pilot: Pilot) => `${pilot.name} (${pilot.id}): ${pilot.online ? 'here now' : `last here ${ago(pilot.seenAt)}`}, ${some(pilot.systems, 'system')}, ${some(pilot.ships, 'ship')}, ${pilot.renown} Renown${pilot.acted ? '' : ', never gave an order'}${pilot.saved ? '' : ', not saved'}`;

const words = process.argv.slice(2);
const [action, who, ...rest] = words.filter((word) => word !== '--yes');
const { pilots } = await ask();
if (!action) {
  const listed = [...pilots!].sort((a, b) => Number(b.online) - Number(a.online) || b.seenAt - a.seenAt);
  console.log(listed.length === 0 ? 'There are no pilots yet.' : listed.map(about).join('\n'));
} else {
  if (!['rename', 'reset', 'remove'].includes(action) || !who) stop('Use: npm run pilots -- rename <pilot> <new name>, reset <pilot>, or remove <pilot> --yes');
  const matches = pilots!.filter((pilot) => pilot.id === who || pilot.name.toLowerCase() === who!.toLowerCase());
  if (matches.length === 0) stop(`There is no pilot called ${who}. A name with spaces needs quotes.`);
  if (matches.length > 1) stop(`More than one pilot is called ${who}. Use the id instead:\n${matches.map(about).join('\n')}`);
  const pilot = matches[0]!;
  if (action === 'rename') {
    if (rest.length === 0) stop('Give the new name too.');
    await ask({ action: 'rename', id: pilot.id, name: rest.join(' ') });
    console.log(`${pilot.name} is now called ${(await ask()).pilots!.find((other) => other.id === pilot.id)!.name}.`);
  } else if (action === 'reset') {
    const { name, recovery } = await ask({ action: 'reset', id: pilot.id });
    console.log(`Give this to ${pilot.name}, and to nobody else. It sets a new password, once.\n  Sign-in name:  ${name}\n  Recovery code: ${recovery}`);
  } else if (!words.includes('--yes')) {
    console.log(`${about(pilot)}\n\nThis removes them for good. If you are sure, add --yes.`);
  } else {
    await ask({ action: 'remove', id: pilot.id });
    console.log(`${pilot.name} is gone, and their systems are free.`);
  }
}
