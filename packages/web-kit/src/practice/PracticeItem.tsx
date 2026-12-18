import {
  ConfidencePicker,
  FeedbackBanner,
  HintLadder,
  useExerciseShortcuts,
  type Confidence,
} from '@proginone/exercise-ui';
import {
  SETTINGS_DEFAULTS,
  isWithheldAttempt,
  type AssessmentAttemptResponse,
  type AttemptResponse,
  type CodeDraft,
  type ExerciseView,
  type OpenedHint,
  type PracticeItemView,
  type PracticeSetView,
  type Remediation,
  type SolutionResponse,
  type SubmitAttemptResponse,
} from '@proginone/shared';
import { Badge, Button, ErrorState, Skeleton } from '@proginone/ui';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Lock, PenLine, RotateCcw, SkipForward } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { ApiRequestError } from '../api/client.ts';
import {
  exerciseQuery,
  openHint,
  submitAttempt,
  useSettings,
  viewSolution,
} from '../api/queries.ts';
import {
  loadLocalDraft,
  pickDraft,
  useDraftSaver,
  useServerExerciseDraft,
} from '../drafts/drafts.ts';
import { useActiveTime } from './hooks.ts';
import { tutorCodeFiles } from './tutor-code.ts';
import { Markdown } from './Markdown.tsx';
import {
  runOf,
  useTypeLabel,
  useWebLanguage,
  type ItemRuntime,
  type ItemRuntimeInput,
  type KitExercise,
  type WebRun,
} from '../language/language.tsx';
import {
  ExerciseCode,
  feedbackResultOf,
  MasteryChangeList,
  ReportButton,
  SolutionContent,
} from './parts.tsx';
import {
  adaptationNote,
  addedItemLabel,
  MisconceptionProgress,
  RemediationCard,
  remediationWhy,
} from './Relearning.tsx';
import { AiHint } from '../tutor/AiHint.tsx';
import { AiMistakeExplanation } from '../tutor/AiMistakeExplanation.tsx';
import { SELECTABLE_ATTR } from '../tutor/selection.ts';
import { useSuggestHelp, useTutorScope } from '../tutor/TutorContext.tsx';

export interface PracticeItemProps {
  set: PracticeSetView;
  item: PracticeItemView;
  /** 0-based position in the set. */
  index: number;
  /** Review sets hide the concept until the answer is graded (interleaving, ui-ux.md 복습 화면). */
  hideConceptUntilGraded: boolean;
  /** Move focus to the prompt heading on mount (problem change, ui-ux.md 포커스 관리). */
  autoFocus?: boolean;
  /** Ask for confidence on submission (setting, default on). */
  askConfidence?: boolean;
  /** Assessment items answer with the withheld shape (no outcome until the set ends). */
  onAnswered: (res: SubmitAttemptResponse) => void;
  onNavigate: (index: number) => void;
  /** Next pending item after this one, or null when every other item is answered. */
  nextPending: number | null;
  onShowSummary: () => void;
  /** Session heading for the tutor drawer header, e.g. "첫 프로그램 연습". */
  contextTitle?: string;
  /** Relearning suggestion to show above the problem (ui-ux.md 재학습 유도). */
  remediation?: Remediation | null;
  onFollowRemediation?: () => void;
  onDismissRemediation?: () => void;
  /** Records a skip (`POST …/skip`); without it "건너뛰기" only moves on. */
  onSkip?: () => Promise<void>;
  /** Worked example stage of an appended item ("풀이 예제 1/3"). */
  workedExample?: { stage: number; of: number } | null;
}

