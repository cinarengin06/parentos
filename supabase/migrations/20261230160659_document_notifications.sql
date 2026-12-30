alter table private.push_event_outbox alter column item_id drop not null;
alter table private.push_event_outbox drop constraint push_event_outbox_kind_check;
alter table private.push_event_outbox add check(kind in ('exam','event','task','completed','document_received','analysis_ready'));
create function public.enqueue_document_notification(p_user uuid,p_request uuid,p_kind text) returns void
language plpgsql security definer set search_path='' as $$
begin
 if p_kind not in ('document_received','analysis_ready') then raise exception 'INVALID_KIND'; end if;
 insert into private.push_event_outbox(event_key,user_id,family_id,token,kind)
 select p_request::text||':'||p_kind,p_user,m.family_id,d.token,p_kind
 from public.push_devices d cross join lateral
 (select family_id from public.family_members where user_id=p_user and status='active' order by family_id limit 1) m
 where d.user_id=p_user and d.enabled and d.updated_at>now()-interval '90 days'
 on conflict(event_key,token) do nothing;
end $$;
revoke all on function public.enqueue_document_notification(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.enqueue_document_notification(uuid,uuid,text) to service_role;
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
   message:=case row.kind when 'document_received' then 'Belgeniz analiz için alındı.' when 'analysis_ready' then 'Belgeniz incelendi. Önerilen kayıtları kontrol edebilirsiniz.' when 'exam' then 'Yeni sınav takviminize eklendi.'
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
