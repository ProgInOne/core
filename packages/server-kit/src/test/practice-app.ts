import { MockProvider, TaskRunner } from '@proginone/ai';
import { defaultEngineConfig, type EngineConfig } from '@proginone/learning-engine';
import { createApp } from '../app/app.ts';
import { TOKEN_HEADER } from '../http/security.ts';
import { ContentAccess } from '../content/content-access.ts';
import { createEngine } from '../practice/engine.ts';
import { createPracticeServices } from '../practice/index.ts';
import { TUTOR_PROFILE } from './tutor-profile.ts';
import { AiService } from '../ai/ai-service.ts';
import { ModelSelection } from '../ai/model-selection.ts';
import { SettingsService } from '../settings/service.ts';
import { EvaluatorService } from '../tutor/evaluator-service.ts';
import { MemoryService } from '../tutor/memory-service.ts';
import { TutorService } from '../tutor/tutor-service.ts';
import { MockExamService, type MockExamRunner } from '../mock-exam/service.ts';
import { addTemplateFixture, writeContentDb, type FixtureExercise } from './content-fixture.ts';
import type { LanguageKit } from '../language.ts';
import type { AppExtensions } from '../app/app.ts';
import { clientLanguage, TEST_APP } from './language.ts';
import { setupDb, silentLog } from './helpers.ts';

/** 2026-11-14 10:00 Asia/Seoul. */
export const T0 = Date.UTC(2026, 10, 14, 1, 0, 0);
export const MINUTE = 60_000;
export const DAY = 86_400_000;

let engine: ReturnType<typeof createEngine> | undefined;

/**
 * The real app over a migrated temp user.db and the fixture content.db, with a controllable
 * clock (`clock.now`) and a learner in Asia/Seoul. AI routes use a `MockProvider` (`ai.provider`).
 */
export async function practiceApp(
  options: {
    engineConfig?: (config: EngineConfig) => EngineConfig;
    /** Extra exercises in the fixture content.db (writeContentDb). */
    extraExercises?: readonly FixtureExercise[];
    /** The language (default: a browser-run `client` language with `echo_code`). */
    language?: LanguageKit;
    /** Adds the template unit (`addTemplateFixture`; its pool is returned as `pool`). */
    templates?: boolean;
    extensions?: AppExtensions;
    /** Wire the mock exam service (D-104); `runner` defaults to the tutor's TaskRunner. */
    mockExam?: {
      runner?: MockExamRunner;
      maxStartUsedPercent?: number;
      verificationTimeoutMs?: number;
    };
  } = {},
) {
  const ctx = await setupDb();
  const contentPath = writeContentDb({}, options.extraExercises ?? []);
  const pool = options.templates ? addTemplateFixture(contentPath) : [];
  const content = ContentAccess.open(contentPath, options.language ?? clientLanguage());
  const clock = { now: T0 };
  const now = () => clock.now;
  const settings = new SettingsService({ userDb: ctx.userDb, log: silentLog });
  const practice = createPracticeServices({
    userDb: ctx.userDb,
    content,
    engine: await (options.engineConfig
      ? createEngine(options.engineConfig(defaultEngineConfig))
      : (engine ??= createEngine())),
    now,
    hintPolicy: () => settings.get()['hints.policy'],
  });
  const provider = new MockProvider({ deltaDelayMs: 0 });
  const models = new ModelSelection({
    provider,
    log: silentLog,
    saved: () => settings.get()['ai.model'],
    now,
  });
  const aiService = new AiService({ provider, log: silentLog, userDb: ctx.userDb, models });
  const runner = new TaskRunner({
    provider,
    profile: TUTOR_PROFILE,
    now,
    sleep: () => Promise.resolve(),
    resolveModel: () => models.resolve(),
  });
  const evaluator = new EvaluatorService({
    userDb: ctx.userDb,
    content,
    runner,
    ai: aiService,
    now,
    log: silentLog,
  });
  const memory = new MemoryService({
    userDb: ctx.userDb,
    content,
    runner,
    ai: aiService,
    now,
    log: silentLog,
    proposals: evaluator,
  });
  const tutor = new TutorService({
    userDb: ctx.userDb,
    content,
    runner,
    ai: aiService,
    now,
    log: silentLog,
    memory,
  });
  const mockExam = options.mockExam
    ? new MockExamService({
        userDb: ctx.userDb,
        content,
        ai: aiService,
        runner: options.mockExam.runner ?? runner,
        log: silentLog,
        now,
        ...(options.mockExam.maxStartUsedPercent === undefined
          ? {}
          : { maxStartUsedPercent: options.mockExam.maxStartUsedPercent }),
        ...(options.mockExam.verificationTimeoutMs === undefined
          ? {}
          : { verificationTimeoutMs: options.mockExam.verificationTimeoutMs }),
      })
    : undefined;
  const app = createApp({
    identity: TEST_APP,
    config: { port: 4311, mode: 'production' },
    log: silentLog,
    token: 't',
    backups: ctx.backups,
    settings,
    content,
    practice,
    ai: { ai: aiService, tutor, memory, evaluator, keepAliveMs: 50 },
    ...(mockExam ? { mockExam } : {}),
    maintenance: ctx.maintenance,
    ...(options.extensions ? { extensions: options.extensions } : {}),
  });
  ctx.userDb.sqlite
    .prepare(
      "INSERT INTO learners (id, timezone, day_start_hour, created_at) VALUES ('01JD3Z8Q6V2K9M4T7R1X5W0BNC', 'Asia/Seoul', 4, ?)",
    )
    .run(T0);
  const call = async (method: string, path: string, body?: unknown) => {
    const res = await app.request(`http://127.0.0.1:4311/api/v1${path}`, {
      method,
      headers: {
        host: '127.0.0.1:4311',
        [TOKEN_HEADER]: 't',
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      ...(body === undefined
        ? {}
        : { body: typeof body === 'string' ? body : JSON.stringify(body) }),
    });
    const text = await res.text();
    const sse = (res.headers.get('content-type') ?? '').startsWith('text/event-stream');
    return {
      status: res.status,
      text,
      json: text && !sse ? (JSON.parse(text) as unknown) : null,
    };
  };
  /** Raw response for streaming endpoints. */
  const open = (method: string, path: string, body?: unknown) =>
    app.request(`http://127.0.0.1:4311/api/v1${path}`, {
      method,
      headers: {
        host: '127.0.0.1:4311',
        [TOKEN_HEADER]: 't',
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  return {
    ...ctx,
    content,
    pool,
    app,
    clock,
    call,
    open,
    practice,
    mockExam,
    ai: { provider, service: aiService, tutor, memory, evaluator, runner },
  };
}

/** Row count of a user.db table. */
export function count(
  ctx: { userDb: { sqlite: { prepare(sql: string): { get(): unknown } } } },
  table: string,
) {
  return (ctx.userDb.sqlite.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n;
}
