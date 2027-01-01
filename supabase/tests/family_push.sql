begin;
create extension if not exists pgtap with schema extensions;
select plan(1);
do $test$
declare
 dad uuid:=gen_random_uuid(); mom uuid:=gen_random_uuid(); other_id uuid:=gen_random_uuid();
 fam uuid:=gen_random_uuid(); item uuid:=gen_random_uuid();
begin
 insert into auth.users(id) values(dad),(mom),(other_id);
 insert into public.families(id,name) values(fam,'Test');
 insert into public.family_members(family_id,user_id,role,status,relationship)
 values(fam,dad,'owner','active','Babayım'),(fam,mom,'parent','active','Anneyim');
 insert into public.push_devices(token,user_id)
 select 'ExpoPushToken['||x::text||']',x from unnest(array[dad,mom,other_id]) x;
 perform set_config('request.jwt.claim.sub',dad::text,true);
 perform public.enqueue_document_notification(dad,gen_random_uuid(),'document_received');
 perform public.enqueue_document_notification(dad,gen_random_uuid(),'analysis_ready');
 if exists(select from private.push_event_outbox where family_id=fam) then raise exception 'self document'; end if;
 insert into public.inbox_items(id,family_id,created_by,source_type,sanitized_text,status,idempotency_key,category)
 values(item,fam,dad,'text','Test','confirmed',gen_random_uuid(),'Ödev'),
 (gen_random_uuid(),fam,dad,'text','Test2','confirmed',gen_random_uuid(),'Ödev');
 if (select count(*) from private.push_event_outbox where family_id=fam)<>1 or
 not exists(select from private.push_event_outbox where family_id=fam and user_id=mom and activity_count=2 and activity_message like 'Babası 2%') then raise exception 'batch failed'; end if;
 update public.inbox_items set details='{"time":"10:00"}' where id=item;
 update public.inbox_items set sanitized_text=sanitized_text where id=item;
 if not exists(select from private.push_event_outbox where family_id=fam and user_id=mom and activity_count=1 and activity_message like 'Babası kaydı%') then raise exception 'edit failed'; end if;
 perform set_config('request.jwt.claim.sub',mom::text,true);
 perform public.set_plan_state(item,'completed');
 if not exists(select from private.push_event_outbox where family_id=fam and user_id=dad and activity_message like 'Annesi tamamladı%') then raise exception 'reverse failed'; end if;
 set constraints all immediate;
 if (select count(*) from private.push_event_outbox where family_id=fam)<>3 or
 (select count(*) from private.push_event_outbox where family_id=fam and state='sending' and request_id is not null)<>3 then raise exception 'dispatch failed'; end if;
end $test$;
select pass('Family delivery, batch, direction, no self or outsider, no document push');
select * from finish();
rollback;
