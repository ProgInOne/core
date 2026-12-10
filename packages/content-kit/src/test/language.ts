import { z } from 'zod';
import { conceptsFileSchema, courseSchema, type ExerciseSource } from '@proginone/content-schema';
import type {
  ContentLanguageKit,
  ExerciseKitHooks,
  MdxLanguageKit,
  ProjectExercise,
  QuantityLanguageKit,
  TemplateEngine,
  TemplateLanguageKit,
} from '../language.ts';
import type { LessonNodeSource } from '../load.ts';
import type { ComponentSpec, PropType } from '../mdx.ts';

/**
 * A language kit for tests (never published). It has every feature turned on so the common code
 * runs without a language: JavaScript-shaped courses, the extra MDX components, templates with a
 * fake engine and a quantity family. The test content under `src/test` is built with it.
 */

const s = { type: 'string' } as const;
const req = <T extends { type: PropType }>(p: T) => ({ ...p, required: true });

const components: Record<string, ComponentSpec> = {
  RunnableExample: {
    codeChild: true,
    codeOptionalProp: 'src',
    props: {
      id: req(s),
      lang: req({ type: ['js', 'html', 'css', 'web'] }),
      predict: { type: 'boolean' },
      predictKind: { type: ['console', 'value', 'choice'] },
      editable: { type: 'boolean' },
      expectError: { type: 'boolean' },
      concepts: { type: 'string[]' },
      highlight: s,
      src: s,
    },
  },
  TryIt: { props: { ref: req(s) } },
  ValueTrace: { props: { code: req(s), vars: req({ type: 'string[]' }) } },
  MdnLink: { props: { path: req(s) } },
};

export const TEST_MDX: MdxLanguageKit = {
  components,
  refs: {
    TryIt: ({ props }) =>
      typeof props['ref'] === 'string' ? { refs: { tryIts: [props['ref']] } } : {},
    RunnableExample: ({ props }) => ({
      refs: {
        ...(typeof props['id'] === 'string' ? { examples: [props['id']] } : {}),
        ...(Array.isArray(props['concepts']) ? { concepts: props['concepts'] } : {}),
      },
    }),
  },
};

export const TEST_USAGE_TYPES = {
  check: ['mcq_single', 'mcq_multi', 'true_false', 'fill_blank', 'predict_output'],
  try: ['web_task', 'implement_function', 'fix_bug'],
} as const;

const usageAllows = (usage: ExerciseSource['usage'], exercise: ExerciseSource): boolean => {
  if (usage === 'check') {
    const mode = (exercise.spec as { mode?: unknown } | null)?.mode;
    return (
      TEST_USAGE_TYPES.check.includes(exercise.type as (typeof TEST_USAGE_TYPES.check)[number]) &&
      !(exercise.type === 'fill_blank' && mode === 'code')
    );
  }
  if (usage === 'try') {
    return TEST_USAGE_TYPES.try.includes(exercise.type as (typeof TEST_USAGE_TYPES.try)[number]);
  }
  return true;
};

/** The project exercise of a unit: marked `usage: project`, or the only milestone `web_task`. */
export function testProjectExerciseOf(lesson: LessonNodeSource): ProjectExercise | null {
  if (lesson.meta.data.kind !== 'project') return null;
  const marked = lesson.exercises.filter((x) => x.data.usage === 'project');
  if (marked.length > 0) {
    return marked.length === 1 && marked[0] ? { exercise: marked[0].data, inferred: false } : null;
  }
  const candidates = lesson.exercises.filter(
    (x) =>
      x.data.type === 'web_task' &&
      x.data.usage === 'practice' &&
      Array.isArray(x.data.spec['milestones']) &&
      (x.data.spec['milestones'] as unknown[]).length > 0,
  );
  return candidates.length === 1 && candidates[0]
    ? { exercise: candidates[0].data, inferred: true }
    : null;
}

const exercises: ExerciseKitHooks = {
  validateSpec: () => ({ ok: true }),
  redact: (_type, spec) => spec,
  leakFingerprints: () => [],
};

