import { closeSync, copyFileSync, existsSync, fsyncSync, mkdirSync, openSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { SaveInUse, SqliteStore, copySave, holdSave } from './store.ts';

// Copies of the save, kept beside it. One is made each time the server
// starts, before a new version of it can change anything, and one each hour.
// Going back to one is asked for with scripts/restore.ts and done the next
// time the server starts, so a save is never swapped while it is in use.

export const BACKUP_EVERY_MS = 3_600_000;
const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
/** The latest few are always kept, then one for each hour of the last day and one for each day of the last two weeks. */
const LATEST = 3;
const HOURS = 24;
const DAYS = 14;

const NAME = /^save-(\d{4}-\d\d-\d\d)T(\d\d)-(\d\d)-(\d\d)-(\d{3})Z\.db$/;

export interface Backup {
  file: string;
  at: number;
}

export const backupFolder = (dbFile: string) => join(dirname(dbFile), 'backups');
/** Where a save waits to take the place of the one in use. */
export const waitingFile = (dbFile: string) => `${dbFile}.restore`;

const nameFor = (at: number) => `save-${new Date(at).toISOString().replace(/[:.]/g, '-')}.db`;

/** The backups in a folder, newest first. */
export function listBackups(folder: string): Backup[] {
  if (!existsSync(folder)) return [];
  return readdirSync(folder)
    .flatMap((name) => {
      const parts = NAME.exec(name);
      return parts ? [{ file: join(folder, name), at: Date.parse(`${parts[1]}T${parts[2]}:${parts[3]}:${parts[4]}.${parts[5]}Z`) }] : [];
    })
    .sort((a, b) => b.at - a.at);
}

/** Which backups to keep, of those listed newest first. */
export function worthKeeping(backups: readonly Backup[], now: number): Set<Backup> {
  const keep = new Set(backups.slice(0, LATEST));
  // The first of each hour and day, so that later ones, perhaps of a save gone wrong, never push it out.
  for (const [length, count] of [[HOUR_MS, HOURS], [DAY_MS, DAYS]] as const) {
    const first = new Map<number, Backup>();
    for (const backup of backups) first.set(Math.floor(backup.at / length), backup);
    const current = Math.floor(now / length);
    for (const [slot, backup] of first) if (slot > current - count) keep.add(backup);
  }
  return keep;
}

/** Fails unless a file is a whole, undamaged save. Changes nothing. */
export function checkSave(file: string): { pilots: number; ships: number } {
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    const { quick_check: found } = db.prepare('PRAGMA quick_check').get() as { quick_check: string };
    if (found !== 'ok') throw new Error(`${file} is damaged: ${found}`);
    const count = (table: string) => Number(db.prepare(`SELECT count(*) AS n FROM ${table}`).get()!.n);
    return { pilots: count('accounts'), ships: count('ships') };
  } finally {
    db.close();
  }
}

/** Makes a backup with `copy`, checks it, and clears away those no longer worth keeping. */
export function backUp(folder: string, copy: (file: string) => void, now = Date.now()): string {
  mkdirSync(folder, { recursive: true });
  const file = join(folder, nameFor(now));
  const part = `${file}.part`;
  // A copy cut short, now or in an earlier run, is never taken for a backup.
  for (const name of readdirSync(folder)) if (/^save-.*\.part$/.test(name)) rmSync(join(folder, name));
  try {
    copy(part);
    checkSave(part);
    const written = openSync(part, 'r+');
    fsyncSync(written);
    closeSync(written);
    renameSync(part, file);
  } catch (error) {
    rmSync(part, { force: true });
    throw error;
  }
  const backups = listBackups(folder);
  const keep = worthKeeping(backups, now);
  for (const backup of backups) if (!keep.has(backup)) rmSync(backup.file);
  return file;
}

/** Has a backup take the place of the save the next time the server starts. */
export function askToRestore(backup: string, dbFile: string): void {
  checkSave(backup);
  mkdirSync(dirname(dbFile), { recursive: true });
  const waiting = waitingFile(dbFile);
  copyFileSync(backup, `${waiting}.part`);
  renameSync(`${waiting}.part`, waiting);
}

/**
 * Puts a save that is waiting in place of the one there, which no server may
 * have open. The one it replaces is kept under another name, which is returned.
 */
function restoreWaiting(dbFile: string, now = Date.now()): { restored: boolean; replaced: string | null } {
  const waiting = waitingFile(dbFile);
  if (!existsSync(waiting)) return { restored: false, replaced: null };
  checkSave(waiting);
  let replaced: string | null = null;
  if (existsSync(dbFile)) {
    replaced = join(dirname(dbFile), `${basename(dbFile, '.db')}-replaced-${new Date(now).toISOString().replace(/[:.]/g, '-')}.db`);
    // With the changes not yet folded into it, if it was not closed properly.
    for (const end of ['-wal', '-shm']) if (existsSync(dbFile + end)) renameSync(dbFile + end, replaced + end);
    renameSync(dbFile, replaced);
  }
  renameSync(waiting, dbFile);
  return { restored: true, replaced };
}

/**
 * Opens the save for a server that is starting: backs it up as it is, and goes
 * back to an older one if that has been asked for. Fails if another server has it.
 */
export function openSave(dbFile: string, folder: string, now = Date.now(), log: Pick<Console, 'log' | 'error'> = console): SqliteStore {
  if (existsSync(dbFile)) {
    const db = new DatabaseSync(dbFile);
    try {
      holdSave(db, dbFile);
      log.log(`Backed up to ${backUp(folder, (file) => copySave(db, file), now)}`);
    } catch (error) {
      if (error instanceof SaveInUse) throw error;
      // A damaged save, or a full disk. Going back to a backup may be the way out, so carry on.
      log.error('The save could not be backed up.', error);
    } finally {
      db.close();
    }
  }
  try {
    const { restored, replaced } = restoreWaiting(dbFile, now);
    if (restored) log.log(`Went back to a backup.${replaced ? ` The game as it was is in ${replaced}` : ''}`);
  } catch (error) {
    log.error('The backup asked for could not be restored, so the game carries on as it was.', error);
  }
  return new SqliteStore(dbFile);
}
