-- Preserve legacy rows and RPCs. Originals never leave the device.
alter table public.inbox_items
 add column child_id uuid,
 add column end_date date check(end_date is null or (due_date is not null and end_date>=due_date)),
 add column details jsonb not null default '{}' check(jsonb_typeof(details)='object' and octet_length(details::text)<=8192),
 add column assignee uuid,
 add foreign key(family_id,child_id) references public.children(family_id,id),
 add foreign key(family_id,assignee) references public.family_members(family_id,user_id),
 drop constraint inbox_items_category_check,
 add constraint inbox_items_category_check check(category in ('Ödev','Etkinlik','Malzeme','İzin','Ödeme','Sınav','Diğer','Proje','İzin ve onay','Toplantı','Hatırlatma','Program değişikliği','Genel bilgilendirme'));
create unique index inbox_scoped_plan on public.inbox_items(family_id,coalesce(child_id,'00000000-0000-0000-0000-000000000000'),lower(sanitized_text),coalesce(due_date,date '0001-01-01'))
 where category is not null and status in ('confirmed','completed');
drop index public.inbox_active_plan;

create function public.confirm_inbox(p_family uuid,p_items jsonb) returns integer
language plpgsql security definer set search_path='' as $$
declare j jsonb; label text; child uuid; recipient uuid; changed integer:=0; dest uuid; deadline date;
begin
 if not private.is_family_member(p_family) then raise insufficient_privilege; end if;
 if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 24 then raise invalid_parameter_value; end if;
 for j in select value from jsonb_array_elements(p_items) loop
  label:=btrim(regexp_replace(j->>'title','[[:space:]]+',' ','g'));
  child:=(j->>'child_id')::uuid; dest:=(j->>'target')::uuid; deadline:=(j->>'date')::date;
  recipient:=(j->>'assignee')::uuid;
  if label is null or length(label) not between 1 and 180 or j->>'category' is null or
    (recipient is not null and not exists(select 1 from public.family_members where family_id=p_family and user_id=recipient and status='active'))
    then raise invalid_parameter_value; end if;
  if dest is not null then
   if child is null or j->>'previous' is null then raise invalid_parameter_value; end if;
   update public.inbox_items set sanitized_text=label,due_date=deadline,end_date=(j->>'end')::date,
     status=case when (j->>'cancel')::boolean then 'dismissed' else 'confirmed' end,
     details=details||(j-array['target','previous','previousTitle','previousEnd','child_id','assignee','student','cancel']::text[])
    where id=dest and family_id=p_family and child_id=child and status='confirmed' and category=j->>'category'
     and sanitized_text=j->>'previousTitle' and due_date=(j->>'previous')::date and end_date is not distinct from (j->>'previousEnd')::date;
   if not found then
     if exists(select 1 from public.inbox_items where id=dest and family_id=p_family and child_id=child and sanitized_text=label and due_date is not distinct from deadline and end_date is not distinct from (j->>'end')::date and status=case when (j->>'cancel')::boolean then 'dismissed' else 'confirmed' end) then continue; end if;
     raise exception 'STALE_PLAN';
   end if;
  else
   if (j->>'cancel')::boolean then raise invalid_parameter_value; end if;
   insert into public.inbox_items(family_id,child_id,assignee,created_by,source_type,sanitized_text,status,idempotency_key,due_date,end_date,category,details)
   values(p_family,child,recipient,auth.uid(),'text',label,'confirmed',gen_random_uuid(),deadline,(j->>'end')::date,j->>'category',j-array['child_id','assignee','student']::text[])
   on conflict do nothing;
  end if;
  if found then changed:=changed+1; end if;
 end loop;
 return changed;
end $$;

create function public.assign_plan(p_item uuid,p_member uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 update public.inbox_items i set assignee=p_member where id=p_item and private.is_family_member(i.family_id)
 and status='confirmed' and (p_member is null or exists(select 1 from public.family_members m where m.family_id=i.family_id and m.status='active' and m.user_id=p_member));
 if not found then raise insufficient_privilege; end if;
end $$;
create function public.add_student(p_family uuid,p_name text,p_grade integer) returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
 if not exists(select 1 from public.family_members where family_id=p_family and user_id=auth.uid() and role='owner' and status='active') then raise insufficient_privilege; end if;
 insert into public.children(family_id,display_name,grade_level) values(p_family,btrim(p_name),p_grade) returning id into result;
 return result;
end $$;
revoke all on function public.confirm_inbox(uuid,jsonb),public.assign_plan(uuid,uuid),public.add_student(uuid,text,integer) from public,anon;
grant execute on function public.confirm_inbox(uuid,jsonb),public.assign_plan(uuid,uuid),public.add_student(uuid,text,integer) to authenticated;
