-- Shared family observations; only the author can delete their note.
drop policy if exists author_read on public.child_observations;
drop policy if exists family_observations_read on public.child_observations;
create policy family_observations_read on public.child_observations for select to authenticated
 using(private.is_family_member(family_id));
create index if not exists child_observations_family_history
 on public.child_observations(family_id,child_id,observed_on desc,created_at desc,id);
do $$
begin
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='child_observations') then
   alter publication supabase_realtime add table public.child_observations;
 end if;
end $$;

-- Members can edit the time of a confirmed plan entry, but not someone else's family.
create or replace function public.set_plan_time(p_item uuid,p_time text)
returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise insufficient_privilege; end if;
 if p_time is null or p_time !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then raise invalid_parameter_value; end if;
 update public.inbox_items i set details=jsonb_set(i.details,'{time}',to_jsonb(p_time),true)
 where i.id=p_item and i.status='confirmed' and private.is_family_member(i.family_id);
 if not found then raise insufficient_privilege; end if;
end $$;
revoke all on function public.set_plan_time(uuid,text) from public,anon,authenticated;
grant execute on function public.set_plan_time(uuid,text) to authenticated;

-- Automatic reminders concern only exams and meetings, including imported school events.
-- The date is Istanbul-local. An unspecified midnight means 07:00 the previous day.
create or replace function private.plan_reminder_targets(p_day date)
returns table(family_id uuid,child_id uuid,item_id uuid,title text,kind text,event_date date,clock text,delivery_key text,remind_at timestamptz)
language sql stable set search_path='' as $$
 with inbox as (
   select i.family_id,i.child_id,i.id item_id,i.sanitized_text title,i.category kind,i.due_date as event_date,
    case when coalesce(i.details->>'time','') ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then i.details->>'time' else '00:00' end clock
   from public.inbox_items i
   where i.status='confirmed' and i.category in ('Sınav','Toplantı') and i.due_date=p_day
 ), school as (
   select distinct s.family_id,s.child_id,null::uuid item_id,btrim(e->>'title') title,e->>'kind' kind,p_day as event_date,'00:00'::text clock
   from public.family_school_plans s
   cross join lateral jsonb_array_elements(case when jsonb_typeof(s.plan->'events')='array' then s.plan->'events' else '[]'::jsonb end) e
   where e->>'kind' in ('Sınav','Toplantı') and e->>'from'=p_day::text
    and nullif(btrim(e->>'title'),'') is not null
    and not exists(select 1 from inbox i where i.family_id=s.family_id and (i.child_id=s.child_id or i.child_id is null)
      and i.kind=e->>'kind' and lower(btrim(i.title))=lower(btrim(e->>'title')))
 ), candidates as (select * from inbox union all select * from school)
 select c.family_id,c.child_id,c.item_id,c.title,c.kind,c.event_date,c.clock,
  'event-24h:'||coalesce(c.item_id::text,c.child_id::text||':'||md5(c.kind||':'||lower(c.title)))||':'||c.event_date::text,
  ((c.event_date-1)+(case when c.clock='00:00' then '07:00' else c.clock end)::time) at time zone 'Europe/Istanbul'
 from candidates c
$$;
revoke all on function private.plan_reminder_targets(date) from public,anon,authenticated;

-- Keep the existing five-minute cron job; remove every generic daily/next-day digest.
create or replace function private.dispatch_plan_push() returns void
language plpgsql security definer set search_path='' as $$
declare
 r record;
 req bigint;
 local_today date:=(now() at time zone 'Europe/Istanbul')::date;
begin
 if not pg_try_advisory_xact_lock(250025) then return; end if;
 for r in
  select distinct t.*,d.token
  from private.plan_reminder_targets(local_today+1) t
  join public.family_members m on m.family_id=t.family_id and m.status='active'
  join public.push_devices d on d.user_id=m.user_id and d.enabled and d.updated_at>now()-interval '90 days'
  where t.remind_at<=now()
 loop
  begin
   insert into private.push_delivery(token,delivery_key) values(r.token,r.delivery_key) on conflict do nothing;
   if not found then continue; end if;
   req:=net.http_post(url:='https://exp.host/--/api/v2/push/send',
    headers:='{"Content-Type":"application/json"}'::jsonb,
    body:=jsonb_build_object('to',r.token,'title',case r.kind when 'Sınav' then 'planO · Yarın sınav var' else 'planO · Yarın toplantı var' end,
     'body',left(r.title,180)||case when r.clock='00:00' then '' else ' · '||r.clock end,
     'sound','default','priority','high','channelId','plan-o-alerts-v3',
     'data',jsonb_build_object('item',r.item_id,'day',r.event_date)));
   update private.push_delivery set request_id=req where token=r.token and delivery_key=r.delivery_key;
  exception when others then
   raise warning 'Timed event notification deferred: %',sqlstate;
  end;
 end loop;
 delete from private.push_delivery where created_at<now()-interval '30 days';
end $$;
revoke all on function private.dispatch_plan_push() from public,anon,authenticated;
