import { SETTINGS_DEFAULTS, type ExerciseView, type PracticeSetView } from '@proginone/shared';
import { screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CodeItemLayoutProps, WebLanguageKit } from '../language/language.tsx';
import {
  renderApp,
  TEST_CLIENT_LANGUAGE,
  TEST_LANGUAGE,
  TEST_SERVER_PREVIEW_LANGUAGE,
} from '../test/render-app.tsx';
import { TEST_CLIENT_RUN } from '../test/test-language.tsx';
import {
  attemptResponse,
  item,
  lesson,
  LESSON_ID,
  MCQ,
  mcqView,
  practiceSet,
  SET_ID,
} from '../test/practice-fixtures.ts';

// How the practice screens use the language kit: code types (`demo_code` of the test language),
// the `client` run, the code layout, older drafts and the practice mode override.

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

const CODE = `${LESSON_ID}.code-greet`;

function codeView(over: Partial<ExerciseView> = {}): ExerciseView {
  return {
    ...mcqView,
    id: CODE,
    type: 'demo_code',
    prompt: '인사를 출력하세요.',
    publicSpec: { starter: '' },
    hintCount: 0,
    requiresRun: false,
    ...over,
  };
}

const codeSet = () =>
  practiceSet({ items: [item(0, CODE, 'demo_code'), item(1, MCQ, 'mcq_single')] });

function api(
  view: ExerciseView = codeView(),
  {
    engineApplied = true,
    set = codeSet(),
  }: { engineApplied?: boolean; set?: PracticeSetView } = {},
) {
  let attempts = 0;
  return (method: string, path: string) => {
    if (path === '/settings') return { body: SETTINGS_DEFAULTS };
    if (path === `/lessons/${encodeURIComponent(LESSON_ID)}`) return { body: lesson };
    if (path === `/practice-sets/${SET_ID}`) return { body: set };
    if (path.startsWith(`/exercises/${encodeURIComponent(CODE)}?`)) return { body: view };
    if (path.startsWith(`/exercises/${encodeURIComponent(MCQ)}?`)) return { body: mcqView };
    if (path === `/code-drafts/exercises/${encodeURIComponent(CODE)}`) {
      return method === 'GET' ? { body: { draft: null } } : { body: { ok: true } };
    }
    if (method === 'POST' && path === '/attempts') {
      attempts++;
      const res = attemptResponse(set, set.items[0]?.id ?? '', 'incorrect', { attempts });
      return {
        status: 201,
        body: { ...res, attempt: { ...res.attempt, engineApplied } },
      };
    }
    return undefined;
  };
}

const open = (handler: ReturnType<typeof api>, language: WebLanguageKit = TEST_LANGUAGE) =>
  renderApp(`/learn/${LESSON_ID}?mode=practice&set=${SET_ID}&i=1`, handler, { language });

describe('code exercises', () => {
  it('ask for confidence on the first submission only', async () => {
    const user = userEvent.setup();
    const { calls } = open(api());
    expect(await screen.findByText('코드 작성')).toBeVisible();
    await user.type(await screen.findByRole('textbox', { name: '코드' }), 'print("안녕")');
    await user.click(screen.getByRole('button', { name: /확실해요/ }));
    expect(await screen.findByRole('heading', { name: '정답이 아니에요.' })).toBeVisible();
    expect(calls.find((c) => c.path === '/attempts')?.body).toMatchObject({
      answer: { files: [{ path: 'main.demo', content: 'print("안녕")' }] },
      confidence: 'sure',
    });

    // Fixing the same code again is not a new guess: one submit button, no confidence.
    await user.click(screen.getByRole('button', { name: '다시 풀기' }));
    expect(screen.queryByRole('button', { name: /확실해요/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^제출/ }));
    await waitFor(() => {
      expect(calls.filter((c) => c.path === '/attempts')).toHaveLength(2);
    });
    expect(calls.filter((c) => c.path === '/attempts').at(-1)?.body).toMatchObject({
      confidence: null,
    });
  });

  it('use the single column, or the layout of the language', async () => {
    const first = open(api());
    const textbox = await screen.findByRole('textbox', { name: '코드' });
    expect(textbox.closest('.practice-layout')).toHaveClass('practice-layout--single');
    first.unmount();

    function Split({ typeId, problem, work, className, ...rest }: CodeItemLayoutProps) {
      return (
        <div {...rest} className={className} data-layout={typeId}>
          <section aria-label="문제 패널">{problem}</section>
          <section aria-label="작업 패널">{work}</section>
        </div>
      );
    }
    open(api(), { ...TEST_LANGUAGE, CodeItemLayout: Split });
    const work = await screen.findByRole('region', { name: '작업 패널' });
    expect(within(work).getByRole('textbox', { name: '코드' })).toBeVisible();
    const problem = screen.getByRole('region', { name: '문제 패널' });
    expect(within(problem).getByText('인사를 출력하세요.')).toBeVisible();
    expect(problem.closest('[data-layout]')).toHaveClass('practice-layout--code');
  });

  it('start from a draft the app saved in an older format', async () => {
    const legacy = vi.fn((key: { setId: string; itemId: string }) => ({
      files: [{ path: 'main.demo', content: '// 예전 초안' }],
      updatedAt: 0,
      practiceSetItemId: key.itemId,
    }));
    open(api(), {
      ...TEST_LANGUAGE,
      exercises: { ...TEST_LANGUAGE.exercises, loadLegacyDraft: legacy },
    });
    expect(await screen.findByRole('textbox', { name: '코드' })).toHaveValue('// 예전 초안');
    expect(legacy).toHaveBeenCalledWith({ setId: SET_ID, itemId: codeSet().items[0]?.id });
  });
});

