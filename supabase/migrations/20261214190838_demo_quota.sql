create table private.demo_daily_usage (
  day date primary key,
  calls integer not null check (calls between 1 and 20)
);
alter table private.demo_daily_usage enable row level security;
revoke all on private.demo_daily_usage from public, anon, authenticated;
grant usage on schema private to service_role;
grant select, insert, update on private.demo_daily_usage to service_role;

create function public.reserve_demo_notice() returns boolean
language plpgsql security invoker set search_path = '' as $$
begin
  insert into private.demo_daily_usage as d (day, calls)
  values ((now() at time zone 'Europe/Istanbul')::date, 1)
  on conflict (day) do update set calls = d.calls + 1 where d.calls < 20;
  return found;
end $$;
revoke all on function public.reserve_demo_notice() from public, anon, authenticated;
grant execute on function public.reserve_demo_notice() to service_role;
