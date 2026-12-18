import { and, desc, eq, inArray } from 'drizzle-orm';
import type { Orm } from './connection.ts';
import { newId } from './learners.ts';
import {
  generatedExerciseConcepts,
  generatedExercises,
  generationJobs,
  mockExamItems,
  mockExams,
} from './schema.ts';

// AI-generated mock exams (D-104): generation jobs, generated exercises and the exam itself.
// Write functions are plain row operations; transactions and the state machine live in
// server-kit's MockExamService.

export type GenerationJobRow = typeof generationJobs.$inferSelect;
export type GeneratedExerciseRow = typeof generatedExercises.$inferSelect;
export type MockExamRow = typeof mockExams.$inferSelect;
export type MockExamItemRow = typeof mockExamItems.$inferSelect;

/** `gen.<ULID>`: the ID of a generated exercise (data-model.md). */
export const newGeneratedExerciseId = () => `gen.${newId()}`;

// ── Generation jobs ──────────────────────────────────────────────────────────

export function insertGenerationJob(
  orm: Orm,
  row: typeof generationJobs.$inferInsert,
): GenerationJobRow {
  return orm.insert(generationJobs).values(row).returning().get();
}

export function getGenerationJob(orm: Orm, learnerId: string, id: string): GenerationJobRow | null {
  return (
    orm
      .select()
      .from(generationJobs)
      .where(and(eq(generationJobs.id, id), eq(generationJobs.learnerId, learnerId)))
      .get() ?? null
  );
}

export function updateGenerationJob(
  orm: Orm,
  learnerId: string,
  id: string,
  patch: Partial<
    Pick<
      typeof generationJobs.$inferInsert,
      'status' | 'aiCallIdsJson' | 'producedCount' | 'acceptedCount' | 'errorCode' | 'finishedAt'
    >
  >,
): void {
  orm
    .update(generationJobs)
    .set(patch)
    .where(and(eq(generationJobs.id, id), eq(generationJobs.learnerId, learnerId)))
    .run();
}

// ── Generated exercises ──────────────────────────────────────────────────────

/** Inserts a candidate and its concept rows in one transaction. */
export function insertGeneratedExercise(
  orm: Orm,
  row: typeof generatedExercises.$inferInsert,
  concepts: readonly { conceptId: string; weight: number; isPrimary: boolean }[],
): void {
  orm.transaction((tx) => {
    tx.insert(generatedExercises).values(row).run();
    if (concepts.length > 0)
      tx.insert(generatedExerciseConcepts)
        .values(
          concepts.map((c) => ({
            exerciseId: row.id,
            conceptId: c.conceptId,
            weight: c.weight,
            isPrimary: c.isPrimary ? 1 : 0,
          })),
        )
        .run();
  });
}

export function getGeneratedExercise(
  orm: Orm,
  learnerId: string,
  id: string,
): GeneratedExerciseRow | null {
  return (
    orm
      .select()
      .from(generatedExercises)
      .where(and(eq(generatedExercises.id, id), eq(generatedExercises.learnerId, learnerId)))
      .get() ?? null
  );
}

export function listGeneratedExercisesByJob(orm: Orm, jobId: string): GeneratedExerciseRow[] {
  return orm
    .select()
    .from(generatedExercises)
    .where(eq(generatedExercises.jobId, jobId))
    .orderBy(generatedExercises.createdAt, generatedExercises.id)
    .all();
}

export function listGeneratedExercisesByIds(
  orm: Orm,
  learnerId: string,
  ids: readonly string[],
): GeneratedExerciseRow[] {
  if (ids.length === 0) return [];
  return orm
    .select()
    .from(generatedExercises)
    .where(and(eq(generatedExercises.learnerId, learnerId), inArray(generatedExercises.id, ids)))
    .all();
}

/** A generated exercise of this learner with the same dedupe signature, if any. */
export function findGeneratedExerciseBySignature(
  orm: Orm,
  learnerId: string,
  dedupeSignature: string,
): string | null {
  return (
    orm
      .select({ id: generatedExercises.id })
      .from(generatedExercises)
      .where(
        and(
          eq(generatedExercises.learnerId, learnerId),
          eq(generatedExercises.dedupeSignature, dedupeSignature),
        ),
      )
      .get()?.id ?? null
  );
}

export function updateGeneratedExercise(
  orm: Orm,
  learnerId: string,
  id: string,
  patch: Partial<
    Pick<
      typeof generatedExercises.$inferInsert,
      | 'status'
      | 'verificationJson'
      | 'specJson'
      | 'publicSpecJson'
      | 'contentHash'
      | 'dedupeSignature'
      | 'statusChangedAt'
      | 'servedCount'
      | 'reportCount'
    >
  >,
): void {
  orm
    .update(generatedExercises)
    .set(patch)
    .where(and(eq(generatedExercises.id, id), eq(generatedExercises.learnerId, learnerId)))
    .run();
}

