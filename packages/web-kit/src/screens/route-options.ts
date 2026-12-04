import type { QueryClient } from '@tanstack/react-query';
import { redirect } from '@tanstack/react-router';
import { learnerQuery } from '../api/queries.ts';
import type { MistakeSearch } from '../review/MistakeNotes.tsx';

// Route options of the shared screens (`beforeLoad`, `validateSearch`). They live apart from the
// screens: the router's code splitting keeps a route's options in the first load and lazy-loads
// only its component, so a screen module imported here would land in the first load as a whole.

export type { MistakeSearch };

/**
 * The `/` route's `beforeLoad`: on first run the onboarding comes first
 * (ui-ux.md#온보딩과-목표-설정). If the profile cannot be loaded the dashboard opens anyway and
 * shows its own error state.
 */
export async function dashboardBeforeLoad({ context }: { context: { queryClient: QueryClient } }) {
  const learner = await context.queryClient
    .query({ ...learnerQuery, staleTime: 'static' })
    .catch(() => null);
  // eslint-disable-next-line @typescript-eslint/only-throw-error -- TanStack Router's redirect API
  if (learner?.needsOnboarding) throw redirect({ to: '/onboarding' });
}

export const ONBOARDING_STEPS = ['welcome', 'goal', 'experience', 'ai', 'start'] as const;
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number];

/** The `/onboarding` route's `validateSearch`: the step lives in the address. */
export function validateOnboardingSearch(search: Record<string, unknown>): {
  step?: OnboardingStep;
} {
  const step = search['step'];
  return typeof step === 'string' && (ONBOARDING_STEPS as readonly string[]).includes(step)
    ? { step: step as OnboardingStep }
    : {};
}

const id = (value: unknown) =>
  typeof value === 'string' && value.length > 0 && value.length <= 200 ? value : undefined;

/** The `/review/mistakes/` route's `validateSearch`: the filters live in the address. */
export function validateMistakeSearch(search: Record<string, unknown>): MistakeSearch {
  const out: MistakeSearch = {};
  const course = id(search['course']);
  const module = id(search['module']);
  const concept = id(search['concept']);
  if (course) out.course = course;
  if (module) out.module = module;
  if (concept) out.concept = concept;
  if (search['open'] === true || search['open'] === 1 || search['open'] === '1') out.open = true;
  if (search['sort'] === 'confident') out.sort = 'confident';
  return out;
}
