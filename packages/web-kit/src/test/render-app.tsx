import { UiProvider } from '@proginone/ui';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  createMemoryHistory,
  createRootRouteWithContext,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
  useNavigate,
  useParams,
  useRouterState,
  useSearch,
} from '@tanstack/react-router';
import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { vi } from 'vitest';
import { AiSettings } from '../ai/AiSettings.tsx';
import { AIStatusIndicator } from '../ai/AIStatusIndicator.tsx';
import { AiEventsSync } from '../ai/api.ts';
import {
  WebLanguageProvider,
  type WebKitExtensions,
  type WebLanguageKit,
} from '../language/language.tsx';
import { LessonScreen } from '../screens/learn.tsx';
import { ReviewSessionScreen } from '../screens/review/session.tsx';
import { ConceptScreen } from '../screens/concept.tsx';
import { CourseScreen } from '../screens/courses/course.tsx';
import { CourseListScreen } from '../screens/courses/list.tsx';
import { DashboardScreen } from '../screens/dashboard.tsx';
import { OnboardingScreen } from '../screens/onboarding.tsx';
import { MistakeScreen } from '../screens/review/mistake.tsx';
import { MistakesScreen } from '../screens/review/mistakes.tsx';
import { ReviewProgressScreen } from '../screens/review/progress.tsx';
import {
  dashboardBeforeLoad,
  validateLearnSearch,
  validateMistakeSearch,
  validateOnboardingSearch,
  validateSessionSearch,
} from '../screens/route-options.ts';
import { ReviewTodayScreen } from '../screens/review/today.tsx';
import { ReviewWeakScreen } from '../screens/review/weak.tsx';
import { AppearanceSettings } from '../screens/settings/appearance.tsx';
import { DataSettings } from '../screens/settings/data.tsx';
import { GoalSettings } from '../screens/settings/goals.tsx';
import { SettingsLayout } from '../screens/settings/layout.tsx';
import { LearningSettings } from '../screens/settings/learning.tsx';
import { AppHeader } from '../shell/AppHeader.tsx';
import { WebKitProvider } from '../shell/identity.tsx';
import { RouteAnnouncer } from '../shell/RouteAnnouncer.tsx';
import { ThemeSync } from '../shell/ThemeSync.tsx';
import { ShortcutHelp } from '../shortcuts/ShortcutHelp.tsx';
import { SELECTABLE_ATTR } from '../tutor/selection.ts';
import { TutorProvider, useTutorScope, type TutorScope } from '../tutor/TutorContext.tsx';
import { TutorButton, TutorLayout } from '../tutor/TutorLayout.tsx';
import { TEST_LANGUAGE } from './test-language.tsx';

export {
  TEST_CLIENT_LANGUAGE,
  TEST_LANGUAGE,
  TEST_MIXED_LANGUAGE,
  TEST_SERVER_PREVIEW_LANGUAGE,
} from './test-language.tsx';

type Handler = (
  method: string,
  path: string,
  body: unknown,
) => { status?: number; body: unknown } | Response | undefined;

const placeholder = (title: string) => () => <h1>{title}</h1>;

/** Route params in this test tree, where routes are not registered (`strict: false`). */
function useParam(name: string): string {
  const params: Record<string, string | undefined> = useParams({ strict: false });
  return params[name] ?? '';
}

/**
 * `/tutor?scope=exercise|lesson`: the tutor drawer on its own (the learning screens use it the
 * same way), with a header, the drawer layout and selectable lesson text in section `intro`.
 */
export const TUTOR_LESSON_SCOPE: TutorScope = {
  scopeType: 'lesson',
  scopeId: 'demo-basics.start.first-program',
  title: '첫 프로그램',
  lessonId: 'demo-basics.start.first-program',
};
export const TUTOR_EXERCISE_SCOPE: TutorScope = {
  scopeType: 'exercise',
  scopeId: 'demo-basics.start.first-program.tf-print-needs-import',
  title: '첫 프로그램 연습 · 문제 2',
  lessonId: 'demo-basics.start.first-program',
  exerciseId: 'demo-basics.start.first-program.tf-print-needs-import',
  practiceSetItemId: '01JD3Z8Q6V2K9M4T7R1X5W0IT2',
};

function TutorScopeOf({ scope }: { scope: TutorScope }) {
  useTutorScope(scope);
  return null;
}

function TutorHarness() {
  const scope = useLooseSearch()['scope'];
  return (
    <TutorProvider>
      <TutorScopeOf scope={TUTOR_LESSON_SCOPE} />
      {scope === 'exercise' && <TutorScopeOf scope={TUTOR_EXERCISE_SCOPE} />}
      <header data-f6-region="">
        <a href="#main">첫 프로그램</a>
        <AIStatusIndicator />
        <TutorButton />
      </header>
      <TutorLayout top={48}>
        <article {...{ [SELECTABLE_ATTR]: '' }}>
          <h1>첫 프로그램</h1>
          <section id="intro">
            <p>본문</p>
            <a href="#intro">다음 단계</a>
          </section>
        </article>
      </TutorLayout>
    </TutorProvider>
  );
}

/** The search of the current route, unvalidated (`strict: false`). */
function useLooseSearch(): Record<string, unknown> {
  const search: Record<string, unknown> = useSearch({ strict: false });
  return search;
}

