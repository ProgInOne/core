import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { checkContent } from './check.ts';
import {
  EXPECTATIONS_FILE,
  predictInputHash,
  serializeExpectations,
  type ExpectationStore,
} from './expectations.ts';
import type { CheckResult } from './check.ts';
import type { RunTask, VerifyOutcome } from './run-check.ts';
import { runCheck } from './run-check.ts';
import { LESSON, writeContent } from './test/fixture.ts';
import { TEST_LANGUAGE, testLanguage } from './test/language.ts';

const PREDICT = `${LESSON}.predict-hello`;
const PREDICT_YAML =
  'courses/js-basics/modules/01-start/lessons/01-first-program/exercises/002-predict.yaml';
const CODE = 'console.log("안녕");\n';
const EXPECTED = { kind: 'console', lines: ['안녕'] };

function contentWithPredict(
  options: { status?: 'draft' | 'approved'; spec?: Record<string, unknown> } = {},
) {
  return writeContent((f) => {
    f[PREDICT_YAML] = {
      id: PREDICT,
      type: 'predict_output',
      difficulty: 1,
      concepts: [{ id: 'js.basics.console-log', weight: 1 }],
      estimatedSeconds: 40,
      prompt: '무엇이 출력되나요?',
      spec: { lang: 'js', code: CODE, answerKind: 'console', ...options.spec },
      hints: ['a', 'b', 'c'],
      explanation: '안녕이 출력됩니다.',
      review:
        options.status === 'draft'
          ? { status: 'draft', draftedBy: 'ai:claude' }
          : { status: 'approved', draftedBy: 'ai:claude', reviewedBy: 'human' },
    };
  });
}

const spec = { lang: 'js', code: CODE, answerKind: 'console' };
const store = (
  inputHash = predictInputHash(TEST_LANGUAGE, spec),
  id = PREDICT,
): ExpectationStore => ({
  v: 1,
  entries: { [id]: { inputHash, expected: EXPECTED } },
});
const writeStore = (root: string, s: ExpectationStore | string) => {
  const file = join(root, EXPECTATIONS_FILE);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, typeof s === 'string' ? s : serializeExpectations(s));
};
const messagesFor = (root: string, language = TEST_LANGUAGE, file = PREDICT_YAML) =>
  checkContent(root, { language })
    .diagnostics.items.filter((d) => d.file === file)
    .map((d) => `${d.level} ${d.message}`);

/**
 * Verification tasks of the fixture: predict_output passes with `expected`, every other item is
 * skipped (no run needed). `fail` makes predict fail like a runner timeout.
 */
function tasksOf(first: CheckResult, mode: 'pass' | 'fail' = 'pass'): RunTask[] {
  return first.source.courses.flatMap((course) =>
    course.modules.flatMap((m) =>
      m.lessons.flatMap((lesson) =>
        lesson.exercises.map(({ file, data }) => {
          const outcome: VerifyOutcome =
            data.type !== 'predict_output'
              ? { status: 'skip', messages: [] }
              : mode === 'pass'
                ? { status: 'pass', messages: [], expected: EXPECTED }
                : { status: 'fail', messages: ['시간 안에 끝나지 않았습니다(timeout)'] };
          const verify = () => Promise.resolve(outcome);
          return {
            kind: 'exercise',
            id: data.id,
            file,
            type: data.type,
            ...(data.type === 'predict_output' ? { spec: data.spec } : {}),
            verify,
          };
        }),
      ),
    ),
  );
}

const runLanguage = (mode: 'pass' | 'fail' = 'pass') =>
  testLanguage({
    run: { tasks: (first) => tasksOf(first, mode) },
  });

describe('predictInputHash', () => {
  it('depends on what determines the answer, not on key order or other fields', () => {
    const base = predictInputHash(TEST_LANGUAGE, spec);
    expect(predictInputHash(TEST_LANGUAGE, { answerKind: 'console', code: CODE, lang: 'js' })).toBe(
      base,
    );
    expect(predictInputHash(TEST_LANGUAGE, { code: CODE, answerKind: 'console' })).toBe(base);
    expect(
      predictInputHash(TEST_LANGUAGE, { ...spec, misconceptionByAnswer: { x: 'js.mc.a' } }),
    ).toBe(base);
    expect(predictInputHash(TEST_LANGUAGE, { ...spec, expected: EXPECTED })).toBe(base);
    expect(predictInputHash(TEST_LANGUAGE, { ...spec, code: 'console.log(1);' })).not.toBe(base);
    expect(
      predictInputHash(TEST_LANGUAGE, { ...spec, choices: [{ id: 'a', text: '1' }] }),
    ).not.toBe(base);
  });
});

