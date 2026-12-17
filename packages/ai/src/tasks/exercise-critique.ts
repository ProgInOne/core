import { RUNTIME_GENERATED_EXERCISE_TYPES } from '@proginone/shared';
import { z } from 'zod';
import type { LoadedSection } from '../context/builder.ts';
import { clip, data, tag } from '../context/sections.ts';
import { defineTask } from './define.ts';
import { parseJsonOutput } from './json-output.ts';

// exercise.critique (P1, docs/design/ai-system.md#exercisecritique-p1, D-104): a second review of
// a generated exercise that passed the execution checks. It looks at what runs cannot: ambiguous
// wording, wrong difficulty, off-concept, multiple correct answers, misleading hints, language.
// Background, ephemeral, structured output. The server skips it when usage is 80% or more (the
// exercise is marked "검토 생략").

export const CRITIQUE_VERDICTS = ['accept', 'revise', 'reject'] as const;
export type CritiqueVerdict = (typeof CRITIQUE_VERDICTS)[number];

export const CRITIQUE_ISSUE_KINDS = [
  'ambiguous',
  'wrong_difficulty',
  'off_concept',
  'multiple_correct',
  'misleading',
  'language',
] as const;
export type CritiqueIssueKind = (typeof CRITIQUE_ISSUE_KINDS)[number];

export const exerciseCritiqueInputSchema = z.object({
  type: z.enum(RUNTIME_GENERATED_EXERCISE_TYPES),
  /** Intended difficulty of the generation request. */
  difficulty: z.int().min(1).max(5),
  conceptIds: z.array(z.string().min(1).max(200)).min(1).max(3),
  /** The verified candidate (full spec; answers included for the review). */
  exercise: z.object({
    prompt: z.string().max(4000),
    code: z.string().max(8000).nullable(),
    spec: z.record(z.string(), z.unknown()),
    hints: z.array(z.string().max(500)).min(3).max(3),
    explanation: z.string().max(3000),
  }),
  /** Target concepts (data, not instructions). */
  concepts: z
    .array(
      z.object({
        id: z.string().max(200),
        title: z.string().max(200),
        summary: z.string().max(1500),
      }),
    )
    .min(1)
    .max(3),
});
export type ExerciseCritiqueInput = z.infer<typeof exerciseCritiqueInputSchema>;

export const exerciseCritiqueOutputSchema = z.object({
  verdict: z.enum(CRITIQUE_VERDICTS),
  issues: z
    .array(
      z.object({
        kind: z.enum(CRITIQUE_ISSUE_KINDS),
        detail: z.string().min(1).max(400),
      }),
    )
    .max(6),
  suggestedDifficulty: z.int().min(1).max(5).nullable().default(null),
});
export type ExerciseCritiqueOutput = z.infer<typeof exerciseCritiqueOutputSchema>;

export const EXERCISE_CRITIQUE_JSON_SCHEMA: Record<string, unknown> = {
  type: 'object',
  additionalProperties: false,
  required: ['verdict', 'issues', 'suggestedDifficulty'],
  properties: {
    verdict: { type: 'string', enum: [...CRITIQUE_VERDICTS] },
    issues: {
      type: 'array',
      maxItems: 6,
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['kind', 'detail'],
        properties: {
          kind: { type: 'string', enum: [...CRITIQUE_ISSUE_KINDS] },
          detail: { type: 'string', maxLength: 400 },
        },
      },
    },
    suggestedDifficulty: { type: ['integer', 'null'], minimum: 1, maximum: 5 },
  },
};

const INSTRUCTIONS = `[현재 작업: 생성 문제 검토]
- 실행 검증을 통과한 <exercise>가 학습자에게 낼 문제로 적절한지 검토한다. 정답이 있는지가 아니라
  문장이 모호하지 않은지, 의도한 난이도·개념에 맞는지를 본다.
- <concept_brief>의 설명과 견주어 개념에서 벗어난 내용(off_concept), 정답이 둘 이상 될 수 있는
  선택지(multiple_correct), 오해를 부르는 문장·힌트(misleading), 어색한 한국어(language)를 찾는다.
- 판단:
  - accept: 문제로 낼 수 있다(사소한 문제는 issues에 적어도 된다).
  - revise: 방향은 맞지만 문장·힌트·난이도를 고쳐야 한다.
  - reject: 정답이 성립하지 않거나 개념과 무관해 쓸 수 없다.
- wrong_difficulty면 suggestedDifficulty에 알맞은 난이도(1~5)를 적고, 아니면 null로 둔다.
- issues가 없으면 빈 배열로 둔다. issues의 detail은 무엇을 어떻게 고칠지 한 문장으로 쓴다.
- 응답은 지정된 JSON 형식으로만 한다.`;

