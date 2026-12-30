begin;
create table public.family_school_plans (
 family_id uuid not null,
 child_id uuid not null,
 plan jsonb not null check(jsonb_typeof(plan)='object' and octet_length(plan::text)<=262144),
 primary key(family_id,child_id),
 foreign key(family_id,child_id) references public.children(family_id,id) on delete cascade
);
alter table public.family_school_plans enable row level security;
revoke all on public.family_school_plans from public,anon,authenticated;
grant select,insert,update on public.family_school_plans to authenticated;
create policy family_school_access on public.family_school_plans to authenticated
 using(private.is_family_member(family_id)) with check(private.is_family_member(family_id));
alter publication supabase_realtime add table public.family_school_plans;
create or replace function private.enqueue_plan_push() returns trigger language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); kind text; key text;
begin
 if actor is null or not exists(select 1 from public.family_members m where m.user_id=actor and m.family_id=new.family_id and m.status='active') then return new; end if;
 if tg_op='INSERT' and new.status='confirmed' then
   kind:=case when new.category='Sınav' then 'exam' when new.category in ('Etkinlik','Toplantı') then 'event'
     when new.category in ('Ödev','Proje','Malzeme','Ödeme','İzin','İzin ve onay','Hatırlatma') then 'task' else null end;
 elsif tg_op='UPDATE' and old.status is distinct from new.status and new.status='completed' then
   kind:='completed';
 elsif tg_op='UPDATE' and old.status in ('received','queued','processing','needs_review') and new.status='confirmed' then
   kind:=case when new.category='Sınav' then 'exam' when new.category in ('Etkinlik','Toplantı') then 'event'
     when new.category in ('Ödev','Proje','Malzeme','Ödeme','İzin','İzin ve onay','Hatırlatma') then 'task' else null end;
 end if;
 if kind is null then return new; end if;
 key:=new.id::text||':'||kind||':'||txid_current()::text;
 insert into private.push_event_outbox(event_key,user_id,family_id,item_id,token,kind,day)
  select key,m.user_id,new.family_id,new.id,d.token,kind,new.due_date from public.push_devices d
  join public.family_members m on m.user_id=d.user_id and m.family_id=new.family_id and m.status='active'
  where d.enabled and d.updated_at>now()-interval '90 days'
  on conflict(event_key,token) do nothing;
 return new;
exception when others then
 -- A notification failure must not roll back a successful user action.
 raise warning 'PlanO event notification could not be queued: %',sqlstate;
 return new;
end $$;
commit;
