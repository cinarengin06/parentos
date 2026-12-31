import { generate } from './model.ts';
import { z } from 'zod';

const input = z.object({
  requestId:z.string().uuid().optional(),
  calendarMode:z.enum(['weekly','academic','competition','document','menuDocument']).optional(),
  consent:z.literal('parent-text-v1'), text:z.string().trim().min(3).max(20000)
}).strict();
const respond = (data:unknown,status=200) => Response.json(data,{
  status, headers:{'Cache-Control':'no-store'}
});
const fail = (status:number) => respond({error:'analysis_unavailable'},status);
const usage = new Map<string,number>();
let minute = 0;
Deno.serve(async (req) => {
  if(req.method!=='POST')return fail(405);
  const auth=req.headers.get('authorization');
  if(!auth?.startsWith('Bearer '))return fail(401);
  if(!req.headers.get('content-type')?.startsWith('application/json') ||
    Number(req.headers.get('content-length'))>100000)return fail(400);
  try {
    const user=await fetch(Deno.env.get('SUPABASE_URL')+'/auth/v1/user',{
      headers:{authorization:auth,apikey:Deno.env.get('SUPABASE_ANON_KEY')!},
      signal:AbortSignal.timeout(5000)
    });
    if(!user.ok)return fail(401);
    const account=await user.json();
    if(!account.id || account.is_anonymous || !account.email_confirmed_at)return fail(403);
    const parsed=input.safeParse(await req.json().catch(()=>null));
    if(!parsed.success)return fail(400);
    const key=Deno.env.get('GEMINI_API_KEY')?.trim() || Deno.env.get('gemini sifre')?.trim();
    if(!key)return fail(503);
    // Burst protection per warm instance. Provider quotas are still required.
    const now=Math.floor(Date.now()/60000);
    if(now!==minute){usage.clear();minute=now;}
    const count=usage.get(account.id)??0;
    if(count>=5)return fail(429);
    usage.set(account.id,count+1);
    const requestId=parsed.data.requestId;
    async function notify(kind:string){
      if(!requestId)return;
      const service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
      if(!service)return;
      try{
        const queued=await fetch(Deno.env.get('SUPABASE_URL')+'/rest/v1/rpc/enqueue_document_notification',{
          method:'POST',headers:{apikey:service,Authorization:'Bearer '+service,'Content-Type':'application/json'},
          body:JSON.stringify({p_user:account.id,p_request:requestId,p_kind:kind}),signal:AbortSignal.timeout(5000)
        });
        if(!queued.ok)console.warn('Document notification queue',queued.status);
      }catch{console.warn('Document notification queue unavailable')}
    }
    await notify('document_received');
    const result=await generate(parsed.data.text,key,fetch,undefined,parsed.data.calendarMode);
    await notify('analysis_ready');
    return respond(result);
  } catch (error) {
    console.error('analyze-notice failed',error instanceof Error?error.name+': '+error.message:'unknown error');
    return fail(502);
  }
});
