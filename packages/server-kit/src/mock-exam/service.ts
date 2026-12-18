import { createHash } from 'node:crypto';
import {
  BASE_INSTRUCTIONS_VERSION,
  exerciseCritique,
  exerciseGenerate,
  isAIError,
  rubricLevel,
  type AITaskDefinition,
  type ContextSource,
  type ExerciseCritiqueInput,
  type ExerciseGenerateInput,
  type GeneratedExercise,
  type TaskResult,
} from '@proginone/ai';
import type { Orm } from '@proginone/learner-store/connection';
import {
  attemptResults,
  insertAttempt,
  insertSnapshot,
  insertSubmission,
} from '@proginone/learner-store/attempts';
import { countExerciseAttempts } from '@proginone/learner-store/attempts';
import type { UserDb } from '@proginone/learner-store/connection';
import {
  deleteGeneratedExercise,
  findActiveMockExam,
  findGeneratedExerciseBySignature,
  findInProgressMockExam,
  getGenerationJob,
  getMockExam,
  getMockExamItem,
  insertGeneratedExercise,
  insertGenerationJob,
  insertMockExam,
  insertMockExamItems,
  listGeneratedExercisesByIds,
  listGeneratedExercisesByJob,
  listMockExamItems,
  listMockExams,
  newGeneratedExerciseId,
  updateGeneratedExercise,
  updateGenerationJob,
  updateMockExam,
  updateMockExamItem,
  type GeneratedExerciseRow,
  type MockExamRow,
} from '@proginone/learner-store/mock-exams';
import { loadSubmissions } from '@proginone/learner-store/review-history';
import { newId } from '@proginone/learner-store/learners';
import {
  DEFAULT_MOCK_EXAM_MAX_START_USED_PERCENT,
  RUNTIME_GENERATED_EXERCISE_TYPES,
  type MockExam,
  type MockExamAttemptRequest,
  type MockExamAttemptResponse,
  type MockExamAvailability,
  type MockExamCreateRequest,
  type MockExamItemView,
  type MockExamList,
  type MockExamResult,
  type MockExamResultItem,
  type MockExamSummary,
  type MockExamVerificationRequest,
  type MockExamVerificationTask,
  type MockExamVerificationResult,
  type RuntimeGeneratedExerciseType,
} from '@proginone/shared';
import { z } from 'zod';
import type { AiService } from '../ai/ai-service.ts';
import type { ContentAccess } from '../content/content-access.ts';
import { generatedContentExercise, learnerExercise } from '../content/generated.ts';
import { AppError } from '../http/errors.ts';
import type { Logger } from '../logger.ts';
import { learnerContext } from '../practice/engine.ts';
import { candidateOf } from '../practice/engine.ts';
import { kit } from '../practice/kit.ts';
import { answerView, solutionView } from '../practice/solution-view.ts';
import { gradingOf } from '../practice/attempt-service.ts';
import { runSourceFor } from '../language.ts';

/** The task runner the mock exam service calls (TaskRunner or a test double). */
export interface MockExamRunner {
  run<I, O>(
    task: AITaskDefinition<I, O>,
    input: I,
    opts: { source: ContextSource },
  ): Promise<TaskResult<O>>;
}

export interface MockExamDeps {
  userDb: UserDb;
  content: ContentAccess;
  /** AI connection and usage (the start gate and the per-batch usage checks). */
  ai: Pick<AiService, 'snapshot'> & { provider: Pick<AiService['provider'], 'usage'> };
  runner: MockExamRunner;
  log: Logger;
  now: () => number;
  /** `practice.mockExam.maxStartUsedPercent` (default 50). */
  maxStartUsedPercent?: number;
  /** How long the client may take to answer a verification handshake (default 60 s). */
  verificationTimeoutMs?: number;
  /** How long a generated batch may take (default 180 s). */
  verificationClock?: () => number;
}

/** A planned generation batch: 2–3 items of one type, difficulty and concepts. */
export interface PlannedBatch {
  type: RuntimeGeneratedExerciseType;
  difficulty: number;
  conceptIds: string[];
  count: number;
}

interface ExamRequest {
  courseId: string;
  courseTitle: string;
  count: number;
  timeLimitSeconds: number;
  plan: PlannedBatch[];
}

interface JobRequest {
  kind: 'mock_exam';
  mockExamId: string;
  courseId: string;
}

/** The context source for tasks that build their context from the input alone. */
const EMPTY_SOURCE: ContextSource = {
  conceptStates: () => Promise.resolve([]),
  misconceptions: () => Promise.resolve([]),
  exercise: () => Promise.resolve(null),
  attempts: () => Promise.resolve([]),
  attemptDetails: () => Promise.resolve([]),
  misconceptionCatalog: () => Promise.resolve([]),
  lesson: () => Promise.resolve(null),
  threadMessages: () => Promise.resolve([]),
  threadSummary: () => Promise.resolve(null),
  pastSummaries: () => Promise.resolve([]),
};

class JobFailed extends Error {
  readonly code: string;
  constructor(code: string, message?: string) {
    super(message ?? code);
    this.name = 'JobFailed';
    this.code = code;
  }
}

interface VerificationState {
  candidates: Map<string, MockExamVerificationTask>;
  collected: Map<string, MockExamVerificationResult>;
  timer: ReturnType<typeof setTimeout>;
  /** Resolves with the collected results, or null when the job was abandoned/cancelled. */
  finish: (results: MockExamVerificationResult[] | null) => void;
}

const TYPE_SECONDS: Readonly<Record<string, number>> = {
  mcq_single: 40,
  mcq_multi: 45,
  true_false: 30,
  predict_output: 60,
  fill_blank: 45,
  implement_function: 120,
  fix_bug: 120,
  find_bug_line: 60,
};

const norm = (s: string) => s.replace(/\s+/g, ' ').trim();
const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

/** Difficulty mix of a course mock exam (L1–L4; D-104). */
const DIFFICULTIES = [2, 3, 2, 3, 1, 3, 2, 4] as const;

