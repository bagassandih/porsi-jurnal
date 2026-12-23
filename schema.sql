create table public.diaries (
 user_id uuid primary key default auth.uid() references auth.users on delete cascade,
 payload jsonb not null check (jsonb_typeof(payload)='object'),
 revision integer not null default 1
);
alter table public.diaries enable row level security;
revoke all on public.diaries from public,anon,authenticated;
grant select,insert,update on public.diaries to authenticated;
create policy own_diary on public.diaries for all to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
