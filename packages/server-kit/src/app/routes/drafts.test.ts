import {
  CODE_DRAFT_MAX_BYTES,
  codeDraftPutResponseSchema,
  codeDraftResponseSchema,
  exampleDraftListSchema,
} from '@proginone/shared';
import { describe, expect, it } from 'vitest';
import { wipeLearningData } from '../../backup/reset-service.ts';
import { ECHO, echoAnswer, echoRun, EX, type FixtureExercise } from '../../test/content-fixture.ts';
import { count, practiceApp } from '../../test/practice-app.ts';
import {
  errorCode,
  lessonSet,
  LESSON,
  parsed,
  submit,
  type Ctx,
} from '../../test/practice-flow.ts';

// Server-side code drafts (FR-CODE-06, NFR-04; data-model.md#code_drafts). Which exercises and
// lesson examples keep one is the language's `drafts` (the test language: `echo_code`, `lang: echo`).

const OTHER: FixtureExercise = { ...ECHO, id: `${ECHO.id}-2` };
const app = () => practiceApp({ extraExercises: [ECHO, OTHER] });

const files = (content: string) => [{ path: 'main.js', content }];
const ITEM = '01JD3Z8Q6V2K9M4T7R1X5W0BND';

const put = (ctx: Ctx, exerciseId: string, body: object) =>
  ctx.call('PUT', `/code-drafts/exercises/${exerciseId}`, body);
const get = async (ctx: Ctx, exerciseId: string) => {
  const res = await ctx.call('GET', `/code-drafts/exercises/${exerciseId}`);
  expect(res.status).toBe(200);
  return codeDraftResponseSchema.parse(res.json).draft;
};

describe('exercise drafts', () => {
  it('saves, overwrites with newer edits and ignores stale ones', async () => {
    const ctx = await app();
    expect(await get(ctx, ECHO.id)).toBeNull();

    const first = await put(ctx, ECHO.id, {
      files: files('// v1'),
      updatedAt: 1_000,
      practiceSetItemId: ITEM,
    });
    expect(first.status).toBe(200);
    expect(codeDraftPutResponseSchema.parse(first.json)).toEqual({
      applied: true,
      draft: {
        kind: 'exercise',
        id: ECHO.id,
        files: files('// v1'),
        updatedAt: 1_000,
        practiceSetItemId: ITEM,
      },
    });

    await put(ctx, ECHO.id, { files: files('// v2'), updatedAt: 2_000 });
    // A late request with an older edit does not overwrite the newer draft.
    const stale = codeDraftPutResponseSchema.parse(
      (await put(ctx, ECHO.id, { files: files('// v0'), updatedAt: 1_500 })).json,
    );
    expect(stale).toMatchObject({ applied: false, draft: { files: files('// v2') } });
    expect(await get(ctx, ECHO.id)).toMatchObject({
      files: files('// v2'),
      updatedAt: 2_000,
      practiceSetItemId: null,
    });
    expect(count(ctx, 'code_drafts')).toBe(1); // one row per exercise
  });

  it('keeps the draft after submission and deletes it on request', async () => {
    const ctx = await app();
    await put(ctx, ECHO.id, { files: files('// mine'), updatedAt: 1 });
    const item = (await lessonSet(ctx)).items.find((i) => i.exerciseId === ECHO.id);
    if (!item) throw new Error('no echo item');
    parsed(
      await submit(ctx, item, {
        body: { answer: echoAnswer('ECHO-MARK!'), runResult: echoRun('ECHO-MARK!') },
      }),
    );
    expect(await get(ctx, ECHO.id)).toMatchObject({ files: files('// mine') });

    expect((await ctx.call('DELETE', `/code-drafts/exercises/${ECHO.id}`)).status).toBe(204);
    expect(await get(ctx, ECHO.id)).toBeNull();
  });

  it("accepts the language's code exercise types only", async () => {
    const ctx = await app();
    for (const id of [ECHO.id, OTHER.id]) {
      const res = await put(ctx, id, {
        files: [{ path: 'index.html', content: '<p>x</p>' }],
        updatedAt: 1,
      });
      expect(res.status).toBe(200);
    }
    const mcq = await put(ctx, EX.mcq, { files: files('x'), updatedAt: 1 });
    expect(mcq.status).toBe(400);
    expect(errorCode(mcq.json)).toBe('VALIDATION_FAILED');
    const unknown = await put(ctx, 'demo-basics.start.first-program.nope', {
      files: files('x'),
      updatedAt: 1,
    });
    expect(unknown.status).toBe(404);
    expect((await ctx.call('GET', '/code-drafts/exercises/..%2Fx')).status).toBe(404);
  });

  it('treats the code as untrusted input: size, paths and shape are checked', async () => {
    const ctx = await app();
    const bad: object[] = [
      { files: [], updatedAt: 1 },
      { files: files('x'), updatedAt: -1 },
      { files: [{ path: '../etc/passwd', content: 'x' }], updatedAt: 1 },
      { files: [{ path: '/abs.js', content: 'x' }], updatedAt: 1 },
      { files: [...files('a'), ...files('b')], updatedAt: 1 }, // duplicate path
      { files: files('x'), updatedAt: 1, extra: true },
      { files: files('x'), updatedAt: 1, practiceSetItemId: 'not-a-ulid' },
      // Over the total limit while each file stays under the per-file one.
      {
        files: Array.from({ length: 3 }, (_, i) => ({
          path: `f${String(i)}.js`,
          content: '가'.repeat(Math.ceil(CODE_DRAFT_MAX_BYTES / 3 / 3) + 10),
        })),
        updatedAt: 1,
      },
    ];
    for (const body of bad) {
      const res = await put(ctx, ECHO.id, body);
      expect(res.status, JSON.stringify(body).slice(0, 80)).toBe(400);
    }
    // The request body itself is capped before parsing.
    const huge = await put(ctx, ECHO.id, {
      files: files('x'.repeat(400_000)),
      updatedAt: 1,
    });
    expect(huge.status).toBe(413);
    expect(count(ctx, 'code_drafts')).toBe(0);

    // Script-looking text is stored and returned as plain text, never run.
    const script = '</script><script>alert(1)</script>${process.exit(1)}';
    await put(ctx, ECHO.id, { files: files(script), updatedAt: 1 });
    expect((await get(ctx, ECHO.id))?.files[0]?.content).toBe(script);
  });
});

