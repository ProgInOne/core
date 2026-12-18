import { RUNTIME_GENERATED_EXERCISE_TYPES } from '@proginone/shared';
import { z } from 'zod';
import type { LoadedSection } from '../context/builder.ts';
import { clip, data, tag } from '../context/sections.ts';
import type { ValidationIssue } from '../record.ts';
import { defineTask } from './define.ts';
import { parseJsonOutput } from './json-output.ts';

// exercise.generate (P1, docs/design/ai-system.md#exercisegenerate-p1, D-104): generate
// exercises of one type for a few concepts. Interactive, ephemeral, structured output. The
// output schema embeds the exercise type's spec JSON Schema so the model must produce a spec
// shape; the server still validates every candidate with the type's registry schema and runs
// the execution verification pipeline before anything is served.

const conceptId = z.string().min(1).max(200);

export const exerciseGenerateInputSchema = z.object({
  conceptIds: z.array(conceptId).min(1).max(3),
  exerciseType: z.enum(RUNTIME_GENERATED_EXERCISE_TYPES),
  difficulty: z.int().min(1).max(5),
  count: z.int().min(1).max(5),
  focus: z.enum(['weakness', 'variety', 'challenge']),
  /** Recent or similar exercises to avoid duplicating (ids and summaries from the server). */
  avoidExerciseIds: z.array(z.string().min(1).max(200)).max(30).default([]),
  /** JSON Schema of the type's spec (zod → JSON Schema), forced on the output. */
  specJsonSchema: z.record(z.string(), z.unknown()),
  /** Briefing the server assembled from content.db and user.db (data, not instructions). */
  conceptBriefs: z
    .array(
      z.object({
        id: conceptId,
        title: z.string().max(200),
        summary: z.string().max(1500),
        misconceptions: z
          .array(
            z.object({
              id: z.string().max(200),
              title: z.string().max(200),
              description: z.string().max(500),
            }),
          )
          .max(10)
          .default([]),
      }),
    )
    .min(1)
    .max(3),
  /** Two or three existing exercises of the concepts, as format references (no answers). */
  examples: z
    .array(
      z.object({
        type: z.string().max(100),
        difficulty: z.int().min(1).max(5),
        prompt: z.string().max(2000),
        code: z.string().max(4000).nullable(),
        publicSpec: z.string().max(6000),
      }),
    )
    .max(3)
    .default([]),
  /** Summaries of the exercises to avoid (`avoidExerciseIds`). */
  avoid: z
    .array(
      z.object({
        id: z.string().max(200),
        type: z.string().max(100),
        summary: z.string().max(400),
      }),
    )
    .max(30)
    .default([]),
});
export type ExerciseGenerateInput = z.infer<typeof exerciseGenerateInputSchema>;

const rubricScore = z.int().min(0).max(3);

/** Difficulty rubric (content-and-exercises.md#난이도-루브릭): four 0–3 scores. */
export const rubricSchema = z.object({
  concepts: rubricScore,
  reasoning: rubricScore,
  implementation: rubricScore,
  trap: rubricScore,
});
export type Rubric = z.infer<typeof rubricSchema>;

/** Difficulty level (1–5) a rubric total implies: 0–2→L1, 3–4→L2, 5–6→L3, 7–9→L4, 10+→L5. */
export function rubricLevel(rubric: Rubric): number {
  const sum = rubric.concepts + rubric.reasoning + rubric.implementation + rubric.trap;
  if (sum <= 2) return 1;
  if (sum <= 4) return 2;
  if (sum <= 6) return 3;
  if (sum <= 9) return 4;
  return 5;
}

export const generatedExerciseSchema = z.object({
  type: z.enum(RUNTIME_GENERATED_EXERCISE_TYPES),
  difficulty: z.int().min(1).max(5),
  /** Question text shown to the learner. */
  prompt: z.string().min(1).max(2000),
  /** Code shown with the prompt (snippet or starter), if any. */
  code: z.string().max(6000).nullable().default(null),
  conceptIds: z
    .array(z.object({ id: conceptId, weight: z.enum(['primary', 'secondary']) }))
    .min(1)
    .max(5),
  spec: z.unknown(),
  hints: z.tuple([
    z.string().min(1).max(500),
    z.string().min(1).max(500),
    z.string().min(1).max(500),
  ]),
  explanation: z.string().min(1).max(3000),
  targetsMisconceptionIds: z.array(z.string().max(200)).max(5).default([]),
  authoringNotes: z.string().max(500).default(''),
  /** The author's difficulty rubric scores (0–3 each). */
  rubric: rubricSchema,
});
export type GeneratedExercise = z.infer<typeof generatedExerciseSchema>;

