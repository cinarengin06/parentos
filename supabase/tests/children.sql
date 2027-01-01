begin;
create extension if not exists pgtap with schema extensions;
select plan(7);
insert into auth.users(id,email) values
('00000000-0000-4000-8000-000000000041','owner@example.test'),
('00000000-0000-4000-8000-000000000042','member@example.test'),
('00000000-0000-4000-8000-000000000043','other@example.test');
insert into public.families(id,name) values ('00000000-0000-4000-8000-000000000040','Test');
insert into public.family_members(family_id,user_id,role,status) values
('00000000-0000-4000-8000-000000000040','00000000-0000-4000-8000-000000000041','owner','active'),
('00000000-0000-4000-8000-000000000040','00000000-0000-4000-8000-000000000042','parent','active');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000042',true);
select lives_ok($$select public.add_student('00000000-0000-4000-8000-000000000040','A',6)$$,'invited member can add a child');
select public.add_student('00000000-0000-4000-8000-000000000040','B',3);
select lives_ok($$insert into public.child_portraits select family_id,id,'/9j/AA==' from public.children limit 1$$,'member can add a portrait');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000041',true);
select public.add_student('00000000-0000-4000-8000-000000000040','C',4);
select throws_ok($$select public.add_student('00000000-0000-4000-8000-000000000040','D',4)$$,'23514','FAMILY_CHILD_LIMIT','family cap includes all members');
select is((select count(*) from public.child_portraits),1::bigint,'family sees portrait');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000043',true);
select is((select count(*) from public.child_portraits),0::bigint,'outside family cannot see portrait');
select throws_ok($$select public.add_student('00000000-0000-4000-8000-000000000040','E',2)$$,'42501',null,'outside family denied');
select is(has_table_privilege('anon','public.child_portraits','select'),false,'no anonymous portrait access');
select * from finish();
rollback;
