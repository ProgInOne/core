import { attemptResponseSchema, tryAttemptResponseSchema } from '@proginone/shared';
import { describe, expect, it, vi } from 'vitest';
import { ECHO, echoAnswer, echoRun, type FixtureExercise } from '../../test/content-fixture.ts';
import {
  clientRunSource,
  resolvingLanguage,
  serverLanguage,
  serverRunSource,
  type EchoPlan,
  type EchoRun,
  type EchoSpec,
} from '../../test/language.ts';
import { count, MINUTE, practiceApp } from '../../test/practice-app.ts';
import { errorCode, lessonSet, type Ctx } from '../../test/practice-flow.ts';

// How code exercises get their run (2b `RunSource`): a `client` language grades the browser's
// run result (validated as untrusted input) and stores it trimmed by the language; a `server`
// language runs the type's grading plan itself and stores nothing.

const TRY: FixtureExercise = { ...ECHO, id: `${ECHO.id}-try`, usage: 'try' };
const RIGHT = 'ECHO-MARK!';

async function echoItem(ctx: Ctx) {
  const item = (await lessonSet(ctx)).items.find((i) => i.exerciseId === ECHO.id);
  if (!item) throw new Error('the lesson set misses the echo exercise');
  return item;
}

function submitEcho(
  ctx: Ctx,
  item: { id: string; exerciseId: string },
  extra: object = {},
  stdout = RIGHT,
) {
  ctx.clock.now += MINUTE;
  return ctx.call('POST', '/attempts', {
    practiceSetItemId: item.id,
    exerciseId: item.exerciseId,
    answer: echoAnswer(stdout),
    confidence: 'sure',
    startedAt: ctx.clock.now - 40_000,
    activeMs: 30_000,
    ...extra,
  });
}

const stored = (ctx: Ctx) =>
  ctx.userDb.sqlite
    .prepare(
      'SELECT s.run_result_json AS run, a.grading_json AS grading, a.engine_applied AS applied FROM submissions s JOIN attempts a ON a.id = s.attempt_id',
    )
    .all() as { run: string | null; grading: string; applied: number }[];

function runner(stdout = RIGHT) {
  const runPlan = vi.fn((_plan: EchoPlan): Promise<EchoRun> =>
    Promise.resolve({ status: 'ok', stdout }),
  );
  return { runPlan };
}

describe('client run source', () => {
  it('grades the browser run and stores it with its status', async () => {
    const ctx = await practiceApp({ extraExercises: [ECHO] });
    const item = await echoItem(ctx);
    const res = await submitEcho(ctx, item, { runResult: echoRun(RIGHT) });
    expect(res.status).toBe(201);
    expect(attemptResponseSchema.parse(res.json).attempt).toMatchObject({ outcome: 'correct' });
    const [row] = stored(ctx);
    expect(JSON.parse(row?.run ?? 'null')).toEqual({
      v: 1,
      truncated: false,
      result: { status: 'ok', stdout: RIGHT },
    });
    expect(JSON.parse(row?.grading ?? '{}')).toMatchObject({ runStatus: 'ok' });
  });

  it('rejects a malformed or missing run and records nothing', async () => {
    const ctx = await practiceApp({ extraExercises: [ECHO] });
    const item = await echoItem(ctx);
    const bad = await submitEcho(ctx, item, { runResult: { status: 'ok' } });
    expect(bad.status).toBe(400);
    expect(errorCode(bad.json)).toBe('VALIDATION_RUN_RESULT_INVALID');
    const missing = await submitEcho(ctx, item);
    expect(missing.status).toBe(400);
    expect(errorCode(missing.json)).toBe('EXERCISE_RUN_REQUIRED');
    expect(count(ctx, 'attempts')).toBe(0);
  });

  it('records a sandbox failure without feeding the engine', async () => {
    const ctx = await practiceApp({ extraExercises: [ECHO] });
    const item = await echoItem(ctx);
    const res = await submitEcho(ctx, item, { runResult: echoRun('', 'crashed') });
    expect(res.status).toBe(201);
    expect(attemptResponseSchema.parse(res.json).attempt.outcome).toBe('error');
    expect(stored(ctx)[0]?.applied).toBe(0);
  });

  it('checks a try task against the browser run without recording it', async () => {
    const ctx = await practiceApp({ extraExercises: [TRY] });
    const res = await ctx.call('POST', `/exercises/${TRY.id}/try-attempts`, {
      answer: echoAnswer(RIGHT),
      runResult: echoRun(RIGHT),
    });
    expect(res.status).toBe(200);
    expect(tryAttemptResponseSchema.parse(res.json).attempt.correct).toBe(true);
    expect(count(ctx, 'attempts')).toBe(0);
  });
});

