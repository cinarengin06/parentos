import test from 'node:test';
import assert from 'node:assert/strict';
import {handleDelete} from '../../supabase/functions/delete-account/core.ts';
function request(token:string,body:unknown){
 return new Request('https://example.test/delete',{method:'POST',headers:{authorization:token,'content-type':'application/json'},body:JSON.stringify(body)});
}
test('deletion requires an authenticated session and explicit confirmation',async()=>{
 let deleted='';
 const service={resolve:async(token:string)=>token==='valid'?{id:'self'}:null,remove:async(id:string)=>{deleted=id;return true}};
 assert.equal((await handleDelete(request('Bearer invalid',{confirm:'DELETE_MY_ACCOUNT'}),service)).status,401);
 assert.equal((await handleDelete(request('Bearer valid',{confirm:'no'}),service)).status,400);
 assert.equal(deleted,'');
 const response=await handleDelete(request('Bearer valid',{confirm:'DELETE_MY_ACCOUNT',user_id:'other'}),service);
 assert.equal(response.status,200);
 assert.equal(deleted,'self');
});
test('deletion failure is never reported as success',async()=>{
 const response=await handleDelete(request('Bearer valid',{confirm:'DELETE_MY_ACCOUNT'}),{
  resolve:async()=>({id:'self'}),remove:async()=>false,
 });
 assert.equal(response.status,503);
 assert.deepEqual(await response.json(),{error:'DELETE_FAILED'});
});
