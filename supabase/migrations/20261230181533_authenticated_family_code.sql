begin;

create table if not exists private.family_code_join_attempts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  window_started timestamptz not null default now(),
  attempts integer not null default 0
);
revoke all on private.family_code_join_attempts from public, anon, authenticated;

create or replace function public.accept_family_code(p_pin text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_family uuid;
  v_started timestamptz;
  v_attempts integer;
begin
  if v_user is null then
    raise exception 'AUTH_REQUIRED' using errcode = '42501';
  end if;

  if p_pin is null or p_pin !~ '^[0-9]{6}$' then
    raise exception 'INVALID_OR_EXPIRED_CODE' using errcode = '22023';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(v_user::text, 0));

  select window_started, attempts
    into v_started, v_attempts
    from private.family_code_join_attempts
    where user_id = v_user
    for update;

  if not found then
    insert into private.family_code_join_attempts(user_id, window_started, attempts)
      values (v_user, now(), 1);
  elsif v_started < now() - interval '15 minutes' then
    update private.family_code_join_attempts
      set window_started = now(), attempts = 1
      where user_id = v_user;
  else
    if v_attempts >= 5 then
      raise exception 'TOO_MANY_ATTEMPTS' using errcode = '42501';
    end if;
    update private.family_code_join_attempts
      set attempts = attempts + 1
      where user_id = v_user;
  end if;

  if exists (
    select 1 from public.family_members
    where user_id = v_user and status = 'active'
  ) then
    raise exception 'ALREADY_MEMBER' using errcode = '23505';
  end if;

  update public.family_invites
    set accepted_by = v_user,
        code_hash = null,
        reserved_at = null
    where token = (
      select token
      from public.family_invites
      where code_hash = extensions.digest(
        pg_catalog.convert_to('planimo-family-v1:' || p_pin, 'UTF8'),
        'sha256'
      )
        and email is null
        and accepted_by is null
        and reserved_at is null
        and expires_at > now()
      for update
      limit 1
    )
    returning family_id into v_family;

  if v_family is null then
    raise exception 'INVALID_OR_EXPIRED_CODE' using errcode = '22023';
  end if;

  insert into public.profiles(user_id)
    values (v_user)
    on conflict (user_id) do nothing;

  insert into public.family_members(family_id, user_id, role, status)
    values (v_family, v_user, 'parent', 'active');

  return v_family;
end;
$$;

revoke all on function public.accept_family_code(text) from public, anon;
grant execute on function public.accept_family_code(text) to authenticated;

commit;