describe('lesson example drafts', () => {
  const putExample = (ctx: Ctx, exampleId: string, body: object, lessonId = LESSON) =>
    ctx.call('PUT', `/lessons/${lessonId}/example-drafts/${exampleId}`, body);
  const list = async (ctx: Ctx, lessonId = LESSON) =>
    exampleDraftListSchema.parse(
      (await ctx.call('GET', `/lessons/${lessonId}/example-drafts`)).json,
    ).drafts;

  it('keeps one draft per editable example of a lesson', async () => {
    const ctx = await app();
    expect(await list(ctx)).toEqual([]);
    expect(
      (await putExample(ctx, 'hello', { files: files('// edited'), updatedAt: 5 })).status,
    ).toBe(200);
    expect(await list(ctx)).toEqual([
      {
        kind: 'example',
        id: 'hello',
        files: files('// edited'),
        updatedAt: 5,
        practiceSetItemId: null,
      },
    ]);
    // Another lesson's list does not see it.
    expect(await list(ctx, 'demo-basics.start.reading-errors')).toEqual([]);

    expect((await ctx.call('DELETE', `/lessons/${LESSON}/example-drafts/hello`)).status).toBe(204);
    expect(await list(ctx)).toEqual([]);
  });

  it('refuses examples that are not editable or do not exist', async () => {
    const ctx = await app();
    for (const id of ['fixed', 'style', 'missing']) {
      const res = await putExample(ctx, id, { files: files('x'), updatedAt: 1 });
      expect(res.status, id).toBe(404);
    }
    expect((await putExample(ctx, 'Bad_Id', { files: files('x'), updatedAt: 1 })).status).toBe(404);
    expect(
      (
        await putExample(
          ctx,
          'hello',
          { files: files('x'), updatedAt: 1 },
          'demo-basics.start.nope',
        )
      ).status,
    ).toBe(404);
    expect(
      (await putExample(ctx, 'hello', { files: files('x'), updatedAt: 1, practiceSetItemId: ITEM }))
        .status,
    ).toBe(400);
    expect(count(ctx, 'code_drafts')).toBe(0);
  });
});

describe('drafts in backups and resets', () => {
  it('are restored with a backup and wiped by a learning data reset (D-045)', async () => {
    const ctx = await app();
    await put(ctx, ECHO.id, { files: files('// backed up'), updatedAt: 1 });
    const backup = await ctx.backups.create('manual');
    await ctx.call('DELETE', `/code-drafts/exercises/${ECHO.id}`);
    expect(await get(ctx, ECHO.id)).toBeNull();

    await ctx.backups.restore(backup.id);
    expect(await get(ctx, ECHO.id)).toMatchObject({ files: files('// backed up') });

    wipeLearningData(ctx.userDb.sqlite);
    expect(count(ctx, 'code_drafts')).toBe(0);
  });
});
