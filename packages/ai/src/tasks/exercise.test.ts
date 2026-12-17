import { describe, expect, it } from 'vitest';
import { MockProvider } from '../provider/mock/mock-provider.ts';
import { TaskRunner } from '../runner.ts';
import { fakeSource } from '../test/fake-source.ts';
import { TEST_PROFILE } from '../test/profile.ts';
import { exerciseCritique, EXERCISE_CRITIQUE_JSON_SCHEMA } from './exercise-critique.ts';
import { exerciseGenerate, type ExerciseGenerateInput } from './exercise-generate.ts';

// exercise.generate and exercise.critique (P1, D-104): structured output with the type's spec
// JSON Schema, prompt context sections, and the semantic checks that trigger a retry.

const setup = () => {
  const provider = new MockProvider({ deltaDelayMs: 0 });
  return {
    provider,
    runner: new TaskRunner({
      provider,
      profile: TEST_PROFILE,
      now: () => 1_000,
      sleep: () => Promise.resolve(),
    }),
  };
};

const specSchema: Record<string, unknown> = {
  type: 'object',
  additionalProperties: false,
  required: ['options', 'correct'],
  properties: {
    options: { type: 'array', minItems: 3, items: { type: 'string' } },
    correct: { type: 'string' },
  },
};

const input: ExerciseGenerateInput = {
  conceptIds: ['js.loops.for'],
  exerciseType: 'mcq_single',
  difficulty: 2,
  count: 2,
  focus: 'variety',
  avoidExerciseIds: ['js-basics.start.for-loops.mcq-old'],
  specJsonSchema: specSchema,
  conceptBriefs: [
    {
      id: 'js.loops.for',
      title: 'for 문',
      summary: '조건이 참인 동안 본문을 반복합니다.',
      misconceptions: [
        {
          id: 'js.mc.for-off-by-one',
          title: '경계를 하나 적게 셈',
          description: 'i <= n과 i < n을 헷갈립니다.',
        },
      ],
    },
  ],
  examples: [
    {
      type: 'mcq_single',
      difficulty: 2,
      prompt: '예시 문제',
      code: null,
      publicSpec: '{"options":["a","b","c"]}',
    },
  ],
  avoid: [
    {
      id: 'js-basics.start.for-loops.mcq-old',
      type: 'mcq_single',
      summary: '반복 횟수를 묻는 문제',
    },
  ],
};

const generated = (over: Record<string, unknown> = {}) =>
  JSON.stringify({
    exercises: [
      {
        type: 'mcq_single',
        difficulty: 2,
        prompt: 'for 문이 출력하는 값은?',
        code: 'for (let i = 0; i < 3; i++) console.log(i);',
        conceptIds: [{ id: 'js.loops.for', weight: 'primary' }],
        spec: { options: ['0 1 2', '1 2 3', '2 3 4'], correct: 'a' },
        hints: ['i의 시작 값을 보세요.', '조건이 참인 동안 실행해요.', '0부터 2까지 출력돼요.'],
        explanation: 'i가 0, 1, 2일 때 출력합니다.',
        targetsMisconceptionIds: ['js.mc.for-off-by-one'],
        authoringNotes: '경계 비교를 확인하는 문제',
        rubric: { concepts: 1, reasoning: 1, implementation: 0, trap: 1 },
        ...over,
      },
    ],
  });

const critiqueInput = {
  type: 'mcq_single' as const,
  difficulty: 2,
  conceptIds: ['js.loops.for'],
  exercise: {
    prompt: '다음 코드의 출력은?',
    code: 'for (let i = 0; i < 3; i++) console.log(i);',
    spec: { options: ['0 1 2', '1 2 3', '0 1 2 3'], correct: 'a' },
    hints: ['시작 값', '조건', '끝 값'] as [string, string, string],
    explanation: '0부터 2까지 출력합니다.',
  },
  concepts: [{ id: 'js.loops.for', title: 'for 문', summary: '반복합니다.' }],
};

