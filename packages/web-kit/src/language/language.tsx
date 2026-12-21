import type { CheckLabels } from '@proginone/exercise-ui';
import type {
  CodeDraft,
  CodeDraftFile,
  ExerciseView,
  LessonDetail,
  TutorCodeFiles,
  TutorRunSummary,
} from '@proginone/shared';
import {
  createContext,
  useContext,
  type ComponentType,
  type HTMLAttributes,
  type ReactNode,
} from 'react';
import type { DraftSnapshot } from '../drafts/drafts.ts';

/**
 * An exercise parsed by the app's `exercises.parsePublicSpec`. Shared screens only read `typeId`
 * and hand the value back to the app's functions and renderer.
 */
export interface KitExercise {
  typeId: string;
}

/** Props every renderer gets from the shared screens (plus `ItemRuntime.rendererProps`). */
export interface KitRendererProps {
  exercise: KitExercise;
  /** Answer for `exercise.typeId` (starts from `exercises.initialAnswer`). */
  value: unknown;
  onChange: (answer: unknown) => void;
  disabled?: boolean;
  labelledBy?: string;
  /** Code types: how the draft is saved ("저장됨"). */
  saveStatus?: string;
  /** 설정 > 학습 방식 > 자동 완성. */
  autocomplete?: boolean;
  /** The graded feedback and checks of the last submission. */
  feedback?: unknown;
  checkResults?: readonly unknown[] | null;
  /** Runtime props (`ItemRuntime.rendererProps`) pass through untyped. */
  [runtimeProp: string]: unknown;
}

/** What `run.useItemRuntime` gets about the item, every render. */
export interface ItemRuntimeInput {
  view: ExerciseView;
  exercise: KitExercise;
  /** The current answer. */
  answer: unknown;
  /** Graded (or submitted in an assessment). */
  graded: boolean;
  submitting: boolean;
  /** Shows a failure under the item; `null` clears it. */
  onError: (error: unknown) => void;
  clearError: () => void;
}

/** A failed visible check, as the tutor's run summary lists it. */
export interface RuntimeCheck {
  id: string;
  passed: boolean;
  visible: boolean;
  description?: string | undefined;
}

/** `client` run: the runner state of one practice item. */
export interface ItemRuntime {
  /** Passed to the renderer as is (run/stop buttons, the run, the preview). */
  rendererProps: Readonly<Record<string, unknown>>;
  /** Right before grading: runs the answer and returns what to add to the attempt. */
  beforeSubmit: (answer: unknown) => Promise<{ runResult?: unknown }>;
  /** After a graded (not withheld) submission. */
  afterGraded?: () => void;
  /** "다시 풀기". */
  reset: () => void;
  /** Run status under the renderer while not graded; `null`: nothing to say. */
  note: string | null;
  /** The "run without grading" shortcut; omitted when the item cannot run. */
  onRunShortcut?: (() => void) | undefined;
  /** What the tutor may see: the code and the last run (with the failed visible checks). */
  tutor: {
    code: () => TutorCodeFiles | null;
    run: (checks: readonly RuntimeCheck[] | null) => TutorRunSummary | null;
    hasRun: boolean;
  };
}

/** Lesson state given to the language's lesson components. */
export interface LessonComponentContext {
  lessonId: string;
  /** Server drafts of edited examples by example ID; undefined while loading. */
  exampleDrafts: ReadonlyMap<string, CodeDraft> | undefined;
  /** `lesson.predictFirst` is not `required`: "예측 건너뛰기" may show. */
  allowSkip: boolean;
}

/** A lesson MDX component of the language (`RunnableExample`, `TryIt`, `MdnLink`). */
export interface LessonComponentProps {
  /** The component's MDX props, unvalidated (the lesson tree is untrusted). */
  props: Readonly<Record<string, unknown>>;
  lesson: LessonComponentContext;
}

/** Problem | work layout of a code exercise (JavaScript's resizable split). */
export interface CodeItemLayoutProps extends HTMLAttributes<HTMLDivElement> {
  typeId: string;
  problem: ReactNode;
  work: ReactNode;
}

