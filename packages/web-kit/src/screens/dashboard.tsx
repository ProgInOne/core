import type { QueryClient } from '@tanstack/react-query';
import { redirect } from '@tanstack/react-router';
import { learnerQuery } from '../api/queries.ts';
import { pageClass } from '../shell/layout.ts';
import { Dashboard } from '../dashboard/Dashboard.tsx';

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

/** 대시보드 (ui-ux.md 대시보드, FR-DASH-01). */
export function DashboardScreen() {
  return (
    <div className={pageClass}>
      <Dashboard />
    </div>
  );
}
