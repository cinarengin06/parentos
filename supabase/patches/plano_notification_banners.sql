-- Apply once the updated mobile channel is created on devices.
begin;
create or replace function private.dispatch_plan_push() returns void language plpgsql security definer set search_path='' as $$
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
   elsif extract(hour from local_now)<>8 and not (extract(hour from local_now)=18 and r.category in ('Ödeme','İzin ve onay','Ödev','Proje')) then continue;
   end if;
   delivery:=case when extract(hour from local_now)=18 then 'followup:' else 'due:' end||r.id||':'||target||':'||coalesce(r.details->>'time','');
   if exists(select 1 from private.push_delivery where token=d.token and delivery_key=delivery)then continue;end if;
   req:=net.http_post(url:='https://exp.host/--/api/v2/push/send',headers:='{"Content-Type":"application/json"}'::jsonb,
    body:=jsonb_build_object('to',d.token,'title','planO · '||r.category||' · Bugün','body',left(concat_ws(' · ',r.sanitized_text,to_char(target,'DD.MM.YYYY'),nullif(r.details->>'time',''),nullif(r.details->>'amount','')),300),
      'sound','default','channelId','plan-o-alerts-v3','priority','high','categoryId',case when private.plan_is_task(r.category) then 'PLANIMO_ITEM' else 'PLANO_EVENT' end,'data',jsonb_build_object('item',r.id,'day',target)));
   insert into private.push_delivery(token,delivery_key,request_id) values(d.token,delivery,req);
  end loop;
  if extract(hour from local_now)=19 then
   select string_agg(x.sanitized_text,' · '), jsonb_agg(x.id) into body,item_ids from (
    select i.id,concat_ws(' · ',i.category,i.sanitized_text,nullif(i.details->>'time',''),nullif(i.details->>'amount','')) as sanitized_text from public.inbox_items i join public.family_members m on m.family_id=i.family_id
    where m.user_id=d.user_id and m.status='active' and i.status='confirmed' and i.due_date=tomorrow
    and (i.assignee is null or i.assignee=d.user_id)
    and i.category in ('Sınav','Ödev','Proje','Ödeme','Malzeme','İzin ve onay','Toplantı','Etkinlik')
    order by i.created_at limit 6
   ) x;
   delivery:='evening:'||tomorrow;
   if body is not null and not exists(select 1 from private.push_delivery where token=d.token and delivery_key=delivery) then
    req:=net.http_post(url:='https://exp.host/--/api/v2/push/send',headers:='{"Content-Type":"application/json"}'::jsonb,
      body:=jsonb_build_object('to',d.token,'title','planO · Yarın için hazırlık','body',left(body,400),
       'sound','default','channelId','plan-o-alerts-v3','priority','high','data',jsonb_build_object('day',tomorrow,'items',item_ids)));
    insert into private.push_delivery(token,delivery_key,request_id) values(d.token,delivery,req);
   end if;
  end if;
 end loop;
 delete from private.push_delivery where created_at<now()-interval '30 days';
end;$$;

commit;
