create table public.competition_watch_jobs(
 id uuid primary key default gen_random_uuid(),token uuid not null default gen_random_uuid(),
 track_id uuid not null references public.competition_tracks on delete cascade,
 claimed boolean not null default false,expires_at timestamptz not null default now()+interval '10 minutes'
);
alter table public.competition_watch_jobs enable row level security;
revoke all on public.competition_watch_jobs from public,anon,authenticated;
grant all on public.competition_watch_jobs to service_role;
grant select,update on public.competition_tracks to service_role;
create table private.competition_search_limits(track_id uuid primary key references public.competition_tracks on delete cascade,last_at timestamptz not null default now());
revoke all on private.competition_search_limits from public,anon,authenticated;
create function public.reserve_competition_search(p_track uuid) returns boolean language plpgsql security definer set search_path='' as $$
begin
 -- Only the Edge Function service role may reserve requests.
 if auth.role() is distinct from 'service_role' then raise exception 'FORBIDDEN';end if;
 insert into private.competition_search_limits(track_id) values(p_track)
 on conflict(track_id) do update set last_at=now() where private.competition_search_limits.last_at<now()-interval '15 minutes';
 return found;
end;$$;
revoke all on function public.reserve_competition_search(uuid) from public,anon,authenticated;
grant execute on function public.reserve_competition_search(uuid) to service_role;
create function private.queue_competition_checks() returns void language plpgsql security definer set search_path='' as $$
declare t record;j record;
begin
 if not pg_try_advisory_xact_lock(26012601) then return;end if;
 delete from public.competition_watch_jobs where expires_at<now()-interval '2 days';
 if (select count(*) from public.competition_watch_jobs where expires_at>now()-interval '1 day')>=24 then return;end if;
 for t in select id from public.competition_tracks
 where data->'tracking'->>'enabled'='true'
 and coalesce(data->>'result','Bekleniyor')<>'Açıklandı'
 and (data->'tracking'->>'checkedAt' is null or data->'tracking'->>'checkedAt'<to_char(now()-interval '12 hours','YYYY-MM-DD"T"HH24:MI:SS'))
 and exists(select 1 from public.family_members m where m.family_id=competition_tracks.family_id and m.status='active')
 and not exists(select 1 from public.competition_watch_jobs j where j.track_id=competition_tracks.id and j.expires_at>now())
 order by coalesce(data->'tracking'->>'checkedAt','') limit 2
 loop
  insert into public.competition_watch_jobs(track_id) values(t.id) returning * into j;
  perform net.http_post(url:='https://ntorkbwhqizxmptdknib.supabase.co/functions/v1/competition-watch',
   headers:='{"Content-Type":"application/json"}'::jsonb,body:=jsonb_build_object('job',j.id,'token',j.token),timeout_milliseconds:=60000);
 end loop;
end;$$;
revoke all on function private.queue_competition_checks() from public,anon,authenticated;
select cron.schedule('planimo-competition-watch','17 * * * *','select private.queue_competition_checks()');
