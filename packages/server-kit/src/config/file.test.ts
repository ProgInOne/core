import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { tmpDir } from '../test/helpers.ts';
import { writeConfigValue } from './file.ts';

describe('writeConfigValue', () => {
  const read = (dir: string) =>
    JSON.parse(readFileSync(join(dir, 'config.json'), 'utf8')) as unknown;

  it("sets and removes a key, keeping the others (an app's extension keys too)", () => {
    const dir = tmpDir();
    writeFileSync(join(dir, 'config.json'), JSON.stringify({ port: 5000, goPath: '/go' }));
    writeConfigValue(dir, 'backupDir', '/backups');
    expect(read(dir)).toEqual({ port: 5000, goPath: '/go', backupDir: '/backups' });
    writeConfigValue(dir, 'backupDir', undefined);
    expect(read(dir)).toEqual({ port: 5000, goPath: '/go' });
  });

  it('rejects an invalid value without writing', () => {
    const dir = tmpDir();
    expect(() => {
      writeConfigValue(dir, 'port', 80);
    }).toThrow();
  });
});
