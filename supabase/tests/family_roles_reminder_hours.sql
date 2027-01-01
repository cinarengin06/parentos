begin;
create extension if not exists pgtap with schema extensions;
select plan(4);

select has_column('public','family_members','relationship','family relationship exists after a clean reset');
select ok(position('extract(hour from local_now)<>7' in pg_get_functiondef('private.dispatch_plan_push()'::regprocedure))>0,
 'scheduled morning reminders run at 07:00 in Istanbul');
select ok(position('if extract(hour from local_now)=20 then' in pg_get_functiondef('private.dispatch_plan_push()'::regprocedure))>0,
 'evening digest runs at 20:00 in Istanbul');

do $test$
declare
 owner_id uuid:=gen_random_uuid(); member_id uuid:=gen_random_uuid(); fam uuid:=gen_random_uuid(); pin text;
 joined uuid;
begin
 insert into auth.users(id) values(owner_id),(member_id);
 insert into public.families(id,name) values(fam,'Role test');
 insert into public.family_members(family_id,user_id,role,status) values(fam,owner_id,'owner','active');
 perform set_config('request.jwt.claim.sub',owner_id::text,true);
 perform public.set_my_family_relationship(fam,'Babayım');
 pin:=public.create_family_login_code(fam);
 perform set_config('request.jwt.claim.sub',member_id::text,true);
 joined:=public.join_family_as(pin,'Anneyim');
 if joined is distinct from fam or not exists(select from public.family_members where family_id=fam and user_id=member_id and status='active' and role='parent' and relationship='Anneyim') then
   raise exception 'authenticated family join or relationship failed';
 end if;
 if not exists(select from public.family_members where family_id=fam and user_id=owner_id and relationship='Babayım') then
   raise exception 'owner relationship failed';
 end if;
 if exists(select from public.family_invites where family_id=fam and accepted_by is null) then
   raise exception 'family code was not consumed';
 end if;
end $test$;

select pass('Authenticated family code joins once and preserves both relationships');
select * from finish();
rollback;
