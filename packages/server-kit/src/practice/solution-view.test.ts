import { solutionViewSchema } from '@proginone/shared';
import { describe, expect, it } from 'vitest';
import { CORRECT, WRONG } from '../test/answers.ts';
import { ANSWER_MARKERS, ECHO, EX, FIXTURE_EXERCISES } from '../test/content-fixture.ts';
import { clientLanguage, testRegistry } from '../test/language.ts';

const language = clientLanguage();
const parseSpec = testRegistry.parseSpec;
import { answerView, solutionView } from './solution-view.ts';

const viewOf = (id: string) => {
  const ex = FIXTURE_EXERCISES.find((e) => e.id === id);
  if (!ex) throw new Error(`no fixture ${id}`);
  return solutionView(language, ex.type, parseSpec(ex.type, ex.spec));
};

describe('solutionView', () => {
  it.each(FIXTURE_EXERCISES.map((e) => [e.type, e.id]))(
    '%s: conforms to the shared schema and is not empty',
    (_type, id) => {
      const view = viewOf(id);
      expect(solutionViewSchema.safeParse(view).success).toBe(true);
      expect(view.kind).not.toBe('none');
    },
  );

  it('lists every correct option of mcq_multi', () => {
    expect(viewOf(EX.mcqMulti)).toEqual({
      kind: 'choices',
      choices: [
        { id: 'a', text: '`fmt.Println`은 값을 출력한다' },
        { id: 'b', text: '문장은 위에서 아래로 실행된다' },
      ],
    });
  });

  it('names the correct option of mcq_single', () => {
    expect(viewOf(EX.mcqOutput)).toEqual({ kind: 'choice', choiceId: 'b', text: '`2`' });
  });

  it('states the true_false verdict, with the reason when one is asked for', () => {
    expect(viewOf(EX.trueFalse)).toEqual({ kind: 'text', text: '거짓이에요.' });
    const spec = parseSpec('true_false', {
      statement: 's',
      answer: true,
      requireReason: true,
      reasons: [
        { id: 'r1', text: '이유 하나', correct: true },
        { id: 'r2', text: '이유 둘' },
      ],
    });
    expect(solutionView(language, 'true_false', spec)).toEqual({
      kind: 'text',
      text: '참이에요. 이유: 이유 하나',
    });
  });
});

describe('answerView', () => {
  const answerOf = (id: string, answer: unknown) => {
    const ex = FIXTURE_EXERCISES.find((e) => e.id === id);
    if (!ex) throw new Error(`no fixture ${id}`);
    return answerView(language, ex.type, parseSpec(ex.type, ex.spec), answer);
  };

  it.each(FIXTURE_EXERCISES.filter((e) => WRONG[e.id] !== undefined).map((e) => [e.type, e.id]))(
    '%s: shows the wrong answer without answer-key text',
    (_type, id) => {
      const view = answerOf(id, WRONG[id]);
      expect(solutionViewSchema.safeParse(view).success).toBe(true);
      expect(view.kind).not.toBe('none');
      for (const marker of ANSWER_MARKERS) expect(JSON.stringify(view)).not.toContain(marker);
    },
  );

  it('words the learner answer per type', () => {
    expect(answerOf(EX.trueFalse, WRONG[EX.trueFalse])).toEqual({
      kind: 'text',
      text: '참이라고 답했어요.',
    });
    expect(answerOf(EX.mcqOutput, WRONG[EX.mcqOutput])).toEqual({
      kind: 'choice',
      choiceId: 'a',
      text: '`11`',
    });
    expect(answerOf(EX.multiParts, WRONG[EX.multiParts])).toEqual({
      kind: 'choices',
      choices: [
        { id: 'a', text: '`package main`' },
        { id: 'c', text: '`fmt.Println`이 값을 돌려주는 부분' },
      ],
    });
    expect(answerOf(EX.multiParts, CORRECT[EX.multiParts])).toEqual(viewOf(EX.multiParts));
  });

  it('falls back to none for an answer of another shape', () => {
    expect(answerOf(EX.trueFalse, { value: 'yes' })).toEqual({ kind: 'none' });
    expect(answerView(language, 'unknown_type', {}, {})).toEqual({ kind: 'none' });
  });
});

describe('language views', () => {
  it('asks the language for its own types', () => {
    const spec = parseSpec(ECHO.type, ECHO.spec);
    expect(solutionView(language, ECHO.type, spec)).toMatchObject({ kind: 'files' });
    expect(
      answerView(language, ECHO.type, spec, { files: [{ path: 'main.txt', content: 'x' }] }),
    ).toEqual({ kind: 'files', files: [{ path: 'main.txt', content: 'x' }] });
    // Without language views, other types show nothing.
    expect(solutionView({}, ECHO.type, spec)).toEqual({ kind: 'none' });
    expect(answerView({}, ECHO.type, spec, {})).toEqual({ kind: 'none' });
  });
});
