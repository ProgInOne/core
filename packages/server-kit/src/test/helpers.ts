import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pino } from 'pino';
import { UserDb } from '@proginone/learner-store/connection';
import { migrateUserDb } from '@proginone/learner-store/migrate';
import { MaintenanceState } from '../http/security.ts';
import { BackupService } from '../backup/service.ts';

// Test helpers of this package (the language apps keep their own app-level helpers).

export const silentLog = pino({ level: 'silent' });
export const tmpDir = (prefix = 'server-kit-test-') => mkdtempSync(join(tmpdir(), prefix));

/** A migrated user.db plus a BackupService in a fresh temp data directory. */
export async function setupDb(options: { now?: () => Date; appVersion?: string } = {}) {
  const dataDir = tmpDir();
  const userDb = new UserDb(join(dataDir, 'user.db')).open();
  const maintenance = new MaintenanceState();
  const backups = new BackupService({
    userDb,
    backupDir: join(dataDir, 'backups'),
    appVersion: options.appVersion ?? '0.1.0',
    log: silentLog,
    maintenance,
    migrate: (backup) => migrateUserDb(userDb, { backup }),
    ...(options.now ? { now: options.now } : {}),
  });
  await migrateUserDb(userDb, {
    backup: () => backups.create('pre-migration').then((b) => b.path),
  });
  return { dataDir, userDb, backups, maintenance };
}
