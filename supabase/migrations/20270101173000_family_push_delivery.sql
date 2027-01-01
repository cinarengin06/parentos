-- Keep the analysis API compatible with already deployed clients.
create or replace function public.enqueue_document_notification(p_user uuid,p_request uuid,p_kind text)
returns void language plpgsql security definer set search_path='' as $$
begin
 if p_kind not in ('document_received','analysis_ready') then raise exception 'INVALID_KIND'; end if;
 return;
end $$;
revoke all on function public.enqueue_document_notification(uuid,uuid,text) from public,anon,authenticated;
update private.push_event_outbox set state='cancelled'
where kind in ('document_received','analysis_ready') and state='pending';

create or replace function private.enqueue_plan_push()
returns trigger language plpgsql security definer
set search_path='' as $$
declare
 actor uuid:=auth.uid();
 actor_name text;
 activity_action text;
 event_kind text;
 event_key_value text;
 message text;
 previous_date date;
begin
 select case m.relationship
  when 'Babayım' then 'Babası'
  when 'Anneyim' then 'Annesi'
  when 'Çocuğum' then 'Çocuk'
  else 'Bir aile üyesi'
 end into actor_name
 from public.family_members m
 where m.user_id=actor and m.family_id=new.family_id
 and m.status='active';

 if not found or new.category is null then return new; end if;

 if tg_op='INSERT' then
  if new.status='confirmed' then activity_action:='added'; end if;
 else
  previous_date:=old.due_date;
  if old.status is distinct from new.status then
   activity_action:=case
    when new.status='completed' then 'completed'
    when new.status='dismissed' and old.status in ('confirmed','completed') then 'removed'
    when old.status='completed' and new.status='confirmed' then 'reopened'
    when new.status='confirmed' then 'added'
   end;
  elsif new.status='confirmed' then
   if old.due_date is distinct from new.due_date
    or old.end_date is distinct from new.end_date then
    activity_action:='rescheduled';
   elsif old.assignee is distinct from new.assignee then
    activity_action:='assigned';
   elsif old.sanitized_text is distinct from new.sanitized_text
     or old.details is distinct from new.details
     or old.category is distinct from new.category
     or old.child_id is distinct from new.child_id then
    activity_action:='edited';
   end if;
  end if;
 end if;

 if activity_action is null then return new; end if;

 message:=actor_name || ' ' || case activity_action
  when 'added' then 'yeni bir kayıt ekledi'
  when 'completed' then 'tamamladı'
  when 'reopened' then 'yeniden açtı'
  when 'removed' then 'sildi'
  when 'rescheduled' then 'tarihini değiştirdi'
  when 'edited' then 'kaydı güncelledi'
  when 'assigned' then 'görev atamasını değiştirdi'
 end || ': ' || left(new.sanitized_text,180);

 event_kind:=case activity_action
  when 'completed' then 'completed'
  else 'task'
 end;

 event_key_value:=new.family_id::text||':'||actor::text||':'||activity_action||':'||txid_current()::text;

 insert into private.push_event_outbox(
  event_key,user_id,family_id,item_id,token,
  kind,day,activity_message
 )
 select event_key_value,m.user_id,new.family_id,new.id,
  d.token,event_kind,new.due_date,message
 from public.push_devices d
 join public.family_members m on m.user_id=d.user_id
 where m.family_id=new.family_id
 and m.status='active'
 and m.user_id<>actor
 and d.enabled
 and d.updated_at>now()-interval '90 days'
 on conflict(event_key,token) do update
 set activity_count=private.push_event_outbox.activity_count+1,
 activity_message=actor_name||' '||
  (private.push_event_outbox.activity_count+1)::text||
  case activity_action
    when 'added' then ' yeni kayıt ekledi.'
    when 'completed' then ' görevi tamamladı.'
    when 'removed' then ' kaydı sildi.'
    when 'reopened' then ' kaydı yeniden açtı.'
    when 'assigned' then ' kaydın atamasını değiştirdi.'
    when 'rescheduled' then ' kaydın tarihini değiştirdi.'
    else ' kaydı güncelledi.' end,
 item_id=null,
 day=null
 where private.push_event_outbox.state='pending';

 return new;
exception when others then
 raise warning 'PlanO push enqueue failed: %',sqlstate;
 return new;
end $$;

revoke all on function private.enqueue_plan_push()
 from public,anon,authenticated;



drop trigger if exists planimo_push_after_plan on public.inbox_items;
create trigger planimo_push_after_plan
 after insert or update of status,due_date,end_date,assignee,sanitized_text,details,category,child_id
 on public.inbox_items
 for each row execute function private.enqueue_plan_push();



-- One deferred send per inserted device row, after all batch updates.
-- pg_net starts only on commit. Cron still handles pending rows and receipts.
create or replace function private.flush_family_activity() returns trigger
language plpgsql security definer set search_path='' as $$
declare
 event private.push_event_outbox%rowtype;
 request bigint;
begin
 select o.* into event from private.push_event_outbox o
 where o.id=new.id and o.state='pending' and o.activity_message is not null
 and exists (select 1 from public.push_devices d join public.family_members m on m.user_id=d.user_id
   where d.token=o.token and d.user_id=o.user_id and d.enabled
     and m.family_id=o.family_id and m.status='active')
 for update;
 if not found then return null; end if;
 request:=net.http_post(url:='https://exp.host/--/api/v2/push/send',
  headers:='{"Content-Type":"application/json"}'::jsonb,
  body:=jsonb_build_object('to',event.token,'title','planO','body',event.activity_message,
    'sound','default','priority','high','channelId','plan-o-alerts-v3',
    'data',jsonb_build_object('item',event.item_id,'day',event.day)));
 update private.push_event_outbox set state='sending',request_id=request,
   attempts=attempts+1,next_at=now()+interval '1 minute' where id=event.id;
 return null;
exception when others then
 raise warning 'Family push deferred to scheduler: %',sqlstate;
 return null;
end $$;
revoke all on function private.flush_family_activity() from public,anon,authenticated;
drop trigger if exists flush_family_activity on private.push_event_outbox;
create constraint trigger flush_family_activity after insert on private.push_event_outbox
deferrable initially deferred for each row when (new.activity_message is not null)
execute function private.flush_family_activity();
