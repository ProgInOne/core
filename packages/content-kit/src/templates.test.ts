import { describe, expect, it } from 'vitest';
import { checkContent } from './check.ts';
import {
  emptyStore,
  TEMPLATE_EXPECTATIONS_FILE,
  writeExpectations,
  type ExpectationStore,
} from './expectations.ts';
import { runCheck } from './run-check.ts';
import { variantInputHash, type CheckedTemplate } from './templates.ts';
import { fakeEngine, TEST_LANGUAGE, testLanguage } from './test/language.ts';
import { writeContent } from './test/fixture.ts';

const TEMPLATE = 'js-basics.start.first-program.t.mcq-x';
const TEMPLATE_YAML =
  'courses/js-basics/modules/01-start/lessons/01-first-program/templates/001-mcq.yaml';

const engine = fakeEngine();
const language = testLanguage({
  templates: {
    languages: ['javascript'],
    types: new Set(['mcq_single', 'predict_output']),
    engine,
  },
});

function withTemplate(f: Record<string, unknown>, sampleSize = 5) {
  f[TEMPLATE_YAML] = {
    id: TEMPLATE,
    type: 'mcq_single',
    difficulty: 1,
    concepts: [{ id: 'js.basics.console-log', weight: 1 }],
    estimatedSeconds: 40,
    params: { n: { kind: 'int', min: 1, max: 10 } },
    render: { prompt: '{{ n }}을 출력하나요?' },
    spec: { options: [] },
    hints: ['a', 'b', 'c'],
    explanation: '출력합니다.',
    variantPolicy: { sampleSize },
    review: { status: 'approved', draftedBy: 'ai:claude', reviewedBy: 'human' },
  };
}

const contentWithTemplate = (sampleSize = 5) =>
  writeContent((f) => {
    withTemplate(f, sampleSize);
  });

const checked = (root: string) => checkContent(root, { language }).templates;
const templateOf = (root: string): CheckedTemplate | undefined => checked(root)[0];

describe('checkTemplates', () => {
  it('instantiates the sample seeds into a distinct pool', () => {
    const root = contentWithTemplate();
    const tpl = templateOf(root);
    expect(tpl?.variants).toHaveLength(5);
    expect(tpl?.spaceSize).toBe(100);
    expect(new Set(tpl?.variants.map((v) => v.variantId)).size).toBe(5);
  });

  it('keeps the full 64-bit seed in variant IDs', () => {
    const tpl = templateOf(contentWithTemplate());
    const seeds = engine.sampleSeeds(TEMPLATE, 5);
    expect(tpl?.variants.map((v) => v.variantId)).toEqual(
      seeds.map((s) => `${TEMPLATE}@${s.toString(16)}`),
    );
    // Seeds above Number.MAX_SAFE_INTEGER differ only in their low bits.
    expect(seeds[0]).toBeGreaterThan(BigInt(Number.MAX_SAFE_INTEGER));
    expect(new Set(tpl?.variants.map((v) => v.variantId)).size).toBe(5);
  });

  it('requires execution records for approved templates', () => {
    const root = contentWithTemplate();
    const messages = checkContent(root, { language }).diagnostics.items.map((d) => d.message);
    expect(messages).toContain(
      '변형 5개가 아직 실행 검증되지 않았습니다. pnpm content:check:run으로 검증하세요',
    );
  });

  it('marks variants verified by a fresh record', () => {
    const root = contentWithTemplate();
    const tpl = templateOf(root);
    const store: ExpectationStore = emptyStore();
    for (const v of tpl?.variants ?? [])
      store.entries[v.variantId] = {
        inputHash: variantInputHash(TEST_LANGUAGE, 'mcq_single', v.spec),
        expected: null,
      };
    writeExpectations(root, store, TEMPLATE_EXPECTATIONS_FILE);
    const result = checkContent(root, { language });
    expect(result.templates[0]?.variants.every((v) => v.verified)).toBe(true);
    expect(result.diagnostics.items).toEqual([]);
  });

  it('rejects a template outside the language’s templated courses', () => {
    const root = writeContent((f) => {
      (f['courses/js-basics/course.yaml'] as Record<string, unknown>)['language'] = 'css';
      withTemplate(f);
    });
    const messages = checkContent(root, { language }).diagnostics.items.map((d) => d.message);
    expect(messages).toContain('이 과정 언어에서는 템플릿을 쓸 수 없습니다: css');
  });

  it('writes template variants through check --run', async () => {
    const root = contentWithTemplate();
    const runLanguage = testLanguage({
      templates: { languages: ['javascript'], types: new Set(['mcq_single']), engine },
      run: {
        tasks: (first) =>
          first.templates.flatMap((tpl) =>
            tpl.variants.map((v) => ({
              kind: 'template' as const,
              id: v.variantId,
              file: tpl.file,
              type: tpl.source.type,
              spec: v.spec,
              template: true,
              verify: () => Promise.resolve({ status: 'pass' as const, messages: [] }),
            })),
          ),
      },
    });
    const result = await runCheck(root, { language: runLanguage });
    expect(result.ok).toBe(true);
    expect(result.items.filter((i) => i.kind === 'template')).toHaveLength(5);
    expect(result.wrote).toContain(`${root}/${TEMPLATE_EXPECTATIONS_FILE}`);
    expect(checkContent(root, { language }).templates[0]?.variants.every((v) => v.verified)).toBe(
      true,
    );
  });
});
