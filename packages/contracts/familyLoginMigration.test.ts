import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';

test('family code requires the owner, expires after use and resumes onboarding without requiring optional profile fields',async()=>{
 const db=new PGlite();
 try{
  await db.exec(`
   create role anon; create role authenticated; create role service_role;
   create schema auth;
   create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
   create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
  `);
  for(const file of ['202612120001_foundation.sql','20261216184551_parent_invites.sql','20261230155937_family_code_login.sql','20261230155941_onboarding_profile.sql'])
   await db.exec(await readFile(new URL('../../supabase/migrations/'+file,import.meta.url),'utf8'));
  const owner='01234567-1111-4111-8111-111111111111',guest='01234567-2222-4222-8222-222222222222';
  await db.query('insert into auth.users(id,email,email_confirmed_at) values ($1,$2,now()),($3,$4,now())',[owner,'parent@example.test',guest,'guest@example.test']);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[owner]);
  const family=(await db.query<{id:string}>("select public.create_family_with_profile('Aile','Çocuk',null,null,null) id")).rows[0].id;
  const child=(await db.query('select grade_level,school_name,age from public.children where family_id=$1',[family])).rows[0];
  assert.deepEqual(child,{grade_level:null,school_name:null,age:null});
  const pin=(await db.query<{pin:string}>('select public.create_family_login_code($1) pin',[family])).rows[0].pin;
  assert.match(pin,/^\d{6}$/);
  const ticket=(await db.query<{ticket:string}>("select public.reserve_family_login_code($1,'isolated') ticket",[pin])).rows[0].ticket;
  assert.ok(ticket);
  assert.equal((await db.query<{ticket:string|null}>("select public.reserve_family_login_code($1,'isolated') ticket",[pin])).rows[0].ticket,null);
  await db.query('select public.activate_family_login_code($1,$2)',[ticket,guest]);
  assert.equal((await db.query<{role:string}>('select role from public.family_members where family_id=$1 and user_id=$2',[family,guest])).rows[0].role,'parent');
  await assert.rejects(db.query('select public.activate_family_login_code($1,$2)',[ticket,guest]));
  await db.query("select public.advance_onboarding(3)");
  assert.equal((await db.query<{onboarding_step:number}>('select onboarding_step from public.profiles where user_id=$1',[owner])).rows[0].onboarding_step,3);
  await assert.rejects(db.query("select public.advance_onboarding(2)"));
  await db.query("select set_config('request.jwt.claim.sub',$1,false)",[guest]);
  await assert.rejects(db.query('select public.create_family_login_code($1)',[family]));
 }finally{await db.close()}
});
