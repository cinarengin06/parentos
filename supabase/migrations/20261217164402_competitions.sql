create table public.competition_tracks(
 id uuid primary key default gen_random_uuid(),family_id uuid not null references public.families on delete cascade,
 data jsonb not null check(jsonb_typeof(data)='object' and octet_length(data::text)<60000),
 revision integer not null default 1,updated_at timestamptz not null default now()
);
alter table public.competition_tracks enable row level security;
revoke all on public.competition_tracks from public,anon,authenticated;
grant select,insert,update,delete on public.competition_tracks to authenticated;
create policy family_competitions on public.competition_tracks to authenticated using(private.is_family_member(family_id)) with check(private.is_family_member(family_id));
alter publication supabase_realtime add table public.competition_tracks;
