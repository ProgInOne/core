import { describe, expect, it } from 'vitest';
import { TOKEN_HEADER } from '../http/security.ts';
import { practiceApp } from '../test/practice-app.ts';

// A language app's own routes and hosts (`AppExtensions`): JavaScript adds its projects and the
// runner shell, Go its toolchain routes.

describe('createApp extensions', () => {
  it('adds API routes, root routes and extra hosts', async () => {
    const ctx = await practiceApp({
      extensions: {
        apiRoutes: (api) => {
          api.get('/lang/ping', (c) => c.json({ pong: true }));
        },
        rootRoutes: (app) => {
          app.get('/sandbox/shell', (c) => c.text('shell'));
        },
        extraHosts: [{ pattern: /^[a-z0-9]{8}\.localhost$/, pathPrefix: '/sandbox/' }],
      },
    });
    const ping = await ctx.call('GET', '/lang/ping');
    expect(ping).toMatchObject({ status: 200, json: { pong: true } });
    // The common API is still there.
    expect((await ctx.call('GET', '/health')).status).toBe(200);

    const shell = (host: string, path = '/sandbox/shell') =>
      ctx.app.request(`http://${host}${path}`, { headers: { host } });
    expect(await (await shell('abcd1234.localhost:4311')).text()).toBe('shell');
    // An extra host reaches only its path prefix.
    expect((await shell('abcd1234.localhost:4311', '/api/v1/health')).status).toBe(403);
    expect((await shell('evil.localhost:4311')).status).toBe(403);
  });

  it('accepts no other hosts without extensions', async () => {
    const ctx = await practiceApp();
    const res = await ctx.app.request('http://abcd1234.localhost:4311/api/v1/health', {
      headers: { host: 'abcd1234.localhost:4311', [TOKEN_HEADER]: 't' },
    });
    expect(res.status).toBe(403);
  });
});
