import { screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderApp } from '../test/render-app.tsx';

const notFound = () => undefined;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('AppHeader nav items', () => {
  it('shows only the shared destinations without extensions', async () => {
    renderApp('/', notFound);
    const nav = await screen.findByRole('navigation', { name: '주 메뉴' });
    expect(
      within(nav)
        .getAllByRole('link')
        .map((l) => l.textContent),
    ).toEqual(['대시보드', '과정', '복습']);
  });

  it('adds the app’s own destinations after 복습 and marks the current one', async () => {
    renderApp('/extra-nav', notFound, {
      extensions: { navItems: [{ to: '/extra-nav', label: '모의고사' }] },
    });
    const link = await screen.findByRole('link', { name: '모의고사' });
    expect(link).toHaveAttribute('href', '/extra-nav');
    expect(link).toHaveAttribute('aria-current', 'page');
    const nav = link.closest('nav');
    if (!nav) throw new Error('nav missing');
    expect(
      within(nav)
        .getAllByRole('link')
        .map((l) => l.textContent),
    ).toEqual(['대시보드', '과정', '복습', '모의고사']);
  });

  it('includes them in the narrow-screen menu and closes it on choosing one', async () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: false,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    const user = userEvent.setup();
    renderApp('/', notFound, {
      extensions: { navItems: [{ to: '/extra-nav', label: '모의고사' }] },
    });
    await user.click(await screen.findByRole('button', { name: '메뉴' }));
    const menu = screen.getAllByRole('navigation', { name: '주 메뉴' }).find((n) => n.id !== '');
    if (!menu) throw new Error('menu missing');
    expect(
      within(menu)
        .getAllByRole('link')
        .map((l) => l.textContent),
    ).toEqual(['대시보드', '과정', '복습', '모의고사']);
    await user.click(within(menu).getByRole('link', { name: '모의고사' }));
    expect(await screen.findByRole('heading', { name: '언어 화면' })).toBeInTheDocument();
    expect(screen.getAllByRole('navigation', { name: '주 메뉴' })).toHaveLength(1);
  });
});
