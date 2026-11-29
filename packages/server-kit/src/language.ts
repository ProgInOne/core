import type { ExerciseRegistry } from '@proginone/exercise-core';
import type { RunResultJson } from '@proginone/learner-store/json';
import type { SolutionView } from '@proginone/shared';

/**
 * Executes a run plan on the server (Go, G-003). Throws an `AppError` when the language's
 * toolchain is unavailable.
 */
export interface CodeRunner<Plan = unknown, Run = unknown> {
  runPlan(plan: Plan): Promise<Run>;
}

/**
 * How a code exercise's run result is obtained.
 *
 * - `client`: the browser sandbox runs the plan from `POST /exercises/:id/run-plan` and sends the
 *   result with the answer. The server validates it with the registry's `parseRun` (untrusted
 *   input) and stores it trimmed by `store`.
 * - `server`: the server runs the plan with `runner` when grading. A run result in the request
 *   is rejected, and results are not stored. Without `runner` (no toolchain), exercises that need
 *   a run answer 409 `EXERCISE_NOT_RUNNABLE`.
 */
// Callbacks use method syntax so a kit typed with the language's own `Run`/`Plan` is assignable
// to `LanguageKit` (the learning layer passes runs through as `unknown`).
export type RunSource<Run = unknown, Plan = unknown> =
  | {
      kind: 'client';
      /**
       * Validates an untrusted run result (the language's runner contract): the parsed run or
       * an error message. The registry's `gradeSubmission` validates it again.
       */
      parse(raw: unknown): { success: true; data: Run } | { success: false; error: string };
      /** Trims a validated run result for `exercise_submissions.run_result_json`. */
      store(run: Run): RunResultJson;
      /** The run's status for `grading.runStatus` (e.g. `ok`, `error`, `timeout`). */
      statusOf(run: Run): string;
    }
  | {
      kind: 'server';
      runner?: CodeRunner<Plan, Run>;
      /** Message of the 409 when `runner` is missing (e.g. "Go 코드를 실행할 수 없어요."). */
      unavailableMessage: string;
      /** `details.reason` of that 409 (e.g. `go-unavailable`). */
      unavailableReason: string;
      /** Message of the 400 for a request that carries a run result. */
      clientRunMessage: string;
    };

/**
 * Everything the learning layer needs from a language repository (third extraction 2b): its
 * exercise registry, how runs are obtained, the solution views of its own exercise types and
 * which exercises and lesson examples keep code drafts.
 */
export interface LanguageKit<Run = unknown, Plan = unknown> {
  registry: ExerciseRegistry<Plan>;
  runSource: RunSource<Run, Plan>;
  /**
   * "정답 보기" for the language's exercise types (the common choice types are built in). Gets a
   * validated spec; returns `undefined` for a type it does not know (shown as `none`).
   */
  solutionView?: (typeId: string, spec: unknown) => SolutionView | undefined;
  /** The learner's stored answer in the `SolutionView` shape, for the language's types. */
  answerView?: (typeId: string, spec: unknown, answer: unknown) => SolutionView | undefined;
  drafts: {
    /** Exercise types whose answer is editor files (`{ files }`) and keep a server-side draft. */
    exerciseTypes: readonly string[];
    /** Whether a lesson's `RunnableExample` (its MDX props) is editable and keeps a draft. */
    isEditableExample: (props: Readonly<Record<string, unknown>>) => boolean;
  };
}

/**
 * Declares a language app's kit with its own `Run`/`Plan` types checked, and returns it as is.
 * Pass the result wherever the learning layer takes a `LanguageKit`.
 */
export function defineLanguageKit<Run, Plan>(kit: LanguageKit<Run, Plan>): LanguageKit<Run, Plan> {
  return kit;
}
