import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze, sampleNotice } from './semantic.ts';

test('edge handler checks identity, consent, limits and never forwards user auth', async (t) => {
  let handle: (request: Request) => Promise<Response>;
  const report = await analyze(sampleNotice);
  let sends = 0;
  const env: Record<string, string> = {
    SUPABASE_URL: 'https://test.invalid',
    SUPABASE_ANON_KEY: 'public',
    'gemini sifre': 'synthetic',
  };
  Object.assign(globalThis, {
    Deno: {
      env: { get: (key: string) => env[key] },
      serve: (fn: typeof handle) => {
        handle = fn;
      },
    },
  });
  t.after(() => {
    Reflect.deleteProperty(globalThis, 'Deno');
  });
  t.mock.method(Date, 'now', () => 123000);
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    const h = new Headers(init.headers);
    if (url === 'https://test.invalid/auth/v1/user') {
      return Response.json({
        id: 'test',
        is_anonymous: h.get('authorization') === 'Bearer guest',
        email_confirmed_at: 'test',
      });
    }
    sends++;
    assert.equal(h.get('authorization'), null);
    assert.equal(h.get('x-goog-api-key'), 'synthetic');
    return Response.json({
      candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(report) }] } }],
    });
  });
  await import('../../supabase/functions/analyze-notice/index.ts');
  const call = async (auth: string, body: object) =>
    handle(
      new Request('https://test.invalid/', {
        method: 'POST',
        headers: { authorization: auth, 'content-type': 'application/json' },
        body: JSON.stringify(body),
      }),
    );
  const ok = { text: sampleNotice, consent: 'parent-text-v1' };
  assert.equal((await call('', ok)).status, 401);
  assert.equal((await call('Bearer guest', ok)).status, 403);
  assert.equal((await call('Bearer parent', { text: sampleNotice })).status, 400);
  assert.equal((await call('Bearer parent', { ...ok, file: 'unexpected' })).status, 400);
  assert.equal(sends, 0);
  for (let i = 0; i < 5; i++) assert.equal((await call('Bearer parent', ok)).status, 200);
  assert.equal((await call('Bearer parent', ok)).status, 429);
  assert.equal(sends, 5);
});