describe('server run source', () => {
  it('answers 409 without a runner and writes nothing', async () => {
    const ctx = await practiceApp({ extraExercises: [ECHO], language: serverLanguage() });
    const item = await echoItem(ctx);
    const res = await submitEcho(ctx, item);
    expect(res.status).toBe(409);
    expect(res.json).toMatchObject({
      error: { code: 'EXERCISE_NOT_RUNNABLE', details: { reason: 'runner-unavailable' } },
    });
    expect(count(ctx, 'attempts')).toBe(0);
  });

  it('runs the grading plan, grades by it and stores no run', async () => {
    const r = runner();
    const ctx = await practiceApp({ extraExercises: [ECHO], language: serverLanguage(r) });
    const item = await echoItem(ctx);
    const res = await submitEcho(ctx, item);
    expect(res.status).toBe(201);
    expect(attemptResponseSchema.parse(res.json).attempt).toMatchObject({ outcome: 'correct' });
    expect(r.runPlan).toHaveBeenCalledWith({ files: echoAnswer(RIGHT).files, purpose: 'grading' });
    const [row] = stored(ctx);
    expect(row?.run).toBeNull();
    expect(JSON.parse(row?.grading ?? '{}')).toMatchObject({ runStatus: null });

    // Choice items never run.
    const mcq = (await lessonSet(ctx)).items.find((i) => i.exerciseId !== ECHO.id);
    if (!mcq) throw new Error('no choice item');
    r.runPlan.mockClear();
    await submitEcho(ctx, mcq, { answer: { optionId: 'b' } });
    expect(r.runPlan).not.toHaveBeenCalled();
  });

  it('never takes a run result from the client', async () => {
    const r = runner('forged');
    const ctx = await practiceApp({ extraExercises: [ECHO], language: serverLanguage(r) });
    const item = await echoItem(ctx);
    const res = await submitEcho(ctx, item, { runResult: echoRun(RIGHT) });
    expect(res.status).toBe(400);
    expect(errorCode(res.json)).toBe('VALIDATION_RUN_RESULT_INVALID');
    expect(r.runPlan).not.toHaveBeenCalled();
    expect(count(ctx, 'attempts')).toBe(0);
  });

  it('checks a closed set before starting the server runner', async () => {
    const r = runner();
    const ctx = await practiceApp({ extraExercises: [ECHO], language: serverLanguage(r) });
    const set = await lessonSet(ctx);
    for (const item of set.items) {
      const skipped = await ctx.call('POST', `/practice-sets/${set.id}/items/${item.id}/skip`);
      expect(skipped.status).toBe(200);
    }
    const echo = set.items.find((item) => item.exerciseId === ECHO.id);
    if (!echo) throw new Error('the lesson set misses the echo exercise');
    const res = await submitEcho(ctx, echo);
    expect(res.status).toBe(409);
    expect(errorCode(res.json)).toBe('PRACTICE_SET_CLOSED');
    expect(r.runPlan).not.toHaveBeenCalled();
  });

  it('runs a try task on the server too', async () => {
    const r = runner('wrong');
    const ctx = await practiceApp({ extraExercises: [TRY], language: serverLanguage(r) });
    const res = await ctx.call('POST', `/exercises/${TRY.id}/try-attempts`, {
      answer: echoAnswer(RIGHT),
    });
    expect(res.status).toBe(200);
    expect(tryAttemptResponseSchema.parse(res.json).attempt.correct).toBe(false);
    expect(r.runPlan).toHaveBeenCalledOnce();
  });
});

