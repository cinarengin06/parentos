import {createClient} from 'npm:@supabase/supabase-js@2';
const headers={'Cache-Control':'no-store','Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS'};
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{headers});
 const deny=()=>Response.json({error:'invalid_invitation'},{status:403,headers});
 if(req.method!=='POST'||Number(req.headers.get('content-length'))>1000)return deny();
 const url=Deno.env.get('SUPABASE_URL')!;
 const options={auth:{persistSession:false,autoRefreshToken:false}};
 const admin=createClient(url,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,options);
 let userId:string|undefined, ticket:string|undefined;
 try{
  const {pin}=await req.json();
  if(typeof pin!=='string'||!/^\d{6}$/.test(pin))return deny();
  const address=req.headers.get('x-real-ip')||req.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim()||'unknown';
  const reserved=await admin.rpc('reserve_family_login_code',{pin,address});
  if(reserved.error||!reserved.data)return deny();
  ticket=reserved.data;
  const email=crypto.randomUUID()+'@guest.planimo.invalid',password=crypto.randomUUID()+crypto.randomUUID();
  const created=await admin.auth.admin.createUser({email,password,email_confirm:true,app_metadata:{family_guest:true}});
  if(created.error||!created.data.user)throw Error();
  userId=created.data.user.id;
  const client=createClient(url,Deno.env.get('SUPABASE_ANON_KEY')!,options);
  const signed=await client.auth.signInWithPassword({email,password});
  if(signed.error||!signed.data.session)throw Error();
  const activated=await admin.rpc('activate_family_login_code',{ticket,actor:userId});
  if(activated.error)throw activated.error;
  return Response.json({access_token:signed.data.session.access_token,refresh_token:signed.data.session.refresh_token},{headers});
 }catch{
  if(ticket)await admin.from('family_invites').delete().eq('token',ticket).is('accepted_by',null);
  if(userId)await admin.auth.admin.deleteUser(userId);
  return deny();
 }
});
