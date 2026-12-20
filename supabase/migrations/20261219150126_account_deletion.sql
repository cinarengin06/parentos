-- Cleanup is tied to the Auth Admin deletion, not exposed as a user-callable RPC.
create or replace function private.cleanup_deleted_account() returns trigger
language plpgsql security definer set search_path='' as $$
declare f uuid; successor uuid;
begin
 delete from public.family_invites where created_by=old.id or accepted_by=old.id or lower(email)=lower(old.email);
 delete from private.push_delivery where token in (select token from public.push_devices where user_id=old.id);
 for f in select family_id from public.family_members where user_id=old.id order by family_id loop
  perform 1 from public.families where id=f for update;
  update public.inbox_items set assignee=null where family_id=f and assignee=old.id;
  select user_id into successor from public.family_members
   where family_id=f and user_id<>old.id and status='active'
   order by case when role='owner' then 0 else 1 end,user_id limit 1;
  if successor is null then
   delete from public.families where id=f;
  else
   if not exists(select 1 from public.family_members where family_id=f and user_id<>old.id and role='owner' and status='active') then
    update public.family_members set role='owner' where family_id=f and user_id=successor;
   end if;
   update public.families set created_by=successor where id=f and created_by=old.id;
  end if;
 end loop;
 return old;
end;$$;
revoke all on function private.cleanup_deleted_account() from public,anon,authenticated;
create trigger planimo_cleanup_account before delete on auth.users for each row execute function private.cleanup_deleted_account();
