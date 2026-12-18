import {
  COMMON_EXERCISE_TYPES,
  buildResult,
  createExerciseRegistry,
  registerExerciseType,
  type ExerciseTypeDef,
} from '@proginone/exercise-core';
import type { AITaskDefinition, TaskResult } from '@proginone/ai';
import { describe, expect, it } from 'vitest';
import type { LanguageKit } from '../language.ts';
import type {
  MockExam,
  MockExamAvailability,
  MockExamList,
  MockExamVerificationTask,
} from '@proginone/shared';
import { z } from 'zod';
import { clientLanguage } from '../test/language.ts';
import { T0, practiceApp } from '../test/practice-app.ts';
import { count } from '../test/practice-app.ts';
import type { MockExamRunner } from './service.ts';

// AI-generated mock exams (D-104): the start gate (MockProvider usage windows and rate_limited),
// generation batches with a fake task runner, taking the exam without touching learning records,
// the deadline auto-close and the execution verification handshake.

const COURSE = 'demo-basics';

function record(): TaskResult<unknown>['record'] {
  return {
    taskName: 'exercise.generate',
    taskVersion: 1,
    baseVersion: 1,
    provider: 'mock',
    model: 'mock-tutor',
    effort: 'high',
    providerThreadId: null,
    providerTurnId: null,
    status: 'ok',
    errorCode: null,
    errorMessage: null,
    retries: 0,
    latencyFirstTokenMs: null,
    latencyTotalMs: 1,
    inputTokens: null,
    cachedInputTokens: null,
    outputTokens: null,
    reasoningTokens: null,
    contextTokensEstimated: 0,
    contextManifest: [],
    toolAttempts: 0,
    validationIssues: [],
    createdAt: 0,
  };
}

const usage = (pct: number, resetsAt = '2026-12-18T03:00:00Z') => ({
  windows: [{ id: 'primary' as const, usedPercent: pct, windowDurationMins: 300, resetsAt }],
  highestUsedPercent: pct,
  updatedAt: T0,
});

function rubricFor(difficulty: number) {
  switch (difficulty) {
    case 1:
      return { concepts: 1, reasoning: 0, implementation: 0, trap: 0 };
    case 2:
      return { concepts: 1, reasoning: 1, implementation: 1, trap: 0 };
    case 3:
      return { concepts: 1, reasoning: 2, implementation: 1, trap: 1 };
    default:
      return { concepts: 2, reasoning: 2, implementation: 2, trap: 2 };
  }
}

function specFor(type: string) {
  switch (type) {
    case 'mcq_single':
      return {
        options: [
          { id: 'a', text: '정답' },
          { id: 'b', text: '오답 1' },
          { id: 'c', text: '오답 2' },
        ],
        correct: 'a',
      };
    case 'mcq_multi':
      return {
        options: [
          { id: 'a', text: '정답 1' },
          { id: 'b', text: '정답 2' },
          { id: 'c', text: '오답' },
        ],
        correct: ['a', 'b'],
      };
    case 'true_false':
      return { statement: '참인 문장입니다.', answer: true };
    case 'predict_output':
      return { code: 'print(42)' };
    default:
      throw new Error(`no spec for ${type}`);
  }
}

interface GenInput {
  conceptIds: string[];
  exerciseType: string;
  difficulty: number;
  count: number;
}

/** A scripted runner: valid candidates for exercise.generate, accept for exercise.critique. */
function fakeRunner(): MockExamRunner {
  let seq = 0;
  return {
    run: ((task: AITaskDefinition<unknown, unknown>, input: unknown) => {
      if (task.name === 'exercise.generate') {
        const i = input as GenInput;
        const exercises = Array.from({ length: i.count }, () => {
          seq++;
          return {
            type: i.exerciseType,
            difficulty: i.difficulty,
            prompt: `${i.exerciseType} 문제 ${String(seq)}`,
            code: i.exerciseType === 'predict_output' ? 'print(42)' : null,
            conceptIds: [{ id: i.conceptIds[0], weight: 'primary' }],
            spec: specFor(i.exerciseType),
            hints: ['힌트 1', '힌트 2', '힌트 3'],
            explanation: '해설입니다.',
            targetsMisconceptionIds: [],
            authoringNotes: '',
            rubric: rubricFor(i.difficulty),
          };
        });
        return Promise.resolve({
          status: 'ok',
          output: { exercises },
          text: '',
          record: record(),
          providerThread: null,
        } as TaskResult<unknown>);
      }
      if (task.name === 'exercise.critique') {
        return Promise.resolve({
          status: 'ok',
          output: { verdict: 'accept', issues: [], suggestedDifficulty: null },
          text: '',
          record: record(),
          providerThread: null,
        } as TaskResult<unknown>);
      }
      return Promise.reject(new Error(`unexpected task ${task.name}`));
    }) as MockExamRunner['run'],
  };
}