/**
 * Where one exercise type runs; must match the server's `RunSource` of the same type. `client`:
 * the browser runs the learner's code (`useItemRuntime`) and sends the run with the answer, and
 * the tutor may see the code and the last run. `server`: the server runs and grades the answer;
 * the optional `useItemRuntime` is only a preview/runtime for the item (the browser never sends a
 * run result, and `beforeSubmit` is not called).
 */
export type WebRun =
  | { kind: 'client'; useItemRuntime: (input: ItemRuntimeInput) => ItemRuntime }
  | { kind: 'server'; useItemRuntime?: (input: ItemRuntimeInput) => ItemRuntime };

/**
 * Chooses the run of an exercise type from its public spec. An app may mix runs (React in the
 * browser, Next.js on the server); the server's `RunSourceResolver` pair gets the full spec, so
 * decide from fields that the public spec keeps.
 */
export interface WebRunResolver {
  resolve(typeId: string, spec: unknown): WebRun;
}

/** One run for the app, or one chosen per exercise type ({@link WebRunResolver}). */
export type WebRunSources = WebRun | WebRunResolver;

/** The run of one exercise type (the value itself for an app with a single run). */
export function runOf(run: WebRunSources, typeId: string, spec: unknown): WebRun {
  return 'resolve' in run ? run.resolve(typeId, spec) : run;
}

/** Whether some exercise type runs in the browser (the AI data scope mentions runs then). */
export function hasClientRuns(run: WebRunSources): boolean {
  return 'resolve' in run || run.kind === 'client';
}

/**
 * What the shared screens need to know about the app's language (third extraction 3b; the
 * server's `LanguageKit` is its pair). See docs/design/third-extraction.md.
 */
export interface WebLanguageKit {
  exercises: {
    /** Exercise type names (mistake notes, set review, item header, assessment result). */
    typeLabels: Readonly<Record<string, string>>;
    /** Validates a public spec from the server; `null` for a type this app cannot render. */
    parsePublicSpec: (typeId: string, spec: unknown) => KitExercise | null;
    initialAnswer: (exercise: KitExercise) => unknown;
    isAnswerReady: (exercise: KitExercise, answer: unknown) => boolean;
    /** Why the answer cannot be submitted yet. */
    notReadyReason: (exercise: KitExercise) => string;
    Renderer: ComponentType<KitRendererProps>;
    /** Types worked on in the editor: drafts, and confidence on the first submission only. */
    codeTypes: ReadonlySet<string>;
    /** Types answered inside the lesson body (short ones without a code run). */
    inlineTypes: ReadonlySet<string>;
    /** Types whose renderer shows the exercise code itself (no shared code block). */
    codeInSpec: ReadonlySet<string>;
    /** Wording of the graded checks (`FeedbackBanner`). */
    checkLabels?: CheckLabels | undefined;
    /** Draft files of a code answer, or `null` for any other answer. */
    draftFiles: (answer: unknown) => CodeDraftFile[] | null;
    /** The answer a saved draft restores. */
    answerFromDraft: (files: readonly CodeDraftFile[]) => unknown;
    /** A draft this app saved in an older format (the oldest candidate), if any. */
    loadLegacyDraft?:
      ((key: { setId: string; itemId: string }) => DraftSnapshot | null) | undefined;
  };
  /** Where code exercises run; must match the server's `RunSources` (a value or a resolver). */
  run: WebRunSources;
  /** Problem | work layout of code exercises; without it they use the single column. */
  CodeItemLayout?: ComponentType<CodeItemLayoutProps> | undefined;
  /** Lesson MDX components of the language, used before the shared ones of the same name. */
  lessonComponents?: Readonly<Record<string, ComponentType<LessonComponentProps>>> | undefined;
  codeLanguage: {
    /** Highlighting key of an exercise snippet in a course language (`null`: plain). */
    keyOf: (courseLang: string | null, code: string) => string | null;
    /** Highlighting key of a Markdown code fence (`javascript` → `js`); `null`: not code of this language. */
    fenceKey: (lang: string) => string | null;
    /** Names of the course languages in the course list (`go` → "Go"); the API leaves them open. */
    courseLabels: Readonly<Record<string, string>>;
  };
  /** Wording that depends on the language; missing entries use `DEFAULT_TEXTS`. */
  texts?: Partial<WebKitTexts>;
}

