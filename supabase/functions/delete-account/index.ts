import {createClient} from 'supabase';
import {handleDelete} from './core.ts';
Deno.serve(req=>{
 const url=Deno.env.get('SUPABASE_URL')!,key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
 const admin=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 return handleDelete(req,{
  async resolve(token){
   const {data,error}=await admin.auth.getUser(token);
   return error?null:data.user;
  },
  async remove(id){
   // Auth deletion and its BEFORE DELETE trigger run in the same transaction.
   const {error}=await admin.auth.admin.deleteUser(id,false);
   return !error;
  },
 });
});
