create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
create table public.push_devices(
 token text primary key check(token ~ '^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]+\]$'),
 user_id uuid not null default auth.uid() references auth.users on delete cascade,
 enabled boolean not null default true, updated_at timestamptz not null default now()
);
alter table public.push_devices enable row level security;
revoke all on public.push_devices from public,anon,authenticated;
grant select,insert,update,delete on public.push_devices to authenticated;
create policy own_push on public.push_devices to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
create table private.push_delivery(
 token text not null, delivery_key text not null, request_id bigint, created_at timestamptz not null default now(),
 primary key(token,delivery_key)
);
revoke all on private.push_delivery from public,anon,authenticated;
create function public.register_push(p_token text) returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'UNAUTHENTICATED'; end if;
 insert into public.push_devices(token,user_id) values(p_token,auth.uid())
 on conflict(token) do update set user_id=auth.uid(),enabled=true,updated_at=now();
end;$$;
revoke all on function public.register_push(text) from public,anon;
grant execute on function public.register_push(text) to authenticated;

create function private.dispatch_plan_push() returns void language plpgsql security definer set search_path='' as $$
declare d record; r record; local_now timestamp:=now() at time zone 'Europe/Istanbul'; today date; tomorrow date;
 body text; item_ids jsonb; delivery text; target date; req bigint; event_time timestamptz;
begin
 if not pg_try_advisory_xact_lock(250025) then return; end if;
 if extract(hour from local_now)<8 or extract(hour from local_now)>=21 then return; end if;
 today:=local_now::date; tomorrow:=today+1;
 for d in select * from public.push_devices where enabled and updated_at>now()-interval '90 days' loop
  for r in
   select i.* from public.inbox_items i join public.family_members m on m.family_id=i.family_id
   where m.user_id=d.user_id and m.status='active' and i.status='confirmed'
   and (i.assignee is null or i.assignee=d.user_id) and i.due_date between today and tomorrow
  loop
   if r.due_date=tomorrow then
    continue; -- Tomorrow's entries are combined in the evening digest.
   end if;
   target:=r.due_date;
   if r.category in ('Toplantı','Etkinlik') and coalesce(r.details->>'time','') ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then
    event_time:=(target::text||' '||(r.details->>'time'))::timestamp at time zone 'Europe/Istanbul';
    if now()<event_time-interval '1 hour' or now()>event_time then continue; end if;
   elsif extract(hour from local_now)<>8 then continue;
   end if;
   delivery:='due:'||r.id||':'||target||':'||coalesce(r.details->>'time','');
   if exists(select 1 from private.push_delivery where token=d.token and delivery_key=delivery)then continue;end if;
   req:=net.http_post(url:='https://exp.host/--/api/v2/push/send',headers:='{"Content-Type":"application/json"}'::jsonb,
    body:=jsonb_build_object('to',d.token,'title','Planimo · Bugün','body',left(r.sanitized_text,180),
      'sound','default','channelId','family','categoryId','PLANIMO_ITEM','data',jsonb_build_object('item',r.id,'day',target)));
   insert into private.push_delivery(token,delivery_key,request_id) values(d.token,delivery,req);
  end loop;
  if extract(hour from local_now)=19 then
   select string_agg(x.sanitized_text,' · '), jsonb_agg(x.id) into body,item_ids from (
    select i.id,i.sanitized_text from public.inbox_items i join public.family_members m on m.family_id=i.family_id
    where m.user_id=d.user_id and m.status='active' and i.status='confirmed' and i.due_date=tomorrow
    and (i.assignee is null or i.assignee=d.user_id)
    and i.category in ('Sınav','Ödev','Proje','Ödeme','Malzeme','İzin ve onay','Toplantı','Etkinlik')
    order by i.created_at limit 6
   ) x;
   delivery:='evening:'||tomorrow;
   if body is not null and not exists(select 1 from private.push_delivery where token=d.token and delivery_key=delivery) then
    req:=net.http_post(url:='https://exp.host/--/api/v2/push/send',headers:='{"Content-Type":"application/json"}'::jsonb,
      body:=jsonb_build_object('to',d.token,'title','Planimo · Yarın için hazırlık','body',left(body,400),
       'sound','default','channelId','family','data',jsonb_build_object('day',tomorrow,'items',item_ids)));
    insert into private.push_delivery(token,delivery_key,request_id) values(d.token,delivery,req);
   end if;
  end if;
 end loop;
 delete from private.push_delivery where created_at<now()-interval '30 days';
end;$$;
revoke all on function private.dispatch_plan_push() from public,anon,authenticated;
select cron.schedule('planimo-smart-push','*/5 * * * *','select private.dispatch_plan_push()');
