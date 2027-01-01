begin;
create extension if not exists pgtap with schema extensions;
select plan(1);

-- All fixtures and pg_net requests stay inside this rolled-back test transaction.
do $test$
declare
 dad uuid:=gen_random_uuid(); mom uuid:=gen_random_uuid(); child_user uuid:=gen_random_uuid();
 revoked_user uuid:=gen_random_uuid(); other_id uuid:=gen_random_uuid();
 fam uuid:=gen_random_uuid(); item uuid:=gen_random_uuid(); item2 uuid:=gen_random_uuid();
begin
 insert into auth.users(id) values(dad),(mom),(child_user),(revoked_user),(other_id);
 insert into public.families(id,name) values(fam,'Test');
 insert into public.family_members(family_id,user_id,role,status,relationship) values
 (fam,dad,'owner','active','Babayım'),
 (fam,mom,'parent','active','Anneyim'),
 (fam,child_user,'parent','active','Çocuğum'),
 (fam,revoked_user,'parent','revoked',null);
 insert into public.push_devices(token,user_id)
 select 'ExpoPushToken['||x::text||']',x from unnest(array[dad,mom,child_user,revoked_user,other_id]) x;
 insert into public.push_devices(token,user_id,enabled,updated_at) values
 ('ExpoPushToken['||mom::text||'-second]',mom,true,now()),
 ('ExpoPushToken['||mom::text||'-disabled]',mom,false,now()),
 ('ExpoPushToken['||child_user::text||'-stale]',child_user,true,now()-interval '91 days');

 perform set_config('request.jwt.claim.sub',dad::text,true);
 perform public.enqueue_document_notification(dad,gen_random_uuid(),'document_received');
 perform public.enqueue_document_notification(dad,gen_random_uuid(),'analysis_ready');
 if exists(select from private.push_event_outbox where family_id=fam) then raise exception 'document notification must be silent'; end if;
 insert into public.inbox_items(id,family_id,created_by,source_type,sanitized_text,status,idempotency_key,category)
 values(item,fam,dad,'text','Test','confirmed',gen_random_uuid(),'Ödev'),
 (item2,fam,dad,'text','Test2','confirmed',gen_random_uuid(),'Ödev');
 -- Two entries, one notification per eligible receiver/device (two mom devices + child).
 if (select count(*) from private.push_event_outbox where family_id=fam)<>3 or
 (select count(*) from private.push_event_outbox where family_id=fam and user_id in (mom,child_user)
   and activity_count=2 and activity_message='Babası 2 yeni kayıt ekledi.' and item_id is null and day is null)<>3 then
   raise exception 'batch, recipient, or grouping failed';
 end if;

 update public.inbox_items set details='{"time":"10:00"}' where id=item;
 update public.inbox_items set sanitized_text=sanitized_text where id=item;
 if (select count(*) from private.push_event_outbox where family_id=fam and user_id in (mom,child_user)
   and activity_count=1 and activity_message like 'Babası kaydı güncelledi:%')<>3 then raise exception 'edit or unchanged update failed'; end if;

 perform set_config('request.jwt.claim.sub',mom::text,true);
 perform public.set_plan_state(item,'completed');
 perform public.set_plan_state(item2,'completed');
 if (select count(*) from private.push_event_outbox where family_id=fam and user_id in (dad,child_user)
   and activity_count=2 and activity_message='Annesi 2 görevi tamamladı.')<>2 then raise exception 'reverse or batch completion failed'; end if;

 -- Revoked members, disabled/old devices, and users outside the family never receive activity.
 if exists(select from private.push_event_outbox o where o.family_id=fam and
   (o.user_id in (revoked_user,other_id) or o.token like '%-disabled]' or o.token like '%-stale]')) then raise exception 'unauthorized recipient'; end if;
 if exists(select from private.push_event_outbox where family_id=fam and state<>'pending') then raise exception 'dispatched before transaction finished'; end if;

 set constraints all immediate;
 if (select count(*) from private.push_event_outbox where family_id=fam)<>8 or
 (select count(*) from private.push_event_outbox where family_id=fam and state='sending' and request_id is not null and attempts=1)<>8 then
  raise exception 'deferred dispatch failed';
 end if;
 if (select count(distinct request_id) from private.push_event_outbox where family_id=fam)<>8 then raise exception 'duplicate request ID'; end if;
end $test$;
select pass('Family push routing, batching, editing, no own document pushes, and immediate dispatch');
select * from finish();
rollback;
