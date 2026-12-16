create table public.family_invites (
 token uuid primary key default gen_random_uuid(), family_id uuid not null references public.families on delete cascade,
 email text not null, expires_at timestamptz not null default now()+interval '7 days', accepted_by uuid references auth.users,
 created_by uuid not null references auth.users
);
alter table public.family_invites enable row level security;
revoke all on public.family_invites from public,anon,authenticated;
create function public.invite_parent(p_family uuid,p_email text) returns uuid language plpgsql security definer set search_path='' as $$
declare t uuid;
begin
 if not exists(select 1 from public.family_members where family_id=p_family and user_id=auth.uid() and role='owner' and status='active') then raise exception 'FORBIDDEN'; end if;
 if p_email is null or length(p_email)>254 or p_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' then raise exception 'INVALID_EMAIL'; end if;
 insert into public.family_invites(family_id,email,created_by) values(p_family,lower(trim(p_email)),auth.uid()) returning token into t;
 return t;
end;$$;
create function public.accept_parent_invite(p_token uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare i public.family_invites; u uuid:=auth.uid(); mail text;
begin
 if u is null then raise exception 'UNAUTHENTICATED'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(u::text,0));
 select email into mail from auth.users where id=u and email_confirmed_at is not null;
 select * into i from public.family_invites where token=p_token for update;
 if i.token is null or i.email is distinct from lower(mail) or i.expires_at<now() or i.accepted_by is not null then raise exception 'INVALID_INVITE'; end if;
 if exists(select 1 from public.family_members where user_id=u and status='active' and family_id<>i.family_id) then raise exception 'ALREADY_MEMBER'; end if;
 insert into public.profiles(user_id) values(u) on conflict do nothing;
 insert into public.family_members(family_id,user_id,role,status) values(i.family_id,u,'parent','active')
 on conflict(family_id,user_id) do update set status='active';
 update public.family_invites set accepted_by=u where token=p_token;
 return i.family_id;
end;$$;
revoke all on function public.invite_parent(uuid,text),public.accept_parent_invite(uuid) from public,anon;
grant execute on function public.invite_parent(uuid,text),public.accept_parent_invite(uuid) to authenticated;