const wait = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitFor<T>(fn: () => Promise<T>, done: (v: T) => boolean, tries = 200): Promise<T> {
  let last = await fn();
  for (let i = 0; i < tries && !done(last); i++) {
    await wait();
    last = await fn();
  }
  return last;
}

async function readyApp(language?: LanguageKit) {
  const ctx = await practiceApp({
    ...(language ? { language } : {}),
    mockExam: { runner: fakeRunner(), verificationTimeoutMs: 50 },
  });
  ctx.ai.provider.setStatus({ state: 'ready', planType: 'mock' });
  ctx.ai.provider.setUsage(usage(40));
  const create = async (count = 10) =>
    ctx.call('POST', '/mock-exams', { courseId: COURSE, count, timeLimitSeconds: 1200 });
  return { ...ctx, create };
}

describe('mock exam availability (MockProvider usage and status)', () => {
  it('opens only when the AI is ready and the highest usage window is at most 50%', async () => {
    const { call, ai } = await readyApp();
    const ok = (await call('GET', '/mock-exams/availability')).json as MockExamAvailability;
    expect(ok).toMatchObject({
      available: true,
      reason: null,
      maxStartUsedPercent: 50,
      highestUsedPercent: 40,
    });

    ai.provider.setUsage(usage(61, '2026-12-18T04:00:00Z'));
    const high = (await call('GET', '/mock-exams/availability')).json as MockExamAvailability;
    expect(high).toMatchObject({
      available: false,
      reason: 'usage_too_high',
      highestUsedPercent: 61,
      resetsAt: '2026-12-18T04:00:00Z',
    });

    ai.provider.setStatus({ state: 'rate_limited', resetsAt: '2026-12-18T05:00:00Z' });
    const limited = (await call('GET', '/mock-exams/availability')).json as MockExamAvailability;
    expect(limited).toMatchObject({
      available: false,
      reason: 'rate_limited',
      resetsAt: '2026-12-18T05:00:00Z',
    });

    ai.provider.setStatus({ state: 'logged_out' });
    const off = (await call('GET', '/mock-exams/availability')).json as MockExamAvailability;
    expect(off).toMatchObject({ available: false, reason: 'ai_not_connected' });
  });

  it('refuses creation with MOCK_EXAM_NOT_AVAILABLE while the gate is closed', async () => {
    const { call, ai } = await readyApp();
    ai.provider.setUsage(usage(70));
    const res = await call('POST', '/mock-exams', {
      courseId: COURSE,
      count: 10,
      timeLimitSeconds: 1200,
    });
    expect(res.status).toBe(409);
    expect(
      (res.json as { error: { code: string; details: { reason: string } } }).error,
    ).toMatchObject({
      code: 'MOCK_EXAM_NOT_AVAILABLE',
      details: { reason: 'usage_too_high' },
    });
  });
});