export interface WebKitTexts {
  /** 설정 > 학습 방식 > 자동 완성. */
  autocompleteDescription: string;
  /** 설정 > 화면 > 실습 작업대. */
  workbenchLight: string;
  workbenchDark: string;
  /** 개념 상세: the link to the concept's reference page ("MDN 문서"). */
  referenceDocs: string;
  /** Lesson step of the examples and walkthrough ("예제 따라가기"). */
  stepTry: string;
  /** Default heading of the walkthrough section ("단계별 해설"). */
  sectionWalkthrough: string;
}

export const DEFAULT_TEXTS: WebKitTexts = {
  autocompleteDescription:
    '입력하는 동안 이름과 키워드를 제안해요. 처음 배울 때는 직접 끝까지 써 보는 편이 문법을 익히는 데 도움이 돼서 기본으로 꺼 두었어요.',
  workbenchLight: '밝은 바탕의 코드 에디터 (기본)',
  workbenchDark: '코드 문제의 에디터와 실행 결과만 어둡게',
  referenceDocs: '참고 문서',
  stepTry: '예제 따라가기',
  sectionWalkthrough: '단계별 해설',
};

/** A keyboard shortcut line of the help dialog (`mod` is ⌘ on Apple platforms, Ctrl elsewhere). */
export interface ShortcutItem {
  keys: readonly (readonly string[])[];
  action: string;
}

/** App-specific additions to shared screens. */
export interface WebKitExtensions {
  /**
   * Top navigation destinations of this app only (e.g. JavaScript "모의고사"), listed in
   * `AppHeader` after 대시보드 · 과정 · 복습 in both the inline nav and the narrow-screen menu.
   * The route file stays in the app.
   */
  navItems?: readonly { to: string; label: string }[];
  /** Settings sections of this app only (e.g. Go "Go 실행 환경"), listed after "AI". */
  settingsMenu?: readonly { to: string; label: string }[];
  /** Shortcut lines added to a group of the help dialog, by group title ("학습 화면", "문제"…). */
  shortcutItems?: readonly { group: string; items: readonly ShortcutItem[] }[];
  /**
   * Practice mode of a lesson drawn by the app instead of the shared practice set (JavaScript
   * project units). Gets the lesson and the `?set=` of the URL; `null` keeps the shared one.
   */
  practiceModeOverride?:
    ((lesson: LessonDetail, setId: string | undefined) => ReactNode) | undefined;
}

interface WebLanguageValue {
  kit: WebLanguageKit;
  texts: WebKitTexts;
  extensions: WebKitExtensions;
}

const LanguageContext = createContext<WebLanguageValue | null>(null);

/** Gives shared screens the app's language. Wrap the app's root layout once. */
export function WebLanguageProvider({
  kit,
  extensions = {},
  children,
}: {
  kit: WebLanguageKit;
  extensions?: WebKitExtensions;
  children: ReactNode;
}) {
  return (
    <LanguageContext value={{ kit, texts: { ...DEFAULT_TEXTS, ...kit.texts }, extensions }}>
      {children}
    </LanguageContext>
  );
}

/** The app's language; throws outside `WebLanguageProvider` (a missing provider is a wiring bug). */
export function useWebLanguage(): WebLanguageValue {
  const value = useContext(LanguageContext);
  if (!value) {
    throw new Error('useWebLanguage: wrap the app in <WebLanguageProvider kit={…}>');
  }
  return value;
}

/** Name of an exercise type, or `fallback` for a type this app does not know. */
export function useTypeLabel(): (type: string, fallback?: string) => string {
  const { typeLabels } = useWebLanguage().kit.exercises;
  return (type, fallback = type) => typeLabels[type] ?? fallback;
}
