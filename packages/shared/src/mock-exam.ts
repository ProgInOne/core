import { z } from 'zod';
import { exerciseViewSchema, solutionViewSchema } from './practice.ts';

const contentId = z.string().min(1).max(200);

// AI-generated mock exams (D-104, PRD FR-EX-17, docs/design/ai-system.md#ai-생성-모의고사-d-104).
// The drizzle enums and CHECK constraints of user.db are generated from the arrays here.

/** Exercise types runtime generation may produce (콘텐츠 설계 "생성 요청 조건"). */
export const RUNTIME_GENERATED_EXERCISE_TYPES = [
  'mcq_single',
  'mcq_multi',
  'true_false',
  'predict_output',
  'fill_blank',
  'implement_function',
  'fix_bug',
  'find_bug_line',
] as const;
export type RuntimeGeneratedExerciseType = (typeof RUNTIME_GENERATED_EXERCISE_TYPES)[number];

/** `generated_exercises.status` (VerificationStatus, data-model.md). */
export const GENERATED_EXERCISE_STATUSES = [
  'draft',
  'auto_verified',
  'trusted',
  'flagged',
  'quarantined',
] as const;
export type GeneratedExerciseStatus = (typeof GENERATED_EXERCISE_STATUSES)[number];

/** `generation_jobs.status`. */
export const GENERATION_JOB_STATUSES = [
  'queued',
  'generating',
  'verifying',
  'completed',
  'failed',
  'cancelled',
] as const;
export type GenerationJobStatus = (typeof GENERATION_JOB_STATUSES)[number];

/** `mock_exams.status`. */
export const MOCK_EXAM_STATUSES = [
  'generating',
  'ready',
  'in_progress',
  'completed',
  'failed',
  'abandoned',
] as const;
export type MockExamStatus = (typeof MOCK_EXAM_STATUSES)[number];

/** `mock_exam_items.status`. */
export const MOCK_EXAM_ITEM_STATUSES = ['pending', 'answered', 'unanswered'] as const;
export type MockExamItemStatus = (typeof MOCK_EXAM_ITEM_STATUSES)[number];

export const MOCK_EXAM_COUNT_RANGE = { min: 10, max: 20 } as const;
/** Time limit choices: 10–60 minutes (D-104). */
export const MOCK_EXAM_TIME_LIMIT_RANGE = { min: 600, max: 3600 } as const;
/** Default time per question: 1.5 minutes (D-104). */
export const MOCK_EXAM_MS_PER_QUESTION = 90_000;
/** Default `practice.mockExam.maxStartUsedPercent` (server config). */
export const DEFAULT_MOCK_EXAM_MAX_START_USED_PERCENT = 50;

/** `POST /mock-exams` body. */
export const mockExamCreateRequestSchema = z
  .object({
    courseId: contentId,
    count: z.int().min(MOCK_EXAM_COUNT_RANGE.min).max(MOCK_EXAM_COUNT_RANGE.max),
    timeLimitSeconds: z
      .int()
      .min(MOCK_EXAM_TIME_LIMIT_RANGE.min)
      .max(MOCK_EXAM_TIME_LIMIT_RANGE.max),
  })
  .strict();
export type MockExamCreateRequest = z.infer<typeof mockExamCreateRequestSchema>;

/** Why creating a mock exam is unavailable right now. */
export const MOCK_EXAM_UNAVAILABLE_REASONS = [
  'ai_not_connected',
  'rate_limited',
  'usage_too_high',
  'exam_in_progress',
] as const;
export type MockExamUnavailableReason = (typeof MOCK_EXAM_UNAVAILABLE_REASONS)[number];

/**
 * `GET /mock-exams/availability`: the start gate (D-104). Creating needs the AI connection
 * `ready` and the highest usage window at or below `maxStartUsedPercent`, and no other exam of
 * the learner still generating, ready or in progress.
 */
export const mockExamAvailabilitySchema = z.object({
  available: z.boolean(),
  reason: z.enum(MOCK_EXAM_UNAVAILABLE_REASONS).nullable(),
  maxStartUsedPercent: z.number(),
  highestUsedPercent: z.number().nullable(),
  /** When the usage window (or the rate limit) resets, ISO 8601. */
  resetsAt: z.string().nullable(),
  /** The learner's generating/ready/in_progress exam, if one exists. */
  activeMockExamId: z.string().nullable(),
});
export type MockExamAvailability = z.infer<typeof mockExamAvailabilitySchema>;

/**
 * One draft candidate waiting for execution verification, handed out while the job is
 * `verifying`. The web runs it in its sandbox (the app's hidden run-plan route) and posts the
 * verdict to `POST /mock-exams/:id/verifications`. Go apps run it on the server (`runSource:
 * server`) and post the same verdict.
 */
export const mockExamVerificationTaskSchema = z.object({
  candidateId: z.string(),
  type: z.string(),
  difficulty: z.int().min(1).max(5),
  /** Full generated spec (with the answer keys needed to verify and to derive `expected`). */
  spec: z.record(z.string(), z.unknown()),
  conceptIds: z.array(z.string()),
});
export type MockExamVerificationTask = z.infer<typeof mockExamVerificationTaskSchema>;

export const mockExamVerificationResultSchema = z
  .object({
    candidateId: z.string(),
    status: z.enum(['pass', 'fail']),
    /** predict_output: the answer key the runs produced (required to pass). */
    expected: z.unknown().optional(),
    /** Korean one-line notes for the verification report. */
    messages: z.array(z.string()).max(20).default([]),
  })
  .strict();
