import { z } from 'zod';
import { generate } from '../analyze-notice/model.ts';

const input = z.object({
  calendarMode:z.enum(['weekly','academic','competition','document','menuDocument']).optional(),
  consent: z.literal('demo-text-v1'),
  text: z.string().trim().min(3).max(20000),
}).strict();
const reply = (status: number, data: unknown = { error: 'demo_unavailable' }) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return reply(405);
  if (!req.headers.get('content-type')?.startsWith('application/json') ||
      Number(req.headers.get('content-length')) > 100000) return reply(400);
  const parsed = input.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return reply(400);
  const url = Deno.env.get('SUPABASE_URL');
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const key = Deno.env.get('GEMINI_API_KEY')?.trim() || Deno.env.get('gemini sifre')?.trim();
  if (!url || !service || !key) return reply(503);
  try {
    // Reserve before generation. Failed upstream attempts also consume quota.
    const limit = await fetch(url + '/rest/v1/rpc/reserve_demo_notice', {
      method: 'POST',
      headers: { apikey: service, Authorization: 'Bearer ' + service, 'Content-Type': 'application/json' },
      body: '{}', signal: AbortSignal.timeout(5000),
    });
    if (!limit.ok) return reply(503);
    if (await limit.json() !== true) return reply(429);
    return reply(200, await generate(parsed.data.text, key, async (target, options) => {
      const response = await fetch(target, options);
      if (!response.ok) {
        const body = await response.clone().json().catch(() => null);
        console.warn('demo-notice upstream', response.status,
          body?.error?.status, body?.error?.details?.[0]?.reason,
          body?.error?.details?.[0]?.violations?.[0]?.quotaId);
      }
      return response;
    }, 'gemini-3.1-flash-lite',parsed.data.calendarMode));
  } catch (error) {
    const reason = error instanceof z.ZodError
      ? error.issues.map(issue => [issue.path, issue.code])
      : error instanceof Error && ['UPSTREAM','INCOMPLETE','INVALID_CHANGE','DUPLICATE','TimeoutError'].includes(error.message)
        ? error.message : 'unavailable';
    console.warn('demo-notice', reason);
    return reply(502);
  }
});
