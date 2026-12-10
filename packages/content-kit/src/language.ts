import type { z } from 'zod';
import type {
  ConceptSource,
  CourseSource,
  ExerciseSource,
  LessonSource,
  MisconceptionSource,
} from '@proginone/content-schema';
import type { Diagnostics } from './diagnostics.ts';
import type { ContentSource, LessonNodeSource, Located, ModuleNodeSource } from './load.ts';
import type { ComponentSpec, CompiledLesson, PropValue } from './mdx.ts';
import type { CheckResult, SpecValidator } from './check.ts';
import type { RunTask } from './run-check.ts';

/**
 * What a language repository supplies to the common content tooling
 * (docs/design/third-extraction.md 4단계, `ContentLanguageKit`). Everything a language decides
 * lives here; the checks, the build and the verification order stay common. A feature the kit
 * leaves out stays off for that language's content (a template folder is an error without
 * `templates`, `usage: try` is an error without `usageAllows` agreeing).
 */

/** Common concept fields plus the language's own (e.g. an MDN path or a go.dev address). */
export type LanguageConceptSource = ConceptSource & Record<string, unknown>;

/** Type-specific operations supplied by the language's exercise kit. */
export interface ExerciseKitHooks {
  validateSpec: SpecValidator;
  /** Public spec without answer keys (sent to the client). */
  redact: (type: string, spec: Record<string, unknown>) => Record<string, unknown>;
  /** Normalized answer fingerprints for AI hint leak checks (server only). */
  leakFingerprints: (type: string, spec: Record<string, unknown>) => string[];
}

/** References collected from compiled MDX (mdx.ts `CompiledLesson.refs`). */
export interface LessonRefs {
  exercises: string[];
  tryIts: string[];
  concepts: string[];
  misconceptions: string[];
  examples: string[];
  diagrams: { line: number | null; code: string }[];
}

export interface MdxRefInput {
  name: string;
  props: Record<string, PropValue>;
  line: number | null;
}

export interface MdxRefResult {
  refs?: Partial<LessonRefs>;
  errors?: string[];
}

/** How a language component contributes references (e.g. `<TryIt ref>` → `tryIts`). */
export type MdxRefHook = (input: MdxRefInput) => MdxRefResult;

/** MDX components a language adds or overrides on top of the common set. */
export interface MdxLanguageKit {
  components: Readonly<Record<string, ComponentSpec>>;
  refs?: Readonly<Record<string, MdxRefHook>>;
}

/** Everything a language rule hook may read while `checkContent` runs. */
export interface RuleContext {
  source: ContentSource;
  diagnostics: Diagnostics;
  concepts: ReadonlyMap<string, Located<LanguageConceptSource>>;
  misconceptions: ReadonlyMap<string, Located<MisconceptionSource>>;
  /** Compiled MDX of the lesson being checked (null without a body). */
  compiled: CompiledLesson | null;
  /** The lesson's course (null when the course did not load). */
  course: CourseSource | null;
}

/**
 * Language-specific checks. The common checks call these at the same point: per exercise,
 * per lesson (with its compiled MDX), and per module.
 */
export interface LanguageRules {
  exercise?(
    context: RuleContext,
    lesson: LessonNodeSource,
    exercise: Located<ExerciseSource>,
  ): void;
  lesson?(context: RuleContext, lesson: LessonNodeSource): void;
  module?(context: RuleContext, module: ModuleNodeSource, course: CourseSource): void;
}

/** A project unit's project exercise; `inferred` when it is the unit's only milestone web_task. */
export interface ProjectExercise {
  exercise: ExerciseSource;
  inferred: boolean;
}

/** The template engine of the language's exercise kit (template types stay in the language). */
export interface TemplateEngineInstance {
  variantId: string;
  render: Record<string, unknown>;
  spec: unknown;
  hints?: string[];
  explanation?: string;
}

