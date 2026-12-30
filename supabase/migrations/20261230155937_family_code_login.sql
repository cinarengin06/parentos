begin;
alter table public.family_invites alter column email drop not null;
alter table public.family_invites add column code_hash bytea unique, add column reserved_at timestamptz;
create table private.family_code_attempts(bucket text primary key, started timestamptz not null, attempts integer not null);
revoke all on private.family_code_attempts from public,anon,authenticated;

create function public.create_family_login_code(p_family uuid) returns text
language plpgsql security definer set search_path='' as $$
declare pin text; hashed bytea;
begin
 if not exists(select 1 from public.family_members where family_id=p_family and user_id=auth.uid() and role='owner' and status='active') then raise insufficient_privilege; end if;
 delete from public.family_invites where family_id=p_family and email is null and expires_at<now() and accepted_by is null;
 if (select count(*) from public.family_invites where family_id=p_family and email is null and accepted_by is null and expires_at>now())>=2 then raise exception 'INVITE_LIMIT'; end if;
 loop
  pin:=lpad(((('x'||left(replace(gen_random_uuid()::text,'-',''),8))::bit(32)::bigint)%1000000)::text,6,'0');
  hashed:=sha256(convert_to('planimo-family-v1:'||pin,'UTF8'));
  insert into public.family_invites(family_id,email,created_by,code_hash,expires_at)
    values(p_family,null,auth.uid(),hashed,now()+interval '10 minutes')
    on conflict(code_hash) do nothing;
  exit when found;
 end loop;
 return pin;
end $$;
revoke all on function public.create_family_login_code(uuid) from public,anon;
grant execute on function public.create_family_login_code(uuid) to authenticated;

create function public.reserve_family_login_code(pin text, address text) returns uuid
language plpgsql security definer set search_path='' as $$
declare k text; n integer; ticket uuid;
begin
 if pin !~ '^[0-9]{6}$' or address is null then return null; end if;
 delete from private.family_code_attempts where started<now()-interval '15 minutes';
 foreach k in array array['global',encode(sha256(convert_to(address,'UTF8')),'hex')] loop
  insert into private.family_code_attempts values(k,now(),1) on conflict(bucket) do update
   set attempts=private.family_code_attempts.attempts+1 returning attempts into n;
  if n>(case when k='global' then 60 else 5 end) then return null; end if;
 end loop;
 update public.family_invites set reserved_at=now() where code_hash=sha256(convert_to('planimo-family-v1:'||pin,'UTF8'))
  and email is null and reserved_at is null and accepted_by is null and expires_at>now() returning token into ticket;
 return ticket;
end $$;
create function public.activate_family_login_code(ticket uuid, actor uuid) returns void
language plpgsql security definer set search_path='' as $$
declare fid uuid;
begin
 update public.family_invites set accepted_by=actor,code_hash=null where token=ticket and email is null
  and accepted_by is null and reserved_at>now()-interval '90 seconds' and expires_at>now()
  returning family_id into fid;
 if not found then raise insufficient_privilege; end if;
 insert into public.profiles(user_id) values(actor) on conflict do nothing;
 insert into public.family_members(family_id,user_id,role,status) values(fid,actor,'parent','active');
end $$;
revoke all on function public.reserve_family_login_code(text,text),public.activate_family_login_code(uuid,uuid) from public,anon,authenticated;
grant execute on function public.reserve_family_login_code(text,text),public.activate_family_login_code(uuid,uuid) to service_role;
commit;