/** One practice set item: the exercise, submission, feedback and hints (ui-ux.md 실습 모드). */
export function PracticeItem(props: PracticeItemProps) {
  const { exercises } = useWebLanguage().kit;
  const query = useQuery(exerciseQuery(props.item.exerciseId, props.item.id));
  // Code exercises wait for the server draft too (FR-CODE-06): the editor starts from it.
  const isCode = query.data !== undefined && exercises.codeTypes.has(query.data.type);
  const serverDraft = useServerExerciseDraft(props.item.exerciseId, isCode);
  if (query.isPending || !serverDraft.ready) return <Skeleton variant="card" height={360} />;
  if (query.isError) {
    const e = query.error instanceof ApiRequestError ? query.error : null;
    return (
      <ErrorState
        variant="panel"
        title="문제를 불러오지 못했어요"
        description={e?.message ?? '잠시 후 다시 시도해 주세요.'}
        code={e?.code ?? 'INTERNAL'}
        action={<Button onClick={() => void query.refetch()}>다시 시도</Button>}
      />
    );
  }
  const exercise = exercises.parsePublicSpec(query.data.type, query.data.publicSpec);
  if (!exercise) {
    return (
      <ErrorState
        variant="panel"
        title="이 문제를 표시할 수 없어요"
        description="이 버전에서 지원하지 않는 문제 형식이에요. 건너뛰고 다음 문제를 풀어 주세요."
        code="EXERCISE_UNSUPPORTED"
      />
    );
  }
  return (
    <ItemWorkspace
      {...props}
      view={query.data}
      exercise={exercise}
      serverDraft={serverDraft.draft}
    />
  );
}

/** A failure to show under the item; the runner's own failures only happen with `client` runs. */
function errorText(e: unknown, run: WebRun['kind']): string {
  if (e instanceof ApiRequestError) return e.message;
  return run === 'client'
    ? '실행 환경을 준비하지 못했어요. 잠시 후 다시 시도해 주세요.'
    : '요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.';
}

/** `server` runs: no runner state in the item (the renderer runs what it needs). */
const NO_RUNTIME: ItemRuntime = {
  rendererProps: {},
  beforeSubmit: () => Promise.resolve({}),
  reset: () => undefined,
  note: null,
  tutor: { code: () => null, run: () => null, hasRun: false },
};

/**
 * The language's runner state of one item. The run kind is fixed for an item (the session keys
 * `PracticeItem` by item id), so the hook is called on every render or never.
 */
function useItemRuntime(run: WebRun, input: ItemRuntimeInput): ItemRuntime {
  if (run.kind === 'client') return run.useItemRuntime(input);
  return run.useItemRuntime ? run.useItemRuntime(input) : NO_RUNTIME;
}

