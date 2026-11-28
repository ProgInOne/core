import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { UserDb } from '../connection.ts';
import { MIGRATIONS_DIR, migrateUserDb } from '../migrate.ts';

// Test helpers of this package (the language apps keep their own app-level helpers).

export const tmpDir = (prefix = 'learner-store-test-') => mkdtempSync(join(tmpdir(), prefix));

/** Copies the database file aside with SQLite's online backup; returns the copy's path. */
export async function backupTo(userDb: UserDb, dir: string, name = 'pre-migration.db') {
  const path = join(dir, name);
  await userDb.sqlite.backup(path);
  return path;
}

/** A migrated user.db in a fresh temp data directory. */
export async function setupDb() {
  const dataDir = tmpDir();
  const userDb = new UserDb(join(dataDir, 'user.db')).open();
  await migrateUserDb(userDb, { backup: () => backupTo(userDb, dataDir) });
  return { dataDir, userDb };
}

/** Copies the real migrations up to and including `tag` (an older release's schema). */
export function migrationsUpTo(tag: string) {
  const dir = tmpDir('learner-store-migrations-');
  cpSync(MIGRATIONS_DIR, dir, { recursive: true });
  const journalPath = join(dir, 'meta', '_journal.json');
  const journal = JSON.parse(readFileSync(journalPath, 'utf8')) as { entries: { tag: string }[] };
  const keep = journal.entries.findIndex((e) => e.tag === tag);
  for (const e of journal.entries.slice(keep + 1)) rmSync(join(dir, `${e.tag}.sql`));
  journal.entries = journal.entries.slice(0, keep + 1);
  writeFileSync(journalPath, JSON.stringify(journal));
  return dir;
}
