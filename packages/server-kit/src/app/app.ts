import { Hono } from 'hono';
import { requestId } from 'hono/request-id';
import type { Config } from '../config/schema.ts';
import { devOrigins, type AppIdentity } from '../identity.ts';
import type { Logger } from '../logger.ts';
import type { BackupLocationService } from '../backup/location.ts';
import type { BackupService } from '../backup/service.ts';
import type { DataResetService } from '../backup/reset-service.ts';
import type { ContentAccess } from '../content/content-access.ts';
import type { AiService } from '../ai/ai-service.ts';
import type { PracticeServices } from '../practice/index.ts';
import type { MockExamService } from '../mock-exam/service.ts';
import type { SettingsService } from '../settings/service.ts';
import type { EvaluatorService } from '../tutor/evaluator-service.ts';
import type { MemoryService } from '../tutor/memory-service.ts';
import type { TutorService } from '../tutor/tutor-service.ts';
import type { AppEnv } from '../http/errors.ts';
import { AppError, errorResponse, handleError } from '../http/errors.ts';
import { aiRoutes } from '../http/routes/ai.ts';
import { backupRoutes, dataRoutes } from '../http/routes/backups.ts';
import { clientErrorRoutes } from '../http/routes/client-errors.ts';
import { curriculumRoutes } from './routes/curriculum.ts';
import { draftRoutes } from './routes/drafts.ts';
import { exerciseRoutes } from './routes/exercises.ts';
import { learningRoutes } from './routes/learning.ts';
import { attemptRoutes, practiceSetRoutes } from './routes/practice.ts';
import { settingsRoutes } from '../http/routes/settings.ts';
import { aiHintRoutes, attemptAiRoutes, tutorRoutes } from './routes/tutor.ts';
import { mockExamRoutes } from './routes/mock-exams.ts';
import { maintenance, MaintenanceState, security, type ExtraHost } from '../http/security.ts';
import { webRoutes } from '../http/web.ts';
import { hasClientRuns } from '../language.ts';

/**
 * A language app's own routes and hosts (third extraction 2b): JavaScript adds its projects and
 * the runner shell, Go its `/go` toolchain routes.
 */
export interface AppExtensions {
  /** Routes under `/api/v1`, added after the common ones. */
  apiRoutes?: (api: Hono<AppEnv>) => void;
  /** Routes outside the API (e.g. JavaScript's `/sandbox`), added before the web app. */
  rootRoutes?: (app: Hono<AppEnv>) => void;
  /** Hosts the security middleware also accepts (see `security({ extraHosts })`). */
  extraHosts?: readonly ExtraHost[];
}

export interface AppDeps {
  /** The app's name, ports and data folder; its web dev server origins are allowed in development. */
  identity: AppIdentity;
  config: Pick<Config, 'port' | 'mode'>;
  log: Logger;
  token: string;
  backups: BackupService;
  /** Backup folder change (설정 > 데이터). Omitted in tests that do not exercise it. */
  backupLocation?: BackupLocationService;
  /** Learning data reset (설정 > 데이터). Omitted in tests that do not exercise it. */
  dataReset?: DataResetService;
  settings: SettingsService;
  content: ContentAccess;
  practice: PracticeServices;
  /** AI status/login and the tutor. Omitted in tests that do not exercise AI. */
  ai?: {
    ai: AiService;
    tutor: TutorService;
    memory?: MemoryService;
    evaluator?: EvaluatorService;
    keepAliveMs?: number;
  };
  /** AI-generated mock exams (D-104). Omitted in tests that do not exercise them. */
  mockExam?: MockExamService;
  /** Built web app to serve (production). Omitted in development, where Vite serves it. */
  webDistDir?: string;
  maintenance?: MaintenanceState;
  version?: string;
  extensions?: AppExtensions;
}

export type { AppEnv } from '../http/errors.ts';

/**
 * The language app's HTTP app: the common API (curriculum, practice, review, tutor, settings,
 * backups, data) plus the app's {@link AppExtensions}.
 */
export function createApp({
  identity,
  config,
  log,
  token,
  backups,
  backupLocation,
  dataReset,
  settings,
  content,
  practice,
  ai,
  mockExam,
  webDistDir,
  maintenance: state = new MaintenanceState(),
  version = '0.0.0',
  extensions = {},
}: AppDeps) {
  const app = new Hono<AppEnv>();

  app.use(requestId());
  app.use(async (c, next) => {
    const start = performance.now();
    await next();
    log.debug(
      {
        requestId: c.var.requestId,
        method: c.req.method,
        path: c.req.path,
        status: c.res.status,
        ms: Math.round(performance.now() - start),
      },
      'request',
    );
  });
  app.use(
    security({
      port: config.port,
      token,
      // The Vite dev server proxies /api in development.
      extraOrigins: config.mode === 'production' ? [] : devOrigins(identity),
      ...(extensions.extraHosts ? { extraHosts: extensions.extraHosts } : {}),
    }),
  );
  app.use(maintenance(state));

  // Built in place (not one typed chain) so the language app's `apiRoutes` can add to it.
  const api = new Hono<AppEnv>();
  api
    .get('/health', (c) => c.json({ status: 'ok' as const, version }))
    .route('/backups', backupRoutes(backups, backupLocation))
    .route('/settings', settingsRoutes(settings))
    .route('/client-errors', clientErrorRoutes(log))
    .route('/', curriculumRoutes(content))
    .route(
      '/exercises',
      exerciseRoutes(practice.exercises, practice.attempts, {
        runPlan: hasClientRuns(content.language.runSource),
      }),
    )
    .route(
      '/practice-sets',
      practiceSetRoutes(practice.sets, practice.attempts, practice.setReview),
    )
    .route('/attempts', attemptRoutes(practice.attempts))
    .route('/', draftRoutes(practice.drafts))
    .route('/', learningRoutes(practice));
  if (dataReset) api.route('/data', dataRoutes(dataReset));
  if (ai) {
    const opts = ai.keepAliveMs ? { keepAliveMs: ai.keepAliveMs } : {};
    api
      .route('/ai', aiRoutes(ai.ai, opts))
      .route(
        '/tutor',
        tutorRoutes(ai.tutor, { ...opts, ...(ai.memory ? { memory: ai.memory } : {}) }),
      )
      .route('/exercises', aiHintRoutes(ai.tutor));
    if (ai.evaluator) api.route('/attempts', attemptAiRoutes(ai.evaluator));
  }
  if (mockExam) api.route('/mock-exams', mockExamRoutes(mockExam));
  extensions.apiRoutes?.(api);
  const routes = app.route('/api/v1', api);
  extensions.rootRoutes?.(app);
  if (webDistDir) app.route('/', webRoutes({ distDir: webDistDir, token, port: config.port }));

  app.notFound((c) =>
    errorResponse(c, new AppError('NOT_FOUND', 404, `찾을 수 없습니다: ${c.req.path}`)),
  );
  app.onError((err, c) => handleError(err, c, log));

  return routes;
}

/** Hono RPC type for the web client. */
export type AppType = ReturnType<typeof createApp>;
