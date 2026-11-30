import { UiProvider } from '@proginone/ui';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router';
import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { vi } from 'vitest';
import { AiSettings } from '../ai/AiSettings.tsx';
import { AiEventsSync } from '../ai/api.ts';
import {
  WebLanguageProvider,
  type WebKitExtensions,
  type WebLanguageKit,
} from '../language/language.tsx';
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

/** A language of the choice types only, with a code language `demo` (fences `demo`). */
export const TEST_LANGUAGE: WebLanguageKit = {
  exercises: {
    typeLabels: { mcq_single: '객관식', mcq_multi: '복수 선택', true_false: '참/거짓' },
  },
  run: { kind: 'server' },
  codeLanguage: {
    keyOf: (courseLang) => (courseLang === 'demo' ? 'demo' : null),
    fenceKey: (lang) => (lang === 'demo' ? 'demo' : null),
  },
};

type Handler = (
  method: string,
  path: string,
  body: unknown,
) => { status?: number; body: unknown } | Response | undefined;

const placeholder = (title: string) => () => <h1>{title}</h1>;

/** The shared screens under a root like the apps' `__root.tsx`, plus placeholders for app routes. */
function testRouteTree() {
  const root = createRootRoute({
    component: () => (
      <UiProvider>
        <AppHeader />
        <main id="main">
          <ThemeSync />
          <AiEventsSync />
          <ShortcutHelp />
          <Outlet />
        </main>
        <RouteAnnouncer />
      </UiProvider>
    ),
  });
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
    page('/', placeholder('대시보드')),
    page('/courses', placeholder('과정')),
    page('/review', placeholder('복습')),
    page('/onboarding', placeholder('시작하기')),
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