export type MockExamVerificationResult = z.infer<typeof mockExamVerificationResultSchema>;

/** `POST /mock-exams/:id/verifications` body. */
export const mockExamVerificationRequestSchema = z
  .object({ results: z.array(mockExamVerificationResultSchema).min(1).max(20) })
  .strict();
export type MockExamVerificationRequest = z.infer<typeof mockExamVerificationRequestSchema>;

/** Progress of the generation job, part of every mock exam view. */
export const mockExamJobSchema = z.object({
  id: z.string(),
  status: z.enum(GENERATION_JOB_STATUSES),
  producedCount: z.int().nonnegative(),
  acceptedCount: z.int().nonnegative(),
  errorCode: z.string().nullable(),
  /** While `verifying`: candidates waiting for the client's execution verification. */
  verificationTasks: z.array(mockExamVerificationTaskSchema).nullable(),
});
export type MockExamJob = z.infer<typeof mockExamJobSchema>;

/** One question of an exam being taken. Answers and explanations stay hidden until submission. */
export const mockExamItemViewSchema = z.object({
  id: z.string(),
  position: z.int().nonnegative(),
  status: z.enum(MOCK_EXAM_ITEM_STATUSES),
  /** The critique (`exercise.critique`) was skipped because usage was 80% or more. */
  reviewSkipped: z.boolean(),
  exercise: exerciseViewSchema,
});
export type MockExamItemView = z.infer<typeof mockExamItemViewSchema>;

/** One question of a completed exam (review): correctness, my answer, explanation, solution. */
export const mockExamResultItemSchema = z.object({
  itemId: z.string(),
  position: z.int().nonnegative(),
  status: z.enum(MOCK_EXAM_ITEM_STATUSES),
  correct: z.boolean(),
  /** The learner's last attempt in the reference answer's shape (`none` if unanswered). */
  answer: solutionViewSchema,
  feedback: z.array(z.string()),
  explanation: z.string(),
  solution: solutionViewSchema,
  /** The critique (`exercise.critique`) was skipped because usage was 80% or more. */
  reviewSkipped: z.boolean(),
  exercise: exerciseViewSchema,
});
export type MockExamResultItem = z.infer<typeof mockExamResultItemSchema>;

export const mockExamConceptResultSchema = z.object({
  conceptId: z.string(),
  title: z.string(),
  correct: z.int().nonnegative(),
  total: z.int().nonnegative(),
});
export type MockExamConceptResult = z.infer<typeof mockExamConceptResultSchema>;

/** `mock_exams.result_json` of a completed exam. */
export const mockExamResultSchema = z.object({
  /** 0–100, rounded to one decimal. */
  score: z.number().min(0).max(100),
  correctCount: z.int().nonnegative(),
  total: z.int().nonnegative(),
  elapsedMs: z.int().nonnegative(),
  timedOut: z.boolean(),
  items: z.array(mockExamResultItemSchema),
  concepts: z.array(mockExamConceptResultSchema),
});
export type MockExamResult = z.infer<typeof mockExamResultSchema>;

/** `GET /mock-exams`, `GET /mock-exams/:id`, POST responses. */
export const mockExamSchema = z.object({
  id: z.string(),
  courseId: z.string(),
  title: z.string(),
  status: z.enum(MOCK_EXAM_STATUSES),
  count: z.int(),
  timeLimitSeconds: z.int(),
  createdAt: z.number(),
  startedAt: z.number().nullable(),
  deadlineAt: z.number().nullable(),
  completedAt: z.number().nullable(),
  errorCode: z.string().nullable(),
  job: mockExamJobSchema.nullable(),
  /** Ready/in-progress items (empty while generating or failed). */
  items: z.array(mockExamItemViewSchema),
  /** Completed exams only. */
  result: mockExamResultSchema.nullable(),
});
export type MockExam = z.infer<typeof mockExamSchema>;

export const mockExamSummarySchema = z.object({
  id: z.string(),
  courseId: z.string(),
  title: z.string(),
  status: z.enum(MOCK_EXAM_STATUSES),
  count: z.int(),
  timeLimitSeconds: z.int(),
  createdAt: z.number(),
  startedAt: z.number().nullable(),
  completedAt: z.number().nullable(),
  /** Completed exams: score and correct count for the list. */
  score: z.number().nullable(),
  correctCount: z.int().nullable(),
  errorCode: z.string().nullable(),
});
export type MockExamSummary = z.infer<typeof mockExamSummarySchema>;

export const mockExamListSchema = z.object({ exams: z.array(mockExamSummarySchema) });
export type MockExamList = z.infer<typeof mockExamListSchema>;

/**
 * `POST /mock-exams/:id/items/:itemId/attempts`: a question may be submitted again while the
 * exam runs; the last attempt counts. The response never carries the outcome.
 */
export const mockExamAttemptRequestSchema = z
  .object({
    answer: z.unknown(),
    runResult: z.unknown().optional(),
    /** When the learner first saw the exam question (epoch ms). Clamped to the server clock. */
    startedAt: z.number().int().min(0),
    /** Active solving time without idle gaps. */
    activeMs: z.number().int().min(0).max(86_400_000),
  })
  .strict();
export type MockExamAttemptRequest = z.infer<typeof mockExamAttemptRequestSchema>;

export const mockExamAttemptResponseSchema = z.object({
  itemId: z.string(),
  attemptId: z.string(),
  status: z.literal('answered'),
});
export type MockExamAttemptResponse = z.infer<typeof mockExamAttemptResponseSchema>;
