import { existsSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { checkContent } from './check.ts';
import type { Diagnostics } from './diagnostics.ts';
import {
  emptyStore,
  EXPECTATIONS_FILE,
  predictInputHash,
  serializeExpectations,
  TEMPLATE_EXPECTATIONS_FILE,
  writeExpectations,
  type ExpectationStore,
} from './expectations.ts';
import type { ContentLanguageKit } from './language.ts';
import { variantInputHash } from './templates.ts';

/**
 * `content-cli check --run`: schema check, then execution verification of every exercise and
 * lesson example (drafts included: verification comes before human review), then the predict
 * answer keys are written to `.generated/predict-expected.json` and the schema check runs again
 * with them (so answer-dependent static rules, e.g. "a misconception answer equals the real
 * answer", are checked too).
 *
 * The order (collect → run concurrently → write expectations → recheck, and `--frozen`) is the
 * same for every language. The language supplies the tasks and their `verify`: which items run
 * (exercises, lesson examples, template variants), how, and what a run means (`RunCheckLanguage`).
 */

export type VerifyStatus = 'pass' | 'fail' | 'skip';

export interface VerifyOutcome {
  status: VerifyStatus;
  /** Korean, one line each. Failures explain what to fix. */
  messages: string[];
  /** predict_output: the answer key computed from the runs. */
  expected?: unknown;
}

export interface RunTask {
  kind: 'exercise' | 'example' | 'template';
  /** Exercise ID, `<lesson id>#<example id>`, or a template variant ID (`<template id>@<seed>`). */
  id: string;
  /** Absolute path of the content file the item comes from. */
  file: string;
  /** Exercise type, or the language's example type (e.g. `RunnableExample`). */
  type: string;
  /** predict_output spec whose answer key the run computes (exercises and template variants). */
  spec?: Record<string, unknown>;
  /** Template variants store their answer key in `.generated/template-expected.json`. */
  template?: boolean;
  /** Runs the item with the app's runner and turns the result into a verdict. */
  verify(): Promise<VerifyOutcome>;
}

export interface RunCheckItem {
  kind: RunTask['kind'];
  id: string;
  /** Path relative to the content root. */
  file: string;
  type: string;
  outcome: VerifyOutcome;
}

export interface RunCheckOptions {
  language: ContentLanguageKit;
  /** Fail instead of writing when the expectation file is out of date (CI). */
  frozen?: boolean;
  /** Verifications in flight at once. Default 4; sequential for the languages that need it. */
  concurrency?: number;
  /** Also run the quantity rules in the final check (`CheckOptions.quantity`). */
  quantity?: boolean;
}

export interface RunCheckResult {
  /** Final schema-check diagnostics (with the fresh answer keys applied). */
  diagnostics: Diagnostics;
  items: RunCheckItem[];
  /** Whether verification ran (it doesn't when the first schema check has errors). */
  ran: boolean;
  /** An expectation file (predict or template) differs from the computed one. */
  expectationsChanged: boolean;
  /** Paths written. */
  wrote: string[];
  ok: boolean;
}

async function pool<T, R>(
  items: readonly T[],
  limit: number,
  work: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await work(items[index] as T);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, worker));
  return results;
}

export async function runCheck(root: string, options: RunCheckOptions): Promise<RunCheckResult> {
  // First pass without stored keys: a stale key must not block computing a new one.
  const first = checkContent(root, {
    language: options.language,
    expectations: emptyStore(),
    templateExpectations: emptyStore(),
    skipExpectations: true,
  });
  if (first.diagnostics.errorCount > 0) {
    return {
      diagnostics: first.diagnostics,
      items: [],
      ran: false,
      expectationsChanged: false,
      wrote: [],
      ok: false,
    };
  }

  const tasks = options.language.run?.tasks(first, root) ?? [];
  const outcomes = await pool(tasks, options.concurrency ?? 4, (t) => t.verify());
  const items = tasks.map((task, i): RunCheckItem => {
    const outcome = outcomes[i];
    if (!outcome) throw new Error(`no outcome for ${task.id}`);
    return {
      kind: task.kind,
      id: task.id,
      file: relative(root, task.file),
      type: task.type,
      outcome,
    };
  });

  const store: ExpectationStore = emptyStore();
  const templateStore: ExpectationStore = emptyStore();
  for (const [i, item] of items.entries()) {
    const task = tasks[i];
    if (!task) continue;
    if (item.kind === 'template') {
      // Every variant that did not fail is verified (types without code to run are skipped, not
      // failed); predict variants also carry their answer key. Only these seeds are served.
      const spec = task.spec;
      if (!spec || item.outcome.status === 'fail') continue;
      if (item.type === 'predict_output' && item.outcome.expected === undefined) continue;
      templateStore.entries[item.id] = {
        inputHash: variantInputHash(options.language, item.type, spec),
        expected: item.outcome.expected ?? null,
      };
      continue;
    }
    const spec = task.spec;
    if (item.type !== 'predict_output' || item.outcome.expected === undefined || !spec) continue;
    store.entries[item.id] = {
      inputHash: predictInputHash(options.language, spec),
      expected: item.outcome.expected,
    };
  }

  const stale: string[] = [];
  const wrote: string[] = [];
  for (const [name, computed] of [
    [EXPECTATIONS_FILE, store],
    [TEMPLATE_EXPECTATIONS_FILE, templateStore],
  ] as const) {
    const file = join(root, name);
    const current = existsSync(file) ? readFileSync(file, 'utf8') : '';
    // No templates and no file: nothing to keep in sync.
    if (current === '' && Object.keys(computed.entries).length === 0) continue;
    if (current === serializeExpectations(computed)) continue;
    stale.push(file);
    if (!options.frozen) wrote.push(writeExpectations(root, computed, name));
  }
  const expectationsChanged = stale.length > 0;

  const final = checkContent(root, {
    language: options.language,
    expectations: store,
    quantity: options.quantity ?? false,
    templateExpectations: templateStore,
  });
  if (options.frozen) {
    for (const file of stale) {
      final.diagnostics.error(
        file,
        '실행 기대값 파일이 최신이 아닙니다. pnpm content:check:run을 실행하고 바뀐 파일을 커밋하세요',
      );
    }
  }
  const failed = items.some((i) => i.outcome.status === 'fail');
  return {
    diagnostics: final.diagnostics,
    items,
    ran: true,
    expectationsChanged,
    wrote,
    ok: !failed && final.diagnostics.errorCount === 0,
  };
}
