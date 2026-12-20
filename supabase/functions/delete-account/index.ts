import {createClient} from 'supabase';
const headers={'Cache-Control':'no-store','Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS'};
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers});
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{headers});
 if(req.method!=='POST')return reply({error:'METHOD'},405);
 const bearer=req.headers.get('authorization');
 if(!bearer?.startsWith('Bearer '))return reply({error:'AUTH_REQUIRED'},401);
 if(Number(req.headers.get('content-length'))>1000)return reply({error:'INVALID'},400);
 try{
  const input=await req.json();
  if(input?.confirm!=='DELETE_MY_ACCOUNT')return reply({error:'CONFIRM_REQUIRED'},400);
  const url=Deno.env.get('SUPABASE_URL')!,key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const admin=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
  const token=bearer.slice(7);
  const {data,error}=await admin.auth.getUser(token);
  if(error||!data.user||data.user.is_anonymous)return reply({error:'AUTH_REQUIRED'},401);
  const at=Date.parse(data.user.last_sign_in_at||'');
  if(!Number.isFinite(at)||Date.now()-at>10*60000)return reply({error:'REAUTH_REQUIRED'},403);
  // Auth deletion and its BEFORE DELETE trigger run in the same database transaction.
  const result=await admin.auth.admin.deleteUser(data.user.id,false);
  if(result.error)return reply({error:'DELETE_FAILED'},503);
  return reply({deleted:true});
 }catch{return reply({error:'DELETE_FAILED'},503)}
});
