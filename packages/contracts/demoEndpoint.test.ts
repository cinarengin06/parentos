import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze, sampleNotice } from './semantic.ts';

test('demo checks consent, reserves quota before Gemini and keeps credentials separate', async t => {
  let handle: (req: Request) => Promise<Response>;
  const env: Record<string,string> = {
    SUPABASE_URL: 'https://demo.invalid', SUPABASE_SERVICE_ROLE_KEY: 'internal', GEMINI_API_KEY: 'model',
  };
  Object.assign(globalThis, { Deno: {
    env: { get: (name: string) => env[name] },
    serve: (handler: typeof handle) => { handle = handler; },
  } });
  t.after(() => { Reflect.deleteProperty(globalThis, 'Deno'); });
  const report = await analyze(sampleNotice);
  let quota = 503, reservations = 0, sends = 0;
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    const headers = new Headers(init.headers);
    if (url === 'https://demo.invalid/rest/v1/rpc/reserve_demo_notice') {
      reservations++;
      assert.equal(init.body, '{}');
      assert.equal(headers.get('authorization'), 'Bearer internal');
      return Response.json(quota === 200, {status: quota === 503 ? 503 : 200});
    }
    sends++;
    assert.match(url, /gemini-3\.1-flash-lite:generateContent$/);
    assert.equal(headers.get('authorization'), null);
    assert.equal(headers.get('x-goog-api-key'), 'model');
    return Response.json({ candidates: [{ finishReason:'STOP', content:{parts:[{text:JSON.stringify(report)}]} }] });
  });
  await import('../../supabase/functions/demo-notice/index.ts');
  const call = (body: object) => handle(new Request('https://demo.invalid', {
    method: 'POST', headers: {'content-type':'application/json'}, body: JSON.stringify(body),
  }));
  const ok = {text: sampleNotice, consent:'demo-text-v1'};
  assert.equal((await call({text: sampleNotice})).status, 400);
  assert.equal((await call({...ok, file:'photo'})).status, 400);
  assert.equal(reservations, 0);
  assert.equal((await call(ok)).status, 503);
  quota = 429;
  assert.equal((await call(ok)).status, 429);
  assert.equal(sends, 0);
  quota = 200;
  assert.equal((await call(ok)).status, 200);
  assert.equal(sends, 1);
});
