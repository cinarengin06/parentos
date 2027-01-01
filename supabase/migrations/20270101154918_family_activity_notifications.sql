begin;

create or replace function public.set_my_family_relationship(
 p_family uuid,p_relationship text
) returns void
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then
  raise insufficient_privilege;
 end if;

 if p_relationship is null or
    p_relationship not in ('Babayım','Anneyim','Çocuğum')
 then
  raise invalid_parameter_value;
 end if;

 update public.family_members
 set relationship=p_relationship
 where family_id=p_family
 and user_id=auth.uid()
 and status='active';

 if not found then raise insufficient_privilege; end if;
end $$;

revoke all on function
 public.set_my_family_relationship(uuid,text)
 from public,anon;

grant execute on function
 public.set_my_family_relationship(uuid,text)
 to authenticated;


alter table private.push_event_outbox
 add column if not exists activity_message text,
 add column if not exists activity_count integer not null default 1;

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
  when 'assigned' then 'görev atamasını değiştirdi'
 end || ': ' || new.sanitized_text;

 event_kind:=case activity_action
  when 'completed' then 'completed'
  else 'task'
 end;

 if activity_action='added' then
  event_key_value:=new.family_id::text||':'||
   actor::text||':added:'||txid_current()::text;
 else
  event_key_value:=new.id::text||':'||
   activity_action||':'||txid_current()::text;
 end if;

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
 activity_message=actor_name||' aile planına '||
  (private.push_event_outbox.activity_count+1)::text||
  ' yeni kayıt ekledi.',
 item_id=null,
 day=null
 where activity_action='added'
 and private.push_event_outbox.state='pending';

 return new;
exception when others then
 raise warning 'PlanO push enqueue failed: %',sqlstate;
 return new;
end $$;

revoke all on function private.enqueue_plan_push()
 from public,anon,authenticated;

drop trigger if exists planimo_push_after_plan
 on public.inbox_items;

drop trigger if exists planimo_push_after_plan on public.inbox_items;
create trigger planimo_push_after_plan
 after insert or update of status,due_date,end_date,assignee
 on public.inbox_items
 for each row execute function private.enqueue_plan_push();


create or replace function private.dispatch_event_push() returns void language plpgsql security definer set search_path='' as $$
declare row record; response record; payload jsonb; ticket jsonb; receipt jsonb; request bigint; message text;
begin
 if not pg_try_advisory_xact_lock(250026) then return; end if;
 -- Explicitly rejected tickets can be retried; uncertain sends are never retried,
 -- because Expo may already have accepted them.
 for row in select o.* from private.push_event_outbox o
   where o.state in ('pending','sending','ticket','checking') and o.next_at<=now()
   order by o.created_at limit 100 for update skip locked loop
  if not exists(select 1 from public.push_devices d join public.family_members m on m.user_id=d.user_id
    where d.token=row.token and d.user_id=row.user_id and d.enabled and m.family_id=row.family_id and m.status='active') then
    update private.push_event_outbox set state='cancelled' where id=row.id;
    continue;
  end if;
  if row.state='pending' then
   message:=coalesce(row.activity_message,case row.kind when 'document_received' then 'Belgeniz analiz için alındı.' when 'analysis_ready' then 'Belgeniz incelendi. Önerilen kayıtları kontrol edebilirsiniz.' when 'exam' then 'Yeni sınav takviminize eklendi.'
     when 'event' then 'Takviminize yeni bir etkinlik eklendi.'
     when 'completed' then 'Görev tamamlandı.' else 'Yeni bir görev planınıza eklendi.' end);
   begin
    request:=net.http_post(url:='https://exp.host/--/api/v2/push/send',headers:='{"Content-Type":"application/json"}'::jsonb,
      body:=jsonb_build_object('to',row.token,'title','PlanO','body',message,'sound','default','priority','high',
        'channelId','plan-o-alerts-v3','data',jsonb_build_object('item',row.item_id,'day',row.day)));
    update private.push_event_outbox set state='sending',request_id=request,attempts=attempts+1,next_at=now()+interval '1 minute' where id=row.id;
   exception when others then
    update private.push_event_outbox set attempts=attempts+1,
      state=case when attempts>=2 then 'failed' else 'pending' end,next_at=now()+interval '5 minutes' where id=row.id;
   end;
  elsif row.state='sending' then
   select * into response from net._http_response where id=row.request_id;
   if not found then
    if row.created_at<now()-interval '10 minutes' then update private.push_event_outbox set state='unknown' where id=row.id; end if;
    continue;
   end if;
   if response.timed_out or response.error_msg is not null or response.status_code>=500 then
    update private.push_event_outbox set state='unknown' where id=row.id;
   elsif response.status_code=429 and row.attempts<3 then
    update private.push_event_outbox set state='pending',next_at=now()+interval '5 minutes' where id=row.id;
   elsif response.status_code between 200 and 299 then
    begin payload:=response.content::jsonb;ticket:=payload->'data';exception when others then ticket:=null;end;
    if ticket->>'status'='ok' and ticket->>'id' is not null then
     update private.push_event_outbox set state='ticket',ticket_id=ticket->>'id',next_at=now()+interval '15 minutes' where id=row.id;
    elsif ticket->'details'->>'error'='DeviceNotRegistered' then
     update public.push_devices set enabled=false where token=row.token and user_id=row.user_id;
     update private.push_event_outbox set state='cancelled' where id=row.id;
    else update private.push_event_outbox set state='failed' where id=row.id; end if;
   else update private.push_event_outbox set state='failed' where id=row.id; end if;
  elsif row.state='ticket' then
   begin
    request:=net.http_post(url:='https://exp.host/--/api/v2/push/getReceipts',headers:='{"Content-Type":"application/json"}'::jsonb,
      body:=jsonb_build_object('ids',jsonb_build_array(row.ticket_id)));
    update private.push_event_outbox set state='checking',request_id=request,next_at=now()+interval '1 minute' where id=row.id;
   exception when others then update private.push_event_outbox set next_at=now()+interval '15 minutes' where id=row.id; end;
  else
   select * into response from net._http_response where id=row.request_id;
   if not found then
    if row.created_at<now()-interval '24 hours' then update private.push_event_outbox set state='unknown' where id=row.id; end if;
    continue;
   end if;
   if response.status_code between 200 and 299 then
    begin payload:=response.content::jsonb;receipt:=payload->'data'->row.ticket_id;exception when others then receipt:=null;end;
    if receipt->>'status'='ok' then
     update private.push_event_outbox set state='done' where id=row.id;
    elsif receipt->'details'->>'error'='DeviceNotRegistered' then
     update public.push_devices set enabled=false where token=row.token and user_id=row.user_id;
     update private.push_event_outbox set state='cancelled' where id=row.id;
    elsif receipt->>'status'='error' then
     update private.push_event_outbox set state='failed' where id=row.id;
    else update private.push_event_outbox set state='ticket',next_at=now()+interval '15 minutes' where id=row.id; end if;
   else update private.push_event_outbox set state='ticket',next_at=now()+interval '15 minutes' where id=row.id; end if;
  end if;
 end loop;
 delete from private.push_event_outbox where created_at<now()-interval '30 days';
end $$;

commit;
