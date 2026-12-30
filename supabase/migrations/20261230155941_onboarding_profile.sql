begin;
alter table public.children alter column grade_level drop not null;
alter table public.children add column school_name text check(school_name is null or length(school_name)<=160),
 add column age smallint check(age is null or age between 0 and 18);
alter table public.profiles add column onboarding_step smallint check(onboarding_step is null or onboarding_step between 0 and 5);
create function public.create_family_with_profile(p_name text,p_child text,p_grade integer default null,p_school text default null,p_age integer default null)
returns uuid language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); family uuid;
begin
 if actor is null then raise insufficient_privilege; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(actor::text,0));
 if exists(select 1 from public.family_members where user_id=actor and status='active') then raise exception 'ALREADY_MEMBER'; end if;
 if length(btrim(coalesce(p_name,''))) not between 1 and 100 or length(btrim(coalesce(p_child,''))) not between 1 and 80
  or (p_grade is not null and p_grade not between 1 and 8)
  or (p_age is not null and p_age not between 0 and 18)
  or length(coalesce(p_school,''))>160 then raise invalid_parameter_value; end if;
 insert into public.profiles(user_id,onboarding_step) values(actor,0)
  on conflict(user_id) do update set onboarding_step=0;
 insert into public.families(name,created_by) values(btrim(p_name),actor) returning id into family;
 insert into public.family_members(family_id,user_id,role,status) values(family,actor,'owner','active');
 insert into public.children(family_id,display_name,grade_level,school_name,age)
  values(family,btrim(p_child),p_grade,nullif(btrim(p_school),''),p_age);
 return family;
end $$;
create function public.advance_onboarding(p_step integer) returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or p_step not between 0 and 5 then raise invalid_parameter_value; end if;
 update public.profiles set onboarding_step=p_step where user_id=auth.uid() and onboarding_step is not null and p_step>=onboarding_step;
 if not found then raise insufficient_privilege; end if;
end $$;
revoke all on function public.create_family_with_profile(text,text,integer,text,integer), public.advance_onboarding(integer) from public,anon;
grant execute on function public.create_family_with_profile(text,text,integer,text,integer), public.advance_onboarding(integer) to authenticated;
commit;
