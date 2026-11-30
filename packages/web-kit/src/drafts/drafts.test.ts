import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  clearAllLocalDrafts,
  loadLocalDraft,
  pickDraft,
  saveLocalDraft,
  SERVER_SAVE_DEBOUNCE_MS,
  useDraftSaver,
  type DraftSnapshot,
} from './drafts.ts';

// Code drafts in the browser and on the server (JavaScript D-062, D-063).

const FIX = 'demo.start.write-code.implement-add';
const MCQ = 'demo.start.first-program.mcq';

const files = (content: string) => [{ path: 'main.txt', content }];
const snap = (content: string, updatedAt: number, item: string | null = null): DraftSnapshot => ({
  files: files(content),
  updatedAt,
  practiceSetItemId: item,
});
const target = { kind: 'exercise', exerciseId: FIX } as const;

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  localStorage.clear();
});

describe('draft storage and precedence', () => {
  it('keeps the newest draft written in the same context', () => {
    const older = snap('old', 1, 'ITEM');
    const newer = snap('new', 2, 'ITEM');
    const elsewhere = snap('other item', 3, 'OTHER');
    expect(pickDraft([older, newer, elsewhere], 'ITEM')).toBe(newer);
    expect(pickDraft([newer, older], 'ITEM')).toBe(newer);
    // A review of the same exercise (another item) starts from the starter code.
    expect(pickDraft([older, newer], 'REVIEW')).toBeNull();
    // Examples have no item.
    expect(pickDraft([snap('p', 5), null, undefined], null)?.files[0]?.content).toBe('p');
  });

  it('round-trips browser drafts, ignores junk and clears them all', () => {
    expect(saveLocalDraft(target, snap('mine', 10, 'ITEM'))).toBe(true);
    expect(loadLocalDraft(target)).toEqual(snap('mine', 10, 'ITEM'));
    localStorage.setItem(`proginone:draft:exercise:${MCQ}`, '{not json');
    expect(loadLocalDraft({ kind: 'exercise', exerciseId: MCQ })).toBeNull();
    saveLocalDraft({ kind: 'example', lessonId: 'L', exampleId: 'e1' }, snap('example', 11));
    localStorage.setItem('other-app', 'kept');

    clearAllLocalDrafts();
    expect(loadLocalDraft(target)).toBeNull();
    expect(loadLocalDraft({ kind: 'example', lessonId: 'L', exampleId: 'e1' })).toBeNull();
    expect(localStorage.getItem('other-app')).toBe('kept');
  });
});

describe('useDraftSaver', () => {
  it('saves locally at once and on the server after a 2-second pause', async () => {
    vi.useFakeTimers();
    const puts: { url: string; body: unknown; keepalive: boolean }[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init: RequestInit) => {
        const body = JSON.parse(init.body as string) as { files: unknown; updatedAt: number };
        puts.push({ url, body, keepalive: init.keepalive === true });
        return Promise.resolve(
          new Response(
            JSON.stringify({
              applied: true,
              draft: { kind: 'exercise', id: FIX, practiceSetItemId: 'ITEM', ...body },
            }),
            { status: 200, headers: { 'content-type': 'application/json' } },
          ),
        );
      }),
    );
    const { result, unmount } = renderHook(() => useDraftSaver(target, 'ITEM'));
    expect(result.current.statusText).toBeUndefined();

    act(() => {
      result.current.save(files('a'));
      vi.advanceTimersByTime(1_000);
      result.current.save(files('ab'));
    });
    expect(loadLocalDraft(target)?.files).toEqual(files('ab'));
    expect(result.current.statusText).toBe('저장됨 · 이 브라우저');
    expect(puts).toHaveLength(0);

    await act(async () => {
      vi.advanceTimersByTime(SERVER_SAVE_DEBOUNCE_MS);
      await Promise.resolve();
    });
    expect(puts).toHaveLength(1);
    expect(puts[0]).toMatchObject({
      url: `/api/v1/code-drafts/exercises/${encodeURIComponent(FIX)}`,
      body: { files: files('ab'), practiceSetItemId: 'ITEM' },
      keepalive: false,
    });
    await act(async () => {
      await vi.runAllTimersAsync();
    });
    expect(result.current.statusText).toBe('저장됨');

    // Closing the editor sends the unsent edit at once, as a keepalive request.
    act(() => {
      result.current.save(files('abc'));
    });
    unmount();
    expect(puts).toHaveLength(2);
    expect(puts[1]).toMatchObject({ body: { files: files('abc') }, keepalive: true });
  });

  it('keeps the browser copy when the server cannot be reached', async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('offline'))),
    );
    const { result } = renderHook(() => useDraftSaver(target, null));
    act(() => {
      result.current.save(files('x'));
    });
    await act(async () => {
      await vi.runAllTimersAsync();
    });
    expect(result.current.statusText).toBe('저장됨 · 이 브라우저');
    expect(loadLocalDraft(target)?.files).toEqual(files('x'));
  });
});