describe('expectations in check', () => {
  it('fills spec.expected from a fresh entry', () => {
    const root = contentWithPredict();
    writeStore(root, store());
    const result = checkContent(root, { language: TEST_LANGUAGE });
    expect(result.diagnostics.items.filter((d) => d.file === PREDICT_YAML)).toEqual([]);
    const ex = result.source.courses[0]?.modules[0]?.lessons[0]?.exercises.find(
      (e) => e.data.id === PREDICT,
    );
    expect(ex?.data.spec['expected']).toEqual(EXPECTED);
  });

  it('requires a key for approved exercises and warns for drafts', () => {
    expect(messagesFor(contentWithPredict())).toEqual([
      'error 실행 기대값이 아직 없습니다. pnpm content:check:run으로 계산하세요',
    ]);
    expect(messagesFor(contentWithPredict({ status: 'draft' }))).toEqual([
      'warning 실행 기대값이 아직 없습니다. pnpm content:check:run으로 계산하세요',
    ]);
  });

  it('reports a stale key when the code changed', () => {
    const root = contentWithPredict({ status: 'draft' });
    writeStore(root, store('0'.repeat(64)));
    expect(messagesFor(root)).toEqual([
      'warning 코드가 바뀌어 실행 기대값이 낡았습니다. pnpm content:check:run으로 다시 계산하세요',
    ]);
  });

  it('rejects a hand-written expected', () => {
    const root = contentWithPredict({ spec: { expected: EXPECTED } });
    expect(messagesFor(root)[0]).toContain('spec.expected는 직접 쓰지 않습니다');
  });

  it('flags unused entries and a malformed file', () => {
    const root = contentWithPredict({ status: 'draft' });
    writeStore(root, store(predictInputHash(TEST_LANGUAGE, spec), `${LESSON}.gone`));
    expect(messagesFor(root, TEST_LANGUAGE, EXPECTATIONS_FILE)[0]).toContain(`${LESSON}.gone`);
    writeStore(root, '{"v": 2}');
    expect(messagesFor(root, TEST_LANGUAGE, EXPECTATIONS_FILE)[0]).toContain(
      '형식이 맞지 않습니다',
    );
  });
});

describe('runCheck', () => {
  it('verifies, writes the expectation file, and re-checks with it', async () => {
    const root = contentWithPredict();
    const result = await runCheck(root, { language: runLanguage() });
    expect(result.ok).toBe(true);
    expect(result.wrote).toEqual([join(root, EXPECTATIONS_FILE)]);
    expect(readFileSync(join(root, EXPECTATIONS_FILE), 'utf8')).toBe(
      serializeExpectations(store()),
    );
    expect(result.items.map((i) => [i.id, i.outcome.status])).toEqual([
      [`${LESSON}.mcq-what-is-console`, 'skip'],
      [PREDICT, 'pass'],
      [`${LESSON}.check-log-prints`, 'skip'],
      [`${LESSON}.try-say-hello`, 'skip'],
    ]);
    expect(result.diagnostics.errorCount).toBe(0);

    const again = await runCheck(root, { language: runLanguage() });
    expect(again).toMatchObject({ expectationsChanged: false, wrote: [], ok: true });
  });

  it('rechecks with the fresh key, so answer-dependent rules see it', async () => {
    const root = contentWithPredict();
    const seen: unknown[] = [];
    const language = testLanguage({
      exercises: {
        validateSpec: (_type, value) => {
          seen.push((value as Record<string, unknown>)['expected']);
          return { ok: true };
        },
      },
      run: { tasks: (first) => tasksOf(first) },
    });
    const result = await runCheck(root, { language });
    expect(seen).toContainEqual(EXPECTED);
    expect(result.ok).toBe(true);
  });

  it('fails without writing when frozen and out of date', async () => {
    const root = contentWithPredict();
    const result = await runCheck(root, { language: runLanguage(), frozen: true });
    expect(result).toMatchObject({ ok: false, expectationsChanged: true, wrote: [] });
    expect(result.diagnostics.items.map((d) => d.message)).toContain(
      '실행 기대값 파일이 최신이 아닙니다. pnpm content:check:run을 실행하고 바뀐 파일을 커밋하세요',
    );
  });

  it('fails on a failed verification and does not run after schema errors', async () => {
    const failing = await runCheck(contentWithPredict(), { language: runLanguage('fail') });
    expect(failing.ok).toBe(false);
    expect(failing.items.find((i) => i.id === PREDICT)?.outcome.messages[0]).toContain('timeout');

    const brokenLanguage = testLanguage({
      exercises: {
        validateSpec: (type, value) =>
          (value as Record<string, unknown>)['answerKind'] === 'nope'
            ? { ok: false, errors: ['answerKind'] }
            : { ok: true },
      },
      run: { tasks: (first) => tasksOf(first) },
    });
    const broken = await runCheck(contentWithPredict({ spec: { answerKind: 'nope' } }), {
      language: brokenLanguage,
    });
    expect(broken).toMatchObject({ ran: false, ok: false, items: [] });
  });
});
