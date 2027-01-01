create function private.limit_family_children() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if tg_op='UPDATE' and new.family_id=old.family_id then return new; end if;
 -- Serialise competing additions to the same family, including RPC and onboarding.
 perform 1 from public.families where id=new.family_id for no key update;
 if (select count(*) from public.children where family_id=new.family_id)>=3 then
   raise exception 'FAMILY_CHILD_LIMIT' using errcode='23514';
 end if;
 return new;
end $$;
revoke all on function private.limit_family_children() from public,anon,authenticated;
create trigger limit_family_children before insert or update of family_id on public.children
 for each row execute function private.limit_family_children();

create or replace function public.add_student(p_family uuid,p_name text,p_grade integer)
returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
 if not private.is_family_member(p_family) then raise insufficient_privilege; end if;
 insert into public.children(family_id,display_name,grade_level)
 values(p_family,btrim(p_name),p_grade) returning id into result;
 return result;
end $$;
revoke all on function public.add_student(uuid,text,integer) from public,anon;
grant execute on function public.add_student(uuid,text,integer) to authenticated;

-- One small JPEG per child. No public URL, no originals, deleted with the child.
create table public.child_portraits(
 family_id uuid not null,
 child_id uuid primary key,
 jpeg text not null check(octet_length(jpeg) between 8 and 131072 and
   jpeg like '/9j/%' and jpeg ~ '^[A-Za-z0-9+/]+={0,2}$' and length(jpeg)%4=0),
 foreign key(family_id,child_id) references public.children(family_id,id) on delete cascade
);
alter table public.child_portraits enable row level security;
revoke all on public.child_portraits from public,anon,authenticated;
grant select,insert,update,delete on public.child_portraits to authenticated;
create policy family_portraits on public.child_portraits for all to authenticated
 using (private.is_family_member(family_id)) with check (private.is_family_member(family_id));
