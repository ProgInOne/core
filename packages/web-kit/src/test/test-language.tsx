import {
  ChoiceRenderer,
  CHOICE_TYPE_IDS,
  choiceInitialAnswer,
  choiceNotReadyReason,
  isChoiceAnswerReady,
  isChoiceType,
  parseChoicePublicSpec,
  type ChoiceAnswerByType,
  type ChoiceExercise,
  type ChoiceTypeId,
} from '@proginone/exercise-ui';
import type { CodeDraftFile } from '@proginone/shared';
import { useState } from 'react';
import type {
  ItemRuntime,
  ItemRuntimeInput,
  KitExercise,
  KitRendererProps,
  WebLanguageKit,
  WebRun,
} from '../language/language.tsx';

// The language of the package tests: the common choice types, plus `demo_code`, a code type of
// a made-up language `demo` (answer `{ files }` with one `main.demo`), so the shared screens can
// be tested with drafts, the confidence rule and a `client` run without a real language.

const DEMO_PATH = 'main.demo';

interface DemoCodeExercise {
  typeId: 'demo_code';
  spec: { starter: string };
}
type TestExercise = ChoiceExercise | DemoCodeExercise;
interface DemoCodeAnswer {
  files: CodeDraftFile[];
}

const isDemo = (e: KitExercise): e is DemoCodeExercise => e.typeId === 'demo_code';
const codeOf = (answer: unknown): string | null => {
  const files = (answer as Partial<DemoCodeAnswer> | null)?.files;
  return Array.isArray(files) ? (files[0]?.content ?? '') : null;
};

function parsePublicSpec(typeId: string, spec: unknown): TestExercise | null {
  if (isChoiceType(typeId)) return parseChoicePublicSpec(typeId, spec);
  if (typeId !== 'demo_code' || !spec || typeof spec !== 'object') return null;
  const starter = (spec as { starter?: unknown }).starter;
  return typeof starter === 'string' ? { typeId, spec: { starter } } : null;
}

/** `demo_code`: one text area; runtime props show a run button and the last run. */
function DemoCodeRenderer({
  value,
  onChange,
  disabled,
  labelledBy,
  saveStatus,
  ...rest
}: KitRendererProps) {
  const onRun = rest['onRun'] as (() => void) | undefined;
  const ran = rest['ran'] as string | undefined;
  return (
    <div>
      <textarea
        aria-label="코드"
        {...(labelledBy ? { 'aria-describedby': labelledBy } : {})}
        disabled={disabled}
        value={codeOf(value) ?? ''}
        onChange={(e) => {
          onChange({ files: [{ path: DEMO_PATH, content: e.target.value }] });
        }}
      />
      {saveStatus && <p>{saveStatus}</p>}
      {onRun && (
        <button type="button" onClick={onRun}>
          실행
        </button>
      )}
      {ran && <output>{ran}</output>}
    </div>
  );
}

function TestRenderer(props: KitRendererProps) {
  const { exercise, value, onChange, disabled, labelledBy } = props;
  if (isDemo(exercise)) return <DemoCodeRenderer {...props} />;
  return (
    <ChoiceRenderer
      exercise={exercise as ChoiceExercise}
      value={value as ChoiceAnswerByType[ChoiceTypeId]}
      onChange={onChange}
      {...(disabled === undefined ? {} : { disabled })}
      {...(labelledBy === undefined ? {} : { labelledBy })}
    />
  );
}

/** A language of the choice types and `demo_code`, with a code language `demo` (fences `demo`). */
export const TEST_LANGUAGE: WebLanguageKit = {
  exercises: {
    typeLabels: {
      mcq_single: '객관식',
      mcq_multi: '복수 선택',
      true_false: '참/거짓',
      demo_code: '코드 작성',
    },
    parsePublicSpec,
    initialAnswer: (e) =>
      isDemo(e)
        ? { files: [{ path: DEMO_PATH, content: e.spec.starter }] }
        : choiceInitialAnswer(e as ChoiceExercise),
    isAnswerReady: (e, answer) =>
      isDemo(e)
        ? (codeOf(answer) ?? '').trim() !== ''
        : isChoiceAnswerReady(e as ChoiceExercise, answer as ChoiceAnswerByType[ChoiceTypeId]),
    notReadyReason: (e) =>
      isDemo(e) ? '코드를 작성해 주세요' : choiceNotReadyReason(e as ChoiceExercise),
    Renderer: TestRenderer,
    codeTypes: new Set(['demo_code']),
    inlineTypes: new Set(CHOICE_TYPE_IDS),
    codeInSpec: new Set(),
    draftFiles: (answer) => {
      const code = codeOf(answer);
      return code === null ? null : [{ path: DEMO_PATH, content: code }];
    },
    answerFromDraft: (files) => ({ files: [...files] }),
  },
  run: { kind: 'server' },
  codeLanguage: {
    keyOf: (courseLang) => (courseLang === 'demo' ? 'demo' : null),
    fenceKey: (lang) => (lang === 'demo' ? 'demo' : null),
    courseLabels: { demo: 'Demo' },
  },
};