describe('mock exam generation and taking it', () => {
  it('generates 10 verified questions, runs the exam, and keeps learning records untouched', async () => {
    const { call, userDb } = await readyApp();
    const created = await call('POST', '/mock-exams', {
      courseId: COURSE,
      count: 10,
      timeLimitSeconds: 1200,
    });
    expect(created.status).toBe(201);
    const start = created.json as MockExam;
    expect(start.status).toBe('generating');

    const ready = await waitFor(
      async () => (await call('GET', `/mock-exams/${start.id}`)).json as MockExam,
      (e) => e.status === 'ready' || e.status === 'failed',
    );
    expect(ready.status).toBe('ready');
    expect(ready.job).toMatchObject({ status: 'completed', producedCount: 10, acceptedCount: 10 });
    expect(ready.items).toHaveLength(10);
    expect(new Set(ready.items.map((i) => i.exercise.prompt)).size).toBe(10);

    // Another exam cannot start while this one is generating/ready/in progress.
    const busy = (await call('GET', '/mock-exams/availability')).json as MockExamAvailability;
    expect(busy).toMatchObject({
      available: false,
      reason: 'exam_in_progress',
      activeMockExamId: start.id,
    });

    // Start the exam.
    const started = (await call('POST', `/mock-exams/${start.id}/start`)).json as MockExam;
    expect(started.status).toBe('in_progress');
    expect(started.startedAt).toBe(T0);
    expect(started.deadlineAt).toBe(T0 + 1200_000);

    const single = ready.items.find((i) => i.exercise.type === 'mcq_single');
    if (!single) throw new Error('no mcq_single item');
    // Wrong, then right, then wrong again: the last attempt counts.
    const wrong = { optionId: 'b' };
    const right = { optionId: 'a' };
    const attempt = (itemId: string, answer: unknown) =>
      call('POST', `/mock-exams/${start.id}/items/${itemId}/attempts`, {
        answer,
        startedAt: T0,
        activeMs: 1000,
      });
    const a1 = await attempt(single.id, wrong);
    expect(a1.status).toBe(201);
    expect(a1.json).toMatchObject({ itemId: single.id, status: 'answered' });
    expect(JSON.stringify(a1.json)).not.toContain('correct');
    await attempt(single.id, right);
    await attempt(single.id, wrong);

    // One more question answered correctly.
    const other = ready.items.find((i) => i.id !== single.id);
    if (!other) throw new Error('no other item');
    const otherAnswer =
      other.exercise.type === 'mcq_single'
        ? right
        : other.exercise.type === 'mcq_multi'
          ? { optionIds: ['a', 'b'] }
          : { value: true };
    await attempt(other.id, otherAnswer);

    const done = (await call('POST', `/mock-exams/${start.id}/submit`)).json as MockExam;
    expect(done.status).toBe('completed');
    expect(done.result).not.toBeNull();
    const result = done.result;
    expect(result?.total).toBe(10);
    expect(result?.correctCount).toBe(1);
    expect(result?.timedOut).toBe(false);
    const singleResult = result?.items.find((i) => i.itemId === single.id);
    expect(singleResult).toMatchObject({ correct: false, status: 'answered' });
    expect(singleResult?.answer).toMatchObject({ kind: 'choice', choiceId: 'b' });
    expect(singleResult?.solution).toMatchObject({ kind: 'choice', choiceId: 'a' });
    expect(result?.items.filter((i) => i.status === 'unanswered')).toHaveLength(8);
    expect(result?.items[0]?.explanation).toBe('해설입니다.');

    // No learning record changed: attempts are stored with engine_applied = 0 and nothing else
    // (mastery, daily activity) is written.
    const sql = userDb.sqlite;
    const rows = sql.prepare('SELECT engine_applied, exercise_origin FROM attempts').all() as {
      engine_applied: number;
      exercise_origin: string;
    }[];
    expect(rows).toHaveLength(4);
    expect(rows.every((r) => r.engine_applied === 0 && r.exercise_origin === 'generated')).toBe(
      true,
    );
    expect(count({ userDb }, 'concept_mastery')).toBe(0);
    expect(count({ userDb }, 'daily_activity')).toBe(0);

    // Wrong mock exam answers show in the mistake notes as "모의고사".
    const mistakes = (await call('GET', '/mistakes')).json as {
      items: { exerciseId: string; lastWrongContext: string }[];
    };
    expect(
      mistakes.items.some(
        (m) => m.exerciseId === single.exercise.id && m.lastWrongContext === 'mock_exam',
      ),
    ).toBe(true);
  });

  it('auto-closes on the next request after the deadline (unanswered count wrong)', async () => {
    const { call, clock, create } = await readyApp();
    const exam = (await create()).json as MockExam;
    const ready = await waitFor(
      async () => (await call('GET', `/mock-exams/${exam.id}`)).json as MockExam,
      (e) => e.status === 'ready',
    );
    await call('POST', `/mock-exams/${exam.id}/start`);
    clock.now = T0 + 1200_000 + 1;
    const closed = (await call('GET', `/mock-exams/${exam.id}`)).json as MockExam;
    expect(closed.status).toBe('completed');
    expect(closed.result?.timedOut).toBe(true);
    expect(closed.result?.correctCount).toBe(0);
    expect(closed.result?.items.every((i) => i.status === 'unanswered')).toBe(true);
    const late = await call('POST', `/mock-exams/${exam.id}/items/${ready.items[0]?.id}/attempts`, {
      answer: { optionId: 'a' },
      startedAt: T0,
      activeMs: 1,
    });
    expect(late.status).toBe(409);
    expect((late.json as { error: { code: string } }).error.code).toBe('MOCK_EXAM_CLOSED');
  });

  it('lists the learner’s exams', async () => {
    const { call, create } = await readyApp();
    const exam = (await create()).json as MockExam;
    await waitFor(
      async () => (await call('GET', `/mock-exams/${exam.id}`)).json as MockExam,
      (e) => e.status === 'ready',
    );
    const list = (await call('GET', '/mock-exams')).json as MockExamList;
    expect(list.exams.map((e) => e.id)).toEqual([exam.id]);
    expect(list.exams[0]).toMatchObject({ status: 'ready', courseId: COURSE, count: 10 });
  });
});

