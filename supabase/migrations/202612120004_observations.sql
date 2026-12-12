create table public.child_observations(
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null,
  child_id uuid not null,
  author_id uuid not null references auth.users(id) on delete cascade,
  domain text not null check(domain in ('academic','social','physical','personal')),
  observed_on date not null,
  note text not null check(length(note) between 1 and 280),
  created_at timestamptz not null default now(),
  foreign key(family_id,child_id) references public.children(family_id,id) on delete cascade,
  unique(author_id,child_id,observed_on,domain,note)
);
create index child_observations_history on public.child_observations(author_id,child_id,observed_on desc,created_at desc);
alter table public.child_observations enable row level security;
revoke all on public.child_observations from public,anon,authenticated;
grant select on public.child_observations to authenticated;
create policy author_read on public.child_observations for select to authenticated
  using(author_id=(select auth.uid()) and private.is_family_member(family_id));

create function public.record_observation(p_family uuid,p_child uuid,p_domain text,p_day date,p_note text)
returns boolean language plpgsql security definer set search_path='' as $$
declare v_note text:=btrim(regexp_replace(p_note,'[[:space:]]+',' ','g'));
begin
  if not private.is_family_member(p_family) or not exists(
    select 1 from public.children where family_id=p_family and id=p_child
  ) then raise insufficient_privilege; end if;
  if p_day is null or not isfinite(p_day) or p_day<date '2000-01-01' or p_day>(now() at time zone 'Europe/Istanbul')::date
    or v_note is null or length(v_note) not between 1 and 280 then raise invalid_parameter_value; end if;
  insert into public.child_observations(family_id,child_id,author_id,domain,observed_on,note)
  values(p_family,p_child,auth.uid(),p_domain,p_day,v_note) on conflict do nothing;
  return found;
end $$;
create function public.remove_observation(p_id uuid) returns boolean
language plpgsql security definer set search_path='' as $$
begin
  delete from public.child_observations where id=p_id and author_id=auth.uid() and private.is_family_member(family_id);
  return found;
end $$;
revoke all on function public.record_observation(uuid,uuid,text,date,text),public.remove_observation(uuid) from public,anon;
grant execute on function public.record_observation(uuid,uuid,text,date,text),public.remove_observation(uuid) to authenticated;
