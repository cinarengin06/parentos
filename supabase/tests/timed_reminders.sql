begin;
create extension if not exists pgtap with schema extensions;
select plan(1);
do $test$
declare
 dad uuid:=gen_random_uuid(); mom uuid:=gen_random_uuid(); outsider uuid:=gen_random_uuid();
 fam uuid:=gen_random_uuid(); kid uuid:=gen_random_uuid(); exam uuid:=gen_random_uuid();
 meeting uuid:=gen_random_uuid(); event_date date:=date '2090-01-10'; note_id uuid;
begin
 insert into auth.users(id) values(dad),(mom),(outsider);
 insert into public.families(id,name) values(fam,'Reminder test');
 insert into public.family_members(family_id,user_id,role,status) values(fam,dad,'owner','active'),(fam,mom,'parent','active');
 insert into public.children(id,family_id,display_name,grade_level) values(kid,fam,'Student',6);
 insert into public.inbox_items(id,family_id,child_id,source_type,sanitized_text,status,idempotency_key,category,due_date,details) values
  (exam,fam,kid,'text','Matematik','confirmed',gen_random_uuid(),'Sınav',event_date,'{"time":"09:30"}'),
  (meeting,fam,kid,'text','Veli toplantısı','confirmed',gen_random_uuid(),'Toplantı',event_date,'{}'),
  (gen_random_uuid(),fam,kid,'text','Ödev','confirmed',gen_random_uuid(),'Ödev',event_date,'{}'),
  (gen_random_uuid(),fam,kid,'text','Ödeme','confirmed',gen_random_uuid(),'Ödeme',event_date,'{}'),
  (gen_random_uuid(),fam,kid,'text','Etkinlik','confirmed',gen_random_uuid(),'Etkinlik',event_date,'{}'),
  (gen_random_uuid(),fam,kid,'text','İptal toplantı','dismissed',gen_random_uuid(),'Toplantı',event_date,'{}');
 insert into public.family_school_plans(family_id,child_id,plan) values(fam,kid,jsonb_build_object('events',jsonb_build_array(
  jsonb_build_object('kind','Sınav','from',event_date,'title','Matematik'),
  jsonb_build_object('kind','Sınav','from',event_date,'title','Fen'),
  jsonb_build_object('kind','Etkinlik','from',event_date,'title','Yarışma'))));
 if (select count(*) from private.plan_reminder_targets(event_date) t where t.family_id=fam)<>3 then raise exception 'unexpected reminder targets'; end if;
 if not exists(select from private.plan_reminder_targets(event_date) t where t.item_id=exam and t.remind_at=timestamptz '2090-01-09 06:30:00+00') then raise exception 'exam reminder time'; end if;
 if not exists(select from private.plan_reminder_targets(event_date) t where t.item_id=meeting and t.remind_at=timestamptz '2090-01-09 04:00:00+00') then raise exception 'meeting fallback time'; end if;
 if not exists(select from private.plan_reminder_targets(event_date) t where t.family_id=fam and t.item_id is null and t.title='Fen') then raise exception 'school exam missing'; end if;

 perform set_config('request.jwt.claim.sub',dad::text,true);
 perform public.record_observation(fam,kid,'academic',(now() at time zone 'Europe/Istanbul')::date,'Synthetic note');
 select id into note_id from public.child_observations where family_id=fam;
 perform set_config('request.jwt.claim.sub',mom::text,true);
 perform public.set_plan_time(exam,'14:15');
 if not exists(select from private.plan_reminder_targets(event_date) t where t.item_id=exam and t.remind_at=timestamptz '2090-01-09 11:15:00+00') then raise exception 'changed reminder time'; end if;
 begin
  perform public.set_plan_time(exam,'25:00'); raise exception 'invalid time accepted';
 exception when invalid_parameter_value then null; end;
 if public.remove_observation(note_id) then raise exception 'another author deleted a note'; end if;

 perform set_config('request.jwt.claim.sub',outsider::text,true);
 begin
  perform public.set_plan_time(exam,'10:00'); raise exception 'outsider time changed';
 exception when insufficient_privilege then null; end;
end $test$;
select pass('Only eligible exam/meeting reminders, school deduplication, validated family time edits and note ownership');
select * from finish();
rollback;