describe('the run of a code exercise', () => {
  it('server: says nothing about a run environment when a submission is not recorded', async () => {
    const user = userEvent.setup();
    open(api(codeView(), { engineApplied: false }));
    await user.type(await screen.findByRole('textbox', { name: '코드' }), 'x');
    await user.click(screen.getByRole('button', { name: /확실해요/ }));
    expect(
      await screen.findByText('이번 제출은 기록에 반영하지 않았어요. 다시 제출해 주세요.'),
    ).toBeVisible();
  });

  it('client: runs through the runtime and sends the run with the answer', async () => {
    const user = userEvent.setup();
    const { calls } = open(
      api(codeView({ requiresRun: true }), { engineApplied: false }),
      TEST_CLIENT_LANGUAGE,
    );
    await user.type(await screen.findByRole('textbox', { name: '코드' }), 'print(1)');
    await user.click(screen.getByRole('button', { name: '실행' }));
    expect(screen.getByText('실행함: print(1)')).toBeVisible();
    expect(screen.getByText('실행을 마쳤어요.')).toBeVisible();

    await user.click(screen.getByRole('button', { name: /확실해요/ }));
    expect(
      await screen.findByText(
        '실행 환경 문제로 이번 제출은 기록에 반영하지 않았어요. 다시 제출해 주세요.',
      ),
    ).toBeVisible();
    expect(calls.find((c) => c.path === '/attempts')?.body).toMatchObject({
      runResult: { status: 'ok', code: 'print(1)' },
    });
  });

  it('client: the run shortcut runs without grading', async () => {
    const user = userEvent.setup();
    const { calls } = open(api(codeView({ requiresRun: true })), TEST_CLIENT_LANGUAGE);
    await user.type(await screen.findByRole('textbox', { name: '코드' }), 'print(2)');
    await user.keyboard("{Control>}'{/Control}");
    expect(await screen.findByText('실행함: print(2)')).toBeVisible();
    expect(calls.some((c) => c.path === '/attempts')).toBe(false);
  });

  it('server preview: runs in the item runtime but sends no browser run result', async () => {
    const user = userEvent.setup();
    const { calls } = open(
      api(codeView({ requiresRun: true }), { engineApplied: false }),
      TEST_SERVER_PREVIEW_LANGUAGE,
    );
    await user.type(await screen.findByRole('textbox', { name: '코드' }), 'print(1)');
    await user.click(screen.getByRole('button', { name: '실행' }));
    expect(screen.getByText('미리보기: print(1)')).toBeVisible();
    await user.click(screen.getByRole('button', { name: /확실해요/ }));
    expect(
      await screen.findByText('이번 제출은 기록에 반영하지 않았어요. 다시 제출해 주세요.'),
    ).toBeVisible();
    const body = calls.find((c) => c.path === '/attempts')?.body as Record<string, unknown>;
    expect(body).toBeDefined();
    expect(body).not.toHaveProperty('runResult');
  });

  it('server without a preview runtime: no run controls', async () => {
    open(api(codeView({ requiresRun: true })));
    expect(await screen.findByRole('textbox', { name: '코드' })).toBeVisible();
    expect(screen.queryByRole('button', { name: '실행' })).not.toBeInTheDocument();
  });

  it('mixed: resolves the run of each item from its type and public spec', async () => {
    const resolve = vi.fn(() => TEST_CLIENT_RUN);
    const first = open(api(codeView({ requiresRun: true })), {
      ...TEST_LANGUAGE,
      run: { resolve },
    });
    expect(await screen.findByRole('button', { name: '실행' })).toBeVisible();
    expect(resolve).toHaveBeenCalledWith('demo_code', { starter: '' });
    first.unmount();

    const server = vi.fn(() => ({ kind: 'server' as const }));
    open(api(codeView({ requiresRun: true })), { ...TEST_LANGUAGE, run: { resolve: server } });
    expect(await screen.findByRole('textbox', { name: '코드' })).toBeVisible();
    expect(screen.queryByRole('button', { name: '실행' })).not.toBeInTheDocument();
    expect(server).toHaveBeenCalledWith('demo_code', { starter: '' });
  });
});

describe('practice mode override', () => {
  it('draws what the app gives instead of the practice set', async () => {
    renderApp(`/learn/${LESSON_ID}?mode=practice`, api(), {
      extensions: {
        practiceModeOverride: (l, setId) =>
          setId === undefined ? <p>{l.title} 작업 공간</p> : null,
      },
    });
    expect(await screen.findByText(`${lesson.title} 작업 공간`)).toBeVisible();
    // The header and the tutor stay.
    expect(screen.getByRole('navigation', { name: '학습 모드' })).toBeVisible();
  });
});