/** Splits `count` (10–20) into batches of 3 and 2 (2–3 items each). */
export function batchesOf(count: number): number[] {
  const out: number[] = [];
  let left = count;
  while (left > 0) {
    if (left === 4 || left === 2) {
      out.push(2);
      left -= 2;
    } else {
      out.push(3);
      left -= 3;
    }
  }
  return out;
}

/**
 * AI-generated mock exams (D-104): availability, generation orchestration (batches, usage gate,
 * execution verification handshake, critique), taking the exam (deadline, last attempt, hidden
 * correctness, locks) and the result. Attempts are stored with `engine_applied = 0` and never
 * touch mastery, FSRS or lesson progress.
 */
export class MockExamService {
  readonly #userDb: UserDb;
  readonly #content: ContentAccess;
  readonly #ai: MockExamDeps['ai'];
  readonly #runner: MockExamRunner;
  readonly #log: Logger;
  readonly #now: () => number;
  readonly #maxStart: number;
  readonly #verifyTimeoutMs: number;
  readonly #pending = new Map<string, VerificationState>();

  constructor(deps: MockExamDeps) {
    this.#userDb = deps.userDb;
    this.#content = deps.content;
    this.#ai = deps.ai;
    this.#runner = deps.runner;
    this.#log = deps.log;
    this.#now = deps.now;
    this.#maxStart = deps.maxStartUsedPercent ?? DEFAULT_MOCK_EXAM_MAX_START_USED_PERCENT;
    this.#verifyTimeoutMs = deps.verificationTimeoutMs ?? 60_000;
  }