function ItemWorkspace({
  set,
  item,
  index,
  hideConceptUntilGraded,
  autoFocus = false,
  askConfidence = true,
  onAnswered,
  onNavigate,
  nextPending,
  onShowSummary,
  contextTitle,
  remediation = null,
  onFollowRemediation,
  onDismissRemediation,
  onSkip,
  workedExample = null,
  view,
  exercise,
  serverDraft,
}: PracticeItemProps & {
  view: ExerciseView;
  exercise: KitExercise;
  serverDraft: CodeDraft | null;
}) {
  const { kit } = useWebLanguage();
  const { exercises } = kit;
  const run = runOf(kit.run, view.type, view.publicSpec);
  const typeLabel = useTypeLabel();
  const promptId = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const isCode = exercises.codeTypes.has(exercise.typeId);
  // The tutor sees the code of a code exercise; with `client` runs also the last run, and a
  // failed run is the reason a submission was not recorded.
  const tutorSeesCode = isCode;
  const notRecordedReason = run.kind === 'client' ? '실행 환경 문제로 ' : '';
  const draftTarget = { kind: 'exercise', exerciseId: view.id } as const;
  // The newest draft written in this item: browser, server, or one in the app's older format. A
  // review of the same exercise in another item starts from the starter code.
  const [answer, setAnswer] = useState<unknown>(() => {
    const draft = isCode
      ? pickDraft(
          [
            loadLocalDraft(draftTarget),
            serverDraft,
            exercises.loadLegacyDraft?.({ setId: set.id, itemId: item.id }) ?? null,
          ],
          item.id,
        )
      : null;
    return draft ? exercises.answerFromDraft(draft.files) : exercises.initialAnswer(exercise);
  });
  const drafts = useDraftSaver(draftTarget, item.id);
  const [result, setResult] = useState<AttemptResponse | null>(null);
  // An assessment in progress: hints, the solution and the tutor are locked, each item takes one
  // submission and its result is withheld until the end (learning-engine.md#단원-평가-세트).
  const assessment = set.kind === 'assessment' && set.status === 'active';
  const [submitted, setSubmitted] = useState<AssessmentAttemptResponse | null>(null);
  const [confidence, setConfidence] = useState<Confidence | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hints, setHints] = useState<OpenedHint[]>(view.openedHints);
  const [hintPending, setHintPending] = useState(false);
  const [solution, setSolution] = useState<SolutionResponse | null>(null);
  const [attemptsHere, setAttemptsHere] = useState(item.attempts);
  const timing = useActiveTime();
  // 설정 > 학습 방식 (D-047). Defaults until the settings arrive.
  const settings = useSettings().data ?? SETTINGS_DEFAULTS;

  const graded = result !== null || submitted !== null;
  const runtime = useItemRuntime(run, {
    view,
    exercise,
    answer,
    graded,
    submitting,
    onError: (e) => {
      setError(errorText(e, run.kind));
    },
    clearError: () => {
      setError(null);
    },
  });

  // What the tutor sees about this item: read when a question or AI hint is sent.
  const work = useRef({ answer, runtime, result });
  useEffect(() => {
    work.current = { answer, runtime, result };
  });
  const tutorCode = () => {
    if (!tutorSeesCode) return null;
    return (
      work.current.runtime.tutor.code() ?? tutorCodeFiles(exercises.draftFiles(work.current.answer))
    );
  };
  const tutorRun = () =>
    work.current.runtime.tutor.run(
      (work.current.result ? feedbackResultOf(work.current.result).checkResults : null) ?? null,
    );
  useTutorScope(
    assessment
      ? null
      : {
          scopeType: 'exercise',
          scopeId: view.id,
          title: `${contextTitle ?? '연습'} · 문제 ${index + 1}`,
          lessonId: view.lessonId ?? undefined,
          exerciseId: view.id,
          practiceSetItemId: item.id,
          getCode: tutorCode,
          getRun: tutorRun,
          hasCode: tutorSeesCode,
          hasRun: runtime.tutor.hasRun,
          lastIncorrect: result !== null && result.attempt.outcome !== 'correct',
        },
  );

  // 선제 제안 (D-010, D-051): repeated failure (a relearning suggestion) or a confident wrong answer
  // marks the tutor button. Off with 설정 > 학습 방식 > 튜터 선제 제안; never in an assessment.
  const suggestHelp = useSuggestHelp();
  const proactive = settings['tutor.proactiveSuggestions'] && !assessment;
  useEffect(() => {
    if (remediation && proactive) suggestHelp();
  }, [remediation, proactive, suggestHelp]);

  // Problem change: focus the prompt heading (ui-ux.md 포커스 관리).
  useEffect(() => {
    if (autoFocus) headingRef.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- on mount only
  }, []);
  const [skipping, setSkipping] = useState(false);
  const added = addedItemLabel(item.reason);

  const setOpen = (result?.set.status ?? submitted?.set.status ?? set.status) === 'active';
  /** Revisiting an assessment item answered earlier: nothing to show or resubmit. */
  const alreadySubmitted = assessment && submitted === null && item.status !== 'pending';
  const ready = exercises.isAnswerReady(exercise, answer);
  // Test-graded exercises ask for confidence on the first submission only.
  const ask = askConfidence && settings['practice.askConfidence'] && !(isCode && attemptsHere > 0);
  // `hints.policy: 'after-attempt'`: the first hint waits for one submission here (the server
  // enforces it too). The easier relearning item opens hint 1 by itself, so it is exempt.
  const hintsWaitForTry =
    settings['hints.policy'] === 'after-attempt' &&
    attemptsHere === 0 &&
    hints.length === 0 &&
    item.reason !== 'remedial_easier';

  const changeAnswer = (next: unknown) => {
    setAnswer(next);
    const files = isCode ? exercises.draftFiles(next) : null;
    if (files) drafts.save(files);
  };

  const submit = async (choice: Confidence | null) => {
    if (graded || submitting || set.status !== 'active') return;
    if (!ready) return;
    setSubmitting(true);
    setError(null);
    try {
      // `server` runs grade on the server: never ask the browser runtime to run before submit.
      const runResult =
        run.kind === 'client' ? (await runtime.beforeSubmit(answer)).runResult : undefined;
      const res = await submitAttempt({
        practiceSetItemId: item.id,
        exerciseId: view.id,
        answer,
        ...(runResult === undefined ? {} : { runResult }),
        confidence: choice,
        startedAt: timing.startedAt,
        activeMs: timing.readActiveMs(),
      });
      setAttemptsHere(res.item.attempts);
      if (isWithheldAttempt(res)) {
        if (res.attempt.engineApplied) setSubmitted(res);
        else setError(`${notRecordedReason}이번 제출은 기록하지 않았어요. 다시 제출해 주세요.`);
        onAnswered(res);
        return;
      }
      setResult(res);
      setConfidence(choice);
      if (proactive && choice === 'sure' && res.attempt.outcome !== 'correct') suggestHelp();
      onAnswered(res);
      runtime.afterGraded?.();
    } catch (e) {
      setError(errorText(e, run.kind));
    } finally {
      setSubmitting(false);
    }
  };

  const retry = () => {
    setResult(null);
    setConfidence(null);
    runtime.reset();
    headingRef.current?.focus();
  };

  const revealHint = async () => {
    if (assessment || hintsWaitForTry || hintPending || hints.length >= view.hintCount) return;
    setHintPending(true);
    try {
      const res = await openHint(view.id, item.id);
      setHints((h) => [...h, { level: res.level, text: res.text }]);
    } catch (e) {
      setError(errorText(e, run.kind));
    } finally {
      setHintPending(false);
    }
  };

  // An easier relearning item opens hint 1 by itself (learning-engine.md 재학습 규칙).
  const autoHint = useRef(
    item.reason === 'remedial_easier' && item.status === 'pending' && view.openedHints.length === 0,
  );
  useEffect(() => {
    if (!autoHint.current) return;
    autoHint.current = false;
    void revealHint();
  });

  const revealSolution = async () => {
    if (assessment) return;
    try {
      setSolution(await viewSolution(view.id, item.id));
    } catch (e) {
      setError(errorText(e, run.kind));
    }
  };

  useExerciseShortcuts({
    ...(graded || alreadySubmitted ? {} : { onSubmit: () => void submit(ask ? 'sure' : null) }),
    ...(runtime.onRunShortcut ? { onRun: runtime.onRunShortcut } : {}),
    ...(assessment ? {} : { onNextHint: () => void revealHint() }),
  });

  // An assessment does not name the concept of an item until the end (it would be a hint).
  const conceptShown = !assessment && (!hideConceptUntilGraded || result !== null);
  const goNext = () => {
    if (nextPending === null) onShowSummary();
    else onNavigate(nextPending);
  };
  const setDone = !setOpen;
  /** An open set with nothing pending: the last answer was wrong and the result not asked for. */
  const allDone =
    set.status === 'active' && !assessment && set.items.every((i) => i.status !== 'pending');

  const actions: ReactNode = result !== null && (
    <>
      {result.attempt.outcome !== 'correct' && setOpen && (
        <Button icon={<RotateCcw size={16} aria-hidden="true" />} onClick={retry}>
          다시 풀기
        </Button>
      )}
      {setDone ? (
        <Button variant="primary" onClick={onShowSummary}>
          결과 보기
        </Button>
      ) : (
        <Button
          variant={result.attempt.outcome === 'correct' ? 'primary' : 'secondary'}
          icon={<ArrowRight size={16} aria-hidden="true" />}
          onClick={goNext}
        >
          {nextPending === null ? '결과 보기' : '다음 문제'}
        </Button>
      )}
    </>
  );

  const problem = (
    <div className="practice-problem">
      {/* Announced without moving focus; the card itself is not a live region. */}
      <p className="sr-only" aria-live="polite">
        {remediation ? `잠깐 쉬어가요. ${remediationWhy(remediation)}` : ''}
      </p>
      {remediation && (
        <RemediationCard
          remediation={remediation}
          showTutorBadge={settings['tutor.proactiveSuggestions']}
          onGo={() => onFollowRemediation?.()}
          onDismiss={() => onDismissRemediation?.()}
        />
      )}
      <header className="practice-problem__meta">
        <h2 ref={headingRef} tabIndex={-1} className="practice-problem__title" id={promptId}>
          문제 {index + 1}
          <span className="sr-only"> / {set.items.length}</span>
        </h2>
        <span className="text-fg-secondary type-small">{typeLabel(exercise.typeId)}</span>
        {view.writing && (
          // 작성형 (D-084): the learner writes the code from an empty starter.
          <Badge variant="brand" icon={<PenLine size={12} />}>
            직접 작성
          </Badge>
        )}
        <span className="text-fg-tertiary type-small" title={`난이도 L${view.difficulty}`}>
          L{view.difficulty}
        </span>
        {conceptShown && item.targetConcept && (
          <Badge variant="neutral">개념: {item.targetConcept.title}</Badge>
        )}
        {added && (
          <Badge variant="brand">
            {workedExample
              ? `단계적 풀이 예제 ${String(workedExample.stage)}/${String(workedExample.of)}`
              : added}
          </Badge>
        )}
      </header>
      <div className="practice-problem__prompt">
        <Markdown text={view.prompt} />
      </div>
      {!exercises.codeInSpec.has(exercise.typeId) && <ExerciseCode view={view} />}
    </div>
  );

  const renderer = (
    <exercises.Renderer
      exercise={exercise}
      value={answer}
      onChange={changeAnswer}
      disabled={graded || submitting}
      labelledBy={promptId}
      autocomplete={settings['editor.autocomplete']}
      {...(result ? { feedback: feedbackResultOf(result).feedback } : {})}
      checkResults={(result ? feedbackResultOf(result).checkResults : undefined) ?? null}
      {...(drafts.statusText === undefined ? {} : { saveStatus: drafts.statusText })}
      {...runtime.rendererProps}
    />
  );

  const runNote = runtime.note;

  const response = (
    <div className="practice-response">
      {!graded && allDone && (
        <div className="practice-closed" role="note">
          <p>모든 문제에 답했어요. 다시 풀어 보거나 결과를 볼 수 있어요.</p>
          <Button variant="secondary" onClick={onShowSummary}>
            결과 보기
          </Button>
        </div>
      )}
      {!graded && set.status !== 'active' && (
        <div className="practice-closed">
          <p>이 연습 세트는 이미 끝났어요.</p>
          <Button variant="primary" onClick={onShowSummary}>
            결과 보기
          </Button>
        </div>
      )}
      {submitted && (
        <div className="assessment-submitted" role="status">
          <p className="m-0">제출했어요. 정답과 해설은 평가가 끝나면 한꺼번에 보여 줘요.</p>
          {setOpen && nextPending !== null ? (
            <Button
              variant="primary"
              icon={<ArrowRight size={16} aria-hidden="true" />}
              onClick={goNext}
            >
              다음 문제
            </Button>
          ) : (
            <Button variant="primary" onClick={onShowSummary}>
              평가 결과 보기
            </Button>
          )}
        </div>
      )}
      {alreadySubmitted && (
        <p className="assessment-submitted m-0" role="note">
          <Lock size={14} aria-hidden="true" />
          이미 제출한 문항이에요. 답과 결과는 평가가 끝나면 볼 수 있어요.
        </p>
      )}
      {!graded && !alreadySubmitted && set.status === 'active' && (
        <ConfidencePicker
          onSubmit={(c) => void submit(c)}
          askConfidence={ask}
          disabledReason={ready ? null : exercises.notReadyReason(exercise)}
          submitting={submitting}
        />
      )}
      {error && (
        <p role="alert" className="practice-error">
          {error}
        </p>
      )}
      {runNote && !graded && isCode && <p className="text-fg-secondary type-small">{runNote}</p>}
      <FeedbackBanner
        result={result ? feedbackResultOf(result) : null}
        confidence={confidence}
        {...(exercises.checkLabels ? { checkLabels: exercises.checkLabels } : {})}
        misconceptions={(result?.grade.misconceptions ?? []).map((m) => ({
          id: m.id,
          name: m.title,
        }))}
        {...(result ? { explanation: <Markdown text={result.grade.explanation} /> } : {})}
        actions={actions}
      />
      {result && !result.attempt.correct && result.attempt.engineApplied && (
        <AiMistakeExplanation key={result.attempt.id} attemptId={result.attempt.id} />
      )}
      {result && <MasteryChangeList changes={result.masteryChanges} />}
      {result && <MisconceptionProgress changes={result.misconceptionChanges} />}
      {result && adaptationNote(result.adaptations) && (
        <p className="text-fg-secondary type-small">{adaptationNote(result.adaptations)}</p>
      )}
      {result && !result.attempt.engineApplied && (
        <p className="text-fg-secondary type-small">
          {notRecordedReason}이번 제출은 기록에 반영하지 않았어요. 다시 제출해 주세요.
        </p>
      )}
      {view.hintCount > 0 && !alreadySubmitted && (
        <HintLadder
          locked={assessment || hintsWaitForTry}
          {...(hintsWaitForTry ? { lockedReason: '한 번 답을 제출해 본 뒤에 열려요' } : {})}
          hints={Array.from({ length: view.hintCount }, (_, i) => hints[i]?.text ?? '')}
          revealed={hints.length}
          onReveal={() => void revealHint()}
          onRevealAnswer={() => void revealSolution()}
          answerRevealed={solution !== null}
          answer={
            solution && (
              <>
                <SolutionContent solution={solution.solution} />
                <Markdown text={solution.explanation} />
              </>
            )
          }
          pending={hintPending}
          afterHints={
            !assessment && (
              <AiHint
                exerciseId={view.id}
                level={hints.length}
                request={() => {
                  const code = tutorCode();
                  const lastRun = tutorRun();
                  return {
                    practiceSetItemId: item.id,
                    ...(code ? { currentCode: code } : {}),
                    ...(lastRun ? { lastRunResult: lastRun } : {}),
                    ...(!tutorSeesCode && work.current.answer !== null
                      ? { lastAnswer: JSON.stringify(work.current.answer).slice(0, 2_000) }
                      : {}),
                  };
                }}
              />
            )
          }
        />
      )}
      <footer className="practice-item-footer">
        <ReportButton exerciseId={view.id} />
        <div className="flex gap-2">
          {index > 0 && (
            <Button
              variant="ghost"
              size="sm"
              icon={<ArrowLeft size={14} aria-hidden="true" />}
              onClick={() => {
                onNavigate(index - 1);
              }}
            >
              이전 문제
            </Button>
          )}
          {!graded &&
            item.status === 'pending' &&
            setOpen &&
            (onSkip !== undefined || nextPending !== null) && (
              <Button
                variant="ghost"
                size="sm"
                loading={skipping}
                icon={<SkipForward size={14} aria-hidden="true" />}
                onClick={() => {
                  if (!onSkip) {
                    if (nextPending !== null) onNavigate(nextPending);
                    return;
                  }
                  setSkipping(true);
                  void onSkip().finally(() => {
                    setSkipping(false);
                  });
                }}
              >
                건너뛰기
              </Button>
            )}
          {!graded && item.status !== 'pending' && index < set.items.length - 1 && (
            <Button
              variant="ghost"
              size="sm"
              icon={<ArrowRight size={14} aria-hidden="true" />}
              onClick={() => {
                onNavigate(index + 1);
              }}
            >
              다음 문제
            </Button>
          )}
        </div>
      </footer>
    </div>
  );

  if (alreadySubmitted) {
    return (
      <div className="practice-layout practice-layout--single" data-exercise-id={view.id}>
        {problem}
        {response}
      </div>
    );
  }

  const { CodeItemLayout } = kit;
  if (isCode && CodeItemLayout) {
    return (
      <CodeItemLayout
        {...{ [SELECTABLE_ATTR]: '' }}
        typeId={exercise.typeId}
        className="practice-layout practice-layout--code"
        data-type={exercise.typeId}
        data-exercise-id={view.id}
        problem={
          <>
            {problem}
            {response}
          </>
        }
        work={renderer}
      />
    );
  }
  return (
    <div
      {...{ [SELECTABLE_ATTR]: '' }}
      className="practice-layout practice-layout--single"
      data-type={exercise.typeId}
      data-exercise-id={view.id}
    >
      {problem}
      {renderer}
      {response}
    </div>
  );
}
