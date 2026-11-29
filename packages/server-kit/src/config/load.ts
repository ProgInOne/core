import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import envPaths from 'env-paths';
import type { z } from 'zod';
import type { AppIdentity } from '../identity.ts';
import { configSchema, ENV_KEYS, type Config } from './schema.ts';

export class ConfigError extends Error {
  readonly issues: string[];

  constructor(message: string, issues: string[]) {
    super(message);
    this.issues = issues;
    this.name = 'ConfigError';
  }
}

/**
 * App-specific settings added to the shared ones (the Go app's `goPath`). Each key is read like
 * the shared keys: environment variable > `<dataDir>/config.json` > the schema's default. Give
 * every key a default or make it optional.
 */
export interface ConfigExtension<S extends z.ZodRawShape> {
  shape: S;
  /** Environment variable of each key. Values arrive as strings; use `z.coerce` for others. */
  env?: { readonly [K in keyof S]?: string };
}

export interface LoadOptions<S extends z.ZodRawShape> {
  env?: NodeJS.ProcessEnv;
  /** Repository root, used for the development data directory (`<repo>/.data`). */
  repoRoot?: string;
  extend?: ConfigExtension<S>;
}

/** No extension keys: the default of `loadConfig`. */
// An empty shape is intended here: the extension adds nothing to `Config`.
// eslint-disable-next-line @typescript-eslint/no-generated-empty-object-type
export type NoExtension = Record<never, never>;

/** The loaded config: the shared keys plus the app's extension. */
export type ExtendedConfig<S extends z.ZodRawShape> = Config & z.output<z.ZodObject<S>>;

const formatIssues = (error: z.ZodError, source: string) =>
  error.issues.map((i) => `${source}: ${i.path.join('.') || '(root)'} — ${i.message}`);

function parseEnv(env: NodeJS.ProcessEnv): Partial<Record<keyof typeof ENV_KEYS, unknown>> {
  const out: Partial<Record<keyof typeof ENV_KEYS, unknown>> = {};
  for (const [key, name] of Object.entries(ENV_KEYS) as [keyof typeof ENV_KEYS, string][]) {
    const raw = env[name];
    if (raw === undefined || raw === '') continue;
    if (key === 'port') out[key] = /^\d+$/.test(raw) ? Number(raw) : raw;
    else if (key === 'openBrowser')
      out[key] = raw === 'true' ? true : raw === 'false' ? false : raw;
    else out[key] = raw;
  }
  return out;
}

/**
 * Loads configuration with precedence: environment variables > `<dataDir>/config.json` > defaults.
 * Throws {@link ConfigError} listing every invalid value; the caller prints it and exits.
 */
export function loadConfig<S extends z.ZodRawShape = NoExtension>(
  identity: Pick<AppIdentity, 'dataFolderName' | 'defaultPort'>,
  { env = process.env, repoRoot = process.cwd(), extend }: LoadOptions<S> = {},
): ExtendedConfig<S> {
  const schema = configSchema.extend(extend?.shape ?? {});
  const fileSchema = schema.omit({ dataDir: true, mode: true }).partial().strict();
  const mode: Config['mode'] =
    env['NODE_ENV'] === 'production'
      ? 'production'
      : env['NODE_ENV'] === 'test'
        ? 'test'
        : 'development';
  const fromEnv: Record<string, unknown> = parseEnv(env);
  for (const [key, name] of Object.entries(extend?.env ?? {}) as [string, string | undefined][]) {
    const raw = name === undefined ? undefined : env[name];
    if (raw !== undefined && raw !== '') fromEnv[key] = raw;
  }

  const dataDir = resolve(
    typeof fromEnv['dataDir'] === 'string'
      ? fromEnv['dataDir']
      : mode === 'production'
        ? envPaths(identity.dataFolderName, { suffix: '' }).data
        : join(repoRoot, '.data'),
  );

  let fromFile: Record<string, unknown> = {};
  const configPath = join(dataDir, 'config.json');
  if (existsSync(configPath)) {
    let json: unknown;
    try {
      json = JSON.parse(readFileSync(configPath, 'utf8'));
    } catch (e) {
      throw new ConfigError('설정 파일을 읽을 수 없습니다.', [
        `${configPath}: ${(e as Error).message}`,
      ]);
    }
    const parsed = fileSchema.safeParse(json);
    if (!parsed.success) {
      throw new ConfigError(
        '설정 파일에 잘못된 값이 있습니다.',
        formatIssues(parsed.error, configPath),
      );
    }
    fromFile = parsed.data;
  }

  const defaults = {
    port: identity.defaultPort,
    backupDir: join(dataDir, 'backups'),
    contentDbPath: join(repoRoot, 'content', 'dist', 'content.db'),
    codexPath: 'codex',
    logLevel: 'info',
    openBrowser: mode === 'production',
    aiProvider: 'codex',
  };
  const merged = { ...defaults, ...fromFile, ...fromEnv, dataDir, mode };
  const parsed = schema.safeParse(merged);
  if (!parsed.success) {
    throw new ConfigError(
      '설정 값이 올바르지 않습니다.',
      formatIssues(parsed.error, '환경 변수 또는 설정'),
    );
  }
  return {
    ...parsed.data,
    backupDir: resolve(parsed.data.backupDir),
    contentDbPath: resolve(parsed.data.contentDbPath),
  } as ExtendedConfig<S>;
}