const expectationInput = (spec: Readonly<Record<string, unknown>>) => ({
  v: 1,
  lang: spec['lang'] ?? 'js',
  code: spec['code'] ?? null,
  answerKind: spec['answerKind'] ?? null,
  expression: spec['expression'] ?? null,
  choices: spec['choices'] ?? null,
});

export interface TestLanguageOptions {
  exercises?: Partial<ExerciseKitHooks>;
  usageAllows?: ContentLanguageKit['usageAllows'];
  mdx?: MdxLanguageKit;
  templates?: TemplateLanguageKit;
  quantity?: QuantityLanguageKit;
  projectExerciseOf?: ContentLanguageKit['projectExerciseOf'];
  rules?: ContentLanguageKit['rules'];
  run?: ContentLanguageKit['run'];
}

export function testLanguage(options: TestLanguageOptions = {}): ContentLanguageKit {
  return {
    courseSchema: courseSchema.extend({ language: z.enum(['javascript', 'css']) }),
    conceptsSchema: conceptsFileSchema,
    docUrlOf: () => null,
    exercises: { ...exercises, ...options.exercises },
    usageTypes: TEST_USAGE_TYPES,
    usageAllows: options.usageAllows ?? usageAllows,
    expectationInput,
    mdx: options.mdx ?? TEST_MDX,
    ...(options.rules ? { rules: options.rules } : {}),
    projectExerciseOf: options.projectExerciseOf ?? testProjectExerciseOf,
    ...(options.templates ? { templates: options.templates } : {}),
    ...(options.quantity ? { quantity: options.quantity } : {}),
    ...(options.run ? { run: options.run } : {}),
  };
}

export const TEST_LANGUAGE = testLanguage();

/** A fake template engine: `{{n}}` in the prompt comes from the seed. */
export function fakeEngine(): TemplateEngine {
  return {
    parseTemplate: (source) => source,
    instantiateTemplate: (template, seed) => {
      const t = template as { id: string; spec: Record<string, unknown> };
      const variantId = `${t.id}@${seed.toString(16)}`;
      return {
        variantId,
        render: { prompt: `문제 ${String(seed)}`, code: `run(${String(seed)})` },
        spec: { ...t.spec, seed: seed.toString(16) },
        hints: ['힌트 1', '힌트 2', '힌트 3'],
        explanation: '설명',
      };
    },
    paramSpaceSize: () => 100,
    // 64-bit seeds, as `seedFromString` makes them: the low bits must survive.
    sampleSeeds: (id, n) =>
      Array.from({ length: n }, (_, i) => (1n << 60n) + BigInt(i) * 7n + BigInt(id.length)),
    isEngineError: (error) => error instanceof FakeEngineError,
    errorDetails: (error) => (error instanceof FakeEngineError ? [error.message] : []),
  };
}

export class FakeEngineError extends Error {}

/** One test family with small, round numbers, so rule messages are easy to assert. */
export const TEST_QUANTITY: QuantityLanguageKit = {
  familyOf: () => 'test',
  categoryOf: (ex) => (ex.type === 'mcq_single' ? 'concept' : null),
  unitRanges: {
    test: { core: { min: 2, max: 4 }, standard: { min: 1, max: 3 }, minor: { min: 1, max: 3 } },
  },
  conceptMinimums: { test: { core: 2, standard: 1, minor: 1 } },
  categoryTargets: {
    test: {
      concept: { min: 0, max: 1 },
      code: { min: 0, max: 1 },
      debug: { min: 0, max: 1 },
      implement: { min: 0, max: 1 },
      apply: { min: 0, max: 1 },
    },
  },
  levels: {
    test: {
      'unit-count': 'error',
      'unit-count-over': 'warning',
      'concept-min': 'error',
      'type-mix': 'warning',
      'type-diversity': 'warning',
      'assessment-coverage': 'warning',
    },
  },
  familyLabel: (family) => (family === 'test' ? '시험' : family),
  assessmentRange: () => ({ min: 1, max: 2 }),
};
