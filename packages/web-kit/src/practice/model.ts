import {
  isWithheldAttempt,
  type MasteryChange,
  type MasteryStage,
  type PracticeItemView,
  type PracticeSetView,
  type SubmitAttemptResponse,
} from '@proginone/shared';

/** Stage names from the glossary (ui-ux.md 마이크로카피 원칙 6). */
export const STAGE_LABELS: Readonly<Record<MasteryStage, string>> = {
  not_started: '미학습',
  introduced: '입문',
  practicing: '연습 중',
  proficient: '숙련',
  mastered: '숙달',
};

/** `submitted`: answered in an assessment in progress (the outcome is withheld). */
export type ItemState = 'pending' | 'submitted' | 'correct' | 'retried' | 'wrong' | 'skipped';

/** SetProgress state of an item (ui-ux.md 학습 특화 컴포넌트). */
export function itemState(item: PracticeItemView): ItemState {
  if (item.status === 'skipped') return 'skipped';
  if (item.status === 'pending') return 'pending';
  if (item.lastOutcome === null) return 'submitted';
  if (item.lastOutcome === 'correct') return item.attempts > 1 ? 'retried' : 'correct';
  return 'wrong';
}

export const ITEM_STATE_LABELS: Readonly<Record<ItemState, string>> = {
  pending: '아직 풀지 않음',
  submitted: '제출함',
  correct: '정답',
  retried: '다시 풀어 정답',
  wrong: '정답 아님',
  skipped: '건너뜀',
};

/** Folds an attempt response into the cached set view. */
export function applyAttemptToSet(
  set: PracticeSetView,
  res: SubmitAttemptResponse,
): PracticeSetView {
  const outcome = isWithheldAttempt(res) ? null : res.attempt.outcome;
  return {
    ...set,
    status: res.set.status,
    progress: res.set.progress,
    nextItemId: res.set.nextItemId,
    result: res.set.result ?? set.result,
    completedAt: res.set.status === 'completed' ? (set.completedAt ?? Date.now()) : set.completedAt,
    items: set.items.map((item) =>
      item.id === res.item.id
        ? {
            ...item,
            status: res.item.status,
            attempts: res.item.attempts,
            lastOutcome: res.attempt.engineApplied ? outcome : item.lastOutcome,
          }
        : item,
    ),
  };
}

/** Index of the next pending item after `from` (wrapping), or null when none is left. */
export function nextPendingIndex(set: PracticeSetView, from: number): number | null {
  const n = set.items.length;
  for (let step = 1; step <= n; step++) {
    const i = (from + step) % n;
    if (set.items[i]?.status === 'pending') return i;
  }
  return null;
}

/** First `before` and last `after` per concept over the session's attempts. */
export function mergeMasteryChanges(changes: readonly MasteryChange[]): MasteryChange[] {
  const merged = new Map<string, MasteryChange>();
  for (const change of changes) {
    const first = merged.get(change.conceptId);
    merged.set(
      change.conceptId,
      first
        ? { ...change, scoreBefore: first.scoreBefore, stageBefore: first.stageBefore }
        : change,
    );
  }
  return [...merged.values()];
}