// ── Execution verification handshake ────────────────────────────────────────

const predictSpecSchema = z.object({ code: z.string().min(1), expected: z.string().optional() });
const predictPublicSchema = z.object({ code: z.string() });
const predictAnswerSchema = z.object({});

const predictType: ExerciseTypeDef<
  z.infer<typeof predictSpecSchema>,
  z.infer<typeof predictPublicSchema>,
  z.infer<typeof predictAnswerSchema>,
  string,
  { purpose: string }
> = {
  id: 'predict_output',
  version: 1,
  category: 'recall',
  specSchema: predictSpecSchema,
  publicSpecSchema: predictPublicSchema,
  answerSchema: predictAnswerSchema,
  requiresRun: () => true,
  redact: (spec) => ({ code: spec.code }),
  buildRunPlan: (_spec, _answer, options) => ({ purpose: options.purpose }),
  grade: ({ run }) =>
    buildResult({
      typeId: 'predict_output',
      version: 1,
      correct: run === 'ok',
      score: run === 'ok' ? 1 : 0,
      run: run === 'ok' ? 'ok' : 'learner_failure',
      feedback: [],
    }),
  verify: () => [],
  leakFingerprints: () => [],
};

function predictLanguage(overrides: Partial<LanguageKit> = {}): LanguageKit {
  const registry = createExerciseRegistry<string, unknown>({
    types: [...COMMON_EXERCISE_TYPES, registerExerciseType(predictType)],
    parseRun: (raw) =>
      typeof raw === 'string'
        ? { success: true, data: raw }
        : { success: false, error: 'not a run' },
  });
  return { ...clientLanguage(), registry, ...overrides };
}

