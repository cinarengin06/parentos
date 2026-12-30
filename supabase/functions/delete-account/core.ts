export const headers={'Cache-Control':'no-store','Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS'};
type User={id:string;is_anonymous?:boolean};
export type DeletionService={resolve:(token:string)=>Promise<User|null>;remove:(id:string)=>Promise<boolean>};
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers});
export async function handleDelete(req:Request,service:DeletionService){
 if(req.method==='OPTIONS')return new Response(null,{headers});
 if(req.method!=='POST')return reply({error:'METHOD'},405);
 const bearer=req.headers.get('authorization');
 if(!bearer?.startsWith('Bearer ')||!bearer.slice(7).trim())return reply({error:'AUTH_REQUIRED'},401);
 if(Number(req.headers.get('content-length'))>1000)return reply({error:'INVALID'},400);
 try{
  const raw=await req.text();
  if(raw.length>1000)return reply({error:'INVALID'},400);
  const input=JSON.parse(raw);
  if(input?.confirm!=='DELETE_MY_ACCOUNT')return reply({error:'CONFIRM_REQUIRED'},400);
  const user=await service.resolve(bearer.slice(7));
  if(!user||user.is_anonymous)return reply({error:'AUTH_REQUIRED'},401);
  return await service.remove(user.id)?reply({deleted:true}):reply({error:'DELETE_FAILED'},503);
 }catch{return reply({error:'DELETE_FAILED'},503)}
}