function Root() {
  // Like the apps: the learning screen and the onboarding have no global header.
  const focused = useRouterState({
    select: (s) =>
      s.location.pathname.startsWith('/learn/') ||
      s.location.pathname === '/onboarding' ||
      s.location.pathname === '/tutor',
  });
  return (
    <UiProvider>
      {!focused && <AppHeader />}
      <main id="main">
        <ThemeSync />
        <AiEventsSync />
        <ShortcutHelp />
        <Outlet />
      </main>
      <RouteAnnouncer />
    </UiProvider>
  );
}

/**
 * The shared screens under a root like the apps' `__root.tsx`, with thin routes like the apps'
 * route files, plus a placeholder for an app's own settings section.
 */
function testRouteTree() {
  const root = createRootRouteWithContext<{ queryClient: QueryClient }>()({ component: Root });
  const page = (path: string, component: () => ReactNode) =>
    createRoute({ getParentRoute: () => root, path, component });
  const settings = createRoute({
    getParentRoute: () => root,
    path: '/settings',
    component: SettingsLayout,
  });
  const section = (path: string, component: () => ReactNode) =>
    createRoute({ getParentRoute: () => settings, path, component });
  return root.addChildren([
    createRoute({
      getParentRoute: () => root,
      path: '/',
      beforeLoad: dashboardBeforeLoad,
      component: DashboardScreen,
    }),
    page('/extra-nav', placeholder('언어 화면')),
    page('/courses', CourseListScreen),
    page('/courses/$courseId', () => <CourseScreen courseId={useParam('courseId')} />),
    page('/concepts/$conceptId', () => <ConceptScreen conceptId={useParam('conceptId')} />),
    page('/review', ReviewTodayScreen),
    page('/review/weak', ReviewWeakScreen),
    page('/review/progress', ReviewProgressScreen),
    createRoute({
      getParentRoute: () => root,
      path: '/review/mistakes',
      validateSearch: validateMistakeSearch,
      component: function Mistakes() {
        const navigate = useNavigate();
        return (
          <MistakesScreen
            search={validateMistakeSearch(useLooseSearch())}
            onSearchChange={(next) => {
              void navigate({ to: '/review/mistakes', search: next, replace: true });
            }}
          />
        );
      },
    }),
    page('/review/mistakes/$exerciseId', () => (
      <MistakeScreen exerciseId={useParam('exerciseId')} />
    )),
    createRoute({
      getParentRoute: () => root,
      path: '/review/session/$setId',
      validateSearch: validateSessionSearch,
      component: function ReviewSession() {
        return (
          <ReviewSessionScreen
            setId={useParam('setId')}
            search={validateSessionSearch(useLooseSearch())}
          />
        );
      },
    }),
    createRoute({
      getParentRoute: () => root,
      path: '/learn/$lessonId',
      validateSearch: validateLearnSearch,
      component: function Learn() {
        return (
          <LessonScreen
            lessonId={useParam('lessonId')}
            search={validateLearnSearch(useLooseSearch())}
          />
        );
      },
    }),
    createRoute({
      getParentRoute: () => root,
      path: '/tutor',
      validateSearch: (search: Record<string, unknown>): { scope?: 'exercise' } =>
        search['scope'] === 'exercise' ? { scope: 'exercise' } : {},
      component: TutorHarness,
    }),
    createRoute({
      getParentRoute: () => root,
      path: '/onboarding',
      validateSearch: validateOnboardingSearch,
      component: function Onboarding() {
        const navigate = useNavigate();
        const { step } = validateOnboardingSearch(useLooseSearch());
        return (
          <OnboardingScreen
            step={step}
            onStepChange={(next) => {
              void navigate({ to: '/onboarding', search: { step: next } });
            }}
          />
        );
      },
    }),
    settings.addChildren([
      section('/goals', GoalSettings),
      section('/learning', LearningSettings),
      section('/ai', AiSettings),
      section('/appearance', AppearanceSettings),
      section('/data', DataSettings),
      section('/extra', placeholder('언어 설정')),
    ]),
  ]);
}

/**
 * Renders the shared screens at `path` against a fake API. `handler` receives every /api/v1
 * request; return `{ status, body }`, a `Response` (fake SSE, see sse.ts), or `undefined` for 404.
 */
export function renderApp(
  path: string,
  handler: Handler,
  options: { language?: WebLanguageKit; extensions?: WebKitExtensions } = {},
) {
  const calls: { method: string; path: string; body: unknown }[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn((input: string, init: RequestInit = {}) => {
      const method = init.method ?? 'GET';
      const apiPath = input.replace(/^\/api\/v1/, '');
      const body: unknown = typeof init.body === 'string' ? JSON.parse(init.body) : undefined;
      calls.push({ method, path: apiPath, body });
      const res = handler(method, apiPath, body) ?? {
        status: 404,
        body: { error: { code: 'NOT_FOUND', message: '없음', retryable: false } },
      };
      if (res instanceof Response) return Promise.resolve(res);
      return Promise.resolve(
        new Response(JSON.stringify(res.body), {
          status: res.status ?? 200,
          headers: { 'content-type': 'application/json' },
        }),
      );
    }),
  );
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createRouter({
    routeTree: testRouteTree(),
    context: { queryClient },
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  const utils = render(
    <WebKitProvider identity={{ displayName: 'ProgInOne Test' }}>
      <WebLanguageProvider
        kit={options.language ?? TEST_LANGUAGE}
        {...(options.extensions ? { extensions: options.extensions } : {})}
      >
        <QueryClientProvider client={queryClient}>
          <RouterProvider router={router} />
        </QueryClientProvider>
      </WebLanguageProvider>
    </WebKitProvider>,
  );
  return { ...utils, router, calls };
}