describe('execution verification hook', () => {
  it('lets the language turn the handshake off for a run-graded type', async () => {
    const { call } = await readyApp(
      predictLanguage({ generatedVerificationNeedsRun: () => false }),
    );
    const created = (
      await call('POST', '/mock-exams', {
        courseId: COURSE,
        count: 10,
        timeLimitSeconds: 1200,
      })
    ).json as MockExam;
    let exam = created;
    let sawVerifying = false;
    for (let i = 0; i < 200; i++) {
      exam = (await call('GET', `/mock-exams/${created.id}`)).json as MockExam;
      if (exam.job?.status === 'verifying') sawVerifying = true;
      if (exam.status === 'ready' || exam.status === 'failed') break;
      await wait();
    }
    expect(exam.status).toBe('ready');
    expect(sawVerifying).toBe(false);
    expect(exam.job?.verificationTasks).toBeNull();
    expect(exam.items).toHaveLength(10);
  });

  it('sends a type the hook names through the handshake though grading needs no run', async () => {
    const language: LanguageKit = {
      ...clientLanguage(),
      generatedVerificationNeedsRun: (typeId) => typeId === 'true_false',
    };
    const { call } = await readyApp(language);
    const created = (
      await call('POST', '/mock-exams', {
        courseId: COURSE,
        count: 10,
        timeLimitSeconds: 1200,
      })
    ).json as MockExam;
    let exam = created;
    const taskTypes: string[] = [];
    for (let i = 0; i < 400; i++) {
      exam = (await call('GET', `/mock-exams/${created.id}`)).json as MockExam;
      if (exam.status === 'ready' || exam.status === 'failed') break;
      const tasks = exam.job?.verificationTasks;
      if (exam.job?.status === 'verifying' && tasks && tasks.length > 0) {
        taskTypes.push(...tasks.map((t) => t.type));
        const posted = await call('POST', `/mock-exams/${created.id}/verifications`, {
          results: tasks.map((t) => ({ candidateId: t.candidateId, status: 'pass' as const })),
        });
        expect(posted.status).toBe(200);
      }
      await wait();
    }
    expect(exam.status).toBe('ready');
    expect(taskTypes).toEqual(['true_false', 'true_false']);
    expect(exam.items).toHaveLength(10);
  });
});

describe('execution verification handshake', () => {
  it('hands verificationTasks to the client and promotes the candidates it passes', async () => {
    const { call } = await readyApp(predictLanguage());
    const created = (
      await call('POST', '/mock-exams', {
        courseId: COURSE,
        count: 10,
        timeLimitSeconds: 1200,
      })
    ).json as MockExam;
    let exam = created;
    let handshakes = 0;
    const taskCounts: number[] = [];
    for (let i = 0; i < 400; i++) {
      exam = (await call('GET', `/mock-exams/${created.id}`)).json as MockExam;
      if (exam.status === 'ready' || exam.status === 'failed') break;
      const tasks: MockExamVerificationTask[] | null | undefined = exam.job?.verificationTasks;
      if (exam.job?.status === 'verifying' && tasks && tasks.length > 0) {
        handshakes++;
        taskCounts.push(tasks.length);
        const posted = await call('POST', `/mock-exams/${created.id}/verifications`, {
          results: tasks.map((t) => ({
            candidateId: t.candidateId,
            status: 'pass' as const,
            expected: '42',
          })),
        });
        expect(posted.status).toBe(200);
      }
      await wait();
    }
    expect(exam.status).toBe('ready');
    expect(exam.items).toHaveLength(10);
    // The plan cycles the runtime types that need no run first; the predict_output batch (2 items)
    // is the one that goes through the verification handshake.
    expect(handshakes).toBe(1);
    expect(taskCounts).toEqual([2]);
    const predictItems = exam.items.filter((i) => i.exercise.type === 'predict_output');
    expect(predictItems).toHaveLength(2);
    expect(predictItems.every((i) => i.exercise.requiresRun)).toBe(true);
    const started = (await call('POST', `/mock-exams/${created.id}/start`)).json as MockExam;
    expect(started.status).toBe('in_progress');
  });

  it('fails the job when the client does not answer in time', async () => {
    const ctx = await practiceApp({
      language: predictLanguage(),
      mockExam: { runner: fakeRunner(), verificationTimeoutMs: 20 },
    });
    ctx.ai.provider.setStatus({ state: 'ready', planType: 'mock' });
    ctx.ai.provider.setUsage(usage(40));
    const created = (
      await ctx.call('POST', '/mock-exams', {
        courseId: COURSE,
        count: 10,
        timeLimitSeconds: 1200,
      })
    ).json as MockExam;
    let exam = created;
    for (let i = 0; i < 200; i++) {
      exam = (await ctx.call('GET', `/mock-exams/${created.id}`)).json as MockExam;
      if (exam.status === 'failed' || exam.status === 'ready') break;
      await wait(2);
    }
    expect(exam.status).toBe('failed');
    expect(exam.errorCode).toBe('VERIFICATION_TIMEOUT');
    expect(exam.job?.status).toBe('failed');
  });
});
