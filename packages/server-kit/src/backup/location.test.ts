import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { tmpDir } from '../test/helpers.ts';
import { resolveBackupDir } from './location.ts';

describe('resolveBackupDir', () => {
  const dataDir = tmpDir();

  it('accepts an empty folder and a new folder in an existing one', () => {
    const empty = tmpDir();
    expect(resolveBackupDir(empty, { dataDir, appName: 'ProgInOne' }).create).toBe(false);
    expect(resolveBackupDir(join(empty, 'new'), { dataDir, appName: 'ProgInOne' }).create).toBe(
      true,
    );
  });

  it('names the app in the not-empty message', () => {
    const full = tmpDir();
    writeFileSync(join(full, 'notes.txt'), 'x');
    mkdirSync(join(full, 'manual'));
    expect(() => resolveBackupDir(full, { dataDir, appName: 'ProgInOne Go' })).toThrow(
      '비어 있는 폴더나 기존 ProgInOne Go 백업 폴더를 고르세요.',
    );
  });

  it('refuses the data folder and relative paths', () => {
    expect(() => resolveBackupDir(dataDir, { dataDir, appName: 'ProgInOne' })).toThrow(
      '학습 데이터 폴더',
    );
    expect(() => resolveBackupDir('backups', { dataDir, appName: 'ProgInOne' })).toThrow(
      '전체 경로',
    );
  });
});
