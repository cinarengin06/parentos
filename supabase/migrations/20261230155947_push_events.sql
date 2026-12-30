begin;
-- A delivery is created inside the same transaction as the plan mutation.
-- Tokens and events remain private; a revoked device or family membership is rechecked before dispatch.
create table private.push_event_outbox(
 id uuid primary key default gen_random_uuid(),
 event_key text not null,
 user_id uuid not null references auth.users(id) on delete cascade,
 family_id uuid not null references public.families(id) on delete cascade,
 item_id uuid not null references public.inbox_items(id) on delete cascade,
 token text not null references public.push_devices(token) on delete cascade,
 kind text not null check(kind in ('exam','event','task','completed')),
 day date,
 state text not null default 'pending' check(state in ('pending','sending','ticket','checking','done','cancelled','failed','unknown')),
 request_id bigint,
 ticket_id text,
 attempts smallint not null default 0,
 next_at timestamptz not null default now(),
 created_at timestamptz not null default now(),
 unique(event_key,token)
);
revoke all on private.push_event_outbox from public,anon,authenticated;

create function private.enqueue_plan_push() returns trigger language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); kind text; key text;
begin
 if actor is null or not exists(select 1 from public.family_members m where m.user_id=actor and m.family_id=new.family_id and m.status='active') then return new; end if;
 if tg_op='INSERT' and new.status='confirmed' then
   kind:=case when new.category='Sınav' then 'exam' when new.category in ('Etkinlik','Toplantı') then 'event'
     when new.category in ('Ödev','Proje','Malzeme','Ödeme','İzin','İzin ve onay','Hatırlatma') then 'task' else null end;
 elsif tg_op='UPDATE' and old.status is distinct from new.status and new.status='completed' then
   kind:='completed';
 elsif tg_op='UPDATE' and old.status in ('received','queued','processing','needs_review') and new.status='confirmed' then
   kind:=case when new.category='Sınav' then 'exam' when new.category in ('Etkinlik','Toplantı') then 'event'
     when new.category in ('Ödev','Proje','Malzeme','Ödeme','İzin','İzin ve onay','Hatırlatma') then 'task' else null end;
 end if;
 if kind is null then return new; end if;
 key:=new.id::text||':'||kind||':'||txid_current()::text;
 insert into private.push_event_outbox(event_key,user_id,family_id,item_id,token,kind,day)
  select key,actor,new.family_id,new.id,d.token,kind,new.due_date from public.push_devices d
  where d.user_id=actor and d.enabled and d.updated_at>now()-interval '90 days'
  on conflict(event_key,token) do nothing;
 return new;
exception when others then
 -- A notification failure must not roll back a successful user action.
 raise warning 'PlanO event notification could not be queued: %',sqlstate;
 return new;
end $$;
revoke all on function private.enqueue_plan_push() from public,anon,authenticated;
create trigger planimo_push_after_plan after insert or update of status on public.inbox_items
for each row execute function private.enqueue_plan_push();

create function private.dispatch_event_push() returns void language plpgsql security definer set search_path='' as $$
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
   message:=case row.kind when 'exam' then 'Yeni sınav takviminize eklendi.'
     when 'event' then 'Takviminize yeni bir etkinlik eklendi.'
     when 'completed' then 'Görev tamamlandı.' else 'Yeni bir görev planınıza eklendi.' end;
   begin
    request:=net.http_post(url:='https://exp.host/--/api/v2/push/send',headers:='{"Content-Type":"application/json"}'::jsonb,
      body:=jsonb_build_object('to',row.token,'title','PlanO','body',message,'sound','default','priority','high',
        'channelId','family-updates','data',jsonb_build_object('item',row.item_id,'day',row.day)));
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
revoke all on function private.dispatch_event_push() from public,anon,authenticated;
select cron.schedule('planimo-event-push','* * * * *','select private.dispatch_event_push()');
commit;
