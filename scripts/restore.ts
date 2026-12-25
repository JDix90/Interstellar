// Goes back to a backup of the game.
//   npm run restore                 lists the backups there are
//   npm run restore -- latest       goes back to the newest
//   npm run restore -- <name>       goes back to one in the list
// It takes effect the next time the server starts. DB_FILE and BACKUP_DIR are as for the server.
import { basename, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { askToRestore, backupFolder, checkSave, listBackups } from '../apps/server/src/backups.ts';

const dbFile = resolve(process.env.DB_FILE ?? fileURLToPath(new URL('../apps/server/data/atlas.db', import.meta.url)));
const folder = resolve(process.env.BACKUP_DIR ?? backupFolder(dbFile));
const backups = listBackups(folder);
const wanted = process.argv[2];

if (backups.length === 0) {
  console.log(`There are no backups in ${folder}.`);
  process.exitCode = 1;
} else if (!wanted) {
  console.log(`Backups in ${folder}, newest first:\n`);
  for (const { file, at } of backups) {
    let holds: string;
    try {
      const { pilots, ships } = checkSave(file);
      holds = `${pilots} pilots, ${ships} ships`;
    } catch {
      holds = 'damaged';
    }
    console.log(`  ${basename(file)}   ${new Date(at).toLocaleString()}   ${holds}`);
  }
  console.log('\nTo go back to one: npm run restore -- <name>, or "latest".');
} else {
  const chosen = wanted === 'latest' ? backups[0] : backups.find(({ file }) => basename(file) === wanted);
  if (!chosen) {
    console.log(`There is no backup called ${wanted}. Run "npm run restore" to see them.`);
    process.exitCode = 1;
  } else {
    askToRestore(chosen.file, dbFile);
    console.log(`${basename(chosen.file)} is ready. Restart the server to go back to it. The game as it is then will be kept beside it.`);
  }
}