export const generatedExercisesOutputSchema = z.object({
  exercises: z.array(generatedExerciseSchema).min(1).max(5),
});
export type GeneratedExercisesOutput = z.infer<typeof generatedExercisesOutputSchema>;

/** Short authoring guidance per runtime-generated type (language-neutral; the profile sets the language). */
export const TYPE_AUTHORING_GUIDES: Readonly<Record<string, string>> = {
  mcq_single: '선택지 3~4개, 정답 하나. 오답 선택지는 흔한 오해를 반영하고 misconception을 붙인다.',
  mcq_multi:
    '선택지 3~4개, 정답 두 개 이상. 부분 점수 규칙을 방해하지 않게 정답 조합을 분명히 한다.',
  true_false: '참·거짓 진술 하나. 참이면 statement가 사실이고, 거짓이면 흔한 오해를 담는다.',
  predict_output:
    '짧은 프로그램과 결과를 묻는 문제. spec.code는 끝까지 실행되어 결과가 하나로 정해져야 한다(난수·맵 순회 순서 금지). expected는 쓰지 않는다(실행 검증이 계산한다).',
  fill_blank:
    '빈칸 문제. 텍스트 모드는 실행 없이 채점하고, 코드 모드의 template은 실행 검증으로 정답을 확인할 수 있어야 한다.',
  implement_function:
    '함수 구현. starter는 정답이 아닌 시작 코드, solution은 모범 답안, checks는 핵심 사례와 경계 사례를 포함한다.',
  fix_bug:
    '버그 수정. buggy는 버그를 재현하고 solution은 고친 코드다. checks가 버그를 실제로 잡아야 한다.',
  find_bug_line:
    '버그 줄 찾기. code의 bugLines 줄에 버그가 있고, symptomCheck가 버그 코드의 실행 결과를 설명하며, fixedCode는 그 증상을 없앤다.',
};

function exerciseGenerateJsonSchema(input: ExerciseGenerateInput): Record<string, unknown> {
  return {
    type: 'object',
    additionalProperties: false,
    required: ['exercises'],
    properties: {
      exercises: {
        type: 'array',
        minItems: 1,
        maxItems: input.count,
        items: {
          type: 'object',
          additionalProperties: false,
          required: [
            'type',
            'difficulty',
            'prompt',
            'code',
            'conceptIds',
            'spec',
            'hints',
            'explanation',
            'targetsMisconceptionIds',
            'authoringNotes',
            'rubric',
          ],
          properties: {
            type: { type: 'string', enum: [input.exerciseType] },
            difficulty: { type: 'integer', minimum: 1, maximum: 5 },
            prompt: { type: 'string', maxLength: 2000 },
            code: { type: ['string', 'null'], maxLength: 6000 },
            conceptIds: {
              type: 'array',
              minItems: 1,
              maxItems: 3,
              items: {
                type: 'object',
                additionalProperties: false,
                required: ['id', 'weight'],
                properties: {
                  id: { type: 'string', enum: [...input.conceptIds] },
                  weight: { type: 'string', enum: ['primary', 'secondary'] },
                },
              },
            },
            spec: input.specJsonSchema,
            hints: {
              type: 'array',
              minItems: 3,
              maxItems: 3,
              items: { type: 'string', maxLength: 500 },
            },
            explanation: { type: 'string', maxLength: 3000 },
            targetsMisconceptionIds: {
              type: 'array',
              maxItems: 5,
              items: { type: 'string' },
            },
            authoringNotes: { type: 'string', maxLength: 500 },
            rubric: {
              type: 'object',
              additionalProperties: false,
              required: ['concepts', 'reasoning', 'implementation', 'trap'],
              properties: {
                concepts: { type: 'integer', minimum: 0, maximum: 3 },
                reasoning: { type: 'integer', minimum: 0, maximum: 3 },
                implementation: { type: 'integer', minimum: 0, maximum: 3 },
                trap: { type: 'integer', minimum: 0, maximum: 3 },
              },
            },
          },
        },
      },
    },
  };
}

const FOCUS_TEXT: Readonly<Record<ExerciseGenerateInput['focus'], string>> = {
  weakness: '학습자의 약점(오개념·최근 오답)을 겨냥한다.',
  variety: '같은 개념이라도 다른 상황·표현으로 다양성을 준다.',
  challenge: '한 단계 더 어려운 응용을 묻는다.',
};