const exerciseSection = (input: ExerciseCritiqueInput): LoadedSection => {
  const ex = input.exercise;
  const render = (specChars: number, textChars: number) =>
    tag(
      'exercise',
      { type: input.type, difficulty: input.difficulty },
      [
        tag('prompt', {}, data(clip(ex.prompt, textChars))),
        ...(ex.code === null ? [] : [tag('code', {}, data(clip(ex.code, textChars)))]),
        tag('hints', {}, ex.hints.map((h) => tag('hint', {}, data(clip(h, 400)))).join('\n')),
        tag('explanation', {}, data(clip(ex.explanation, textChars))),
        tag('public_spec', {}, data(clip(JSON.stringify(ex.spec), specChars))),
      ].join('\n'),
    );
  return {
    kind: 'exercise',
    ref: null,
    variants: [render(8000, 3000), render(4000, 1500), render(2000, 800)],
  };
};

const conceptsSection = (input: ExerciseCritiqueInput): LoadedSection => {
  const render = (chars: number) =>
    tag(
      'concept_brief',
      { count: input.concepts.length },
      input.concepts
        .map((c) => tag('concept', { id: c.id, title: c.title }, data(clip(c.summary, chars))))
        .join('\n'),
    );
  return {
    kind: 'concept_brief',
    ref: input.conceptIds.join(','),
    variants: [render(1500), render(600)],
  };
};

function clampCritique(value: unknown): unknown {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
  const v = value as Record<string, unknown>;
  const issues = Array.isArray(v['issues'])
    ? v['issues'].slice(0, 6).map((i: unknown) => {
        if (!i || typeof i !== 'object') return i;
        const r = { ...(i as Record<string, unknown>) };
        if (typeof r['detail'] === 'string') r['detail'] = clip(r['detail'], 400);
        return r;
      })
    : v['issues'];
  return {
    ...v,
    issues,
    suggestedDifficulty: v['suggestedDifficulty'] ?? null,
  };
}

export const exerciseCritique = defineTask<ExerciseCritiqueInput, ExerciseCritiqueOutput>({
  name: 'exercise.critique',
  version: 1,
  role: 'generator',
  priority: 'background',
  inputSchema: exerciseCritiqueInputSchema,
  streaming: false,
  stripMeta: false,
  effort: 'high',
  timeoutMs: 120_000,
  retry: { onBadOutput: 1, onTransient: 1, onPolicy: 1 },
  thread: 'ephemeral',
  context: {
    totalBudgetTokens: 12_000,
    sections: [
      {
        kind: 'exercise',
        required: true,
        priority: 9,
        maxTokens: 8_000,
        load: (_src, input) => Promise.resolve(exerciseSection(input)),
      },
      {
        kind: 'concept_brief',
        required: true,
        priority: 8,
        maxTokens: 2_000,
        load: (_src, input) => Promise.resolve(conceptsSection(input)),
      },
    ],
  },
  instructions: () => INSTRUCTIONS,
  userMessage: (input, context) =>
    [
      ...context.blocks,
      tag(
        'learner_question',
        { entry_point: 'critique', type: input.type, difficulty: input.difficulty },
        data('이 문제를 검토해 주세요.'),
      ),
    ].join('\n\n'),
  outputSchema: () => EXERCISE_CRITIQUE_JSON_SCHEMA,
  parse: (text) => parseJsonOutput(text, exerciseCritiqueOutputSchema, clampCritique),
  visibleText: (output) =>
    [output.verdict, ...output.issues.map((i) => `${i.kind}: ${i.detail}`)].join('\n'),
  postValidate: (output) => {
    if (
      output.verdict === 'reject' &&
      !output.issues.some(
        (i) => i.kind === 'ambiguous' || i.kind === 'multiple_correct' || i.kind === 'off_concept',
      )
    ) {
      // A reject must say why in the kinds that make an exercise unusable.
      return [
        {
          rule: 'critique',
          message:
            'reject는 ambiguous·multiple_correct·off_concept 중 하나의 근거가 있어야 합니다.',
        },
      ];
    }
    return [];
  },
});
