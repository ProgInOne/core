import {
  buildResult,
  COMMON_EXERCISE_TYPES,
  createExerciseRegistry,
  normalizeLeakText,
  registerExerciseType,
  type ExerciseTypeDef,
} from '@proginone/exercise-core';
import { z } from 'zod';
import type { AppIdentity } from '../identity.ts';
import type { CodeRunner, LanguageKit, RunSource } from '../language.ts';

// A language without a language: the common choice types plus one fake code type, so the
// learning layer's tests run without a real runner. The language apps test their own types.

export const TEST_APP: AppIdentity = {
  displayName: 'ProgInOne Test',
  dataFolderName: 'ProgInOne Test',
  defaultPort: 4310,
  webDevPort: 5199,
};

const filesSchema = z.object({
  files: z
    .array(z.object({ path: z.string().min(1).max(64), content: z.string().max(10_000) }))
    .min(1)
    .max(4),
});

/** `echo_code`: the learner writes files; the run's stdout must equal `expected`. */
export const echoSpecSchema = z.object({
  starter: filesSchema,
  solution: filesSchema,
  /** Answer key. */
  expected: z.string(),
  /** Written from an empty starter (작성형). */
  writing: z.boolean().default(false),
  misconceptionIfWrong: z.string().optional(),
});
export type EchoSpec = z.infer<typeof echoSpecSchema>;
const echoPublicSchema = z.object({ starter: filesSchema });
const echoAnswerSchema = filesSchema;
export type EchoAnswer = z.infer<typeof echoAnswerSchema>;

export const echoRunSchema = z.object({
  status: z.enum(['ok', 'error', 'crashed']),
  stdout: z.string().max(10_000),
});
export type EchoRun = z.infer<typeof echoRunSchema>;
export interface EchoPlan {
  files: EchoAnswer['files'];
  purpose: string;
}

const echoCode: ExerciseTypeDef<
  EchoSpec,
  z.infer<typeof echoPublicSchema>,
  EchoAnswer,
  EchoRun,
  EchoPlan
> = {
  id: 'echo_code',
  version: 1,
  category: 'production',
  specSchema: echoSpecSchema,
  publicSpecSchema: echoPublicSchema,
  answerSchema: echoAnswerSchema,
  requiresRun: () => true,
  writing: (spec) => spec.writing,
  redact: (spec) => ({ starter: spec.starter }),
  buildRunPlan: (_spec, answer, options) => ({ files: answer.files, purpose: options.purpose }),
  grade: ({ spec, run }) => {
    const outcome =
      run?.status === 'crashed'
        ? 'sandbox_failure'
        : run?.status === 'error'
          ? 'learner_failure'
          : 'ok';
    const passed = run?.status === 'ok' && run.stdout === spec.expected;
    return buildResult({
      typeId: 'echo_code',
      version: 1,
      correct: passed,
      score: passed ? 1 : 0,
      run: outcome,
      feedback: passed
        ? []
        : [{ level: 'error', code: 'ECHO_MISMATCH', message: '출력이 기대와 달라요.' }],
      checkResults: [
        { id: 'output', kind: 'stdout', passed, required: true, weight: 1, visible: true },
      ],
      misconceptionIds: passed ? [] : [spec.misconceptionIfWrong],
    });
  },
  verify: () => [],
  leakFingerprints: (spec) => [normalizeLeakText(spec.expected)],
};

export const testRegistry = createExerciseRegistry<EchoRun, EchoPlan>({
  types: [...COMMON_EXERCISE_TYPES, registerExerciseType(echoCode)],
  parseRun: (raw) => {
    const parsed = echoRunSchema.safeParse(raw);
    return parsed.success
      ? { success: true, data: parsed.data }
      : { success: false, error: parsed.error.message };
  },
});

const common = {
  registry: testRegistry,
  solutionView: (typeId: string, spec: unknown) =>
    typeId === 'echo_code'
      ? { kind: 'files' as const, files: (spec as EchoSpec).solution.files }
      : undefined,
  answerView: (typeId: string, _spec: unknown, answer: unknown) => {
    if (typeId !== 'echo_code') return undefined;
    const parsed = echoAnswerSchema.safeParse(answer);
    return parsed.success ? { kind: 'files' as const, files: parsed.data.files } : undefined;
  },
  drafts: {
    exerciseTypes: ['echo_code'],
    isEditableExample: (p: Readonly<Record<string, unknown>>) =>
      p['lang'] === 'echo' && p['editable'] !== false,
  },
};

/** The browser runs the code and sends the result (like the JavaScript app). */
export function clientRunSource(): RunSource<EchoRun, EchoPlan> {
  return {
    kind: 'client',
    parse: (raw) => {
      const parsed = echoRunSchema.safeParse(raw);
      return parsed.success
        ? { success: true, data: parsed.data }
        : { success: false, error: parsed.error.message };
    },
    store: (run) => ({ v: 1, truncated: false, result: { ...run } }),
    statusOf: (run) => run.status,
  };
}

/** The browser runs the code and sends the result (like the JavaScript app). */
export function clientLanguage(): LanguageKit<EchoRun, EchoPlan> {
  return { ...common, runSource: clientRunSource() };
}

/** The server runs the code when grading (like the Go app). */
export function serverRunSource(
  runner?: CodeRunner<EchoPlan, EchoRun>,
): RunSource<EchoRun, EchoPlan> {
  return {
    kind: 'server',
    ...(runner ? { runner } : {}),
    unavailableMessage: '코드를 실행할 수 없어요.',
    unavailableReason: 'runner-unavailable',
    clientRunMessage: '코드는 서버가 실행해요. 실행 결과를 보내지 마세요.',
  };
}

/** The server runs the code when grading (like the Go app). */
export function serverLanguage(
  runner?: CodeRunner<EchoPlan, EchoRun>,
): LanguageKit<EchoRun, EchoPlan> {
  return { ...common, runSource: serverRunSource(runner) };
}

/** A language that chooses the run source per exercise type and spec (React + Next). */
export function resolvingLanguage(
  resolve: (typeId: string, spec: unknown) => RunSource<EchoRun, EchoPlan>,
): LanguageKit<EchoRun, EchoPlan> {
  return { ...common, runSource: { resolve } };
}