/**
 * A `client` run for tests: "실행" records a run of the current code, grading sends it as
 * `runResult`, and the tutor sees the code and the last run.
 */
function useTestRuntime(input: ItemRuntimeInput): ItemRuntime {
  const [ran, setRan] = useState<string | null>(null);
  const code = codeOf(input.answer);
  const canRun = isDemo(input.exercise) && input.view.requiresRun;
  const run = () => {
    setRan(code ?? '');
  };
  return {
    rendererProps: canRun ? { onRun: run, ...(ran === null ? {} : { ran: `실행함: ${ran}` }) } : {},
    beforeSubmit: (answer) => {
      if (!canRun) return Promise.resolve({});
      const submitted = codeOf(answer) ?? '';
      setRan(submitted);
      return Promise.resolve({ runResult: { status: 'ok', code: submitted } });
    },
    reset: () => {
      setRan(null);
    },
    note: ran === null ? null : '실행을 마쳤어요.',
    onRunShortcut: canRun ? run : undefined,
    tutor: {
      code: () => (code === null ? null : { [DEMO_PATH]: code }),
      run: (checks) =>
        ran === null
          ? null
          : {
              status: 'ok',
              console: [ran],
              error: null,
              failedChecks: (checks ?? [])
                .filter((c) => c.visible && !c.passed)
                .map((c) => ({ id: c.id, description: c.description ?? c.id })),
            },
      hasRun: ran !== null,
    },
  };
}

export const TEST_CLIENT_RUN: WebRun = { kind: 'client', useItemRuntime: useTestRuntime };

/** `TEST_LANGUAGE` with the browser running the code (`run.kind: 'client'`). */
export const TEST_CLIENT_LANGUAGE: WebLanguageKit = {
  ...TEST_LANGUAGE,
  run: TEST_CLIENT_RUN,
};

/** A `server` run with a preview runtime: the form runs, but grading runs on the server. */
function useServerPreviewRuntime(input: ItemRuntimeInput): ItemRuntime {
  const [ran, setRan] = useState<string | null>(null);
  const code = codeOf(input.answer);
  const canRun = isDemo(input.exercise) && input.view.requiresRun;
  const run = () => {
    setRan(code ?? '');
  };
  return {
    rendererProps: canRun
      ? { onRun: run, ...(ran === null ? {} : { ran: `미리보기: ${ran}` }) }
      : {},
    beforeSubmit: () => Promise.reject(new Error('server runs must not call beforeSubmit')),
    reset: () => {
      setRan(null);
    },
    note: ran === null ? null : '미리보기 완료',
    onRunShortcut: canRun ? run : undefined,
    tutor: {
      code: () => (code === null ? null : { [DEMO_PATH]: code }),
      run: (checks) =>
        ran === null
          ? null
          : {
              status: 'preview',
              console: [ran],
              error: null,
              failedChecks: (checks ?? [])
                .filter((c) => c.visible && !c.passed)
                .map((c) => ({ id: c.id, description: c.description ?? c.id })),
            },
      hasRun: ran !== null,
    },
  };
}

export const TEST_SERVER_PREVIEW_RUN: WebRun = {
  kind: 'server',
  useItemRuntime: useServerPreviewRuntime,
};

/** Code types use a server preview runtime (Next.js): no browser run result is sent. */
export const TEST_SERVER_PREVIEW_LANGUAGE: WebLanguageKit = {
  ...TEST_LANGUAGE,
  run: TEST_SERVER_PREVIEW_RUN,
};

/** Code types resolve to the browser run, everything else to the server (React + Next). */
export const TEST_MIXED_LANGUAGE: WebLanguageKit = {
  ...TEST_LANGUAGE,
  run: {
    resolve: (typeId) => (typeId === 'demo_code' ? TEST_CLIENT_RUN : { kind: 'server' }),
  },
};