/** A discarded candidate is removed with its concept rows (foreign key cascade). */
export function deleteGeneratedExercise(orm: Orm, learnerId: string, id: string): void {
  orm
    .delete(generatedExercises)
    .where(and(eq(generatedExercises.id, id), eq(generatedExercises.learnerId, learnerId)))
    .run();
}

/** Mistake reports of a generated exercise quarantine it (FR-EX-11, D-104). */
export function incrementGeneratedExerciseReports(
  orm: Orm,
  learnerId: string,
  id: string,
  now: number,
): void {
  orm.transaction((tx) => {
    const row = tx
      .select()
      .from(generatedExercises)
      .where(and(eq(generatedExercises.id, id), eq(generatedExercises.learnerId, learnerId)))
      .get();
    if (!row) return;
    tx.update(generatedExercises)
      .set({
        reportCount: row.reportCount + 1,
        status: 'quarantined',
        statusChangedAt: new Date(now),
      })
      .where(eq(generatedExercises.id, id))
      .run();
  });
}

// ── Mock exams ───────────────────────────────────────────────────────────────

export function insertMockExam(orm: Orm, row: typeof mockExams.$inferInsert): MockExamRow {
  return orm.insert(mockExams).values(row).returning().get();
}

export function getMockExam(orm: Orm, learnerId: string, id: string): MockExamRow | null {
  return (
    orm
      .select()
      .from(mockExams)
      .where(and(eq(mockExams.id, id), eq(mockExams.learnerId, learnerId)))
      .get() ?? null
  );
}

/** Newest first. */
export function listMockExams(orm: Orm, learnerId: string): MockExamRow[] {
  return orm
    .select()
    .from(mockExams)
    .where(eq(mockExams.learnerId, learnerId))
    .orderBy(desc(mockExams.createdAt), desc(mockExams.id))
    .all();
}

/** The learner's generating, ready or in-progress exam (at most one by the service rules). */
export function findActiveMockExam(orm: Orm, learnerId: string): MockExamRow | null {
  return (
    orm
      .select()
      .from(mockExams)
      .where(
        and(
          eq(mockExams.learnerId, learnerId),
          inArray(mockExams.status, ['generating', 'ready', 'in_progress']),
        ),
      )
      .orderBy(desc(mockExams.createdAt), desc(mockExams.id))
      .get() ?? null
  );
}

export function findInProgressMockExam(orm: Orm, learnerId: string): MockExamRow | null {
  return (
    orm
      .select()
      .from(mockExams)
      .where(and(eq(mockExams.learnerId, learnerId), eq(mockExams.status, 'in_progress')))
      .get() ?? null
  );
}

export function updateMockExam(
  orm: Orm,
  learnerId: string,
  id: string,
  patch: Partial<
    Pick<
      typeof mockExams.$inferInsert,
      | 'status'
      | 'generationJobId'
      | 'startedAt'
      | 'deadlineAt'
      | 'completedAt'
      | 'errorCode'
      | 'resultJson'
    >
  >,
): void {
  orm
    .update(mockExams)
    .set(patch)
    .where(and(eq(mockExams.id, id), eq(mockExams.learnerId, learnerId)))
    .run();
}

export function insertMockExamItems(
  orm: Orm,
  rows: readonly (typeof mockExamItems.$inferInsert)[],
): void {
  if (rows.length === 0) return;
  orm
    .insert(mockExamItems)
    .values([...rows])
    .run();
}

/** Questions in exam order. */
export function listMockExamItems(orm: Orm, mockExamId: string): MockExamItemRow[] {
  return orm
    .select()
    .from(mockExamItems)
    .where(eq(mockExamItems.mockExamId, mockExamId))
    .orderBy(mockExamItems.position)
    .all();
}

export function getMockExamItem(
  orm: Orm,
  mockExamId: string,
  itemId: string,
): MockExamItemRow | null {
  return (
    orm
      .select()
      .from(mockExamItems)
      .where(and(eq(mockExamItems.id, itemId), eq(mockExamItems.mockExamId, mockExamId)))
      .get() ?? null
  );
}

export function updateMockExamItem(
  orm: Orm,
  itemId: string,
  patch: Partial<Pick<typeof mockExamItems.$inferInsert, 'status' | 'attemptId'>>,
): void {
  orm.update(mockExamItems).set(patch).where(eq(mockExamItems.id, itemId)).run();
}

/**
 * Whether an exercise is a question of the learner's in-progress mock exam (hint, solution and
 * tutor locks). `null` when it is not.
 */
export function mockExamInProgressForExercise(
  orm: Orm,
  learnerId: string,
  exerciseId: string,
): { mockExamId: string; itemId: string } | null {
  const row = orm
    .select({ mockExamId: mockExams.id, itemId: mockExamItems.id })
    .from(mockExamItems)
    .innerJoin(mockExams, eq(mockExamItems.mockExamId, mockExams.id))
    .where(
      and(
        eq(mockExams.learnerId, learnerId),
        eq(mockExams.status, 'in_progress'),
        eq(mockExamItems.exerciseId, exerciseId),
      ),
    )
    .get();
  return row ?? null;
}
