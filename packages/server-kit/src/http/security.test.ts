import { apiErrorSchema } from '@proginone/shared';
import { Hono } from 'hono';
import { pino } from 'pino';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { devOrigins } from '../identity.ts';
import { AppError, handleError } from './errors.ts';
import {
  maintenance,
  MaintenanceState,
  security,
  TOKEN_HEADER,
  type SecurityOptions,
} from './security.ts';

const TOKEN = 'test-token-0123456789';
const log = pino({ level: 'silent' });
/** The JavaScript app's runner shells (D-018). */
const SHELLS = [{ pattern: /^[a-z0-9]{1,32}\.localhost$/, pathPrefix: '/sandbox/' }];

function setup(options: Partial<SecurityOptions> = {}) {
  const state = new MaintenanceState();
  const app = new Hono();
  app.use('*', security({ port: 4310, token: TOKEN, ...options }));
  app.use('*', maintenance(state));
  app.onError((err, c) => handleError(err, c, log));
  app.get('/api/v1/health', (c) => c.json({ status: 'ok' }));
  app.get('/sandbox/runner.html', (c) => c.text('runner'));
  app.get('/api/v1/_test/app-error', () => {
    throw new AppError('BACKUP_NOT_FOUND', 404, '백업이 없습니다.', { details: { id: 'b1' } });
  });
  app.get('/api/v1/_test/zod', () => {
    z.object({ n: z.number() }).parse({ n: 'x' });
    return new Response();
  });
  app.get('/api/v1/_test/boom', () => {
    throw new Error('secret internals');
  });
  const req = (path: string, headers: Record<string, string> = {}) =>
    app.request(`http://127.0.0.1:4310${path}`, {
      headers: { host: '127.0.0.1:4310', [TOKEN_HEADER]: TOKEN, ...headers },
    });
  return { app, req, state };
}

async function errorCode(res: Response) {
  return apiErrorSchema.parse(await res.json()).error.code;
}

describe('security middleware', () => {
  it('serves /api with a valid host and token, on 127.0.0.1 or localhost', async () => {
    const { req } = setup();
    expect((await req('/api/v1/health')).status).toBe(200);
    expect((await req('/api/v1/health', { host: 'localhost:4310' })).status).toBe(200);
  });

  it.each([
    ['foreign host (DNS rebinding)', 'evil.example:4310'],
    ['wrong port', '127.0.0.1:9999'],
    ['missing port', 'localhost'],
    ['a shell subdomain when the app allows none', 's1.localhost:4310'],
  ])('rejects %s', async (_, host) => {
    const res = await setup().req('/sandbox/runner.html', { host });
    expect(res.status).toBe(403);
    expect(await errorCode(res)).toBe('FORBIDDEN_HOST');
  });

  it('lets an extra host reach only its path prefix', async () => {
    const { req } = setup({ extraHosts: SHELLS });
    const api = await req('/api/v1/health', { host: 's1.localhost:4310' });
    expect(api.status).toBe(403);
    expect(await errorCode(api)).toBe('FORBIDDEN_HOST');
    expect((await req('/sandbox/runner.html', { host: 's1.localhost:4310' })).status).toBe(200);
    expect((await req('/sandbox/other.js', { host: 's1.localhost:4310' })).status).toBe(404);
    const deep = await req('/sandbox/runner.html', { host: 'a.b.localhost:4310' });
    expect(deep.status).toBe(403);
  });

  it.each([
    ['opaque sandbox origin', 'null'],
    ['foreign site', 'https://evil.example'],
    ['dev origin when not allowed', 'http://127.0.0.1:5173'],
  ])('rejects /api from %s', async (_, origin) => {
    const res = await setup().req('/api/v1/health', { origin });
    expect(res.status).toBe(403);
    expect(await errorCode(res)).toBe('FORBIDDEN_ORIGIN');
  });

  it("allows the app's web dev origins when passed", async () => {
    const { req } = setup({ extraOrigins: devOrigins({ webDevPort: 5174 }) });
    expect((await req('/api/v1/health', { origin: 'http://localhost:5174' })).status).toBe(200);
    expect((await req('/api/v1/health', { origin: 'http://localhost:5173' })).status).toBe(403);
  });

  it.each([
    ['missing', undefined],
    ['wrong', 'nope'],
    ['same length but different', 'test-token-0123456780'],
  ])('rejects a %s token on GET', async (_, value) => {
    const { app } = setup();
    const headers: Record<string, string> = { host: '127.0.0.1:4310' };
    if (value !== undefined) headers[TOKEN_HEADER] = value;
    const res = await app.request('http://127.0.0.1:4310/api/v1/health', { headers });
    expect(res.status).toBe(401);
    expect(await errorCode(res)).toBe('UNAUTHORIZED');
  });
});

describe('maintenance mode', () => {
  it('answers 503 MAINTENANCE while active and recovers after exit', async () => {
    const { req, state } = setup();
    state.enter('restore');
    const res = await req('/api/v1/health');
    expect(res.status).toBe(503);
    expect(apiErrorSchema.parse(await res.json()).error).toMatchObject({
      code: 'MAINTENANCE',
      retryable: true,
      details: { reason: 'restore' },
    });
    state.exit();
    expect((await req('/api/v1/health')).status).toBe(200);
  });
});

describe('error model', () => {
  it('maps AppError to its code and status', async () => {
    const res = await setup().req('/api/v1/_test/app-error');
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({
      error: {
        code: 'BACKUP_NOT_FOUND',
        message: '백업이 없습니다.',
        retryable: false,
        details: { id: 'b1' },
      },
    });
  });

  it('maps ZodError to VALIDATION_FAILED', async () => {
    const res = await setup().req('/api/v1/_test/zod');
    expect(res.status).toBe(400);
    expect(await errorCode(res)).toBe('VALIDATION_FAILED');
  });

  it('hides unexpected errors behind INTERNAL', async () => {
    const res = await setup().req('/api/v1/_test/boom');
    expect(res.status).toBe(500);
    const text = await res.text();
    expect(text).not.toContain('secret internals');
    expect(apiErrorSchema.parse(JSON.parse(text)).error.code).toBe('INTERNAL');
  });
});
