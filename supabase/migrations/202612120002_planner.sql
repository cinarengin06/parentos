alter table public.inbox_items add column due_date date,
  add column category text check(category in ('Ödev','Etkinlik','Malzeme','İzin','Ödeme','Diğer'));
create unique index inbox_active_plan on public.inbox_items(family_id, lower(sanitized_text), coalesce(due_date, date '0001-01-01'))
  where category is not null and status in ('confirmed','completed');
create function public.save_plan(p_family uuid,p_items jsonb) returns integer
language plpgsql security definer set search_path='' as $$
declare item jsonb; title text; added integer:=0;
begin
  if not private.is_family_member(p_family) then raise insufficient_privilege; end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 12 then raise invalid_parameter_value; end if;
  for item in select value from jsonb_array_elements(p_items) loop
    title:=btrim(regexp_replace(item->>'title','[[:space:]]+',' ','g'));
    if title is null or length(title) not between 1 and 180 or item->>'category' is null
      or (item->>'date' is not null and item->>'date' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$')
      then raise invalid_parameter_value; end if;
    insert into public.inbox_items(family_id,created_by,source_type,sanitized_text,status,idempotency_key,due_date,category)
    values(p_family,auth.uid(),'text',title,'confirmed',gen_random_uuid(),(item->>'date')::date,item->>'category')
    on conflict do nothing;
    if found then added:=added+1; end if;
  end loop;
  return added;
end $$;
create function public.set_plan_state(p_item uuid,p_state text) returns void
language plpgsql security definer set search_path='' as $$
begin
  if p_state is null or p_state not in ('completed','confirmed','dismissed') then raise invalid_parameter_value; end if;
  update public.inbox_items set status=p_state where id=p_item and category is not null
    and status in ('confirmed','completed') and private.is_family_member(family_id);
  if not found then raise insufficient_privilege; end if;
end $$;
revoke all on function public.save_plan(uuid,jsonb),public.set_plan_state(uuid,text) from public,anon;
grant execute on function public.save_plan(uuid,jsonb),public.set_plan_state(uuid,text) to authenticated;
