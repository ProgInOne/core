import {
  getGeneratedExercise,
  type GeneratedExerciseRow,
} from '@proginone/learner-store/mock-exams';
import type { Orm } from '@proginone/learner-store/connection';
import type { LanguageKit } from '../language.ts';
import type { ContentAccess } from './content-access.ts';
import type { ContentExercise } from './repository.ts';

// Learner-scoped resolution of generated exercises (`gen.<ULID>`, D-104). ContentRepository
// stays content.db-only; services that may meet a generated exercise (mock exams, mistake notes,
// extra sets) ask here with the learner, so another learner's generated exercise is never found.

/** Generated exercises that may be served to the learner (verified ones only). */
const SERVABLE = new Set<GeneratedExerciseRow['status']>(['auto_verified', 'trusted']);

/** A `generated_exercises` row as the content layer's exercise shape. */
export function generatedContentExercise(
  language: LanguageKit,
  row: GeneratedExerciseRow,
): ContentExercise {
  const registry = language.registry;
  const spec = registry.parseSpec(row.type, row.specJson) as Record<string, unknown>;
  const concepts = Array.isArray(row.conceptsJson)
    ? (row.conceptsJson as { conceptId: string; weight: number; isPrimary: boolean }[])
    : [];
  return {
    id: row.id,
    type: row.type,
    difficulty: row.difficulty,
    lessonId: row.lessonId,
    usage: 'practice',
    variantGroup: null,
    prompt: row.prompt,
    code: row.code,
    spec,
    hints: row.hintsJson as { v: 1; levels: string[] },
    explanation: row.explanation,
    estimatedSeconds: row.estimatedSeconds,
    origin: 'generated',
    contentHash: row.contentHash,
    concepts,
    misconceptionIds: Array.isArray(row.misconceptionIdsJson)
      ? (row.misconceptionIdsJson as string[])
      : [],
    workedExampleStage: null,
    leakFingerprints: Array.isArray(row.leakFingerprintsJson)
      ? (row.leakFingerprintsJson as string[])
      : [],
  };
}

/** The exercise by ID for this learner: content.db, or the learner's verified generated one. */
export function learnerExercise(
  content: ContentAccess,
  orm: Orm,
  learnerId: string,
  id: string,
): ContentExercise | null {
  if (!id.startsWith('gen.')) return content.repo.getExercise(id);
  const row = getGeneratedExercise(orm, learnerId, id);
  if (!row || !SERVABLE.has(row.status)) return null;
  return generatedContentExercise(content.language, row);
}

/** Several exercises by ID, resolved like {@link learnerExercise}. Missing ones are omitted. */
export function learnerExercises(
  content: ContentAccess,
  orm: Orm,
  learnerId: string,
  ids: readonly string[],
): ContentExercise[] {
  const generatedIds = ids.filter((id) => id.startsWith('gen.'));
  const contentIds = ids.filter((id) => !id.startsWith('gen.'));
  const out = new Map<string, ContentExercise>();
  for (const ex of content.repo.getExercises(contentIds)) out.set(ex.id, ex);
  for (const id of generatedIds) {
    const row = getGeneratedExercise(orm, learnerId, id);
    if (row && SERVABLE.has(row.status)) {
      out.set(row.id, generatedContentExercise(content.language, row));
    }
  }
  return ids.flatMap((id) => {
    const ex = out.get(id);
    return ex ? [ex] : [];
  });
}