  get #orm(): Orm {
    return this.#userDb.orm;
  }

  // ── Availability ──────────────────────────────────────────────────────────

  async #availability(learnerId: string): Promise<MockExamAvailability> {
    const snap = this.#ai.snapshot();
    const state = snap.status.state;
    let usage = snap.usage;
    if (state === 'ready') {
      try {
        usage = (await this.#ai.provider.usage()) ?? usage;
      } catch {
        // Keep the last known usage.
      }
    }
    const highest = usage?.highestUsedPercent ?? null;
    const active = findActiveMockExam(this.#orm, learnerId);
    const base = {
      maxStartUsedPercent: this.#maxStart,
      highestUsedPercent: highest,
      activeMockExamId: active?.id ?? null,
    };
    const status = snap.status;
    if (status.state === 'rate_limited') {
      return { ...base, available: false, reason: 'rate_limited', resetsAt: status.resetsAt };
    }
    if (state !== 'ready') {
      return { ...base, available: false, reason: 'ai_not_connected', resetsAt: null };
    }
    if (highest !== null && highest > this.#maxStart) {
      const top = [...(usage?.windows ?? [])].sort((a, b) => b.usedPercent - a.usedPercent)[0];
      return {
        ...base,
        available: false,
        reason: 'usage_too_high',
        resetsAt: top?.resetsAt ?? null,
      };
    }
    if (active) {
      return { ...base, available: false, reason: 'exam_in_progress', resetsAt: null };
    }
    return { ...base, available: true, reason: null, resetsAt: null };
  }

  // ── Create and generate ───────────────────────────────────────────────────

  /**
   * `POST /mock-exams`: plans concepts, types and difficulties from the course and starts the
   * generation job. Throws `MOCK_EXAM_NOT_AVAILABLE` when the start gate is closed.
   */
  async create(request: MockExamCreateRequest): Promise<MockExam> {
    const { learnerId } = learnerContext(this.#userDb);
    const avail = await this.#availability(learnerId);
    if (!avail.available) {
      throw new AppError('MOCK_EXAM_NOT_AVAILABLE', 409, unavailableMessage(avail), {
        details: {
          reason: avail.reason,
          highestUsedPercent: avail.highestUsedPercent,
          maxStartUsedPercent: avail.maxStartUsedPercent,
          resetsAt: avail.resetsAt,
          activeMockExamId: avail.activeMockExamId,
        },
      });
    }
    const repo = this.#content.repo;
    const course = repo.getCourse(request.courseId);
    if (!course) {
      throw new AppError('NOT_FOUND', 404, '과정을 찾을 수 없습니다.', {
        details: { courseId: request.courseId },
      });
    }
    const concepts = repo.listCourseConcepts(request.courseId);
    if (concepts.length === 0) {
      throw new AppError('MOCK_EXAM_NOT_AVAILABLE', 409, '이 과정에는 출제할 개념이 없습니다.', {
        details: { courseId: request.courseId },
      });
    }
    const registry = this.#content.language.registry;
    const implemented = new Set(registry.implementedExerciseTypes());
    const types = RUNTIME_GENERATED_EXERCISE_TYPES.filter((t) => implemented.has(t));
    if (types.length === 0) {
      throw new AppError('MOCK_EXAM_NOT_AVAILABLE', 409, '생성할 수 있는 문제 유형이 없습니다.');
    }
    const plan: PlannedBatch[] = batchesOf(request.count).map((count, i) => {
      const type = types[i % types.length];
      if (type === undefined) throw new Error('no exercise type');
      const difficulty = DIFFICULTIES[i % DIFFICULTIES.length] ?? 2;
      const conceptIds: string[] = [];
      const take = Math.min(concepts.length, i % 2 === 0 ? 1 : 2);
      for (let k = 0; k < take; k++) {
        const c = concepts[(i + k) % concepts.length];
        if (c && !conceptIds.includes(c.id)) conceptIds.push(c.id);
      }
      return { type, difficulty, conceptIds, count };
    });

    const examId = newId();
    const jobId = newId();
    const now = this.#now();
    const examRequest: ExamRequest = {
      courseId: request.courseId,
      courseTitle: course.title,
      count: request.count,
      timeLimitSeconds: request.timeLimitSeconds,
      plan,
    };
    this.#orm.transaction(() => {
      insertGenerationJob(this.#orm, {
        id: jobId,
        learnerId,
        requestJson: {
          kind: 'mock_exam',
          mockExamId: examId,
          courseId: request.courseId,
        } satisfies JobRequest,
        status: 'queued',
        createdAt: new Date(now),
        finishedAt: null,
      });
      insertMockExam(this.#orm, {
        id: examId,
        learnerId,
        courseId: request.courseId,
        requestJson: examRequest,
        status: 'generating',
        generationJobId: jobId,
        count: request.count,
        timeLimitSeconds: request.timeLimitSeconds,
        startedAt: null,
        deadlineAt: null,
        completedAt: null,
        errorCode: null,
        resultJson: null,
        createdAt: new Date(now),
      });
    });
    void this.#drive(learnerId, examId, jobId).catch((err: unknown) => {
      this.#log.error({ err, examId, jobId }, 'mock exam generation crashed');
    });
    return this.#view(learnerId, examId);
  }

  /** Background job loop: batches → verification handshake → critique → items. */
  async #drive(learnerId: string, examId: string, jobId: string): Promise<void> {
    const orm = this.#orm;
    const exam = getMockExam(orm, learnerId, examId);
    const job = getGenerationJob(orm, learnerId, jobId);
    if (!exam || !job) return;
    const req = exam.requestJson as ExamRequest;
    const plan = req.plan;
    let produced = 0;
    let accepted = 0;
    const acceptedIds: string[] = [];
    const progress = (status: 'generating' | 'verifying') => {
      updateGenerationJob(orm, learnerId, jobId, {
        status,
        producedCount: produced,
        acceptedCount: accepted,
      });
    };
    updateGenerationJob(orm, learnerId, jobId, { status: 'generating' });
    const abandoned = () => getMockExam(orm, learnerId, examId)?.status === 'abandoned';
    try {
      for (const batch of plan) {
        if (abandoned()) return;
        const gate = await this.#usageGate();
        if (gate.stop) throw new JobFailed(gate.stop);
        const skipCritique = gate.skipCritique;
        const first = await this.#runBatch(learnerId, exam, jobId, batch, skipCritique, progress);
        if (abandoned()) return;
        produced += first.produced;
        accepted += first.accepted.length;
        acceptedIds.push(...first.accepted);
        progress('generating');
        // Regeneration: up to 2 more batches for the deficit, not when usage is 80% or more.
        let batchAccepted = first.accepted;
        for (
          let retry = 0;
          retry < 2 && batchAccepted.length < batch.count && !skipCritique;
          retry++
        ) {
          const g = await this.#usageGate();
          if (g.stop) throw new JobFailed(g.stop);
          if (g.skipCritique) break;
          const again = await this.#runBatch(
            learnerId,
            exam,
            jobId,
            { ...batch, count: batch.count - batchAccepted.length },
            g.skipCritique,
            progress,
          );
          if (abandoned()) return;
          produced += again.produced;
          accepted += again.accepted.length;
          acceptedIds.push(...again.accepted);
          batchAccepted = [...batchAccepted, ...again.accepted];
          progress('generating');
        }
      }
      if (acceptedIds.length < req.count)
        throw new JobFailed('AI_BAD_OUTPUT', 'not enough exercises');
      const now = this.#now();
      const items = acceptedIds.map((exerciseId, position) => ({
        id: newId(),
        mockExamId: examId,
        position,
        exerciseId,
        status: 'pending' as const,
        attemptId: null,
      }));
      orm.transaction(() => {
        insertMockExamItems(orm, items);
        updateMockExam(orm, learnerId, examId, { status: 'ready', errorCode: null });
        updateGenerationJob(orm, learnerId, jobId, {
          status: 'completed',
          producedCount: produced,
          acceptedCount: acceptedIds.length,
          finishedAt: new Date(now),
        });
      });
    } catch (err) {
      const code =
        err instanceof JobFailed ? err.code : isAIError(err) ? err.code : 'AI_BAD_OUTPUT';
      this.#discardDrafts(learnerId, jobId);
      const now = this.#now();
      const current = getMockExam(orm, learnerId, examId);
      if (current?.status === 'abandoned') return;
      orm.transaction(() => {
        updateGenerationJob(orm, learnerId, jobId, {
          status: 'failed',
          errorCode: code,
          producedCount: produced,
          acceptedCount: accepted,
          finishedAt: new Date(now),
        });
        updateMockExam(orm, learnerId, examId, { status: 'failed', errorCode: code });
      });
      if (!(err instanceof JobFailed))
        this.#log.warn({ err, examId }, 'mock exam generation failed');
    }
  }

  #discardDrafts(learnerId: string, jobId: string): void {
    for (const row of listGeneratedExercisesByJob(this.#orm, jobId)) {
      if (row.status === 'draft') deleteGeneratedExercise(this.#orm, learnerId, row.id);
    }
  }

  /** Usage gate before a batch: stop at 95% or rate_limited; skip critique at 80% or more. */
  async #usageGate(): Promise<{ stop: string | null; skipCritique: boolean }> {
    const snap = this.#ai.snapshot();
    if (snap.status.state === 'rate_limited')
      return { stop: 'AI_RATE_LIMITED', skipCritique: false };
    if (snap.status.state !== 'ready') return { stop: 'AI_NOT_CONNECTED', skipCritique: false };
    let usage = snap.usage;
    try {
      usage = (await this.#ai.provider.usage()) ?? usage;
    } catch {
      // Last known usage.
    }
    const highest = usage?.highestUsedPercent ?? 0;
    if (highest >= 95) return { stop: 'AI_RATE_LIMITED', skipCritique: false };
    return { stop: null, skipCritique: highest >= 80 };
  }

  #specJsonSchema(type: string): Record<string, unknown> {
    const def = this.#content.language.registry.getExerciseType(type);
    if (!def) throw new AppError('EXERCISE_UNSUPPORTED', 500, '이 문제 유형은 채울 수 없습니다.');
    const schema = z.toJSONSchema(def.specSchema) as Record<string, unknown>;
    delete schema['$schema'];
    return schema;
  }

  async #runBatch(
    learnerId: string,
    exam: MockExamRow,
    jobId: string,
    batch: PlannedBatch,
    skipCritique: boolean,
    progress: (status: 'generating' | 'verifying') => void,
  ): Promise<{ produced: number; accepted: string[] }> {
    const orm = this.#orm;
    const repo = this.#content.repo;
    const req = exam.requestJson as ExamRequest;
    const courseConcepts = repo.listCourseConcepts(req.courseId);
    const concepts = courseConcepts.filter((c) => batch.conceptIds.includes(c.id));
    const existing = repo.listPracticeExercisesForConcepts(batch.conceptIds);
    const generatedBefore = listGeneratedExercisesByJob(orm, jobId);
    const input: ExerciseGenerateInput = {
      conceptIds: batch.conceptIds,
      exerciseType: batch.type,
      difficulty: batch.difficulty,
      count: batch.count,
      focus: 'variety',
      avoidExerciseIds: [...existing.map((e) => e.id), ...generatedBefore.map((g) => g.id)].slice(
        0,
        30,
      ),
      specJsonSchema: this.#specJsonSchema(batch.type),
      conceptBriefs: concepts.map((c) => ({
        id: c.id,
        title: c.title,
        summary: c.summary,
        misconceptions: [],
      })),
      examples: existing.slice(0, 3).map((e) => ({
        type: e.type,
        difficulty: e.difficulty,
        prompt: e.prompt,
        code: e.code,
        publicSpec: JSON.stringify(
          kit(() => this.#content.language.registry.redactSpec(e.type, e.spec)),
        ),
      })),
      avoid: [
        ...existing
          .slice(0, 20)
          .map((e) => ({ id: e.id, type: e.type, summary: norm(e.prompt).slice(0, 200) })),
        ...generatedBefore
          .slice(0, 10)
          .map((g) => ({ id: g.id, type: g.type, summary: norm(g.prompt).slice(0, 200) })),
      ],
    };
    progress('generating');
    let result: TaskResult<{ exercises: GeneratedExercise[] }>;
    try {
      result = await this.#runner.run(exerciseGenerate, input, { source: EMPTY_SOURCE });
    } catch (err) {
      if (isAIError(err)) throw new JobFailed(err.code);
      throw err;
    }
    if (result.status !== 'ok' || !result.output) throw new JobFailed('AI_BAD_OUTPUT');
    const registry = this.#content.language.registry;
    const candidates: GeneratedExerciseRow[] = [];
    let produced = 0;
    for (const ex of result.output.exercises) {
      produced++;
      const parsed = this.#staticCheck(
        learnerId,
        ex,
        batch,
        existing.map((e) => norm(e.prompt)),
      );
      if (!parsed.ok) continue;
      const id = newGeneratedExerciseId();
      const now = this.#now();
      const conceptsJson = parsed.concepts.map((c) => ({
        conceptId: c.id,
        weight: c.weight,
        isPrimary: c.isPrimary,
      }));
      const row = {
        id,
        learnerId,
        jobId,
        type: ex.type,
        difficulty: ex.difficulty,
        lessonId: parsed.lessonId,
        prompt: ex.prompt,
        code: ex.code ?? null,
        estimatedSeconds: TYPE_SECONDS[ex.type] ?? 60,
        specJson: parsed.spec,
        publicSpecJson: parsed.publicSpec,
        leakFingerprintsJson: parsed.leakFingerprints,
        hintsJson: { v: 1, levels: ex.hints },
        explanation: ex.explanation,
        conceptsJson,
        misconceptionIdsJson: ex.targetsMisconceptionIds,
        status: 'draft' as const,
        verificationJson: {
          schema: 'ok',
          duplicate: 'ok',
          rubric: { ...ex.rubric, level: rubricLevel(ex.rubric), declared: ex.difficulty },
          critique: skipCritique ? 'skipped' : 'pending',
        },
        dedupeSignature: parsed.dedupeSignature,
        contentHash: parsed.contentHash,
        aiCallId: null,
        taskVersion: exerciseGenerate.version,
        baseVersion: BASE_INSTRUCTIONS_VERSION,
        model: result.record.model,
        servedCount: 0,
        reportCount: 0,
        createdAt: new Date(now),
        statusChangedAt: new Date(now),
      };
      insertGeneratedExercise(orm, row, conceptsJson);
      candidates.push(row);
    }
    const accepted: string[] = [];
    const needsRun: MockExamVerificationTask[] = [];
    const staticCandidates: GeneratedExerciseRow[] = [];
    const needsRunHook = this.#content.language.generatedVerificationNeedsRun;
    for (const row of candidates) {
      const def = registry.getExerciseType(row.type);
      const verifiedByRun = def
        ? (needsRunHook?.(row.type, row.specJson) ?? def.requiresRun(row.specJson))
        : false;
      if (verifiedByRun) {
        needsRun.push({
          candidateId: row.id,
          type: row.type,
          difficulty: row.difficulty,
          spec: row.specJson as Record<string, unknown>,
          conceptIds: batch.conceptIds,
        });
      } else staticCandidates.push(row);
    }
    // Execution verification handshake (the client runs the sandbox and posts the verdicts).
    const verdicts = new Map<string, MockExamVerificationResult>();
    if (needsRun.length > 0) {
      progress('verifying');
      const results = await this.#waitForVerification(jobId, needsRun);
      if (results === null) return { produced, accepted }; // abandoned
      for (const r of results) verdicts.set(r.candidateId, r);
    }
    const needsRunIds = new Set(needsRun.map((t) => t.candidateId));
    for (const row of candidates) {
      let expected: unknown = undefined;
      if (needsRunIds.has(row.id)) {
        const v = verdicts.get(row.id);
        if (v?.status !== 'pass') {
          deleteGeneratedExercise(orm, learnerId, row.id);
          continue;
        }
        if (row.type === 'predict_output') {
          if (v.expected === undefined) {
            deleteGeneratedExercise(orm, learnerId, row.id);
            continue;
          }
          expected = v.expected;
        }
      }
      const ok = await this.#critiqueAndPromote(learnerId, exam, row, expected, skipCritique);
      if (ok) accepted.push(row.id);
    }
    return { produced, accepted };
  }

  #staticCheck(
    learnerId: string,
    ex: GeneratedExercise,
    batch: PlannedBatch,
    existingPrompts: readonly string[],
  ):
    | {
        ok: true;
        spec: Record<string, unknown>;
        publicSpec: Record<string, unknown>;
        leakFingerprints: string[];
        concepts: { id: string; weight: number; isPrimary: boolean }[];
        lessonId: string;
        dedupeSignature: string;
        contentHash: string;
      }
    | { ok: false } {
    const registry = this.#content.language.registry;
    const repo = this.#content.repo;
    let spec: Record<string, unknown>;
    try {
      spec = registry.parseSpec(ex.type, ex.spec) as Record<string, unknown>;
    } catch {
      return { ok: false };
    }
    if (Math.abs(rubricLevel(ex.rubric) - ex.difficulty) >= 2) return { ok: false };
    const promptNorm = norm(ex.prompt);
    if (existingPrompts.includes(promptNorm)) return { ok: false };
    const conceptsList = ex.conceptIds.map((c, i) => ({
      id: c.id,
      weight: c.weight === 'primary' ? 1 : 0.5,
      isPrimary:
        c.weight === 'primary' || (i === 0 && !ex.conceptIds.some((x) => x.weight === 'primary')),
    }));
    const primary = conceptsList.find((c) => c.isPrimary)?.id ?? batch.conceptIds[0] ?? '';
    const signature = `${ex.type}|${primary}|${sha256(`${promptNorm}\n${norm(ex.code ?? '')}`)}`;
    if (findGeneratedExerciseBySignature(this.#orm, learnerId, signature)) return { ok: false };
    const concept = repo.getConcepts([primary]).get(primary);
    let publicSpec: Record<string, unknown>;
    let leakFingerprints: string[];
    try {
      publicSpec = registry.redactSpec(ex.type, spec) as Record<string, unknown>;
      leakFingerprints = registry.leakFingerprints(ex.type, spec);
    } catch {
      return { ok: false };
    }
    return {
      ok: true,
      spec,
      publicSpec,
      leakFingerprints,
      concepts: conceptsList,
      lessonId: concept?.introducedInLessonId ?? '',
      dedupeSignature: signature,
      contentHash: sha256(JSON.stringify(spec)),
    };
  }

  async #critiqueAndPromote(
    learnerId: string,
    exam: MockExamRow,
    row: GeneratedExerciseRow,
    expected: unknown,
    skipCritique: boolean,
  ): Promise<boolean> {
    const orm = this.#orm;
    let spec = row.specJson as Record<string, unknown>;
    if (expected !== undefined) {
      spec = { ...spec, expected };
    }
    const registry = this.#content.language.registry;
    const exercise = generatedContentExercise(this.#content.language, {
      ...row,
      specJson: spec,
    });
    let critiqueState: 'skipped' | 'accepted' = 'skipped';
    if (!skipCritique) {
      const req = exam.requestJson as ExamRequest;
      const concepts = this.#content.repo
        .listCourseConcepts(req.courseId)
        .filter((c) => {
          const conceptsList = row.conceptsJson as { conceptId: string }[];
          return conceptsList.some((x) => x.conceptId === c.id);
        })
        .map((c) => ({ id: c.id, title: c.title, summary: c.summary }));
      const input: ExerciseCritiqueInput = {
        type: row.type as RuntimeGeneratedExerciseType,
        difficulty: row.difficulty,
        conceptIds: concepts.map((c) => c.id),
        exercise: {
          prompt: row.prompt,
          code: row.code,
          spec,
          hints: (row.hintsJson as { levels: string[] }).levels.slice(0, 3),
          explanation: row.explanation,
        },
        concepts: concepts.length > 0 ? concepts : [{ id: 'unknown', title: '', summary: '' }],
      };
      const result = await this.#runner.run(exerciseCritique, input, { source: EMPTY_SOURCE });
      if (result.status !== 'ok' || !result.output) {
        deleteGeneratedExercise(orm, learnerId, row.id);
        return false;
      }
      if (result.output.verdict !== 'accept') {
        deleteGeneratedExercise(orm, learnerId, row.id);
        return false;
      }
      critiqueState = 'accepted';
    }
    const now = this.#now();
    let publicSpec: Record<string, unknown>;
    try {
      publicSpec = registry.redactSpec(exercise.type, spec) as Record<string, unknown>;
    } catch {
      deleteGeneratedExercise(orm, learnerId, row.id);
      return false;
    }
    const prev = row.verificationJson as Record<string, unknown>;
    updateGeneratedExercise(orm, learnerId, row.id, {
      status: 'auto_verified',
      specJson: spec,
      publicSpecJson: publicSpec,
      verificationJson: { ...prev, critique: critiqueState },
      statusChangedAt: new Date(now),
    });
    return true;
  }

  #waitForVerification(
    jobId: string,
    candidates: MockExamVerificationTask[],
  ): Promise<MockExamVerificationResult[] | null> {
    return new Promise((resolve, reject) => {
      const byId = new Map(candidates.map((c) => [c.candidateId, c]));
      const timer = setTimeout(() => {
        this.#pending.delete(jobId);
        reject(new JobFailed('VERIFICATION_TIMEOUT'));
      }, this.#verifyTimeoutMs);
      this.#pending.set(jobId, {
        candidates: byId,
        collected: new Map(),
        timer,
        finish: (results) => {
          clearTimeout(timer);
          this.#pending.delete(jobId);
          resolve(results);
        },
      });
    });
  }

  /** `POST /mock-exams/:id/verifications`: the client's execution-verification verdicts. */
  #submitVerifications(
    learnerId: string,
    examId: string,
    request: MockExamVerificationRequest,
  ): MockExam {
    const exam = getMockExam(this.#orm, learnerId, examId);
    if (!exam)
      throw new AppError('NOT_FOUND', 404, '모의고사를 찾을 수 없습니다.', {
        details: { id: examId },
      });
    const state = exam.generationJobId ? this.#pending.get(exam.generationJobId) : undefined;
    if (!state) {
      throw new AppError('MOCK_EXAM_NOT_VERIFYING', 409, '지금은 검증 결과를 받지 않습니다.');
    }
    for (const result of request.results) {
      if (!state.candidates.has(result.candidateId)) {
        throw new AppError('VALIDATION_FAILED', 400, '이 모의고사의 검증 항목이 아닙니다.', {
          details: { candidateId: result.candidateId },
        });
      }
      state.collected.set(result.candidateId, result);
    }
    if (state.collected.size >= state.candidates.size) {
      state.finish(
        [...state.candidates.keys()].flatMap((id) => {
          const result = state.collected.get(id);
          return result ? [result] : [];
        }),
      );
    }
    return this.#view(learnerId, examId);
  }

  // ── Reading ───────────────────────────────────────────────────────────────

  #list(learnerId: string): MockExamList {
    return { exams: listMockExams(this.#orm, learnerId).map((row) => this.#summary(row)) };
  }

  #get(learnerId: string, id: string): MockExam {
    this.#expire(learnerId);
    return this.#view(learnerId, id);
  }

  /** Auto-closes an in-progress exam whose deadline passed (unanswered items count wrong). */
  #expire(learnerId: string): void {
    const row = findInProgressMockExam(this.#orm, learnerId);
    if (!row?.deadlineAt) return;
    if (row.deadlineAt.getTime() <= this.#now()) this.#finalize(learnerId, row, true);
  }

  #view(learnerId: string, id: string): MockExam {
    const row = getMockExam(this.#orm, learnerId, id);
    if (!row)
      throw new AppError('NOT_FOUND', 404, '모의고사를 찾을 수 없습니다.', { details: { id } });
    const req = row.requestJson as ExamRequest;
    const job = row.generationJobId
      ? getGenerationJob(this.#orm, learnerId, row.generationJobId)
      : null;
    const pending = row.generationJobId ? this.#pending.get(row.generationJobId) : undefined;
    const items: MockExamItemView[] = [];
    if (row.status === 'ready' || row.status === 'in_progress') {
      const rows = listMockExamItems(this.#orm, row.id);
      const generated = new Map(
        listGeneratedExercisesByIds(
          this.#orm,
          learnerId,
          rows.map((i) => i.exerciseId),
        ).map((g) => [g.id, g]),
      );
      for (const item of rows) {
        const gen = generated.get(item.exerciseId);
        if (!gen) continue;
        items.push({
          id: item.id,
          position: item.position,
          status: item.status,
          reviewSkipped: reviewSkipped(gen),
          exercise: this.#exerciseView(gen),
        });
      }
    }
    return {
      id: row.id,
      courseId: row.courseId,
      title: req.courseTitle,
      status: row.status,
      count: row.count,
      timeLimitSeconds: row.timeLimitSeconds,
      createdAt: row.createdAt.getTime(),
      startedAt: row.startedAt?.getTime() ?? null,
      deadlineAt: row.deadlineAt?.getTime() ?? null,
      completedAt: row.completedAt?.getTime() ?? null,
      errorCode: row.errorCode,
      job: job
        ? {
            id: job.id,
            status: job.status,
            producedCount: job.producedCount,
            acceptedCount: job.acceptedCount,
            errorCode: job.errorCode,
            verificationTasks: pending ? [...pending.candidates.values()] : null,
          }
        : null,
      items,
      result: row.status === 'completed' ? (row.resultJson as MockExamResult) : null,
    };
  }

  #summary(row: MockExamRow): MockExamSummary {
    const req = row.requestJson as ExamRequest;
    const result = row.status === 'completed' ? (row.resultJson as MockExamResult | null) : null;
    return {
      id: row.id,
      courseId: row.courseId,
      title: req.courseTitle,
      status: row.status,
      count: row.count,
      timeLimitSeconds: row.timeLimitSeconds,
      createdAt: row.createdAt.getTime(),
      startedAt: row.startedAt?.getTime() ?? null,
      completedAt: row.completedAt?.getTime() ?? null,
      score: result?.score ?? null,
      correctCount: result?.correctCount ?? null,
      errorCode: row.errorCode,
    };
  }

  #exerciseView(row: GeneratedExerciseRow): MockExamItemView['exercise'] {
    const ex = generatedContentExercise(this.#content.language, row);
    const registry = this.#content.language.registry;
    const def = registry.getExerciseType(ex.type);
    const spec = ex.spec;
    let publicSpec: Record<string, unknown> = row.publicSpecJson as Record<string, unknown>;
    try {
      publicSpec = registry.redactSpec(ex.type, spec) as Record<string, unknown>;
    } catch {
      // Keep the stored public spec.
    }
    return {
      id: ex.id,
      type: ex.type,
      category: def?.category ?? 'recognition',
      difficulty: ex.difficulty,
      lessonId: ex.lessonId === '' ? null : ex.lessonId,
      prompt: ex.prompt,
      code: ex.code,
      codeLanguage: null,
      publicSpec,
      estimatedSeconds: ex.estimatedSeconds,
      requiresRun: def ? def.requiresRun(spec) : false,
      writing: def ? registry.isWritingExercise(ex.type, spec) : false,
      hintCount: ex.hints.levels.length,
      openedHints: [],
      solutionViewed: false,
    };
  }

  // ── Taking the exam ───────────────────────────────────────────────────────

  /** `POST /mock-exams/:id/start`: sets `started_at` and `deadline_at`. */
  #start(learnerId: string, id: string): MockExam {
    this.#expire(learnerId);
    const row = getMockExam(this.#orm, learnerId, id);
    if (!row)
      throw new AppError('NOT_FOUND', 404, '모의고사를 찾을 수 없습니다.', { details: { id } });
    if (row.status === 'in_progress') return this.#view(learnerId, id);
    if (row.status !== 'ready') {
      throw new AppError('MOCK_EXAM_NOT_READY', 409, '아직 시험을 시작할 수 없습니다.', {
        details: { status: row.status, errorCode: row.errorCode },
      });
    }
    const now = this.#now();
    updateMockExam(this.#orm, learnerId, id, {
      status: 'in_progress',
      startedAt: new Date(now),
      deadlineAt: new Date(now + row.timeLimitSeconds * 1000),
    });
    return this.#view(learnerId, id);
  }

  /** `POST /mock-exams/:id/items/:itemId/attempts`: grade and hide; the last attempt counts. */
  async #attempt(
    learnerId: string,
    examId: string,
    itemId: string,
    request: MockExamAttemptRequest,
  ): Promise<MockExamAttemptResponse> {
    this.#expire(learnerId);
    const orm = this.#orm;
    const exam = getMockExam(orm, learnerId, examId);
    if (!exam)
      throw new AppError('NOT_FOUND', 404, '모의고사를 찾을 수 없습니다.', {
        details: { id: examId },
      });
    if (exam.status !== 'in_progress') {
      throw new AppError('MOCK_EXAM_CLOSED', 409, '이미 끝난 모의고사입니다.', {
        details: { status: exam.status },
      });
    }
    const item = getMockExamItem(orm, examId, itemId);
    if (!item)
      throw new AppError('NOT_FOUND', 404, '모의고사 문항을 찾을 수 없습니다.', {
        details: { itemId },
      });
    const exercise = learnerExercise(this.#content, orm, learnerId, item.exerciseId);
    if (!exercise)
      throw new AppError('NOT_FOUND', 404, '문제를 찾을 수 없습니다.', {
        details: { id: item.exerciseId },
      });
    const registry = this.#content.language.registry;
    const def = registry.getExerciseType(exercise.type);
    if (!def) throw new AppError('EXERCISE_UNSUPPORTED', 500, '이 문제는 채점할 수 없습니다.');
    const spec = exercise.spec;
    const source = runSourceFor(this.#content.language.runSource, exercise.type, spec);
    if (source.kind === 'server' && request.runResult !== undefined) {
      throw new AppError('VALIDATION_RUN_RESULT_INVALID', 400, source.clientRunMessage);
    }
    let serverRun: unknown = null;
    if (source.kind === 'server' && def.requiresRun(spec)) {
      const parsedAnswer = kit(() => registry.parseAnswer(exercise.type, request.answer));
      const plan = kit(() =>
        registry.buildRunPlan({
          typeId: exercise.type,
          spec,
          answer: parsedAnswer,
          purpose: 'grading',
        }),
      );
      if (!source.runner) {
        throw new AppError('EXERCISE_NOT_RUNNABLE', 409, source.unavailableMessage, {
          details: { reason: source.unavailableReason },
        });
      }
      serverRun = await source.runner.runPlan(plan);
    }
    const answer = kit(() => registry.parseAnswer(exercise.type, request.answer));
    let run: unknown = null;
    if (source.kind === 'server') run = serverRun;
    else if (def.requiresRun(spec) && request.runResult !== undefined) {
      const parsed = source.parse(request.runResult);
      if (!parsed.success) {
        throw new AppError(
          'VALIDATION_RUN_RESULT_INVALID',
          400,
          '실행 결과 형식이 올바르지 않습니다.',
          {
            details: { issues: [parsed.error.slice(0, 500)] },
          },
        );
      }
      run = parsed.data;
    }
    const grade = kit(() =>
      registry.gradeSubmission({
        typeId: exercise.type,
        spec,
        answer,
        ...(run === null ? {} : { run }),
      }),
    );
    const now = this.#now();
    const attemptId = newId();
    const attemptNo = countExerciseAttempts(orm, learnerId, exercise.id) + 1;
    const startedAt = Math.min(request.startedAt, now);
    const activeMs = Math.min(request.activeMs, now - startedAt);
    const candidate = candidateOf(registry, exercise);
    const runStatus =
      source.kind === 'client' && run !== null
        ? source.statusOf(run)
        : source.kind === 'client'
          ? null
          : null;
    orm.transaction(() => {
      insertSnapshot(orm, {
        contentHash: exercise.contentHash,
        exerciseId: exercise.id,
        publicSpec: kit(() => registry.redactSpec(exercise.type, spec, { shuffleSeed: item.id })),
        createdAt: now,
      });
      insertAttempt(orm, {
        id: attemptId,
        learnerId,
        exerciseId: exercise.id,
        exerciseOrigin: 'generated',
        variantGroupKey: candidate?.variantGroupKey ?? exercise.id,
        exerciseVersionHash: exercise.contentHash,
        practiceSetItemId: null,
        studySessionId: null,
        attemptNo,
        attemptInItem: 1,
        outcome: grade.outcome,
        score: grade.score,
        confidence: null,
        hintLevelMax: 0,
        solutionViewed: false,
        tutorAssisted: false,
        startedAt: new Date(startedAt),
        submittedAt: new Date(now),
        activeMs,
        misconceptionIds: grade.misconceptionIds,
        grading: gradingOf(grade, runStatus),
        isReview: false,
        engineApplied: false,
      });
      insertSubmission(orm, {
        attemptId,
        learnerId,
        answer,
        runResult: null,
        answerHash: sha256(JSON.stringify(answer)),
      });
      updateMockExamItem(orm, item.id, { status: 'answered', attemptId });
    });
    return { itemId: item.id, attemptId, status: 'answered' };
  }

  /** `POST /mock-exams/:id/submit`: ends the exam and returns the result view. */
  #submit(learnerId: string, examId: string): MockExam {
    this.#expire(learnerId);
    const exam = getMockExam(this.#orm, learnerId, examId);
    if (!exam)
      throw new AppError('NOT_FOUND', 404, '모의고사를 찾을 수 없습니다.', {
        details: { id: examId },
      });
    if (exam.status === 'completed') return this.#view(learnerId, examId);
    if (exam.status !== 'in_progress') {
      throw new AppError('MOCK_EXAM_NOT_READY', 409, '진행 중인 모의고사가 아닙니다.', {
        details: { status: exam.status },
      });
    }
    this.#finalize(learnerId, exam, false);
    return this.#view(learnerId, examId);
  }

  /** `POST /mock-exams/:id/abandon`: gives up a generating, ready or in-progress exam. */
  #abandon(learnerId: string, examId: string): MockExam {
    const row = getMockExam(this.#orm, learnerId, examId);
    if (!row)
      throw new AppError('NOT_FOUND', 404, '모의고사를 찾을 수 없습니다.', {
        details: { id: examId },
      });
    if (row.status === 'completed' || row.status === 'abandoned')
      return this.#view(learnerId, examId);
    const now = this.#now();
    const jobId = row.generationJobId;
    this.#orm.transaction(() => {
      updateMockExam(this.#orm, learnerId, examId, {
        status: 'abandoned',
        completedAt: new Date(now),
      });
      if (jobId) {
        updateGenerationJob(this.#orm, learnerId, jobId, {
          status: 'cancelled',
          finishedAt: new Date(now),
        });
      }
    });
    if (jobId) {
      const state = this.#pending.get(jobId);
      if (state) {
        state.finish(null);
      }
      this.#discardDrafts(learnerId, jobId);
    }
    return this.#view(learnerId, examId);
  }

  #finalize(learnerId: string, exam: MockExamRow, timedOut: boolean): void {
    const orm = this.#orm;
    const now = this.#now();
    const items = listMockExamItems(orm, exam.id);
    const generated = new Map(
      listGeneratedExercisesByIds(
        orm,
        learnerId,
        items.map((i) => i.exerciseId),
      ).map((g) => [g.id, g]),
    );
    const attemptIds = items.flatMap((i) => (i.attemptId ? [i.attemptId] : []));
    const verdicts = attemptResults(orm, attemptIds);
    const submissions = loadSubmissions(orm, attemptIds);
    const language = this.#content.language;
    const conceptTitles = this.#content.repo.getConcepts([
      ...new Set(
        items.flatMap((i) => {
          const gen = generated.get(i.exerciseId);
          const list = Array.isArray(gen?.conceptsJson)
            ? (gen.conceptsJson as { conceptId: string; isPrimary?: boolean }[])
            : [];
          return list.filter((c) => c.isPrimary).map((c) => c.conceptId);
        }),
      ),
    ]);
    const concepts = new Map<string, { title: string; correct: number; total: number }>();
    const resultItems: MockExamResultItem[] = [];
    let correctCount = 0;
    for (const item of items) {
      const gen = generated.get(item.exerciseId);
      if (!gen) continue;
      const ex = generatedContentExercise(language, gen);
      const verdict = item.attemptId ? verdicts.get(item.attemptId) : undefined;
      const correct = verdict?.correct ?? false;
      if (correct) correctCount++;
      const sub = item.attemptId ? submissions.get(item.attemptId) : undefined;
      const status = item.attemptId && verdict ? ('answered' as const) : ('unanswered' as const);
      if (item.status === 'pending') updateMockExamItem(orm, item.id, { status: 'unanswered' });
      const conceptsList = ex.concepts.filter((c) => c.isPrimary);
      for (const c of conceptsList) {
        const entry = concepts.get(c.conceptId) ?? {
          title: conceptTitles.get(c.conceptId)?.title ?? c.conceptId,
          correct: 0,
          total: 0,
        };
        entry.total++;
        if (correct) entry.correct++;
        concepts.set(c.conceptId, entry);
      }
      resultItems.push({
        itemId: item.id,
        position: item.position,
        status,
        correct,
        answer: sub ? answerView(language, ex.type, ex.spec, sub.answer) : { kind: 'none' },
        feedback: sub?.feedback ?? [],
        explanation: gen.explanation,
        solution: solutionView(language, ex.type, ex.spec),
        reviewSkipped: reviewSkipped(gen),
        exercise: this.#exerciseView(gen),
      });
    }
    const total = resultItems.length;
    const score = total === 0 ? 0 : Math.round((correctCount / total) * 1000) / 10;
    const startedAt = exam.startedAt?.getTime() ?? now;
    const result: MockExamResult = {
      score,
      correctCount,
      total,
      elapsedMs: Math.max(0, now - startedAt),
      timedOut,
      items: resultItems,
      concepts: [...concepts.entries()].map(([conceptId, v]) => ({ conceptId, ...v })),
    };
    orm.transaction(() => {
      updateMockExam(orm, learnerId, exam.id, {
        status: 'completed',
        completedAt: new Date(now),
        resultJson: result,
      });
    });
  }
  // ── Public API (the single learner of the app) ────────────────────────────

  #learner(): string {
    return learnerContext(this.#userDb).learnerId;
  }

  availability(): Promise<MockExamAvailability> {
    return this.#availability(this.#learner());
  }

  list(): MockExamList {
    return this.#list(this.#learner());
  }

  get(id: string): MockExam {
    return this.#get(this.#learner(), id);
  }

  start(id: string): MockExam {
    return this.#start(this.#learner(), id);
  }

  attempt(
    examId: string,
    itemId: string,
    request: MockExamAttemptRequest,
  ): Promise<MockExamAttemptResponse> {
    return this.#attempt(this.#learner(), examId, itemId, request);
  }

  submit(id: string): MockExam {
    return this.#submit(this.#learner(), id);
  }

  abandon(id: string): MockExam {
    return this.#abandon(this.#learner(), id);
  }

  submitVerifications(id: string, request: MockExamVerificationRequest): MockExam {
    return this.#submitVerifications(this.#learner(), id, request);
  }
}

function reviewSkipped(row: GeneratedExerciseRow): boolean {
  const v = row.verificationJson as { critique?: string } | null;
  return v?.critique === 'skipped';
}

function unavailableMessage(avail: MockExamAvailability): string {
  switch (avail.reason) {
    case 'ai_not_connected':
      return 'AI가 연결되지 않아 모의고사를 만들 수 없습니다. AI 설정에서 Codex를 연결하세요.';
    case 'rate_limited':
      return 'AI 사용이 일시 제한되어 모의고사를 만들 수 없습니다. 잠시 뒤 다시 시도하세요.';
    case 'usage_too_high':
      return `AI 사용량이 ${String(avail.maxStartUsedPercent)}%를 넘어 모의고사를 만들 수 없습니다.`;
    case 'exam_in_progress':
      return '진행 중인 모의고사가 있습니다.';
    default:
      return '지금은 모의고사를 만들 수 없습니다.';
  }
}