const INSTRUCTIONS = `[현재 작업: 문제 생성]
- <concept_brief>의 개념과 <examples>의 형식을 참고해, 요청한 유형·난이도의 문제를 요청한 개수만큼 만든다.
- 응답은 지정된 JSON Schema에 정확히 맞춘다. spec은 그 문제 유형의 스펙 스키마를 따른다.
- 문제 문장, 보기, 코드는 한국어 학습자용이다. 코드·식별자·API 이름은 원문 그대로 쓴다.
- 개념 설명에 없는 내용을 사실처럼 지어내지 않는다. <concept_brief>에 없는 개념 ID를 쓰지 않는다.
- 힌트는 정확히 3개이고 점점 더 구체적으로 쓴다. 마지막 힌트도 정답 코드를 그대로 주지 않는다.
- 해설은 정답인 이유와 흔한 오해를 간단히 설명한다(3000자 이내).
- rubric에는 필요한 개념 수·추론 단계·구현량·함정 네 항목을 0~3점으로 적는다. 합계 구간이 difficulty와
  두 단계 이상 어긋나면 다시 만든다.
- <avoid>의 문제와 같은 문장·같은 정답 구조를 반복하지 않는다.
- 모르는 것이면 만들지 말고 count보다 적게 내도 된다. 응답은 JSON만 한다.`;

const briefSection = (input: ExerciseGenerateInput): LoadedSection => {
  const render = (concepts: number, chars: number) =>
    tag(
      'concept_brief',
      { count: input.conceptBriefs.length },
      input.conceptBriefs
        .slice(0, concepts)
        .map((c) =>
          tag(
            'concept',
            { id: c.id, title: c.title },
            [
              data(clip(c.summary, chars)),
              ...c.misconceptions
                .slice(0, 6)
                .map((m) =>
                  tag(
                    'misconception',
                    { id: m.id, title: m.title },
                    data(clip(m.description, 300)),
                  ),
                ),
            ].join('\n'),
          ),
        )
        .join('\n'),
    );
  return {
    kind: 'concept_brief',
    ref: input.conceptIds.join(','),
    variants: [render(3, 1500), render(2, 700), render(1, 400)],
  };
};

const guideSection = (input: ExerciseGenerateInput): LoadedSection => {
  const guide = TYPE_AUTHORING_GUIDES[input.exerciseType] ?? '';
  const full = [
    tag(
      'authoring_guide',
      {
        type: input.exerciseType,
        difficulty: input.difficulty,
        count: input.count,
        focus: input.focus,
      },
      data(`${guide}\n${FOCUS_TEXT[input.focus]}`),
    ),
    tag(
      'spec_json_schema',
      { type: input.exerciseType },
      data(JSON.stringify(input.specJsonSchema)),
    ),
  ].join('\n');
  return {
    kind: 'authoring_guide',
    ref: input.exerciseType,
    variants: [full],
  };
};

const examplesSection = (input: ExerciseGenerateInput): LoadedSection | null => {
  if (input.examples.length === 0) return null;
  const render = (n: number, chars: number) =>
    tag(
      'examples',
      { count: Math.min(n, input.examples.length) },
      input.examples
        .slice(0, n)
        .map((e) =>
          tag(
            'exercise',
            { type: e.type, difficulty: e.difficulty },
            [
              tag('prompt', {}, data(clip(e.prompt, chars))),
              ...(e.code === null ? [] : [tag('code', {}, data(clip(e.code, chars)))]),
              tag('public_spec', {}, data(clip(e.publicSpec, chars))),
            ].join('\n'),
          ),
        )
        .join('\n'),
    );
  return {
    kind: 'examples',
    ref: null,
    variants: [render(3, 1200), render(2, 600), render(1, 400)],
  };
};

const avoidSection = (input: ExerciseGenerateInput): LoadedSection | null => {
  if (input.avoid.length === 0) return null;
  const render = (n: number) =>
    tag(
      'avoid',
      { count: Math.min(n, input.avoid.length) },
      input.avoid
        .slice(0, n)
        .map((a) => tag('exercise', { id: a.id, type: a.type }, data(a.summary)))
        .join('\n'),
    );
  return {
    kind: 'avoid',
    ref: null,
    variants: [render(30), render(15), render(8)],
  };
};

