-- Match packages/contracts/tasks.ts. Study steps use Ödev, preparation uses Malzeme.
create or replace function private.plan_is_task(kind text) returns boolean
language sql immutable set search_path='' as $$
 select coalesce(kind in ('Ödev','Proje','Ödeme','Malzeme','İzin ve onay','İzin','Hatırlatma'),false)
$$;
revoke all on function private.plan_is_task(text) from public,anon,authenticated;

create or replace function private.guard_plan_completion() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.status='completed' and new.category is not null and not private.plan_is_task(new.category)
    and (tg_op='INSERT' or old.status is distinct from new.status or old.category is distinct from new.category)
 then
   raise exception 'EVENT_NOT_COMPLETABLE' using errcode='23514';
 end if;
 return new;
end $$;
revoke all on function private.guard_plan_completion() from public,anon,authenticated;
create trigger guard_plan_completion before insert or update of status,category on public.inbox_items
for each row execute function private.guard_plan_completion();

-- Preserve the installed schedule, channel, and title settings.
do $$
declare
 original text:=pg_get_functiondef('private.dispatch_plan_push()'::regprocedure);
 updated text;
begin
 updated:=replace(original,$old$'categoryId','PLANIMO_ITEM'$old$,
   $new$'categoryId',case when private.plan_is_task(r.category) then 'PLANIMO_ITEM' else 'PLANO_EVENT' end$new$);
 if updated<>original then execute updated; end if;
end $$;
