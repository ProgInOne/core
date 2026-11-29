import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { ConfigError, loadConfig as load, type LoadOptions, type NoExtension } from './load.ts';

const JS = { dataFolderName: 'ProgInOne', defaultPort: 4310 };
const loadConfig = (options?: LoadOptions<NoExtension>) => load(JS, options);

const tmp = () => mkdtempSync(join(tmpdir(), 'proginone-config-'));

describe('loadConfig', () => {
  it('uses defaults and <repo>/.data in development', () => {
    const repo = tmp();
    const c = loadConfig({ env: {}, repoRoot: repo });
    expect(c).toMatchObject({
      port: 4310,
      dataDir: join(repo, '.data'),
      backupDir: join(repo, '.data', 'backups'),
      contentDbPath: join(repo, 'content', 'dist', 'content.db'),
      logLevel: 'info',
      openBrowser: false,
      aiProvider: 'codex',
      mode: 'development',
    });
  });

  it('applies env > config.json > defaults', () => {
    const dataDir = tmp();
    writeFileSync(join(dataDir, 'config.json'), JSON.stringify({ port: 5000, logLevel: 'debug' }));
    const c = loadConfig({
      env: { PROGINONE_DATA_DIR: dataDir, PROGINONE_PORT: '6000' },
    });
    expect(c.port).toBe(6000); // env wins
    expect(c.logLevel).toBe('debug'); // file wins over default
    expect(c.dataDir).toBe(dataDir);
  });

  it('parses boolean env values', () => {
    const c = loadConfig({ env: { PROGINONE_DATA_DIR: tmp(), PROGINONE_OPEN_BROWSER: 'true' } });
    expect(c.openBrowser).toBe(true);
  });

  it('reports every invalid value', () => {
    try {
      loadConfig({
        env: { PROGINONE_DATA_DIR: tmp(), PROGINONE_PORT: 'abc', PROGINONE_LOG_LEVEL: 'loud' },
      });
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(ConfigError);
      const issues = (e as ConfigError).issues.join('\n');
      expect(issues).toContain('port');
      expect(issues).toContain('logLevel');
    }
  });

  it('rejects unknown or forbidden keys in config.json', () => {
    const dataDir = tmp();
    writeFileSync(join(dataDir, 'config.json'), JSON.stringify({ dataDir: '/elsewhere' }));
    expect(() => loadConfig({ env: { PROGINONE_DATA_DIR: dataDir } })).toThrow(ConfigError);
  });

  it('reports malformed JSON', () => {
    const dataDir = tmp();
    writeFileSync(join(dataDir, 'config.json'), '{ nope');
    expect(() => loadConfig({ env: { PROGINONE_DATA_DIR: dataDir } })).toThrow(
      '설정 파일을 읽을 수 없습니다.',
    );
  });

  it('takes the default port from the app identity', () => {
    const c = load(
      { dataFolderName: 'ProgInOne Go', defaultPort: 4311 },
      { env: {}, repoRoot: tmp() },
    );
    expect(c.port).toBe(4311);
  });

  describe('app extension', () => {
    const extend = {
      shape: { goPath: z.string().min(1).optional() },
      env: { goPath: 'PROGINONE_GO_PATH' },
    };

    it('reads extension keys from env and config.json, env first', () => {
      const dataDir = tmp();
      writeFileSync(join(dataDir, 'config.json'), JSON.stringify({ goPath: '/from/file' }));
      const fromFile = load(JS, { env: { PROGINONE_DATA_DIR: dataDir }, extend });
      expect(fromFile.goPath).toBe('/from/file');
      const fromEnv = load(JS, {
        env: { PROGINONE_DATA_DIR: dataDir, PROGINONE_GO_PATH: '/from/env' },
        extend,
      });
      expect(fromEnv.goPath).toBe('/from/env');
    });

    it('still rejects keys no one declared', () => {
      const dataDir = tmp();
      writeFileSync(join(dataDir, 'config.json'), JSON.stringify({ goPath: '/x' }));
      expect(() => load(JS, { env: { PROGINONE_DATA_DIR: dataDir } })).toThrow(ConfigError);
    });

    it('validates extension values', () => {
      expect(() =>
        load(JS, { env: { PROGINONE_DATA_DIR: tmp(), PROGINONE_GO_PATH: '' }, extend }),
      ).not.toThrow(); // empty env values are ignored, like the shared keys
      const dataDir = tmp();
      writeFileSync(join(dataDir, 'config.json'), JSON.stringify({ goPath: '' }));
      expect(() => load(JS, { env: { PROGINONE_DATA_DIR: dataDir }, extend })).toThrow(ConfigError);
    });
  });
});
