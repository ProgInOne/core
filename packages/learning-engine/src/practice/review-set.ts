import type { EngineConfig, EngineDeps } from '../config.ts';
import type { ReviewQueueEntry } from '../memory/review-queue.ts';
import type { ConceptId, ConceptState } from '../types.ts';
import { clamp } from '../util/math.ts';
import { tieBreakKeys } from '../util/rng.ts';
import { DAY_MS } from '../util/time.ts';
import type {
  ExerciseCandidate,
  PlannedItem,
  SelectFactors,
  SelectionContext,
} from './candidates.ts';
import { plan, primaryConceptOf, recentTypesOf, scoreCandidate } from './candidates.ts';
import type { InsufficientCandidates } from './lesson-set.ts';
import { interleave } from './order.ts';

export interface ReviewSetConcept {
  readonly conceptId: ConceptId;
  /** Module of the concept (`concepts.course_id` → module of `introduced_in_lesson_id`). */
  readonly moduleId: string;
  readonly state: ConceptState;
}

export interface ReviewSetRequest extends SelectionContext {
  /** `due` entries of {@link buildReviewQueue} (already within today's budget). */
  readonly entries: readonly ReviewQueueEntry[];
  readonly concepts: readonly ReviewSetConcept[];
  /** Candidates whose primary concept is one of the entries' concepts. */
  readonly candidates: readonly ExerciseCandidate[];
  /** Seeds tie-breaking and interleaving; use the practice set ID. */
  readonly seed: string;
}

export interface ReviewSet {
  readonly items: readonly PlannedItem[];
  readonly rationale: {
    readonly insufficientCandidates: readonly InsufficientCandidates[];
    readonly estimatedSeconds: number;
  };
}

/**
 * Builds a review set (learning-engine.md#복습-세트): per due concept one item (two after
 * `again` or below effective 60), target difficulty `clamp(maxDifficultyCorrect, 2, 4)`.
 * Variant groups served within `review.repeatBlockDays` are skipped when another candidate
 * exists; candidates are ordered oldest-served (unseen first) before difficulty fit so a concept
 * with one hard exercise rotates through its other exercises instead of repeating it. Finally
 * items are interleaved so the same concept never repeats back to back and a module appears at
 * most twice in a row. Review sets have no pass rule.
 */
export function buildReviewSet(deps: EngineDeps, input: ReviewSetRequest): ReviewSet {
  const { config } = deps;
  const byId = new Map(input.concepts.map((c) => [c.conceptId, c]));
  const tieBreak = tieBreakKeys(
    input.seed,
    input.candidates.map((c) => c.id),
  );
  const used = new Set<string>();
  const picked: PlannedItem[] = [];
  const insufficientCandidates: InsufficientCandidates[] = [];

  for (const entry of input.entries) {
    const concept = byId.get(entry.conceptId);
    const target = clamp(
      concept?.state.mastery.maxDifficultyCorrect ?? 0,
      config.review.minDifficulty,
      config.review.maxDifficulty,
    );
    const recent = recentTypesOf(config, concept?.state);
    let planned = 0;
    for (let n = 0; n < entry.itemCount; n++) {
      const pool = input.candidates.filter(
        (c) => primaryConceptOf(c) === entry.conceptId && !used.has(c.variantGroupKey),
      );
      const best = pickReviewCandidate(config, pool, {
        targetDifficulty: target,
        inRange: (c) =>
          c.difficulty >= config.review.minDifficulty &&
          c.difficulty <= config.review.maxDifficulty,
        recentTypes: recent,
        context: input,
        tieBreak,
      });
      if (best === null) break;
      used.add(best.candidate.variantGroupKey);
      recent.push(best.candidate.type);
      picked.push(
        plan(
          best.candidate,
          best.scored,
          n === 0 ? 'review_due' : 'review_reinforce',
          entry.conceptId,
          null,
        ),
      );
      planned += 1;
    }
    if (planned < entry.itemCount) {
      insufficientCandidates.push({
        conceptId: entry.conceptId,
        requested: entry.itemCount,
        available: planned,
      });
    }
  }

  const ordered = interleave(
    picked,
    (item) => ({
      concept: item.targetConceptId,
      module: byId.get(item.targetConceptId)?.moduleId ?? '',
    }),
    (item) => tieBreak.get(item.exerciseId) ?? 0,
  ).map((item, position) => ({ ...item, position }));

  return {
    items: ordered,
    rationale: {
      insufficientCandidates,
      estimatedSeconds: ordered.reduce((sum, item) => sum + item.estimatedSeconds, 0),
    },
  };
}

interface ReviewChoice {
  readonly candidate: ExerciseCandidate;
  readonly scored: { readonly score: number; readonly factors: SelectFactors };
  readonly lastSeen: number;
  readonly inRange: boolean;
  readonly repeatExercise: boolean;
}

/**
 * Picks a review candidate: skip variant groups served within `repeatBlockDays` when another
 * candidate exists, then prefer the group served longest ago (never-served first), an exercise
 * the learner has not answered yet, an in-range difficulty, the usual selection score, and the
 * seeded tie-break. Difficulty target only breaks ties between equally stale candidates, so a
 * single hard exercise cannot crowd out the rest of the concept's pool (D-009, D-105).
 */
function pickReviewCandidate(
  config: EngineConfig,
  pool: readonly ExerciseCandidate[],
  input: {
    readonly targetDifficulty: number;
    readonly inRange: (candidate: ExerciseCandidate) => boolean;
    readonly recentTypes: readonly string[];
    readonly context: SelectionContext;
    readonly tieBreak: ReadonlyMap<string, number>;
  },
): ReviewChoice | null {
  if (pool.length === 0) return null;
  const cutoff = input.context.now - config.review.repeatBlockDays * DAY_MS;
  const lastSeenOf = (candidate: ExerciseCandidate) =>
    input.context.lastSeenAtByGroup[candidate.variantGroupKey] ?? Number.NEGATIVE_INFINITY;
  const notRecent = pool.filter((candidate) => {
    const seen = input.context.lastSeenAtByGroup[candidate.variantGroupKey];
    return seen === undefined || seen <= cutoff;
  });
  const candidates = notRecent.length > 0 ? notRecent : pool;
  let best: ReviewChoice | null = null;
  for (const candidate of candidates) {
    const choice: ReviewChoice = {
      candidate,
      scored: scoreCandidate(config, candidate, {
        targetDifficulty: input.targetDifficulty,
        recentTypes: input.recentTypes,
        context: input.context,
      }),
      lastSeen: lastSeenOf(candidate),
      inRange: input.inRange(candidate),
      repeatExercise: input.context.seenExerciseIds?.has(candidate.id) === true,
    };
    if (best === null || betterReviewChoice(choice, best, input.tieBreak)) best = choice;
  }
  return best;
}

function betterReviewChoice(
  a: ReviewChoice,
  b: ReviewChoice,
  tieBreak: ReadonlyMap<string, number>,
): boolean {
  if (a.lastSeen !== b.lastSeen) return a.lastSeen < b.lastSeen;
  if (a.repeatExercise !== b.repeatExercise) return !a.repeatExercise;
  if (a.inRange !== b.inRange) return a.inRange;
  if (a.scored.score !== b.scored.score) return a.scored.score > b.scored.score;
  const ka = tieBreak.get(a.candidate.id) ?? 0;
  const kb = tieBreak.get(b.candidate.id) ?? 0;
  if (ka !== kb) return ka < kb;
  return a.candidate.id < b.candidate.id;
}