export interface TemplateEngine {
  parseTemplate(source: Record<string, unknown>): unknown;
  /** `seed` is the engine's 64-bit seed (exercise-core uses `bigint`). */
  instantiateTemplate(template: unknown, seed: bigint): TemplateEngineInstance;
  paramSpaceSize(params: unknown): number;
  /** 64-bit seeds of the build-time samples (exercise-core derives them with `seedFromString`). */
  sampleSeeds(id: string, sampleSize: number): bigint[];
  /** Whether the error came from the engine (its message is shown to authors). */
  isEngineError(error: unknown): boolean;
  /** Extra lines after the message (engine details). */
  errorDetails?(error: unknown): string[];
}

export interface TemplateLanguageKit {
  /** Course languages that may hold `templates/`. */
  languages: readonly string[];
  /** Exercise types a template may produce. */
  types: ReadonlySet<string>;
  engine: TemplateEngine;
}

export interface QuantityRange {
  min: number;
  max: number;
}

export type QuantityCategory = 'concept' | 'code' | 'debug' | 'implement' | 'apply';
export type QuantityLevel = 'error' | 'warning';
export type QuantityRule =
  | 'unit-count'
  | 'unit-count-over'
  | 'concept-min'
  | 'type-mix'
  | 'type-diversity'
  | 'assessment-coverage';

/**
 * Quantity and type-mix settings (prd.md#문제-수량-기준). `family` groups courses with one set of
 * targets (JavaScript, HTML/CSS, Go…), and its label appears in messages and the report.
 */
export interface QuantityLanguageKit {
  familyOf(course: CourseSource): string;
  categoryOf(
    exercise: Pick<ExerciseSource, 'type' | 'difficulty'> & { spec?: ExerciseSource['spec'] },
  ): QuantityCategory | null;
  unitRanges: Readonly<Record<string, Readonly<Record<LessonSource['importance'], QuantityRange>>>>;
  conceptMinimums: Readonly<Record<string, Readonly<Record<ConceptSource['importance'], number>>>>;
  categoryTargets: Readonly<Record<string, Readonly<Record<QuantityCategory, QuantityRange>>>>;
  levels: Readonly<Record<string, Readonly<Record<QuantityRule, QuantityLevel>>>>;
  /** Name of a family in messages, e.g. "JavaScript", "HTML/CSS", "Go". */
  familyLabel(family: string): string;
  /** Items one assessment sitting should ask, or null when the language has no advice. */
  assessmentRange?(course: CourseSource): QuantityRange | null;
  /** Courses exempt from type diversity (markup `depth: core`). */
  exemptFromDiversity?(course: CourseSource): boolean;
}

/** How the language supplies and verifies runnable items (`content:check:run`). */
export interface RunCheckLanguage {
  /**
   * Verification tasks of the first error-free check, in the order authors should see them
   * (exercises, lesson examples, template variants). Drafts are included: verification comes
   * before human review.
   */
  tasks(result: CheckResult, root: string): RunTask[];
}

export interface ContentLanguageKit {
  /** courses/<course>/course.yaml, narrowing the common `language` string. */
  courseSchema: z.ZodType<CourseSource>;
  /** concepts/<lang>.yaml, with the language's reference-document field. */
  conceptsSchema: z.ZodType<LanguageConceptSource[]>;
  /** The reference-document address stored in `concepts.doc_url`. */
  docUrlOf(concept: LanguageConceptSource): string | null;
  exercises: ExerciseKitHooks;
  /** Types each in-body usage may use, for the message (the judgement is `usageAllows`). */
  usageTypes: Readonly<Record<'check' | 'try', readonly string[]>>;
  usageAllows(usage: ExerciseSource['usage'], exercise: ExerciseSource): boolean;
  /**
   * The fields that determine a `predict_output` answer key, as an object with defaults
   * (`expectations.ts` hashes it). Template variants use it too when their type is
   * `predict_output`.
   */
  expectationInput(spec: Readonly<Record<string, unknown>>): Record<string, unknown>;
  mdx?: MdxLanguageKit;
  rules?: LanguageRules;
  /** The project exercise of a `kind: project` lesson (null when there is none). */
  projectExerciseOf?(lesson: LessonNodeSource): ProjectExercise | null;
  templates?: TemplateLanguageKit;
  quantity?: QuantityLanguageKit;
  run?: RunCheckLanguage;
}