describe('exercise.generate', () => {
  it('forces the type spec JSON Schema and builds the context from the brief', async () => {
    const { provider, runner } = setup();
    provider.enqueue({ text: generated() });
    const result = await runner.run(exerciseGenerate, input, { source: fakeSource() });
    expect(result.status).toBe('ok');
    expect(result.output?.exercises[0]?.spec).toEqual({
      options: ['0 1 2', '1 2 3', '2 3 4'],
      correct: 'a',
    });

    const req = provider.requests[0];
    expect(req).toMatchObject({ effort: 'high', thread: { kind: 'ephemeral' } });
    const schema = req?.outputSchema as {
      properties: {
        exercises: { items: { properties: { spec: unknown; type: { enum: string[] } } } };
      };
    };
    expect(schema.properties.exercises.items.properties.spec).toEqual(specSchema);
    expect(schema.properties.exercises.items.properties.type.enum).toEqual(['mcq_single']);

    const prompt = req?.input ?? '';
    expect(prompt).toContain('<concept_brief');
    expect(prompt).toContain('for 문');
    expect(prompt).toContain('경계를 하나 적게 셈');
    expect(prompt).toContain('<authoring_guide type="mcq_single"');
    expect(prompt).toContain('<spec_json_schema type="mcq_single"');
    expect(prompt).toContain('<examples');
    expect(prompt).toContain('<avoid');
    expect(prompt).toContain('js-basics.start.for-loops.mcq-old');
    expect(result.record).toMatchObject({
      taskName: 'exercise.generate',
      taskVersion: 1,
      effort: 'high',
    });
  });

  it('retries when a candidate breaks the requested type or uses an unrequested concept', async () => {
    const { provider, runner } = setup();
    provider.enqueue({ text: generated({ type: 'true_false' }) }, { text: generated() });
    const result = await runner.run(exerciseGenerate, input, { source: fakeSource() });
    expect(result.status).toBe('ok');
    expect(result.record.retries).toBe(1);
    expect(provider.requests).toHaveLength(2);
    expect(result.output?.exercises).toHaveLength(1);
  });

  it('clamps overlong text and fills optional lists', async () => {
    const { provider, runner } = setup();
    provider.enqueue({
      text: JSON.stringify({
        exercises: [
          {
            type: 'mcq_single',
            difficulty: 2,
            prompt: 'prompt',
            code: null,
            conceptIds: [{ id: 'js.loops.for', weight: 'primary' }],
            spec: { options: ['a', 'b', 'c'], correct: 'a' },
            hints: ['h1', 'h2', 'h3'],
            explanation: 'x'.repeat(3100),
            rubric: { concepts: 1, reasoning: 1, implementation: 0, trap: 1 },
          },
        ],
      }),
    });
    const result = await runner.run(exerciseGenerate, input, { source: fakeSource() });
    expect(result.status).toBe('ok');
    const ex = result.output?.exercises[0];
    expect(ex?.explanation).toHaveLength(3000);
    expect(ex?.targetsMisconceptionIds).toEqual([]);
    expect(ex?.authoringNotes).toBe('');
  });
});

describe('exercise.critique', () => {
  const critique = (over: Record<string, unknown> = {}) =>
    JSON.stringify({ verdict: 'accept', issues: [], suggestedDifficulty: null, ...over });

  it('reviews a verified candidate against its concepts', async () => {
    const { provider, runner } = setup();
    provider.enqueue({ text: critique() });
    const result = await runner.run(exerciseCritique, critiqueInput, { source: fakeSource() });
    expect(result.status).toBe('ok');
    expect(result.output).toEqual({ verdict: 'accept', issues: [], suggestedDifficulty: null });
    const req = provider.requests[0];
    expect(req).toMatchObject({ effort: 'high' });
    expect(req?.outputSchema).toBe(EXERCISE_CRITIQUE_JSON_SCHEMA);
    const prompt = req?.input ?? '';
    expect(prompt).toContain('<exercise type="mcq_single" difficulty="2"');
    expect(prompt).toContain('for (let i = 0; i < 3; i++)');
    expect(prompt).toContain('<concept_brief');
    expect(prompt).toContain('for 문');
  });

  it('asks for a reason when a candidate is rejected', async () => {
    const { provider, runner } = setup();
    provider.enqueue(
      { text: critique({ verdict: 'reject', issues: [] }) },
      {
        text: critique({
          verdict: 'reject',
          issues: [{ kind: 'multiple_correct', detail: 'b도 같은 출력입니다.' }],
        }),
      },
    );
    const result = await runner.run(exerciseCritique, critiqueInput, { source: fakeSource() });
    expect(result.status).toBe('ok');
    expect(result.record.retries).toBe(1);
    expect(result.output?.issues[0]?.kind).toBe('multiple_correct');
  });

  it('keeps a suggested difficulty and clips issues', async () => {
    const { provider, runner } = setup();
    provider.enqueue({
      text: JSON.stringify({
        verdict: 'revise',
        issues: [{ kind: 'wrong_difficulty', detail: 'd'.repeat(450) }],
        suggestedDifficulty: 4,
      }),
    });
    const result = await runner.run(exerciseCritique, critiqueInput, { source: fakeSource() });
    expect(result.status).toBe('ok');
    expect(result.output?.suggestedDifficulty).toBe(4);
    expect(result.output?.issues[0]?.detail).toHaveLength(400);
  });
});