// One app, two kinds of code exercise: React runs in the browser, a Next.js app on the server.
// The resolver gets the type and the validated full spec, so its choice matches grading.
const SERVER_RIGHT = 'SERVER-MARK!';
const SERVER_ECHO: FixtureExercise = {
  ...ECHO,
  id: `${ECHO.id}-server`,
  spec: {
    ...(ECHO.spec as EchoSpec),
    solution: { files: [{ path: 'main.txt', content: SERVER_RIGHT }] },
    expected: SERVER_RIGHT,
  },
};

function mixedLanguage(r: ReturnType<typeof runner>) {
  return resolvingLanguage((_typeId, rawSpec) =>
    (rawSpec as EchoSpec).expected === SERVER_RIGHT ? serverRunSource(r) : clientRunSource(),
  );
}

async function echoItemOf(ctx: Ctx, exerciseId: string) {
  const item = (await lessonSet(ctx)).items.find((i) => i.exerciseId === exerciseId);
  if (!item) throw new Error(`the lesson set misses ${exerciseId}`);
  return item;
}

describe('run source resolver', () => {
  it('uses the client source for one type and the server source for another', async () => {
    const clientRunner = runner();
    const clientCtx = await practiceApp({
      extraExercises: [ECHO],
      language: mixedLanguage(clientRunner),
    });
    const clientItem = await echoItemOf(clientCtx, ECHO.id);
    const clientRes = await submitEcho(clientCtx, clientItem, { runResult: echoRun(RIGHT) });
    expect(clientRes.status).toBe(201);
    expect(JSON.parse(stored(clientCtx)[0]?.run ?? 'null')).not.toBeNull();
    expect(clientRunner.runPlan).not.toHaveBeenCalled();

    const serverRunner = runner(SERVER_RIGHT);
    const serverCtx = await practiceApp({
      extraExercises: [SERVER_ECHO],
      language: mixedLanguage(serverRunner),
    });
    const serverItem = await echoItemOf(serverCtx, SERVER_ECHO.id);
    const serverRes = await submitEcho(serverCtx, serverItem, {}, SERVER_RIGHT);
    expect(serverRes.status).toBe(201);
    expect(attemptResponseSchema.parse(serverRes.json).attempt.outcome).toBe('correct');
    expect(serverRunner.runPlan).toHaveBeenCalledOnce();
    expect(stored(serverCtx)[0]?.run).toBeNull();
  });

  it('rejects a client run result for a type that runs on the server', async () => {
    const r = runner(SERVER_RIGHT);
    const ctx = await practiceApp({ extraExercises: [SERVER_ECHO], language: mixedLanguage(r) });
    const item = await echoItemOf(ctx, SERVER_ECHO.id);
    const res = await submitEcho(ctx, item, { runResult: echoRun(SERVER_RIGHT) }, SERVER_RIGHT);
    expect(res.status).toBe(400);
    expect(errorCode(res.json)).toBe('VALIDATION_RUN_RESULT_INVALID');
    expect(r.runPlan).not.toHaveBeenCalled();
    expect(count(ctx, 'attempts')).toBe(0);
  });

  it('opens the run-plan route for client types only', async () => {
    const r = runner();
    const clientCtx = await practiceApp({ extraExercises: [ECHO], language: mixedLanguage(r) });
    const plan = await clientCtx.call(
      'POST',
      `/exercises/${encodeURIComponent(ECHO.id)}/run-plan`,
      { answer: echoAnswer(RIGHT), purpose: 'grading' },
    );
    expect(plan.status).toBe(200);

    const serverCtx = await practiceApp({
      extraExercises: [SERVER_ECHO],
      language: mixedLanguage(r),
    });
    const rejected = await serverCtx.call(
      'POST',
      `/exercises/${encodeURIComponent(SERVER_ECHO.id)}/run-plan`,
      { answer: echoAnswer(SERVER_RIGHT), purpose: 'grading' },
    );
    expect(rejected.status).toBe(409);
    expect(errorCode(rejected.json)).toBe('EXERCISE_NOT_RUNNABLE');
  });
});