function clampGenerated(value: unknown): unknown {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
  const v = value as { exercises?: unknown };
  if (!Array.isArray(v.exercises)) return value;
  return {
    exercises: v.exercises.slice(0, 5).map((e: unknown) => {
      if (!e || typeof e !== 'object') return e;
      const r = { ...(e as Record<string, unknown>) };
      if (typeof r['prompt'] === 'string') r['prompt'] = clip(r['prompt'], 2000);
      if (typeof r['code'] === 'string') r['code'] = clip(r['code'], 6000);
      if (r['code'] === undefined) r['code'] = null;
      if (typeof r['explanation'] === 'string') r['explanation'] = clip(r['explanation'], 3000);
      if (typeof r['authoringNotes'] === 'string')
        r['authoringNotes'] = clip(r['authoringNotes'], 500);
      if (Array.isArray(r['hints']))
        r['hints'] = r['hints']
          .slice(0, 3)
          .map((h: unknown) => (typeof h === 'string' ? clip(h, 500) : h));
      if (!Array.isArray(r['targetsMisconceptionIds'])) r['targetsMisconceptionIds'] = [];
      else r['targetsMisconceptionIds'] = r['targetsMisconceptionIds'].slice(0, 5);
      if (typeof r['authoringNotes'] !== 'string') r['authoringNotes'] = '';
      return r;
    }),
  };
}

export const exerciseGenerate = defineTask<ExerciseGenerateInput, GeneratedExercisesOutput>({
  name: 'exercise.generate',
  version: 1,
  role: 'generator',
  priority: 'interactive',
  inputSchema: exerciseGenerateInputSchema,
  streaming: false,
  stripMeta: false,
  effort: 'high',
  timeoutMs: 180_000,
  retry: { onBadOutput: 1, onTransient: 1, onPolicy: 1 },
  thread: 'ephemeral',
  context: {
    totalBudgetTokens: 14_000,
    sections: [
      {
        kind: 'concept_brief',
        required: true,
        priority: 9,
        maxTokens: 3_000,
        load: (_src, input) => Promise.resolve(briefSection(input)),
      },
      {
        kind: 'authoring_guide',
        required: true,
        priority: 8,
        maxTokens: 3_000,
        load: (_src, input) => Promise.resolve(guideSection(input)),
      },
      {
        kind: 'examples',
        required: false,
        priority: 7,
        maxTokens: 4_000,
        load: (_src, input) => Promise.resolve(examplesSection(input)),
      },
      {
        kind: 'avoid',
        required: false,
        priority: 6,
        maxTokens: 3_000,
        load: (_src, input) => Promise.resolve(avoidSection(input)),
      },
    ],
  },
  instructions: () => INSTRUCTIONS,
  userMessage: (input, context) =>
    [
      ...context.blocks,
      tag(
        'learner_question',
        {
          entry_point: 'generate',
          type: input.exerciseType,
          difficulty: input.difficulty,
          count: input.count,
          focus: input.focus,
        },
        data(`이 개념의 ${input.exerciseType} 문제를 ${String(input.count)}개 만들어 주세요.`),
      ),
    ].join('\n\n'),
  outputSchema: (input) => exerciseGenerateJsonSchema(input),
  parse: (text) => parseJsonOutput(text, generatedExercisesOutputSchema, clampGenerated),
  visibleText: (output) =>
    output.exercises.map((e) => `${e.hints.join('\n')}\n${e.explanation}`).join('\n'),
  postValidate: (output, input) => {
    const issues: ValidationIssue[] = [];
    if (output.exercises.length > input.count) {
      issues.push({ rule: 'count', message: `요청한 ${String(input.count)}개보다 많습니다.` });
    }
    for (const [i, ex] of output.exercises.entries()) {
      if (ex.type !== input.exerciseType) {
        issues.push({
          rule: 'type',
          message: `${String(i + 1)}번 문제의 유형이 요청(${input.exerciseType})과 다릅니다: ${ex.type}`,
        });
      }
      const level = rubricLevel(ex.rubric);
      if (Math.abs(level - ex.difficulty) >= 2) {
        issues.push({
          rule: 'difficulty',
          message: `${String(i + 1)}번 문제의 루브릭 난이도 L${String(level)}가 선언한 L${String(ex.difficulty)}와 두 단계 이상 다릅니다.`,
        });
      }
      const unknown = ex.conceptIds.filter((c) => !input.conceptIds.includes(c.id));
      for (const c of unknown) {
        issues.push({
          rule: 'concept',
          message: `${String(i + 1)}번 문제가 요청에 없는 개념을 씁니다: ${c.id}`,
        });
      }
    }
    return issues;
  },
});
