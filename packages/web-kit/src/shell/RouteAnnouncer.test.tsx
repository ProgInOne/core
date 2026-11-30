import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from '@tanstack/react-router';
import { act, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useAppIdentity, WebKitProvider } from './identity.tsx';
import { RouteAnnouncer } from './RouteAnnouncer.tsx';

function testRouter() {
  const root = createRootRoute({
    component: () => (
      <WebKitProvider identity={{ displayName: 'ProgInOne Test' }}>
        <main>
          <Outlet />
        </main>
        <RouteAnnouncer />
      </WebKitProvider>
    ),
  });
  const home = createRoute({
    getParentRoute: () => root,
    path: '/',
    component: () => <h1>대시보드</h1>,
  });
  const review = createRoute({
    getParentRoute: () => root,
    path: '/review',
    component: () => <h1>복습</h1>,
  });
  return createRouter({
    routeTree: root.addChildren([home, review]),
    history: createMemoryHistory({ initialEntries: ['/'] }),
  });
}

describe('RouteAnnouncer', () => {
  it('focuses the new h1 and titles the document with the app name', async () => {
    const router = testRouter();
    render(<RouterProvider router={router} />);
    await screen.findByRole('heading', { name: '대시보드' });

    await act(() => router.navigate({ to: '/review' }));

    await waitFor(() => {
      expect(document.activeElement).toBe(screen.getByRole('heading', { name: '복습' }));
    });
    expect(document.title).toBe('복습 · ProgInOne Test');
    expect(screen.getByRole('status').textContent).toBe('복습');
  });
});

describe('useAppIdentity', () => {
  it('throws outside WebKitProvider', () => {
    function Probe() {
      return <>{useAppIdentity().displayName}</>;
    }
    expect(() => render(<Probe />)).toThrow(/WebKitProvider/);
  });
});
