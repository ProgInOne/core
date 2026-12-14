/// <reference types="node" />
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { screen } from '@testing-library/react';
import { describe, expect, it, vi, afterEach } from 'vitest';
import { WEB_KIT_ROUTES } from '../routes.ts';
import { renderApp, TEST_CLIENT_LANGUAGE, TEST_MIXED_LANGUAGE } from '../test/render-app.tsx';

afterEach(() => {
  vi.unstubAllGlobals();
});

const SRC = join(import.meta.dirname, '..');

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === 'test' ? [] : sources(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

describe('WEB_KIT_ROUTES', () => {
  it('lists every literal path the screens link or navigate to', () => {
    const used = new Set<string>();
    for (const file of sources(SRC)) {
      for (const m of readFileSync(file, 'utf8').matchAll(/\bto(?:=|: )["']([^"']+)["']/g)) {
        used.add(m[1] ?? '');
      }
    }
    expect([...used].sort()).toEqual([...WEB_KIT_ROUTES].sort());
  });
});

const notFound = {
  status: 404,
  body: { error: { code: 'NOT_FOUND', message: '없음', retryable: false } },
};

describe('WebLanguageKit', () => {
  it('names the app in the header', async () => {
    renderApp('/', () => notFound);
    expect(await screen.findByRole('img', { name: 'ProgInOne Test 대시보드' })).toBeInTheDocument();
  });

  it("tells that the learner's code goes to the tutor, and the last run only when code runs in the browser", async () => {
    renderApp('/settings/ai', () => notFound);
    await screen.findByRole('heading', { name: 'AI에 보내는 정보' });
    expect(screen.getByText(/코드 문제의 내 코드/)).toBeInTheDocument();
    expect(screen.queryByText(/내 코드와 마지막 실행 결과/)).not.toBeInTheDocument();
  });

  it('lists the code and last run for a client-run language', async () => {
    renderApp('/settings/ai', () => notFound, {
      language: TEST_CLIENT_LANGUAGE,
    });
    expect(await screen.findByText(/내 코드와 마지막 실행 결과/)).toBeInTheDocument();
  });

  it('lists the last run when only some types resolve to the browser run', async () => {
    renderApp('/settings/ai', () => notFound, {
      language: TEST_MIXED_LANGUAGE,
    });
    expect(await screen.findByText(/내 코드와 마지막 실행 결과/)).toBeInTheDocument();
  });
});
